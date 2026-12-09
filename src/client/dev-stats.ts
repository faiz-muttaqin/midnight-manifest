/**
 * Dev-only render statistics (Phase 1b package V0). Loaded by main.tsx only when the URL has `?stats`, as a separate
 * chunk, so a normal visit downloads none of this. It wraps the WebGL 2 context's draw and create/delete calls before the
 * renderer exists and samples once per animation frame. Read it from the console:
 *
 *   window.__mmStats.reset()   // start a sample
 *   window.__mmStats.report()  // frame time, draw calls, triangles, live GPU objects, viewport, load figures
 *
 * `?stats=overlay` also shows a small text readout. One machine and one browser: these numbers are a baseline for
 * comparing builds on the same machine, not device evidence. See docs/render-baseline.md.
 */

type Frame = { ms: number; calls: number; triangles: number; submitMs: number }
type Live = { textures: number; buffers: number; programs: number }

export type StatsReport = {
  samples: number
  durationS: number
  frameMs: { p50: number | null; p95: number | null; p99: number | null; max: number | null }
  /** CPU time from the first to the end of the last draw call in a frame. Not capped by the display refresh rate. */
  submitMs: { p50: number | null; p95: number | null; max: number | null }
  drawCalls: { mean: number | null; max: number | null }
  triangles: { mean: number | null; max: number | null }
  live: Live
  viewport: { cssWidth: number; cssHeight: number; devicePixelRatio: number; canvasWidth: number | null; canvasHeight: number | null }
  /** firstFrameMs: from creating the WebGL 2 context to its first drawn frame. transferredKiB: by resource type since page load. */
  load: { firstFrameMs: number | null; transferredKiB: Record<string, number> }
}

const GL_TRIANGLES = 0x0004
const GL_TRIANGLE_STRIP = 0x0005
const GL_TRIANGLE_FAN = 0x0006

/** Triangles drawn by one call. Points and lines count as zero. */
export function trianglesFor(mode: number, count: number, instances = 1): number {
  const perInstance = mode === GL_TRIANGLES ? Math.floor(count / 3)
    : mode === GL_TRIANGLE_STRIP || mode === GL_TRIANGLE_FAN ? Math.max(0, count - 2)
    : 0
  return perInstance * Math.max(1, instances)
}

/** Nearest-rank percentile of a list of numbers, rounded to 0.1. Null for an empty list. */
export function percentile(values: readonly number[], fraction: number): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const rank = Math.min(sorted.length - 1, Math.max(0, Math.ceil(fraction * sorted.length) - 1))
  return Math.round(sorted[rank] * 10) / 10
}

/** Nearest-rank percentile without rounding, for sub-millisecond values. */
export function percentileRaw(values: readonly number[], fraction: number): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(fraction * sorted.length) - 1))]
}

const mean = (values: readonly number[]) =>
  values.length === 0 ? null : Math.round(values.reduce((sum, value) => sum + value, 0) / values.length * 10) / 10
const max = (values: readonly number[]) => values.length === 0 ? null : Math.max(...values)

function install() {
  const proto = WebGL2RenderingContext.prototype as unknown as Record<string, (...args: never[]) => unknown>
  const current = { calls: 0, triangles: 0, firstDrawAt: 0, lastDrawAt: 0 }
  const live: Live = { textures: 0, buffers: 0, programs: 0 }
  let frames: Frame[] = []
  let sampleStart = performance.now()
  let contextAt: number | null = null
  let firstFrameAt: number | null = null

  const getContext = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, ...args: unknown[]) => unknown
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
    if (args[0] === "webgl2" && contextAt === null) contextAt = performance.now()
    return getContext.apply(this, args)
  } as typeof HTMLCanvasElement.prototype.getContext

  const wrap = (name: string, count: (args: number[]) => number) => {
    const original = proto[name]
    if (typeof original !== "function") return
    proto[name] = function (this: unknown, ...args: never[]) {
      if (current.calls === 0) current.firstDrawAt = performance.now()
      current.calls += 1
      current.triangles += count(args as unknown as number[])
      const result = original.apply(this, args)
      current.lastDrawAt = performance.now()
      return result
    }
  }
  wrap("drawArrays", ([mode, , count]) => trianglesFor(mode, count))
  wrap("drawElements", ([mode, count]) => trianglesFor(mode, count))
  wrap("drawRangeElements", ([mode, , , count]) => trianglesFor(mode, count))
  wrap("drawArraysInstanced", ([mode, , count, instances]) => trianglesFor(mode, count, instances))
  wrap("drawElementsInstanced", ([mode, count, , , instances]) => trianglesFor(mode, count, instances))

  const track = (create: string, remove: string, key: keyof Live) => {
    const made = proto[create]
    const gone = proto[remove]
    proto[create] = function (this: unknown, ...args: never[]) {
      const object = made.apply(this, args)
      if (object) live[key] += 1
      return object
    }
    proto[remove] = function (this: unknown, ...args: never[]) {
      if ((args as unknown[])[0]) live[key] = Math.max(0, live[key] - 1)
      return gone.apply(this, args)
    }
  }
  track("createTexture", "deleteTexture", "textures")
  track("createBuffer", "deleteBuffer", "buffers")
  track("createProgram", "deleteProgram", "programs")

  // Registered before the renderer's loop, so each callback sees the draws of the frame before it.
  let last = performance.now()
  const tick = (now: number) => {
    if (current.calls > 0) {
      if (firstFrameAt === null) firstFrameAt = now
      frames.push({ ms: now - last, calls: current.calls, triangles: current.triangles, submitMs: current.lastDrawAt - current.firstDrawAt })
    }
    current.calls = 0
    current.triangles = 0
    last = now
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)

  const transferred = () => {
    const kib: Record<string, number> = {}
    const entries = [
      ...performance.getEntriesByType("navigation"),
      ...performance.getEntriesByType("resource"),
    ] as PerformanceResourceTiming[]
    for (const entry of entries) {
      const type = entry.initiatorType || "other"
      kib[type] = (kib[type] ?? 0) + entry.transferSize / 1024
    }
    for (const type of Object.keys(kib)) kib[type] = Math.round(kib[type] * 10) / 10
    return kib
  }

  const report = (): StatsReport => {
    const canvas = document.querySelector("canvas")
    const ms = frames.map((frame) => frame.ms)
    const calls = frames.map((frame) => frame.calls)
    const triangles = frames.map((frame) => frame.triangles)
    const submit = frames.map((frame) => frame.submitMs)
    const round = (value: number | null) => value === null ? null : Math.round(value * 100) / 100
    return {
      samples: frames.length,
      durationS: Math.round((performance.now() - sampleStart) / 100) / 10,
      frameMs: { p50: percentile(ms, .5), p95: percentile(ms, .95), p99: percentile(ms, .99), max: max(ms) === null ? null : Math.round(max(ms)! * 10) / 10 },
      submitMs: { p50: round(percentileRaw(submit, .5)), p95: round(percentileRaw(submit, .95)), max: round(max(submit)) },
      drawCalls: { mean: mean(calls), max: max(calls) },
      triangles: { mean: mean(triangles), max: max(triangles) },
      live: { ...live },
      viewport: {
        cssWidth: window.innerWidth, cssHeight: window.innerHeight, devicePixelRatio: window.devicePixelRatio,
        canvasWidth: canvas?.width ?? null, canvasHeight: canvas?.height ?? null,
      },
      load: {
        firstFrameMs: firstFrameAt === null || contextAt === null ? null : Math.round(firstFrameAt - contextAt),
        transferredKiB: transferred(),
      },
    }
  }

  const reset = () => {
    frames = []
    sampleStart = performance.now()
  }

  ;(window as unknown as { __mmStats: unknown }).__mmStats = { reset, report }

  if (new URLSearchParams(location.search).get("stats") === "overlay") {
    const box = document.createElement("div")
    box.setAttribute("aria-hidden", "true")
    box.style.cssText = "position:fixed;left:4px;bottom:4px;z-index:9999;pointer-events:none;font:11px/1.3 monospace;" +
      "color:#e8f0ea;background:rgba(0,0,0,.6);padding:2px 4px;border-radius:3px"
    document.body.append(box)
    setInterval(() => {
      const recent = frames.slice(-60)
      const r = { ms: percentile(recent.map((frame) => frame.ms), .95), calls: max(recent.map((frame) => frame.calls)), tris: max(recent.map((frame) => frame.triangles)) }
      box.textContent = `p95 ${r.ms ?? "-"} ms · ${r.calls ?? "-"} calls · ${r.tris ?? "-"} tris`
    }, 500)
  }
}

if (typeof window !== "undefined" && typeof WebGL2RenderingContext !== "undefined") install()
