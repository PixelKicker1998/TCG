import { icons } from './icons.js'
import { item, validPath } from './rules.js'
export const $ = (s) => document.querySelector(s)
export const esc = (x) =>
  String(x ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
export const icon = (k, n = 20) =>
  k
    ? '<svg class="icon" aria-hidden="true" width="' +
      n +
      '" height="' +
      n +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      icons[k] +
      '</svg>'
    : ''
export const logo =
  '<svg class="crest" width="52" height="46" viewBox="0 0 64 54" aria-hidden="true"><g fill="currentColor"><path d="M32 1l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/><path id="wing" d="M1 9L17 15L17 21Q5 17 1 9M6 20l12 4 2 6q-9-3-14-10M12 30l9 3 2 5q-7-2-11-8"/><use href="#wing" transform="translate(64) scale(-1 1)"/><path fill-rule="evenodd" d="M32 17C17 8 15 21 21 32C24 39 23 48 28 48C31 48 29 36 32 36C35 36 33 48 36 48C41 48 40 39 43 32C49 21 47 8 32 17M32 20C20 14 19 23 24 31L27 42Q28 24 37 24Q35 21 32 20"/></g></svg>'
export const btn = (act, text, ic = '', cls = '', attrs = '') =>
  '<button type="button" class="' +
  cls +
  '" data-act="' +
  esc(act) +
  '" ' +
  attrs +
  '>' +
  icon(ic) +
  text +
  '</button>'
export const opt = (v, label, sel) =>
  '<option value="' +
  esc(v) +
  '" ' +
  (String(v) === String(sel) ? 'selected' : '') +
  '>' +
  esc(label) +
  '</option>'
export const options = (rows, sel, empty = '') =>
  (empty ? opt('', empty, sel) : '') +
  rows.map((x) => (typeof x === 'string' ? opt(x, x, sel) : opt(x.id, x.name || x.id, sel))).join('')
export const field = (title, html) => '<label>' + esc(title) + html + '</label>'
export const num = (n) => n.toLocaleString('de-DE')
export const date = (t) => new Date(t).toLocaleDateString('de-DE')
export const modal = $('dialog')
export function show(html, cls = '') {
  modal.className = cls
  modal.innerHTML = btn('close', '', 'X', 'close', 'aria-label="Schließen"') + html
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
}
let timer
export function toast(message) {
  let el = $('#toast')
  el.textContent = message
  clearTimeout(timer)
  timer = setTimeout(() => (el.textContent = ''), 3600)
}
export function download(name, data, type = 'application/json') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([typeof data === 'string' ? data : JSON.stringify(data, null, 2)], { type }),
  )
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}
export function hook(click) {
  document.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-act]')
    if (e.target === modal) {
      const b = modal.getBoundingClientRect()
      if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
        modal.close()
    }
    if (!el || el.disabled) return
    if (el.dataset.act === 'close') return modal.close()
    try {
      await click(el.dataset.act, el)
    } catch (error) {
      if (modal.open) {
        modal.querySelector('.error')?.remove()
        const p = document.createElement('p')
        p.className = 'error'
        p.textContent = error.message
        modal.prepend(p)
        modal.scrollTop = 0
      } else toast(error.message)
    }
  })
  document.addEventListener('pointermove', (e) => {
    let card = e.target.closest('.card')
    if (
      !card ||
      matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.body.classList.contains('still')
    )
      return
    let rect = card.getBoundingClientRect()
    card.style.setProperty('--x', ((e.clientX - rect.x) / rect.width) * 100 + '%')
    card.style.setProperty('--y', ((e.clientY - rect.y) / rect.height) * 100 + '%')
  })
  if ('serviceWorker' in navigator)
    navigator.serviceWorker
      .register('./sw.js')
      .catch(() => toast('Offline-Installation fehlgeschlagen'))
}
export const art = (p) => (validPath(p) ? p : '')
export const numberLabel = (c) => '#' + String(c.collectionOrder).padStart(3, '0')
export function face(d, c, variant, known = true, src = art) {
  const r = item(d.rarities, c.rarityId),
    v = item(d.variants, variant || c.availableVariants[0])
  if (!known)
    return (
      '<div class="card hiddenCard">' +
      (c.silhouette || c.transparent
        ? '<img alt="" src="' + src(c.silhouette || c.artwork) + '">'
        : logo) +
      '<span>' +
      numberLabel(c) +
      (d.config.showRarity ? ' · ' + esc(r.name) : '') +
      (d.config.showStage ? ' · Stufe ' + c.stage : '') +
      '</span></div>'
    )
  const full = c.full
  return (
    '<div class="card ' +
    (full ? 'full ' : '') +
    (r.effect === 'glow' ? 'glow ' : '') +
    '" style="--rare:' +
    esc(r.color) +
    ';--variant:' +
    esc(v.color) +
    ';--strength:' +
    Number(v.intensity) / 100 +
    ';--edge:' +
    (r.frame === 'solid' ? 'solid' : 'double') +
    '"><img alt="' +
    esc(c.name) +
    '" src="' +
    src(v.artwork || c.artwork) +
    '">' +
    (full
      ? ''
      : '<div class="lineframe"></div><span class="cardname" style="font-size:' +
        Math.min(9.6, 159 / Math.max(1, c.name.length)) +
        'cqw">' +
        esc(c.name) +
        '</span><span class="rarity"><i></i>' +
        esc(r.name) +
        '</span>') +
    (v.effect && v.effect !== 'none' ? '<div class="foil ' + esc(v.effect) + '"></div>' : '') +
    '</div>'
  )
}
export function fail(e) {
  $('#app').innerHTML =
    '<div class="loading">Start fehlgeschlagen<p>' +
    esc(e.message) +
    '</p><a href="./">Erneut versuchen</a></div>'
}
