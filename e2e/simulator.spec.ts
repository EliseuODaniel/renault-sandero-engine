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
  await expect(stage).toHaveAttribute('data-mode', 'cutaway')
  await expect(page.getByRole('heading', { name: 'RENAULT 1.0 SCe' })).toBeVisible()
  const images = new Set<string>()
  for (const [id, name] of [
    ['cutaway', 'Corte técnico'], ['assembly', 'Montado'], ['xray', 'Raio X'],
    ['exploded', 'Vista explodida'], ['combustion', 'Combustão'], ['injection', 'Injeção'], ['isolated', 'Isolar peça'],
  ]) {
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
  await expect(page.getByText('Connecting rod', { exact: true })).toHaveCount(0)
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
  await page.getByRole('button', { name: 'Peças', exact: true }).click()
  await page.getByRole('searchbox', { name: 'Pesquisar peças' }).fill('biela 2')
  await page.getByRole('button', { name: 'Biela 2', exact: true }).click()
  await expect(page.getByText('Connecting rod', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Isolar', exact: true }).click()
  await expect(page.getByTestId('stage')).toHaveAttribute('data-mode', 'isolated')
  await page.getByRole('button', { name: 'Demonstrar' }).click()
  await expect(page.getByTestId('stage')).toHaveAttribute('data-mode', 'cutaway')
  await page.getByRole('button', { name: 'Desligar' }).click()
  await expect(page.getByText('Desligado', { exact: true })).toBeVisible()
})

test('mantém os controles acessíveis no celular e abre os ajustes', async ({ page }, testInfo) => {
  const exceptions: Error[] = []
  page.on('pageerror', error => exceptions.push(error))
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('button', { name: 'Isolar peça', exact: true })).toBeInViewport()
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
  await page.getByRole('button', { name: 'Peças', exact: true }).click()
  const search = page.getByRole('searchbox', { name: 'Pesquisar peças' })
  await search.fill('coletor de escape integrado')
  await page.getByRole('button', { name: 'Coletor de escape integrado', exact: true }).click()
  await expect(page.getByText('Integrated exhaust manifold', { exact: true })).toBeVisible()
  await search.fill('trocador de calor')
  await page.getByRole('button', { name: 'Trocador de calor do óleo', exact: true }).click()
  await expect(page.getByText('Oil-to-coolant heat exchanger', { exact: true })).toBeVisible()
  await search.fill('catalisador')
  await page.getByRole('button', { name: 'Catalisador', exact: true }).click()
  await page.getByRole('button', { name: 'Isolar', exact: true }).click()
  await expect(page.getByTestId('stage')).toHaveAttribute('data-mode', 'isolated')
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
      meter.fftSize = 4096
      compressor.connect(meter)
      const samples = new Float32Array(meter.fftSize)
      Object.assign(window, { meterRms: () => {
        meter.getFloatTimeDomainData(samples)
        return Math.sqrt(samples.reduce((energy, value) => energy + value * value, 0) / samples.length)
      } })
      return compressor
    }
  })
  await page.reload()
  await expect(page.getByTestId('stage')).toHaveAttribute('data-state', 'ready')
  await page.getByRole('button', { name: 'Ligar motor' }).click()
  const gauge = page.getByTestId('effective-rpm')
  const rpm = async () => Number((await gauge.innerText()).replace(/[^0-9]/g, ''))
  const rms = () => page.evaluate(() => (window as Window & { meterRms?: () => number }).meterRms?.() ?? 0)
  await expect.poll(rms).toBeGreaterThan(.004)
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
  await expect.poll(rpm).toBeGreaterThan(4500)
  await page.getByRole('button', { name: 'Desacelerar', exact: true }).click()
  await expect.poll(rpm).toBeLessThan(1400)
  await page.getByRole('button', { name: 'Silenciar áudio sintético' }).click()
  await expect.poll(rms).toBeLessThan(.001)
  await page.getByRole('button', { name: 'Ativar áudio sintético' }).click()
  await expect.poll(rms).toBeGreaterThan(.004)
  await page.getByRole('button', { name: 'Pausar simulação' }).click()
  await expect.poll(rms).toBeLessThan(.001)
})

test('mostra o pulso de combustível no injetor do cilindro selecionado', async ({ page }, testInfo) => {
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
