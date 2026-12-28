import { $, icon, logo } from './shared/ui.js'
import { theme, prepareImage } from './shared/images.js'
const guides = {
  ios: [
    'iOS & iPadOS',
    'Safari',
    [
      'Öffne diese Seite in Safari und tippe auf „Teilen“.',
      'Wähle „Zum Home-Bildschirm“. Scrolle bei Bedarf in der Liste nach unten.',
      'Aktiviere „Als Web-App öffnen“, falls angezeigt, und tippe auf „Hinzufügen“.',
    ],
    'https://support.apple.com/de-de/guide/iphone/iph42ab2f3a7/ios',
  ],
  android: [
    'Android',
    'Chrome',
    [
      'Öffne diese Seite in Chrome und tippe oben rechts auf ⋮.',
      'Wähle „Installieren und Verknüpfung erstellen“ oder „Zum Startbildschirm hinzufügen“.',
      'Tippe auf „Installieren“ und öffne Dentara über das App-Symbol.',
    ],
    'https://support.google.com/chrome/answer/9658361?hl=de&co=GENIE.Platform%3DAndroid',
  ],
  mac: [
    'macOS',
    'Safari',
    [
      'Öffne Dentara in Safari.',
      'Wähle oben in der Menüleiste „Ablage“ und dann „Zum Dock hinzufügen“.',
      'Bestätige mit „Hinzufügen“. Starte Dentara aus dem Dock.',
    ],
    'https://support.apple.com/de-de/104996',
  ],
  windows: [
    'Windows',
    'Edge',
    [
      'Öffne diese Seite in Microsoft Edge und klicke oben rechts auf …',
      'Wähle „Weitere Tools“, dann „Apps“ und „Diese Website als App installieren“.',
      'Bestätige die Installation und öffne Dentara über das Startmenü.',
    ],
    'https://support.microsoft.com/de-de/edge/install-manage-or-uninstall-apps-in-microsoft-edge',
  ],
  desktop: [
    'Chrome am PC',
    'Chrome',
    [
      'Öffne diese Seite auf deinem Computer in Chrome.',
      'Klicke in der Adressleiste auf das Installationssymbol. Alternativ findest du „Seite als App installieren“ im Menü unter „Streamen, speichern und teilen“.',
      'Bestätige die Installation. Öffne Dentara künftig über das App-Symbol.',
    ],
    'https://support.google.com/chrome/answer/9658361?hl=de&co=GENIE.Platform%3DDesktop',
  ],
}
function platform() {
  const ua = navigator.userAgent
  if (
    /iPhone|iPad|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
    return 'ios'
  if (/Android/.test(ua)) return 'android'
  if (/Macintosh/.test(ua)) return 'mac'
  if (/Windows/.test(ua) && (/Edg\//.test(ua) || !/Chrome\//.test(ua))) return 'windows'
  return 'desktop'
}

export async function guide() {
  if (
    navigator.standalone ||
    matchMedia(
      '(display-mode: standalone), (display-mode: minimal-ui), (display-mode: window-controls-overlay)',
    ).matches
  )
    return
  let prompt
  const root = $('#app')
  root.innerHTML = `<main id="content" class="install"><section>
    <div class="installBrand">${logo} Dentara</div>
    <h1>Dentara installieren</h1>
    <p>Starte dein Sammelalbum direkt über das App-Symbol.</p>
    <button class="primary" id="installNow" hidden>${icon('Download')} App installieren</button>
    <div class="platforms" role="group" aria-label="Gerät und Browser">${Object.entries(guides)
      .map(([id, [label]]) => '<button data-platform="' + id + '">' + label + '</button>')
      .join('')}</div>
    <div class="steps" aria-live="polite"></div>
    <footer><small>Spielstände sind lokal gespeichert. Browser und App können getrennte Sammlungen haben.</small>
      <button id="continueGame" class="link">Im Browser weiterspielen ${icon('ArrowRight', 17)}</button></footer>
    </section></main>`
  const native = $('#installNow')
  function select(key) {
    for (const button of root.querySelectorAll('[data-platform]'))
      button.setAttribute('aria-pressed', String(button.dataset.platform === key))
    const [label, browser, steps, url] = guides[key]
    $('.steps').innerHTML =
      `<div class="spread"><b>${label} · ${browser}</b><a href="${url}" rel="noopener noreferrer" target="_blank">Hilfe ↗</a></div><ol>${steps.map((step) => '<li>' + step + '</li>').join('')}</ol>`
  }
  select(platform())
  for (const button of root.querySelectorAll('[data-platform]'))
    button.onclick = () => select(button.dataset.platform)
  const offer = (e) => {
    e.preventDefault()
    prompt = e
    native.hidden = false
  }
  const installed = () => {
    native.hidden = false
    native.disabled = true
    native.textContent = 'Installiert · Über das App-Symbol starten'
  }
  addEventListener('beforeinstallprompt', offer)
  addEventListener('appinstalled', installed)
  navigator.serviceWorker?.register('./sw.js').catch(() => {})
  fetch(theme[0])
    .then((r) => prepareImage(theme[0], r))
    .catch(() => {})
  native.onclick = async () => {
    native.hidden = true
    try {
      await prompt.prompt()
    } catch {
      select(platform())
    }
  }
  await new Promise((resolve) => {
    $('#continueGame').onclick = resolve
  })
  removeEventListener('beforeinstallprompt', offer)
  removeEventListener('appinstalled', installed)
  root.innerHTML = '<div class="loading">Dentara</div>'
}
