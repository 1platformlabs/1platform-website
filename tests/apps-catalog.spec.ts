import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { request as httpRequest } from 'node:http'

import { repoTenantForHost } from '../src/data/site-tenants'

/** One Platform Apps, served by the real build under its own host. */
const HOST = 'apps.localhost'
const PAGINAS = repoTenantForHost(HOST)!.pages

const pedir = (baseURL: string, path: string, host = HOST) =>
  new Promise<{ status: number; body: string }>((resolve, reject) => {
    const u = new URL(baseURL)
    httpRequest({ hostname: u.hostname, port: u.port, path, headers: { host } }, (r) => {
      let body = ''
      r.on('data', (d) => (body += d)).on('end', () => resolve({ status: r.statusCode!, body }))
    }).on('error', reject).end()
  })
const sitio = (baseURL: string, path: string) => `http://${HOST}:${new URL(baseURL).port}${path}`

test('the tenant publishes exactly the pages the catalogue can serve', () => {
  const leer = (archivo: string) => JSON.parse(readFileSync(`src/data/apps/${archivo}.json`, 'utf8'))
  const rutas = (leer('apps') as Array<{ slug: string }>).flatMap(({ slug }) => [
    `/${slug}/`,
    ...Object.keys(leer(slug).paginas).map((pagina) => `/${slug}/${pagina}/`),
  ])
  expect([...PAGINAS].sort()).toEqual(['/', ...rutas].sort())
})

test('every page answers, and every internal link leads to a page and an existing anchor', async ({ baseURL }) => {
  const html = new Map<string, string>()
  for (const p of PAGINAS) {
    const r = await pedir(baseURL!, p)
    expect(r.status, p).toBe(200)
    expect(r.body.match(/<h1[\s>]/g), p).toHaveLength(1)
    html.set(p, r.body)
  }
  for (const [p, body] of html) {
    for (const [, href] of body.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) {
      if (/^https:/.test(href!)) continue
      const u = new URL(href!, `http://x${p}`)
      expect(html.has(u.pathname), `${p} -> ${href}`).toBe(true)
      if (u.hash) expect(html.get(u.pathname), `${p} -> ${href}`).toContain(`id="${u.hash.slice(1)}"`)
    }
  }
})

test('the catalogue belongs to its host only', async ({ baseURL }) => {
  expect((await pedir(baseURL!, '/clasilibros/', 'localhost')).status).toBe(404)
  expect((await pedir(baseURL!, '/clasilibros/', 'clinicas.1platform.dev')).status).toBe(404)
  for (const p of ['/pricing/', '/blog/', '/clasilibros/nada/', '/otra-app/', '/es/']) {
    const r = await pedir(baseURL!, p)
    expect(r.status, p).toBe(404)
    expect(r.body, p).toContain('No encontramos esa página')
  }
})

test('Clasilibros never offers what it does not have, and publishes no unsettled fact', async ({ baseURL }) => {
  for (const p of PAGINAS) {
    // The inlined scripts are code, not copy (`[[` is an array of arrays there).
    const body = (await pedir(baseURL!, p)).body.replace(/<script type="module">[\s\S]*?<\/script>/g, '')
    expect(body, p).not.toMatch(/\bvip\b|epublibre|\bapk\b|\[\[|Prototipo/i)
    expect(body, p).toContain('content="noindex, nofollow"')
    expect(body, p).not.toMatch(/class="(falta|borrador)"/)
  }
})

test('every work names its sources, and the deletion page says what is kept and for how long', async ({ baseURL }) => {
  const obras = JSON.parse(readFileSync('src/data/apps/obras-clasilibros.json', 'utf8')) as Array<{ titulo: string; texto: string[]; audio: string[] }>
  const derechos = (await pedir(baseURL!, '/clasilibros/derechos/')).body
  for (const { titulo, texto, audio } of obras) {
    expect(texto.length, titulo).toBeGreaterThan(0)
    for (const fuente of [...texto, ...audio]) expect(derechos, titulo).toContain(`href="${fuente}"`)
  }
  const fuentes = obras.flatMap(({ texto, audio }) => [...texto, ...audio])
  expect(new Set(fuentes).size).toBe(fuentes.length)
  const borrar = (await pedir(baseURL!, '/clasilibros/eliminar-cuenta/')).body
  for (const plazo of ['90 días', '30 días', '12 meses']) expect(borrar).toContain(plazo)
})

test('the pages promise what the app does: no account, no email to sign in', async ({ baseURL }) => {
  for (const p of ['/clasilibros/privacidad/', '/clasilibros/eliminar-cuenta/', '/clasilibros/soporte/', '/clasilibros/terminos/', '/privacidad/', '/']) {
    const { status, body } = await pedir(baseURL!, p)
    if (status === 404) continue
    expect(body, p).not.toMatch(/iniciar sesión|inicia sesión|tu cuenta|mi cuenta|una cuenta de|tu correo|correos? de acceso/i)
  }
  expect((await pedir(baseURL!, '/clasilibros/privacidad/')).body).toContain('No pedimos correo, nombre ni contraseña')
  expect((await pedir(baseURL!, '/clasilibros/eliminar-cuenta/')).body).toContain('Borrar mis datos')
})

for (const [width, height] of [[320, 640], [390, 844], [768, 1024], [844, 390], [1024, 768], [1440, 900]] as const) {
  test(`fits, loads its artwork and passes axe at ${width}`, async ({ page, baseURL }) => {
    test.setTimeout(90_000)
    const errores: string[] = []
    page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()) })
    page.on('pageerror', (e) => errores.push(e.message))
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width, height })
    for (const p of PAGINAS) {
      await page.goto(sitio(baseURL!, p))
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), p).toBeLessThanOrEqual(0)
      expect(await page.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).length), p).toBe(0)
      expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id} ${v.nodes[0]?.target}`), p).toEqual([])
    }
    expect(errores).toEqual([])
  })
}

test('the reader, the work search, the menu and the proposal respond', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(sitio(baseURL!, '/clasilibros/'))
  await page.locator('.elige label', { has: page.locator('[value=trafalgar]') }).click()
  await expect(page.locator('#d-titulo')).toHaveText('Trafalgar')
  await page.locator('#d-ajustes').click()
  await page.getByRole('button', { name: 'Noche' }).click()
  await expect(page.locator('.lector')).toHaveAttribute('data-tema', 'noche')
  await page.getByRole('button', { name: 'Escuchar' }).click()
  await page.getByRole('button', { name: 'Reproducir' }).click()
  await expect(page.locator('#d-ahora')).not.toHaveText('0:00')

  await page.goto(sitio(baseURL!, '/clasilibros/derechos/'))
  await page.locator('#buscar').fill('galdos')
  await expect(page.locator('#hallados')).toHaveText(/^\d+ obras$/)
  for (const fila of await page.locator('tbody tr:visible').all()) await expect(fila).toContainText('Galdós')
  await page.locator('#buscar').fill('zzz')
  await expect(page.locator('.vacio')).toBeVisible()

  await page.goto(sitio(baseURL!, '/'))
  await page.getByRole('button', { name: 'Menú' }).click()
  await expect(page.locator('#nav a').first()).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('#nav a').first()).toBeHidden()
  await page.getByRole('button', { name: 'Preparar propuesta' }).click()
  await page.getByRole('button', { name: 'Copiar mensaje' }).click()
  await expect(page.locator('#e-app')).toBeVisible()
  await page.locator('#f-app').fill('Mareas')
  await expect(page.locator('#draft')).toHaveValue('Hola, quiero vender mi app Mareas.')
})
