// A card's tier belongs to the individual copy, never to the artwork.
export const tiers = Object.freeze(
  [
    ['Common', '#c28857', 60, 1, 1],
    ['Uncommon', '#57db8e', 25, 5, 6],
    ['Rare', '#5eacff', 10, 25, 36],
    ['Epic', '#c186ff', 4, 125, 216],
    ['Legendary', '#ffd064', 1, 625, 1296],
    ['Holographic', '#b3f6ff', 0, 3125, 7776],
  ].map(([name, color, weight, recycle, points], order) =>
    Object.freeze({ id: name.toLowerCase(), name, color, weight, order, recycle, points }),
  ),
)
export const regular = Object.freeze(tiers.filter((t) => t.weight))
export const tier = (id) => tiers.find((t) => t.id === id)
export const higher = (id) => regular[tier(id)?.order + 1]
export const score = (s) => s.cards.reduce((n, x) => n + tier(x.variantId).points, 0)

// Map old published card definitions to the five regular ranks before discarding custom rules.
export function legacyRanks(d) {
  const ranks = d.rarities.slice().sort((a, b) => a.order - b.order)
  return Object.fromEntries(
    d.cards
      .filter((c) => c.rarityId)
      .map((c) => [
        c.id,
        regular[
          Math.min(
            4,
            Math.max(
              0,
              ranks.findIndex((r) => r.id === c.rarityId),
            ),
          )
        ].id,
      ]),
  )
}
export function normalize(d) {
  if (d.config.fixedTiers) return d
  const ranks = legacyRanks(d)
  const convert = (rows) => {
    for (const r of rows || []) if (r.type === 'card') r.variantId = ranks[r.cardId] || 'common'
  }
  for (const x of [...d.editions, ...d.achievements, ...d.events, ...d.codes]) {
    convert(x.rewards)
    for (const day of x.calendar || []) convert(day)
    if (['evolve', 'fusion'].includes(x.metric)) x.metric = 'upgrade'
    if (x.metric === 'rarity')
      x.filter =
        regular[
          Math.min(
            4,
            Math.max(
              0,
              d.rarities.findIndex((r) => r.id === x.filter),
            ),
          )
        ].id
    if (x.type === 'odds') x.type = 'special'
    delete x.rarity
  }
  for (const key of ['start', 'daily', 'streak']) convert(d.economy[key])
  for (const c of d.cards) Object.assign(c, { minimum: 'common', maximum: 'legendary' })
  for (const c of d.cards)
    for (const key of ['rarityId', 'availableVariants', 'isEvolution', 'stage', 'recycle'])
      delete c[key]
  for (const b of d.boosters) {
    for (const key of ['minimum', 'weights', 'variantWeights']) delete b[key]
    Object.assign(b, { special: false, bonus: 0 })
  }
  // Keep the empty files for v2 manifest compatibility.
  d.evolutions = []
  d.rarities = []
  d.variants = []
  delete d.config.showStage
  delete d.config.showRarity
  d.config.fixedTiers = 1
  return d
}
