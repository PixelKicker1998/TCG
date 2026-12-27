import { $, btn as B, icon, esc as h, show, num, modal } from './shared/ui.js'
import { available, effective, saleEnd, packsToOpen, upgradePlan } from './shared/game.js'
import { item, check } from './shared/rules.js'
import { tier } from './shared/tiers.js'
import { imageURL } from './shared/images.js'

export const cardCount = (n) => num(n) + (n === 1 ? ' Karte' : ' Karten')
export const upgradeCount = (n) => num(n) + (n === 1 ? ' Upgrade' : ' Upgrades')
function duration(ms) {
  const n = Math.max(0, Math.ceil(ms / 1000)),
    days = Math.floor(n / 86400)
  const clock = [Math.floor(n / 3600) % 24, Math.floor(n / 60) % 60, n % 60]
    .map((x) => String(x).padStart(2, '0'))
    .join(':')
  return n ? (days ? days + ' T. ' : '') + clock : 'Angebot beendet'
}
export function timer(d, b) {
  const end = saleEnd(d, b)
  if (!Number.isFinite(end) || (!available(d, b) && end > Date.now())) return ''
  const left = end - Date.now()
  return `<span class="saleTimer" title="${h(new Date(end).toLocaleString('de-DE'))}">${icon('Clock', 16)} <time data-sale-end="${end}" datetime="${new Date(end).toISOString()}">${left > 0 ? 'Noch ' : ''}${duration(left)}</time></span>`
}
export function tickTimers(d, refresh) {
  let expired = false
  const now = Date.now()
  for (const time of document.querySelectorAll('time[data-sale-end]')) {
    const left = Number(time.dataset.saleEnd) - now
    const text = (left > 0 ? 'Noch ' : '') + duration(left)
    if (time.textContent !== text) {
      time.textContent = text
      if (left <= 0) expired = true
    }
  }
  const checkout = modal.open && modal.querySelector('[data-purchase]')
  if (checkout) {
    const base = item(d.boosters, checkout.dataset.purchase)
    if (!available(d, base, now) || effective(d, base, now).price !== Number(checkout.dataset.price)) {
      checkout.querySelector('[data-act^="buy:"]').disabled = true
      checkout.querySelector('.priceNotice').textContent = available(d, base, now)
        ? 'Preis geändert. Bitte den Kauf erneut öffnen.'
        : 'Angebot beendet.'
      if (!checkout.dataset.stale) {
        expired = true
        checkout.dataset.stale = 'true'
      }
    }
  }
  if (expired) refresh()
}

export function purchase(d, s, id) {
  const b = effective(d, item(d.boosters, id))
  check(available(d, b), 'Angebot beendet.')
  const max = Math.min(1e9 - (s.packs[id] || 0), b.price ? Math.floor(s.balance / b.price) : 1000)
  check(max >= 1, 'Kein weiterer Kauf möglich.')
  const currency = h(d.economy.name)
  show(`<div class="stack" data-purchase="${id}" data-price="${b.price}">
    <h2>${h(b.name)}</h2>${timer(d, b)}
    <div class="packSummary"><img src="${imageURL(b.artwork || 'shared/foil.dta')}" alt="">
    <div><b>${num(b.price)} ${currency} pro Booster</b><p id="buyContents"></p></div></div>
    <div class="stepper">${B('less', '−', '', '', 'aria-label="Weniger Booster"')}
      <input id="buyQty" type="number" step="1" min="1" max="${max}" value="1" inputmode="numeric" aria-label="Anzahl Booster">
      ${B('more', '+', '', '', 'aria-label="Mehr Booster"')}</div>
    <div class="quickQty">${[...new Set([1, 5, 10, max])]
      .filter((n) => n <= max)
      .map((n) => B('amount:' + n, n === max ? 'Max. · ' + num(n) : num(n) + ' ×'))
      .join('')}</div>
    <div class="spread"><b>Gesamtpreis</b><b id="buyTotal" class="gold" aria-live="polite"></b></div>
    <small id="buyBalance"></small><p class="priceNotice" role="status"></p>
    <div class="row">${B('close', 'Abbrechen')}${B('buy:' + id, 'Kaufen', 'ShoppingBag', 'primary')}</div>
  </div>`)
  const input = $('#buyQty'),
    box = input.closest('[data-purchase]'),
    button = box.querySelector('[data-act^="buy:"]')
  function refresh() {
    const n = input.valueAsNumber,
      ok = Number.isSafeInteger(n) && n >= 1 && n <= max
    button.disabled = !ok || !!box.dataset.stale
    button.lastChild.textContent = ok ? num(n) + ' Booster kaufen' : 'Kaufen'
    $('#buyContents').textContent = ok
      ? cardCount(b.size * n) +
        (b.bonus ? ' und ' + num(n * b.bonus) + ' ' + d.economy.name + ' beim Öffnen' : '')
      : ''
    $('#buyTotal').textContent = ok ? num(n * b.price) + ' ' + d.economy.name : '–'
    $('#buyBalance').textContent = ok
      ? 'Übrig nach dem Kauf · ' + num(s.balance - n * b.price) + ' ' + d.economy.name
      : 'Bitte eine ganze Zahl von 1 bis ' + num(max) + ' eingeben.'
    box.querySelector('[data-act=less]').disabled = n <= 1
    box.querySelector('[data-act=more]').disabled = n >= max
    for (const choice of box.querySelectorAll('.quickQty button'))
      choice.setAttribute('aria-pressed', String(choice.dataset.act === 'amount:' + n))
  }
  input.oninput = refresh
  box.onclick = (e) => {
    const action = e.target.closest('button')?.dataset.act || ''
    if (!['less', 'more'].includes(action) && !action.startsWith('amount:')) return
    const n = action.startsWith('amount:')
      ? Number(action.split(':')[1])
      : (Number(input.value) || 0) + (action === 'less' ? -1 : 1)
    input.value = String(Math.max(1, Math.min(max, n)))
    refresh()
  }
  refresh()
}

export function confirmPacks(d, s, key) {
  const groups = packsToOpen(d, s, key)
  check(groups.length, 'Keine Booster vorhanden.')
  let quantity = 0,
    total = 0,
    bonus = 0
  const rows = groups
    .map(({ b, quantity: n }) => {
      quantity += n
      total += n * b.size
      bonus += n * b.bonus
      return `<div class="packSummary"><img alt="" src="${imageURL(b.artwork || 'shared/foil.dta')}"><b>${num(n)} × ${h(b.name)}</b><small>${cardCount(n * b.size)}</small></div>`
    })
    .join('')
  show(`<div class="stack"><h2>Alle öffnen?</h2>${rows}<p>${num(quantity)} Booster ergeben ${cardCount(total)}${bonus ? ' und ' + num(bonus) + ' ' + h(d.economy.name) : ''}.</p>
 <div class="row">${B('close', 'Abbrechen')}${B('openAll' + (key ? ':' + key : ''), num(quantity) + ' Booster öffnen', 'Layers', 'primary')}</div></div>`)
}
export function confirmUpgrades(d, s) {
  const plan = upgradePlan(s)
  check(plan.quantity, 'Keine Upgrades möglich.')
  const rows = plan.steps
    .map(
      (step) =>
        `<div class="spread"><b>${h(item(d.cards, step.cardId).name)}</b><span>${num(step.quantity * 5)} × ${tier(step.from).name} → <b style="color:${tier(step.to).color}">${num(step.quantity)} × ${tier(step.to).name}</b></span></div>`,
    )
    .join('')
  show(`<div class="stack"><h2>Alle Upgrades</h2><p>${num(plan.inputs.length)} freie Karten ergeben ${plan.outputs.length === 1 ? 'eine höherwertige Karte' : num(plan.outputs.length) + ' höherwertige Karten'}. Alle möglichen Folge-Upgrades bis Legendary sind enthalten. Favoriten und reservierte Karten bleiben erhalten.</p><div class="upgradeSteps">${rows}</div>
 <div class="row">${B('close', 'Abbrechen')}${B('upgradeAll', upgradeCount(plan.quantity) + ' durchführen', 'Sparkles', 'primary')}</div></div>`)
}
