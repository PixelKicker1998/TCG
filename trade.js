import './peer.min.js'
import { tier, score } from './shared/tiers.js'
import { imageURL } from './shared/images.js'
import { show, num, icon } from './shared/ui.js'
import { uid, check, item, random } from './shared/rules.js'
import { free, copies, validCard } from './shared/game.js'
import { btn as B, esc as h, toast, $, face, options } from './shared/ui.js'

export function trade({ get, render, run }) {
  let peer,
    conn,
    host,
    lobby,
    status = '',
    partner,
    me,
    other,
    tx,
    myYes,
    theirYes,
    ours,
    theirs,
    sharing,
    filter = '',
    timer,
    serial = Promise.resolve()
  const seen = new Set()
  const send = (kind, data = {}) => {
    check(conn?.open, 'Verbindung verloren.')
    conn.send({ kind, mid: uid(), ...data })
  }
  const profile = (s) => ({
    avatar: s.avatar || Object.keys(s.seen).at(-1) || '',
    score: score(s),
    count: s.cards.length,
  })
  function readProfile(d, m) {
    const c = d.cards.find((x) => x.id === m.avatar)
    return {
      art: c ? imageURL(c.artwork) : '',
      points: Number.isSafeInteger(m.score) ? num(m.score) : '–',
      count: Number.isSafeInteger(m.count) ? num(m.count) : '–',
    }
  }
  const local = () => get().s.trades[tx]
  const version = () => (host ? me.rev + ':' + other.rev : other.rev + ':' + me.rev)
  const reserved = () => ['prepared', 'committed'].includes(local()?.status)
  const locked = () => reserved() || myYes
  const buttons = (id, title, icon, cls = '', off = false) =>
    B('tradeUI:' + id, title, icon, cls, off ? 'disabled' : '')
  function close(msg = '') {
    clearTimeout(timer)
    const old = peer
    peer = conn = partner = lobby = me = other = tx = null
    myYes = theirYes = sharing = false
    ours = theirs = null
    seen.clear()
    status = msg
    old?.destroy()
    render()
  }
  function fail(e) {
    close('Verbindung beendet · ' + e.message + ' Offene Reservierungen bleiben erhalten.')
  }
  function connect(code, retry = 0) {
    close()
    host = !code
    lobby = code || String(1000 + Math.floor(random() * 9000))
    const { namespace, ...config } = get().d.config.peer
    const { iceServers, ...server } = config
    status = 'Verbindung wird aufgebaut …'
    render()
    let prefix = namespace + '-',
      p = (peer = new Peer(prefix + (host ? lobby : uid()), {
        ...server,
        debug: 0,
        config: { iceServers },
      }))
    const timeout = () => {
      if (peer === p) close('Zeitüberschreitung. Bitte Lobby oder Netzwerk prüfen.')
    }
    timer = setTimeout(timeout, 20000)
    p.on('error', (e) => {
      if (peer !== p) return
      if (host && e.type === 'unavailable-id' && retry < 6) return connect(null, retry + 1)
      close('Lobby nicht erreichbar. Code, Signalisierung und Netzwerk prüfen.')
    })
    p.on('open', () => {
      if (peer !== p) return
      if (host) {
        clearTimeout(timer)
        status = 'Warte auf Mitspieler …'
        render()
      } else bind(p.connect(prefix + code, { reliable: true, serialization: 'json' }))
    })
    p.on('connection', (c) => {
      if (peer !== p || conn || !host) return c.close()
      bind(c)
    })
    function bind(c) {
      conn = c
      c.on('open', () => {
        if (conn !== c) return
        clearTimeout(timer)
        const { s } = get()
        me = { rev: uid(), cards: [] }
        send('hello', { id: s.id, name: s.name, ...profile(s) })
        status = 'Abgleich …'
        render()
        timer = setTimeout(timeout, 15000)
      })
      c.on('data', (msg) => {
        serial = serial
          .then(async () => {
            if (conn !== c || seen.has(msg.mid)) return
            seen.add(msg.mid)
            await receive(msg)
            render()
          })
          .catch((e) => {
            if (conn === c) fail(e)
          })
      })
      c.on('error', (e) => {
        if (conn === c) fail(e)
      })
      c.on('close', () => {
        if (conn === c)
          close('Verbindung getrennt. Für offene Vorgänge erneut mit derselben Person verbinden.')
      })
    }
  }
  async function transition(type) {
    const x = local()
    await run({
      type,
      key: tx,
      partner: partner.id,
      version: x?.version || version(),
      out: me.cards.map((c) => c.instanceId),
      incoming: other?.cards,
    })
  }
  function sync() {
    const x = local()
    send('state', { tx, phase: x?.status || 'none', version: x?.version })
  }
  function start() {
    tx = uid()
    send('begin', { tx })
    send('offer', me)
  }
  async function receive(m) {
    const { d, s } = get()
    if (m.kind === 'hello') {
      check(
        !partner && m.id !== s.id && typeof m.id === 'string' && typeof m.name === 'string',
        'Andere lokale Sammlung erforderlich.',
      )
      partner = { ...readProfile(d, m), id: m.id, name: m.name.slice(0, 40) }
      clearTimeout(timer)
      status = 'Verbunden'
      const pending = Object.values(s.trades).filter(
        (t) => t.partner === m.id && ['committed', 'prepared'].includes(t.status),
      )
      send('resume', { ids: pending.map((t) => t.id) })
      return
    }
    check(partner)
    if (m.kind === 'profile') {
      Object.assign(partner, readProfile(d, m))
      return
    }
    if (m.kind === 'resume') {
      const x = Object.values(s.trades).find(
        (t) => t.partner === partner.id && ['committed', 'prepared'].includes(t.status),
      )
      tx = x?.id || m.ids[0]
      if (tx) {
        status = 'Gleiche unterbrochenen Tausch ab …'
        sync()
      } else if (host) start()
      return
    }
    if (m.kind === 'begin') {
      check(!host && !tx && !s.trades[m.tx] && /^[a-f0-9-]{36}$/.test(m.tx))
      tx = m.tx
      send('offer', me)
      return
    }
    if (m.kind === 'state') {
      check(tx === m.tx && (!local() || local().partner === partner.id))
      if (!local() && m.phase === 'prepared') {
        if (myYes && theirYes && other && m.version === version()) {
          await transition('prepare')
          sync()
        } else send('refuse', { tx })
        return
      }
      if (!local()) return
      if (m.phase === 'none') return sync()
      check(local().version === m.version, 'Angebot stimmt nicht mehr überein.')
      if (local().status === 'prepared' && ['prepared', 'committed', 'done'].includes(m.phase)) {
        await transition('trade')
        send('profile', profile(get().s))
        sync()
      }
      if (local().status === 'committed' && ['committed', 'done'].includes(m.phase)) {
        await transition('ack')
        sync()
      }
      if (local().status === 'done') {
        if (m.phase !== 'done') sync()
        status = 'Tausch abgeschlossen.'
      }
      return
    }
    if (m.kind === 'refuse' && m.tx === tx && local()?.status === 'prepared') {
      await transition('cancel')
      return close('Gegenseite hat nicht gebucht. Reservierung aufgehoben.')
    }
    if (local()) return
    if (m.kind === 'offer') {
      document.querySelector('dialog:has(.tradeZoom)')?.close()
      check(Array.isArray(m.cards) && m.cards.length <= 50 && typeof m.rev === 'string')
      for (const c of m.cards) validCard(d, c)
      other = { rev: m.rev, cards: m.cards }
      myYes = theirYes = false
    }
    if (m.kind === 'yes' && m.version === version()) {
      theirYes = true
      await advance()
    }
    if (m.kind === 'share') {
      theirs = true
      if (sharing) share()
    }
    if (m.kind === 'inventory' && sharing && theirs) {
      check(Array.isArray(m.ids))
      ours = m.ids
    }
  }
  async function advance() {
    if (host && myYes && theirYes && !local()) {
      await transition('prepare')
      sync()
    }
  }
  function share() {
    send('inventory', { ids: [...new Set(get().s.cards.map((c) => c.cardId))] })
  }
  async function click(key, id) {
    if (key === 'create') return connect()
    if (key === 'join') {
      const code = $('#lobby').value.trim()
      check(/^\d{4}$/.test(code), 'Vierstelligen Code eingeben.')
      return connect(code)
    }
    if (key === 'close') return close()
    if (key === 'share') {
      sharing = true
      send('share')
      if (theirs) share()
    }
    if (key === 'see') {
      const [side, n] = id.split('-'),
        x = (side === 'me' ? me : other)?.cards[+n]
      check(x, 'Angebot wurde geändert.')
      const c = item(get().d.cards, x.cardId)
      show(
        '<div class="stack tradeZoom"><h2>' +
          h(c.name) +
          '</h2>' +
          face(get().d, c, x.variantId) +
          '<p>' +
          h(tier(x.variantId).name) +
          '</p></div>',
      )
      return
    }
    if (key === 'category') filter = $('#tag').value
    if (key === 'pick' && !reserved()) {
      const c = get().s.cards.find((x) => x.instanceId === id)
      check(c && free(c), 'Karte nicht verfügbar.')
      let cards = me.cards.filter((x) => x.instanceId !== id)
      if (cards.length === me.cards.length)
        cards.push({ cardId: c.cardId, instanceId: id, variantId: c.variantId })
      check(cards.length <= 50, 'Bis zu 50 Exemplare')
      me = { rev: uid(), cards }
      myYes = theirYes = false
      send('offer', me)
    }
    if (key === 'confirm') {
      check(
        me.cards.length &&
          other.cards.length &&
          me.cards.every((x) => get().s.cards.some((c) => c.instanceId === x.instanceId && free(c))),
        'Auswahl prüfen.',
      )
      if (!confirm('Diese Exemplare verbindlich tauschen? Auch letzte Exemplare werden übertragen.'))
        return
      myYes = true
      send('yes', { version: version() })
      await advance()
    }
    render()
  }
  function view() {
    const { d, s } = get(),
      pending = Object.values(s.trades).filter((x) => ['committed', 'prepared'].includes(x.status))
    let html =
      '<h1>Kartentausch</h1>' +
      (pending.length
        ? '<div class="panel">Offene Vorgänge · ' +
          pending.length +
          '<p>Verbinde dich mit derselben Person, um den Tausch abzuschließen.</p></div>'
        : '') +
      '<b class="gold">' +
      h(status) +
      '</b>'
    if (!peer)
      return (
        html +
        '<div class="cols"><div class="panel stack"><h2>Neue Lobby</h2><p>Teile deinen vierstelligen Code mit einer vertrauten Person.</p>' +
        buttons('create', 'Lobby erstellen', 'Plus', 'primary') +
        '</div><div class="stack panel"><h2>Beitreten</h2><input placeholder="Lobbycode" aria-label="Lobbycode" id="lobby" inputmode="numeric" maxlength="4">' +
        buttons('join', 'Lobby beitreten', 'ArrowRight') +
        '</div></div>'
      )
    html +=
      '<div class="spread"><h2>Lobby ' +
      h(lobby) +
      '</h2>' +
      buttons('close', 'Verlassen', 'X') +
      '</div>'
    if (partner)
      html += `<div class="partner panel group">${partner.art ? '<img src="' + h(partner.art) + '" alt="">' : icon('User', 34)}<div><small>Tauschpartner · ${partner.count} Karten</small><h2>${h(partner.name)}</h2></div><b class="score">${icon('Trophy', 16)} ${partner.points} Punkte</b></div>`
    if (!other || local()) return html
    const offer = (title, o, yes) =>
      '<div class="panel stack"><b>' +
      h(title) +
      ' · ' +
      o.cards.length +
      ' · ' +
      (yes ? 'Bestätigt' : 'Offen') +
      '</b><div class="offers">' +
      (o.cards
        .map((x, i) => {
          const c = item(d.cards, x.cardId),
            v = tier(x.variantId)
          return buttons(
            'see:' + (o === me ? 'me' : 'partner') + '-' + i,
            face(d, c, x.variantId) +
              '<small>' +
              h(c.name) +
              '</small><small>' +
              h(v.name) +
              '</small>',
            '',
            'tile',
          )
        })
        .join('') || '<small>Noch keine Karten ausgewählt</small>') +
      '</div></div>'
    return (
      html +
      '<div class="cols">' +
      offer('Du', me, myYes) +
      offer(partner.name, other, theirYes) +
      '</div><div class="row">' +
      buttons(
        'confirm',
        'Bestätigen',
        'Check',
        'primary',
        locked() || !me.cards.length || !other.cards.length,
      ) +
      buttons(
        'share',
        sharing ? 'Freigabe erteilt' : 'Besitzliste gegenseitig teilen',
        'ArrowLeftRight',
        '',
        sharing,
      ) +
      '</div><div class="group"><select aria-label="Kategorie" id="tag">' +
      options(d.categories, filter, 'Alle Kategorien') +
      '</select>' +
      buttons('category', 'Filtern', 'SlidersHorizontal') +
      '</div><div class="cards">' +
      s.cards
        .filter((x) => free(x) && (!filter || item(d.cards, x.cardId).categoryIds.includes(filter)))
        .map((x) =>
          buttons(
            'pick:' + x.instanceId,
            face(d, item(d.cards, x.cardId), x.variantId) +
              '<span class="badge">' +
              (me.cards.some((c) => c.instanceId === x.instanceId)
                ? 'Gewählt'
                : ours && !ours.includes(x.cardId) && copies(s, x.cardId).length > 1
                  ? 'Vorschlag'
                  : '+') +
              '</span>',
            '',
            'tile',
            reserved(),
          ),
        )
        .join('') +
      '</div>'
    )
  }
  return { click, view, close }
}
