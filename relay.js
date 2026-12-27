// Optional encrypted HTTPS transport. PeerJS conveys only the ephemeral
// public keys. The lobby number never serves as a path or encryption key.
const { subtle } = crypto
const curve = { name: 'ECDH', namedCurve: 'P-256' }
const encoder = new TextEncoder()
const decoder = new TextDecoder()
const bytes = (string) => Uint8Array.from(atob(string), (x) => x.charCodeAt(0))
const hex = (data) => Array.from(new Uint8Array(data), (x) => x.toString(16).padStart(2, '0')).join('')

export async function identity() {
  const pair = await subtle.generateKey(curve, false, ['deriveBits'])
  const raw = await subtle.exportKey('raw', pair.publicKey)
  return { privateKey: pair.privateKey, publicKey: btoa(String.fromCharCode(...new Uint8Array(raw))) }
}
export const validPublicKey = (key) => typeof key === 'string' && /^[A-Za-z0-9+/]{87}=$/.test(key)

async function keys(local, remote, request) {
  if (!validPublicKey(remote) || remote === local.publicKey)
    throw Error('Ungültiger Verbindungsschlüssel')
  const publicKey = await subtle.importKey('raw', bytes(remote), curve, false, [])
  const shared = await subtle.deriveBits({ name: 'ECDH', public: publicKey }, local.privateKey, 256)
  const material = await subtle.importKey('raw', shared, 'HKDF', false, ['deriveKey', 'deriveBits'])
  const params = (label) => ({
    name: 'HKDF',
    hash: 'SHA-256',
    salt: encoder.encode(request),
    info: encoder.encode('dentara-v1/' + label),
  })
  const room = hex(await subtle.deriveBits(params('room'), material, 256))
  const key = await subtle.deriveKey(
    params('messages'),
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
  return { key, room }
}

export function relay({ local, remote, request, host, ready, receive, failed }) {
  let key,
    room,
    outgoing = 0,
    incoming = 0,
    writing = false,
    heartbeat,
    finishing = false
  const outbox = []
  const stop = new AbortController()
  const transport = { open: false, relay: true, close, send, finish }
  function close() {
    transport.open = false
    clearInterval(heartbeat)
    stop.abort()
  }
  function lost() {
    if (stop.signal.aborted) return
    close()
    failed()
  }
  // One non-reusable path per direction and sequence number. Never retry
  // a partially delivered action. The existing trade journal handles recovery.
  async function path(fromHost, n) {
    const tag = encoder.encode(room + '/' + (fromHost ? 'host' : 'guest') + '/' + n)
    return 'https://ppng.io/' + hex(await subtle.digest('SHA-256', tag))
  }
  async function transfer(url, body) {
    const ctl = new AbortController()
    const abort = () => ctl.abort()
    stop.signal.throwIfAborted()
    stop.signal.addEventListener('abort', abort, { once: true })
    const timeout = setTimeout(abort, body ? 20000 : 45000)
    try {
      const response = await fetch(url, {
        method: body ? 'POST' : 'GET',
        body,
        signal: ctl.signal,
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
      })
      if (!response.ok || !response.body) throw Error()
      const stream = response.body.getReader()
      const parts = []
      let size = 0
      while (true) {
        const { value, done } = await stream.read()
        if (done) break
        size += value.length
        if (size > 1048576) {
          ctl.abort()
          throw Error()
        }
        parts.push(value)
      }
      return new Uint8Array(await new Blob(parts).arrayBuffer())
    } finally {
      clearTimeout(timeout)
      stop.signal.removeEventListener('abort', abort)
    }
  }
  const cipher = (url, iv) => ({ name: 'AES-GCM', iv, additionalData: encoder.encode(url) })
  async function write(msg) {
    const url = await path(host, outgoing++)
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const data = await subtle.encrypt(cipher(url, iv), key, encoder.encode(JSON.stringify(msg)))
    const packet = new Uint8Array(12 + data.byteLength)
    packet.set(iv)
    packet.set(new Uint8Array(data), 12)
    await transfer(url, packet)
  }
  async function read() {
    const url = await path(!host, incoming++)
    const packet = await transfer(url)
    const raw = await subtle.decrypt(cipher(url, packet.slice(0, 12)), key, packet.slice(12))
    return JSON.parse(decoder.decode(raw))
  }
  // Keep the journal's message order and combine adjacent changes into
  // a single transfer, e.g. profile and acknowledgement.
  async function drain() {
    if (writing) return
    writing = true
    try {
      while (outbox.length && transport.open) {
        await new Promise((resolve) => setTimeout(resolve, 35))
        if (transport.open) await write(outbox.splice(0, 32))
      }
    } catch {
      lost()
    } finally {
      writing = false
      if (finishing) close()
    }
  }
  function finish() {
    finishing = true
    clearInterval(heartbeat)
    if (!writing) close()
  }
  function send(msg) {
    if (!transport.open || finishing) throw Error('Relay getrennt.')
    outbox.push(msg)
    drain()
  }
  async function start() {
    ;({ key, room } = await keys(local, remote, request))
    const [, reply] = await Promise.all([write('ready'), read()])
    if (reply !== 'ready') throw Error()
    if (stop.signal.aborted) return
    transport.open = true
    ready()
    let last = outgoing
    heartbeat = setInterval(() => {
      if (last === outgoing) send('ping')
      last = outgoing
    }, 15000)
    while (transport.open) {
      const batch = await read()
      if (!transport.open || finishing) return
      if (!Array.isArray(batch) || !batch.length || batch.length > 32) throw Error()
      for (const msg of batch) if (msg !== 'ping') receive(msg)
    }
  }
  start().catch(lost)
  return transport
}
