import { MAX_ROTATION_SECONDS, MIN_ROTATION_SECONDS, type RotationMode } from '../../domain/config'
import { useAppConfig } from '../../app/useAppController'

const modes: Array<{ value: RotationMode; label: string; description: string }> = [
  { value: 'interval', label: 'Every interval', description: 'Rotate through all enabled content at a fixed time.' },
  { value: 'schedule', label: 'Schedule by time', description: 'Choose content groups on a daily, weekly, or dated grid.' },
  { value: 'none', label: 'Show only the first item', description: 'Hold the first item without automatic rotation.' },
]

export function ModePanel() {
  const { config, updateConfig } = useAppConfig()

  const setMode = (rotationMode: RotationMode) => {
    void updateConfig((current) => ({ ...current, rotationMode }))
  }

  return (
    <section className="panel mode-panel" aria-labelledby="playback-heading">
      <span className="eyebrow">Playback</span>
      <h2 id="playback-heading">Choose how the board runs</h2>
      <fieldset className="mode-options">
        <legend className="sr-only">Rotation mode</legend>
        {modes.map((mode) => (
          <label key={mode.value} className="mode-option">
            <input
              type="radio"
              aria-label={mode.label}
              name="rotation-mode"
              value={mode.value}
              checked={config.rotationMode === mode.value}
              onChange={() => setMode(mode.value)}
            />
            <span><strong>{mode.label}</strong><small>{mode.description}</small></span>
          </label>
        ))}
      </fieldset>
      <label className="field interval-field">
        <span>Rotation interval in seconds</span>
        <input
          type="number"
          min={MIN_ROTATION_SECONDS}
          max={MAX_ROTATION_SECONDS}
          value={config.rotateIntervalSeconds}
          onChange={(event) => {
            const seconds = Math.min(MAX_ROTATION_SECONDS, Math.max(MIN_ROTATION_SECONDS, Number(event.target.value) || MIN_ROTATION_SECONDS))
            void updateConfig((current) => ({ ...current, rotateIntervalSeconds: seconds }))
          }}
        />
      </label>
    </section>
  )
}
