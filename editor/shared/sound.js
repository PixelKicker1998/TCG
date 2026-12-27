let context,
  foil,
  muted = false,
  loading
export function mute(value) {
  muted = value
  if (muted && context?.state === 'running') context.suspend().catch(() => {})
}
function unlock() {
  if (muted) return
  try {
    context ??= new AudioContext()
    if (context.state === 'suspended') context.resume().catch(() => {})
    loading ??= fetch('shared/foil.wav')
      .then((r) => r.arrayBuffer())
      .then((b) => context.decodeAudioData(b))
      .then((buffer) => (foil = buffer))
      .catch(() => {
        loading = null
      })
  } catch {
    /* Sound is optional on devices without Web Audio. */
  }
}
export function sound(kind) {
  if (muted || !context) return
  const ctx = context,
    now = ctx.currentTime
  const gain = (source, vol, at, duration) => {
    const g = ctx.createGain(),
      t = now + at
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    source.connect(g).connect(ctx.destination)
    source.start(t)
    source.stop(t + duration)
  }
  const tone = (freq, end, vol, duration, at = 0) => {
    let o = ctx.createOscillator()
    o.frequency.setValueAtTime(freq, now + at)
    o.frequency.exponentialRampToValueAtTime(end, now + at + duration)
    gain(o, vol, at, duration)
  }
  if (kind === 'foil' && foil) {
    let f = ctx.createBufferSource(),
      g = ctx.createGain()
    f.buffer = foil
    g.gain.value = 0.5
    f.connect(g).connect(ctx.destination)
    f.start()
    return
  }
  if (kind === 'tap') {
    tone(930, 350, 0.055, 0.065)
    tone(300, 130, 0.07, 0.07)
  }
  if (kind === 'card') {
    tone(420, 930, 0.045, 0.18)
    tone(1500, 1750, 0.018, 0.12, 0.03)
  }
  if (kind === 'burst' || kind === 'reward') {
    tone(190, 55, 0.16, 0.46)
    tone(1350, 1410, 0.045, 0.75, 0.03)
    tone(2520, 2550, 0.024, 0.9, 0.085)
  }
  if (kind === 'rise') {
    tone(160, 840, 0.065, 0.51)
    tone(410, 1630, 0.032, 0.47, 0.06)
  }
}
export function installSfx() {
  document.addEventListener('pointerdown', unlock, { passive: true })
  document.addEventListener('keydown', unlock)
  document.addEventListener(
    'click',
    (e) => {
      if (e.target.closest('button:enabled')) {
        unlock()
        sound('tap')
      }
    },
    true,
  )
}
