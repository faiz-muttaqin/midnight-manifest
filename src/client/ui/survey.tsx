import { useState } from "react"

/** Shown only when the server says it records anonymous gameplay events (`view.telemetry`). Never from the client's own guess. */
export function TelemetryNotice() {
  return (
    <p className="field-hint telemetry-notice">
      Anonymous gameplay events are recorded to improve the game. No names or IP addresses are stored.
    </p>
  )
}

type Answers = { mastery?: number; autonomy?: number; again?: "yes" | "maybe" | "no" }

const SCALE = [1, 2, 3, 4, 5] as const
const AGAIN = [["yes", "Yes"], ["maybe", "Maybe"], ["no", "No"]] as const

function Scale({ name, label, value, onChange }: { name: string; label: string; value?: number; onChange: (value: number) => void }) {
  return (
    <fieldset className="survey-item">
      <legend>{label}</legend>
      <div className="survey-scale" role="radiogroup" aria-label={label}>
        {SCALE.map((option) => (
          <label key={option} className="survey-choice" data-selected={value === option}>
            <input type="radio" name={name} value={option} checked={value === option} onChange={() => onChange(option)} />
            <span>{option}</span>
          </label>
        ))}
      </div>
      <p className="survey-ends"><span>1 Not at all</span><span>5 Very much</span></p>
    </fieldset>
  )
}

/**
 * An optional post-round card (A3): at most three fixed-choice items, no free text, anonymous, and it can be skipped. Shown only
 * when telemetry is on. Each item is optional; Send needs at least one answer.
 */
export function SurveyCard({ send }: { send: (action: string, payload?: unknown) => void }) {
  const [answers, setAnswers] = useState<Answers>({})
  const [state, setState] = useState<"open" | "sent" | "skipped">("open")
  if (state === "skipped") return null
  if (state === "sent") return <p className="survey-card" role="status">Thanks. Your answers were recorded anonymously.</p>
  const answered = Object.keys(answers).length > 0
  return (
    <section className="survey-card" aria-labelledby="survey-title">
      <h2 id="survey-title">Three quick questions</h2>
      <p className="field-hint">Optional and anonymous. Your answers are recorded without your name or address. You can skip this.</p>
      <Scale name="mastery" label="I felt I was getting better at the tasks." value={answers.mastery}
        onChange={(mastery) => setAnswers((current) => ({ ...current, mastery }))} />
      <Scale name="autonomy" label="I could choose what to do next." value={answers.autonomy}
        onChange={(autonomy) => setAnswers((current) => ({ ...current, autonomy }))} />
      <fieldset className="survey-item">
        <legend>Would you play another shift?</legend>
        <div className="survey-scale" role="radiogroup" aria-label="Would you play another shift?">
          {AGAIN.map(([option, text]) => (
            <label key={option} className="survey-choice" data-selected={answers.again === option}>
              <input type="radio" name="again" value={option} checked={answers.again === option}
                onChange={() => setAnswers((current) => ({ ...current, again: option }))} />
              <span>{text}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="survey-actions">
        <button type="button" className="primary" disabled={!answered}
          onClick={() => { send("survey", answers); setState("sent") }}>Send</button>
        <button type="button" className="quiet" onClick={() => setState("skipped")}>Skip</button>
      </div>
    </section>
  )
}
