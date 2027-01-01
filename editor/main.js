import { homeStudio, previewBanner, bannerAction } from './banners.js'
import { cardPicker, connectPickers } from './card-picker.js'
import { formats, artPrompt, projectPrompt } from './artwork.js'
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
  hash,
  uid,
  validate,
  published,
  assets,
  item,
  coupon,
  random,
  validPath,
  pool,
  range,
  draw,
  prepare,
} from './shared/rules.js'
import { openDB, load, update, commit } from './shared/store.js'
import {
  $,
  esc as h,
  icon as I,
  logo,
  btn as B,
  chancePanel,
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
import { checkContinuity, reconcile, removeEntry, soundtrack } from './shared/catalog.js'
import { musicPage, trackAction } from './music.js'
import { sections, form, read, line, lineVisibility, blank } from './forms.js'
import { upload, crop, dataUrl } from './media.js'
import { tiers, tier, normalize } from './shared/tiers.js'
import { choicesGrid } from './forms.js'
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
    select.hidden = true
    const parent = select.closest('.imagefield')
    parent.querySelector('details')?.remove()
    const box = document.createElement('details')
    box.innerHTML =
      '<summary>' +
      (select.value
        ? '<img class="selectedArt" alt="" src="' + src(select.value) + '"> Bild ändern'
        : 'Bild auswählen') +
      '</summary><div class="gallery">' +
      B('useImage:', 'Kein Bild', '', 'bare') +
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

const codeName = (x) => state.codeNames?.[x.codeHash] || ''
const label = (k, x) => (k === 'codes' ? codeName(x) || state.plain[x.id] || x.id : x.name)
const bindCards = (root) => connectPickers(root, d, src, (row) => lineVisibility(row, d, src))
const enabled = (x) =>
  x.suspended
    ? 'Pausiert · Ziehpool prüfen'
    : x.archived || x.status === 'archived'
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
    (section === 'home'
      ? d.config.home?.banners?.length
        ? B('spot:new', 'Banner erstellen', 'Plus', 'primary')
        : ''
      : list
        ? B('new', 'Neu anlegen', 'Plus', 'primary')
        : B('validate', 'Katalog prüfen', 'ShieldCheck')) +
    '</div></div>' +
    (list
      ? catalogList()
      : {
          dashboard,
          home: () => homeStudio(d, src),
          media: library,
          music: () => musicPage(d.config),
          github: publishing,
          backup,
          config: settings,
          economy: settings,
        }[section]()) +
    '</main>'
  if (section === 'home' && $('#interval'))
    $('#interval').onchange = (e) =>
      click('spot:interval:' + e.target.value, e.target).catch((e) => toast(e.message))
  if (section === 'cards') bindCards($('#content'))
  else if (list)
    $('#search').oninput = (e) => {
      const query = e.target.value.toLowerCase()
      document
        .querySelectorAll('[data-search]')
        .forEach((x) => (x.hidden = !x.dataset.search.toLowerCase().includes(query)))
    }
  if (section === 'media') {
    $('#subject').oninput = renderPrompt
    renderPrompt()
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
    bindCards($('#form'))
    lineVisibility($('#form'), d, src)
    galleries()
    $('#form').oninput = () => lineVisibility($('#form'), d, src)
  }
}
const milestones = [
  ['editions', 'Edition', 'Lege die erste Sammlung an.'],
  ['cards', 'Karte', 'Lade ein Motiv hoch. Neue Karten starten mit dem Status „Aktiv“.'],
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
    ' / 3</small></div><div class="stack setup">' +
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
function gallery() {
  const c = d.cards[0] || { name: d.config.title, artwork: 'shared/sky.dta' }
  return (
    '<section class="stack"><h2>Seltenheiten</h2><p>Für jeden freien Platz wird zuerst die Stufe gezogen, danach ein passendes Motiv. Die Prozentwerte gelten, wenn alle fünf regulären Stufen verfügbar sind. Fünf gleiche Karten ergeben die nächste Stufe bis Legendary.</p><div class="cards ranks">' +
    tiers
      .map(
        (t) =>
          '<div>' +
          face(d, c, t.id, true, (p) => src(p) || imageURL(p)) +
          '<b style="color:' +
          t.color +
          '">' +
          t.name +
          '</b><small>' +
          (t.weight ? t.weight + ' %' : 'Spezialbooster oder Code') +
          ' · ' +
          num(t.points) +
          (t.points === 1 ? ' Punkt' : ' Punkte') +
          '</small></div>',
      )
      .join('') +
    '</div></section>'
  )
}
function dashboard() {
  if (nextStep()) return onboarding() + gallery()
  return (
    '<div class="panel welcome stack"><h2>Dein Kartenstudio</h2><p>Lokaler Entwurf · Stand ' +
    state.revision +
    '</p><div class="row">' +
    B('newCard', 'Karte erstellen', 'Plus', 'primary') +
    B('watch', 'Öffnung ansehen', 'Sparkles') +
    B('nav:github', 'Veröffentlichung vorbereiten', 'Upload') +
    '</div></div><div class="grid">' +
    ['cards', 'boosters', 'editions', 'events', 'achievements', 'codes']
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
    '</div>' +
    gallery()
  )
}
function catalogList() {
  const k = section
  return (
    (k === 'cards' ? cardPicker('catalog') : '') +
    '<div class="row toolbar">' +
    (k === 'cards'
      ? ''
      : '<input type="search" id="search" placeholder="' +
        (k === 'codes' ? 'Name, Code oder ID suchen' : 'Name oder ID suchen') +
        '" aria-label="Suche">') +
    (k === 'cards'
      ? B('bulk', 'Auswahl bearbeiten (<span id="amount">' + selected.size + '</span>)', 'Pencil')
      : '') +
    (k === 'codes' ? B('csv', 'CSV exportieren', 'Download') : '') +
    '</div>' +
    '<div class="catalog">' +
    d[k]
      .map((x) => {
        const title = label(k, x)
        return (
          '<article data-card="' +
          h(x.id) +
          '" data-search="' +
          h(title + ' ' + x.id + (k === 'codes' ? ' ' + (state.plain[x.id] || '') : '')) +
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
          (k === 'codes' && codeName(x) && state.plain[x.id]
            ? '<code class="couponText">' + h(state.plain[x.id]) + '</code>'
            : '') +
          '<small>' +
          h(x.id) +
          ' · ' +
          enabled(x) +
          (k === 'cards'
            ? ' · ' +
              range(x)
                .map((t) => '<span style="color:' + t.color + '">' + t.name + '</span>')
                .join(' · ')
            : k === 'boosters'
              ? (x.special ? ' · Spezialbooster' : '') +
                (x.bonus ? ' · +' + num(x.bonus) + ' ' + h(d.economy.name) : '')
              : '') +
          '</small></div></div><div class="row">' +
          (k === 'boosters' && !x.suspended
            ? B('watch:' + x.id, 'Vorschau', 'Eye') +
              B('simulate:' + x.id, 'Simulieren', 'FlaskConical')
            : '') +
          (k === 'cards' ? B('duplicate:' + x.id, '', 'Copy', '', 'aria-label="Duplizieren"') : '') +
          (k === 'codes' && state.plain[x.id]
            ? B('copy:' + x.id, '', 'Copy', '', 'aria-label="Code kopieren"')
            : '') +
          B('edit:' + k + ':' + x.id, 'Bearbeiten', 'Pencil') +
          (['cards', 'categories'].includes(k)
            ? B(
                'archive:' + k + ':' + x.id,
                x.archived || x.status === 'archived' ? 'Wiederherstellen' : 'Archivieren',
                'Archive',
              )
            : '') +
          B(
            k === 'codes' ? 'deleteCode:' + x.id : 'delete:' + k + ':' + x.id,
            'Löschen',
            'Trash2',
            'danger',
          ) +
          '</div></article>'
        )
      })
      .join('') +
    '</div>'
  )
}
function settings() {
  return (
    '<div class="panel stack" id="form">' +
    form(section, d[section], d, media(), false, src) +
    B('saveSettings', 'Speichern', 'Save', 'primary') +
    '</div>'
  )
}
function editor(k, id, duplicate = false, seed = {}) {
  if (k === 'cards') {
    const missing = milestones.slice(0, 1).filter(([key]) => !d[key].length)
    if (missing.length)
      return show(
        '<div class="stack"><h2>Vor der ersten Karte</h2><p>Diese Grundlagen fehlen noch.</p>' +
          missing.map(([key, label]) => B('setup:' + key, label + ' anlegen', 'Plus')).join('') +
          '</div>',
      )
  }
  if (k === 'boosters' && !d.cards.some((c) => c.status === 'published' && c.obtainable))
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
      x.status = 'published'
      delete x.previousStatus
    }
  }
  edit = { k, x, fresh }
  const generating = k === 'codes' && fresh
  const html =
    '<div class="stack" id="form">' +
    (k === 'codes'
      ? field(
          'Anzeigename im Studio',
          '<input id="codeName" maxlength="120" placeholder="z. B. Winterfest" value="' +
            h(codeName(x)) +
            '"><small class="hint">Optional. Nur im Studio und in privaten Sicherungen sichtbar. Serien werden nummeriert.</small>',
        )
      : '') +
    (generating
      ? '<div class="cols">' +
        field(
          'Manueller Code · leer für Zufall',
          '<input id="manual" maxlength="6" placeholder="ABCDEF">',
        ) +
        field(
          'Anzahl zufälliger Codes',
          '<input type="number" id="amountCodes" min="1" max="1000" value="1">',
        ) +
        '</div>'
      : k === 'codes' && state.plain[id]
        ? '<code class="couponText">' + h(state.plain[id]) + '</code>'
        : '') +
    form(k, x, d, media(), fresh, src) +
    '</div>'
  show(
    '<div class="stack"><h2>' +
      (many ? 'Auswahl bearbeiten' : sections[k][0] + (fresh ? ' · Neu' : ' · Bearbeiten')) +
      '</h2>' +
      (k === 'cards'
        ? '<div class="split">' +
          html +
          '<div class="stack preview"><div id="preview"></div>' +
          '<div id="auto"></div>' +
          '</div></div>'
        : html) +
      '<div class="row footer">' +
      B('save', generating ? 'Codes erzeugen' : 'Lokal speichern', 'Save', 'primary') +
      B('close', 'Abbrechen') +
      '</div></div>',
    k === 'cards'
      ? 'wide'
      : ['codes', 'boosters', 'editions', 'events', 'achievements'].includes(k)
        ? 'withPicker'
        : '',
  )
  const root = $('#form')
  bindCards(root)
  root.oninput = (e) => {
    if (['minimum', 'maximum'].includes(e.target.name)) {
      const min = root.querySelector('[name=minimum]:checked'),
        max = root.querySelector('[name=maximum]:checked')
      if (tier(min.value).order > tier(max.value).order)
        root.querySelector(
          '[name="' + (e.target === min ? 'maximum' : 'minimum') + '"][value="' + e.target.value + '"]',
        ).checked = true
      edit.preview = e.target.value
    }
    lineVisibility(root, d, src)
    preview()
  }
  lineVisibility(root, d, src)
  preview()
  galleries()
}
function preview() {
  if ($('#homeForm')) return previewBanner(d, src)
  if (!$('#preview')) return
  const x = read('cards', edit.x, $('#form'))
  const allowed = range(x)
  if (!allowed.some((t) => t.id === edit.preview)) edit.preview = x.minimum
  $('#preview').innerHTML = face(
    d,
    { ...x, name: x.name || d.config.title },
    edit.preview,
    true,
    x.artwork ? src : () => imageURL('shared/sky.dta'),
  )
  $('#auto').innerHTML =
    '<small>Rahmenvorschau</small>' +
    choicesGrid('previewTier', allowed, edit.preview) +
    '<small>Mögliche Stufen · ' +
    allowed
      .map((t) => t.name + (t.weight ? '' : ' (Spezialbooster oder Code)'))
      .join(' · ') +
    '</small><br><small>Die Grenzen legen fest, bei welchen Stufen dieses Motiv zur Auswahl steht. Die Chancen siehst du unter Booster → Simulieren.' +
    '</small><br><small>Im Ziehpool von ' +
    (d.boosters
      .filter((b) => pool({ ...d, cards: [x] }, b).length)
      .map((b) => h(b.name))
      .join(', ') || 'keinem Booster') +
    '</small>'
  $('#auto').onchange = (e) => {
    edit.preview = e.target.value
    preview()
  }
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
    plain = { ...state.plain },
    codeNames = { ...state.codeNames },
    name = k === 'codes' ? $('#codeName').value.trim() : ''
  if (k === 'bulk') {
    for (const id of selected) {
      let c = item(next.cards, id)
      for (const key of ['editionId', 'status']) if (obj[key]) c[key] = obj[key]
      for (const key of ['categoryIds']) c[key] = [...new Set([...c[key], ...obj[key]])]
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
      if (name) codeNames[codeHash] = n > 1 ? name.slice(0, 113) + ' · ' + (i + 1) : name
      else delete codeNames[codeHash]
    }
  } else {
    if (k === 'codes') {
      if (name) codeNames[obj.codeHash] = name
      else delete codeNames[obj.codeHash]
    }
    if (k === 'cards') assign(next, obj, obj.packs, false)
    if (fresh) next[k].push(obj)
    else next[k][next[k].findIndex((y) => y.id === obj.id)] = obj
  }
  if (k === 'boosters') delete obj.suspended
  if (k === 'cards' || k === 'bulk') {
    const paused = reconcile(next, d)
    if (
      paused.length &&
      !confirm(
        'Diese Booster werden pausiert, bis der Ziehpool wieder gültig ist · ' +
          paused.join(', ') +
          '. Fortfahren?',
      )
    )
      return
  }
  validate(next)
  state.data = next
  state.plain = plain
  state.codeNames = codeNames
  selected.clear()
  await save()
}
let artKind = 'cards'
function renderPrompt() {
  const f = formats[artKind]
  $('#subject').placeholder = f.example
  $('#artPrompt').value = artPrompt(artKind, $('#subject').value)
  $('#artFormat').innerHTML =
    `<div class="artOutline ${artKind === 'cards' ? 'portrait' : artKind}" style="aspect-ratio:${f.width}/${f.height}"><i></i></div><div><b>${f.ratio} · ${f.width} × ${f.height} px</b><p>${f.safe}</p><small>Projektordner · ${f.folder}/</small></div>`
  for (const el of document.querySelectorAll('[data-act^="format:"]'))
    el.setAttribute('aria-pressed', String(el.dataset.act === 'format:' + artKind))
}
function library() {
  return (
    '<section class="panel stack"><div class="spread"><h2>Bildvorlagen</h2><div class="row artTypes">' +
    Object.entries(formats)
      .map(([k, f]) => B('format:' + k, f.title, f.icon))
      .join('') +
    '</div></div><div id="artFormat" class="group"></div>' +
    field('Dein Motiv', '<textarea id="subject" rows="2"></textarea>') +
    '<details><summary>Bildprompt ansehen</summary><textarea readonly id="artPrompt" rows="10"></textarea></details>' +
    '<div class="row">' +
    B('artCopy:project', 'Für Codex kopieren', 'Copy', 'primary') +
    B('artCopy:prompt', 'Nur Bildprompt kopieren', 'Copy') +
    '</div>' +
    '<small>Füge den Codex-Auftrag im Dentara-Projekt ein. Er enthält den Speicherort. Für andere Bildgeneratoren kopiere nur den Bildprompt. Importiere das fertige Bild unten oder direkt am Eintrag.</small></section>' +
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
          (state.media[p] && !starter.includes(p)
            ? B('deleteImage:' + p, 'Löschen', 'Trash2', 'danger')
            : '') +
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
  const saveButton = modal.open && modal.querySelector('[data-act="spot:save"]')
  if (saveButton) saveButton.disabled = true
  try {
    const select = e.target.closest('.imagefield')?.querySelector('select')
    if (!select || !e.target.files?.length) return
    const [row] = await upload(e.target.files, 1600, state.media)
    if (!select.isConnected) return
    for (const field of document.querySelectorAll('.imagefield select'))
      field.innerHTML = options(media(), field === select ? row.path : field.value, 'Kein Bild')
    galleries()
    preview()
  } catch (e) {
    alert(e.message)
  } finally {
    if (saveButton) saveButton.disabled = false
  }
})
function simulation(id) {
  const b = item(d.boosters, id)
  show(
    '<div class="stack"><h2>Booster simulieren</h2>' +
      '<b>' + h(b.name) + '</b>' +
      chancePanel(prepare(d, b)) +
      '<small>Die Simulation startet jede Öffnung mit leerer Sammlung. Das Ergebnis zählt alle Karten einschließlich garantierter Plätze.</small>' +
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
            h(k === 'rarities' ? tier(id).name : item(d[k], id).name) +
            '<small>' +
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
      (b.bonus ? num(r.bonus) + ' ' + h(d.economy.name) + ' insgesamt' : 'Kein Geldbonus') +
      '</p>' +
      showStats('rarities', 'Seltenheiten') +
      showStats('cards', 'Karten')
  }
  worker.postMessage({ d, b, n })
}
function backup() {
  return (
    '<div class="panel stack"><p>Private Sicherung mit lokalen Klartextcodes, importierten Bildern und lokal hinzugefügter Musik. Für bereits im Repository vorhandene Musik enthält sie unter Umständen nur den Pfad. Bewahre sie außerhalb deines öffentlichen Repositorys auf.</p>' +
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
    validate(normalize(x.data))
    if (x.audio !== undefined) {
      check(x.audio?.constructor === Object, 'Ungültige Musikdaten.')
      for (const [path, content] of Object.entries(x.audio)) {
        check(
          typeof content === 'string' &&
            content.length <= 33333336 &&
            /^[a-zA-Z0-9+/]+=*$/.test(content) &&
            /^music\/[a-f0-9]{32}\.(mp3|m4a|ogg|aac|flac|opus)$/.test(path) &&
            path.startsWith('music/' + (await hash(content)).slice(0, 32) + '.'),
          'Ungültige Musikdatei.',
        )
      }
    }
    const codeNames = {}
    for (const c of x.data.codes) {
      const name = x.codeNames?.[c.codeHash]
      if (name !== undefined) {
        check(typeof name === 'string' && name.length <= 120, 'Ungültiger Gutscheinname')
        codeNames[c.codeHash] = name
      }
    }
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
      state = {
        ...state,
        data: x.data,
        media: x.media,
        audio: x.audio || {},
        plain: x.plain,
        codeNames,
      }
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
  checkContinuity(remote, data)
  const changed = Object.keys(data).filter((k) => JSON.stringify(data[k]) !== JSON.stringify(remote[k]))
  let summary =
    JSON.stringify(data.config.home) !== JSON.stringify(remote.config.home)
      ? '<p>Startseite · ' + (data.config.home?.banners.length || 0) + ' Banner</p>'
      : ''
  for (const k of changed) {
    const group = data[k]
    if (!Array.isArray(group)) continue
    const changes = group.filter(
      (row) => JSON.stringify(row) !== JSON.stringify(remote[k].find((r) => r.id === row.id)),
    )
    const removed = remote[k].filter((row) => !group.some((x) => x.id === row.id))
    summary +=
      '<details><summary>' +
      sections[k][0] +
      ' · ' +
      changes.length +
      ' geändert oder neu' +
      (removed.length ? ' · ' + removed.length + ' gelöscht' : '') +
      '</summary>' +
      removed.map((r) => '<p class="danger">Gelöscht · ' + h(r.name || r.id) + '</p>').join('') +
      changes.map((r) => h(r.name || r.id)).join('<br>') +
      '</details>'
  }
  const files = assets(data).filter((p) => !assets(remote).includes(p))
  for (const p of assets(data)) {
    const img = new Image()
    img.src = src(p)
    await img.decode()
  }
  if (JSON.stringify(data.config.music) !== JSON.stringify(remote.config.music)) {
    const music = soundtrack(data.config)
    summary +=
      '<p>Musik · ' +
      music.tracks.length +
      ' Titel · ' +
      h(music.tracks.find((x) => x.id === music.active)?.name || 'Aus') +
      '</p>'
  }
  plan = {
    base,
    data,
    message,
    audio: state.audio,
    version: remoteVersion + 1,
    media: { ...state.media },
  }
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
  if (a === 'track') return trackAction(k, id, state, save, el)
  if (a === 'deleteImage') {
    check(!assets(d).includes(k), 'Dieses Bild wird noch verwendet. Entferne zuerst die Verknüpfungen.')
    if (
      !confirm(
        'Bild aus der lokalen Mediathek löschen? Bereits veröffentlichte Dateien bleiben im Repository.',
      )
    )
      return
    delete state.media[k]
    return save('Bild gelöscht')
  }
  if (a === 'archive') {
    const next = structuredClone(d),
      row = item(next[k], id)
    const restoring = row.archived || row.status === 'archived'
    if (k === 'categories') row.archived = !restoring
    else if (restoring) {
      row.status = row.previousStatus === 'draft' ? 'draft' : 'published'
      delete row.previousStatus
    } else {
      row.previousStatus = row.status
      row.status = 'archived'
    }
    const paused = reconcile(next, d)
    validate(next)
    if (
      !restoring &&
      !confirm(
        row.name +
          ' archivieren? ' +
          (k === 'categories'
            ? 'Die Kategorie verschwindet aus den Filtern. Karten bleiben einzeln verfügbar.'
            : 'Nur Besitzer sehen diese Karte als Legacy. Ziehungen, neue Tauschangebote und Belohnungen für sie pausieren.') +
          (paused.length ? ' Pausierte Booster · ' + paused.join(', ') : ''),
      )
    )
      return
    state.data = next
    selected.clear()
    return save(restoring ? 'Wiederhergestellt' : 'Archiviert')
  }
  if (a === 'delete' || a === 'confirmDelete') {
    const next = structuredClone(d),
      row = item(d[k], id)
    const changed = removeEntry(next, k, id)
    validate(next)
    if (a === 'delete')
      return show(
        '<div class="stack"><h2>' +
          h(row.name) +
          ' löschen?</h2><p>Beim Veröffentlichen verschwindet dieser Eintrag aus dem Spiel. Zugehörige Verknüpfungen und Belohnungen werden entfernt.</p>' +
          (['cards', 'boosters'].includes(k)
            ? '<p>Auch vorhandene Exemplare werden aus dem spielbaren Bestand genommen. ' +
              (k === 'cards'
                ? 'Mit „Archivieren“ bleiben sie für Besitzer sichtbar.'
                : 'Deaktiviere den Verkauf, um gekaufte Packungen zu erhalten.') +
              '</p>'
            : '') +
          (changed.length
            ? '<p class="gold">Geändert oder pausiert · ' + h(changed.join(', ')) + '</p>'
            : '') +
          '<div class="row">' +
          B('close', 'Abbrechen') +
          B('confirmDelete:' + k + ':' + id, 'Löschen', 'Trash2', 'danger') +
          '</div></div>',
      )
    selected.clear()
    state.data = next
    return save('Lokal gelöscht')
  }
  if (a === 'spot')
    return bannerAction(
      k,
      id,
      {
        d,
        src,
        media,
        galleries,
        render,
        store: async (home) => {
          check(!busy, 'Speichervorgang läuft.')
          const next = { ...d, config: { ...d.config, home } }
          validate(next)
          state.data = next
          await save()
        },
      },
      el,
    )
  if (a === 'format') {
    artKind = k
    return renderPrompt()
  }
  if (a === 'artCopy') {
    const project = k === 'project'
    const text = project
      ? projectPrompt(artKind, $('#subject').value)
      : artPrompt(artKind, $('#subject').value)
    try {
      await navigator.clipboard.writeText(text)
      toast(project ? 'Auftrag mit Speicherort kopiert' : 'Bildprompt kopiert')
    } catch {
      $('#artPrompt').closest('details').open = true
      $('#artPrompt').value = text
      $('#artPrompt').select()
      $('#artPrompt').onblur = renderPrompt
    }
    return
  }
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
    const pack = k
      ? item(d.boosters, k)
      : d.boosters.find((b) => !b.suspended) || { name: d.config.title, size: 5 }
    return opening(
      pack,
      pack.size + Number(!!pack.bonus),
      () => {
        sound('reward')
        show(
          '<div class="stack"><h2>Öffnungsvorschau</h2><p>Die Vorschau verändert keine Bestände.</p>' +
            (pack.id
              ? '<div class="cards sample">' +
                draw(prepare(d, pack))
                  .map((c) => face(d, item(d.cards, c.cardId), c.variantId, true, src))
                  .join('') +
                (pack.bonus
                  ? '<div class="sampleMoney">' +
                    I('Coins', 35) +
                    ' +' +
                    num(pack.bonus) +
                    ' ' +
                    h(d.economy.name) +
                    '</div>'
                  : '') +
                '</div>'
              : '') +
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
    galleries()
    preview()
    return
  }
  if (a === 'nav') {
    modal.close()
    selected.clear()
    section = k
    render()
    $('#content').classList.add('routeIn')
    scrollTo(0, 0)
    return
  }
  if (a === 'newCard') return editor('cards')
  if (a === 'new') return editor(section)
  if (a === 'edit') return editor(k, id)
  if (a === 'duplicate') return editor('cards', k, true)
  if (a === 'bulk') {
    check(selected.size, 'Zuerst Karten auswählen.')
    return editor('bulk')
  }
  if (a === 'part') {
    const picker = el.closest('[data-choices]')
    picker.querySelector('input').value = id
    for (const btn of picker.querySelectorAll('button'))
      btn.setAttribute('aria-pressed', String(btn === el))
    lineVisibility(el.closest('.parts'), d, src)
    return
  }
  if (a === 'add') {
    const node = $('[data-key="' + k + '"]')
    node.insertAdjacentHTML('beforeend', line(d, k, {}, edit?.k === 'codes' && modal.open, src))
    bindCards(node)
    lineVisibility(node, d, src)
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
  if (a === 'deleteCode') {
    const c = item(d.codes, k)
    return show(
      '<div class="stack"><h2>Gutschein löschen?</h2><b>' +
        h(label('codes', c)) +
        '</b><small>' +
        h(state.plain[k] || k) +
        '</small><p>Der Gutschein und sein lokaler Klartext werden aus dem Entwurf entfernt. Ein veröffentlichter Code bleibt gültig, bis du die Änderung veröffentlichst und die Spieler den neuen Katalog laden. Bereits eingelöste Belohnungen bleiben erhalten.</p><div class="row">' +
        B('close', 'Abbrechen') +
        B('confirmDeleteCode:' + k, 'Gutschein löschen', 'Trash2', 'danger') +
        '</div></div>',
    )
  }
  if (a === 'confirmDeleteCode') {
    check(!busy, 'Speichervorgang läuft.')
    const c = item(d.codes, k)
    const next = { ...d, codes: d.codes.filter((x) => x.id !== k) }
    validate(next)
    const plain = { ...state.plain },
      codeNames = { ...state.codeNames }
    delete plain[k]
    delete codeNames[c.codeHash]
    state = { ...state, data: next, plain, codeNames }
    return save('Gutschein lokal gelöscht')
  }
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
      audio: state.audio || {},
      plain: state.plain,
      codeNames: state.codeNames || {},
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
      'categories',
      'events',
      'cards',
      'boosters',
      'codes',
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
                : { archived: true }),
          })
      }
    }
    for (const group of ['cards', 'boosters']) {
      old.data.config.removed ??= {}
      old.data.config.removed[group] = [
        ...new Set([
          ...(old.data.config.removed[group] || []),
          ...(remote.config.removed?.[group] || []),
        ]),
      ].filter((id) => !old.data[group].some((x) => x.id === id))
    }
    reconcile(old.data, remote)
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
  d = normalize(state.data)
  render()
}
start().catch(fail)
