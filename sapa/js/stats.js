/*
 * Optional anonymous stats via Supabase (insert-only table + one stats function).
 * No names, no device IDs, nothing that identifies a person is ever sent.
 */
(function (root) {
  'use strict';
  var cfg = root.SAPA_CONFIG || {};
  var base = (cfg.supabaseUrl || '').replace(/\/+$/, '');
  var key = cfg.supabaseKey || '';
  var enabled = !!(base && key);

  function headers() {
    var h = { 'Content-Type': 'application/json', apikey: key };
    // Legacy anon keys are JWTs and also go in Authorization; new sb_publishable_ keys don't.
    if (key.indexOf('sb_') !== 0) h.Authorization = 'Bearer ' + key;
    return h;
  }

  function submit(row) {
    if (!enabled) return Promise.resolve(false);
    var h = headers(); h.Prefer = 'return=minimal';
    return fetch(base + '/rest/v1/forecasts', { method: 'POST', headers: h, body: JSON.stringify(row), keepalive: true })
      .then(function (r) { return r.ok; })
      .catch(function () { return false; });
  }

  function fetchStats(myDamage, myCrew) {
    if (!enabled) return Promise.resolve(null);
    return fetch(base + '/rest/v1/rpc/sapa_stats', { method: 'POST', headers: headers(), body: JSON.stringify({ my_damage: Math.round(myDamage), my_crew: myCrew || null }) })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  root.SapaStats = { enabled: enabled, submit: submit, fetchStats: fetchStats };
})(window);
