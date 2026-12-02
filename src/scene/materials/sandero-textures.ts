import * as T from 'three'
import type { ClusterTelemetry } from '../../engine/specifications/sandero-trim'

function makeCanvas(width: number, height: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx || typeof ctx.createLinearGradient !== 'function' || typeof ctx.createImageData !== 'function') return null
  return canvas
}

/**
 * Placa Mercosul brasileira HD (1024×256) substituindo a textura pixelada original de 799 bytes.
 */
export function createMercosulPlateTexture(plate = 'SCE 2B18'): T.CanvasTexture | null {
  const canvas = makeCanvas(1024, 256)
  if (!canvas) return null
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  // Fundo branco metálico com leve gradiente e borda em relevo
  const bg = ctx.createLinearGradient(0, 0, 0, 256)
  bg.addColorStop(0, '#f4f7fb')
  bg.addColorStop(1, '#dce3ec')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 1024, 256)

  // Moldura escura externa
  ctx.strokeStyle = '#1b222c'
  ctx.lineWidth = 10
  ctx.strokeRect(5, 5, 1014, 246)

  // Faixa azul oficial Mercosul
  const blue = ctx.createLinearGradient(0, 0, 0, 68)
  blue.addColorStop(0, '#0b3d91')
  blue.addColorStop(1, '#072a6b')
  ctx.fillStyle = blue
  ctx.fillRect(10, 10, 1004, 62)

  // Emblema Mercosul à esquerda (4 estrelas + arco)
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(54, 48, 22, Math.PI * 1.15, Math.PI * 1.85)
  ctx.stroke()
  ctx.fillStyle = '#ffffff'
  for (const [sx, sy] of [[42, 34], [52, 26], [64, 30], [56, 39]]) {
    ctx.beginPath()
    ctx.arc(sx, sy, 2.6, 0, Math.PI * 2)
    ctx.fill()
  }

  // Texto BRASIL centralizado
  ctx.fillStyle = '#ffffff'
  ctx.font = '700 36px "Segoe UI", system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('BRASIL', 512, 42)

  // Bandeira do Brasil à direita
  ctx.fillStyle = '#009c3b'
  ctx.fillRect(920, 21, 74, 42)
  ctx.fillStyle = '#ffdf00'
  ctx.beginPath()
  ctx.moveTo(957, 25)
  ctx.lineTo(988, 42)
  ctx.lineTo(957, 59)
  ctx.lineTo(926, 42)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#002776'
  ctx.beginPath()
  ctx.arc(957, 42, 10.5, 0, Math.PI * 2)
  ctx.fill()

  // Sigla BR inferior esquerda + QR decorativo
  ctx.fillStyle = '#1b2738'
  ctx.font = '800 30px "Segoe UI", system-ui, sans-serif'
  ctx.textAlign = 'left'
  ctx.fillText('BR', 28, 222)
  ctx.fillStyle = '#253142'
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      if ((r + c * 2) % 2 === 0) ctx.fillRect(28 + c * 6, 92 + r * 6, 4.5, 4.5)
    }
  }

  // Caracteres estampados da placa (estilo FE-Schrift)
  ctx.fillStyle = '#11161f'
  ctx.font = '900 132px "Cascadia Mono", "Consolas", monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(plate, 536, 166)

  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.flipY = false // UVs do GLB (Mat_tablice) usam convenção glTF (v=0 no topo, v=1 na base)
  tex.anisotropy = 8
  return tex
}

/**
 * Emblemas cromados traseiros do Renault Sandero 1.0 SCe 2018 Brasil (S A N D E R O · 1.0 SCe · FLEX).
 */
export function createTailgateBadgeTexture(): T.CanvasTexture | null {
  const canvas = makeCanvas(1024, 160)
  if (!canvas) return null
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.clearRect(0, 0, 1024, 160)

  const chrome = ctx.createLinearGradient(0, 20, 0, 120)
  chrome.addColorStop(0, '#ffffff')
  chrome.addColorStop(0.45, '#cfd8e4')
  chrome.addColorStop(0.55, '#8a95a5')
  chrome.addColorStop(1, '#eef3f9')

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = chrome
  ctx.shadowColor = 'rgba(0,0,0,0.65)'
  ctx.shadowBlur = 6
  ctx.shadowOffsetY = 2
  ctx.font = '700 62px "Segoe UI", system-ui, sans-serif'
  ctx.fillText('S A N D E R O', 512, 72)

  ctx.font = '700 28px "Segoe UI", system-ui, sans-serif'
  ctx.fillStyle = '#e7edf5'
  ctx.fillText('1.0 SCe  ·  FLEX', 512, 130)

  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/**
 * Textura PBR procedural de plástico granulado automotivo (bumpMap para painel e portas).
 */
export function createDashboardGrainTexture(): T.CanvasTexture | null {
  const canvas = makeCanvas(256, 256)
  if (!canvas) return null
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const img = ctx.createImageData(256, 256)
  let seed = 1337
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.round(115 + rand() * 34)
    img.data[i] = v
    img.data[i + 1] = v
    img.data[i + 2] = v
    img.data[i + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  const tex = new T.CanvasTexture(canvas)
  tex.wrapS = T.RepeatWrapping
  tex.wrapT = T.RepeatWrapping
  tex.repeat.set(14, 14)
  return tex
}

/**
 * Textura PBR procedural de trama 3D dos bancos Expression / Vibe 2018.
 */
export function createSeatFabricTexture(): T.CanvasTexture | null {
  const canvas = makeCanvas(128, 128)
  if (!canvas) return null
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.fillStyle = '#252a32'
  ctx.fillRect(0, 0, 128, 128)
  for (let y = 0; y < 128; y += 8) {
    for (let x = 0; x < 128; x += 8) {
      ctx.fillStyle = (x + y) % 16 === 0 ? '#313844' : '#1e232a'
      ctx.fillRect(x + 1, y + 1, 6, 6)
      ctx.fillStyle = '#3c4553'
      ctx.fillRect(x + 2, y + 2, 2, 2)
    }
  }
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.wrapS = T.RepeatWrapping
  tex.wrapT = T.RepeatWrapping
  tex.repeat.set(18, 18)
  return tex
}

/**
 * Quadro de instrumentos 2018 vivo (3 mostradores: Conta-giros · Velocímetro · LCD Digital + GSI + Luzes-espia).
 */
export function createLiveClusterCanvas() {
  const canvas = makeCanvas(1024, 340)
  if (!canvas) return null
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  let lastKey = ''

  function drawDial(
    cx: number,
    cy: number,
    r: number,
    maxVal: number,
    step: number,
    value: number,
    unit: string,
    redStart?: number,
    labelDiv = 1,
  ) {
    // Fundo preto acetinado com iluminação branca 2018
    const bg = ctx!.createRadialGradient(cx, cy, r * 0.15, cx, cy, r)
    bg.addColorStop(0, '#141923')
    bg.addColorStop(1, '#090c11')
    ctx!.fillStyle = bg
    ctx!.beginPath()
    ctx!.arc(cx, cy, r, 0, Math.PI * 2)
    ctx!.fill()

    // Anel cromo-acetinado externo
    ctx!.strokeStyle = '#aeb8c6'
    ctx!.lineWidth = 6
    ctx!.beginPath()
    ctx!.arc(cx, cy, r - 3, 0, Math.PI * 2)
    ctx!.stroke()

    const startA = Math.PI * 0.78
    const sweep = Math.PI * 1.44

    // Faixa vermelha (redline 6.250–7.000 rpm)
    if (redStart != null) {
      const a0 = startA + sweep * (redStart / maxVal)
      const a1 = startA + sweep
      ctx!.strokeStyle = '#e53935'
      ctx!.lineWidth = 10
      ctx!.beginPath()
      ctx!.arc(cx, cy, r - 18, a0, a1)
      ctx!.stroke()
    }

    // Marcações e números brancos
    const count = Math.round(maxVal / step)
    for (let i = 0; i <= count; i++) {
      const frac = i / count
      const a = startA + sweep * frac
      const isMajor = i % 2 === 0 || maxVal <= 7000
      const rIn = r - (isMajor ? 28 : 20)
      const rOut = r - 11
      const inRed = redStart != null && i * step >= redStart
      ctx!.strokeStyle = inRed ? '#ff5252' : '#eef3fa'
      ctx!.lineWidth = isMajor ? 3 : 1.5
      ctx!.beginPath()
      ctx!.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn)
      ctx!.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut)
      ctx!.stroke()

      if (isMajor) {
        const nr = r - 48
        ctx!.fillStyle = inRed ? '#ff6b6b' : '#f2f6fc'
        ctx!.font = '700 22px "Segoe UI", system-ui, sans-serif'
        ctx!.textAlign = 'center'
        ctx!.textBaseline = 'middle'
        ctx!.fillText(String(Math.round((i * step) / labelDiv)), cx + Math.cos(a) * nr, cy + Math.sin(a) * nr)
      }
    }

    ctx!.fillStyle = '#9aa8ba'
    ctx!.font = '600 15px "Cascadia Mono", monospace'
    ctx!.textAlign = 'center'
    ctx!.fillText(unit, cx, cy + r * 0.44)

    // Ponteiro vermelho iluminado
    const clamped = Math.max(0, Math.min(maxVal, value))
    const needleA = startA + sweep * (clamped / maxVal)
    ctx!.save()
    ctx!.translate(cx, cy)
    ctx!.rotate(needleA)
    ctx!.fillStyle = '#ff4b3a'
    ctx!.beginPath()
    ctx!.moveTo(-18, -4)
    ctx!.lineTo(r - 22, -1.8)
    ctx!.lineTo(r - 22, 1.8)
    ctx!.lineTo(-18, 4)
    ctx!.closePath()
    ctx!.fill()
    ctx!.fillStyle = '#c8d2df'
    ctx!.beginPath()
    ctx!.arc(0, 0, 14, 0, Math.PI * 2)
    ctx!.fill()
    ctx!.fillStyle = '#1b2028'
    ctx!.beginPath()
    ctx!.arc(0, 0, 7, 0, Math.PI * 2)
    ctx!.fill()
    ctx!.restore()
  }

  function update(data: ClusterTelemetry) {
    const rpmQ = Math.round(data.rpm / 25) * 25
    const spdQ = Math.round(data.speedKmh)
    const key = `${rpmQ}|${spdQ}|${data.gear}|${data.fuel}|${data.engineOn}|${data.gsi}|${data.lamps.abs}|${data.lamps.brake}|${data.lamps.lowBeam}|${data.lamps.hazard}|${data.lamps.reverseF15Fault}`
    if (key === lastKey) return
    lastKey = key

    ctx!.fillStyle = '#0a0d12'
    ctx!.fillRect(0, 0, 1024, 340)

    // 1) Conta-giros esquerdo (0–7 x1000 RPM)
    drawDial(184, 174, 138, 7000, 500, data.rpm, 'x1000 RPM', 6250, 1000)

    // 2) Velocímetro central (0–200 km/h)
    drawDial(512, 170, 148, 200, 10, data.speedKmh, 'km/h', undefined, 1)

    // 3) Mostrador direito: Computador de bordo LCD + GSI + Luzes-espia
    const rx = 840
    const ry = 174
    const rr = 138
    ctx!.fillStyle = '#0c1017'
    ctx!.beginPath()
    ctx!.arc(rx, ry, rr, 0, Math.PI * 2)
    ctx!.fill()
    ctx!.strokeStyle = '#aeb8c6'
    ctx!.lineWidth = 6
    ctx!.beginPath()
    ctx!.arc(rx, ry, rr - 3, 0, Math.PI * 2)
    ctx!.stroke()

    // Tela LCD âmbar/branca 2018
    ctx!.fillStyle = data.engineOn ? '#1b2d42' : '#121821'
    ctx!.fillRect(rx - 86, ry - 72, 172, 118)
    ctx!.strokeStyle = '#3f5f82'
    ctx!.lineWidth = 2
    ctx!.strokeRect(rx - 86, ry - 72, 172, 118)

    // Barras de combustível à esquerda da tela LCD
    for (let i = 0; i < 6; i++) {
      ctx!.fillStyle = i < 5 ? '#7bd7ff' : '#26384b'
      ctx!.fillRect(rx - 76, ry + 26 - i * 16, 14, 10)
    }

    // Marcha + GSI (Gear Shift Indicator)
    ctx!.fillStyle = data.gear === 'R' ? '#ff8f7e' : '#f4cf63'
    ctx!.font = '800 40px "Cascadia Mono", monospace'
    ctx!.textAlign = 'center'
    ctx!.textBaseline = 'middle'
    ctx!.fillText(data.gear === 'N' ? 'N' : data.gear === 'R' ? 'R' : `${data.gear}ª`, rx + 10, ry - 36)

    if (data.gsi) {
      ctx!.fillStyle = '#5ef29d'
      ctx!.font = '700 22px "Segoe UI", sans-serif'
      ctx!.fillText(data.gsi === 'up' ? '▲ SUBIR' : '▼ REDUZ', rx + 12, ry + 2)
    } else {
      ctx!.fillStyle = '#a8d9ff'
      ctx!.font = '600 18px "Cascadia Mono", monospace'
      ctx!.fillText(`${Math.round(data.speedKmh)} km/h`, rx + 12, ry + 2)
    }

    ctx!.fillStyle = '#d3e7ff'
    ctx!.font = '600 15px "Cascadia Mono", monospace'
    ctx!.fillText(`${data.fuel === 'ethanol' ? 'ETANOL' : 'GASOL.'} · 48.210 km`, rx + 2, ry + 32)

    // Luzes-espia inferiores
    const lampDefs: [string, boolean, string][] = [
      ['BAT', data.lamps.battery, '#ff4d4d'],
      ['ÓLEO', data.lamps.oil, '#ff5252'],
      ['ABS', data.lamps.abs, '#ffae33'],
      ['(!)', data.lamps.brake, '#ff4444'],
      ['FAROL', data.lamps.lowBeam, '#4de88a'],
      ['◄►', data.lamps.hazard, '#4de88a'],
    ]
    lampDefs.forEach(([label, active, color], idx) => {
      const lx = rx - 66 + (idx % 3) * 66
      const ly = ry + 66 + Math.floor(idx / 3) * 24
      ctx!.fillStyle = active ? color : '#252d3a'
      ctx!.font = '700 13px "Cascadia Mono", monospace'
      ctx!.textAlign = 'center'
      ctx!.fillText(label, lx, ly)
    })

    texture.needsUpdate = true
  }

  return { texture, update, dispose: () => texture.dispose() }
}

/**
 * Central Multimídia Media Nav Evolution 7" (Eco Scoring / Eco Coaching + Câmera de Ré dinâmica ao engatar R).
 */
export function createLiveMediaNavCanvas() {
  const canvas = makeCanvas(512, 300)
  if (!canvas) return null
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  let lastKey = ''

  function update(data: ClusterTelemetry, steerDeg: number) {
    const steerQ = Math.round(steerDeg)
    const key = `${data.gear}|${data.ecoScore}|${data.engineOn}|${data.fuel}|${steerQ}|${data.lamps.reverseF15Fault}`
    if (key === lastKey) return
    lastKey = key

    // Fundo escuro interface Media Nav Evolution
    ctx!.fillStyle = '#0e131b'
    ctx!.fillRect(0, 0, 512, 300)

    // Barra superior Media Nav
    ctx!.fillStyle = '#1b2432'
    ctx!.fillRect(0, 0, 512, 36)
    ctx!.fillStyle = '#f2c84b'
    ctx!.font = '700 15px "Segoe UI", system-ui, sans-serif'
    ctx!.textAlign = 'left'
    ctx!.textBaseline = 'middle'
    ctx!.fillText('MEDIA NAV EVOLUTION · SANDERO 2018', 14, 18)
    ctx!.fillStyle = '#c8d4e3'
    ctx!.textAlign = 'right'
    ctx!.font = '600 14px "Cascadia Mono", monospace'
    ctx!.fillText(data.fuel === 'ethanol' ? 'FLEX · ETA' : 'FLEX · GAS', 498, 18)

    if (data.gear === 'R') {
      // Modo Câmera de Ré automática com linhas guia que acompanham o esterçamento steerDeg!
      const road = ctx!.createLinearGradient(0, 36, 0, 300)
      road.addColorStop(0, '#182230')
      road.addColorStop(0.35, '#2b3340')
      road.addColorStop(1, '#1d222b')
      ctx!.fillStyle = road
      ctx!.fillRect(0, 36, 512, 264)

      // Horizonte / guia de meio-fio
      ctx!.strokeStyle = 'rgba(255,255,255,0.16)'
      ctx!.lineWidth = 2
      ctx!.beginPath()
      ctx!.moveTo(0, 118)
      ctx!.lineTo(512, 118)
      ctx!.stroke()

      // Trajetória dinâmica curvando conforme steerDeg
      const bend = -steerDeg * 3.1
      const bands: [number, number, string][] = [
        [285, 222, '#ff4d4d'],
        [222, 168, '#f5c542'],
        [168, 122, '#4ee08a'],
      ]
      for (const [y0, y1, color] of bands) {
        const t0 = (285 - y0) / 163
        const t1 = (285 - y1) / 163
        const hw0 = 178 - t0 * 78
        const hw1 = 178 - t1 * 78
        const cx0 = 256 + bend * t0 * t0
        const cx1 = 256 + bend * t1 * t1
        ctx!.strokeStyle = color
        ctx!.lineWidth = 5
        ctx!.beginPath()
        ctx!.moveTo(cx0 - hw0, y0)
        ctx!.lineTo(cx1 - hw1, y1)
        ctx!.moveTo(cx0 + hw0, y0)
        ctx!.lineTo(cx1 + hw1, y1)
        ctx!.stroke()
        ctx!.lineWidth = 2.5
        ctx!.beginPath()
        ctx!.moveTo(cx1 - hw1, y1)
        ctx!.lineTo(cx1 + hw1, y1)
        ctx!.stroke()
      }

      ctx!.fillStyle = data.lamps.reverseF15Fault ? 'rgba(130,24,24,0.88)' : 'rgba(12,17,24,0.82)'
      ctx!.fillRect(14, 48, 484, 36)
      ctx!.fillStyle = data.lamps.reverseF15Fault ? '#ffd0c7' : '#8ef5b4'
      ctx!.font = '700 15px "Segoe UI", system-ui, sans-serif'
      ctx!.textAlign = 'center'
      ctx!.fillText(
        data.lamps.reverseF15Fault
          ? '⚠ FUSÍVEL F15 ABERTO — LUZ DE RÉ APAGADA'
          : `CÂMERA DE RÉ ATIVA · ESTERÇAMENTO ${steerDeg > 0 ? '+' : ''}${Math.round(steerDeg)}°`,
        256,
        66,
      )
    } else {
      // Modo Eco Scoring & Eco Coaching 2018
      ctx!.fillStyle = '#141c28'
      ctx!.fillRect(16, 52, 232, 168)
      ctx!.strokeStyle = '#2d3b50'
      ctx!.lineWidth = 2
      ctx!.strokeRect(16, 52, 232, 168)

      ctx!.fillStyle = '#8fd8ff'
      ctx!.font = '700 14px "Cascadia Mono", monospace'
      ctx!.textAlign = 'left'
      ctx!.fillText('ECO SCORING', 30, 74)

      ctx!.fillStyle = data.ecoScore >= 70 ? '#5ef29d' : data.ecoScore >= 45 ? '#f5c542' : '#ff6b5b'
      ctx!.font = '800 54px "Cascadia Mono", monospace'
      ctx!.fillText(`${data.ecoScore}`, 30, 128)
      ctx!.fillStyle = '#9aa8ba'
      ctx!.font = '600 18px "Cascadia Mono", monospace'
      ctx!.fillText('/100', 112, 136)

      // Barra Eco
      ctx!.fillStyle = '#222d3d'
      ctx!.fillRect(30, 174, 204, 14)
      ctx!.fillStyle = data.ecoScore >= 70 ? '#4ee08a' : data.ecoScore >= 45 ? '#f5c542' : '#ff6b5b'
      ctx!.fillRect(30, 174, Math.round(204 * (data.ecoScore / 100)), 14)

      // Bloco direito: Telemetria + GPS estilizado
      ctx!.fillStyle = '#141c28'
      ctx!.fillRect(264, 52, 232, 168)
      ctx!.strokeStyle = '#2d3b50'
      ctx!.strokeRect(264, 52, 232, 168)

      ctx!.fillStyle = '#f2c84b'
      ctx!.font = '700 14px "Cascadia Mono", monospace'
      ctx!.fillText('DRIVING ECO²', 278, 74)
      ctx!.fillStyle = '#eef3fa'
      ctx!.font = '700 24px "Cascadia Mono", monospace'
      ctx!.fillText(`${Math.round(data.rpm)} rpm`, 278, 114)
      ctx!.fillStyle = '#8fd8ff'
      ctx!.fillText(`${Math.round(data.speedKmh)} km/h · ${data.gear === 'N' ? 'N' : `${data.gear}ª`}`, 278, 152)
      ctx!.fillStyle = '#9eb0c4'
      ctx!.font = '600 13px "Segoe UI", system-ui, sans-serif'
      ctx!.fillText('B4D HS · 1.0 12V SCe', 278, 192)

      // Faixa inferior Eco Coaching
      ctx!.fillStyle = '#182230'
      ctx!.fillRect(16, 236, 480, 48)
      ctx!.fillStyle = '#e8f0fa'
      ctx!.font = '600 15px "Segoe UI", system-ui, sans-serif'
      ctx!.textAlign = 'center'
      ctx!.fillText(data.ecoTip, 256, 260)
    }

    texture.needsUpdate = true
  }

  return { texture, update, dispose: () => texture.dispose() }
}
