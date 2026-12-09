const element = (id) => document.getElementById(id)
const panels = [...document.querySelectorAll(".panel")]
const sceneButtons = [...document.querySelectorAll("[data-go]")]
const sceneDisplay = {
  invite: { location: "Lantern Market" },
  lobby: { location: "Lantern Market" },
  practice: { location: "Warehouse" },
  shift: { location: "Weighhouse", clock: "04:12 left", cargo: "2 / 3 crates" },
  audit: { location: "East Pier · West Pier", clock: "Audit", cargo: "2 / 3 crates" },
  results: { location: "Departure" },
}

function showScene(scene) {
  const display = sceneDisplay[scene]
  for (const panel of panels) {
    panel.hidden = panel.dataset.scene !== scene
  }
  for (const button of sceneButtons) {
    if (button.dataset.go === scene) {
      button.setAttribute("aria-current", "step")
    } else {
      button.removeAttribute("aria-current")
    }
  }

  element("market").dataset.scene = scene
  element("location").textContent = display.location
  element("hud").hidden = !display.clock
  element("clock").textContent = display.clock ?? ""
  element("cargo").textContent = display.cargo ?? ""
  element(scene + "-title").focus()
}

function downloadMap() {
  const button = element("map-button")
  button.disabled = true
  button.textContent = "Downloading…"
  element("map-status").textContent = "Downloading Lantern Market…"

  setTimeout(() => {
    button.hidden = true
    element("map-status").textContent = "Lantern Market is ready on this device."
    element("seat-status").textContent = "Map ready"
    element("ready-button").hidden = false
    if (element("market").dataset.scene === "lobby") {
      element("ready-button").focus()
    }
  }, 550)
}

function inspectPracticeCrate() {
  element("inspect-button").hidden = true
  element("practice-crate").setAttribute("aria-label", "Crate with a triangle seal")
  element("practice-mark").hidden = false
  element("practice-prompt").textContent = "Pick the same seal as the one on the crate."
  element("seal-options").hidden = false
  element("seal-options").setAttribute("aria-label", "Match the crate’s triangle seal")
  element("seal-options").querySelector("button").focus()
}

function checkSeal(seal) {
  const correct = seal === "triangle"
  const feedback = element("practice-feedback")
  feedback.hidden = false
  feedback.textContent = correct
    ? "Seal matched. The crate is ready for weighing."
    : "Look for the seal with three corners."

  if (correct) {
    element("seal-options").hidden = true
    element("skip-practice").hidden = true
    element("practice-start").hidden = false
    element("practice-start").focus()
  }
}

function showClue() {
  element("shift-clue").hidden = false
  element("check-button").hidden = true
  element("share-button").hidden = false
  element("share-button").focus()
}

function shareClue() {
  element("share-button").hidden = true
  element("shift-status").hidden = false
  element("audit-button").hidden = false
  element("audit-button").focus()
}

function setResult(crewWins) {
  const winner = crewWins ? "crew" : "smuggler"
  document.querySelector(".results").dataset.winner = winner
  element("market").dataset.winner = winner
  element("results-title").textContent = crewWins ? "Crew wins" : "Smuggler wins"
  element("result-score").textContent = crewWins ? "3 of 3 crates delivered" : "2 of 3 crates delivered"
  element("result-story").textContent = crewWins
    ? "East Pier’s log uncovered the false seal. The crew verified the replacement crate and loaded it before departure."
    : "The crew audited West Pier. The false seal at East Pier held up the last crate until the ship left."
  element("result-detail-label").textContent = crewWins ? "Key evidence" : "Sabotage"
  element("result-detail").textContent = crewWins ? "Seal mismatch · Crate 03" : "False seal · Crate 03"
}

function rematch() {
  element("practice-prompt").textContent = "Inspect a crate to see its seal."
  element("practice-crate").setAttribute("aria-label", "Uninspected crate")
  element("seal-options").setAttribute("aria-label", "Match the crate seal")
  for (const id of ["inspect-button", "skip-practice", "check-button"]) {
    element(id).hidden = false
  }
  for (const id of ["practice-mark", "seal-options", "practice-feedback", "practice-start", "shift-clue",
    "shift-status", "share-button", "audit-button"]) {
    element(id).hidden = true
  }
  element("vote").reset()
  setResult(true)
  showScene("lobby")
}

const actions = {
  join: () => showScene("lobby"),
  map: downloadMap,
  practice: () => showScene("practice"),
  inspect: inspectPracticeCrate,
  shift: () => showScene("shift"),
  check: showClue,
  share: shareClue,
  audit: () => showScene("audit"),
  rematch,
  lobby: () => showScene("lobby"),
}

document.addEventListener("click", (event) => {
  const button = event.target.closest("button")
  if (!button) return
  const { go, seal, action } = button.dataset
  if (go) showScene(go)
  if (seal) checkSeal(seal)
  if (action) actions[action]()
})

element("vote").addEventListener("submit", (event) => {
  event.preventDefault()
  setResult(new FormData(event.currentTarget).get("pier") === "east")
  showScene("results")
})

setResult(true)
