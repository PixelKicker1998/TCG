import { update } from './shared/store.js'
// Keep the encrypted credential separate from draft data and private Studio backups.
export async function remember(db, token) {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
    'encrypt',
    'decrypt',
  ])
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(token),
  )
  await update(db, 'vault', () => ({ key, iv, ciphertext }))
}
export async function unlock(db) {
  const box = await update(db, 'vault')
  if (!box) return ''
  const bytes = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.iv }, box.key, box.ciphertext)
  return new TextDecoder().decode(bytes)
}
export const forget = (db) => update(db, 'vault', () => null)
