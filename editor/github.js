import { encodeImage, decodeImage } from './shared/images.js'
import { check, assets, published, validPath } from './shared/rules.js'
import { readCatalog, serialize } from './shared/store.js'
const conflict = 'Repository geändert. Bitte lokale Sicherung erstellen und neu synchronisieren.'
function path(s) {
  check(
    typeof s === 'string' && s.split('/').every((x) => /^[\w.-]+$/.test(x) && x !== '.' && x !== '..'),
    'Repository-Pfad prüfen',
  )
  return s
}
export function github(cfg, token, request = fetch) {
  const api = 'https://api.github.com/repos/' + path(cfg.owner) + '/' + path(cfg.repo)
  const branch = path(cfg.branch),
    prefix = cfg.folder ? path(cfg.folder) + '/' : ''
  async function call(url, body, method = body ? 'POST' : 'GET') {
    const r = await request(api + url, {
      method,
      headers: {
        Authorization: 'Bearer ' + token,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      redirect: 'error',
      cache: 'no-store',
      body: body ? JSON.stringify(body) : undefined,
    })
    check(
      r.ok,
      [409, 422].includes(r.status)
        ? conflict
        : 'GitHub-Fehler ' + r.status + ' · Ziel, Berechtigungen und API-Limit prüfen.',
    )
    return r.json()
  }
  const head = async () => (await call('/git/ref/heads/' + branch)).object.sha
  const history = () =>
    call(
      '/commits?sha=' +
        encodeURIComponent(branch) +
        '&path=' +
        encodeURIComponent(prefix + 'data/manifest.json') +
        '&per_page=10',
    )
  async function treeAt(sha) {
    const root = (await call('/git/commits/' + sha)).tree.sha
    const result = await call('/git/trees/' + root + '?recursive=1')
    check(!result.truncated, 'Dateiliste unvollständig. Kleineres Repository verwenden.')
    const files = new Map(
      result.tree
        .filter((x) => x.type === 'blob' && x.path.startsWith(prefix))
        .map((x) => [x.path.slice(prefix.length), x.sha]),
    )
    return { root, files }
  }
  async function load(sha, known = []) {
    const { files } = await treeAt(sha)
    async function get(p) {
      const id = check(files.get(p), 'Datei fehlt im Repository: ' + p)
      return (await call('/git/blobs/' + id)).content.replace(/\s/g, '')
    }
    const catalog = await readCatalog(async (p) =>
      new TextDecoder().decode(Uint8Array.from(atob(await get(p)), (c) => c.charCodeAt(0))),
    )
    const media = {}
    for (const p of assets(catalog.data)) {
      check(files.has(p), 'Bild fehlt im Repository: ' + p)
      if (!known.includes(p)) media[p] = await decodeImage(p, atob(await get(p)))
    }
    return { ...catalog, media }
  }
  async function publish({ base, data, media, audio = {}, version, message }) {
    const safe = published(data)
    check((await head()) === base, conflict)
    const { root, files } = await treeAt(base)
    const json = await serialize(safe, version)
    const tree = Object.entries(json).map(([p, content]) => ({
      path: prefix + p,
      mode: '100644',
      type: 'blob',
      content,
    }))
    for (const p of assets(safe)) {
      if (files.has(p)) continue
      const src = media[p]
      check(validPath(p) && src?.startsWith('data:image/'), 'Bild fehlt: ' + p)
      const { sha } = await call('/git/blobs', { encoding: 'base64', content: btoa(encodeImage(src)) })
      tree.push({ path: prefix + p, mode: '100644', type: 'blob', sha })
    }
    for (const { path: p } of safe.config.music?.tracks || []) {
      if (files.has(p)) continue
      const content = audio[p]
      check(
        typeof content === 'string' && content.length > 0 && /^[a-zA-Z0-9+/]+=*$/.test(content),
        'Musik fehlt im Player-Repository · ' +
          p +
          ' · Datei im Studio auswählen oder vorher hochladen.',
      )
      const { sha } = await call('/git/blobs', { encoding: 'base64', content })
      tree.push({ path: prefix + p, mode: '100644', type: 'blob', sha })
      files.set(p, sha)
    }
    const obj = await call('/git/trees', { base_tree: root, tree })
    const commit = await call('/git/commits', { message, parents: [base], tree: obj.sha })
    check((await head()) === base, conflict)
    await call('/git/refs/heads/' + branch, { sha: commit.sha, force: false }, 'PATCH')
    check((await head()) === commit.sha, 'Commit erstellt, Branch-Stand bitte erneut prüfen.')
    return commit.sha
  }
  return { head, history, load, publish }
}
