/** Versioned artwork of the apps catalogue, by its path under `src/assets/apps/`. */
const ARCHIVOS = import.meta.glob<string>('../assets/apps/**/*.{svg,png}', { eager: true, query: '?url', import: 'default' })
export function arte(nombre: string): string {
  const url = ARCHIVOS[`../assets/apps/${nombre}`]
  if (!url) throw new Error(`apps: missing artwork ${nombre}`)
  return url
}
