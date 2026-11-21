export function Pedals({ available, held, hold, tap, release }: {
  available: boolean
  held: boolean
  hold: (value: boolean) => void
  tap: () => void
  release: () => void
}) {
  return <div className="pedal-controls" role="group" aria-label="Controle do acelerador">
    <button type="button" className="pedal" disabled={!available} aria-pressed={held}
      aria-describedby="pedal-help"
      onPointerDown={event => {
        if (event.button !== 0 || !event.isPrimary) return
        event.currentTarget.setPointerCapture(event.pointerId)
        hold(true)
      }}
      onPointerUp={() => hold(false)}
      onPointerCancel={() => hold(false)}
      onLostPointerCapture={() => hold(false)}
      onKeyDown={event => {
        if (event.key !== ' ' && event.key !== 'Enter') return
        event.preventDefault()
        hold(true)
      }}
      onKeyUp={event => {
        if (event.key !== ' ' && event.key !== 'Enter') return
        event.preventDefault()
        hold(false)
      }}
      onBlur={() => hold(false)}
      onClick={event => { if (event.detail === 0) tap() }}
    >Acelerar</button>
    <button type="button" className="pedal" disabled={!available} onClick={release}>Desacelerar</button>
    <span id="pedal-help">Segure para acelerar. Solte para voltar ao RPM alvo.</span>
  </div>
}
