import { item, ordered } from './rules.js'
import { btn, esc, face, numberLabel } from './ui.js'

// Lay out families in dependency order. Additional ingredients can belong to
// another family, so list them in recipes below the family overview.
export function trees(
  d,
  { known = () => true, possible = () => false, link, src, recipes = d.evolutions },
) {
  const all = ordered(d)
  const families = new Set(recipes.map((r) => item(d.cards, r.resultCardId).family || 'Weitere'))
  return [...families]
    .map((family) => {
      const rules = recipes.filter(
        (r) => (item(d.cards, r.resultCardId).family || 'Weitere') === family,
      )
      const ids = new Set(rules.flatMap((r) => [r.resultCardId, ...r.ingredients.map((i) => i.cardId)]))
      const nodes = all.filter((c) => ids.has(c.id)),
        pos = new Map(),
        layers = []
      for (const c of nodes) {
        const inputs = rules
          .filter((r) => r.resultCardId === c.id)
          .flatMap((r) => r.ingredients.map((i) => pos.get(i.cardId)))
        const layer = inputs.length ? Math.max(...inputs.map((p) => p.layer)) + 1 : 0
        const point = { layer, inputs, c }
        pos.set(c.id, point)
        ;(layers[layer] ??= []).push(point)
      }
      const width = layers.length * 152 - 36,
        height = Math.max(...layers.map((l) => l.length)) * 160
      let edges = '',
        cards = ''
      for (const layer of layers)
        for (const [i, p] of layer.entries()) {
          p.x = 58 + p.layer * 152
          p.y = ((i + 0.5) * height) / layer.length
          const ok = rules.some((r) => r.resultCardId === p.c.id && possible(r))
          for (const a of p.inputs) {
            const start = a.x + 46,
              stop = p.x - 46,
              mid = (start + stop) / 2
            edges +=
              '<path d="M' +
              start +
              ' ' +
              a.y +
              ' C' +
              mid +
              ' ' +
              a.y +
              ' ' +
              mid +
              ' ' +
              p.y +
              ' ' +
              stop +
              ' ' +
              p.y +
              '" stroke="' +
              (ok ? '#ffcd72' : '#697a98') +
              '" stroke-width="2" fill="none"/>'
          }
          const act = link(p.c, rules)
          cards +=
            '<div class="node ' +
            (ok ? 'ready' : '') +
            '" style="left:' +
            (p.x - 46) +
            'px;top:' +
            (p.y - 65) +
            'px">' +
            btn(
              act,
              face(d, p.c, null, known(p.c.id), src),
              '',
              'tile',
              'aria-label="' +
                esc(known(p.c.id) ? p.c.name : numberLabel(p.c)) +
                '" ' +
                (act ? '' : 'disabled'),
            ) +
            '</div>'
        }
      return (
        '<details><summary>' +
        esc(family) +
        '</summary><div class="treeScroll"><div class="tree" style="width:' +
        width +
        'px;height:' +
        height +
        'px"><svg width="' +
        width +
        '" height="' +
        height +
        '" aria-hidden="true">' +
        edges +
        '</svg>' +
        cards +
        '</div></div></details>'
      )
    })
    .join('')
}
