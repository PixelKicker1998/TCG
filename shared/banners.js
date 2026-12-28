import { active } from './rules.js'
import { available, saleEnd } from './game.js'
import { imageURL } from './images.js'
import { esc as h, btn, icon } from './ui.js'

export function duration(ms) {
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

export const actionNames = { boosters: 'Zum Booster', events: 'Zum Event', album: 'Zum Album' }
export const destination = (d, b) =>
  ['boosters', 'events'].includes(b.link) ? d[b.link].find((x) => x.id === b.targetId) : null
export function bannerActive(d, b, t = Date.now()) {
  const target = destination(d, b)
  return active(b, t) && (!target || available(d, target, t))
}
export function illustration(d, b, src = imageURL) {
  if (b.visual === 'image') return src(b.artwork)
  if (b.visual === 'booster')
    return src(d.boosters.find((x) => x.id === b.boosterId)?.artwork) || imageURL('shared/foil.dta')
  return ''
}
export function bannerHTML(d, b, { src = imageURL, preview = false } = {}) {
  const art = illustration(d, b, src),
    bg = src(b.background) || imageURL('shared/sky.dta')
  const target = destination(d, b)
  const time = b.link === 'boosters' && target ? timer(d, target) : ''
  const title = preview ? 'h3' : 'h1'
  const action =
    b.link === 'none'
      ? ''
      : btn(
          'spotLink:' + b.id,
          h(b.button || actionNames[b.link]),
          'ArrowRight',
          'primary',
          preview ? 'tabindex="-1"' : '',
        )
  return `<div class="spotCanvas"><section class="spot ${art ? '' : 'solo'}" data-banner="${h(b.id)}">
    <img class="spotBg" src="${h(bg)}" alt="">
    <div class="spotCopy">
      ${b.subtitle ? '<div class="spotSub">' + icon('Sparkles', 16) + h(b.subtitle) + '</div>' : ''}
      <${title}>${h(b.name)}</${title}>
      ${b.description ? '<p>' + h(b.description) + '</p>' : ''}
      ${time}${action}
    </div>
    ${art ? '<img class="spotArt" src="' + h(art) + '" alt="">' : ''}
    </section></div>`
}
