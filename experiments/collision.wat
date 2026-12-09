(module
  (memory (export "memory") 1)

  ;; A one-byte occupancy grid starts at address 0.
  (func $blocked (export "blocked") (param $cell i32) (result i32)
    (i32.load8_u (local.get $cell))
  )

  ;; The host writes the queried cell indexes to contiguous uint32 memory.
  (func (export "sumBlocked") (param $offset i32) (param $count i32) (result i32)
    (local $index i32)
    (local $sum i32)
    (block $done
      (loop $next
        (br_if $done (i32.ge_u (local.get $index) (local.get $count)))
        (local.set $sum
          (i32.add
            (local.get $sum)
            (call $blocked
              (i32.load (i32.add (local.get $offset) (i32.mul (local.get $index) (i32.const 4))))
            )
          )
        )
        (local.set $index (i32.add (local.get $index) (i32.const 1)))
        (br $next)
      )
    )
    (local.get $sum)
  )
)
