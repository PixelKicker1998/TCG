export const formats = {
  cards: {
    title: 'Karte',
    folder: 'karten',
    width: 1128,
    height: 1600,
    ratio: '141:200',
    icon: 'Layers',
    example: 'Eine Alchemistin prüft eine leuchtende Perle mit einem silbernen Zahnspiegel.',
    safe: '8 % Rand freihalten. Im unteren Viertel stehen später Name und Seltenheit.',
    direction:
      'Male eine randfüllende Sammelkartenillustration. Eine dominante Figur, Kreatur oder ein einzelnes Artefakt mit unverwechselbarer Silhouette. Gesicht oder Blickfang leicht oberhalb der Mitte, vor einem ruhigeren, atmosphärischen Hintergrund. Den Hintergrund bis an alle Kanten führen. Im unteren Viertel nur ruhige dunkle Flächen. Wichtige Details mindestens 8 % von den Rändern entfernt halten. Keine fertige Karte, kein Rahmen, keine Seltenheit, kein Hologramm.',
  },
  boosters: {
    title: 'Booster',
    folder: 'booster',
    width: 944,
    height: 1600,
    ratio: '59:100',
    icon: 'Package',
    example: 'Sternenwarte der Akademie, Saphirfolie mit goldener Kompassrose.',
    safe: 'Die oberen 15 % reißen ab. Unten 8 % für die Siegelnaht einplanen.',
    direction:
      'Zeige genau eine ungeöffnete, rechteckige Boosterverpackung, aufrecht und frontal ohne Perspektivverzerrung. Die Folie füllt die gesamte Bildfläche. Feine Falten, schmale Glanzlichter und geriffelte horizontale Siegelnähte. In der Mitte ein geprägtes goldenes Wappen mit geflügeltem Backenzahn, eingefasst von filigranen Sternlinien. Das Editionsthema prägt das Ornament und die Folienfarbe. Oben 15 % und unten 8 % frei von wichtigen Details halten. Keine Umgebung, kein Außenrand, keine Hände, keine weiteren Packs oder Karten.',
  },
  events: {
    title: 'Event',
    folder: 'events',
    width: 1536,
    height: 512,
    ratio: '3:1',
    icon: 'CalendarDays',
    example: 'Zur Nacht der Kometen öffnet sich ein goldenes Portal über dem Akademiehof.',
    safe: 'Die Handlung in den mittleren 60 % der Breite und Höhe halten.',
    direction:
      'Male ein randfüllendes Eventpanorama. Erzähle das Ereignis in einem klaren Augenblick mit einem zentralen Blickfang, gestaffelten Silhouetten und atmosphärischer Tiefe. Alle wichtigen Motive in den mittleren 60 % der Bildbreite und Bildhöhe halten. Seitlich darf die Landschaft auslaufen. Für einen niedrigen mobilen Banner auch als kleine Vorschau klar lesbar. Keine Plakatschrift, keine Datumsangaben, keine Schaltflächen.',
  },
}

export function artPrompt(key, subject) {
  const f = formats[key]
  return [
    'Erstelle ein einzelnes ' +
      { cards: 'Kartenmotiv', boosters: 'Boosterbild', events: 'Eventbanner' }[key] +
      ' für Dentara im Format ' +
      f.ratio +
      ' (' +
      f.width +
      ' × ' +
      f.height +
      ' px).',
    'Motiv – ' + (subject.trim() || f.example),
    'Welt einer magischen Zahnakademie. ' +
      (key === 'boosters'
        ? 'Hochwertiges, realistisch beleuchtetes 3D-Produktrendering.'
        : 'Handgemalte, detailreiche Fantasy-Illustration mit sichtbarer Pinselstruktur und räumlicher Lichtführung.') +
      ' Tiefe mitternachtsblaue Schatten, violettes Umgebungslicht und wenige warmgoldene Akzente. Klare Hell-Dunkel-Trennung, dezente Sternenmagie und ein passendes Detail aus der Zahnheilkunde.',
    f.direction,
    'Keine Schrift, Buchstaben, Zahlen, Wasserzeichen oder Benutzeroberfläche. PNG in sRGB.',
  ].join('\n\n')
}
export function projectPrompt(key, subject) {
  const f = formats[key]
  return (
    artPrompt(key, subject) +
    '\n\nSpeichere das fertige Bild im Dentara-Projekt unter ' +
    f.folder +
    '/ gemäß ARTWORK.md. Vergib einen kurzen Motivnamen, erhalte bestehende Versionen und verlinke die neue Datei.'
  )
}
