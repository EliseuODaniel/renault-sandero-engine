import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Crosshair, Droplets, Power, Wrench, Zap } from 'lucide-react'
import { useState } from 'react'
import {
  washerFaultOrder,
  washerFaults,
  washerState,
  type WasherCommand,
  type WasherFault,
} from '../../engine/kinematics/washer'

type Props = {
  command: WasherCommand
  fault: WasherFault
  angle: number
  onCommand: (command: WasherCommand) => void
  onFault: (fault: WasherFault) => void
  onFocusPart: (partId: string) => void
}

const commandButtons: readonly { id: WasherCommand, label: string, hint: string }[] = [
  { id: 'front', label: 'Para-brisa', hint: '+12 V direta' },
  { id: 'rear', label: 'Vidro traseiro', hint: '-12 V invertida' },
  { id: 'off', label: 'Desligado', hint: '0 V' },
]

export function WasherControl({ command, fault, angle, onCommand, onFault, onFocusPart }: Props) {
  const [collapsed, setCollapsed] = useState(false)
  const sim = washerState(command, fault, angle)
  const guide = washerFaults[fault]
  const hasFault = fault !== 'none'
  const focusTarget = guide.faultPart === 'none' ? 'washerPump' : guide.faultPart

  return (
    <section className={`washer-panel${collapsed ? ' is-collapsed' : ''}`} aria-label="Lavador do para-brisa e diagnóstico de conserto">
      <div className="washer-head">
        <div>
          <span className="washer-kicker">LAVADOR DO PARA-BRISA · BOMBA BIDIRECIONAL 12 V · SANDERO 2018</span>
          <strong>{guide.title}</strong>
        </div>
        <div className="chassis-head-actions">
          <button
            type="button"
            className="secondary washer-focus-btn"
            onClick={() => onFocusPart(focusTarget)}
          >
            <Crosshair size={14} /> {hasFault ? 'Focar defeito no 3D' : 'Focar bomba 3D'}
          </button>
          <button
            type="button"
            className="secondary tray-collapse-btn"
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(v => !v)}
          >
            {collapsed ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            <span>{collapsed ? 'Expandir' : 'Recolher'}</span>
          </button>
        </div>
      </div>

      {!collapsed && <>
      <div className="washer-top-row">
        <div className="washer-commands" role="group" aria-label="Acionamento da alavanca do lavador">
          {commandButtons.map(item => (
            <button
              key={item.id}
              type="button"
              className="washer-cmd-btn"
              aria-pressed={command === item.id}
              onClick={() => onCommand(item.id)}
            >
              {item.id === 'off' ? <Power size={14} /> : <Droplets size={14} />}
              <span>{item.label}</span>
              <small>{item.hint}</small>
            </button>
          ))}
        </div>
        <div className="washer-legend" aria-label="Legenda dos fluxos 3D">
          <span><i className="dot-volt-pos" /> +12 V frente</span>
          <span><i className="dot-volt-neg" /> -12 V traseiro</span>
          <span><i className="dot-water" /> Água pressurizada</span>
          {hasFault && <span className="legend-fault">⚠ Local do defeito</span>}
        </div>
      </div>

      <dl className="washer-metrics" aria-label="Estado ao vivo do sistema">
        <div data-ok={sim.connectorActive ? 'true' : 'false'}>
          <dt><Zap size={12} /> Tensão elétrica</dt>
          <dd>{sim.voltageText}</dd>
        </div>
        <div data-ok={sim.audibleBuzz ? 'true' : 'false'}>
          <dt>Som da bomba</dt>
          <dd>{sim.soundText}</dd>
        </div>
        <div data-ok={!sim.diverterSwollen && sim.motorSpinning ? 'true' : 'false'}>
          <dt>Válvula desviadora</dt>
          <dd>{sim.diverterText}</dd>
        </div>
        <div data-ok={sim.frontSpray || sim.rearSpray ? 'true' : 'false'}>
          <dt>Saída nos esguichos</dt>
          <dd>{sim.sprayText}</dd>
        </div>
      </dl>

      <div className="washer-faults-block">
        <span className="washer-sublabel">
          <Wrench size={13} /> Simular defeito e ver como consertar (ordem de teste no Sandero 2018):
        </span>
        <div className="washer-fault-tabs" role="group" aria-label="Simulador de defeitos do lavador">
          {washerFaultOrder.map(id => {
            const item = washerFaults[id]
            return (
              <button
                key={id}
                type="button"
                className={`washer-fault-btn${id !== 'none' ? ' is-fault' : ''}`}
                aria-pressed={fault === id}
                onClick={() => {
                  onFault(id)
                  if (command === 'off') onCommand('front')
                }}
              >
                {id === 'none' ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
                <span>{item.short}</span>
              </button>
            )
          })}
        </div>

        <div className={`washer-diagnosis${hasFault ? ' has-fault' : ''}`}>
          <div>
            <h4>Sintoma no carro</h4>
            <p>{guide.symptom}</p>
          </div>
          <div>
            <h4>Como testar na prática</h4>
            <p>{guide.howToTest}</p>
          </div>
          <div>
            <h4>Como consertar</h4>
            <p>{guide.howToFix}</p>
          </div>
        </div>
      </div>
      </>}
    </section>
  )
}
