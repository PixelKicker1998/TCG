import { $, btn as B, esc as h, show, icon, field } from './shared/ui.js'
import { check, hash, item, uid, validate } from './shared/rules.js'
import { soundtrack } from './shared/catalog.js'
import { dataUrl } from './media.js'

export function musicPage(config) {
  const { tracks, active } = soundtrack(config)
  return (
    '<div class="panel stack"><div class="spread"><h2>' +
    icon('Music') +
    ' Hintergrundmusik</h2>' +
    B('track:new', 'Titel hinzufügen', 'Plus', 'primary') +
    '</div><p>Ein Titel läuft in Dauerschleife. Die Auswahl gilt nach der Veröffentlichung für alle Spieler mit eingeschalteter Musik. Der Player streamt direkt von der Spielseite und benötigt dafür eine Verbindung.</p><div class="row">' +
    B(
      'track:off',
      active ? 'Musik ausschalten' : 'Musik ist aus',
      '',
      active ? '' : 'gold',
      active ? '' : 'disabled',
    ) +
    '</div></div><div class="catalog tracks">' +
    tracks
      .map(
        (t) =>
          '<article><div class="stack"><b>' +
          h(t.name) +
          '</b><small>' +
          h(t.path) +
          '</small></div><div class="row">' +
          (t.id === active
            ? '<b class="gold">' + icon('Check') + ' Aktiv</b>'
            : B('track:activate:' + t.id, 'Aktivieren', 'Music')) +
          B('track:edit:' + t.id, 'Bearbeiten', 'Pencil') +
          B('track:delete:' + t.id, 'Löschen', 'Trash2', 'danger') +
          '</div></article>',
      )
      .join('') +
    '</div>'
  )
}

export async function trackAction(action, id, state, save, button) {
  const next = structuredClone(state.data)
  const music = (next.config.music = structuredClone(soundtrack(next.config)))
  const audio = { ...state.audio }
  const track = id ? item(music.tracks, id) : { id: uid(), name: '', path: '' }
  if (action === 'new' || action === 'edit') {
    return show(
      '<div class="stack"><h2>' +
        (id ? 'Titel bearbeiten' : 'Titel hinzufügen') +
        '</h2>' +
        field(
          'Anzeigename',
          '<input id="trackName" maxlength="100" value="' +
            h(track.name) +
            '" placeholder="z. B. Winterfest">',
        ) +
        field(
          'Eigene Audiodatei',
          '<input type="file" id="trackFile" accept=".mp3,.m4a,.aac,.ogg,.opus,.flac">',
        ) +
        '<small>MP3 oder M4A empfohlen. Bis 25 MB je Datei. Der Upload ins Player-Repository erfolgt erst beim Veröffentlichen.</small>' +
        field(
          'Oder vorhandener Pfad im Player-Repository',
          '<input id="trackPath" placeholder="music/winter.mp3" value="' + h(track.path) + '">',
        ) +
        '<small>Relativ zur index.html des Players. Die Dateiauswahl hat Vorrang.</small>' +
        '<label><input id="trackActive" type="checkbox" ' +
        (track.id === music.active || !music.active ? 'checked' : '') +
        '> Als Hintergrundmusik aktivieren</label>' +
        '<div class="row">' +
        B('close', 'Abbrechen') +
        B('track:save:' + (id || ''), 'Speichern', 'Check', 'primary') +
        '</div></div>',
    )
  }
  if (action === 'delete') {
    if (
      !confirm(
        '„' +
          track.name +
          '“ aus der Musikauswahl entfernen? ' +
          (music.active === id ? 'Die Musik wird ausgeschaltet. ' : '') +
          'Bereits veröffentlichte Dateien bleiben im Repository.',
      )
    )
      return
    music.tracks = music.tracks.filter((t) => t.id !== id)
    if (music.active === id) music.active = ''
  }
  if (action === 'off') music.active = ''
  if (action === 'activate') music.active = id
  if (action === 'save') {
    button.disabled = true
    try {
      const file = $('#trackFile').files[0],
        active = $('#trackActive').checked
      track.name = $('#trackName').value.trim()
      track.path = $('#trackPath').value.trim()
      if (file) {
        check(file.size > 0 && file.size <= 25e6, 'Bitte eine Audiodatei bis 25 MB wählen.')
        const ext = file.name.split('.').at(-1).toLowerCase()
        const content = (await dataUrl(file)).split(',')[1]
        track.path = 'music/' + (await hash(content)).slice(0, 32) + '.' + ext
        audio[track.path] = content
      }
      if (!id) music.tracks.push(track)
      if (active) music.active = track.id
      else if (music.active === track.id) music.active = ''
    } finally {
      button.disabled = false
    }
  }
  validate(next)
  for (const key of Object.keys(audio)) if (!music.tracks.some((t) => t.path === key)) delete audio[key]
  state.audio = audio
  state.data = next
  return save('Musikauswahl gespeichert')
}
