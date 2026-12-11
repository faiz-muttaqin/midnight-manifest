import { useRef, useState } from "react"
import { PIERS_LIST } from "../shared/world"
import { Icon } from "./icons"
import { lessons, Practice } from "./practice"
import { ContextAction, FullscreenButton, HeldCrate, Objective, SettingsButton, TopHud } from "./ui/hud"
import { SortOrder } from "./ui/sort-order"
import { Modal } from "./ui/modal"
import { WorldBoard } from "./world-board"

export function PracticeScreen({ exit, paused, openSettings }: {
  exit: () => void
  paused: boolean
  openSettings: () => void
}) {
  const game = useRef(new Practice())
  const [state, setState] = useState(() => game.current.snapshot())
  const refresh = () => {
    const run = game.current
    if (run.lesson !== state.lesson || run.nearby !== state.nearby || !!run.workMs !== state.working ||
      !!run.biteMs !== state.waiting || run.sorting !== state.sorting || run.feedback !== state.feedback) {
      setState(run.snapshot())
    }
  }
  const { lesson, station, working, carrying, sorting, pier } = state
  const done = lesson === "done"
  const active = !done && !paused && !sorting
  const collecting = lesson === "collect" && state.nearby
  const index = lessons.indexOf(lesson)
  const objective = working ? (lesson === "check" ? "Checking" : lesson === "load" ? "Loading" : "Unloading") + " · Stay here"
    : lesson === "reel" && state.waiting && state.nearby ? "Watch the line for a bite" : station?.label ?? "Shift complete"
  const interact = () => {
    if (active) game.current.act()
    refresh()
  }

  return (
    <div className="shift-root">
      <WorldBoard
        active={active} onPosition={refresh} interact={interact}
        advance={(mask, ms) => {
          const run = game.current
          const now = performance.now()
          if (!paused && !document.hidden) run.tick(mask, ms)
          return {
            ownSlot: 0, players: [{ slot: 0, position: run.position }],
            crates: run.lesson === "collect" ? [] : [run.crate()],
            warehousePickup: true, warehouseStock: run.lesson === "collect" ? 1 : 0,
            uncheckedCarry: run.lesson === "check", sorting: true,
            taskTarget: run.workMs ? null : run.station, workProgress: run.progress(now), dockCues: run.cues(now),
          }
        }}
        overlay={
          <TopHud left={<>
            <button type="button" className="pill" onClick={exit} aria-label="Back to rooms">← Exit</button>
            <div className="pill practice-steps" aria-label={index + " of 7 tasks complete"}>
              <Icon name="practice" /><span>Practice {index}/7</span>
              <span className="lesson-dots" aria-hidden>{lessons.slice(0, -1).map((id, i) =>
                <i key={id} data-complete={i < index} data-current={i === index} />)}</span>
            </div>
          </>} right={<><FullscreenButton /><SettingsButton onPress={openSettings} /></>} />
        }
        info={<>
          {collecting ? (
            <div className="dispatch-tickets" role="group" aria-label="Choose a delivery">
              {PIERS_LIST.map(destination => (
                <button type="button" key={destination} data-pier={destination} data-suggested={destination === pier}
                  disabled={!active} onClick={() => {
                    if (game.current.lesson === "collect") game.current.act(destination)
                    refresh()
                  }}>
                  <strong>{destination === "west" ? "← West Pier" : "East Pier →"}</strong>
                  <small>{destination === "west" ? "Short route" : "Long route"}</small>
                </button>
              ))}
            </div>
          ) : <Objective text={objective} />}
          {carrying && <HeldCrate crate={state.crate} seal="Square" verified={lesson === "load"} />}
        </>}
        side={<ContextAction choice={state.canAct ? station : null} pending={false} working={working || lesson === "reel" && state.waiting && state.nearby}
          blocked={!active} onPress={interact} />} />
      {sorting && <SortOrder destination={pier} feedback={state.feedback}
        close={() => { game.current.sorting = false; refresh() }}
        choose={destination => { game.current.sort(destination); refresh() }} />}
      {done && <Modal className="practice-result" labelledBy="practice-title" onClose={exit}>
        <div className="result" data-winner="crew">
          <div className="result-art" data-winner="crew" aria-hidden />
          <p className="eyebrow">First shift · 7/7</p>
          <h2 id="practice-title" data-autofocus tabIndex={-1}>First shift complete!</h2>
          <div className="practice-awards">
            <span><Icon name="crate" /> Delivered</span><span><Icon name="stamp" /> Sorted</span>
            <span><Icon name="boat" /> Unloaded</span><span><Icon name="fish" /> Caught</span>
          </div>
          <p>Pick Working Harbor in a room to play these jobs with friends or bots.</p>
          <div className="sheet-actions">
            <button type="button" className="secondary" onClick={() => {
              game.current = new Practice()
              game.current.pier = pier === "east" ? "west" : "east"
              refresh()
            }}>Practice again</button>
            <button type="button" className="primary" onClick={exit}>Back to rooms</button>
          </div>
        </div>
      </Modal>}
    </div>
  )
}
