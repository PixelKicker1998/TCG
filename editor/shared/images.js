import { check, hash } from './rules.js'
const header = 'DENTARA/1\n'
const media = new Map()
export const theme = ['shared/sky.dta', 'shared/packs.dta', 'shared/foil.dta']
export const imageURL = (path) => media.get(path) || ''
export function encodeImage(data) {
  check(
    typeof data === 'string' && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(data),
    'Ungültige Bilddaten.',
  )
  return header + data
}
export async function decodeImage(path, text) {
  check(text.startsWith(header), 'Unbekannte Bildcodierung.')
  const data = text.slice(header.length)
  encodeImage(data)
  if (path.startsWith('assets/'))
    check(path === 'assets/' + (await hash(data)).slice(0, 32) + '.dta', 'Bildprüfsumme fehlerhaft.')
  return data
}
export async function prepareImage(path, response) {
  const data = await decodeImage(path, await response.text())
  const [prefix, body] = data.split(',')
  const bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0))
  const url = URL.createObjectURL(new Blob([bytes], { type: prefix.slice(5, -7) }))
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    if (media.has(path)) URL.revokeObjectURL(media.get(path))
    media.set(path, url)
    if (path === theme[0]) document.documentElement.style.setProperty('--sky', 'url("' + url + '")')
  } catch (e) {
    URL.revokeObjectURL(url)
    throw e
  }
}
