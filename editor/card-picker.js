import { esc as h, icon, numberLabel } from './shared/ui.js'

const fold = (value) =>
  value.trim().toLocaleLowerCase('de').normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ß', 'ss')
const button = (action, text, attr = '') =>
  `<button type="button" data-find="${action}" ${attr}>${text}</button>`
const pageSize = 24
// Only the catalog survives a redraw. Booster and reward pickers stay independent.
const catalogFilter = {}
// Keep the stored selection separate from the filtered, paginated results.
export function cardPicker(k, selected = [], allowHolo = true) {
  const single = k === 'cardId',
    catalog = k === 'catalog'
  return `<div class="cardFinder" data-finder="${k}" ${single ? 'data-choices="cardId"' : ''} ${allowHolo ? '' : 'data-regular'}>
 ${single ? `<input type="hidden" data-part="cardId" value="${h(selected[0])}"><div class="currentCard"></div>` : catalog ? '' : `<div hidden class="pickedValues">${selected.map((id) => hiddenPick(k, id)).join('')}</div>`}
 <div class="findTools"><div class="findQuery">${icon('Search', 17)}<input type="search" ${catalog ? 'id="search"' : ''} aria-label="Karten suchen" placeholder="Kartenname, Nummer oder ID" autocomplete="off"></div>
 <div class="findTabs">${button('editions', 'Sets', 'aria-expanded="false"')}${button('categories', 'Kategorien', 'aria-expanded="false"')}
 ${button('reset', icon('RotateCcw', 16), 'title="Filter zurücksetzen" aria-label="Filter zurücksetzen"')}</div></div>
 <div class="findFilters" hidden></div>
 <div class="spread findInfo"><small aria-live="polite"></small>${catalog || single ? '' : button('selected', '', 'aria-pressed="false"')}</div>
 ${catalog ? '' : '<div class="findResults"></div>'}
 <p class="findEmpty" hidden>Keine passenden Karten. ${button('reset', 'Filter zurücksetzen')}</p>
 </div>`
}
function hiddenPick(k, id) {
  return `<input type="checkbox" checked data-many="${k}" value="${h(id)}">`
}

export function connectPickers(root, d, src, onSelect) {
  for (const el of root.querySelectorAll('[data-finder]:not([data-ready])')) {
    el.dataset.ready = 'true'
    const k = el.dataset.finder,
      catalog = k === 'catalog',
      single = k === 'cardId'
    const cards = d.cards.filter(
      (c) =>
        (!el.hasAttribute('data-regular') || c.minimum !== 'holographic') &&
        (catalog ||
          c.status !== 'archived' ||
          [...el.querySelectorAll('[data-many],[data-part=cardId]')].some((x) => x.value === c.id)),
    )
    const byId = new Map(cards.map((c) => [c.id, c]))
    const query = el.querySelector('input[type=search]'),
      result = el.querySelector('.findResults')
    const current = el.querySelector('[data-part=cardId]')
    if (single && !current.value && cards.length === 1) current.value = cards[0].id
    const picked = new Set(
      single
        ? current.value
          ? [current.value]
          : []
        : Array.from(el.querySelectorAll('[data-many]'), (x) => x.value),
    )
    const groups = { editions: d.editions, categories: [...d.categories] }
    if (cards.some((c) => !c.categoryIds.length))
      groups.categories.push({ id: '', name: 'Ohne Kategorie' })
    const sets = new Map(d.editions.map((e) => [e.id, e.name]))
    const names = { editions: 'Sets', categories: 'Kategorien' }
    const visible = {},
      panel = el.querySelector('.findFilters')
    const list = catalog ? [...root.querySelectorAll('.catalog article')] : []
    const find = (name) => el.querySelector('[data-find="' + name + '"]')
    const index = new Map(cards.map((c) => [c, fold(c.name + ' ' + c.id + ' ' + numberLabel(c))]))
    let active = '',
      onlyPicked = false,
      limit = pageSize
    function all(group) {
      visible[group] = new Set(groups[group].map((x) => x.id))
    }
    function filters(rebuild = true) {
      if (catalog) catalogFilter.active = active
      for (const group of Object.keys(groups)) {
        const tab = find(group),
          total = groups[group].length,
          n = visible[group].size
        if (catalog) catalogFilter[group] = n === total ? null : new Set(visible[group])
        tab.textContent = names[group] + (total === n ? '' : ' · ' + n + '/' + total)
        tab.classList.toggle('filtered', total !== n)
        tab.setAttribute('aria-expanded', String(active === group))
        tab.disabled = !total
      }
      panel.hidden = !active
      if (!active) return
      const entries = groups[active],
        enabled = visible[active]
      if (!rebuild) {
        panel.querySelector('small').textContent =
          'Sichtbar · ' + enabled.size + ' von ' + entries.length
        for (const box of panel.querySelectorAll('input')) box.checked = enabled.has(box.value)
        return
      }
      panel.innerHTML = `<div class="spread"><small>Sichtbar · ${enabled.size} von ${entries.length}</small><div>${button('all', 'Alle')}${button('none', 'Keine')}</div></div>
    <div class="facets">${entries.map((x) => `<div class="facet"><label><input type="checkbox" value="${h(x.id)}" ${enabled.has(x.id) ? 'checked' : ''}>${h(x.name)}</label>${button('only', 'Nur', 'data-id="' + h(x.id) + '" aria-label="Nur ' + h(x.name) + ' anzeigen"')}</div>`).join('')}</div>`
    }
    function tile(c) {
      return `<img loading="lazy" data-thumb="${h(c.id)}" alt=""><span><b>${h(c.name)}</b><small>${numberLabel(c)} · ${h(sets.get(c.editionId))}${c.status === 'archived' ? ' · Legacy (pausiert)' : ''}</small></span>`
    }
    function paint(reset = true) {
      const q = fold(query.value)
      const matching = (c) =>
        index.get(c).includes(q) &&
        visible.editions.has(c.editionId) &&
        (c.categoryIds.length ? c.categoryIds : ['']).some((id) => visible.categories.has(id)) &&
        (!onlyPicked || picked.has(c.id))
      const matches = cards.filter(matching)
      el.querySelector('.findInfo small').textContent =
        matches.length + ' von ' + cards.length + ' Karten'
      el.querySelector('.findEmpty').hidden = matches.length > 0
      if (catalog) {
        catalogFilter.query = query.value
        const ids = new Set(matches.map((c) => c.id))
        for (const row of list) row.hidden = !ids.has(row.dataset.card)
        return
      }
      if (single) {
        const chosen = byId.get(current.value)
        el.querySelector('.currentCard').innerHTML = chosen
          ? icon('Check', 17) + tile(chosen)
          : 'Karte auswählen'
      } else {
        const toggle = find('selected')
        toggle.textContent = onlyPicked ? 'Alle anzeigen' : 'Nur Auswahl · ' + picked.size
        toggle.setAttribute('aria-pressed', String(onlyPicked))
        toggle.disabled = !picked.size && !onlyPicked
        el.closest('details').querySelector('.pickCount').textContent = picked.size + ' gewählt'
      }
      if (reset) limit = pageSize
      const top = reset ? 0 : result.scrollTop
      result.innerHTML =
        matches
          .slice(0, limit)
          .map((c) =>
            button(
              'pick',
              tile(c) + (picked.has(c.id) ? icon('Check', 16) : ''),
              'data-id="' + h(c.id) + '" aria-pressed="' + picked.has(c.id) + '"',
            ),
          )
          .join('') +
        (matches.length > limit ? button('more', 'Weitere anzeigen · ' + (matches.length - limit)) : '')
      for (const img of el.querySelectorAll('[data-thumb]')) {
        img.src = src(byId.get(img.dataset.thumb).artwork)
      }
      result.scrollTop = top
    }
    function reset(saved = {}) {
      active = groups[saved.active]?.length ? saved.active : ''
      onlyPicked = false
      query.value = saved.query || ''
      for (const g of Object.keys(groups)) {
        all(g)
        if (saved[g]) visible[g] = new Set([...visible[g]].filter((id) => saved[g].has(id)))
      }
      filters()
      paint()
    }
    query.oninput = (e) => {
      e.stopPropagation()
      paint()
    }
    panel.oninput = (e) => {
      e.stopPropagation()
      const box = e.target
      if (box.checked) visible[active].add(box.value)
      else visible[active].delete(box.value)
      filters(false)
      paint()
    }
    el.onclick = (e) => {
      const target = e.target.closest('[data-find]')
      if (!target) return
      const { find: action, id } = target.dataset
      if (action === 'reset') return reset()
      if (action === 'pick') {
        if (single) {
          current.value = id
          picked.clear()
          picked.add(id)
          onSelect(el.closest('.parts'))
        } else {
          if (picked.has(id)) picked.delete(id)
          else picked.add(id)
          el.querySelector('.pickedValues').innerHTML = [...picked]
            .map((id) => hiddenPick(k, id))
            .join('')
        }
        paint(false)
        result.querySelector('[data-id="' + id + '"]')?.focus({ preventScroll: true })
        return
      }
      if (action === 'more') {
        limit += pageSize
        return paint(false)
      }
      if (action === 'selected') {
        onlyPicked = !onlyPicked
        return paint()
      }
      if (Object.hasOwn(groups, action)) {
        active = active === action ? '' : action
        return filters()
      }
      if (action === 'all') all(active)
      if (action === 'none') visible[active].clear()
      if (action === 'only') visible[active] = new Set([id])
      filters(false)
      paint()
    }
    reset(catalog ? catalogFilter : undefined)
  }
}
