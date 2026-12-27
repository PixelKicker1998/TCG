import { opening } from './shared/opening.js'
import { installSfx, sound } from './shared/sound.js'
import { decodeImage, encodeImage } from './shared/images.js'
import { remember, unlock, forget } from './vault.js'
import { imageURL } from './shared/images.js'
export function download(name, data, type = 'application/json') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([typeof data === 'string' ? data : JSON.stringify(data, null, 2)], { type }),
  )
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}

import {
  check,
  uid,
  validate,
  published,
  assets,
  item,
  coupon,
  random,
  validPath,
  pool,
  ordered,
} from './shared/rules.js'
import { openDB, load, update, commit } from './shared/store.js'
import {
  $,
  esc as h,
  icon as I,
  logo,
  btn as B,
  options,
  field,
  num,
  date,
  modal,
  show,
  toast,
  hook,
  face,
  fail,
} from './shared/ui.js'
import { sections, form, read, line, lineVisibility, blank } from './forms.js'
import { upload, crop, dataUrl } from './media.js'
import { trees } from './shared/tree.js'
import { github } from './github.js'

let tokenSaved = false,
  db,
  state,
  d,
  section = 'dashboard',
  edit,
  starter,
  token = '',
  remote,
  base,
  remoteVersion,
  busy = false,
  worker
const selected = new Set()
const src = (p) => (validPath(p) ? state.media[p] || imageURL(p) : '')
const media = () => [...new Set([...Object.keys(state.media), ...starter])]
function galleries() {
  for (const select of document.querySelectorAll('.imagefield select')) {
    const box = document.createElement('details')
    box.innerHTML =
      '<summary>Bild auswählen</summary><div class="gallery">' +
      media()
        .map((p) =>
          B(
            'useImage:' + p,
            '<img alt="' + h(p.slice(7)) + '" loading="lazy" src="' + src(p) + '">',
            '',
            'bare',
          ),
        )
        .join('') +
      '</div>'
    select.closest('.imagefield').append(box)
  }
}
const control = (key) =>
  B('nav:' + key, sections[key][0], sections[key][1], 'plain ' + (key === section ? 'active' : ''))

const label = (k, x) =>
  k === 'evolutions'
    ? item(d.cards, x.resultCardId).name
    : k === 'codes'
      ? state.plain[x.id] || x.id
      : x.name
const enabled = (x) =>
  x.archived || x.status === 'archived'
    ? 'Archiviert'
    : x.status === 'draft'
      ? 'Entwurf'
      : x.enabled === false
        ? 'Pausiert'
        : 'Aktiv'
async function save(message = 'Lokal gespeichert') {
  check(!busy, 'Speichervorgang läuft.')
  busy = true
  try {
    state = await commit(db, state.revision, () => state)
    d = state.data
    modal.close()
    render()
    toast(message)
  } catch (e) {
    state = await update(db, 'state')
    d = state.data
    throw e
  } finally {
    busy = false
  }
}
function render() {
  const [title] = sections[section],
    list = Array.isArray(d[section])
  $('#app').innerHTML =
    '<aside><div class="brand">' +
    logo +
    ' Dentara <small>Studio</small>' +
    B('menu', 'Menü', 'Menu', 'plain', 'aria-expanded="false"') +
    '</div><nav>' +
    Object.keys(sections).map(control).join('') +
    '</nav></aside><main id="content" class="stack"><div class="spread"><h1>' +
    title +
    '</h1><div class="row">' +
    (list
      ? B('new', 'Neu anlegen', 'Plus', 'primary')
      : B('validate', 'Katalog prüfen', 'ShieldCheck')) +
    '</div></div>' +
    (list
      ? catalogList()
      : { dashboard, media: library, github: publishing, backup, config: settings, economy: settings }[
          section
        ]()) +
    '</main>'
  if (list)
    $('#search').oninput = (e) => {
      const query = e.target.value.toLowerCase()
      document
        .querySelectorAll('[data-search]')
        .forEach((x) => (x.hidden = !x.dataset.search.toLowerCase().includes(query)))
    }
  if (section === 'media') {
    const box = $('#drop')
    box.ondragover = (e) => e.preventDefault()
    box.ondrop = (e) => {
      e.preventDefault()
      addFiles(e.dataTransfer.files)
    }
    $('#files').onchange = (e) => addFiles(e.target.files)
  }
  if (section === 'backup') $('#import').onchange = restore
  if (section === 'github')
    $('#token').oninput = (e) => {
      token = e.target.value.trim()
      $('#tokenInfo').textContent = tokenSaved
        ? 'Neuen Token speichern, um den bisherigen zu ersetzen.'
        : 'Nur für diese Sitzung.'
      $('[data-act=forgetToken]').disabled = !token && !tokenSaved
      base = null
      client = null
    }
  if (list)
    document.querySelectorAll('[data-select]').forEach(
      (input) =>
        (input.onchange = () => {
          if (input.checked) selected.add(input.dataset.select)
          else selected.delete(input.dataset.select)
          $('#amount').textContent = selected.size
        }),
    )
  if (section === 'config' || section === 'economy') {
    lineVisibility($('#form'))
    galleries()
    $('#form').oninput = () => lineVisibility($('#form'))
  }
}
const milestones = [
  ['editions', 'Edition', 'Lege die erste Sammlung an.'],
  ['rarities', 'Seltenheit', 'Bestimme Farbe und Ziehgewicht.'],
  ['variants', 'Variante', 'Lege eine ziehbare Grundvariante an.'],
  ['cards', 'Karte', 'Lade ein Motiv hoch und wähle den Status „Veröffentlicht“.'],
  ['boosters', 'Booster', 'Wähle die Karten für dein erstes Pack.'],
]
function nextStep() {
  return milestones.find(([k]) =>
    k === 'cards' ? !d.cards.some((c) => c.status === 'published' && c.obtainable) : !d[k].length,
  )
}
function onboarding() {
  let current = nextStep()
  return (
    '<div class="panel welcome stack"><h2>Dein Kartenstudio</h2><p>Erstelle deine erste Edition und fülle sie mit eigenen Karten.</p><div class="row">' +
    B('setup:' + current[0], current[1] + ' anlegen', 'Plus', 'primary') +
    B('watch', 'Öffnung ansehen', 'Sparkles') +
    '</div></div><div class="spread"><h2>Erste Schritte</h2><small>' +
    milestones.filter(([k]) => d[k].length).length +
    ' / 5</small></div><div class="stack setup">' +
    milestones
      .map(([k, label, helper], i) =>
        B(
          'setup:' + k,
          '<span class="stepNumber">' +
            (d[k].length ? I('Check') : i + 1) +
            '</span><span><b>' +
            label +
            '</b><small>' +
            helper +
            '</small></span>' +
            I('ChevronRight'),
          '',
          current[0] === k ? 'focusStep' : '',
        ),
      )
      .join('') +
    '</div>'
  )
}
function dashboard() {
  if (nextStep()) return onboarding()
  return (
    '<div class="panel welcome stack"><h2>Dein Kartenstudio</h2><p>Lokaler Entwurf · Stand ' +
    state.revision +
    '</p><div class="row">' +
    B('newCard', 'Karte erstellen', 'Plus', 'primary') +
    B('watch', 'Öffnung ansehen', 'Sparkles') +
    B('nav:github', 'Veröffentlichung vorbereiten', 'Upload') +
    '</div></div><div class="grid">' +
    ['cards', 'boosters', 'editions', 'events', 'evolutions', 'codes']
      .map((k) =>
        B(
          'nav:' + k,
          '<span>' + sections[k][0] + '</span><strong>' + d[k].length + '</strong>',
          sections[k][1],
          'panel metric',
        ),
      )
      .join('') +
    '</div><div class="spread"><h2>Kartenauswahl</h2>' +
    B('nav:cards', 'Alle Karten', 'ArrowRight', 'link') +
    '</div><div class="cards">' +
    d.cards
      .slice(0, 6)
      .map((c) => B('edit:cards:' + c.id, face(d, c, null, true, src), '', 'tile'))
      .join('') +
    '</div>'
  )
}
function catalogList() {
  const k = section
  return (
    '<div class="row toolbar"><input type="search" id="search" placeholder="Name oder ID suchen" aria-label="Suche">' +
    (k === 'cards'
      ? B('bulk', 'Auswahl bearbeiten (<span id="amount">' + selected.size + '</span>)', 'Pencil')
      : '') +
    (k === 'codes' ? B('csv', 'CSV exportieren', 'Download') : '') +
    '</div>' +
    (k === 'evolutions' ? graph() : '') +
    '<div class="catalog">' +
    d[k]
      .map((x) => {
        const title = label(k, x)
        return (
          '<article data-search="' +
          h(title + ' ' + x.id) +
          '"><div class="group">' +
          (k === 'cards'
            ? '<input type="checkbox" aria-label="' +
              h(title) +
              ' wählen" data-select="' +
              x.id +
              '" ' +
              (selected.has(x.id) ? 'checked' : '') +
              '>'
            : '') +
          (x.artwork ? '<img src="' + src(x.artwork) + '" alt="">' : '') +
          '<div class="stack">' +
          B('edit:' + k + ':' + x.id, h(title), '', 'plain') +
          '<small>' +
          h(x.id) +
          ' · ' +
          enabled(x) +
          '</small></div></div><div class="row">' +
          (k === 'boosters'
            ? B('watch:' + x.id, 'Vorschau', 'Eye') +
              B('simulate:' + x.id, 'Simulieren', 'FlaskConical')
            : '') +
          (k === 'cards' ? B('duplicate:' + x.id, '', 'Copy', '', 'aria-label="Duplizieren"') : '') +
          (k === 'codes' && state.plain[x.id]
            ? B('copy:' + x.id, '', 'Copy', '', 'aria-label="Code kopieren"')
            : '') +
          B('edit:' + k + ':' + x.id, 'Bearbeiten', 'Pencil') +
          '</div></article>'
        )
      })
      .join('') +
    '</div>'
  )
}
function graph() {
  return (
    trees(d, { src, link: (c) => 'edit:cards:' + c.id }) +
    '<details open><summary>Evolutionswege</summary><div class="stack graph">' +
    ordered(d)
      .filter((c) => d.evolutions.some((x) => x.resultCardId === c.id))
      .map((c) =>
        d.evolutions
          .filter((r) => r.resultCardId === c.id)
          .map(
            (r) =>
              '<div class="row"><small>' +
              h(c.family) +
              '</small>' +
              r.ingredients
                .map((i) =>
                  B('edit:cards:' + i.cardId, i.quantity + ' × ' + h(item(d.cards, i.cardId).name)),
                )
                .join(' + ') +
              I('ArrowRight') +
              B('edit:evolutions:' + r.id, h(c.name), '', 'primary') +
              '</div>',
          )
          .join(''),
      )
      .join('') +
    '</div></details>'
  )
}
function settings() {
  return (
    '<div class="panel stack" id="form">' +
    form(section, d[section], d, media()) +
    B('saveSettings', 'Speichern', 'Save', 'primary') +
    '</div>'
  )
}
function editor(k, id, duplicate = false, seed = {}) {
  if (k === 'cards') {
    const missing = milestones.slice(0, 3).filter(([key]) => !d[key].length)
    if (missing.length)
      return show(
        '<div class="stack"><h2>Vor der ersten Karte</h2><p>Diese Grundlagen fehlen noch.</p>' +
          missing.map(([key, label]) => B('setup:' + key, label + ' anlegen', 'Plus')).join('') +
          '</div>',
      )
  }
  if (
    ['evolutions', 'boosters'].includes(k) &&
    !d.cards.some((c) => c.status === 'published' && c.obtainable)
  )
    return show(
      '<div class="stack"><h2>Karten fehlen</h2><p>Lege zuerst eine veröffentlichte, ziehbare Karte an.</p>' +
        B('nav:cards', 'Karten verwalten', 'Layers') +
        '</div>',
    )
  const fresh = !id || duplicate,
    many = k === 'bulk'
  const x = id ? structuredClone(item(d[k], id)) : many ? {} : { ...blank(k, d), ...seed }
  if (k === 'cards') {
    x.packs = d.boosters.filter((b) => b.include.includes(x.id)).map((b) => b.id)
    if (duplicate) {
      x.id = 'cards-' + uid().slice(0, 10)
      x.name += ' · Kopie'
      x.collectionOrder = d.cards.length + 1
      x.status = 'draft'
    }
  }
  edit = { k, x, fresh }
  const generating = k === 'codes' && fresh
  const html =
    '<div class="stack" id="form">' +
    (generating
      ? field(
          'Manueller Code · leer für Zufall',
          '<input id="manual" maxlength="6" placeholder="ABCDEF">',
        ) +
        field(
          'Anzahl zufälliger Codes',
          '<input type="number" id="amountCodes" min="1" max="1000" value="1">',
        )
      : '') +
    form(k, x, d, media(), fresh) +
    '</div>'
  show(
    '<div class="stack"><h2>' +
      (many ? 'Auswahl bearbeiten' : sections[k][0] + (fresh ? ' · Neu' : ' · Bearbeiten')) +
      '</h2>' +
      (k === 'cards'
        ? '<div class="split">' +
          html +
          '<div class="stack preview"><div id="preview"></div>' +
          field('Variantenansicht', '<select id="variant">' + options(d.variants) + '</select>') +
          '<div id="auto"></div>' +
          (fresh
            ? ''
            : B('toRecipe:' + id, 'Rezept anlegen', 'GitBranch') +
              d.evolutions
                .filter((r) => r.resultCardId === id)
                .map((r) => B('edit:evolutions:' + r.id, 'Rezept ' + h(r.id), 'Pencil'))
                .join('')) +
          '</div></div>'
        : html) +
      '<div class="row footer">' +
      B('save', generating ? 'Codes erzeugen' : 'Lokal speichern', 'Save', 'primary') +
      B('close', 'Abbrechen') +
      '</div></div>',
    k === 'cards' ? 'wide' : '',
  )
  const root = $('#form')
  root.oninput = () => {
    lineVisibility(root)
    preview()
  }
  lineVisibility(root)
  preview()
  galleries()
}
function preview() {
  if (!$('#preview')) return
  const x = read('cards', edit.x, $('#form'))
  $('#preview').innerHTML = x.artwork
    ? face(d, x, $('#variant').value, true, src)
    : '<div class="card hiddenCard">' + logo + '</div>'
  $('#variant').onchange = preview
  $('#auto').innerHTML =
    '<small>Im Ziehpool von ' +
    (d.boosters
      .filter((b) => pool({ ...d, cards: [x] }, b).length)
      .map((b) => h(b.name))
      .join(', ') || 'keinem Booster') +
    '</small>'
}
function assign(data, c, packs, append) {
  for (const b of data.boosters) {
    if (packs.includes(b.id) && !b.include.includes(c.id)) b.include.push(c.id)
    if (!append && !packs.includes(b.id)) b.include = b.include.filter((id) => id !== c.id)
  }
  delete c.packs
}
async function submit() {
  const { k, x, fresh } = edit,
    obj = read(k, x, $('#form')),
    next = structuredClone(d),
    plain = { ...state.plain }
  if (k === 'bulk') {
    for (const id of selected) {
      let c = item(next.cards, id)
      for (const key of ['editionId', 'rarityId', 'status']) if (obj[key]) c[key] = obj[key]
      for (const key of ['categoryIds', 'availableVariants'])
        c[key] = [...new Set([...c[key], ...obj[key]])]
      assign(next, c, obj.packs, true)
    }
  } else if (k === 'codes' && fresh) {
    const manual = $('#manual').value.trim().toUpperCase(),
      n = manual ? 1 : Number($('#amountCodes').value)
    check(Number.isInteger(n) && n >= 1 && n <= 1000, '1 bis 1.000 Codes auswählen.')
    check(obj.rewards.length, 'Mindestens eine Belohnung auswählen.')
    const used = new Set([
      ...d.codes.map((c) => c.codeHash),
      ...(await Promise.all(Object.values(plain).map(coupon))),
    ])
    for (let i = 0; i < n; i++) {
      let text, codeHash
      do {
        text =
          manual ||
          Array.from({ length: 6 }, () => String.fromCharCode(65 + Math.floor(random() * 26))).join('')
        codeHash = await coupon(text)
        check(!manual || !used.has(codeHash), 'Code bereits vorhanden.')
      } while (used.has(codeHash))
      used.add(codeHash)
      let id = i ? obj.id + '-' + i : obj.id
      next.codes.push({ ...obj, id, codeHash })
      plain[id] = text
    }
  } else {
    if (k === 'cards') assign(next, obj, obj.packs, false)
    if (fresh) next[k].push(obj)
    else next[k][next[k].findIndex((y) => y.id === obj.id)] = obj
  }
  validate(next)
  state.data = next
  state.plain = plain
  selected.clear()
  await save()
}
function library() {
  return (
    '<div class="stack panel" id="drop"><h2>Bilder hier ablegen</h2>' +
    field(
      'Maximale Kantenlänge in Pixeln',
      '<input type="number" min="128" max="4096" id="max" value="1600">',
    ) +
    field(
      'PNG, JPEG oder WebP',
      '<input type="file" id="files" multiple accept="image/png,image/jpeg,image/webp">',
    ) +
    '</div><div class="cards media">' +
    media()
      .map(
        (p) =>
          '<div class="stack"><img alt="" src="' +
          src(p) +
          '"><small>' +
          h(p.slice(7)) +
          ' ' +
          (state.media[p] ? Math.round((state.media[p].length * 0.75) / 1024) + ' KB' : '') +
          '</small>' +
          B('crop:' + p, 'Zuschneiden', 'Pencil') +
          '</div>',
      )
      .join('') +
    '</div>'
  )
}
async function addFiles(files) {
  try {
    let rows = await upload(files, Number($('#max').value), state.media)
    await save(rows.length + ' Bilder hinzugefügt')
  } catch (e) {
    toast(e.message)
  }
}
document.addEventListener('change', async (e) => {
  const key = e.target.dataset.upload
  if (!key) return
  try {
    const [row] = await upload(e.target.files, 1600, state.media)
    const select = $('[name="' + key + '"]')
    select.innerHTML = options(media(), row.path, 'Kein Bild')
    preview()
  } catch (e) {
    alert(e.message)
  }
})
function simulation(id) {
  show(
    '<div class="stack"><h2>Booster simulieren</h2>' +
      field('Anzahl', '<select id="n">' + options(['1000', '10000', '100000']) + '</select>') +
      B('run:' + id, 'Simulation starten', 'FlaskConical', 'primary') +
      '<div class="stack" id="result"></div></div>',
  )
}
function simulate(id) {
  const b = item(d.boosters, id),
    n = Number($('#n').value)
  worker?.terminate()
  worker = new Worker('simulator.js', { type: 'module' })
  $('#result').textContent = 'Ziehungen laufen …'
  worker.onmessage = ({ data: r }) => {
    if (!$('#result')) return
    if (r.error) {
      $('#result').textContent = r.error
      return
    }
    const showStats = (k, title) =>
      '<h3>' +
      title +
      '</h3>' +
      Object.entries(r[k])
        .map(
          ([id, f]) =>
            '<div class="spread">' +
            h(item(d[k], id).name) +
            '<small>' +
            (k === 'rarities' ? 'Basis ' + ((r.expected[id] || 0) * 100).toFixed(2) + ' % · ' : '') +
            num(f) +
            ' × · ' +
            ((100 * f) / (n * b.size)).toFixed(2) +
            ' %</small></div>',
        )
        .join('')
    $('#result').innerHTML =
      '<b>' +
      num(n * b.size) +
      ' Karten · ' +
      r.repeats.toFixed(2) +
      ' Duplikate pro Pack</b><p>' +
      (b.minimum
        ? 'Mindestseltenheit erreicht · ' + num(r.met) + ' / ' + num(n)
        : 'Keine Mindestseltenheit') +
      '</p>' +
      showStats('rarities', 'Seltenheiten') +
      showStats('variants', 'Varianten') +
      showStats('cards', 'Karten')
  }
  worker.postMessage({ d, b, n })
}
function backup() {
  return (
    '<div class="panel stack"><p>Private Sicherung mit lokalen Klartextcodes und importierten Bildern. Bewahre sie außerhalb deines öffentlichen Repositorys auf.</p>' +
    B('export', 'Studio sichern', 'Download', 'primary') +
    field('Sicherung importieren', '<input type="file" id="import" accept=".json">') +
    '</div>'
  )
}
async function restore(e) {
  try {
    const x = JSON.parse(await e.target.files[0].text())
    check(
      x.schema === 1 && x.plain?.constructor === Object && x.media?.constructor === Object,
      'Ungültige Studio-Sicherung',
    )
    validate(x.data)
    for (const [id, c] of Object.entries(x.plain)) {
      check(/^[A-Za-z0-9_][A-Za-z0-9_-]*$/.test(id) && /^[A-Z]{6}$/.test(c))
      const row = x.data.codes.find((x) => x.id === id)
      if (row) check((await coupon(c)) === row.codeHash)
    }
    for (const [p, data] of Object.entries(x.media))
      check(validPath(p) && (await decodeImage(p, encodeImage(data))), 'Ungültiges Bild')
    for (const p of assets(x.data)) {
      check(starter.includes(p) || x.media[p], 'Bild fehlt: ' + p)
      const img = new Image()
      img.src = x.media[p] || imageURL(p)
      await img.decode()
    }
    if (confirm('Lokalen Entwurf, Medien und Codeliste ersetzen?')) {
      base = null
      state = { ...state, data: x.data, media: x.media, plain: x.plain }
      await save()
    }
  } catch (e) {
    toast(e.message)
  }
}
const cfgFields = {
  owner: 'Eigentümer',
  repo: 'Repository',
  branch: 'Branch',
  folder: 'Unterverzeichnis der Spieler-App',
  url: 'GitHub-Pages-URL',
}
function publishing() {
  const cfg = state.target
  return (
    '<div class="cols"><div class="panel stack">' +
    Object.entries(cfgFields)
      .map(([k, v]) => field(v, '<input id="' + k + '" value="' + h(cfg[k]) + '">'))
      .join('') +
    field(
      'Fine-grained GitHub-Token',
      '<input id="token" autocomplete="off" type="password" placeholder="' +
        (tokenSaved
          ? 'Gespeicherter Token aktiv'
          : token
            ? 'Token für Sitzung gesetzt'
            : 'Contents · Read and write') +
        '">',
    ) +
    '<small id="tokenInfo">' +
    (tokenSaved
      ? 'Token ist auf diesem Gerät gespeichert.'
      : 'Ohne Speichern gilt der Token nur für diese Sitzung.') +
    '</small><p>Nur auf einem privaten Gerät speichern. Wer dieses Browserprofil oder den Code der Studio-Seite kontrolliert, kann den Zugang nutzen.</p><div class="row">' +
    B('keepToken', 'Token lokal speichern', 'Save') +
    B('forgetToken', 'Token entfernen', 'Trash2', '', '' + (tokenSaved || token ? '' : 'disabled')) +
    '</div>' +
    B('sync', 'GitHub-Stand laden', 'RefreshCw') +
    '</div><div class="panel stack"><h2>Veröffentlichung</h2><p>Nur Spielinhalte. Die Spieler-App muss bereits auf dem Zielbranch eingerichtet sein. Zielkonflikte erfordern eine neue Synchronisation.</p>' +
    (base
      ? '<small>Stand ' +
        h(base.slice(0, 10)) +
        ' · Katalog v' +
        remoteVersion +
        '</small>' +
        field(
          'Commit-Nachricht',
          '<input id="message" value="Dentara · Katalog v' + (remoteVersion + 1) + '">',
        ) +
        B('review', 'Änderungen prüfen', 'ShieldCheck', 'primary') +
        B('history', 'Versionsverlauf', 'History') +
        (cfg.url ? B('pages', 'Spiel auf GitHub Pages öffnen', 'Eye') : '')
      : '<small>Noch nicht synchronisiert</small>') +
    '</div></div>'
  )
}
let client, plan
async function sync() {
  check(token, 'Token erforderlich.')
  const cfg = Object.fromEntries(Object.keys(cfgFields).map((k) => [k, $('#' + k).value.trim()]))
  if (cfg.url) check(/^https:\/\//.test(cfg.url), 'Pages-URL muss mit https:// beginnen.')
  const gh = github(cfg, token)
  const sha = await gh.head(),
    catalog = await gh.load(sha, media())
  const replace = confirm(
    'GitHub-Katalog v' +
      catalog.version +
      ' als Entwurf übernehmen? OK ersetzt die lokalen Katalogdaten. Abbrechen behält den lokalen Entwurf und merkt sich den GitHub-Stand zum Vergleich.',
  )
  base = sha
  client = gh
  remote = catalog.data
  remoteVersion = catalog.version
  if (replace) {
    state.data = structuredClone(remote)
    for (const [id, text] of Object.entries(state.plain)) {
      const row = remote.codes.find((x) => x.id === id)
      if (row && row.codeHash !== (await coupon(text))) delete state.plain[id]
    }
  }
  Object.assign(state.media, catalog.media)
  state.target = cfg
  await save('Synchronisiert')
}
async function review() {
  const cfg = Object.fromEntries(Object.keys(cfgFields).map((k) => [k, $('#' + k).value.trim()]))
  check(base && JSON.stringify(cfg) === JSON.stringify(state.target), 'Ziel erneut synchronisieren.')
  const warnings = validate(d),
    data = published(d),
    message = $('#message').value.trim()
  check(message, 'Commit-Nachricht fehlt.')
  for (const k of ['cards', 'boosters', 'variants'])
    for (const x of remote[k]) {
      let y = item(data[k], x.id)
      if (k === 'cards')
        for (const v of x.availableVariants)
          check(y.availableVariants.includes(v), 'Veröffentlichte Variante erhalten · ' + x.name)
    }
  const changed = Object.keys(data).filter((k) => JSON.stringify(data[k]) !== JSON.stringify(remote[k]))
  let summary = ''
  for (const k of changed) {
    const group = data[k]
    if (!Array.isArray(group)) continue
    const changes = group.filter(
      (row) => JSON.stringify(row) !== JSON.stringify(remote[k].find((r) => r.id === row.id)),
    )
    summary +=
      '<details><summary>' +
      sections[k][0] +
      ' · ' +
      changes.length +
      ' geändert oder neu</summary>' +
      changes.map((r) => h(r.name || r.id)).join('<br>') +
      '</details>'
  }
  const files = assets(data).filter((p) => !assets(remote).includes(p))
  for (const p of assets(data)) {
    const img = new Image()
    img.src = src(p)
    await img.decode()
  }
  plan = { base, data, message, version: remoteVersion + 1, media: { ...state.media } }
  for (const p of files)
    if (!plan.media[p]) plan.media[p] = await dataUrl(await (await fetch(imageURL(p))).blob())
  show(
    '<div class="stack"><h2>Freigabe prüfen</h2><b>' +
      h(cfg.owner + '/' + cfg.repo + ' · ' + cfg.branch + ' / ' + cfg.folder) +
      '</b><p>' +
      h(message) +
      '</p><p>' +
      h(changed.map((k) => sections[k][0]).join(', ') || 'Keine Katalogänderungen') +
      ' · ' +
      files.length +
      ' neue Medien</p>' +
      summary +
      warnings.map((w) => '<p class="gold">' + h(w) + '</p>').join('') +
      B(
        'publish',
        'Jetzt auf GitHub veröffentlichen',
        'Upload',
        'primary',
        changed.length ? '' : 'disabled',
      ) +
      '</div>',
  )
}
async function click(act, el) {
  const [a, k, id] = act.split(':')
  if (a === 'keepToken') {
    check(token, 'Bitte zuerst einen Token eingeben.')
    const cfg = Object.fromEntries(Object.keys(cfgFields).map((k) => [k, $('#' + k).value.trim()]))
    await remember(db, token)
    tokenSaved = true
    state.target = cfg
    base = null
    client = null
    await save('Token auf diesem Gerät gespeichert.')
    return
  }
  if (a === 'forgetToken') {
    await forget(db)
    token = ''
    tokenSaved = false
    base = client = plan = null
    $('#token').value = ''
    $('#token').placeholder = 'Contents · Read and write'
    $('#tokenInfo').textContent = 'Kein Token gespeichert.'
    el.disabled = true
    for (const action of ['review', 'history']) $('[data-act=' + action + ']')?.remove()
    toast('Token entfernt.')
    return
  }
  if (a === 'watch') {
    const pack = k ? item(d.boosters, k) : d.boosters[0] || { name: d.config.title, size: 5 }
    return opening(
      pack,
      pack.size,
      () => {
        sound('reward')
        show(
          '<div class="stack"><h2>Öffnungsvorschau</h2><p>Die Vorschau verändert keine Bestände.</p>' +
            B('watch' + (k ? ':' + k : ''), 'Erneut ansehen', 'RefreshCw', 'primary') +
            '</div>',
        )
      },
      src,
    )
  }
  if (a === 'setup') {
    modal.close()
    if (d[k].length) {
      section = k
      render()
    } else editor(k)
    return
  }
  if (a === 'menu') {
    el.setAttribute('aria-expanded', String($('nav').classList.toggle('open')))
    return
  }
  if (a === 'useImage') {
    const select = el.closest('.imagefield').querySelector('select')
    select.value = k
    el.closest('details').open = false
    preview()
    return
  }
  if (a === 'nav') {
    modal.close()
    selected.clear()
    section = k
    render()
    scrollTo(0, 0)
    return
  }
  if (a === 'newCard') return editor('cards')
  if (a === 'new') return editor(section)
  if (a === 'edit') return editor(k, id)
  if (a === 'toRecipe') {
    if (confirm('Ungespeicherte Eingaben verwerfen und Rezept erstellen?'))
      editor('evolutions', null, false, { resultCardId: k })
    return
  }
  if (a === 'duplicate') return editor('cards', k, true)
  if (a === 'bulk') {
    check(selected.size, 'Zuerst Karten auswählen.')
    return editor('bulk')
  }
  if (a === 'add') {
    const node = $('[data-key="' + k + '"]')
    node.insertAdjacentHTML('beforeend', line(d, k))
    lineVisibility(node)
    return
  }
  if (a === 'remove') {
    el.closest('.parts').remove()
    return
  }
  if (a === 'save') {
    el.disabled = true
    try {
      await submit()
    } finally {
      el.disabled = false
    }
    return
  }
  if (a === 'saveSettings') {
    const next = { ...d, [section]: read(section, d[section], $('#form')) }
    validate(next)
    state.data = next
    return save()
  }
  if (a === 'simulate') return simulation(k)
  if (a === 'run') return simulate(k)
  if (a === 'crop')
    return crop(src(k), Number($('#max').value), async (row) => {
      state.media[row.path] = row.data
      await save()
    })
  if (a === 'copy') {
    await navigator.clipboard.writeText(state.plain[k])
    return toast('Kopiert')
  }
  if (a === 'csv')
    return download(
      'Dentara-Codes.csv',
      'ID;Code\n' +
        Object.entries(state.plain)
          .map(([id, c]) => id + ';' + c)
          .join('\n'),
      'text/csv',
    )
  if (a === 'export')
    return download('Dentara-Studio.backup.json', {
      schema: 1,
      data: d,
      media: state.media,
      plain: state.plain,
    })
  if (a === 'validate') {
    const w = validate(d)
    published(d)
    for (const p of assets(d)) {
      let img = new Image()
      img.src = src(p)
      await img.decode()
    }
    return toast(w.length ? w.join(' · ') : 'Katalog und Bilder gültig')
  }
  if (a === 'pages') {
    const url = new URL(state.target.url)
    check(url.protocol === 'https:', 'Bitte eine HTTPS-Adresse angeben.')
    window.open(url.href, '_blank', 'noopener,noreferrer')
    return
  }
  if (a === 'history') {
    check(client, 'Bitte erneut synchronisieren.')
    const list = await client.history()
    show(
      '<div class="stack"><h2>Versionen</h2><p>Eine Version wird als Entwurf geladen. Veröffentliche sie anschließend als neuen Commit.</p>' +
        list
          .map((x) =>
            B('restore:' + x.sha, date(x.commit.author.date) + ' · ' + h(x.commit.message), 'History'),
          )
          .join('') +
        '</div>',
    )
    return
  }
  if (a === 'restore' && client && confirm('Lokale Katalogdaten ersetzen?')) {
    const old = await client.load(k, media())
    for (const group of [
      'editions',
      'rarities',
      'variants',
      'categories',
      'events',
      'cards',
      'boosters',
      'codes',
      'evolutions',
      'achievements',
    ]) {
      for (const row of remote[group]) {
        let previous = old.data[group].find((x) => x.id === row.id)
        if (!previous)
          old.data[group].push({
            ...row,
            ...(group === 'cards'
              ? { status: 'archived' }
              : 'enabled' in row
                ? { enabled: false }
                : group === 'variants' || group === 'rarities'
                  ? {}
                  : { archived: true }),
          })
        else if (group === 'cards')
          previous.availableVariants = [
            ...new Set([...previous.availableVariants, ...row.availableVariants]),
          ]
      }
    }
    validate(old.data)
    Object.assign(state.media, old.media)
    state.data = old.data
    return save('Version als Entwurf übernommen')
  }
  if (['sync', 'review', 'publish'].includes(a)) {
    el.disabled = true
    try {
      if (a === 'sync') await sync()
      if (a === 'review') await review()
      if (a === 'publish') {
        check(client, 'Bitte erneut synchronisieren.')
        check(
          (await update(db, 'state')).revision === state.revision,
          'Lokaler Stand wurde geändert. Erneut synchronisieren.',
        )
        const sha = await client.publish(plan)
        base = sha
        remote = plan.data
        remoteVersion = plan.version
        modal.close()
        render()
        toast('Commit bestätigt · ' + sha.slice(0, 10))
      }
    } finally {
      el.disabled = false
    }
  }
}
async function start() {
  installSfx()
  hook(click)
  db = await openDB('editor')
  const catalog = await load(db)
  starter = assets(catalog.data)
  try {
    token = await unlock(db)
    tokenSaved = !!token
  } catch {
    toast('Token konnte nicht entsperrt werden. Bitte neu speichern.')
  }
  const previous = await new Promise((resolve) => {
    const r = db.transaction('previous').objectStore('previous').get('state')
    r.onsuccess = () => resolve(r.result?.target)
  })
  state = await update(
    db,
    'state',
    (current) =>
      current || {
        revision: 0,
        plain: {},
        media: {},
        data: catalog.data,
        target: previous || { owner: '', repo: '', branch: 'main', folder: '', url: '' },
      },
  )
  d = state.data
  render()
}
start().catch(fail)
