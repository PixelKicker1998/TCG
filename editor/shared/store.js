import { checkContinuity } from './catalog.js'
import { normalize, legacyRanks } from './tiers.js'
import { theme, prepareImage, imageURL } from './images.js'
import { keys, check, validate, hash, assets } from './rules.js'
export function openDB(role) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('dentara-' + role + '-' + new URL('.', location.href).pathname, 3)
    req.onupgradeneeded = (event) => {
      for (const n of ['state', 'catalog', 'previous', ...(role === 'editor' ? ['vault'] : [])])
        if (!req.result.objectStoreNames.contains(n)) req.result.createObjectStore(n)
      // A one-time boundary between the pre-release catalog and the empty production catalog.
      // Never discard earlier profiles or custom Studio work.
      if (event.oldVersion > 0 && event.oldVersion < 3) {
        const tx = req.transaction
        for (const name of ['state', 'catalog']) {
          const table = tx.objectStore(name),
            old = table.get('current')
          old.onsuccess = () => {
            if (old.result) {
              tx.objectStore('previous').put(old.result, name)
              table.delete('current')
            }
          }
        }
      }
    }
    req.onsuccess = () => {
      const db = req.result
      db.onversionchange = () => db.close()
      resolve(db)
    }
    req.onerror = () => reject(req.error)
  })
}
// Read, verify the revision, mutate and write in the same synchronous IDB callback.
export function update(db, store, fn) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, fn ? 'readwrite' : 'readonly'),
      table = tx.objectStore(store),
      req = table.get('current')
    let value
    req.onsuccess = () => {
      try {
        value = fn ? fn(req.result) : req.result
        if (fn) table.put(value, 'current')
      } catch (e) {
        reject(e)
        tx.abort()
      }
    }
    tx.oncomplete = () => resolve(value)
    tx.onabort = () => reject(tx.error || Error('Speichern fehlgeschlagen'))
  })
}
export function commit(db, revision, change) {
  return update(db, 'state', (current) => {
    check(current?.revision === revision, 'Stand wurde inzwischen geändert. Bitte neu laden.')
    return { ...change(current), revision: revision + 1 }
  })
}
export async function serialize(d, version) {
  let files = {},
    manifest = {
      schemaVersion: 2,
      contentVersion: version,
      updatedAt: new Date().toISOString(),
      hashes: {},
    }
  for (const k of keys) {
    let text = JSON.stringify(d[k], null, 2)
    files['data/' + k + '.json'] = text
    manifest.hashes[k] = await hash(text)
  }
  files['data/manifest.json'] = JSON.stringify(manifest, null, 2)
  return files
}
export async function readCatalog(read, last) {
  const m = JSON.parse(await read('data/manifest.json'))
  check(
    m.schemaVersion === 2 && Number.isSafeInteger(m.contentVersion),
    'Katalog nicht kompatibel. Zuerst die aktuelle Spieler-App bereitstellen.',
  )
  if (last && m.contentVersion <= last.version) return last
  const data = {}
  await Promise.all(
    keys.map(async (k) => {
      let text = await read('data/' + k + '.json')
      check((await hash(text)) === m.hashes[k], 'Prüfsumme ungültig: ' + k)
      data[k] = JSON.parse(text)
    }),
  )
  const ranks = last?.ranks || legacyRanks(last?.data || data)
  validate(normalize(data))
  if (last) checkContinuity(last.data, data)
  return { data, ranks, version: m.contentVersion }
}
export async function load(db, player = false) {
  const state = player ? await update(db, 'state') : undefined
  const pending = Object.values(state?.trades || {}).filter((x) =>
    ['prepared', 'committed'].includes(x.status),
  )
  const owned = new Set(
    [...(state?.cards || []), ...pending.flatMap((t) => t.incoming)].map((c) => c.cardId),
  )
  const artwork = (data) =>
    assets(
      player
        ? { ...data, cards: data.cards.filter((c) => c.status === 'published' || owned.has(c.id)) }
        : data,
    )
  const old = await update(db, 'catalog')
  if (old) {
    old.ranks ??= legacyRanks(old.data)
    normalize(old.data)
  }
  async function get(p) {
    const r = await fetch(p, { cache: 'no-store', signal: AbortSignal.timeout(10000) })
    check(r.ok, 'Datei fehlt: ' + p)
    return r
  }
  const cache = await caches.open('media-v2-' + new URL('.', location.href).pathname)
  async function images(paths) {
    const worker = async () => {
      while (paths.length) {
        const p = paths.pop()
        if (imageURL(p)) continue
        const hit = await cache.match(p)
        if (hit) {
          try {
            await prepareImage(p, hit)
            continue
          } catch {
            await cache.delete(p)
          }
        }
        const r = await get(p)
        await prepareImage(p, r.clone())
        await cache.put(p, r)
      }
    }
    await Promise.all(Array.from({ length: 4 }, worker))
  }
  await images([...theme])
  try {
    const next = await readCatalog(async (p) => (await get(p)).text(), old)
    if (next !== old && old) {
      if (pending.length)
        check(
          !pending.some((t) =>
            [...t.incoming, ...state.cards.filter((c) => t.out.includes(c.instanceId))].some(
              (c) => !next.data.cards.some((x) => x.id === c.cardId),
            ),
          ),
          'Offenen Tausch zuerst abschließen.',
        )
    }
    await images(artwork(next.data))
    if (next === old) return next
    const result = await update(db, 'catalog', (current) =>
      current?.version > next.version ? current : next,
    )
    if (result.version !== next.version) await images(artwork(result.data))
    return result
  } catch (e) {
    if (!old) throw e
    await images(artwork(old.data))
    return { ...old, warning: e.message }
  }
}
