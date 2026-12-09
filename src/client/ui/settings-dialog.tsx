import { Icon } from "../icons"
import { useSettings, useTouchControls, type CameraSetting, type FullscreenSetting, type MotionSetting, type ScenerySetting, type TextSize, type TouchMode } from "../settings"
import { Modal } from "./modal"

function Choice<T extends string>({ legend, name, value, options, hint, onChange }: {
  legend: string
  name: string
  value: T
  options: readonly (readonly [T, string])[]
  hint?: string
  onChange: (value: T) => void
}) {
  return (
    <fieldset className="setting">
      <legend>{legend}</legend>
      <div className="segmented">
        {options.map(([option, label]) => (
          <label key={option}>
            <input type="radio" name={name} checked={value === option} onChange={() => onChange(option)} />
            <span>{label}</span>
            <Icon name="check" size={16} />
          </label>
        ))}
      </div>
      {hint && <p className="setting-hint">{hint}</p>}
    </fieldset>
  )
}

const motionOptions = [["system", "Match device"], ["reduce", "Reduce"], ["full", "Full"]] as const
const touchOptions = [["joystick", "Joystick"], ["dpad", "D-pad"]] as const
const textOptions = [["default", "Default"], ["large", "Large"]] as const
const cameraOptions = [["standard", "Standard"], ["perspective", "Perspective"]] as const
const sceneryOptions = [["current", "Current"], ["preview", "Preview"]] as const
const fullscreenOptions = [["auto", "On"], ["off", "Off"]] as const

export function SettingsDialog({ onClose, onLeave }: { onClose: () => void; onLeave?: () => void }) {
  const [settings, update] = useSettings()
  const touch = useTouchControls()
  return (
    <Modal className="settings-dialog" labelledBy="settings-title" onClose={onClose}>
      <div className="sheet-body">
        <div className="sheet-head">
          <h2 id="settings-title" data-autofocus tabIndex={-1}>Settings</h2>
          <button type="button" className="quiet icon-button" onClick={onClose} aria-label="Close settings">
            <Icon name="close" />
          </button>
        </div>
        <Choice<MotionSetting> legend="Motion" name="motion" value={settings.motion} options={motionOptions}
          hint="Match device follows your system setting." onChange={(motion) => update({ motion })} />
        <Choice<TouchMode> legend="Touch controls" name="touch" value={touch.mode} options={touchOptions}
          hint="Applies on touch screens. Keyboard play uses WASD or arrow keys and E."
          onChange={(value) => update({ touch: value })} />
        <Choice<TextSize> legend="Text size" name="text" value={settings.text} options={textOptions}
          onChange={(text) => update({ text })} />
        <Choice<CameraSetting> legend="Camera" name="camera" value={settings.camera} options={cameraOptions}
          hint="Both follow you around the dock. Perspective adds a mild depth effect and is an experiment."
          onChange={(camera) => update({ camera })} />
        <Choice<ScenerySetting> legend="Scenery" name="scenery" value={settings.scenery} options={sceneryOptions}
          hint="Preview adds an experimental storehouse behind the Warehouse. It is decoration only: cargo, reach and movement do not change."
          onChange={(scenery) => update({ scenery })} />
        <Choice<FullscreenSetting> legend="Full screen when playing" name="fullscreen" value={settings.fullscreen}
          options={fullscreenOptions}
          hint="On phones and tablets, Ready and Practice switch to full screen and landscape where the browser allows it. iPhone browsers do not, so turn the phone sideways."
          onChange={(fullscreen) => update({ fullscreen })} />
        <p className="setting-hint">Settings are saved on this device.</p>
        <div className="sheet-actions">
          {onLeave && <button type="button" className="quiet" onClick={onLeave}><Icon name="close" />Leave room</button>}
          <button type="button" className="primary" onClick={onClose}>Done</button>
        </div>
      </div>
    </Modal>
  )
}
