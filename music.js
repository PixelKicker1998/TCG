import { soundtrack } from './shared/catalog.js'
const track = document.createElement('audio')
track.id = 'soundtrack'
track.loop = true
track.preload = 'none'
document.body.append(track)
let enabled = false,
  source = '',
  interacted = false
function play() {
  if (!enabled || document.hidden || !track.paused || !navigator.onLine) return
  if (track.src !== source) track.src = source
  if (!interacted) return
  track.play().catch(() => {})
}
export function music(settings, config) {
  const { tracks, active } = soundtrack(config)
  const path = tracks.find((t) => t.id === active)?.path
  const next = path ? new URL(path, location.href).href : ''
  enabled = !!next && !settings.musicOff
  track.volume = (settings.volume ?? 32) / 100
  if ((!enabled || next !== source) && track.hasAttribute('src')) {
    track.pause()
    track.removeAttribute('src')
    track.load()
  }
  source = next
  if (enabled) play()
}
addEventListener('online', () => {
  if (enabled && track.error) track.load()
  play()
})
function unlock() {
  interacted = true
  play()
}
for (const event of ['pointerdown', 'click', 'keydown', 'touchend'])
  addEventListener(event, unlock, { passive: true })
addEventListener('pageshow', play)
document.addEventListener('visibilitychange', () => (document.hidden ? track.pause() : play()))
