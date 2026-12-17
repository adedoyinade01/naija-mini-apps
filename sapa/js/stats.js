/*
 * Detty Forecast backend client (Supabase). Optional: with no keys in config.js the app works the same, just offline.
 *
 * What gets sent, only if the person leaves "count my plan" ticked:
 *   - their finished plan (wallet, damage, landfall date, picks, answers), with no name, phone number or location
 *   - a random ID made on this phone, so we can count unique people, never who they are
 *   - which address they opened and whether they came from Snapchat, WhatsApp, X or a link
 *   - their X handle, only if they came from X and typed one to be hailed on the ticker
 * Visits (open, start, finish, share, check-in, and a ping every two minutes while the app is open) carry only the random ID.
 *
 * Who's going / Find your squad (only for people who choose to join a show):
 *   - the X handle and/or Snapchat username they type, the show, and whether they want a squad
 *   - shown only to others who joined the same show, until it ends; then kept privately for the admin
 *   - "Remove me" deletes it for good
 */
(function (root) {
  'use strict';
  var cfg = root.SAPA_CONFIG || {};
  var base = (cfg.supabaseUrl || '').replace(/\/+$/, '');
  var key = cfg.supabaseKey || '';
  var enabled = !!(base && key);

  function store(k, v) { try { root.localStorage.setItem(k, v); } catch (e) { /* private mode */ } }
  function recall(k) { try { return root.localStorage.getItem(k); } catch (e) { return null; } }
  function once(k) { try { if (root.sessionStorage.getItem(k)) return false; root.sessionStorage.setItem(k, '1'); } catch (e) { /* fine */ } return true; }

  function uuid() {
    var c = root.crypto;
    if (c && c.randomUUID) return c.randomUUID();
    var b = new Uint8Array(16);
    if (c && c.getRandomValues) c.getRandomValues(b); else for (var i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    var h = Array.prototype.map.call(b, function (x) { return (x + 256).toString(16).slice(1); }).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }
  var device = recall('sapa_device');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(device || '')) { device = uuid(); store('sapa_device', device); }

  var host = (root.location && root.location.hostname) || '';
  var site = /github\.io$/.test(host) ? 'github' : /\.(pages|workers)\.dev$/.test(host) ? 'pages' : /netlify\.app$/.test(host) ? 'netlify'
    : /vercel\.app$/.test(host) ? 'vercel' : /^(localhost|127\.0\.0\.1|\[::1\])$/.test(host) ? 'local'
    : (cfg.mirrors || []).some(function (m) { return String(m).indexOf(host) !== -1; }) ? 'custom' : 'other';
  var via = (function () {
    // Snapchat opens links in its own browser and says so: that beats anything in the link
    if (/Snapchat/i.test((root.navigator && root.navigator.userAgent) || '')) return 'snap';
    var m = /[?&]via=(wa|x|status|group|link|snap)\b/.exec((root.location && root.location.search) || '');
    if (m) return m[1];
    if (/[#&]g=/.test((root.location && root.location.hash) || '')) return 'group';
    var r = (root.document && root.document.referrer) || '';
    if (/\/\/(t\.co|x\.com|twitter\.com|mobile\.twitter\.com)\//.test(r)) return 'x';
    if (/snapchat\.com/.test(r)) return 'snap';
    if (/whatsapp|wa\.me/.test(r)) return 'wa';
    return r && r.indexOf(host) === -1 ? 'other' : 'direct';
  })();

  function headers(prefer) {
    var h = { 'Content-Type': 'application/json', apikey: key };
    // Legacy anon keys are JWTs and also go in Authorization; new sb_publishable_ keys don't.
    if (key.indexOf('sb_') !== 0) h.Authorization = 'Bearer ' + key;
    if (prefer) h.Prefer = prefer;
    return h;
  }
  function post(path, body, prefer) {
    return fetch(base + path, { method: 'POST', headers: headers(prefer), body: JSON.stringify(body), keepalive: true });
  }
  // A database that hasn't had the Snapchat update yet refuses 'snap': send the row again as 'other' rather than lose it.
  function postSafe(path, body, prefer) {
    return post(path, body, prefer).then(function (r) {
      if (r.status === 400 && body.via === 'snap') { var b2 = {}; for (var k in body) b2[k] = body[k]; b2.via = 'other'; return post(path, b2, prefer); }
      return r;
    });
  }

  function event(kind) {
    if (!enabled) return;
    if (kind !== 'ping' && kind !== 'share' && !once('sapa_ev_' + kind)) return;
    postSafe('/rest/v1/visits', { device_id: device, kind: kind, site: site, via: via }, 'return=minimal').catch(function () {});
  }
  // "Live now": a ping every two minutes while the app is on screen, at most 15 a visit.
  var pings = 0;
  function startPings() {
    if (!enabled || !root.setInterval) return;
    root.setInterval(function () {
      if (pings >= 15 || (root.document && root.document.visibilityState === 'hidden')) return;
      pings++; event('ping');
    }, 120000);
  }

  function submit(row) {
    if (!enabled) return Promise.resolve(false);
    row.device_id = device; row.site = site; row.via = via;
    return postSafe('/rest/v1/forecasts', row, 'return=minimal').then(function (r) { return r.ok; }).catch(function () { return false; });
  }
  function rpc(name, body) {
    if (!enabled) return Promise.resolve(null);
    return post('/rest/v1/rpc/' + name, body || {}).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  // Like rpc, but keeps the database's error message (e.g. "That X handle doesn't look right") for the person to read.
  function call(name, body) {
    if (!enabled) return Promise.resolve({ ok: false, data: null, error: 'offline' });
    return post('/rest/v1/rpc/' + name, body || {}).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = null; }
        if (r.ok) return { ok: true, data: j, error: null };
        var msg = j && j.message ? String(j.message) : 'Something went wrong. Try again.';
        if (r.status === 404 || (j && j.code === 'PGRST202')) msg = 'missing';   // the database update hasn't been run yet
        return { ok: false, data: null, error: msg };
      });
    }).catch(function () { return { ok: false, data: null, error: 'You look offline. Check your network and try again.' }; });
  }
  var going = {
    counts: function () { return call('sapa_going_counts', {}); },
    me: function (eventId) { return call('sapa_going_me', { p_device: device, p_event: eventId }); },
    join: function (eventId, lastDate, x, snap, squad) {
      return call('sapa_going_join', { p_device: device, p_event: eventId, p_event_date: lastDate, p_x: x || null, p_snap: snap || null, p_squad: !!squad });
    },
    list: function (eventId, squadOnly, search, offset, limit) {
      return call('sapa_going_list', { p_device: device, p_event: eventId, p_squad_only: !!squadOnly, p_search: search || null, p_offset: offset || 0, p_limit: limit || 20 });
    },
    remove: function (eventId) { return call('sapa_going_remove', { p_device: device, p_event: eventId || null }); },
    report: function (id) { return call('sapa_going_report', { p_device: device, p_id: id }); }
  };

  function fetchStats(myDamage, myCrew) { return rpc('sapa_stats', { my_damage: Math.round(myDamage), my_crew: myCrew || null }); }
  function fetchTicker() { return rpc('sapa_ticker', {}); }

  root.SapaStats = { enabled: enabled, submit: submit, fetchStats: fetchStats, fetchTicker: fetchTicker, event: event, startPings: startPings,
    device: device, site: site, via: via, going: going };
})(window);
