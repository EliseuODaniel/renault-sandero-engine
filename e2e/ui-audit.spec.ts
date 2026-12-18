import { expect, test, type Page } from '@playwright/test'

type UiDefect = {
  state: string
  kind: 'overlap' | 'clip' | 'page-overflow' | 'stage-budget'
  detail: string
}

async function collectUiDefects(page: Page, stateLabel: string, isMobile: boolean): Promise<UiDefect[]> {
  return page.evaluate(({ label, mobile }) => {
    const defects: { state: string, kind: 'overlap' | 'clip' | 'page-overflow' | 'stage-budget', detail: string }[] = []

    // 1. Page horizontal overflow
    if (document.documentElement.scrollWidth > window.innerWidth + 2) {
      defects.push({
        state: label,
        kind: 'page-overflow',
        detail: `document.scrollWidth=${document.documentElement.scrollWidth} > innerWidth=${window.innerWidth}`,
      })
    }

    // Check if a modal dialog is open; if so, audit only inside the open dialog
    const openDialog = document.querySelector('dialog[open]') as HTMLElement | null
    const root: ParentNode = openDialog ?? document

    // 2. Collect visible interactive elements (excluding hidden/zero-size/offscreen-in-scroll)
    const isVisible = (el: HTMLElement) => {
      const style = window.getComputedStyle(el)
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false
      const r = el.getBoundingClientRect()
      if (r.width < 2 || r.height < 2) return false
      // Skip elements scrolled completely outside viewport
      if (r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth) return false
      return true
    }

    const describeEl = (el: HTMLElement) => {
      const text = (el.textContent || el.getAttribute('aria-label') || el.tagName).replace(/\s+/g, ' ').trim().slice(0, 28)
      const cls = typeof el.className === 'string' && el.className ? `.${el.className.trim().split(/\s+/)[0]}` : ''
      return `${el.tagName.toLowerCase()}${cls}("${text}")`
    }

    const interactive = Array.from(root.querySelectorAll<HTMLElement>('button, select, input:not([type="hidden"]), a[href]'))
      .filter(el => isVisible(el))

    // Exclude elements that are clipped by an ancestor with overflow:hidden/auto (e.g. scrolled out of a scroll container)
    const visibleRect = (el: HTMLElement) => {
      let r = el.getBoundingClientRect()
      let left = r.left, top = r.top, right = r.right, bottom = r.bottom
      let p = el.parentElement
      while (p && p !== document.body) {
        const st = window.getComputedStyle(p)
        if (st.overflowX === 'hidden' || st.overflowX === 'auto' || st.overflowX === 'scroll') {
          const pr = p.getBoundingClientRect()
          left = Math.max(left, pr.left)
          right = Math.min(right, pr.right)
        }
        if (st.overflowY === 'hidden' || st.overflowY === 'auto' || st.overflowY === 'scroll') {
          const pr = p.getBoundingClientRect()
          top = Math.max(top, pr.top)
          bottom = Math.min(bottom, pr.bottom)
        }
        p = p.parentElement
      }
      if (right - left < 2 || bottom - top < 2) return null
      return { left, top, right, bottom, width: right - left, height: bottom - top }
    }

    const entries = interactive
      .map(el => ({ el, rect: visibleRect(el) }))
      .filter((x): x is { el: HTMLElement, rect: NonNullable<ReturnType<typeof visibleRect>> } => x.rect !== null)

    // 3. Pairwise overlap detection (excluding intentional ancestor/descendant or fixed bottom sheet over stage)
    for (let i = 0; i < entries.length; i++) {
      for (let j = i + 1; j < entries.length; j++) {
        const a = entries[i], b = entries[j]
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue
        // Ignore fixed mobile peek sheet overlapping stage controls underneath
        if (mobile && (Boolean(a.el.closest('.mobile-peek-sheet')) !== Boolean(b.el.closest('.mobile-peek-sheet')))) continue
        const ox = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left)
        const oy = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top)
        if (ox > 3 && oy > 3) {
          defects.push({
            state: label,
            kind: 'overlap',
            detail: `${describeEl(a.el)} overlaps ${describeEl(b.el)} by ${Math.round(ox)}x${Math.round(oy)}px`,
          })
        }
      }
    }

    // 4. Right-edge clipping inside non-scroll panels
    const containers = Array.from(root.querySelectorAll<HTMLElement>('.inspector-body, .topbar-inner, .transport-dock, dialog[open]'))
    for (const c of containers) {
      if (!isVisible(c)) continue
      const cr = c.getBoundingClientRect()
      const children = Array.from(c.querySelectorAll<HTMLElement>('button, select, input, .gearbox-card, .safety-banner'))
      for (const ch of children) {
        if (!isVisible(ch)) continue
        // Skip children inside an explicit horizontal scroll wrapper
        let inHScroll = false
        let p = ch.parentElement
        while (p && p !== c) {
          const st = window.getComputedStyle(p)
          if (st.overflowX === 'auto' || st.overflowX === 'scroll') { inHScroll = true; break }
          p = p.parentElement
        }
        if (inHScroll) continue
        const r = ch.getBoundingClientRect()
        if (r.right > cr.right + 3) {
          defects.push({
            state: label,
            kind: 'clip',
            detail: `${describeEl(ch)} right=${Math.round(r.right)} > container(${describeEl(c)}) right=${Math.round(cr.right)}`,
          })
        }
      }
    }

    // 5. Stage budget (only when no dialog open)
    if (!openDialog) {
      const stage = document.querySelector<HTMLElement>('[data-testid="stage"]')
      if (stage) {
        const sr = stage.getBoundingClientRect()
        if (!mobile && sr.height < 420) {
          defects.push({ state: label, kind: 'stage-budget', detail: `Desktop stage height=${Math.round(sr.height)} < 420` })
        }
        if (mobile && (sr.top > 225 || sr.height < 320)) {
          defects.push({ state: label, kind: 'stage-budget', detail: `Mobile stage top=${Math.round(sr.top)}, height=${Math.round(sr.height)}` })
        }
      }
    }

    return defects
  }, { label: stateLabel, mobile: isMobile })
}

test('auditoria geométrica completa de UI (Desktop 1440x900 e Laptop 1280x800)', async ({ page }) => {
  const allDefects: UiDefect[] = []

  for (const vp of [{ width: 1440, height: 900, name: 'desktop-1440' }, { width: 1280, height: 800, name: 'laptop-1280' }]) {
    await page.setViewportSize({ width: vp.width, height: vp.height })
    await page.goto('/')
    await expect(page.getByTestId('stage')).toHaveAttribute('data-state', 'ready')
    await page.waitForTimeout(300)

    allDefects.push(...await collectUiDefects(page, `${vp.name}:conhecer-exterior`, false))

    // Câmbio JH3
    await page.getByRole('button', { name: 'Câmbio', exact: true }).click()
    await page.waitForTimeout(200)
    allDefects.push(...await collectUiDefects(page, `${vp.name}:conhecer-cambio`, false))

    // Lavador (legibilidade dos botões + expansão lateral do menu)
    await page.getByRole('button', { name: 'Lavador', exact: true }).click()
    await page.waitForTimeout(200)
    allDefects.push(...await collectUiDefects(page, `${vp.name}:conhecer-lavador`, false))
    const faultButtons = page.locator('.inspector-drawer div[aria-label="Simulador de defeitos do lavador"] button')
    const faultCount = await faultButtons.count()
    expect(faultCount).toBe(6)
    for (let i = 0; i < faultCount; i++) {
      const box = await faultButtons.nth(i).boundingBox()
      expect(box?.width ?? 0).toBeGreaterThanOrEqual(120)
    }
    const drawer = page.locator('.inspector-drawer')
    const narrowWidth = (await drawer.boundingBox())!.width
    await page.getByTestId('toggle-inspector-width').click()
    await page.waitForTimeout(280)
    const expandedWidth = (await drawer.boundingBox())!.width
    expect(expandedWidth).toBeGreaterThan(narrowWidth + 150)
    allDefects.push(...await collectUiDefects(page, `${vp.name}:lavador-menu-expandido`, false))
    await page.getByTestId('toggle-inspector-width').click()
    await page.waitForTimeout(280)

    // Referência -> Fusíveis
    await page.getByRole('tab', { name: /Referência/i }).click()
    await page.waitForTimeout(250)
    await page.getByRole('tab', { name: /Fusíveis/i }).click()
    await page.waitForTimeout(200)
    allDefects.push(...await collectUiDefects(page, `${vp.name}:referencia-fusiveis`, false))

    // Entender -> Cadeias
    await page.getByTestId('pillar-understand').click()
    await page.waitForTimeout(250)
    allDefects.push(...await collectUiDefects(page, `${vp.name}:entender`, false))

    // Diagnosticar -> P0300
    await page.getByTestId('pillar-fix').click()
    await page.waitForTimeout(250)
    const searchDiag = page.getByPlaceholder(/sintoma|P0300|código/i).first()
    if (await searchDiag.isVisible()) {
      await searchDiag.fill('P0300')
      await page.waitForTimeout(200)
    }
    allDefects.push(...await collectUiDefects(page, `${vp.name}:diagnosticar-p0300`, false))

    // Ajustes dialog
    await page.getByRole('button', { name: /Ajustes/i }).first().click()
    await page.waitForTimeout(200)
    allDefects.push(...await collectUiDefects(page, `${vp.name}:modal-ajustes`, false))
    await page.keyboard.press('Escape')
  }

  if (allDefects.length > 0) {
    console.log('UI DEFECTS FOUND (DESKTOP/LAPTOP):\n' + allDefects.map(d => `  [${d.state}] (${d.kind}) ${d.detail}`).join('\n'))
  }
  expect(allDefects).toEqual([])
})

test('auditoria geométrica completa de UI no Mobile 390x844 @mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByTestId('stage')).toHaveAttribute('data-state', 'ready')
  await page.waitForTimeout(300)

  const allDefects: UiDefect[] = []
  allDefects.push(...await collectUiDefects(page, 'mobile-390:inicial', true))

  await page.getByTestId('pillar-understand').click()
  await page.waitForTimeout(250)
  allDefects.push(...await collectUiDefects(page, 'mobile-390:entender', true))

  await page.getByTestId('pillar-fix').click()
  await page.waitForTimeout(250)
  allDefects.push(...await collectUiDefects(page, 'mobile-390:diagnosticar', true))

  if (allDefects.length > 0) {
    console.log('UI DEFECTS FOUND (MOBILE):\n' + allDefects.map(d => `  [${d.state}] (${d.kind}) ${d.detail}`).join('\n'))
  }
  expect(allDefects).toEqual([])
})
