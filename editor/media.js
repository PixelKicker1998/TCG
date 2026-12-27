import { check, hash } from './shared/rules.js'
import { $, field, btn as B, show } from './shared/ui.js'
export function dataUrl(file) {
  return new Promise((ok, no) => {
    const reader = new FileReader()
    reader.onload = () => ok(reader.result)
    reader.onerror = no
    reader.readAsDataURL(file)
  })
}
export async function encode(source, max, settings) {
  check(max >= 128 && max <= 4096, 'Auflösung zwischen 128 und 4096 Pixeln einstellen.')
  const img = new Image()
  img.src = source
  await img.decode()
  const canvas = document.createElement('canvas'),
    ratio = settings?.ratio || img.width / img.height
  const w = Math.min(img.width, img.height * ratio) / (settings?.zoom || 1),
    h = w / ratio
  const scale = Math.min(1, max / Math.max(w, h))
  canvas.width = Math.max(1, w * scale)
  canvas.height = Math.max(1, h * scale)
  canvas
    .getContext('2d')
    .drawImage(
      img,
      (img.width - w) * (settings?.x ?? 0.5),
      (img.height - h) * (settings?.y ?? 0.5),
      w,
      h,
      0,
      0,
      canvas.width,
      canvas.height,
    )
  const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
  let alpha = false
  for (let i = 3; i < pixels.length; i += 4) {
    if (pixels[i] !== 255) {
      alpha = true
      break
    }
  }
  const blob = await new Promise((ok) => canvas.toBlob(ok, alpha ? 'image/png' : 'image/jpeg', 0.92))
  check(blob, 'Bild kann nicht konvertiert werden.')
  const data = await dataUrl(blob),
    path = 'assets/' + (await hash(data)).slice(0, 32) + '.dta'
  return { data, path, size: Math.ceil(blob.size / 1024) }
}
export async function upload(files, max, media) {
  let rows = []
  for (const file of files) {
    check(['image/webp', 'image/jpeg', 'image/png'].includes(file.type), 'Nur JPEG, PNG oder WebP.')
    let row = await encode(await dataUrl(file), max)
    media[row.path] = row.data
    rows.push(row)
  }
  return rows
}
export function crop(src, max, save) {
  show(
    '<div class="stack"><h2>Bildausschnitt</h2><img id="crop" alt="Vorschau">' +
      field(
        'Format',
        '<select id="ratio"><option value="0.705">Karte · 141:200</option><option value="0.59">Booster · 59:100</option><option value="1">Quadrat</option><option value="3">Eventbanner · 3:1</option><option value="0">Originalformat</option></select>',
      ) +
      ['Zoom', 'Horizontal', 'Vertikal']
        .map((k, i) =>
          field(
            k,
            '<input id="pos' +
              i +
              '" type="range" min="' +
              (i ? 0 : 100) +
              '" max="' +
              (i ? 100 : 350) +
              '" value="' +
              (i ? 50 : 100) +
              '">',
          ),
        )
        .join('') +
      '<small id="size"></small>' +
      B('cropDone', 'Als neues Bild speichern', 'Save', 'primary') +
      '</div>',
  )
  let seq = 0,
    last
  const paint = async () => {
    const n = ++seq
    const row = await encode(src, max, {
      ratio: Number($('#ratio').value),
      zoom: $('#pos0').value / 100,
      x: $('#pos1').value / 100,
      y: $('#pos2').value / 100,
    })
    if (n === seq) {
      last = row
      $('#crop').src = row.data
      $('#size').textContent = row.size + ' KB'
    }
  }
  for (const x of document.querySelectorAll('dialog input,dialog select')) x.oninput = paint
  $('[data-act=cropDone]').onclick = async () => {
    await paint()
    await save(last)
  }
  return paint()
}
