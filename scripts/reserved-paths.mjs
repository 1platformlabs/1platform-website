#!/usr/bin/env node
/**
 * The first path segments a customer's directory may never take (D-12).
 *
 * A directory is served at `/<base>/…` and the owner chooses `base`. Several names are
 * answered before the middleware can see them — every folder of `public/`, every
 * redirect of `astro.config.mjs` — and others already mean something on a site. The Core
 * refuses them all from its own copy of this list.
 *
 *   node scripts/reserved-paths.mjs           rewrites src/data/reserved_site_paths.json
 *   node scripts/reserved-paths.mjs --check   exits 1 when the file is out of date
 *
 * Generated, never written by hand: a list kept by hand missed folders and redirects.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { ES_PATHS } from '../src/i18n/routes.ts'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
export const OUTPUT = join(ROOT, 'src/data/reserved_site_paths.json')

/** Names no file declares: module addresses, the adapter's own, and words kept for later. */
const FIXED = ['_astro', '_image', '404', '500', 'acerca-de', 'ads.txt', 'categoria', 'category', 'ir', 'pay', 'render']

const segments = (path) => path.split('/').filter(Boolean)

export async function reservedPaths(root = ROOT) {
  const { default: config } = await import('../astro.config.mjs')
  const locales = config.i18n.locales
  const names = new Set([...FIXED, ...locales])

  for (const entry of readdirSync(join(root, 'public'), { withFileTypes: true })) {
    if (entry.isDirectory()) names.add(entry.name)
  }
  for (const entry of readdirSync(join(root, 'src/pages'), { withFileTypes: true })) {
    const name = entry.isDirectory() ? entry.name : entry.name.replace(/\.(astro|ts)$/, '')
    if (!name.includes('[') && name !== 'index') names.add(name)
  }
  // An address under a language prefix also claims its name at the root: a site whose
  // main language is Spanish publishes `/precios/`, not `/es/precios/`.
  const addresses = [...Object.entries(ES_PATHS).flat(), ...Object.keys(config.redirects)]
  for (const address of addresses) {
    const [first, second] = segments(address)
    names.add(first)
    if (locales.includes(first) && second) names.add(second)
  }
  // Same order as the default sort (UTF-16 code units), spelled out: the file is copied to the Core byte for byte.
  return [...names].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
}

export const serialise = (names) => `${JSON.stringify(names, null, 2)}\n`

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const expected = serialise(await reservedPaths())
  if (process.argv.includes('--check')) {
    const current = existsSync(OUTPUT) ? readFileSync(OUTPUT, 'utf8') : ''
    if (current !== expected) {
      console.error(
        'src/data/reserved_site_paths.json is out of date. Run `node scripts/reserved-paths.mjs`, and COPY the file ' +
          'to the Core (`1platform-api/app/data/reserved_site_paths.json`): until it has it, a customer can take that name.',
      )
      process.exit(1)
    }
  } else {
    writeFileSync(OUTPUT, expected)
    console.log(`reserved paths written; copy the file to 1platform-api/app/data/reserved_site_paths.json`)
  }
}
