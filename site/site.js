// Showcase page: Malagasy first with a French switch, and a Download button fed by the latest release.
// Plain browser JavaScript, no build step. The tests in test/ are not part of the published site.

const LANGUAGES = ['mg', 'fr']
const DEFAULT_LANGUAGE = 'mg'
const STORAGE_KEY = 'fandaharana-lang'
const RELEASES_PAGE = 'https://github.com/ckandrinirina/fandaharana/releases/latest'
const LATEST_RELEASE_API = 'https://api.github.com/repos/ckandrinirina/fandaharana/releases/latest'

const storedLanguage = (storage) => {
  try {
    const value = storage.getItem(STORAGE_KEY)
    return LANGUAGES.includes(value) ? value : DEFAULT_LANGUAGE
  } catch {
    return DEFAULT_LANGUAGE
  }
}

const rememberLanguage = (storage, language) => {
  try {
    storage.setItem(STORAGE_KEY, language)
  } catch {
    // Private mode or blocked storage: the choice only lasts for this visit.
  }
}

/** The download URL of the first .exe asset of a release, whatever its name. */
export function installerUrl(release) {
  const asset = release?.assets?.find((candidate) => /\.exe$/i.test(candidate.name))
  return asset?.browser_download_url
}

function applyLanguage(doc, strings, language) {
  const table = strings[language]
  doc.documentElement.lang = language
  for (const element of doc.querySelectorAll('[data-i18n]')) element.textContent = table[element.dataset.i18n]
  for (const element of doc.querySelectorAll('[data-i18n-alt]')) element.setAttribute('alt', table[element.dataset.i18nAlt])
  for (const element of doc.querySelectorAll('[data-i18n-label]')) element.setAttribute('aria-label', table[element.dataset.i18nLabel])
  for (const element of doc.querySelectorAll('[data-i18n-content]')) element.setAttribute('content', table[element.dataset.i18nContent])
  for (const input of doc.querySelectorAll('input[name="language"]')) input.checked = input.value === language
}

async function showLatestInstaller(doc, fetchRelease) {
  let release
  try {
    const response = await fetchRelease(LATEST_RELEASE_API, { headers: { Accept: 'application/vnd.github+json' } })
    release = response.ok ? await response.json() : undefined
  } catch {
    release = undefined
  }
  const url = installerUrl(release)
  for (const link of doc.querySelectorAll('a[data-download]')) {
    link.href = url ?? RELEASES_PAGE
    link.dataset.state = url ? 'installer' : 'fallback'
  }
  for (const note of doc.querySelectorAll('[data-download-note]')) note.hidden = Boolean(url)
  const version = url ? release.tag_name : undefined
  for (const element of doc.querySelectorAll('[data-download-version]')) element.textContent = version ?? ''
  for (const line of doc.querySelectorAll('[data-download-version-line]')) line.hidden = !version
}

/** Wires the page: strings in the remembered language, the switch, then the download link. */
export async function init({ document: doc = document, storage = window.localStorage, fetch: fetchRelease = fetch, strings } = {}) {
  const table = strings ?? (await (await fetchRelease('i18n.json')).json())
  applyLanguage(doc, table, storedLanguage(storage))
  for (const input of doc.querySelectorAll('input[name="language"]')) {
    input.addEventListener('change', () => {
      if (!input.checked) return
      applyLanguage(doc, table, input.value)
      rememberLanguage(storage, input.value)
    })
  }
  await showLatestInstaller(doc, fetchRelease)
}

if (typeof document !== 'undefined' && document.querySelector('[data-i18n="hero.title"]')) {
  void init()
}
