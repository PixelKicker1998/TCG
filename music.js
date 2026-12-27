// Fetch the whole track once from the offline shell. A blob avoids media range requests.
const track = document.createElement('audio')
track.id = 'soundtrack'
track.loop = true
track.preload = 'auto'
document.body.append(track)
let enabled = false,
  loading
function play() {
  if (!enabled || document.hidden || !track.paused) return
  if (track.src)
    track.play().catch(() => {}) // Browsers may require another gesture.
  else if (!loading)
    loading = fetch('soundtrack.mp3')
      .then((r) => {
        if (!r.ok) throw Error()
        return r.arrayBuffer()
      })
      .then((bytes) => {
        track.src = URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' }))
        play()
      })
      .catch(() => {
        loading = null
      })
}
export function music(settings) {
  enabled = !settings.musicOff
  track.volume = (settings.volume ?? 32) / 100
  if (enabled) play()
  else track.pause()
}
for (const event of ['pointerdown', 'click', 'keydown', 'touchend', 'pageshow'])
  addEventListener(event, play, { passive: true })
document.addEventListener('visibilitychange', () => (document.hidden ? track.pause() : play()))
