/*
 * Detty Forecast artwork: weather icons (SVG for the page, canvas for images),
 * the 1080x1920 share card and the 1200x630 link preview.
 */
(function (root) {
  'use strict';
  var M = root.SapaModel;

  var DANFO = '#FFC20E';
  var SKIES = {
    flush:   { top: '#FFD45E', bottom: '#FF9A5C', ink: '#2A1238', soft: 'rgba(42,18,56,0.74)', panel: 'rgba(255,255,255,0.30)', track: 'rgba(42,18,56,0.14)', accent: '#2A1238', bar: '#2A1238' },
    fair:    { top: '#F9C27E', bottom: '#C9849E', ink: '#2A1238', soft: 'rgba(42,18,56,0.74)', panel: 'rgba(255,255,255,0.28)', track: 'rgba(42,18,56,0.14)', accent: '#2A1238', bar: '#2A1238' },
    cloudy:  { top: '#A68AC0', bottom: '#584C93', ink: '#FFF7EA', soft: 'rgba(255,247,234,0.80)', panel: 'rgba(255,255,255,0.14)', track: 'rgba(255,247,234,0.18)', accent: DANFO, bar: DANFO },
    drizzle: { top: '#5A4E96', bottom: '#29235F', ink: '#FFF7EA', soft: 'rgba(255,247,234,0.80)', panel: 'rgba(255,255,255,0.12)', track: 'rgba(255,247,234,0.16)', accent: DANFO, bar: DANFO },
    storm:   { top: '#2D2364', bottom: '#0E0B2B', ink: '#FFF7EA', soft: 'rgba(255,247,234,0.78)', panel: 'rgba(255,255,255,0.10)', track: 'rgba(255,247,234,0.14)', accent: DANFO, bar: DANFO }
  };
  var FD = '"Big Shoulders", "Arial Narrow", sans-serif';
  var FB = '"Familjen", system-ui, sans-serif';

  // ---------- icons: one geometry, two renderers (48-unit grid) ----------
  var CLOUD_LIGHT = '#FFF7EA', CLOUD_DIM = '#D8CCEE', CLOUD_STORM = '#9C90D6', RAIN = '#9ED3FF';
  var RAYS = [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return i * Math.PI / 4; });

  function svgSun(cx, cy, r) {
    var rays = RAYS.map(function (a) {
      return '<line x1="' + (cx + Math.cos(a) * (r + 4)).toFixed(1) + '" y1="' + (cy + Math.sin(a) * (r + 4)).toFixed(1) +
        '" x2="' + (cx + Math.cos(a) * (r + 8)).toFixed(1) + '" y2="' + (cy + Math.sin(a) * (r + 8)).toFixed(1) + '"/>';
    }).join('');
    return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + DANFO + '"/><g stroke="' + DANFO + '" stroke-width="3" stroke-linecap="round">' + rays + '</g>';
  }
  function svgCloud(dx, dy, s, fill) {
    return '<g transform="translate(' + dx + ' ' + dy + ') scale(' + s + ')" fill="' + fill + '"><circle cx="14" cy="30" r="8"/><circle cx="24" cy="24" r="11"/><circle cx="35" cy="30" r="8"/><rect x="14" y="30" width="21" height="8"/></g>';
  }
  function iconSVG(kind, label) {
    var body = '';
    if (kind === 'flush') body = svgSun(24, 24, 9);
    else if (kind === 'fair') body = svgSun(18, 17, 8) + svgCloud(8, 6, 0.9, CLOUD_LIGHT);
    else if (kind === 'cloudy') body = svgCloud(-2, -6, 0.85, CLOUD_DIM) + svgCloud(4, 2, 0.95, CLOUD_LIGHT);
    else if (kind === 'drizzle') body = svgCloud(0, -6, 1, CLOUD_LIGHT) +
      '<g stroke="' + RAIN + '" stroke-width="3" stroke-linecap="round"><line x1="18" y1="37" x2="16" y2="43"/><line x1="26" y1="37" x2="24" y2="43"/><line x1="34" y1="37" x2="32" y2="43"/></g>';
    else body = svgCloud(0, -8, 1, CLOUD_STORM) +
      '<polygon fill="' + DANFO + '" points="25,27 18,38 23,38 20,46 31,33 26,33 29,27"/>';
    return '<svg viewBox="0 0 48 48" width="48" height="48" role="img" aria-label="' + (label || kind) + '">' + body + '</svg>';
  }

  function circle(ctx, cx, cy, r) { ctx.moveTo(cx + r, cy); ctx.arc(cx, cy, r, 0, Math.PI * 2); }
  function cSun(ctx, cx, cy, r) {
    ctx.fillStyle = DANFO; ctx.beginPath(); circle(ctx, cx, cy, r); ctx.fill();
    ctx.strokeStyle = DANFO; ctx.lineWidth = 3; ctx.lineCap = 'round';
    RAYS.forEach(function (a) {
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r + 4), cy + Math.sin(a) * (r + 4));
      ctx.lineTo(cx + Math.cos(a) * (r + 8), cy + Math.sin(a) * (r + 8));
      ctx.stroke();
    });
  }
  function cCloud(ctx, dx, dy, s, fill) {
    ctx.save(); ctx.translate(dx, dy); ctx.scale(s, s); ctx.fillStyle = fill;
    ctx.beginPath(); circle(ctx, 14, 30, 8); circle(ctx, 24, 24, 11); circle(ctx, 35, 30, 8); ctx.rect(14, 30, 21, 8); ctx.fill();
    ctx.restore();
  }
  function drawIcon(ctx, kind, x, y, size) {
    ctx.save(); ctx.translate(x, y); ctx.scale(size / 48, size / 48);
    if (kind === 'flush') cSun(ctx, 24, 24, 9);
    else if (kind === 'fair') { cSun(ctx, 18, 17, 8); cCloud(ctx, 8, 6, 0.9, CLOUD_LIGHT); }
    else if (kind === 'cloudy') { cCloud(ctx, -2, -6, 0.85, CLOUD_DIM); cCloud(ctx, 4, 2, 0.95, CLOUD_LIGHT); }
    else if (kind === 'drizzle') {
      cCloud(ctx, 0, -6, 1, CLOUD_LIGHT);
      ctx.strokeStyle = RAIN; ctx.lineWidth = 3; ctx.lineCap = 'round';
      [[18, 16], [26, 24], [34, 32]].forEach(function (p) { ctx.beginPath(); ctx.moveTo(p[0], 37); ctx.lineTo(p[1], 43); ctx.stroke(); });
    } else {
      cCloud(ctx, 0, -8, 1, CLOUD_STORM);
      ctx.fillStyle = DANFO; ctx.beginPath();
      [[25, 27], [18, 38], [23, 38], [20, 46], [31, 33], [26, 33], [29, 27]].forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  // ---------- canvas helpers ----------
  function font(ctx, weight, size, fam) { ctx.font = weight + ' ' + size + 'px ' + fam; }
  function wrap(ctx, text, maxW) {
    var words = String(text).split(/\s+/), lines = [], line = '';
    words.forEach(function (w) {
      var test = line ? line + ' ' + w : w;
      if (line && ctx.measureText(test).width > maxW) { lines.push(line); line = w; } else line = test;
    });
    if (line) lines.push(line);
    return lines;
  }
  function fit(ctx, text, weight, fam, max, min, maxW) {
    for (var s = max; s > min; s -= 4) { font(ctx, weight, s, fam); if (ctx.measureText(text).width <= maxW) return s; }
    font(ctx, weight, min, fam); return min;
  }
  function ellipsize(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    while (text.length > 1 && ctx.measureText(text + '…').width > maxW) text = text.slice(0, -1);
    return text + '…';
  }
  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function paintSky(ctx, W, H, key) {
    var sky = SKIES[key];
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, sky.top); g.addColorStop(1, sky.bottom);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // a low glow: the sun on good days, city light on stormy ones
    var glow = ctx.createRadialGradient(W * 0.85, H * 0.08, 10, W * 0.85, H * 0.08, W * 0.9);
    glow.addColorStop(0, key === 'flush' || key === 'fair' ? 'rgba(255,240,190,0.55)' : 'rgba(255,194,14,0.10)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    if (key === 'drizzle' || key === 'storm') {
      ctx.save(); ctx.strokeStyle = 'rgba(158,211,255,0.10)'; ctx.lineWidth = 2;
      var seed = 7;
      for (var i = 0; i < 90; i++) {
        seed = (seed * 9301 + 49297) % 233280; var x = (seed / 233280) * W;
        seed = (seed * 9301 + 49297) % 233280; var y = (seed / 233280) * H;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 14, y + 44); ctx.stroke();
      }
      ctx.restore();
    }
  }

  // a rounded label: outlined, or filled with the sky's accent
  function pill(ctx, text, x, y, sky, filled, align) {
    font(ctx, 800, 30, FD);
    var w = ctx.measureText(text).width + 44, h = 52, left = align === 'right' ? x - w : x;
    rrect(ctx, left, y - h + 14, w, h, h / 2);
    if (filled) { ctx.fillStyle = sky.accent; ctx.fill(); ctx.fillStyle = sky.accent === DANFO ? '#2A1238' : '#FFF7EA'; }
    else { ctx.lineWidth = 3; ctx.strokeStyle = sky.soft; ctx.stroke(); ctx.fillStyle = sky.soft; }
    ctx.textAlign = 'left'; ctx.fillText(text, left + 22, y);
  }

  function fontsReady() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.all([
      document.fonts.load('900 100px "Big Shoulders"', 'SAPA ₦'),
      document.fonts.load('800 100px "Big Shoulders"', '₦1 %'),
      document.fonts.load('600 40px "Familjen"', 'Abc ₦'),
      document.fonts.load('400 40px "Familjen"', 'Abc ’')
    ]).catch(function () {});
  }

  function stripValue(d) { return d.left >= 0 ? Math.round(d.frac * 100) + '%' : 'BROKE'; }

  // ---------- the share card ----------
  function renderCard(res, opts) {
    opts = opts || {};
    var W = 1080, H = 1920, P = 84, CW = W - P * 2;
    var key = M.skyFor(res), sky = SKIES[key];
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var ctx = c.getContext('2d');
    paintSky(ctx, W, H, key);
    ctx.textBaseline = 'alphabetic';

    // masthead
    ctx.fillStyle = sky.ink; ctx.textAlign = 'left';
    font(ctx, 900, 66, FD); ctx.fillText('DETTY FORECAST', P, 150);
    pill(ctx, 'DEC 2026 · LAGOS', W - P, 104, sky, false, 'right');

    // who + big icon
    var name = (opts.name || '').trim();
    var crewTag = (window.SAPA_DATA.crews[opts.crew] || {}).tag || '';
    var VIBE = { calm: 'CALM', steady: 'STEADY', detty: 'DETTY', odogwu: 'ODOGWU' }[opts.vibe];
    var who = (name ? name + '’s' : 'My') + ' wallet forecast';
    ctx.fillStyle = sky.ink; font(ctx, 600, 46, FB);
    ctx.fillText(ellipsize(ctx, who, CW - 250), P, 270);
    if (crewTag) { ctx.fillStyle = sky.soft; font(ctx, 600, 36, FB); ctx.fillText(ellipsize(ctx, crewTag.charAt(0).toUpperCase() + crewTag.slice(1), CW - 250), P, 322); }
    drawIcon(ctx, key, W - P - 196, 180, 196);
    if (VIBE) pill(ctx, VIBE + ' DECEMBER', P, crewTag ? 396 : 344, sky, true, 'left');

    // persona
    var y = 500;
    var personaText = res.persona.name.toUpperCase();
    var pSize = 132;
    font(ctx, 900, pSize, FD);
    var pLines = wrap(ctx, personaText, CW);
    while (pLines.length > 2 && pSize > 96) { pSize -= 8; font(ctx, 900, pSize, FD); pLines = wrap(ctx, personaText, CW); }
    ctx.fillStyle = sky.ink;
    pLines.forEach(function (l, i) { ctx.fillText(l, P, y + i * pSize * 0.9); });
    y += (pLines.length - 1) * pSize * 0.9 + 70;

    // roast
    var said = res.talk && res.talk.line ? res.talk.line : res.persona.roast;
    font(ctx, 400, 40, FB); ctx.fillStyle = sky.soft;
    wrap(ctx, said, CW).slice(0, 3).forEach(function (l, i) { ctx.fillText(l, P, y + i * 54); });
    y += wrap(ctx, said, CW).slice(0, 3).length * 54 + 70;
    y = Math.max(y, 800);

    // landfall: the loud part, on its own panel
    var big = res.sapaDate ? M.fmtDate(res.sapaDate).toUpperCase() : (M.fmtNaira(res.left) + ' LEFT').toUpperCase();
    var bSize = fit(ctx, big, 900, FD, 240, 110, CW - 64);
    var sub;
    if (res.sapaDate) {
      var before = M.daysBetween(res.sapaDate, '2026-12-25');
      sub = Math.round(res.prob * 100) + '% chance. ' + (before > 1 ? before + ' days before Christmas.' : before === 1 ? 'Christmas Eve. Ouch.' : before === 0 ? 'On Christmas Day itself.' : 'After Christmas, at least.');
    } else sub = (res.horizon === 'flight' ? 'Flying out with money left' : 'Still standing on ' + M.fmtDate(res.end)) + '. Respect.';
    var panelH = 64 + bSize * 0.9 + 70;
    ctx.fillStyle = sky.panel; rrect(ctx, P - 12, y - 58, CW + 24, panelH, 36); ctx.fill();
    ctx.fillStyle = sky.ink; font(ctx, 600, 40, FB);
    ctx.fillText(res.sapaDate ? 'Sapa makes landfall' : 'No sapa landfall', P + 20, y);
    ctx.fillStyle = sky.accent; font(ctx, 900, bSize, FD);
    ctx.fillText(big, P + 16, y + bSize * 0.9);
    ctx.fillStyle = sky.soft; font(ctx, 500, 34, FB); ctx.fillText(ellipsize(ctx, sub, CW - 40), P + 20, y + bSize * 0.9 + 52);
    y += panelH - 18;
    // safe to spend: what's left spread over the days to go (or what to cut each day when sapa lands)
    if (res.timeline && res.timeline.length && !res.retro) {
      var dleft = res.left, ndays = Math.max(1, res.timeline.length);
      var perDay = dleft >= 0 ? Math.floor(dleft / ndays / 500) * 500 : Math.ceil(-dleft / ndays / 500) * 500;
      var safeText = (dleft >= 0 ? 'SAFE TO SPEND  ' : 'TO BEAT SAPA, CUT  ') + M.fmtNaira(perDay).toUpperCase() + ' A DAY';
      ctx.fillStyle = sky.accent; rrect(ctx, P - 12, y, CW + 24, 92, 46); ctx.fill();
      ctx.fillStyle = sky.accent === DANFO ? '#2A1238' : '#FFF7EA'; ctx.textAlign = 'center';
      font(ctx, 900, fit(ctx, safeText, 900, FD, 56, 36, CW - 40), FD); ctx.fillText(safeText, W / 2, y + 64);
      ctx.textAlign = 'left';
      y += 92;
    }
    y += 64;

    // numbers row
    var threat = (res.ranked.filter(function (r) { return r.cat !== 'vibes' && r.cat !== 'januwary'; })[0] || { label: '-' }).label;
    var cols = [
      ['Damage', M.fmtNaira(res.damage)],
      ['Money in', M.fmtNaira(res.moneyIn)],
      res.daysBroke > 0 ? ['Days broke', String(res.daysBroke)] : ['Biggest threat', threat]
    ];
    var colW = CW / 3;
    cols.forEach(function (col, i) {
      var x = P + i * colW;
      ctx.fillStyle = sky.soft; font(ctx, 500, 30, FB); ctx.fillText(col[0], x, y);
      ctx.fillStyle = sky.ink;
      var vs = fit(ctx, col[1], 800, FD, 82, 44, colW - 20);
      font(ctx, 800, vs, FD); ctx.fillText(col[1], x, y + 82);
    });
    y += 130;

    // forecast strip
    var days = M.stripDays(res, 7);
    var stripH = 236, colS = CW / days.length;
    // long persona names push everything down: squeeze the strip so the verdict never touches the footer
    var room = (H - 122 - 110) - (y + 64);
    if (stripH > room) stripH = Math.max(186, room);
    var iconS = Math.min(76, stripH - 140);
    ctx.fillStyle = sky.panel; rrect(ctx, P, y, CW, stripH, 32); ctx.fill();
    days.forEach(function (d, i) {
      var cx = P + colS * i + colS / 2;
      ctx.textAlign = 'center';
      ctx.fillStyle = d.date === res.sapaDate ? sky.accent : sky.soft;
      font(ctx, 600, 27, FB); ctx.fillText(d.date.slice(5, 7) === '01' ? M.fmtDayMonth(d.date) : M.fmtShort(d.date), cx, y + 54);
      drawIcon(ctx, d.weather, cx - iconS / 2, y + 68, iconS);
      ctx.fillStyle = d.left < 0 ? sky.accent : sky.ink;
      font(ctx, 800, d.left < 0 ? 36 : 44, FD); ctx.fillText(stripValue(d), cx, y + stripH - 34);
    });
    ctx.textAlign = 'left';
    y += stripH;

    // Detty or Dirty
    if (res.verdict) {
      var vy = y + 64, vScore = res.verdict.score + '% DETTY';
      ctx.fillStyle = sky.accent; font(ctx, 900, 50, FD); ctx.fillText(vScore, P, vy);
      var vw = ctx.measureText(vScore).width;
      ctx.fillStyle = sky.ink; font(ctx, 600, 36, FB);
      ctx.fillText(ellipsize(ctx, res.verdict.name, CW - vw - 30), P + vw + 24, vy - 2);
    }

    // footer call to action
    var fy = H - 122;
    ctx.fillStyle = sky.ink; font(ctx, 900, 58, FD); ctx.fillText('HOW FAR, YOUR OWN?', P, fy);
    ctx.fillStyle = sky.soft; font(ctx, 600, 31, FB);
    ctx.fillText(ellipsize(ctx, opts.url || '', CW), P, fy + 52);
    ctx.textAlign = 'right'; font(ctx, 600, 31, FB);
    ctx.fillText(opts.handle || '', W - P, fy - 4);
    ctx.textAlign = 'left';
    return c;
  }

  // ---------- the road map card: the big dates of their December, for a Snapchat story ----------
  function renderRoadmap(res, rm, opts) {
    opts = opts || {};
    var W = 1080, H = 1920, P = 84, CW = W - P * 2;
    var key = M.skyFor(res), sky = SKIES[key];
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var ctx = c.getContext('2d');
    paintSky(ctx, W, H, key);
    ctx.textBaseline = 'alphabetic';

    ctx.fillStyle = sky.ink; ctx.textAlign = 'left';
    font(ctx, 900, 66, FD); ctx.fillText('DETTY FORECAST', P, 150);
    ctx.textAlign = 'right'; ctx.fillStyle = sky.soft;
    font(ctx, 600, 30, FB); ctx.fillText('Detty December 2026, Lagos', W - P, 146);
    ctx.textAlign = 'left';

    // title
    var name = (opts.name || '').trim();
    var title = ((name ? name + '’s' : 'My') + ' Detty December').toUpperCase();
    var tSize = 120;
    font(ctx, 900, tSize, FD);
    var tLines = wrap(ctx, title, CW);
    while (tLines.length > 2 && tSize > 80) { tSize -= 8; font(ctx, 900, tSize, FD); tLines = wrap(ctx, title, CW); }
    ctx.fillStyle = sky.ink;
    var y = 300;
    tLines.forEach(function (l, i) { ctx.fillText(l, P, y + i * tSize * 0.9); });
    y += (tLines.length - 1) * tSize * 0.9 + 64;
    ctx.fillStyle = sky.soft; font(ctx, 600, 38, FB);
    ctx.fillText('Road map: ' + rm.plans + (rm.plans === 1 ? ' plan' : ' plans') + ' on real dates', P, y);
    y += 54;

    // the dates: all of them if they fit, otherwise the biggest ones, in date order
    var all = [];
    rm.weeks.forEach(function (w) { w.days.forEach(function (d) { d.entries.forEach(function (e) { all.push({ date: d.date, label: e.label, amount: e.amount, zone: d.zone }); }); }); });
    // as many rows as fit above the landfall date and the footer
    var rowH = 100, bigBlock = 60 + 190 + 70, footTop = H - 122 - 70;
    var max = Math.max(3, Math.floor((footTop - bigBlock - y - 40 - (res.sapaDate ? 64 : 0)) / rowH));
    var rows = all.length <= max ? all : all.slice().sort(function (p, q) { return q.amount - p.amount || (p.date < q.date ? -1 : 1); }).slice(0, max)
      .sort(function (p, q) { return p.date < q.date ? -1 : p.date > q.date ? 1 : 0; });
    var zoneAt = -1;
    rows.forEach(function (r, i) { if (r.zone && zoneAt === -1) zoneAt = i; });
    var panelH = Math.max(1, rows.length) * rowH + (zoneAt !== -1 ? 64 : 0) + 40;
    ctx.fillStyle = sky.panel; rrect(ctx, P - 24, y, CW + 48, panelH, 32); ctx.fill();
    var ry = y + 20;
    if (!rows.length) { ctx.fillStyle = sky.soft; font(ctx, 500, 38, FB); ctx.fillText('A quiet December. Food, rides and family.', P, ry + 64); }
    rows.forEach(function (r, i) {
      if (i === zoneAt) {
        ctx.fillStyle = sky.accent; font(ctx, 900, 40, FD); ctx.fillText('SAPA ZONE', P, ry + 46);
        ctx.fillRect(P + ctx.measureText('SAPA ZONE ').width + 8, ry + 30, CW - ctx.measureText('SAPA ZONE ').width - 8, 4);
        ry += 64;
      }
      var day = (r.date.slice(5, 7) === '01' ? M.fmtDayMonth(r.date) : M.fmtShort(r.date)).toUpperCase();
      ctx.fillStyle = r.zone ? sky.accent : sky.ink; font(ctx, 900, 46, FD); ctx.fillText(day, P, ry + 64);
      var amt = r.amount ? M.fmtNaira(r.amount) : 'FREE';
      font(ctx, 800, 42, FD); ctx.textAlign = 'right'; ctx.fillText(amt, W - P, ry + 64);
      var amtW = ctx.measureText(amt).width;
      ctx.textAlign = 'left'; ctx.fillStyle = r.zone ? sky.accent : sky.ink; font(ctx, 600, 36, FB);
      ctx.fillText(ellipsize(ctx, r.label, CW - 220 - amtW - 24), P + 200, ry + 62);
      ry += rowH;
    });
    y += panelH + 90;

    // the loud part
    ctx.fillStyle = sky.ink; font(ctx, 600, 42, FB);
    ctx.fillText(res.sapaDate ? 'Sapa makes landfall' : 'No sapa landfall', P, y);
    var big = res.sapaDate ? M.fmtDate(res.sapaDate).toUpperCase() : (M.fmtNaira(res.left) + ' LEFT').toUpperCase();
    var bSize = fit(ctx, big, 900, FD, 200, 110, CW);
    ctx.fillStyle = sky.accent; font(ctx, 900, bSize, FD);
    ctx.fillText(big, P - 4, y + bSize * 0.9);

    var fy = H - 122;
    ctx.fillStyle = sky.ink; font(ctx, 900, 58, FD); ctx.fillText('PLAN YOURS', P, fy);
    ctx.fillStyle = sky.soft; font(ctx, 600, 31, FB);
    ctx.fillText(ellipsize(ctx, opts.url || '', CW), P, fy + 52);
    ctx.textAlign = 'right'; font(ctx, 600, 31, FB);
    ctx.fillText(opts.handle || '', W - P, fy - 4);
    ctx.textAlign = 'left';
    return c;
  }

  // ---------- 1200x630 link preview ----------
  function renderOG() {
    var W = 1200, H = 630, P = 72;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var ctx = c.getContext('2d');
    paintSky(ctx, W, H, 'storm');
    var sky = SKIES.storm;
    ctx.fillStyle = sky.ink; font(ctx, 900, 150, FD); ctx.fillText('DETTY FORECAST', P, 200);
    ctx.fillStyle = sky.soft; font(ctx, 600, 40, FB);
    ctx.fillText(ellipsize(ctx, 'Your plans vs your account. We’ll tell you if sapa lands.', W - P * 2), P, 278);
    var kinds = ['flush', 'fair', 'cloudy', 'drizzle', 'storm'];
    var labels = ['Tue 1', 'Fri 18', 'Sun 20', 'Thu 24', 'Thu 31'];
    var vals = ['100%', '61%', '34%', '8%', 'BROKE'];
    ctx.fillStyle = sky.panel; rrect(ctx, P, 340, W - P * 2, 220, 30); ctx.fill();
    var colW = (W - P * 2) / 5;
    kinds.forEach(function (k, i) {
      var cx = P + colW * i + colW / 2;
      ctx.textAlign = 'center'; ctx.fillStyle = sky.soft; font(ctx, 600, 26, FB); ctx.fillText(labels[i], cx, 388);
      drawIcon(ctx, k, cx - 40, 402, 80);
      ctx.fillStyle = i === 4 ? DANFO : sky.ink; font(ctx, 800, 40, FD); ctx.fillText(vals[i], cx, 528);
    });
    ctx.textAlign = 'left';
    return c;
  }

  root.SapaArt = { iconSVG: iconSVG, drawIcon: drawIcon, renderCard: renderCard, renderRoadmap: renderRoadmap, renderOG: renderOG, fontsReady: fontsReady, SKIES: SKIES };
})(window);
