import { bannerActive, bannerHTML, illustration, destination, actionNames } from './shared/banners.js'
import { btn as B, esc as h, icon, options, field, show, $ } from './shared/ui.js'
import { uid, check, item } from './shared/rules.js'
import { imageURL } from './shared/images.js'

const settings = (d) => d.config.home || { seconds: 8, banners: [] }
const times = [0, 4, 6, 8, 10, 15, 30, 60]
let selected = ''
function status(d, b) {
  if (!b.enabled) return 'Pausiert'
  if (b.end && Date.parse(b.end) <= Date.now()) return 'Beendet'
  if (b.start && Date.parse(b.start) > Date.now()) return 'Geplant'
  return bannerActive(d, b) ? 'Aktiv' : 'Ziel inaktiv'
}
function local(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
const stamp = (iso) => new Date(iso).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })
function schedule(b) {
  return (
    [b.start && 'Ab ' + stamp(b.start), b.end && 'bis ' + stamp(b.end)].filter(Boolean).join(' · ') ||
    'Ohne Zeitlimit'
  )
}
export function homeStudio(d, src) {
  const { seconds, banners } = settings(d)
  const b =
    banners.find((x) => x.id === selected) || banners.find((x) => bannerActive(d, x)) || banners[0]
  if (!b)
    return `<div class="stack welcome panel"><h2>Dein erster Banner</h2>
  <p>Aktuell zeigt die App automatisch einen Booster oder das Sammelalbum. Gestalte hier die Startseite für alle Spieler.</p>
  <div class="row">${B('spot:new', 'Banner erstellen', 'Plus', 'primary')}</div></div>`
  return `<div class="stack">
    <div class="spread"><b>Vorschau · ${status(d, b)}</b>${B('spot:edit:' + b.id, 'Banner bearbeiten', 'Pencil')}</div>
    <div inert>${bannerHTML(d, b, { src, preview: true })}</div>
    <div class="spread"><h2>Reihenfolge</h2>${field(
      'Automatischer Wechsel',
      '<select id="interval">' +
        [...new Set([...times, seconds])]
          .sort((a, b) => a - b)
          .map(
            (n) =>
              '<option value="' +
              n +
              '" ' +
              (n === seconds ? 'selected' : '') +
              '>' +
              (n ? 'Alle ' + n + ' Sekunden' : 'Nur manuell') +
              '</option>',
          )
          .join('') +
        '</select>',
    )}</div>
    <small>Aktive Banner erscheinen in dieser Reihenfolge. Ohne aktiven Banner wählt die App wieder automatisch ein Motiv.</small>
    <div class="bannerList">${banners
      .map((x, i) => {
        const thumb = src(x.background) || illustration(d, x, src) || imageURL('shared/sky.dta')
        return `<div class="bannerLine ${x === b ? 'selected' : ''}">
      ${B('spot:preview:' + x.id, '<img alt="" src="' + h(thumb) + '"><span><strong>' + h(x.name) + '</strong><small>' + status(d, x) + ' · ' + schedule(x) + '</small></span>', '', 'plain bannerLabel', 'aria-pressed="' + (x === b) + '"')}
      <div class="row">
      ${B('spot:up:' + x.id, '', 'ArrowDown', 'plain up', 'aria-label="Nach oben" ' + (!i ? 'disabled' : ''))}
      ${B('spot:down:' + x.id, '', 'ArrowDown', 'plain', 'aria-label="Nach unten" ' + (i === banners.length - 1 ? 'disabled' : ''))}
      ${B('spot:edit:' + x.id, 'Bearbeiten', 'Pencil')}
      ${B('spot:toggle:' + x.id, x.enabled ? 'Pausieren' : 'Aktivieren', '', 'link')}
      ${B('spot:delete:' + x.id, 'Löschen', '', 'link danger')}
      </div></div>`
      })
      .join('')}</div>
  </div>`
}
function fresh(d) {
  const b =
    d.boosters.find((x) => bannerActive(d, { link: 'boosters', targetId: x.id })) || d.boosters[0]
  return {
    id: uid(),
    name: b?.name || d.config.title,
    subtitle: '',
    description: b?.description || '',
    visual: b ? 'booster' : 'none',
    boosterId: b?.id,
    link: b ? 'boosters' : 'none',
    targetId: b?.id,
    enabled: true,
  }
}
function choices(key, value, rows) {
  return (
    '<div class="picker">' +
    rows
      .map(
        ([id, text, symbol, url]) =>
          `<label class="choice"><input type="radio" name="${key}" value="${h(id)}" ${id === value ? 'checked' : ''}>${url ? '<img alt="" src="' + h(url) + '">' : icon(symbol, 17)}${h(text)}</label>`,
      )
      .join('') +
    '</div>'
  )
}
function read(root) {
  const fields = new FormData(root)
  const value = (name) => String(fields.get(name) || '').trim()
  const b = {
    id: root.dataset.id,
    name: value('name'),
    subtitle: value('subtitle'),
    description: value('description'),
    visual: value('visual'),
    link: value('link'),
    background: value('background'),
    enabled: fields.has('enabled'),
  }
  if (b.visual === 'image') b.artwork = value('artwork')
  if (b.visual === 'booster') b.boosterId = value('boosterId')
  if (['boosters', 'events'].includes(b.link)) b.targetId = value(b.link)
  if (b.link !== 'none') b.button = value('button')
  for (const key of ['start', 'end']) if (value(key)) b[key] = new Date(value(key)).toISOString()
  return b
}
export function previewBanner(d, src) {
  const root = $('#homeForm')
  if (!root) return
  const b = read(root)
  for (const el of root.querySelectorAll('[data-visual]')) el.hidden = el.dataset.visual !== b.visual
  for (const el of root.querySelectorAll('[data-target]')) el.hidden = el.dataset.target !== b.link
  root.querySelector('[name=button]').closest('label').hidden = b.link === 'none'
  root.querySelector('[name=button]').placeholder = actionNames[b.link] || ''
  $('#spotPreview').innerHTML = bannerHTML(
    d,
    { ...b, name: b.name || 'Überschrift' },
    { src, preview: true },
  )
  const target = destination(d, b)
  $('#spotTiming').textContent =
    target && !bannerActive(d, { ...b, enabled: true, start: '', end: '' })
      ? 'Das Ziel ist derzeit inaktiv. Der Banner erscheint erst, wenn es verfügbar ist.'
      : status(d, b) + ' · ' + schedule(b)
}
function editBanner(d, b, src, media, galleries) {
  const text = (key, title, max) =>
    field(title, '<input name="' + key + '" maxlength="' + max + '" value="' + h(b[key]) + '">')
  const gallery = (
    key,
    title,
    tip,
  ) => `<div class="imagefield stack"><b>${title}</b><small>${tip}</small>
    <select name="${key}" aria-label="${title}">${options(media(), b[key], 'Kein Bild')}</select>
    ${field('Bild importieren', '<input data-upload="' + key + '" type="file" accept="image/png,image/jpeg,image/webp">')}</div>`
  const rows = (key) =>
    d[key].map((x) => [x.id, x.name, key === 'boosters' ? 'Package' : 'CalendarDays', src(x.artwork)])
  const select = (key, kind, id) =>
    d[kind].length
      ? choices(key, id || d[kind][0].id, rows(kind))
      : '<small>Noch keine Einträge. Lege zuerst ein passendes Ziel im Studio an.</small>'
  const times = ['start', 'end']
    .map((k, i) =>
      field(
        i ? 'Ende' : 'Beginn',
        '<input type="datetime-local" name="' + k + '" value="' + local(b[k]) + '">',
      ),
    )
    .join('')
  show(
    `<div class="stack"><h2>Startseitenbanner</h2>
    <div class="bannerLayout">
    <form class="stack" id="homeForm" data-id="${h(b.id)}">
    ${text('subtitle', 'Untertitel über der Überschrift', 80)}
    ${text('name', 'Überschrift', 120)}
    ${field('Beschreibung', '<textarea name="description" maxlength="400">' + h(b.description) + '</textarea>')}
    <hr>
    ${gallery('background', 'Hintergrund', 'Querformat 3:1. Auf dem Handy bleibt die Mitte sichtbar. Ohne Bild erscheint der Dentara-Himmel.')}
    <div><b>Vordergrund</b>
    ${choices('visual', b.visual, [
      ['booster', 'Booster', 'Package'],
      ['image', 'Eigenes Bild', 'Images'],
      ['none', 'Ohne Motiv', 'X'],
    ])}
    <div data-visual="booster">${select('boosterId', 'boosters', b.boosterId)}</div>
    <div data-visual="image">${gallery('artwork', 'Werbebild', 'Das Motiv bleibt vollständig sichtbar. Ein freigestelltes PNG eignet sich besonders gut.')}</div></div>
    <hr><div><b>Wohin führt die Schaltfläche?</b>
    ${choices('link', b.link, [
      ['boosters', 'Booster', 'Package'],
      ['events', 'Event', 'CalendarDays'],
      ['album', 'Album', 'BookOpen'],
      ['none', 'Kein Link', 'X'],
    ])}
    ${['boosters', 'events'].map((key) => '<div data-target="' + key + '">' + select(key, key, b.link === key ? b.targetId : null) + '<small>Der Banner erscheint nur, solange das Ziel verfügbar ist.</small></div>').join('')}</div>
    ${text('button', 'Schaltflächentext', 44)}
    <hr><b>Anzeigezeitraum</b><div class="grid">${times}</div>
    <small>Lokale Uhrzeit. Leere Felder lassen Beginn oder Ende offen.</small>
    <label><input type="checkbox" name="enabled" ${b.enabled ? 'checked' : ''}>Banner aktivieren</label>
    </form>
    <div class="bannerPreview stack"><div class="spread"><b>Live-Vorschau</b>${B('spot:mobile', 'Handy', 'Eye', '', 'aria-pressed="false"')}</div>
    <div id="spotPreview" inert></div><small id="spotTiming"></small></div></div>
    <div class="footer row">${B('spot:save', 'Lokal speichern', 'Save', 'primary')}${B('close', 'Abbrechen')}</div></div>`,
    'wide bannerDialog',
  )
  const form = $('#homeForm')
  form.onsubmit = (e) => e.preventDefault()
  form.oninput = () => previewBanner(d, src)
  galleries()
  previewBanner(d, src)
}
export async function bannerAction(action, id, { d, src, media, galleries, render, store }, el) {
  const home = structuredClone(settings(d)),
    list = home.banners
  if (action === 'new') return editBanner(d, fresh(d), src, media, galleries)
  if (action === 'mobile') {
    const mobile = $('#spotPreview').classList.toggle('phoneSize')
    el.setAttribute('aria-pressed', String(mobile))
    el.lastChild.textContent = mobile ? 'Volle Breite' : 'Handy'
    return
  }
  if (action === 'save') {
    const x = read($('#homeForm'))
    check(
      !x.start || !x.end || Date.parse(x.start) < Date.parse(x.end),
      'Das Ende muss nach dem Beginn liegen.',
    )
    check(x.name, 'Bitte eine Überschrift eingeben.')
    const index = list.findIndex((row) => row.id === x.id)
    if (index === -1) list.push(x)
    else list[index] = x
    selected = x.id
  } else if (action === 'interval') home.seconds = Number(id)
  else {
    const b = item(list, id),
      index = list.indexOf(b)
    if (action === 'edit') return editBanner(d, b, src, media, galleries)
    if (action === 'preview') {
      selected = id
      render()
      $('#content .spot')?.scrollIntoView({ block: 'center' })
      return
    }
    if (action === 'delete') {
      if (!confirm('Banner „' + b.name + '“ löschen? Die Bilder bleiben in der Galerie.')) return
      list.splice(index, 1)
    } else if (action === 'toggle') b.enabled = !b.enabled
    else if (action === 'up' || action === 'down') {
      const to = index + (action === 'up' ? -1 : 1)
      if (!list[to]) return
      ;[list[index], list[to]] = [list[to], list[index]]
    } else return
  }
  await store(home)
}
