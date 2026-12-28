import './peer.min.js'
import { categoriesFor } from './shared/catalog.js'
import { identity, validPublicKey, relay } from './relay.js'
import { tier, score } from './shared/tiers.js'
import { imageURL } from './shared/images.js'
import { show, num, icon } from './shared/ui.js'
import { uid, check, item, random } from './shared/rules.js'
import { free, copies, validCard } from './shared/game.js'
import { btn as B, esc as h, toast, $, face, options } from './shared/ui.js'

const tradable = (d, id) => d.cards.some((x) => x.id === id && x.status === 'published')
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
    page = 0,
    timer,
    fallback,
    switchToRelay,
    lastCode = '',
    lobbyReady = false,
    serial = Promise.resolve()
  const seen = new Set()
  const send = (kind, data = {}) => {
    check(conn?.open, 'Verbindung verloren.')
    conn.send({ kind, mid: uid(), ...data })
  }
  const profile = (s) => ({
    avatar: [s.avatar, ...Object.keys(s.seen).reverse()].find((id) => tradable(get().d, id)) || '',
    score: score(s),
    count: s.cards.length,
  })
  function readProfile(d, m) {
    const c = d.cards.find((x) => x.id === m.avatar && x.status === 'published')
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
    lobbyReady = false
    page = 0
    filter = ''
    const old = peer
    if (conn?.relay) conn.close()
    fallback = switchToRelay = null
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
  function connect(code, retry = 0, viaRelay = false) {
    close()
    host = !code
    lastCode = code || ''
    lobby = code || String(1000 + Math.floor(random() * 9000))
    if (!navigator.onLine) return close('Du bist offline. Prüfe deine Internetverbindung.')
    const { namespace, iceServers, ...server } = get().d.config.peer
    // Use the catalog as configured. Legacy PeerJS TURN endpoints are retired.
    const prefix = namespace + '-'
    const p = (peer = new Peer(prefix + (host ? lobby : uid()), {
      ...server,
      debug: 0,
      config: { iceServers },
    }))
    let joining = 0,
      recoveries = 0
    function phase(text) {
      status = text
      render()
    }
    function deadline(ms, task) {
      clearTimeout(timer)
      timer = setTimeout(() => {
        if (peer === p) task()
      }, ms)
    }
    function opened(c) {
      if (conn !== c) return
      const { s } = get()
      me = { rev: uid(), cards: [] }
      phase('Geräte verbunden. Profile werden abgeglichen …')
      try {
        send('hello', { id: s.id, name: s.name })
      } catch (e) {
        return fail(e)
      }
      deadline(15000, () => failed('Profilabgleich fehlgeschlagen. Bitte beide Apps aktualisieren.'))
    }
    function data(c, msg) {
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
    }
    function startRelay(attempt, remote) {
      if (fallback !== attempt || peer !== p || conn) return
      phase('Verschlüsselte Relay-Verbindung wird aufgebaut …')
      deadline(24000, () => close('Relay nicht erreichbar. Bitte eine neue Lobby erstellen.'))
      const c = (conn = relay({
        local: attempt.local,
        remote,
        request: attempt.request,
        host,
        ready: () => opened(c),
        receive: (msg) => data(c, msg),
        failed: () => {
          if (conn === c)
            close('Relay getrennt. Bei offenem Tausch erneut mit derselben Person verbinden.')
        },
      }))
    }
    // Exchange public keys in PeerJS offers. This needs signaling only,
    // even when the network cannot establish any WebRTC data channel.
    function signal(target, metadata) {
      const c = p.connect(target, { serialization: 'json', metadata })
      check(c, 'Lobby nicht erreichbar.')
      c.on('error', () => {})
    }
    async function requestRelay() {
      if (peer !== p || conn?.open || fallback || host) return
      release()
      const a = (fallback = { request: uid() })
      phase('Relay wird vorbereitet …')
      deadline(60000, () =>
        close('Keine Relay-Bestätigung. Bitte beide Apps aktualisieren und die Lobby erneut öffnen.'),
      )
      try {
        a.local = await identity()
        if (fallback !== a) return
        signal(prefix + code, { kind: 'relay-request', request: a.request, key: a.local.publicKey })
        phase('Warte auf die Relay-Bestätigung der anderen Person …')
      } catch {
        if (fallback === a) close('Relay-Anfrage fehlgeschlagen. Bitte erneut versuchen.')
      }
    }
    switchToRelay = requestRelay
    function requestReceived(c, m) {
      if (
        !host ||
        fallback ||
        conn?.open ||
        (conn && conn.peer !== c.peer) ||
        !validPublicKey(m.key) ||
        typeof m.request !== 'string' ||
        !/^[-a-f0-9]{36}$/.test(m.request)
      )
        return
      release()
      const a = (fallback = { request: m.request })
      a.accept = async () => {
        if (fallback !== a || !a.accept) return
        a.accept = null
        phase('Relay wird vorbereitet …')
        try {
          a.local = await identity()
          if (fallback !== a) return
          signal(c.peer, { kind: 'relay-response', request: a.request, key: a.local.publicKey })
          startRelay(a, m.key)
        } catch {
          if (fallback === a) close('Relay-Verbindung fehlgeschlagen. Bitte erneut versuchen.')
        }
      }
      phase('Die andere Person möchte über ein Relay tauschen.')
      deadline(55000, () => {
        fallback = null
        waiting()
      })
    }
    function restoreLobby() {
      if (peer !== p || conn?.open) return
      if (!navigator.onLine) return close('Verbindung unterbrochen. Bitte wieder online gehen.')
      if (++recoveries > 1 || p.destroyed || !lobbyReady)
        return close('Tauschdienst nicht erreichbar. Bitte Verbindung prüfen und erneut versuchen.')
      phase('Verbindung zum Tauschdienst wird wiederhergestellt …')
      deadline(1200, () => {
        if (p.destroyed || !p.disconnected) return close('Verbindung verloren. Bitte erneut versuchen.')
        p.reconnect()
        deadline(12000, () => close('Tauschdienst antwortet nicht. Bitte erneut versuchen.'))
      })
    }
    function waiting() {
      clearTimeout(timer)
      phase('Warte auf Mitspieler …')
    }
    function dial() {
      if (peer !== p || !p.open) return
      joining++
      phase(joining === 1 ? 'Suche Lobby …' : 'Zweiter Verbindungsversuch …')
      const c = p.connect(prefix + code, { reliable: true, serialization: 'json' })
      if (!c) return close('Lobby konnte nicht erreicht werden. Bitte erneut versuchen.')
      bind(c)
    }
    function release() {
      const old = conn
      conn = null
      clearTimeout(timer)
      old?.close()
    }
    function failed(reason) {
      if (peer !== p) return
      if (fallback) return close(reason)
      if (partner || tx)
        return close(reason + ' Für offene Vorgänge erneut mit derselben Person verbinden.')
      release()
      if (host) {
        if (!p.open) return restoreLobby()
        return phase('Verbindung fehlgeschlagen. Die Lobby bleibt offen. Bitte erneut beitreten.')
      }
      if (joining === 1 && p.open) {
        phase('Erster Versuch fehlgeschlagen. Verbinde erneut …')
        deadline(1200, dial)
      } else close(reason)
    }
    const blocked =
      'Keine Direktverbindung. Bitte beide Apps offen lassen und mit dem gleichen Code über das Relay beitreten.'
    phase('Verbinde mit dem Tauschdienst …')
    deadline(18000, () => close('Tauschdienst antwortet nicht. Bitte die Internetverbindung prüfen.'))
    p.on('error', (e) => {
      if (peer !== p) return
      if (fallback && e.type === 'webrtc') return
      if (host && e.type === 'unavailable-id' && !lobbyReady && retry < 6)
        return connect(null, retry + 1)
      if (e.type === 'peer-unavailable')
        return failed('Lobby nicht gefunden. Prüfe den Code und ob die andere Person noch wartet.')
      if (['network', 'socket-closed', 'socket-error', 'disconnected'].includes(e.type)) {
        // PeerJS emits "network" before "disconnected". An established data
        // channel can continue independently of the signaling socket.
        if (conn?.open || e.type === 'network') return
        return close('Tauschdienst nicht erreichbar. Bitte Netzwerk prüfen.')
      }
      if (e.type === 'webrtc' && conn && !conn.open) return failed(blocked)
      close(
        e.type === 'browser-incompatible'
          ? 'Dieser Browser unterstützt den Kartentausch nicht.'
          : 'Tauschdienst meldet einen Fehler (' + e.type + '). Bitte erneut versuchen.',
      )
    })
    p.on('disconnected', () => {
      if (peer !== p || conn?.open) return
      if (fallback) return close('Tauschdienst getrennt. Bitte erneut verbinden.')
      release()
      restoreLobby()
    })
    p.on('open', () => {
      if (peer !== p) return
      lobbyReady = true
      if (host) waiting()
      else if (viaRelay) requestRelay()
      else dial()
    })
    p.on('connection', (c) => {
      if (peer !== p) return c.close()
      const m = c.metadata
      if (m?.kind === 'relay-request' || m?.kind === 'relay-response') {
        c.on('error', () => {})
        if (m.kind === 'relay-request') requestReceived(c, m)
        else if (
          !host &&
          fallback?.local &&
          c.peer === prefix + code &&
          m.request === fallback.request &&
          validPublicKey(m.key)
        )
          startRelay(fallback, m.key)
        return
      }
      if (!host || fallback) return c.close()
      if (conn) {
        if (conn.open || c.peer !== conn.peer) return c.close()
        release()
      }
      bind(c)
    })
    function bind(c) {
      conn = c
      // An incoming offer can arrive without a working ICE route. Both
      // parties must leave this phase even if the browser reports no error.
      deadline(host ? 24000 : 26000, () => failed(blocked))
      if (host) phase('Beitritt erkannt. Verbinde Geräte …')
      c.peerConnection?.addEventListener('iceconnectionstatechange', () => {
        if (conn !== c || c.open) return
        const state = c.peerConnection?.iceConnectionState
        if (state === 'checking') phase('Lobby gefunden. Verbinde Geräte …')
        if (state === 'failed') failed(blocked)
      })
      c.on('open', () => opened(c))
      c.on('data', (msg) => data(c, msg))
      c.on('error', (e) => {
        if (conn !== c) return
        if (!partner) return failed(blocked)
        fail(e)
      })
      c.on('close', () => {
        if (conn === c) failed(partner ? 'Verbindung getrennt.' : blocked)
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
      status = conn.relay ? 'Verbunden über Relay' : 'Verbunden'
      const pending = Object.values(s.trades).filter(
        (t) => t.partner === m.id && ['committed', 'prepared'].includes(t.status),
      )
      send('resume', { ids: pending.map((t) => t.id) })
      send('profile', profile(s))
      return
    }
    check(partner)
    if (m.kind === 'profile') {
      Object.assign(partner, readProfile(d, m))
      return
    }
    if (m.kind === 'resume') {
      clearTimeout(timer)
      const x = Object.values(s.trades).find(
        (t) => t.partner === partner.id && ['committed', 'prepared'].includes(t.status),
      )
      check(
        Array.isArray(m.ids) &&
          m.ids.length <= 1 &&
          m.ids.every((id) => typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id)),
        'Ungültiger Tauschabgleich.',
      )
      check(
        !x || !m.ids.length || x.id === m.ids[0],
        'Unterschiedliche offene Tauschvorgänge. Bitte dieselben Spielstände verwenden.',
      )
      tx = x?.id || m.ids[0]
      if (tx) {
        check(!local() || local().partner === partner.id, 'Der Tausch gehört zu einem anderen Profil.')
        status = 'Gleiche unterbrochenen Tausch ab …'
        const current = conn
        timer = setTimeout(() => {
          if (conn === current)
            close(
              'Abgleich unterbrochen. Offene Vorgänge bleiben gespeichert. Bitte erneut mit derselben Person verbinden.',
            )
        }, 30000)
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
      if (!local()) {
        check(
          !['committed', 'done'].includes(m.phase),
          'Die Gegenbuchung fehlt in diesem Spielstand. Bitte das ursprüngliche Profil verwenden.',
        )
        return
      }
      if (m.phase === 'none') {
        check(
          local().status !== 'committed',
          'Der Tausch fehlt im anderen Profil. Dort bitte den ursprünglichen Spielstand öffnen.',
        )
        return sync()
      }
      check(local().version === m.version, 'Angebot stimmt nicht mehr überein.')
      if (local().status === 'cancelled' && m.phase === 'prepared') return send('refuse', { tx })
      if (local().status === 'prepared' && m.phase === 'cancelled') {
        await transition('cancel')
        return close('Tausch war abgebrochen. Reservierung aufgehoben.')
      }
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
        clearTimeout(timer)
        status = 'Tausch abgeschlossen.'
        if (m.phase === 'done' && conn?.relay) conn.finish()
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
      for (const c of m.cards) {
        validCard(d, c)
        check(tradable(d, c.cardId), 'Legacy-Karten bleiben in der Sammlung.')
      }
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
    send('inventory', {
      ids: [
        ...new Set(
          get()
            .s.cards.filter((c) => tradable(get().d, c.cardId))
            .map((c) => c.cardId),
        ),
      ],
    })
  }
  async function click(key, id) {
    if (key === 'create') return connect()
    if (key === 'acceptRelay') return fallback?.accept?.()
    if (key === 'relay' && peer) return switchToRelay?.()
    if (key === 'join' || key === 'relay') {
      const code = $('#lobby').value.trim()
      check(/^\d{4}$/.test(code), 'Vierstelligen Code eingeben.')
      return connect(code, 0, key === 'relay')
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
    if (key === 'category') {
      filter = $('#tag').value
      page = 0
    }
    if (key === 'page') page = Number(id)
    if (key === 'pick' && !reserved()) {
      const c = get().s.cards.find((x) => x.instanceId === id)
      check(c && free(c) && tradable(get().d, c.cardId), 'Karte nicht verfügbar.')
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
    if (key === 'page') $('#tag')?.scrollIntoView({ block: 'center' })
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
    const relayInfo =
      '<small>Verschlüsselt über ppng.io · Beide Geräte benötigen die aktuelle App.</small>'
    const relayButton = buttons('relay', 'Über Relay beitreten', 'ArrowLeftRight') + relayInfo
    if (!peer)
      return (
        html +
        '<div class="cols"><div class="panel stack"><h2>Neue Lobby</h2><p>Teile deinen vierstelligen Code mit einer vertrauten Person.</p>' +
        buttons('create', 'Lobby erstellen', 'Plus', 'primary') +
        '</div><div class="stack panel"><h2>Beitreten</h2><input placeholder="Lobbycode" aria-label="Lobbycode" id="lobby" inputmode="numeric" enterkeyhint="go" maxlength="4" autocomplete="off" value="' +
        h(lastCode) +
        '">' +
        buttons('join', 'Lobby beitreten', 'ArrowRight', 'primary') +
        relayButton +
        '</div></div><div class="spread"><small>Tausch v2 · ' +
        (navigator.standalone || matchMedia('(display-mode: standalone)').matches
          ? 'Installierte App'
          : 'Browser') +
        '</small>' +
        B('refresh', 'App aktualisieren', 'RefreshCw', 'link') +
        '</div>'
      )
    html +=
      '<div class="spread"><h2>' +
      (lobbyReady ? 'Lobby ' + h(lobby) : 'Kartentausch') +
      '</h2>' +
      buttons('close', 'Verlassen', 'X') +
      '</div>'
    if (fallback?.accept)
      html +=
        '<div class="stack panel">' +
        relayInfo +
        buttons('acceptRelay', 'Relay annehmen', 'Check', 'primary') +
        '</div>'
    if (host && conn && !conn.open && !fallback)
      html +=
        '<p>Falls es hier nicht weitergeht, kann die andere Person „Über Relay beitreten“ wählen.</p>'
    if (!host && lobbyReady && !fallback && !conn?.open)
      html +=
        '<div class="stack panel"><b>Falls die Direktverbindung hängen bleibt</b>' +
        relayButton +
        '</div>'
    if (partner && status === 'Tausch abgeschlossen.')
      html += buttons('close', 'Fertig', 'Check', 'primary')
    if (partner)
      html += `<div class="partner panel group">${partner.art ? '<img src="' + h(partner.art) + '" alt="">' : icon('User', 34)}<div><small>Tauschpartner · ${partner.count} Karten</small><h2>${h(partner.name)}</h2></div><b class="score">${icon('Trophy', 16)} ${partner.points} Punkte</b></div>`
    if (!other || local()) return html
    const perPage = 30
    const category = filter
      ? new Set(d.cards.filter((c) => c.categoryIds.includes(filter)).map((c) => c.id))
      : null
    const selectable = s.cards.filter(
      (c) => free(c) && tradable(d, c.cardId) && (!category || category.has(c.cardId)),
    )
    const pages = Math.ceil(selectable.length / perPage)
    page = Math.max(0, Math.min(pages - 1, page))
    const paging =
      pages <= 1
        ? ''
        : '<div class="spread">' +
          buttons('page:' + (page - 1), 'Zurück', 'ChevronLeft', '', !page) +
          '<small>' +
          num(page + 1) +
          ' / ' +
          num(pages) +
          '</small>' +
          buttons('page:' + (page + 1), 'Weiter', 'ChevronRight', '', page + 1 >= pages) +
          '</div>'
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
      options(
        categoriesFor(
          d,
          d.cards.filter((c) => c.status === 'published'),
        ),
        filter,
        'Alle Kategorien',
      ) +
      '</select>' +
      buttons('category', 'Filtern', 'SlidersHorizontal') +
      '</div>' +
      paging +
      '<div class="cards">' +
      selectable
        .slice(page * perPage, (page + 1) * perPage)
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
      '</div>' +
      paging
    )
  }
  return { click, view, close, active: () => !!peer }
}
