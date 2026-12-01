/*
 * Sapa Forecast backend client (Supabase). Optional: with no keys in config.js the app works the same, just offline.
 *
 * What gets sent, only if the person leaves "count my plan" ticked:
 *   - their finished plan (wallet, damage, landfall date, picks, answers), with no name, phone number or location
 *   - a random ID made on this phone, so we can count unique people, never who they are
 *   - which address they opened (github.io or a mirror) and whether they came from WhatsApp, X or a link
 *   - their X handle, only if they typed one to be hailed on the ticker
 * Visits (open, start, finish, share, and a ping every two minutes while the app is open) carry only the random ID.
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
    var m = /[?&]via=(wa|x|status|group|link)\b/.exec((root.location && root.location.search) || '');
    if (m) return m[1];
    if (/[#&]g=/.test((root.location && root.location.hash) || '')) return 'group';
    var r = (root.document && root.document.referrer) || '';
    if (/\/\/(t\.co|x\.com|twitter\.com|mobile\.twitter\.com)\//.test(r)) return 'x';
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

  function event(kind) {
    if (!enabled) return;
    if (kind !== 'ping' && kind !== 'share' && !once('sapa_ev_' + kind)) return;
    post('/rest/v1/visits', { device_id: device, kind: kind, site: site, via: via }, 'return=minimal').catch(function () {});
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
    return post('/rest/v1/forecasts', row, 'return=minimal').then(function (r) { return r.ok; }).catch(function () { return false; });
  }
  function rpc(name, body) {
    if (!enabled) return Promise.resolve(null);
    return post('/rest/v1/rpc/' + name, body || {}).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  function fetchStats(myDamage, myCrew) { return rpc('sapa_stats', { my_damage: Math.round(myDamage), my_crew: myCrew || null }); }
  function fetchTicker() { return rpc('sapa_ticker', {}); }

  root.SapaStats = { enabled: enabled, submit: submit, fetchStats: fetchStats, fetchTicker: fetchTicker, event: event, startPings: startPings,
    device: device, site: site, via: via };
})(window);
