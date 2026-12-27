import { btn, esc, logo, modal, show } from './ui.js'
import { imageURL } from './images.js'
import { sound } from './sound.js'
export function reduced() {
  return (
    document.body.classList.contains('still') || matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}
export function opening(pack, size, done, src = imageURL) {
  if (reduced()) return done()
  const count = Math.max(1, Math.min(size, 7)),
    art = src(pack.artwork) || imageURL('shared/foil.dta')
  const sheet = '<div class="film"><img src="' + art + '" alt=""><i></i></div>'
  const back = '<div class="cardback"><div>' + logo + '</div></div>'
  const fan = Array.from({ length: count }, (_, i) => {
    const offset = i - (count - 1) / 2
    return (
      '<div class="flying" style="--angle:' +
      (offset * 48) / Math.max(1, count - 1) +
      'deg;--dx:' +
      (offset * 122) / Math.max(1, count - 1) +
      '%;--drop:' +
      Math.abs(offset) * 6 +
      '%;--order:' +
      i +
      '">' +
      back +
      '</div>'
    )
  }).join('')
  const sparks = Array.from(
    { length: 32 },
    (_, i) =>
      '<i style="--a:' +
      i * 137 +
      'deg;--r:' +
      (60 + ((i * 79) % 155)) +
      'px;--delay:' +
      (i % 6) * 0.035 +
      's"></i>',
  ).join('')
  show(
    '<div class="opening"><h2>' +
      esc(pack.name || 'Dentara') +
      '</h2><div class="stage"><div class="aura"></div><div class="packet"><div class="liner"></div>' +
      fan +
      '<div class="wrapper">' +
      sheet +
      '</div><div class="strip">' +
      sheet +
      '</div><div class="rip"></div><div class="dust">' +
      sparks +
      '</div></div></div>' +
      btn('skip', 'Überspringen', 'ArrowRight', 'link') +
      '</div>',
    'unboxing',
  )
  const node = modal.querySelector('.opening')
  let timers = []
  const stop = () => {
    for (const t of timers) clearTimeout(t)
    modal.removeEventListener('close', cancel)
  }
  const valid = () => node.isConnected && modal.open
  function cancel() {
    if (!valid()) stop()
  }
  const finish = () => {
    stop()
    if (valid()) done()
  }
  // A previous dialog can queue a close event before this view appears.
  modal.addEventListener('close', cancel)
  node.querySelector('[data-act=skip]').onclick = (e) => {
    e.stopPropagation()
    finish()
  }
  const after = (ms, fn) =>
    timers.push(
      setTimeout(() => {
        if (valid()) fn()
        else stop()
      }, ms),
    )
  after(540, () => sound('foil'))
  after(1080, () => sound('rise'))
  after(1730, () => sound('burst'))
  after(2810, finish)
}
