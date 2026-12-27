// One quadrant of each metalwork pattern. Mirror the die into the four corners.
const dies = {
  common:
    '<path d="M5 42V14Q5 5 14 5H42L31 12H20L12 20V31Z"/><circle cx="13" cy="13" r="3" fill="white"/>',
  uncommon:
    '<path d="M6 67Q7 17 58 7Q15 6 6 42ZM12 25Q10 10 29 10Q24 22 12 25ZM24 23Q40 9 51 15Q42 24 24 23ZM20 26Q8 38 14 54Q26 38 20 26Z"/>',
  rare: '<path d="M5 70V12L12 5H70L43 14H23L14 23V43ZM18 39L39 18L32 32Z"/><path d="M9 10L28 12L19 19L12 28Z" fill="white"/><path d="M11 11L19 19L12 28Z" fill="currentColor"/>',
  epic: '<path d="M6 82Q25 37 10 21Q19 27 31 16Q40 10 70 7Q22 1 11 11Q1 23 6 82ZM22 59Q14 37 33 33Q26 30 25 24Q39 27 49 15Q45 33 35 37Q22 41 22 59Z"/><path d="M14 11L22 18L17 29L10 19Z" fill="white"/><circle cx="13" cy="64" r="2"/>',
  legendary:
    '<path d="M5 95Q25 50 14 23Q26 20 47 15L88 6H14Q5 7 5 16ZM21 49Q41 35 31 22L50 17Q43 30 55 27L72 14Q67 38 45 32Q28 27 21 49ZM14 78Q17 53 37 43Q19 66 14 78Z"/><circle cx="17" cy="17" r="7"/><path d="M17 10L22 17L17 24L12 17Z" fill="white"/><path d="M13 46Q28 21 14 22Z"/>',
  holographic:
    '<path d="M4 93L13 69L8 49L26 26L49 8L69 13L93 4H14L4 14Z"/><path d="M9 16L16 9L34 11L42 18L18 42L11 34Z" fill="#ecffff"/><path d="M9 16L23 22L34 11L29 28L18 42L23 22L11 34Z" fill="#6092ce"/><path d="M16 9L23 22L34 11M42 18L23 22L18 42" stroke="#fff" fill="none"/><path d="M13 49L18 59L13 69L8 59ZM49 13L59 18L69 13L59 8Z" fill="#efffff"/>',
}
const crests = {
  common: 'M79 5H121L100 10Z',
  uncommon: 'M65 6Q92 6 100 19Q108 6 135 6Q111 2 100 9Q89 2 65 6Z',
  rare: 'M54 5H146L116 11L100 21L84 11Z',
  epic: 'M51 5Q74 20 85 12L100 24L115 12Q126 20 149 5L110 7L100 13L90 7Z',
  legendary: 'M45 5Q65 15 79 12L91 21H109L121 12Q135 15 155 5L115 6L108 14L100 3L92 14L85 6Z',
  holographic: 'M40 5L69 12L80 8L100 25L120 8L131 12L160 5Z',
}
export function frame(id) {
  const corner = dies[id]
  return `<svg class="metal" viewBox="0 0 200 284" preserveAspectRatio="none" aria-hidden="true" fill="currentColor" stroke="var(--shine)" stroke-width=".75">
 <rect x="4" y="4" width="192" height="276" rx="11" fill="none" stroke-width="6" stroke="currentColor"/>
 <rect x="7" y="7" width="186" height="270" rx="8" fill="none"/>
 <rect x="2" y="2" width="196" height="280" rx="12" fill="none"/>
 ${corner}<g transform="translate(200 0) scale(-1 1)">${corner}</g>
 <g transform="translate(0 284) scale(.74 -.78)">${corner}</g><g transform="translate(200 284) scale(-.74 -.78)">${corner}</g>
 <path d="${crests[id]}"/>
 ${['rare', 'epic', 'legendary', 'holographic'].includes(id) ? '<path d="M100 6L106 12L100 18L94 12Z" fill="var(--shine)"/><path d="M100 6V18L94 12Z"/><path d="M5 122L12 142L5 162L1 142ZM195 122L188 142L195 162L199 142Z"/>' : ''}
 </svg>`
}
