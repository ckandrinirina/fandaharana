// The showcase page: Malagasy first with a French switch, a Download button fed by the latest release.
// This folder is not part of the published site (the Pages workflow leaves test/ out).
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { init, installerUrl } from '../site.js'

const site = join(import.meta.dirname, '..')
const html = readFileSync(join(site, 'index.html'), 'utf8')
const css = readFileSync(join(site, 'styles.css'), 'utf8')
const strings = JSON.parse(readFileSync(join(site, 'i18n.json'), 'utf8')) as Record<'mg' | 'fr', Record<string, string>>

const RELEASES_PAGE = 'https://github.com/ckandrinirina/fandaharana/releases/latest'
const LATEST_API = 'https://api.github.com/repos/ckandrinirina/fandaharana/releases/latest'
const SETUP = 'https://github.com/ckandrinirina/fandaharana/releases/download/v0.1.0/Fandaharana-Setup-0.1.0.exe'

const release = (assets: Array<{ name: string; browser_download_url: string }>) => ({ tag_name: 'v0.1.0', assets })
const answer = (body: unknown, ok = true) => vi.fn(async () => ({ ok, json: async () => body }) as Response)

function memoryStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
    clear: () => data.clear(),
    key: () => null,
    length: 0
  } as Storage
}

const text = (key: string) => document.querySelector(`[data-i18n="${key}"]`)?.textContent
const downloadLink = () => document.querySelector<HTMLAnchorElement>('a[data-download]')!
const radio = (language: string) => document.querySelector<HTMLInputElement>(`input[name="language"][value="${language}"]`)!

/** The page as the browser parses it, then its script run on it. */
async function open(options: { storage?: Storage; fetch?: typeof fetch } = {}) {
  document.documentElement.innerHTML = html.slice(html.indexOf('<head'), html.lastIndexOf('</html>'))
  const storage = options.storage ?? memoryStorage()
  await init({ document, storage, strings, fetch: options.fetch ?? answer(release([{ name: 'Fandaharana-Setup-0.1.0.exe', browser_download_url: SETUP }])) })
  return storage
}

describe('i18n.json', () => {
  it('holds Malagasy and French with the same keys, none of them empty', () => {
    expect(Object.keys(strings).sort()).toEqual(['fr', 'mg'])
    expect(Object.keys(strings.fr).sort()).toEqual(Object.keys(strings.mg).sort())
    for (const language of ['mg', 'fr'] as const) {
      for (const [key, value] of Object.entries(strings[language])) expect(value.trim(), `${language}.${key}`).not.toBe('')
    }
  })

  it('has every key the page asks for, and the page asks for each key of the file', () => {
    const asked = new Set<string>()
    for (const match of html.matchAll(/data-i18n="([^"]+)"/g)) asked.add(match[1]!)
    for (const match of html.matchAll(/data-i18n-(?:alt|label|content)="([^"]+)"/g)) asked.add(match[1]!)
    expect(asked.size).toBeGreaterThan(20)
    for (const key of asked) expect(strings.mg[key], key).toBeDefined()
    expect(Object.keys(strings.mg).filter((key) => !asked.has(key))).toEqual([])
  })
})

describe('language', () => {
  beforeEach(() => document.documentElement.removeAttribute('lang'))

  it('opens in Malagasy', async () => {
    await open()
    expect(document.documentElement.lang).toBe('mg')
    expect(radio('mg').checked).toBe(true)
    expect(text('hero.title')).toBe(strings.mg['hero.title'])
    expect(text('hero.title')).not.toBe(strings.fr['hero.title'])
  })

  it('switches to French and remembers it in localStorage', async () => {
    const storage = await open()
    radio('fr').click()
    expect(document.documentElement.lang).toBe('fr')
    expect(text('hero.title')).toBe(strings.fr['hero.title'])
    expect(document.title).toBe(strings.fr['page.title'])
    expect(storage.getItem('fandaharana-lang')).toBe('fr')
  })

  it('reopens in the remembered language', async () => {
    await open({ storage: memoryStorage({ 'fandaharana-lang': 'fr' }) })
    expect(document.documentElement.lang).toBe('fr')
    expect(radio('fr').checked).toBe(true)
    expect(text('features.title')).toBe(strings.fr['features.title'])
  })

  it('falls back to Malagasy on an unknown remembered value, and when storage is unavailable', async () => {
    await open({ storage: memoryStorage({ 'fandaharana-lang': 'de' }) })
    expect(document.documentElement.lang).toBe('mg')

    const blocked = { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('denied') } } as unknown as Storage
    await open({ storage: blocked })
    expect(document.documentElement.lang).toBe('mg')
    radio('fr').click()
    expect(document.documentElement.lang).toBe('fr')
  })

  it('translates attributes too: image descriptions and the switch label', async () => {
    await open()
    const shot = document.querySelector('img[data-i18n-alt]')!
    expect(shot.getAttribute('alt')).toBe(strings.mg[shot.getAttribute('data-i18n-alt')!])
    radio('fr').click()
    expect(shot.getAttribute('alt')).toBe(strings.fr[shot.getAttribute('data-i18n-alt')!])
    expect(document.querySelector('[data-i18n-label]')!.getAttribute('aria-label')).toBe(strings.fr[document.querySelector('[data-i18n-label]')!.getAttribute('data-i18n-label')!])
  })
})

describe('content', () => {
  it('shows what the app does, in both languages', async () => {
    await open()
    for (const feature of ['songs', 'programs', 'screens', 'remote', 'offline']) {
      expect(text(`feature.${feature}.title`), feature).toBeTruthy()
      expect(text(`feature.${feature}.text`), feature).toBeTruthy()
    }
  })

  it('shows the console, the projection and the phone remote, and the tutorial video', () => {
    document.documentElement.innerHTML = html.slice(html.indexOf('<head'), html.lastIndexOf('</html>'))
    expect([...document.querySelectorAll('figure img')].map((img) => img.getAttribute('src'))).toEqual(['img/console.png', 'img/display.png', 'img/phone.png'])
    expect(document.querySelector('video source')?.getAttribute('src')).toBe('video/fampianarana.mp4')
    expect(document.querySelector('video')?.hasAttribute('controls')).toBe(true)
  })

  it('lists the system requirements and says the installer is unsigned', async () => {
    await open()
    expect(text('requirements.system')).toMatch(/Windows 10/)
    expect(text('requirements.system')).toMatch(/64/)
    radio('fr').click()
    expect(text('requirements.system')).toMatch(/Windows 10/)
    expect(text('requirements.unsigned')).toMatch(/signé/)
  })

  it('points every local file it uses at a file that exists in the site, never into test/', () => {
    const local = [...html.matchAll(/(?:src|href|poster)="([^"#:]+)"/g)].map((match) => match[1]!).filter((ref) => !ref.startsWith('//'))
    expect(local).toContain('styles.css')
    expect(local).toContain('site.js')
    for (const ref of local) {
      expect(existsSync(join(site, ref)), ref).toBe(true)
      expect(ref.startsWith('test/')).toBe(false)
    }
  })
})

describe('Download button', () => {
  it('links the .exe asset of the latest release', async () => {
    const fetchRelease = answer(
      release([
        { name: 'latest.yml', browser_download_url: 'https://example.test/latest.yml' },
        { name: 'Fandaharana-Setup-0.1.0.exe', browser_download_url: SETUP }
      ])
    )
    await open({ fetch: fetchRelease })
    expect(fetchRelease).toHaveBeenCalledWith(LATEST_API, expect.anything())
    expect(downloadLink().href).toBe(SETUP)
    expect(downloadLink().dataset.state).toBe('installer')
    expect(document.querySelector('[data-download-version]')?.textContent).toBe('v0.1.0')
  })

  it('matches any .exe asset, whatever its name', async () => {
    await open({ fetch: answer(release([{ name: 'Whatever_Setup.EXE', browser_download_url: 'https://example.test/other.exe' }])) })
    expect(downloadLink().href).toBe('https://example.test/other.exe')
  })

  it('keeps the link when the language changes', async () => {
    await open()
    radio('fr').click()
    expect(downloadLink().href).toBe(SETUP)
    expect(document.querySelector('[data-download-version]')?.textContent).toBe('v0.1.0')
  })

  it.each([
    ['the request fails', vi.fn(async () => { throw new Error('offline') })],
    ['GitHub answers an error', answer({ message: 'Not Found' }, false)],
    ['the release has no installer', answer(release([{ name: 'latest.yml', browser_download_url: 'https://example.test/latest.yml' }]))],
    ['the release has no assets', answer({ tag_name: 'v0.1.0' })]
  ])('falls back to the releases page when %s', async (_name, fetchRelease) => {
    await open({ fetch: fetchRelease as unknown as typeof fetch })
    expect(downloadLink().href).toBe(RELEASES_PAGE)
    expect(downloadLink().dataset.state).toBe('fallback')
    expect(text('download.fallback')).toBe(strings.mg['download.fallback'])
  })

  it('already points at the releases page before any answer', () => {
    document.documentElement.innerHTML = html.slice(html.indexOf('<head'), html.lastIndexOf('</html>'))
    expect(downloadLink().getAttribute('href')).toBe(RELEASES_PAGE)
  })

  it('finds the installer in a release object', () => {
    expect(installerUrl(release([{ name: 'a.exe', browser_download_url: 'u' }]))).toBe('u')
    expect(installerUrl(release([]))).toBeUndefined()
    expect(installerUrl(null)).toBeUndefined()
  })
})

describe('styles.css', () => {
  const tokenSource = readFileSync(join(import.meta.dirname, '../../../apps/web/src/styles/tokens.css'), 'utf8')
  const declarations = (source: string) => new Map([...source.matchAll(/^\s*(--[\w-]+):\s*([^;]+);/gm)].map((match) => [match[1]!, match[2]!.trim()]))

  it('carries the design tokens of the linked design system under their own names', () => {
    const own = declarations(css)
    const expected = declarations(tokenSource)
    expect(expected.size).toBeGreaterThan(100)
    const missing = [...expected].filter(([name, value]) => own.get(name) !== value).map(([name]) => name)
    expect(missing).toEqual([])
  })

  it('defines the dark values under the same selectors as the design system', () => {
    expect(css).toContain('[data-theme="dark"]')
    expect(css).toContain('prefers-color-scheme: dark')
  })

  it('writes no colour literal outside the token blocks', () => {
    const outside = css.replace(/(:root|\[data-theme="dark"\]|:root:not\(\[data-theme="light"\]\))\s*\{[^}]*\}/g, '')
    expect(outside.match(/#[0-9a-fA-F]{3,8}\b|rgba?\(/g) ?? []).toEqual([])
  })

  it('writes no length the tokens define as a literal pixel value', () => {
    const outside = css.replace(/(:root|\[data-theme="dark"\]|:root:not\(\[data-theme="light"\]\))\s*\{[^}]*\}/g, '')
    const tokenPixels = new Set([...declarations(tokenSource).values()].filter((value) => /^\d+px$/.test(value)))
    const literals = [...outside.matchAll(/(?<![\w-])(\d+px)\b/g)].map((match) => match[1]!).filter((value) => tokenPixels.has(value))
    expect(literals).toEqual([])
  })
})
