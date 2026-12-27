import { keys, check, validate, hash, assets } from './rules.js'
export function openDB(role) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('dentara-' + role + '-' + new URL('.', location.href).pathname, 2)
    req.onupgradeneeded = () => {
      for (const n of ['state', 'catalog'])
        if (!req.result.objectStoreNames.contains(n)) req.result.createObjectStore(n)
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
      schemaVersion: 1,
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
  check(m.schemaVersion === 1 && Number.isSafeInteger(m.contentVersion), 'Manifest ungültig.')
  if (last && m.contentVersion <= last.version) return last
  const data = {}
  await Promise.all(
    keys.map(async (k) => {
      let text = await read('data/' + k + '.json')
      check((await hash(text)) === m.hashes[k], 'Prüfsumme ungültig: ' + k)
      data[k] = JSON.parse(text)
    }),
  )
  validate(data)
  if (last)
    for (const c of last.data.cards) {
      const next = data.cards.find((row) => row.id === c.id)
      check(
        next && c.availableVariants.every((v) => next.availableVariants.includes(v)),
        'Kartenvariante fehlt: ' + c.name,
      )
    }
  if (last)
    for (const k of ['cards', 'boosters', 'variants'])
      for (const x of last.data[k])
        check(
          data[k].some((y) => y.id === x.id),
          'Dauerhafte ID fehlt: ' + x.id,
        )
  return { data, version: m.contentVersion }
}
export async function load(db) {
  const old = await update(db, 'catalog')
  try {
    const get = async (p) => {
      let r = await fetch(p, { cache: 'no-store', signal: AbortSignal.timeout(10000) })
      check(r.ok, 'Datei fehlt: ' + p)
      return r
    }
    const next = await readCatalog(async (p) => (await get(p)).text(), old)
    if (next === old) return next
    const paths = [...assets(next.data), 'assets/sky.webp', 'assets/packs.webp']
    const cache = await caches.open('media-' + location.pathname.replace(/index.html$/, ''))
    const worker = async () => {
      while (paths.length) {
        let p = paths.pop()
        if (await cache.match(p)) continue
        let r = await get(p)
        const image = await createImageBitmap(await r.clone().blob())
        image.close()
        await cache.put(p, r)
      }
    }
    await Promise.all(Array.from({ length: 5 }, worker))
    return await update(db, 'catalog', (current) => (current?.version > next.version ? current : next))
  } catch (e) {
    if (old) return { ...old, warning: e.message }
    throw e
  }
}
