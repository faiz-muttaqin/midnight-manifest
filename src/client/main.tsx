import { matchesPreset, presetIds, type Preset } from "../shared/presets"
import { InAppSelect } from "./ui/in-app-select"
import { lazy, Suspense, useRef, useState, type FormEvent } from "react"
import { createRoot } from "react-dom/client"
import { type Room } from "@colyseus/sdk"
import art from "../../storyboard/assets/floating-market.webp"
import {
  ARRIVALS, CARGO_PROFILES, HARBOURS, INVESTIGATIONS, JOBS, ORDERS, SABOTAGES, SCALES, MARKET_LAYOUTS, MAX_PLAYERS, cargoCount, getLayout,
  type ArrivalId, type CargoProfileId, type InvestigationId, type JobsId, type LayoutId, type OrdersId, type SabotageId, type ScaleId, type HarbourId,
} from "../shared/world"
import {
  BOT_DIFFICULTIES, MAX_NAME_LENGTH, ROOM_CODE, displayName, type BotDifficulty, type ClaimAck, type RoomView,
} from "../shared/protocol"
import { BrandMark, Icon } from "./icons"
import { MovementSession, openRoom } from "./session"
import { initSettings } from "./settings"
import { SettingsDialog } from "./ui/settings-dialog"
import { autoEnterPlayMode, exitPlayMode } from "./fullscreen"
import { PlayerAvatar } from "./ui/avatar"
import { seatColor } from "./ui/player-color"
import { RoundStory } from "./ui/round-story"
import { SurveyCard, TelemetryNotice } from "./ui/survey"
import { type Notice } from "./ui/types"
import "./styles.css"

initSettings()
// Dev-only render statistics (V0): a separate chunk that only `?stats` in the URL loads. See docs/render-baseline.md.
if (new URLSearchParams(location.search).has("stats")) void import("./dev-stats")

const GameScreen = lazy(() => import("./play").then((module) => ({ default: module.GameScreen })))
const PracticeScreen = lazy(() => import("./practice-screen").then((module) => ({ default: module.PracticeScreen })))

type Session = { room: Room; movement: MovementSession }
type View = { value: RoomView; receivedAt: number }

function initialCode() {
  const value = new URLSearchParams(location.search).get("room")?.toUpperCase() ?? ""
  return ROOM_CODE.test(value) ? value : ""
}

function Landing({ busy, error, name, setName, open, practice }: {
  busy: boolean
  error: string
  name: string
  setName: (name: string) => void
  open: (name: string, code?: string) => void
  practice: () => void
}) {
  const [code, setCode] = useState(initialCode)
  const cleanName = displayName(name)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (cleanName && ROOM_CODE.test(code)) open(cleanName, code)
  }
  return (
    <div className="home">
      <section className="hero">
        <img src={art} alt="Lantern-lit warehouse and a cargo boat in a floating night market." width="1536" height="1024" />
        <div className="hero-copy">
          <p className="eyebrow">Lantern Market</p>
          <h1>Midnight<br />Manifest</h1>
          <p>Serve enough verified orders before the boat leaves. Someone in your crew is changing the seals.</p>
        </div>
      </section>

      <section className="card room-entry">
        <h2>Play with friends</h2>
        <p>A six-minute mystery for a private room of 4–8 players. Bots fill empty seats, so you can also play alone.</p>
        <label htmlFor="name">Display name</label>
        <input id="name" name="nickname" autoComplete="nickname" dir="auto" value={name} placeholder="Your name"
          maxLength={MAX_NAME_LENGTH * 2} disabled={busy} aria-describedby="name-rules"
          onChange={(event) => setName(event.currentTarget.value)} />
        <p className="field-hint" id="name-rules">2–20 characters. Use letters, numbers, spaces, or simple punctuation.</p>
        <button className="primary" type="button" onClick={() => { if (cleanName) open(cleanName) }}
          disabled={!cleanName || busy}>
          <Icon name="lantern" />Create a room
        </button>
        <form onSubmit={submit}>
          <label htmlFor="code">Room code</label>
          <div className="join-row">
            <input id="code" value={code} maxLength={6} placeholder="ABC234" autoComplete="off"
              disabled={busy} onChange={(event) => setCode(event.target.value.toUpperCase().replace(/[^A-Z2-9]/g, ""))} />
            <button className="secondary" disabled={!cleanName || !ROOM_CODE.test(code) || busy}><Icon name="players" />Join</button>
          </div>
        </form>
        <button className="quiet" type="button" onClick={practice} disabled={busy}>
          <Icon name="practice" />Try solo practice · 7 tasks
        </button>
        {busy && <p className="notice" role="status">Connecting to the room…</p>}
        {error && <p className="notice warning" role="alert">{error}</p>}
      </section>
    </div>
  )
}

function Lobby({ view, notice, reconnecting, send }: {
  view: RoomView
  notice: Notice | null
  reconnecting: boolean
  send: (action: string, payload?: boolean | LayoutId | BotDifficulty | CargoProfileId | InvestigationId | JobsId | ArrivalId | OrdersId | ScaleId | SabotageId | HarbourId | Preset) => void
}) {
  const [copy, setCopy] = useState("")
  const invited = new URL(window.location.href)
  invited.searchParams.set("room", view.code)
  const ready = view.players.find((player) => player.slot === view.me.slot)?.ready
  const isHost = view.me.slot === view.host
  const preset = presetIds.find(id => matchesPreset({ ...view, harborWork: !!view.dockWork }, id))
  const canStart = view.players.length >= view.minimumPlayers && view.players.every((player) => player.ready && player.online)
  // The host's own Ready is implied by pressing Start, so a solo host needs one tap.
  const othersReady = view.players.length >= view.minimumPlayers && view.players.every((player) =>
    player.online && (player.ready || player.slot === view.me.slot))
  function start() {
    autoEnterPlayMode()
    if (!ready) send("ready")
    send("start")
  }

  async function share() {
    try {
      await navigator.clipboard.writeText(invited.href)
      setCopy("Invite link copied.")
    } catch {
      setCopy("Use the invite link or share the room code.")
    }
  }

  return (
    <section className="lobby-layout">
      <div className="card invite">
        <img className="invite-art" src={art} alt="" />
        <p className="eyebrow">{getLayout(view.layout).label}</p>
        <h1 className="section-title">Your crew</h1>
        <p>Share the invite and start when everyone is ready.</p>
        <strong className="room-code" aria-label={"Room code " + view.code}>{view.code}</strong>
        <label htmlFor="invite-link">Invite link</label>
        <div className="join-row">
          <input id="invite-link" readOnly value={invited.href} onFocus={(event) => event.currentTarget.select()} />
          <button className="secondary" type="button" onClick={share}><Icon name="share" />Copy link</button>
        </div>
        {copy && <p role="status">{copy}</p>}
      </div>
      <div className="card seats">
        <h2>Players <span>{view.players.length} / {MAX_PLAYERS}</span></h2>
        <ul>
          {view.players.map((player) => (
            <li key={player.slot}>
              <span className="seat-name">
                <span className="seat-avatar" aria-hidden="true">
                  <PlayerAvatar slot={player.slot} size={40} />
                  <b style={{ backgroundColor: seatColor(player.slot) }}>{player.slot + 1}</b>
                </span>
                <span className="roster-name" style={{ color: seatColor(player.slot) }}>
                  <bdi>{player.name}</bdi>{player.slot === view.me.slot ? " (you)" : ""}
                </span>
              </span>
              <small>{!player.online ? (player.slot === view.host ? "Host · " : "") + "Reconnecting"
                : player.bot ? "Bot · Ready" : player.slot === view.host ? "Host · Starts the shift"
                  : player.ready ? "Ready" : "Getting ready"}</small>
            </li>
          ))}
        </ul>
        {isHost && (
          <div className="lobby-options">
            <h3 className="lobby-options-title">Choose your shift {!preset && "· Custom"}</h3>
            <div className="shift-presets">
              {presetIds.map(id => (
                <button type="button" key={id} disabled={reconnecting} aria-pressed={preset === id}
                  onClick={() => send("flow", id)}>
                  <Icon name={id === "working" ? "boat" : id === "port" ? "scale" : "crate"} />
                  <span>{id === "working" ? "Working Harbor" : id === "port" ? "Port shift" : "Standard"}
                    <small>{id === "working" ? "6 min · Dispatch, sort, fish & unload"
                      : id === "port" ? "6 min · Fill the order quota" : "Sprint · Load every crate"}</small>
                  </span>
                  {preset === id && <Icon name="check" />}
                </button>
              ))}
            </div>
            <label htmlFor="market-layout">Map layout</label>
            <InAppSelect id="market-layout" value={view.layout} disabled={reconnecting}
              onChange={(value) => {
                const layout = MARKET_LAYOUTS.find(({ id }) => id === value)
                if (layout) send("layout", layout.id)
              }}>
              {MARKET_LAYOUTS.map(({ id, label }) => <option value={id} key={id}>{label}</option>)}
            </InAppSelect>
            <details className="lobby-advanced">
              <summary>More shift options <span>Customize tasks and rules</span></summary>
              <div className="lobby-advanced-fields">
            <label htmlFor="jobs">Jobs</label>
            <InAppSelect id="jobs" value={view.jobs} disabled={reconnecting} aria-describedby="jobs-description"
              onChange={(value) => {
                const variant = JOBS.find((id) => id === value)
                if (variant) send("jobs", variant)
              }}>
              <option value="standard">Standard · instant loading</option>
              <option value="prep">Pier prep (experiment)</option>
              <option value="sorting">Sorting stall (experiment)</option>
            </InAppSelect>
            <p id="jobs-description" className="field-hint">
              {view.jobs === "standard" ? "Crates load at a pier straight away."
                : view.jobs === "prep" ? "Loading takes 3 s unless someone prepared that pier. Preparing takes 3 s and lasts 40 s."
                : "Sort a destination label at the west stamp table to prepare its pier. Loading takes 3 s at an unprepared pier."}
            </p>
            <label htmlFor="arrival">Cargo arrival</label>
            <InAppSelect id="arrival" value={view.arrival} disabled={reconnecting} aria-describedby="arrival-description"
              onChange={(value) => {
                const variant = ARRIVALS.find((id) => id === value)
                if (variant) send("arrival", variant)
              }}>
              <option value="start">All at start</option>
              <option value="waves">Waves (experiment)</option>
              <option value="warehouse">Warehouse pickup (experiment)</option>
            </InAppSelect>
            <p id="arrival-description" className="field-hint">
              {view.flow === "port" && view.arrival === "start" ? "Not used in a Port shift: orders keep arriving."
                : view.arrival === "warehouse" ? "Collect orders directly from the Warehouse. Replacements return to its stock."
                : view.arrival === "start" ? "Every crate is at the Warehouse when the shift begins."
                : "Cargo reaches the Warehouse in three waves, at 0:00, 1:20 and 2:40, with a countdown."}
            </p>
            <label className="bot-option">
              <input type="checkbox" checked={Boolean(view.dockWork)} disabled={reconnecting}
                onChange={(event) => send("harborWork", event.target.checked)} />
              Harbor work (experiment)
            </label>
            {view.dockWork && <p className="field-hint">Fish and unload boats alongside the cargo shift.</p>}
            <label htmlFor="cargo-profile">Cargo</label>
            <InAppSelect id="cargo-profile" value={view.cargoProfile} disabled={reconnecting} aria-describedby="cargo-description"
              onChange={(value) => {
                const profile = CARGO_PROFILES.find((id) => id === value)
                if (profile) send("cargo", profile)
              }}>
              <option value="baseline">Standard · 3 crates</option>
              <option value="scaled">Scaled · one crate per seat (experiment)</option>
            </InAppSelect>
            <p id="cargo-description" className="field-hint">
              {view.flow === "port" ? "Not used in a Port shift: orders keep arriving and the quota replaces the crate count."
                : <>This shift needs {cargoCount(view.cargoProfile, view.players.length)} crates.</>}
            </p>
            <label htmlFor="orders">Orders</label>
            <InAppSelect id="orders" value={view.orders} disabled={reconnecting} aria-describedby="orders-description"
              onChange={(value) => {
                const variant = ORDERS.find((id) => id === value)
                if (variant) send("orders", variant)
              }}>
              <option value="any">Any pier</option>
              <option value="manifest">Manifest orders (Port shift)</option>
            </InAppSelect>
            <p id="orders-description" className="field-hint">
              {view.orders === "any" ? "A verified crate loads at either open pier."
                : "Each crate is ordered to West or East Pier. The other pier refuses it."}
            </p>
            <label htmlFor="scale">Weighhouse</label>
            <InAppSelect id="scale" value={view.scale} disabled={reconnecting} aria-describedby="scale-description"
              onChange={(value) => {
                const variant = SCALES.find((id) => id === value)
                if (variant) send("scale", variant)
              }}>
              <option value="single">Standard · instant inspection</option>
              <option value="shared">Shared scale (experiment)</option>
              <option value="checks">Shared scale, quick or full check (Port shift)</option>
            </InAppSelect>
            <p id="scale-description" className="field-hint">
              {view.scale === "single" ? "Any number of seats can inspect crates at once, instantly."
                : view.scale === "shared" ? "The scale inspects one crate at a time and an inspection takes 2 s. Seats wait for it. Results are the same."
                  : "One crate at a time. A quick check takes 1 s and skips the seal. A full check takes 3 s and verifies it. A swapped crate loaded after only a quick check is smuggled aboard, and the Smuggler wins when the ship leaves, unless an audit recalls it."}
            </p>
            <label htmlFor="harbour">Harbour events</label>
            <InAppSelect id="harbour" value={view.harbour} disabled={reconnecting} aria-describedby="harbour-description"
              onChange={(value) => {
                const variant = HARBOURS.find((id) => id === value)
                if (variant) send("harbour", variant)
              }}>
              <option value="none">None</option>
              <option value="tide">Tide window (experiment)</option>
            </InAppSelect>
            <p id="harbour-description" className="field-hint">
              {view.harbour === "none" ? "No outside disruption during the shift."
                : "Once, between 0:30 and 2:00, a tide gauge warns 20 s ahead and one pier closes for 15 s. Everyone sees it. Crates in hand stay valid."}
            </p>
            <label htmlFor="sabotage">Sabotage</label>
            <InAppSelect id="sabotage" value={view.sabotage} disabled={reconnecting} aria-describedby="sabotage-description"
              onChange={(value) => {
                const variant = SABOTAGES.find((id) => id === value)
                if (variant) send("sabotage", variant)
              }}>
              <option value="seals">Seal swaps (current default)</option>
              <option value="jam">Swaps and station jam (experiment)</option>
            </InAppSelect>
            <p id="sabotage-description" className="field-hint">
              {view.sabotage === "seals" ? "The Smuggler can swap two seals."
                : "The Smuggler has 4 points: a swap costs 2, a jam costs 1. A jam stops one station for 20 s. Anyone can repair it in 3 s."}
            </p>
            <label htmlFor="investigation">Investigation</label>
            <InAppSelect id="investigation" value={view.investigation} disabled={reconnecting}
              aria-describedby="investigation-description"
              onChange={(value) => {
                const variant = INVESTIGATIONS.find((id) => id === value)
                if (variant) send("investigation", variant)
              }}>
              <option value="M0">Pier audit · 25-second vote</option>
              <option value="M1">Harbor Meeting · clock keeps running (experiment)</option>
              <option value="M2">Harbor Meeting · clock paused (Port shift)</option>
            </InAppSelect>
            <p id="investigation-description" className="field-hint">
              {view.investigation === "M0" ? "Once evidence is shared, anyone can call one pier vote."
                : "Once evidence is shared, anyone can call one meeting: 45 s discussion, 15 s vote."}
            </p>
            <label className="bot-option">
              <input type="checkbox" checked={view.fillWithBots} disabled={reconnecting}
                onChange={(event) => send("bots", event.currentTarget.checked)} />
              Fill open seats with bots
            </label>
            {view.fillWithBots && <>
              <label htmlFor="bot-difficulty">Bot difficulty</label>
              <InAppSelect id="bot-difficulty" value={view.botDifficulty} disabled={reconnecting}
                aria-describedby="bot-difficulty-description"
                onChange={(value) => {
                  const difficulty = BOT_DIFFICULTIES.find((level) => level === value)
                  if (difficulty) send("botDifficulty", difficulty)
                }}>
                {BOT_DIFFICULTIES.map((level) =>
                  <option key={level} value={level}>{level[0].toUpperCase() + level.slice(1)}</option>)}
              </InAppSelect>
              <p id="bot-difficulty-description" className="field-hint">Changes how quickly bots act at stations and vote.</p>
            </>}
              </div>
            </details>
          </div>
        )}
        {!isHost && preset === "working" && <strong>Working Harbor</strong>}
        {!isHost && view.dockWork && <p>Harbor work · Fishing and boat unloading</p>}
        {!isHost && view.fillWithBots && <p>Bot difficulty · {view.botDifficulty}</p>}
        {!isHost && (view.flow === "port"
          ? <p>Shift · Port shift: serve {view.quota} verified orders before departure</p>
          : <p>Cargo · {cargoCount(view.cargoProfile, view.players.length)} crates</p>)}
        {!isHost && view.jobs === "prep" && <p>Jobs · Pier prep: loading takes 3 s unless the pier is prepared</p>}
        {!isHost && view.jobs === "sorting" && <p>Jobs · Sorting stall at the west stamp table prepares piers for faster loading</p>}
        {!isHost && view.arrival === "warehouse" && <p>Cargo arrival · Collect orders from the Warehouse</p>}
        {!isHost && view.arrival === "waves" && <p>Cargo arrival · Waves at 0:00, 1:20 and 2:40</p>}
        {!isHost && view.scale === "shared" && <p>Weighhouse · Shared scale: one crate at a time</p>}
        {!isHost && view.scale === "checks" && <p>Weighhouse · Shared scale: quick check (1 s) or full check (3 s)</p>}
        {!isHost && view.orders === "manifest" && <p>Orders · Each crate is ordered to one pier</p>}
        {!isHost && view.harbour === "tide" && <p>Harbour events · One tide window closes a pier for 15 s</p>}
        {!isHost && view.sabotage === "jam" && <p>Sabotage · Swaps and station jam: anyone can repair a jammed station in 3 s</p>}
        {!isHost && view.investigation !== "M0" &&
          <p>Investigation · Harbor Meeting, clock {view.investigation === "M2" ? "paused" : "keeps running"}</p>}
        {view.telemetry && <TelemetryNotice />}
        {isHost ? (
          <button type="button" className="primary" disabled={!othersReady || reconnecting} onClick={start}>
            <Icon name="boat" />Start shift
          </button>
        ) : (
          <button className="primary" type="button" disabled={reconnecting}
            onClick={() => { if (!ready) autoEnterPlayMode(); send("ready") }}><Icon name="check" />{ready ? "Unready" : "Ready"}</button>
        )}
        <p>{view.players.length < view.minimumPlayers ? "Waiting for at least " + view.minimumPlayers + " players."
          : isHost ? othersReady ? "Everyone is ready. Start when you are." : "Waiting for everyone to be ready."
            : canStart ? "Everyone is ready. Waiting for the host to start." : "Waiting for everyone to be ready."}</p>
        {reconnecting && <p className="notice warning" role="status">Reconnecting…</p>}
        {notice && <p className="notice" role="status">{notice.text}</p>}
      </div>
    </section>
  )
}

function Results({ view, send, leave, reconnecting }: {
  view: RoomView
  send: (action: string, payload?: unknown) => void
  leave: () => void
  reconnecting: boolean
}) {
  if (!view.result) return null
  const { winner, smuggler, reason } = view.result
  const smugglerSeat = view.players.find((player) => player.name === smuggler)
  return (
    <section className="result card" data-winner={winner}>
      <div className="result-art" data-winner={winner} aria-hidden="true" />
      <div className="result-mark" aria-hidden="true"><Icon name={winner === "crew" ? "boat" : "smuggler"} size={44} /></div>
      <p className="eyebrow">Shift complete</p>
      <h1 className="section-title">{winner === "crew" ? "Crew wins" : "Smuggler wins"}</h1>
      <strong>{view.quota ? view.delivered + " orders served, " + view.quota + " needed" : view.delivered + " of " + view.crates.length + " crates delivered"}</strong>
      <p>{reason}</p>
      <dl>
        <div><dt>Smuggler</dt><dd className="result-smuggler">
          {smugglerSeat && <PlayerAvatar slot={smugglerSeat.slot} size={32} />}
          <bdi style={smugglerSeat && { color: seatColor(smugglerSeat.slot) }}>{smuggler}</bdi>
          {smugglerSeat?.bot ? " · Bot" : ""}
        </dd></div>
        {view.dockWork && <div><dt>Harbor jobs you completed</dt><dd>{view.dockWork.contribution}</dd></div>}
        <div><dt>{view.quota ? "Orders you loaded" : "Crates you loaded"}</dt><dd>{view.me.deliveries}</dd></div>
        <div><dt>Findings you shared</dt><dd>{view.me.sharedFindings}</dd></div>
      </dl>
      <RoundStory story={view.result.story} players={view.players} smugglerSlot={smugglerSeat?.slot ?? null} />
      {view.telemetry && <><TelemetryNotice /><SurveyCard send={send} /></>}
      {view.me.slot === view.host ? <button className="primary" type="button"
        disabled={reconnecting} onClick={() => send("again")}>Play again</button> :
        <p>{reconnecting ? "Reconnecting…" : "Waiting for the host to start a rematch."}</p>}
      <button className="quiet" type="button" onClick={leave}>Leave room</button>
    </section>
  )
}

function App() {
  const session = useRef<Session | null>(null)
  const [view, setView] = useState<View | null>(null)
  const [busy, setBusy] = useState(false)
  const [name, setName] = useState("")
  const [practice, setPractice] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const noticeId = useRef(0)
  const [error, setError] = useState("")
  const [reconnecting, setReconnecting] = useState(false)
  const previousPhase = useRef<RoomView["phase"] | null>(null)

  function send(action: string, payload?: unknown) {
    if (!reconnecting) session.current?.room.send(action, payload)
  }

  function clearSession() {
    const active = session.current
    session.current = null
    active?.movement.dispose()
    setBusy(false)
    setReconnecting(false)
    setView(null)
    setNotice(null)
    setSettingsOpen(false)
    previousPhase.current = null
    return active
  }

  function leave() {
    void exitPlayMode()
    const active = clearSession()
    if (active) void active.room.leave()
    history.replaceState(null, "", location.pathname)
  }

  async function open(name: string, code?: string) {
    if (busy) return
    setBusy(true)
    setError("")
    setNotice(null)
    try {
      const room = await openRoom(name, code)
      room.reconnection.minUptime = 0
      const movement = new MovementSession(room)
      session.current = { room, movement }
      room.onMessage("view", (value: RoomView) => {
        if (session.current?.room !== room) return
        if (previousPhase.current !== value.phase) setNotice(null)
        previousPhase.current = value.phase
        movement.updateView(value)
        setView({ value, receivedAt: performance.now() })
        setBusy(false)
      })
      room.onMessage("notice", (value: string) => {
        if (session.current?.room === room) setNotice({ text: value, id: ++noticeId.current })
      })
      room.onMessage("movement", (bytes: Uint8Array) => movement.receive(bytes))
      room.onMessage("claimAck", (ack: ClaimAck) => {
        if (session.current?.room !== room || !ack || ack.ok) return
        const text = ack.reason === "rate_limited" ? "Wait a moment before sending another claim."
          : ack.reason === "limit" ? "You have reached the claim limit for this meeting."
            : ack.reason === "closed" ? "Claims are closed for this meeting." : "That claim could not be sent."
        setNotice({ text, id: ++noticeId.current })
      })
      room.onDrop(() => {
        if (session.current?.room !== room) return
        movement.setOnline(false)
        setReconnecting(true)
      })
      room.onReconnect(() => {
        if (session.current?.room !== room) return
        movement.setOnline(true)
        setReconnecting(false)
        room.send("sync")
      })
      room.onLeave(() => {
        if (session.current?.room !== room) return
        clearSession()
        setError("The connection to the room ended. Join again or create a new room.")
      })
      room.send("sync")
    } catch {
      setBusy(false)
      setError(code ? "Could not join this room. Check the code and ask whether the shift has started."
        : "Could not create a room. Check your connection and try again.")
    }
  }

  const received = view?.value
  const inShift = received?.phase === "intro" || received?.phase === "shift" || received?.phase === "audit" ||
    received?.phase === "meeting"
  const immersive = practice || inShift
  const openSettings = () => setSettingsOpen(true)
  return (
    <main data-screen={immersive ? "shift" : undefined}>
      {!immersive && (
        <header className="site-header">
          <div className="brand"><BrandMark /> Midnight Manifest</div>
          <div className="header-actions">
            <button className="quiet" type="button" onClick={openSettings} aria-haspopup="dialog">
              <Icon name="settings" />Settings
            </button>
            {session.current && received?.phase !== "results" && (
              <button className="quiet" type="button" onClick={leave}>Leave room</button>
            )}
          </div>
        </header>
      )}
      <Suspense fallback={<section className="card loading" role="status">Opening Lantern Market…</section>}>
        {practice ? <PracticeScreen exit={() => { void exitPlayMode(); setPractice(false) }} paused={settingsOpen} openSettings={openSettings} />
          : !received ? <Landing busy={busy} error={error} name={name} setName={setName}
              open={open} practice={() => { autoEnterPlayMode(); setPractice(true) }} />
            : received.phase === "lobby" ? <Lobby view={received} notice={notice} send={send} reconnecting={reconnecting} />
              : received.phase === "results" ? <Results view={received} send={send} leave={leave} reconnecting={reconnecting} />
                : session.current && view && <GameScreen view={received} receivedAt={view.receivedAt}
                  notice={notice} reconnecting={reconnecting} paused={settingsOpen} movement={session.current.movement}
                  send={send} openSettings={openSettings} leave={leave} />}
      </Suspense>
      {settingsOpen && (
        <SettingsDialog onClose={() => setSettingsOpen(false)}
          onLeave={session.current ? () => { setSettingsOpen(false); leave() } : undefined} />
      )}
    </main>
  )
}

createRoot(document.getElementById("root")!).render(<App />)
