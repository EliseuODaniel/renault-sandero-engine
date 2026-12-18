import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('stage')).toHaveAttribute('data-state', 'ready')
})

test('abre os sete modos com WebGL e seleciona controles contextuais', async ({ page }, testInfo) => {
  const exceptions: Error[] = []
  page.on('pageerror', error => exceptions.push(error))
  const stage = page.getByTestId('stage')
  const canvas = page.getByLabel('Modelo tridimensional do motor Renault')
  await expect(canvas).toBeVisible()
  await expect(stage).toHaveAttribute('data-level', 'car')
  await expect(stage).toHaveAttribute('data-scope', 'vehicle')
  await expect(stage).toHaveAttribute('data-mode', 'assembly')
  await expect(stage).toHaveAttribute('data-layers', 'body,interior,engineBay,wheels')
  await expect(page.getByRole('heading', { name: 'RENAULT 1.0 SCe' })).toBeVisible()
  const images = new Set<string>()
  for (const [level, id, name] of [
    ['2 · Motor', 'cutaway', 'Corte técnico'], ['2 · Motor', 'assembly', 'Montado'], ['2 · Motor', 'xray', 'Raio X'],
    ['2 · Motor', 'exploded', 'Vista explodida'], ['3 · Cilindro', 'combustion', 'Combustão'], ['3 · Cilindro', 'injection', 'Injeção'], ['3 · Cilindro', 'isolated', 'Isolar peça'],
  ]) {
    await page.getByRole('button', { name: level, exact: true }).click()
    const control = page.getByRole('button', { name, exact: true })
    await control.click()
    await expect(control).toHaveAttribute('aria-pressed', 'true')
    await expect(stage).toHaveAttribute('data-mode', id)
    if (id === 'xray') {
      await page.getByRole('slider', { name: 'Transparência' }).press('Home')
      await expect(page.getByRole('slider', { name: 'Transparência' })).toHaveValue('5')
    }
    if (id === 'exploded') {
      await page.getByRole('slider', { name: 'Desmontagem' }).press('End')
      await expect(page.getByRole('slider', { name: 'Desmontagem' })).toHaveValue('100')
    }
    if (id === 'combustion') {
      await page.getByRole('button', { name: 'Cilindro 2' }).click()
      await expect(stage.getByText(/Cilindro 2 ·/)).toBeVisible()
    }
    // Sample after the camera has reached the new framing.
    await expect(canvas).toBeVisible()
    await page.evaluate(() => new Promise<void>(resolve => {
      const start = performance.now()
      const frame = () => performance.now() - start > 500 ? resolve() : requestAnimationFrame(frame)
      requestAnimationFrame(frame)
    }))
    const shot = await page.screenshot({ path: testInfo.outputPath(`${id}.png`) })
    images.add(shot.toString('base64'))
  }
  await expect(page.getByText('Biela forjada · conjunto móvel', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Pistão 2' })).toBeVisible()
  expect(images.size).toBe(7)
  expect(exceptions).toEqual([])
})

test('liga, pausa, posiciona em 720 graus e explora gráficos e peças', async ({ page }, testInfo) => {
  const angle = page.getByTestId('telemetry-angle')
  await page.getByRole('button', { name: 'Ligar motor' }).click()
  await expect(page.getByTestId('effective-rpm')).toHaveText('950')
  await expect(angle).not.toHaveText('19°')
  await page.getByRole('button', { name: 'Pausar simulação' }).click()
  const manual = page.getByRole('slider', { name: 'Ângulo manual' })
  await manual.press('End')
  await expect(angle).toHaveText('720°')
  await manual.press('Home')
  await expect(angle).toHaveText('0°')
  await page.getByRole('button', { name: 'Gráficos da simulação' }).click()
  await page.getByRole('button', { name: 'Pressão no cilindro' }).click()
  const chart = page.getByRole('img', { name: 'Pressão teórica em bar por ângulo do ciclo' })
  await chart.focus()
  await chart.press('ArrowRight')
  await expect(page.getByText('7 ° do ciclo')).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('pressao.png') })
  await page.getByRole('button', { name: 'Fechar' }).click()
  await page.getByRole('button', { name: '2 · Motor', exact: true }).click()
  await page.getByRole('button', { name: 'Peças', exact: true }).click()
  await page.getByRole('searchbox', { name: 'Pesquisar peças' }).fill('biela 2')
  await page.getByRole('button', { name: 'Biela 2', exact: true }).click()
  await expect(page.getByText('Biela forjada · conjunto móvel', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Isolar', exact: true }).click()
  await expect(page.getByTestId('stage')).toHaveAttribute('data-mode', 'isolated')
  await page.getByRole('button', { name: 'Ver em funcionamento' }).click()
  await expect(page.getByTestId('stage')).toHaveAttribute('data-mode', 'cutaway')
  await page.getByRole('button', { name: 'Desligar' }).click()
  await expect(page.getByText('Desligado', { exact: true })).toBeVisible()
})

test('mantém os controles acessíveis no celular e abre os ajustes', async ({ page }, testInfo) => {
  const exceptions: Error[] = []
  page.on('pageerror', error => exceptions.push(error))
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('button', { name: '3 · Cilindro', exact: true })).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Ligar motor' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  await page.screenshot({ path: testInfo.outputPath('mobile.png'), fullPage: true })
  await page.getByRole('button', { name: 'Ajustes' }).click()
  const settings = page.getByRole('dialog', { name: 'Ajustes' })
  await settings.getByRole('slider', { name: 'Avanço de ignição' }).press('End')
  await settings.getByLabel('Combustível').selectOption('gasoline')
  await settings.getByLabel('Qualidade gráfica').selectOption('high')
  await settings.getByRole('button', { name: 'Fechar' }).click()
  await expect(page.getByText('32° APMS')).toBeVisible()
  await page.getByRole('button', { name: 'Montado', exact: true }).click()
  await page.getByTestId('stage').screenshot({ path: testInfo.outputPath('qualidade-alta.png') })
  expect(exceptions).toEqual([])
  await expect(page.getByTestId('stage')).toHaveAttribute('data-state', 'ready')
})

test('recupera a cena após perda do contexto WebGL', async ({ page }) => {
  const stage = page.getByTestId('stage')
  const canvas = page.getByLabel('Modelo tridimensional do motor Renault')
  const observed = await stage.evaluate(element => new Promise<string[]>((resolve, reject) => {
    const canvas = element.querySelector('canvas')!
    const extension = canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')
    if (!extension) { reject(new Error('Chromium não expôs WEBGL_lose_context')); return }
    const states: string[] = []
    const observer = new MutationObserver(() => {
      const state = element.getAttribute('data-state')
      if (state === 'lost' && states.length === 0) {
        states.push(state)
        requestAnimationFrame(() => extension.restoreContext())
      }
      if (state === 'ready' && states.length === 1) {
        observer.disconnect()
        states.push(state)
        resolve(states)
      }
    })
    observer.observe(element, { attributes: true, attributeFilter: ['data-state'] })
    extension.loseContext()
  }))
  expect(observed).toEqual(['lost', 'ready'])
  await expect(stage).toHaveAttribute('data-state', 'ready')
  await page.getByRole('button', { name: 'Montado', exact: true }).click()
  await expect(stage).toHaveAttribute('data-mode', 'assembly')
  await expect(canvas).toBeVisible()
})

test('mostra a configuração auditada e as peças específicas do B4D HS', async ({ page }, testInfo) => {
  await expect(page.getByText('5° APMS', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Ajustes' }).click()
  const rod = page.getByRole('slider', { name: 'Comprimento da biela' })
  await expect(rod).toHaveValue('123.4')
  await expect(page.getByText('12,00:1', { exact: true })).toBeVisible()
  await rod.press('Home')
  await expect(page.getByText('12,00:1', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Fechar' }).click()
  await page.getByRole('button', { name: '2 · Motor', exact: true }).click()
  await page.getByRole('button', { name: 'Peças', exact: true }).click()
  const search = page.getByRole('searchbox', { name: 'Pesquisar peças' })
  await search.fill('coletor de escape integrado')
  await page.getByRole('button', { name: 'Coletor de escape integrado', exact: true }).click()
  await expect(page.getByText('Coletor integrado ao cabeçote', { exact: true })).toBeVisible()
  await search.fill('trocador de calor')
  await page.getByRole('button', { name: 'Trocador de calor do óleo', exact: true }).click()
  await expect(page.getByText('Permutador óleo–arrefecimento', { exact: true })).toBeVisible()
  await search.fill('catalisador')
  await page.getByRole('button', { name: 'Catalisador', exact: true }).click()
  await page.getByRole('button', { name: 'Isolar', exact: true }).click()
  await expect(page.getByTestId('stage')).toHaveAttribute('data-mode', 'isolated')
  await page.getByRole('button', { name: '2 · Motor', exact: true }).click()
  await page.getByRole('button', { name: 'Montado', exact: true }).click()
  const camera = page.getByLabel('Posição da câmera')
  await camera.selectOption('exhaust')
  await expect(camera).toHaveValue('exhaust')
  await page.evaluate(() => new Promise<void>(resolve => {
    const start = performance.now()
    const frame = () => performance.now() - start > 600 ? resolve() : requestAnimationFrame(frame)
    requestAnimationFrame(frame)
  }))
  await page.screenshot({ path: testInfo.outputPath('escape-integrado.png') })
})


test('acelera com o pedal, retorna à marcha lenta e silencia a saída de áudio', async ({ page }) => {
  await page.addInitScript(() => {
    const original = AudioContext.prototype.createDynamicsCompressor
    AudioContext.prototype.createDynamicsCompressor = function () {
      const compressor = original.call(this)
      const meter = this.createAnalyser()
      meter.fftSize = 16384
      meter.smoothingTimeConstant = 0
      compressor.connect(meter)
      const samples = new Float32Array(meter.fftSize)
      const spectrum = new Float32Array(meter.frequencyBinCount)
      Object.assign(window, {
        meterRms: () => {
          meter.getFloatTimeDomainData(samples)
          return Math.sqrt(samples.reduce((energy, value) => energy + value * value, 0) / samples.length)
        },
        meterHarmonic: (expectedHz: number) => {
          meter.getFloatFrequencyData(spectrum)
          const binHz = this.sampleRate / meter.fftSize
          const center = Math.round(expectedHz / binHz)
          let peak = center - 3
          for (let index = peak + 1; index <= center + 3; index++) {
            if (spectrum[index] > spectrum[peak]) peak = index
          }
          return spectrum[peak] > -55 ? binHz * peak : 0
        },
      })
      return compressor
    }
  })
  await page.reload()
  await expect(page.getByTestId('stage')).toHaveAttribute('data-state', 'ready')
  await page.getByLabel('Velocidade da animação').selectOption('1')
  await page.getByRole('button', { name: 'Ligar motor' }).click()
  const gauge = page.getByTestId('effective-rpm')
  const rpm = async () => Number((await gauge.innerText()).replace(/[^0-9]/g, ''))
  const rms = () => page.evaluate(() => (window as Window & { meterRms?: () => number }).meterRms?.() ?? 0)
  const harmonicError = (expectedHz: number) => page.evaluate(hz => {
    const meter = (window as Window & { meterHarmonic: (hz: number) => number }).meterHarmonic
    return Math.abs(meter(hz) - hz)
  }, expectedHz)
  await expect.poll(rms).toBeGreaterThan(.004)
  // The second firing harmonic is audible on speakers that roll off near 24 Hz.
  await expect.poll(() => harmonicError(47.5)).toBeLessThan(3)
  const throttle = page.getByRole('button', { name: 'Acelerar', exact: true })
  await throttle.scrollIntoViewIfNeeded()
  const box = (await throttle.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await expect(throttle).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(rpm).toBeGreaterThan(3000)
  await page.mouse.up()
  await expect(throttle).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(rpm).toBeLessThan(1400)

  await page.getByRole('slider', { name: 'RPM alvo' }).press('End')
  await expect.poll(rpm).toBeGreaterThan(6470)
  await expect.poll(() => harmonicError(325)).toBeLessThan(3)
  await page.getByRole('button', { name: 'Desacelerar', exact: true }).click()
  await expect.poll(rpm).toBeLessThan(985)
  await expect.poll(() => harmonicError(47.5)).toBeLessThan(3)
  await page.getByRole('button', { name: 'Silenciar áudio sintético' }).click()
  await expect.poll(rms).toBeLessThan(.001)
  await page.getByRole('button', { name: 'Ativar áudio sintético' }).click()
  await expect.poll(rms).toBeGreaterThan(.004)
  await page.getByRole('button', { name: 'Pausar simulação' }).click()
  await expect.poll(rms).toBeLessThan(.001)
})

test('em câmera lenta distingue a queima da abertura do escape e oferece volume no painel', async ({ page }) => {
  await page.addInitScript(() => {
    const angles: number[] = []
    Object.assign(window, { heardAngles: angles })
    const original = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (!this.loop) {
        const dial = document.querySelector<HTMLInputElement>('input[aria-label="Ângulo manual"]')
        angles.push(dial?.valueAsNumber ?? -1)
      }
      return original.apply(this, args)
    }
  })
  await page.reload()
  const angles = () => page.evaluate(() => (window as Window & { heardAngles: number[] }).heardAngles)
  await page.getByLabel('Velocidade da animação').selectOption('0.01')
  await page.getByRole('button', { name: 'Ligar motor' }).click()
  const dial = page.getByRole('slider', { name: 'Ângulo manual' })
  await expect.poll(async () => (await angles()).length).toBe(3)
  await page.getByRole('button', { name: 'Pausar simulação' }).click()
  await dial.press('End')
  const heard = await angles()
  const volume = page.getByRole('slider', { name: 'Volume do motor' })
  await volume.press('Home')
  await expect(volume).toHaveAttribute('aria-valuetext', '0%')
  await volume.press('End')
  await expect(volume).toHaveAttribute('aria-valuetext', '100%')
  expect(heard).toHaveLength(3)
  expect(Math.abs(heard[0] - 138)).toBeLessThan(7)
  expect(Math.abs(heard[1] - 252)).toBeLessThan(7)
  expect(Math.abs(heard[2] - 378)).toBeLessThan(7)
})

test('mostra o pulso de combustível no injetor do cilindro selecionado', async ({ page }, testInfo) => {
  await page.getByRole('button', { name: '3 · Cilindro', exact: true }).click()
  await page.getByRole('button', { name: 'Injeção', exact: true }).click()
  const stage = page.getByTestId('stage')
  await expect(stage).toHaveAttribute('data-mode', 'injection')
  await expect(stage.getByText('Injetor 1 · Pulverizando', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Cilindro 3', exact: true }).click()
  await expect(stage.getByText('Injetor 3 · Pulverizando', { exact: true })).toBeVisible()
  await page.getByRole('slider', { name: 'Ângulo manual' }).press('Home')
  await expect(stage.getByText('Injetor 3 · Fechado', { exact: true })).toBeVisible()
  await stage.getByRole('button', { name: 'Congelar jato' }).click()
  await expect(stage.getByText('Injetor 3 · Pulverizando', { exact: true })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('injetor-3.png') })
  await stage.getByRole('button', { name: 'Ver mistura entrar' }).click()
  await expect(stage.getByText('Injetor 3 · Fechado', { exact: true })).toBeVisible()
  await expect(stage.getByText('Mistura entrando no cilindro pelas válvulas de admissão.')).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('mistura-3.png') })
})

test('congela separadamente a centelha próxima ao PMS e a chama na expansão', async ({ page }, testInfo) => {
  const stage = page.getByTestId('stage')
  const angle = page.getByRole('slider', { name: 'Ângulo manual' })
  await page.getByRole('button', { name: '3 · Cilindro', exact: true }).click()
  await page.getByRole('button', { name: 'Combustão', exact: true }).click()
  await expect(stage.getByText('Cilindro 1 · Frente de chama', { exact: true })).toBeVisible()
  await stage.getByRole('button', { name: 'Ver centelha' }).click()
  await expect(stage.getByText('Cilindro 1 · Centelha', { exact: true })).toBeVisible()
  await expect(angle).toHaveValue('716')
  await stage.screenshot({ path: testInfo.outputPath('centelha.png') })
  await stage.getByRole('button', { name: 'Ver chama' }).click()
  await expect(stage.getByText('Cilindro 1 · Frente de chama', { exact: true })).toBeVisible()
  await expect(angle).toHaveValue('18')
  await stage.screenshot({ path: testInfo.outputPath('chama.png') })
  await angle.press('Home')
  await angle.press('PageUp')
  await expect(stage.getByText('Cilindro 1 · Expansão', { exact: true })).toBeVisible()
})

test('explora os sistemas do Sandero, inspeciona a bomba e retorna ao motor', async ({ page }, testInfo) => {
  const errors: Error[] = []
  page.on('pageerror', error => errors.push(error))
  const stage = page.getByTestId('stage')
  await page.getByRole('button', { name: '1 · Carro', exact: true }).click()
  await expect(stage).toHaveAttribute('data-scope', 'vehicle')
  await expect(stage).toHaveAttribute('data-mode', 'assembly')
  const system = page.getByRole('combobox', { name: 'Sistema do veículo' })
  const canvas = page.getByLabel('Modelo tridimensional do motor Renault')
  const initialView = await canvas.screenshot()
  await stage.getByRole('button', { name: 'Olhar para cima' }).click()
  expect(await canvas.screenshot()).not.toEqual(initialView)
  await canvas.press('s')
  await canvas.press('w')
  for (const [id, name] of [['cutaway', 'Corte técnico'], ['xray', 'Raio X'], ['exploded', 'Vista explodida']]) {
    await page.getByRole('button', { name, exact: true }).click()
    await expect(stage).toHaveAttribute('data-mode', id)
    await expect(stage).toHaveAttribute('data-scope', 'vehicle')
    await expect(system).toHaveValue('exterior')
    await stage.screenshot({ path: testInfo.outputPath(`vehicle-${id}.png`) })
  }
  await page.getByRole('button', { name: 'Montado', exact: true }).click()
  for (const [view, part] of [
    ['cooling', 'Radiador'], ['intake', 'Elemento filtrante de ar'], ['fuel', 'Módulo da bomba de combustível'],
    ['electrical', 'Motor de partida'], ['drivetrain', 'Embreagem'], ['exhaust', 'Silencioso traseiro'],
  ]) {
    await system.selectOption(view)
    await page.getByRole('button', { name: part, exact: true }).click()
    await expect(page.getByRole('heading', { name: part, exact: true })).toBeVisible()
    if (['cooling', 'fuel', 'drivetrain'].includes(view)) {
      // Capture after the camera transition has framed the selected system.
      await page.evaluate(() => new Promise<void>(resolve => {
        const start = performance.now()
        const next = () => performance.now() - start > 650 ? resolve() : requestAnimationFrame(next)
        requestAnimationFrame(next)
      }))
      await stage.screenshot({ path: testInfo.outputPath(`${view}.png`) })
    }
  }
  await system.selectOption('fuel')
  await page.getByRole('button', { name: 'Módulo da bomba de combustível', exact: true }).click()
  await page.getByRole('button', { name: 'Isolar', exact: true }).click()
  await expect(stage).toHaveAttribute('data-mode', 'isolated')
  await page.getByRole('button', { name: '2 · Motor', exact: true }).click()
  await page.getByRole('button', { name: 'Corte técnico', exact: true }).click()
  await expect(stage).toHaveAttribute('data-mode', 'cutaway')
  await expect(stage).toHaveAttribute('data-scope', 'engine')
  expect(errors).toEqual([])
})

test('navega em modo unificado com arraste, pan, teclado, foco e reset', async ({ page }) => {
  await page.getByRole('button', { name: '1 · Carro', exact: true }).click()
  const canvas = page.getByLabel('Modelo tridimensional do motor Renault')
  const navigation = page.getByRole('group', { name: 'Navegação da câmera' })
  await expect(navigation.getByRole('button')).toHaveText(['Focar peça'])
  await expect(page.getByRole('button', { name: 'Drone', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Girar', exact: true })).toHaveCount(0)
  await expect(canvas).toHaveAttribute('data-navigation', 'orbit')

  const area = (await canvas.boundingBox())!
  await page.mouse.move(area.x + area.width * .55, area.y + area.height * .45)
  const beforeOrbit = await canvas.screenshot()
  await page.mouse.down({ button: 'left' })
  await page.mouse.move(area.x + area.width * .68, area.y + area.height * .52, { steps: 5 })
  await page.mouse.up({ button: 'left' })
  await page.waitForTimeout(150)
  const afterOrbit = await canvas.screenshot()
  expect(afterOrbit).not.toEqual(beforeOrbit)

  await page.mouse.move(area.x + area.width * .55, area.y + area.height * .45)
  await page.mouse.down({ button: 'right' })
  await page.mouse.move(area.x + area.width * .44, area.y + area.height * .38, { steps: 5 })
  await page.mouse.up({ button: 'right' })
  await page.waitForTimeout(150)
  const afterPan = await canvas.screenshot()
  expect(afterPan).not.toEqual(afterOrbit)

  const beforeKeys = await canvas.screenshot()
  await page.keyboard.press('w')
  await page.keyboard.press('d')
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(150)
  const afterKeys = await canvas.screenshot()
  expect(afterKeys).not.toEqual(beforeKeys)

  await navigation.getByRole('button', { name: 'Focar peça' }).click()
  await expect(canvas).toHaveAttribute('data-navigation', 'orbit')
  await page.getByRole('button', { name: 'Ver tudo' }).click()
  await expect(canvas).toHaveAttribute('data-navigation', 'orbit')

  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})


test('mostra a abertura durante a descida e o percurso até a ponteira', async ({ page }) => {
  const stage = page.getByTestId('stage')
  await page.getByRole('button', { name: '3 · Cilindro', exact: true }).click()
  await page.getByRole('button', { name: 'Fluxo', exact: true }).click()
  await expect(stage.getByText('Pistão descendo · Escape 0,')).toBeVisible()
  await expect(page.getByRole('slider', { name: 'Ângulo manual' })).toHaveValue('159')
  await stage.getByRole('button', { name: 'Até a ponteira' }).click()
  await expect(stage).toHaveAttribute('data-scope', 'vehicle')
  await expect(page.getByLabel('Sistema do veículo')).toHaveValue('exhaust')
  await stage.getByRole('button', { name: 'Reproduzir ciclo' }).click()
  await expect(stage).toHaveAttribute('data-scope', 'vehicle')
  await expect(page.getByLabel('Velocidade da animação')).toHaveValue('0.01')
  await expect(page.getByRole('button', { name: 'Pausar simulação' })).toBeVisible()
})

test('aponta no fluxo a origem dos sons do cilindro escolhido', async ({ page }) => {
  await page.getByRole('button', { name: '3 · Cilindro', exact: true }).click()
  await page.getByRole('button', { name: 'Fluxo', exact: true }).click()
  await page.getByRole('slider', { name: 'Ângulo manual' }).press('Home')
  const marker = page.locator('.flow-sound-marker')
  const recorded = await marker.evaluateHandle(element => {
    const captions: string[] = []
    new MutationObserver(() => {
      const caption = element.textContent
      if (!(element as HTMLElement).hidden && caption && caption !== captions.at(-1)) captions.push(caption)
    }).observe(element, { attributes: true, attributeFilter: ['hidden'], childList: true, subtree: true })
    return captions
  })
  await page.getByRole('button', { name: 'Ligar motor' }).click()
  await expect.poll(() => recorded.jsonValue(), { timeout: 20_000 }).toMatchObject([
    expect.stringContaining('Cil. 1 · Queima faz o bloco vibrar'),
    expect.stringContaining('Cil. 1 · Gases saindo pela válvula'),
  ])
  await page.getByRole('button', { name: 'Silenciar áudio sintético' }).click()
  await expect(marker).toBeHidden()
})

test('isola as três etapas do óleo com o motor em funcionamento', async ({ page }) => {
  await page.getByRole('button', { name: '1 · Carro', exact: true }).click()
  await page.getByLabel('Sistema do veículo').selectOption('lubrication')
  await expect(page.getByTestId('stage')).toHaveAttribute('data-mode', 'xray')
  await page.getByRole('button', { name: 'Ligar motor' }).click()
  const stage = page.getByLabel('Etapa da lubrificação')
  for (const value of ['suction', 'pressure', 'return', 'all']) {
    await stage.selectOption(value)
    await expect(stage).toHaveValue(value)
  }
  await expect(page.getByText('Circuito de óleo', { exact: true })).toBeVisible()
})

test('percorre os guias, repete uma etapa e segue o óleo até o mancal', async ({ page }) => {
  const guide = page.getByRole('region', { name: 'Aprender com o motor' })
  await guide.getByRole('button', { name: 'Ciclo de um cilindro' }).click()
  await expect(guide.getByText('Etapa 1 de 9', { exact: true })).toBeVisible()
  for (let i = 0; i < 6; i++) await guide.getByRole('button', { name: 'Próximo' }).click()
  await expect(guide.getByText('Abertura do escape', { exact: true })).toBeVisible()
  await guide.getByRole('button', { name: 'Anterior' }).click()
  await guide.getByRole('button', { name: 'Repetir etapa' }).click()
  await expect(guide.getByText('Antes da abertura', { exact: true })).toBeVisible()
  await guide.getByRole('button', { name: 'Da partida ao movimento' }).click()
  await expect(guide.getByText('Etapa 1 de 11', { exact: true })).toBeVisible()
  for (let i = 0; i < 10; i++) await guide.getByRole('button', { name: 'Próximo' }).click()
  await expect(guide.getByText('Etapa 11 de 11', { exact: true })).toBeVisible()
  await expect(guide.getByText('Chegar às rodas', { exact: true })).toBeVisible()
  await guide.getByRole('button', { name: 'Sair do guia' }).click()
  await page.getByLabel('Sistema do veículo').selectOption('lubrication')
  await page.getByRole('button', { name: 'Ver em funcionamento' }).click()
  await guide.getByRole('button', { name: 'Mancais e bronzinas' }).click()
  await expect(guide.getByText('Filme de óleo', { exact: true })).toBeVisible()
})

test('mantém a centelha em movimento até avançar e atravessa o topo até a expansão', async ({ page }) => {
  const guide = page.getByRole('region', { name: 'Aprender com o motor' })
  await guide.getByRole('button', { name: 'Ciclo de um cilindro' }).click()
  const next = guide.getByRole('button', { name: 'Próximo' })
  for (let i = 0; i < 3; i++) await next.click()
  const dial = page.getByRole('slider', { name: 'Ângulo manual' })
  const samples = await dial.evaluate(async el => {
    const angles: number[] = []
    for (let i = 0; i < 58; i++) {
      angles.push((el as HTMLInputElement).valueAsNumber)
      await new Promise(resolve => setTimeout(resolve, 100))
    }
    return angles
  })
  const flashes = samples.filter((angle, i) => angle >= 715 && angle <= 718 && i > 0 && samples[i-1] < 715)
  expect(flashes.length).toBeGreaterThanOrEqual(2)
  await expect(guide.getByText('Centelha', { exact: true })).toBeVisible()
  await next.click()
  await expect.poll(async () => Number(await dial.inputValue())).toBeLessThan(80)
  await expect(guide.getByText('Expansão', { exact: true })).toBeVisible()
})

test('anima as 11 etapas de Da partida ao movimento, padroniza controles e preserva celular', async ({ page }) => {
  const guide = page.getByRole('region', { name: 'Aprender com o motor' })
  const stage = page.getByTestId('stage')
  const dial = page.getByRole('slider', { name: 'Ângulo manual' })

  await guide.getByRole('button', { name: 'Da partida ao movimento' }).click()
  await expect(guide.getByText('Etapa 1 de 11', { exact: true })).toBeVisible()
  await expect(page.getByText('Em funcionamento', { exact: true })).toBeVisible()

  // Confirm panel sits outside the 3D stage (never covers the demonstrated part).
  const stageBox = (await stage.boundingBox())!
  const guideBox = (await guide.boundingBox())!
  expect(guideBox.y).toBeGreaterThanOrEqual(stageBox.y + stageBox.height - 1)

  // Step through intermediate steps and verify active motion on each sampled step.
  for (const expectedStep of [1, 2, 5, 9, 11]) {
    while (!(await guide.getByText(`Etapa ${expectedStep} de 11`, { exact: true }).isVisible())) {
      await guide.getByRole('button', { name: 'Próximo' }).click()
    }
    const first = Number(await dial.inputValue())
    await expect.poll(async () => Number(await dial.inputValue())).not.toBe(first)
    await expect(page.getByText('Em funcionamento', { exact: true })).toBeVisible()
  }

  // Test Repeat, Back to Start, and Exit from an intermediate step (Step 6).
  for (let i = 0; i < 5; i++) await guide.getByRole('button', { name: 'Anterior' }).click()
  await expect(guide.getByText('Etapa 6 de 11', { exact: true })).toBeVisible()
  await guide.getByRole('button', { name: 'Repetir etapa' }).click()
  await expect(guide.getByText('Etapa 6 de 11', { exact: true })).toBeVisible()
  await expect(page.getByText('Em funcionamento', { exact: true })).toBeVisible()

  await guide.getByRole('button', { name: 'Voltar ao início' }).click()
  await expect(guide.getByText('Etapa 1 de 11', { exact: true })).toBeVisible()
  await expect(guide.getByText('Alimentar a partida', { exact: true })).toBeVisible()
  const startAngle = Number(await dial.inputValue())
  await expect.poll(async () => Number(await dial.inputValue())).not.toBe(startAngle)

  await guide.getByRole('button', { name: 'Próximo' }).click()
  await guide.getByRole('button', { name: 'Sair do guia' }).click()
  await expect(guide.getByRole('button', { name: 'Ciclo de um cilindro' })).toBeVisible()
  await expect(guide.getByRole('button', { name: 'Da partida ao movimento' })).toBeVisible()

  // Verify standardized controls and non-overlapping layout at mobile width (390x844).
  await page.setViewportSize({ width: 390, height: 844 })
  await guide.getByRole('button', { name: 'Da partida ao movimento' }).click()
  await expect(guide.getByText('Etapa 1 de 11', { exact: true })).toBeVisible()
  await expect(guide.getByRole('button', { name: 'Próximo' })).toBeVisible()
  await expect(guide.getByRole('button', { name: 'Repetir etapa' })).toBeVisible()
  await expect(guide.getByRole('button', { name: 'Voltar ao início' })).toBeVisible()
  await expect(guide.getByRole('button', { name: 'Sair do guia' })).toBeVisible()
  await expect(page.getByLabel('Velocidade da animação')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  const mobileStage = (await stage.boundingBox())!
  const mobileGuide = (await guide.boundingBox())!
  expect(mobileGuide.y).toBeGreaterThanOrEqual(mobileStage.y + mobileStage.height - 1)
})

test('exibe e alterna fluxos 3D de combustível e escapamento no modo Sistemas + Raio X', async ({ page }) => {
  await page.getByRole('button', { name: '1 · Carro', exact: true }).click()
  await page.getByRole('button', { name: 'Raio X', exact: true }).click()
  const flowsToggle = page.getByRole('button', { name: 'Fluxos 3D', exact: true })
  await expect(flowsToggle).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Animar fluxos', exact: true }).click()
  await expect(page.getByText('Em funcionamento', { exact: true })).toBeVisible()
  const canvas = page.getByLabel('Modelo tridimensional do motor Renault')
  await page.getByRole('combobox', { name: 'Sistema do veículo' }).selectOption('fuel')
  const fuelWithFlows = await canvas.screenshot()
  await flowsToggle.click()
  await expect(flowsToggle).toHaveAttribute('aria-pressed', 'false')
  expect(await canvas.screenshot()).not.toEqual(fuelWithFlows)
  await flowsToggle.click()
  await expect(flowsToggle).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('combobox', { name: 'Sistema do veículo' }).selectOption('exhaust')
  const exhaustWithFlows = await canvas.screenshot()
  await flowsToggle.click()
  expect(await canvas.screenshot()).not.toEqual(exhaustWithFlows)
})

test('modela o câmbio JH3 com troca de marchas interativa e guia completo incluindo a diferença da ré', async ({ page }, testInfo) => {
  await page.getByRole('button', { name: '1 · Carro', exact: true }).click()
  await page.getByRole('button', { name: 'Raio X', exact: true }).click()
  await page.getByRole('combobox', { name: 'Sistema do veículo' }).selectOption('drivetrain')
  const gearbox = page.getByRole('region', { name: 'Câmbio manual JH3' })
  await expect(gearbox).toBeVisible()
  await expect(gearbox.getByText('1ª marcha', { exact: true })).toBeVisible()

  // Ativa os filtros didáticos de simplificação (só marcha engatada + sem carcaça + câmera lenta) e captura 1ª marcha!
  await gearbox.getByRole('button', { name: 'Só engrenagens da marcha' }).click()
  await expect(gearbox.getByRole('button', { name: 'Só engrenagens da marcha' })).toHaveAttribute('aria-pressed', 'true')
  await gearbox.getByRole('button', { name: 'Sem carcaça do câmbio' }).click()
  await expect(gearbox.getByRole('button', { name: 'Sem carcaça do câmbio' })).toHaveAttribute('aria-pressed', 'true')
  await gearbox.getByRole('button', { name: 'Câmera lenta (ver dentes)' }).click()
  await expect(page.getByText('Em funcionamento', { exact: true })).toBeVisible()
  await page.evaluate(() => new Promise<void>(resolve => {
    const start = performance.now()
    const next = () => performance.now() - start > 650 ? resolve() : requestAnimationFrame(next)
    requestAnimationFrame(next)
  }))
  await page.screenshot({ path: testInfo.outputPath('gearbox-1-isolated.png') })

  await gearbox.getByRole('button', { name: /5ª/ }).click()
  await expect(gearbox.getByText('5ª marcha (Sobremarcha)', { exact: true })).toBeVisible()

  await gearbox.getByRole('button', { name: /N · Ponto morto/ }).click()
  await expect(gearbox.getByText('Ponto morto (Neutro)', { exact: true })).toBeVisible()
  await expect(gearbox.getByText('Desacoplada', { exact: true })).toBeVisible()

  await gearbox.getByRole('button', { name: /Ré/ }).click()
  await expect(gearbox.getByText('Marcha à ré', { exact: true })).toBeVisible()
  await expect(gearbox.getByText(/Diferença da Ré:/)).toBeVisible()
  await page.evaluate(() => new Promise<void>(resolve => {
    const start = performance.now()
    const next = () => performance.now() - start > 950 ? resolve() : requestAnimationFrame(next)
    requestAnimationFrame(next)
  }))
  await page.screenshot({ path: testInfo.outputPath('gearbox-R-isolated.png') })

  await gearbox.getByRole('button', { name: 'Guia: Câmbio e marchas' }).click()
  const guide = page.getByRole('region', { name: 'Aprender com o motor' })
  await expect(guide.getByText('Etapa 1 de 8', { exact: true })).toBeVisible()
  for (let i = 0; i < 7; i++) await guide.getByRole('button', { name: 'Próximo' }).click()
  await expect(guide.getByText('Etapa 8 de 8', { exact: true })).toBeVisible()
  await expect(guide.getByText('Marcha à ré · -3,55:1 (3ª engrenagem)', { exact: true })).toBeVisible()
  await expect(guide.getByText(/3 engrenagens/)).toBeVisible()
  await guide.getByRole('button', { name: 'Sair do guia' }).click()
  await expect(gearbox).toBeVisible()
})

test('inicia com Gasolina em exploração livre e alterna para storytelling simples Macro → Micro', async ({ page }, testInfo) => {
  await expect(page.getByTestId('telemetry-fuel')).toHaveText('Gasolina')
  const stage = page.getByTestId('stage')
  await expect(stage).toHaveAttribute('data-experience', 'free')
  await expect(page.getByRole('region', { name: 'Jornada narrativa do motor' })).toHaveCount(0)
  await page.screenshot({ path: testInfo.outputPath('ui-livre-limpa.png') })

  // Confirm settings modal also opens with gasoline selected by default.
  await page.getByRole('button', { name: 'Ajustes' }).click()
  const settings = page.getByRole('dialog', { name: 'Ajustes' })
  await expect(settings.getByLabel('Combustível')).toHaveValue('gasoline')
  await settings.getByRole('button', { name: 'Fechar' }).click()

  // Switch to clean didactic Storytelling mode (Macro → Micro).
  await page.getByRole('button', { name: 'Storytelling', exact: true }).click()
  await expect(stage).toHaveAttribute('data-experience', 'story')
  const story = page.getByRole('region', { name: 'Jornada narrativa do motor' })
  await expect(story).toBeVisible()
  await expect(story.getByText('Storytelling · Capítulo 1 de 8')).toBeVisible()
  await expect(story.getByText('Gasolina · 79 cv')).toBeVisible()
  await expect(stage).toHaveAttribute('data-scope', 'vehicle')
  await page.screenshot({ path: testInfo.outputPath('ui-storytelling-limpa.png') })

  // Advance storytelling through Macro -> Médio (Sem carcaça) -> Micro (Corte didático 3D).
  await story.getByRole('button', { name: 'Próximo capítulo' }).click()
  await expect(story.getByText('Storytelling · Capítulo 2 de 8')).toBeVisible()

  await story.getByRole('button', { name: /Capítulos/ }).click()
  await story.getByRole('tab', { name: '4. Motor por dentro' }).click()
  await expect(story.getByText('Storytelling · Capítulo 4 de 8')).toBeVisible()
  await expect(stage).toHaveAttribute('data-housing', 'stripped')

  await story.getByRole('button', { name: 'Próximo capítulo' }).click()
  await expect(story.getByText('Storytelling · Capítulo 5 de 8')).toBeVisible()
  await expect(stage).toHaveAttribute('data-didactic', 'true')

  // Exit Storytelling back to pure Free Exploration without storytelling panel.
  await story.getByRole('button', { name: 'Navegar livre' }).click()
  await expect(stage).toHaveAttribute('data-experience', 'free')
  await expect(story).toHaveCount(0)
})

test('exibe o Corte didático diretamente no motor 3D com lubrificação, válvulas e fluxos volumétricos', async ({ page }, testInfo) => {
  const stage = page.getByTestId('stage')
  const canvas = page.getByLabel('Modelo tridimensional do motor Renault')
  await page.getByRole('button', { name: '3 · Cilindro', exact: true }).click()
  await expect(stage).toHaveAttribute('data-didactic', 'true')
  await expect(canvas).toBeVisible()
  const bar = page.getByRole('region', { name: 'Corte didático 3D do cilindro' })
  await expect(bar).toBeVisible()
  await page.getByRole('button', { name: 'Ligar motor' }).click()
  await expect(page.getByText('Em funcionamento', { exact: true })).toBeVisible()

  // Wait for camera transition into the 3D cutaway cylinder.
  await page.evaluate(() => new Promise<void>(resolve => {
    const start = performance.now()
    const next = () => performance.now() - start > 650 ? resolve() : requestAnimationFrame(next)
    requestAnimationFrame(next)
  }))

  await bar.getByRole('button', { name: 'Admissão + gasolina' }).click()
  await expect(bar.getByText(/Aberta ·/)).toBeVisible()
  await stage.screenshot({ path: testInfo.outputPath('didactic-3d-intake.png') })

  // Oculta e reexibe os fluxos de gases e combustível diretamente no corte didático 3D.
  const canvasWithFlows = await canvas.screenshot()
  await bar.getByRole('button', { name: 'Gases e combustível' }).click()
  await expect(stage).toHaveAttribute('data-gas-fuel-flows', 'hidden')
  expect(await canvas.screenshot()).not.toEqual(canvasWithFlows)
  await bar.getByRole('button', { name: 'Gases e combustível' }).click()
  await expect(stage).toHaveAttribute('data-gas-fuel-flows', 'visible')

  await bar.getByRole('button', { name: 'Centelha + queima' }).click()
  await stage.screenshot({ path: testInfo.outputPath('didactic-3d-ignition.png') })

  await bar.getByRole('button', { name: 'Escape + fumaça' }).click()
  await expect(bar.getByText(/fumaça saindo/)).toBeVisible()
  await bar.getByRole('button', { name: 'Destacar lubrificação' }).click()
  await expect(bar.getByRole('button', { name: 'Destacar lubrificação' })).toHaveAttribute('aria-pressed', 'true')
  await stage.screenshot({ path: testInfo.outputPath('didactic-3d-exhaust-oil.png') })

  // Remove engine housing so only active internal working parts remain visible!
  await bar.getByRole('button', { name: 'Remover carcaça' }).click()
  await expect(stage).toHaveAttribute('data-housing', 'stripped')
  await expect(page.getByRole('button', { name: 'Sem carcaça', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await stage.screenshot({ path: testInfo.outputPath('didactic-3d-sem-carcaca.png') })

  await bar.getByRole('button', { name: 'Sair do corte didático' }).click()
  await expect(stage).toHaveAttribute('data-didactic', 'false')
  await expect(stage).toHaveAttribute('data-housing', 'stripped')
  await page.evaluate(() => new Promise<void>(resolve => {
    const start = performance.now()
    const next = () => performance.now() - start > 650 ? resolve() : requestAnimationFrame(next)
    requestAnimationFrame(next)
  }))
  await stage.screenshot({ path: testInfo.outputPath('motor-3d-sem-carcaca.png') })

  await page.getByRole('button', { name: 'Sem carcaça', exact: true }).click()
  await expect(stage).toHaveAttribute('data-housing', 'full')

  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})

test('modela o sistema completo da bomba do lavador do para-brisa com simulador de defeitos e guia de conserto', async ({ page }, testInfo) => {
  await page.getByRole('button', { name: '1 · Carro', exact: true }).click()
  await page.getByRole('combobox', { name: 'Sistema do veículo' }).selectOption('washer')

  const stage = page.getByTestId('stage')
  await expect(stage).toHaveAttribute('data-mode', 'xray')

  const washer = page.getByRole('region', { name: 'Lavador do para-brisa e diagnóstico de conserto' })
  await expect(washer).toBeVisible()
  await expect(washer.getByText('Jato forte no para-brisa')).toBeVisible()
  await expect(washer.getByText('+12 V direta (pino 1 → 2)')).toBeVisible()

  await page.evaluate(() => new Promise<void>(resolve => {
    const start = performance.now()
    const next = () => performance.now() - start > 650 ? resolve() : requestAnimationFrame(next)
    requestAnimationFrame(next)
  }))
  await page.screenshot({ path: testInfo.outputPath('washer-front.png') })

  // Inverte polaridade para o vidro traseiro.
  await washer.getByRole('button', { name: /Vidro traseiro/ }).click()
  await expect(washer.getByText('-12 V invertida (pino 2 → 1)')).toBeVisible()
  await expect(washer.getByText('Jato ativo no vidro traseiro')).toBeVisible()

  // Simula defeito 1: Fusível F15 queimado (inclui teste da luz de ré).
  await washer.getByRole('button', { name: /1\. Fusível F15/ }).click()
  await expect(washer.getByText('0 V após F15 (fusível aberto)')).toBeVisible()
  await expect(washer.getByText(/F15 também protege a luz de ré/)).toBeVisible()

  // Simula defeito 4: Válvula desviadora inchada (clássico Renault: bomba zumbe mas não sai água).
  await washer.getByRole('button', { name: /Para-brisa/ }).click()
  await washer.getByRole('button', { name: /4\. Válvula inchada/ }).click()
  await expect(washer.getByText('Zumbido ativo (motor girando)')).toBeVisible()
  await expect(washer.getByText('Travada (borracha inchada)')).toBeVisible()
  await expect(washer.getByText('Retido na válvula da bomba')).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('washer-diverter-fault.png') })

  // Garante layout responsivo sem estouro horizontal em 390px.
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})

test('exibe a visualização externa do Sandero inteiro e reinicia tudo de qualquer estado', async ({ page }, testInfo) => {
  const stage = page.getByTestId('stage')
  await page.getByRole('button', { name: '1 · Carro', exact: true }).click()
  await page.getByRole('button', { name: 'Carro externo', exact: true }).click()
  await expect(page.getByRole('combobox', { name: 'Sistema do veículo' })).toHaveValue('exterior')
  await expect(stage).toHaveAttribute('data-mode', 'assembly')
  await expect(page.getByRole('heading', { name: 'Carroceria externa (Sandero 2018)', exact: true })).toBeVisible()

  await page.evaluate(() => new Promise<void>(resolve => {
    const start = performance.now()
    const next = () => performance.now() - start > 650 ? resolve() : requestAnimationFrame(next)
    requestAnimationFrame(next)
  }))
  await page.screenshot({ path: testInfo.outputPath('car-exterior-assembly.png') })

  await page.getByLabel('Posição da câmera').selectOption('front')
  await page.evaluate(() => new Promise<void>(resolve => {
    const start = performance.now()
    const next = () => performance.now() - start > 650 ? resolve() : requestAnimationFrame(next)
    requestAnimationFrame(next)
  }))
  await page.screenshot({ path: testInfo.outputPath('car-exterior-front.png') })

  await page.getByLabel('Posição da câmera').selectOption('exhaust')
  await page.evaluate(() => new Promise<void>(resolve => {
    const start = performance.now()
    const next = () => performance.now() - start > 650 ? resolve() : requestAnimationFrame(next)
    requestAnimationFrame(next)
  }))
  await page.screenshot({ path: testInfo.outputPath('car-exterior-rear.png') })

  await page.getByLabel('Posição da câmera').selectOption('vehicle')
  await page.getByRole('button', { name: 'Raio X', exact: true }).click()
  await page.screenshot({ path: testInfo.outputPath('car-exterior-xray.png') })

  await page.getByRole('button', { name: 'Corte técnico', exact: true }).click()
  await page.screenshot({ path: testInfo.outputPath('car-exterior-cutaway.png') })

  // Vai para Storytelling + motor ligado + corte didático e testa o botão global Reiniciar.
  await page.getByRole('button', { name: 'Storytelling', exact: true }).click()
  const story = page.getByRole('region', { name: 'Jornada narrativa do motor' })
  await story.getByRole('button', { name: /Capítulos/ }).click()
  await story.getByRole('tab', { name: '5. Admissão e queima' }).click()
  await expect(stage).toHaveAttribute('data-experience', 'story')
  await expect(stage).toHaveAttribute('data-didactic', 'true')
  await expect(page.getByText('Em funcionamento', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Reiniciar', exact: true }).click()
  await expect(stage).toHaveAttribute('data-experience', 'free')
  await expect(stage).toHaveAttribute('data-level', 'car')
  await expect(stage).toHaveAttribute('data-scope', 'vehicle')
  await expect(stage).toHaveAttribute('data-mode', 'assembly')
  await expect(stage).toHaveAttribute('data-layers', 'body,interior,engineBay,wheels')
  await expect(stage).toHaveAttribute('data-didactic', 'false')
  await expect(stage).toHaveAttribute('data-housing', 'full')
  await expect(page.getByText('Desligado', { exact: true })).toBeVisible()
  await expect(page.getByTestId('telemetry-fuel')).toHaveText('Gasolina')
  await expect(page.getByRole('slider', { name: 'Ângulo manual' })).toHaveValue('19')

  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})

test('controla camadas removíveis, capô/portas articulados, freios ABS e suspensão + direção esterçante', async ({ page }, testInfo) => {
  const stage = page.getByTestId('stage')
  const canvas = page.getByLabel('Modelo tridimensional do motor Renault')
  // Já inicia no Sandero completo com todas as camadas visíveis
  await expect(stage).toHaveAttribute('data-level', 'car')
  await expect(stage).toHaveAttribute('data-layers', 'body,interior,engineBay,wheels')

  // 0. Descascar apenas a lataria, depois remover mais camadas progressivamente e restaurar
  const fullCarShot = await canvas.screenshot()
  await page.getByRole('button', { name: 'Lataria', exact: true }).click()
  await expect(stage).toHaveAttribute('data-layers', 'interior,engineBay,wheels')
  await expect(page.getByRole('button', { name: 'Lataria', exact: true })).toHaveAttribute('aria-pressed', 'false')
  expect(await canvas.screenshot()).not.toEqual(fullCarShot)
  await page.screenshot({ path: testInfo.outputPath('car-no-body-layer.png') })

  await page.getByRole('button', { name: 'Tirar camada', exact: true }).click()
  await expect(stage).toHaveAttribute('data-layers', 'engineBay,wheels')
  await page.getByRole('button', { name: 'Tirar camada', exact: true }).click()
  await expect(stage).toHaveAttribute('data-layers', 'wheels')
  await page.getByRole('button', { name: 'Tirar camada', exact: true }).click()
  await expect(stage).toHaveAttribute('data-layers', '')
  await page.getByRole('button', { name: 'Tirar camada', exact: true }).click()
  await expect(stage).toHaveAttribute('data-housing', 'stripped')
  await page.getByRole('button', { name: 'Mostrar todas', exact: true }).click()
  await expect(stage).toHaveAttribute('data-layers', 'body,interior,engineBay,wheels')
  await expect(stage).toHaveAttribute('data-housing', 'full')

  // 0.5. Personalização 2018 (cores oficiais, calota Magiceo vs Liga Vibe, faróis, limpadores e cockpit ao vivo)
  await page.getByRole('button', { name: 'Cor Vermelho Vivo', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Cor Vermelho Vivo', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Liga Vibe 15"', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Liga Vibe 15"', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Faróis', exact: true }).click()
  await page.getByRole('button', { name: 'Limpadores', exact: true }).click()
  await page.getByRole('button', { name: 'Entrar no cockpit', exact: true }).click()
  await expect(page.getByLabel('Posição da câmera')).toHaveValue('cockpit')
  await page.evaluate(() => new Promise<void>(resolve => {
    const start = performance.now()
    const next = () => performance.now() - start > 650 ? resolve() : requestAnimationFrame(next)
    requestAnimationFrame(next)
  }))
  await page.screenshot({ path: testInfo.outputPath('car-cockpit-2018.png') })
  await page.getByRole('button', { name: 'Sair do cockpit', exact: true }).click()
  await expect(page.getByLabel('Posição da câmera')).toHaveValue('vehicle')

  // 1. Abrir capô e portas + esterçar rodas
  await page.getByRole('button', { name: 'Abrir capô', exact: true }).click()
  await page.getByRole('button', { name: 'Abrir portas', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Fechar capô', exact: true })).toBeVisible()
  await page.evaluate(() => new Promise<void>(resolve => {
    const start = performance.now()
    const next = () => performance.now() - start > 950 ? resolve() : requestAnimationFrame(next)
    requestAnimationFrame(next)
  }))
  await page.screenshot({ path: testInfo.outputPath('car-hood-doors-open.png') })

  // 2. Sistema de Freios (ABS / EBD)
  await page.getByRole('combobox', { name: 'Sistema do veículo' }).selectOption('brakes')
  await expect(page.getByRole('region', { name: 'Sistema de freios ABS e EBD' })).toBeVisible()
  await page.getByRole('button', { name: 'Emergência (ABS)', exact: true }).click()
  await expect(page.getByText('ABS + EBD modulando pressão (evita travamento)')).toBeVisible()
  await page.evaluate(() => new Promise<void>(resolve => {
    const start = performance.now()
    const next = () => performance.now() - start > 650 ? resolve() : requestAnimationFrame(next)
    requestAnimationFrame(next)
  }))
  await page.screenshot({ path: testInfo.outputPath('car-brakes-abs.png') })

  // 3. Suspensão McPherson + Direção eletro-hidráulica
  await page.getByRole('combobox', { name: 'Sistema do veículo' }).selectOption('chassis')
  await expect(page.getByRole('region', { name: 'Suspensão McPherson e direção eletro-hidráulica' })).toBeVisible()
  await page.getByRole('button', { name: 'Esquerda (-32°)', exact: true }).click()
  await page.getByRole('button', { name: 'Testar lombada / suspensão', exact: true }).click()
  await expect(page.getByText('Esterçando à esquerda (+32°)')).toBeVisible()
  await page.evaluate(() => new Promise<void>(resolve => {
    const start = performance.now()
    const next = () => performance.now() - start > 650 ? resolve() : requestAnimationFrame(next)
    requestAnimationFrame(next)
  }))
  await page.screenshot({ path: testInfo.outputPath('car-suspension-steering.png') })
})

test('valida o Shell de 3 Pilares SOTA no desktop (Conhecer, Entender, Diagnosticar & Consertar e Câmbio JH3)', async ({ page }) => {
  const consoleErrors: string[] = []
  const notFoundUrls: string[] = []
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })
  page.on('response', res => {
    if (res.status() === 404) notFoundUrls.push(res.url())
  })

  await page.goto('/')
  const stage = page.getByTestId('stage')
  await expect(stage).toHaveAttribute('data-state', 'ready')
  const stageBox = (await stage.boundingBox())!
  expect(stageBox.height).toBeGreaterThanOrEqual(480)
  expect(notFoundUrls).toEqual([])
  expect(consoleErrors).toEqual([])

  // Pilar Conhecer -> aba Referência -> Fusíveis & Relés + Onde fica?
  await page.getByTestId('pillar-know').click()
  await expect(page.getByTestId('pillar-know')).toHaveAttribute('aria-pressed', 'true')
  const inspector = page.getByRole('complementary', { name: 'Inspetor técnico' })
  await inspector.getByRole('tab', { name: 'Referência' }).click()
  await inspector.getByRole('tab', { name: 'Fusíveis & Relés' }).click()
  await expect(inspector.getByRole('searchbox', { name: 'Buscar fusível ou sintoma' })).toBeVisible()
  await inspector.getByRole('button', { name: /Cofre do motor \(UPC\)/ }).click()
  await expect(inspector.getByText(/F\d+|R\d+/).first()).toBeVisible()

  await inspector.getByRole('tab', { name: 'Onde fica?' }).click()
  await expect(inspector.getByRole('button', { name: /Localizar no 3D/ }).first()).toBeVisible()
  await inspector.getByRole('button', { name: /Localizar no 3D/ }).first().click()
  await expect(stage).toHaveAttribute('data-state', 'ready')

  // Câmbio JH3: selecionar chip Câmbio e confirmar botões 1ª..5ª + Ré visíveis sem corte
  await inspector.getByRole('tab', { name: 'Controles' }).click()
  await page.getByRole('button', { name: 'Câmbio', exact: true }).click()
  const gearbox = page.getByRole('region', { name: 'Câmbio manual JH3' })
  await expect(gearbox).toBeVisible()
  const gearboxBox = (await gearbox.boundingBox())!
  for (const label of ['1ª', '2ª', '3ª', '4ª', '5ª', 'Ré']) {
    const btn = gearbox.getByRole('button', { name: new RegExp(label) })
    await expect(btn).toBeVisible()
    const box = (await btn.boundingBox())!
    expect(box.width).toBeGreaterThan(24)
    expect(box.x + box.width).toBeLessThanOrEqual(gearboxBox.x + gearboxBox.width + 2)
  }

  // Pilar Entender -> alternar Leigo / Mecânico e navegar em uma Cadeia Causa-Efeito
  await page.getByTestId('pillar-understand').click()
  await expect(page.getByTestId('pillar-understand')).toHaveAttribute('aria-pressed', 'true')
  const understand = page.getByRole('region', { name: 'Pilar Entender Profundamente' })
  await expect(understand).toBeVisible()
  const mechanicBtn = understand.getByRole('button', { name: 'Mecânico', exact: true })
  await mechanicBtn.click()
  await expect(mechanicBtn).toHaveAttribute('aria-pressed', 'true')
  await understand.getByRole('button', { name: 'Leigo', exact: true }).click()
  await understand.getByRole('tab', { name: 'Cadeias Causa-Efeito' }).click()
  const nextStepBtn = understand.getByRole('button', { name: /Próximo/i })
  if (await nextStepBtn.isVisible()) {
    await nextStepBtn.click()
  }

  // Pilar Diagnosticar & Consertar -> buscar P0300 -> abrir árvore -> SafetyGateBanner -> guia DIY
  await page.getByTestId('pillar-fix').click()
  await expect(page.getByTestId('pillar-fix')).toHaveAttribute('aria-pressed', 'true')
  const diag = page.getByRole('region', { name: 'Central de diagnóstico' })
  await diag.getByRole('searchbox', { name: 'Buscar sintoma ou código DTC' }).fill('P0300')
  await diag.getByRole('button', { name: /P0300/ }).first().click()
  await expect(page.locator('.safety-gate-banner').first()).toBeVisible()
  await expect(page.getByText(/Alta prob\.|Média prob\./).first()).toBeVisible()
  const diyBtn = page.getByRole('button', { name: /Guia DIY|Abrir guia|Passo a passo/i }).first()
  if (await diyBtn.isVisible()) {
    await diyBtn.click()
    await expect(page.locator('.safety-gate-banner').first()).toBeVisible()
  }
})

test('valida o Shell de 3 Pilares e MobilePeekSheet no celular 390x844 @mobile', async ({ page }) => {
  const stage = page.getByTestId('stage')
  await expect(stage).toHaveAttribute('data-state', 'ready')

  const stageBox = (await stage.boundingBox())!
  expect(stageBox.y).toBeLessThan(180)
  expect(stageBox.height).toBeGreaterThanOrEqual(360)

  // Expandir MobilePeekSheet e navegar entre os 3 pilares sem estourar largura horizontal
  const expandHandle = page.getByRole('button', { name: /Expandir painel inferior|Recolher painel inferior/ })
  await expect(expandHandle).toBeVisible()
  await expandHandle.click()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(395)

  for (const pillarId of ['pillar-understand', 'pillar-fix', 'pillar-know'] as const) {
    await page.getByTestId(pillarId).click()
    await expect(page.getByTestId(pillarId)).toHaveAttribute('aria-pressed', 'true')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(395)
  }
})
