import { useMemo, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { chamberPressure } from '../../engine/combustion/pressure'
import { cylinderState } from '../../engine/kinematics/mechanism'
import { specification, type CylinderId } from '../../engine/specifications/b4d'
import { performanceAt, type Fuel } from '../../engine/telemetry/performance'
import { firingAngle, strokes, type Timing } from '../../engine/timing/cycle'
import { format } from '../controls/inputs'

const width = 560, height = 220
const plot = { x: 54, y: 18, w: 466, h: 161 }
const Y = (value: number, max: number) => plot.y + plot.h * (1 - value / max)
function line(samples: number[], max: number) {
  return samples.map((value, i) => `${i ? 'L' : 'M'}${(plot.x + plot.w * i / (samples.length - 1)).toFixed(2)},${Y(value, max).toFixed(2)}`).join('')
}

export function Charts({ fuel, rpm, cylinder, angle, timing }: {
  fuel: Fuel, rpm: number, cylinder: CylinderId, angle: number, timing: Timing
}) {
  const [view, setView] = useState<'performance' | 'pressure'>('performance')
  const [probe, setProbe] = useState<number>()
  const pressure = view === 'pressure'
  const limits = pressure ? { x: 720, y: 70 } : { x: 6500, y: 120 }
  const series = useMemo(() => Array.from({ length: 181 }, (_, i) => {
    const x = limits.x * i / 180
    if (pressure) return [chamberPressure(cylinderState(x + firingAngle(cylinder), cylinder, timing), timing), 0]
    const point = performanceAt(x, fuel)
    return [point.torque, point.power]
  }), [pressure, fuel, timing, cylinder, limits.x])
  const readingX = probe ?? (pressure ? cylinderState(angle, cylinder, timing).phase : rpm)
  const values = pressure ? [chamberPressure(cylinderState(readingX + firingAngle(cylinder), cylinder, timing), timing)]
    : [performanceAt(readingX, fuel).torque, performanceAt(readingX, fuel).power]
  const x = plot.x + plot.w * readingX / limits.x
  const track = (event: PointerEvent<SVGSVGElement>) => {
    const r = event.currentTarget.getBoundingClientRect()
    const portion = ((event.clientX - r.left) / r.width * width - plot.x) / plot.w
    setProbe(Math.min(limits.x, Math.max(0, portion * limits.x)))
  }
  const key = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
    event.preventDefault()
    const delta = (event.key === 'ArrowRight' ? 1 : -1) * limits.x / 100
    setProbe(Math.min(limits.x, Math.max(0, readingX + delta)))
  }
  return <div className="charts">
    <div className="segment">
      <button aria-pressed={!pressure} onClick={() => { setView('performance'); setProbe(undefined) }}>Potência e torque</button>
      <button aria-pressed={pressure} onClick={() => { setView('pressure'); setProbe(undefined) }}>Pressão no cilindro</button>
    </div>
    <div className="chart-header-row">
      <p className="chart-description">{pressure
        ? `Cilindro ${cylinder} · Pressão absoluta teórica em um ciclo de quatro tempos.`
        : `${fuel === 'ethanol' ? 'Etanol' : 'Gasolina'} · Plena carga estimada a partir dos picos de catálogo.`}</p>
      <div className="chart-legend" aria-label="Legenda das curvas">
        {pressure ? (
          <span><i style={{ background: '#f0c44f' }} /> Pressão (bar)</span>
        ) : (
          <>
            <span><i style={{ background: '#f0c44f' }} /> Torque (N·m)</span>
            <span><i style={{ background: '#74bafa' }} /> Potência (cv)</span>
          </>
        )}
      </div>
    </div>
    <svg className="plot" viewBox={`0 0 ${width} ${height}`} tabIndex={0} role="img"
      aria-label={pressure ? 'Pressão teórica em bar por ângulo do ciclo' : 'Torque em newton-metro e potência em cv por RPM'}
      onPointerDown={track} onPointerMove={track} onPointerLeave={() => setProbe(undefined)} onKeyDown={key}>
      <text x={plot.x - 10} y={11} textAnchor="end" className="plot-unit">{pressure ? 'bar' : 'N·m / cv'}</text>
      {pressure && strokes.map((s, i) => <g key={s.name}>
        <rect x={plot.x + plot.w * i / 4} y={plot.y} width={plot.w / 4} height={plot.h} fill={s.color} opacity=".06" />
        <text x={plot.x + plot.w * (i + .5) / 4} y={34} textAnchor="middle">{s.name}</text>
      </g>)}
      {[0, .25, .5, .75, 1].map(t => <g key={t}>
        <line x1={plot.x} x2={plot.x + plot.w} y1={Y(t * limits.y, limits.y)} y2={Y(t * limits.y, limits.y)} className="plot-grid" />
        <text x={plot.x - 10} y={Y(t * limits.y, limits.y) + 4} textAnchor="end">{format(t * limits.y, t * limits.y % 1 ? 1 : 0)}</text>
      </g>)}
      {(pressure ? [0, 180, 360, 540, 720] : [0, 1500, 3500, 5000, 6500]).map(t => <text key={t}
        x={plot.x + plot.w * t / limits.x} y={201} textAnchor="middle">{format(t)}{pressure ? '°' : ''}</text>)}
      <path d={line(series.map(s => s[0]), limits.y)} className="curve gold" />
      {!pressure && <path d={line(series.map(s => s[1]), limits.y)} className="curve blue" />}
      {!pressure && [specification.peakTorqueRpm, specification.peakPowerRpm].map((peak, i) => {
        const value = performanceAt(peak, fuel)
        return <circle key={peak} cx={plot.x + plot.w * peak / limits.x} cy={Y(i ? value.power : value.torque, limits.y)}
          r={4} fill={i ? '#74bafa' : '#f0c44f'} stroke="#13161a" strokeWidth={1.5}>
          <title>{`Pico de catálogo · ${format(peak)} rpm`}</title></circle>
      })}
      <line x1={x} x2={x} y1={plot.y} y2={plot.y + plot.h} className="plot-cursor" />
      {values.map((v, i) => <circle key={i} cx={x} cy={Y(v, limits.y)} r={4} fill={i ? '#74bafa' : '#f0c44f'} />)}
    </svg>
    <div className="chart-values">
      <span>{format(readingX)} {pressure ? '° do ciclo' : 'RPM'}</span>
      <span style={{ '--series': '#f0c44f' } as CSSProperties}>{format(values[0], 1)} {pressure ? 'bar' : 'N·m'}</span>
      {!pressure && <span style={{ '--series': '#74bafa' } as CSSProperties}>{format(values[1], 1)} cv</span>}
    </div>
  </div>
}
