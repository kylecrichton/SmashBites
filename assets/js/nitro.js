/* ==========================================================================
   NITRO PIZZA — site engine (v3)
   Reads window.NITRO (nitro.config.js). No frameworks, no build step.
     1. utils + timezone-correct time
     2. schedule (config stops, Google Sheet CSV, preview sample stops)
     3. tracker (status, countdown, week, directions, calendar, share)
     4. illustrations (pizza, bread bites, finishes, lemonade, cans)
     5. menu (category pills, accordions, cards, item detail, lemonade picker)
     6. booking flow (3 steps)
     7. links, header, order menu, drawer, footer, entrance, boot
   ========================================================================== */
(() => {
  'use strict';

  const C = window.NITRO || {};
  const root = document.documentElement;
  const RM = root.classList.contains('rm');
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const biz = Object.assign({ name: 'Nitro Pizza', phone: '402-316-2283', handle: '@nitropizzatruck', timezone: 'America/Chicago' }, C.business);
  const links = C.links || {};
  const PREVIEW = !!C.preview;
  const TZ = biz.timezone;
  const TEL = '+1' + (biz.phone || '').replace(/\D/g, '');
  const IS_TOUCH = matchMedia('(pointer: coarse)').matches;
  const IS_IOS = /iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const SITE = 'https://' + (biz.website || 'nitropizzatruck.com');
  const WIDE = matchMedia('(min-width: 1200px)');

  /* ================================================================== 1 */
  const pad = n => String(n).padStart(2, '0');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const wait = ms => new Promise(r => setTimeout(r, ms));

  let toastT;
  function toast(msg) {
    const t = $('[data-toast]'); if (!t) return;
    const host = $('dialog[open]') || document.body;
    if (t.parentElement !== host) host.appendChild(t);
    t.textContent = msg; t.classList.add('is-on');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('is-on'), 4200);
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (_) {
      const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta); ta.select(); let ok = false;
      try { ok = document.execCommand('copy'); } catch (_) { /* ignore */ }
      ta.remove(); return ok;
    }
  }

  const fmtP = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  function zParts(ms) { const o = {}; for (const p of fmtP.formatToParts(new Date(ms))) o[p.type] = p.value; return { y: +o.year, m: +o.month, d: +o.day, h: (+o.hour) % 24, mi: +o.minute, s: +o.second }; }
  const keyOf = ms => { const p = zParts(ms); return `${p.y}-${pad(p.m)}-${pad(p.d)}`; };
  const addDays = (k, n) => { const [y, m, d] = k.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
  const dowOf = k => { const [y, m, d] = k.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
  const dayNum = k => +k.slice(8);
  function offsetAt(ms) { const p = zParts(ms); return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(ms / 1000) * 1000; }
  function zToUtc(k, hm) {
    const [y, m, d] = k.split('-').map(Number), [h, mi] = hm.split(':').map(Number);
    const g = Date.UTC(y, m - 1, d, h, mi); let ts = g - offsetAt(g); const o2 = offsetAt(ts);
    if (g - o2 !== ts) ts = g - o2; return ts;
  }
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const DOWL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monDay = k => `${MON[+k.slice(5, 7) - 1]} ${dayNum(k)}`;
  function t12(hm, short) {
    let [h, m] = hm.split(':').map(Number); const ap = h >= 12 ? (short ? 'p' : ' PM') : (short ? 'a' : ' AM');
    h = h % 12 || 12; return (m ? `${h}:${pad(m)}` : `${h}`) + ap;
  }
  const range = s => `${t12(s.start)} – ${t12(s.end)}`;
  const rangeShort = s => `${t12(s.start, 1)}–${t12(s.end, 1)}`;
  function dur(ms) {
    const mins = Math.max(1, Math.round(ms / 60000)), h = Math.floor(mins / 60), m = mins % 60;
    if (h >= 24) { const d = Math.round(h / 24); return `${d} day${d > 1 ? 's' : ''}`; }
    return h ? `${h}h ${pad(m)}m` : `${m} min`;
  }
  function tzName() {
    try {
      const n = new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'long' }).formatToParts(new Date()).find(p => p.type === 'timeZoneName').value;
      return n.replace(/ (Standard|Daylight) Time$/, '').replace(/ Time$/, '');
    } catch (_) { return TZ; }
  }
  const short = a => (a || '').split(',')[0].trim();

  /* ================================================================== 2 */
  function parseTime(v) {
    if (v == null || v === '') return null;
    const m = String(v).trim().toLowerCase().replace(/\./g, '').match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm|a|p)?$/);
    if (!m) return null;
    let h = +m[1]; const mi = +(m[2] || 0), ap = m[3];
    if (ap) { if (ap[0] === 'p' && h < 12) h += 12; if (ap[0] === 'a' && h === 12) h = 0; }
    return h > 23 || mi > 59 ? null : `${pad(h)}:${pad(mi)}`;
  }
  function parseDate(v) {
    const s = String(v || '').trim();
    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/); if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${pad(m[1])}-${pad(m[2])}`;
    return null;
  }
  function parseCSV(text) {
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(x => x.trim() !== ''));
  }
  function norm(s) {
    const date = parseDate(s.date), start = parseTime(s.start);
    if (!date || !start) return null;
    const end = parseTime(s.end) || `${pad((+start.slice(0, 2) + 3) % 24)}${start.slice(2)}`;
    const startAt = zToUtc(date, start); let endAt = zToUtc(date, end);
    if (endAt <= startAt) endAt += 864e5;
    return { date, start, end, startAt, endAt, name: String(s.name || '').trim() || `${biz.name} truck`, address: String(s.address || '').trim(), note: String(s.note || '').trim(), sample: !!s.sample };
  }
  function sampleStops(today) {
    const H = zParts(Date.now()).h, area = biz.area || '';
    const at = hood => (area ? `${hood}, ${area}` : hood);
    const out = [], add = (o, a, b, n, hood) => out.push({ date: addDays(today, o), start: a, end: b, name: n, address: at(hood), sample: true });
    if (H >= 9 && H <= 21) add(0, `${pad(H - 1)}:00`, `${pad(H + 2)}:00`, H >= 16 ? 'Brewery Night' : 'Midtown Lunch Run', H >= 16 ? 'Benson' : 'Midtown');
    else add(0, '11:00', '14:00', 'Midtown Lunch Run', 'Midtown');
    if (H < 15) add(0, '17:00', '20:00', 'Brewery Night', 'Benson');
    add(1, '11:00', '14:00', 'Office Park Lunch', 'Aksarben Village');
    add(3, '16:30', '20:00', 'Neighborhood Pop-Up', 'Dundee');
    add(4, '11:00', '14:00', 'Downtown Lunch', 'Old Market');
    add(4, '17:00', '21:00', 'Main Event Night', 'Blackstone');
    add(5, '12:00', '16:00', 'Market Day', 'Benson');
    add(6, '11:30', '15:00', 'Weekend Pop-Up', 'Midtown');
    return out;
  }

  let STOPS = [], usingSample = false;
  async function loadSchedule() {
    const list = [], sc = C.schedule || {};
    (sc.stops || []).forEach(s => { const n = norm(s); if (n) list.push(n); });
    if (sc.sheetCsvUrl) {
      try {
        const r = await fetch(sc.sheetCsvUrl, { cache: 'no-store' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const rows = parseCSV(await r.text()), head = (rows.shift() || []).map(h => h.trim().toLowerCase());
        rows.forEach(c => { const o = {}; head.forEach((h, i) => { o[h] = c[i]; }); const n = norm(o); if (n) list.push(n); });
      } catch (e) { console.warn('[nitro] schedule sheet failed:', e); }
    }
    if (!list.length && PREVIEW) { sampleStops(keyOf(Date.now())).forEach(s => { const n = norm(s); if (n) list.push(n); }); usingSample = true; }
    STOPS = list.sort((a, b) => a.startAt - b.startAt);
  }
  const byDay = k => STOPS.filter(s => s.date === k);
  function when(k, today) {
    if (k === today) return 'Today';
    if (k === addDays(today, 1)) return 'Tomorrow';
    return DOWL[dowOf(k)];
  }
  function globalStatus(now = Date.now()) {
    const live = STOPS.find(s => s.startAt <= now && now < s.endAt);
    if (live) return { kind: 'live', s: live };
    const next = STOPS.find(s => s.startAt > now);
    return next ? { kind: 'next', s: next } : { kind: 'none' };
  }

  /* ================================================================== 3 */
  const rail = $('.rail');
  const nowEl = $('.now');
  let today = keyOf(Date.now()), sel = today, feat = 0;
  const N = n => $(`[data-now="${n}"]`, rail);

  function pickFeat(k) {
    const st = byDay(k); if (k !== today || !st.length) return 0;
    const now = Date.now();
    let i = st.findIndex(s => s.startAt <= now && now < s.endAt);
    if (i < 0) i = st.findIndex(s => s.startAt > now);
    return i < 0 ? st.length - 1 : i;
  }
  const dirUrl = (a, apple) => apple ? `https://maps.apple.com/?daddr=${encodeURIComponent(a)}&dirflg=d` : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(a)}`;

  function renderNow() {
    const now = Date.now(), st = byDay(sel), isToday = sel === today;
    const jump = N('jump'), acts = N('acts'), bar = N('bar');
    jump.hidden = true; jump.onclick = null;
    let state = 'none', label;
    if (!st.length) {
      label = isToday ? 'No stop today' : `${when(sel, today)}, ${monDay(sel)}`;
      N('name').textContent = isToday ? 'Off the road today' : 'No stop posted';
      const nx = STOPS.find(s => s.startAt > now && s.date > sel) || STOPS.find(s => s.startAt > now);
      N('addr').textContent = nx ? `Next stop: ${when(nx.date, today)} — ${nx.name}` : `Watch ${biz.handle} for the next stop.`;
      N('range').textContent = nx ? range(nx) : '';
      N('left').textContent = '';
      bar.hidden = true; acts.hidden = true;
      if (nx) { jump.hidden = false; jump.textContent = `See ${when(nx.date, today)}'s stop`; jump.onclick = () => select(nx.date); }
    } else {
      const s = st[clamp(feat, 0, st.length - 1)];
      const live = s.startAt <= now && now < s.endAt;
      if (isToday && live) { state = 'live'; label = 'Live now'; }
      else if (isToday && s.startAt > now) { state = 'next'; label = 'Up next · today'; }
      else if (isToday) label = 'Wrapped for today';
      else { state = 'next'; label = `${when(sel, today)}, ${monDay(sel)}`; }
      if (s.sample) label += ' · sample';
      N('name').textContent = s.name;
      N('addr').textContent = s.address || 'Exact spot posted on Instagram';
      N('range').textContent = range(s);
      if (live) {
        N('left').textContent = `${dur(s.endAt - now)} left`;
        bar.hidden = false;
        const f = N('fill'), p = clamp((now - s.startAt) / (s.endAt - s.startAt), 0, 1);
        requestAnimationFrame(() => f.style.setProperty('--p', (p * 100).toFixed(1) + '%'));
      } else { bar.hidden = true; N('left').textContent = isToday && s.startAt > now ? `opens in ${dur(s.startAt - now)}` : ''; }
      acts.hidden = false;
      const d = N('dir'); d.hidden = !s.address; if (s.address) d.href = dirUrl(s.address, IS_IOS);
      N('ics').onclick = () => ics(s);
      N('share').onclick = () => share(s);
      if (isToday && !live && s.startAt <= now) {
        const nx = STOPS.find(x => x.startAt > now);
        if (nx) { jump.hidden = false; jump.textContent = `Next: ${when(nx.date, today)} ${t12(nx.start)} — ${nx.name}`; jump.onclick = () => select(nx.date); }
      } else if (st.length > 1) {
        const o = (feat + 1) % st.length;
        jump.hidden = false; jump.textContent = `Also ${isToday ? 'today' : 'this day'}: ${st[o].name}, ${rangeShort(st[o])}`;
        jump.onclick = () => { feat = o; renderNow(); };
      } else if (!isToday) { jump.hidden = false; jump.textContent = 'Back to today'; jump.onclick = () => select(today); }
    }
    N('state').textContent = label;
    nowEl.dataset.state = state;
  }

  function renderBar() {
    const g = globalStatus(), L = $('[data-bar="label"]'), Nm = $('[data-bar="name"]');
    if (g.kind === 'live') { L.textContent = `Live now · until ${t12(g.s.end)}`; Nm.textContent = g.s.name; }
    else if (g.kind === 'next') { L.textContent = `Next · ${when(g.s.date, today)} ${t12(g.s.start)}`; Nm.textContent = g.s.name; }
    else { L.textContent = 'Schedule'; Nm.textContent = `Follow ${biz.handle}`; }
    $('.rail__bar').dataset.state = g.kind;
    rail.dataset.bar = g.kind;
  }

  function renderWeek() {
    const ol = $('[data-week]'); if (!ol) return;
    const now = Date.now();
    ol.innerHTML = '';
    for (let i = 0; i < 7; i++) {
      const k = addDays(today, i), st = byDay(k), f = st[0];
      const live = st.some(s => s.startAt <= now && now < s.endAt);
      const li = document.createElement('li');
      li.innerHTML = `<button type="button" class="wk${st.length ? '' : ' is-off'}${i === 0 ? ' is-today' : ''}" data-k="${k}">
        <span class="wk__d"><span class="wk__dow">${i === 0 ? 'Today' : DOW[dowOf(k)]}</span><span class="wk__num">${dayNum(k)}</span></span>
        <span class="wk__stop">${live ? '<i class="dot is-live"></i>' : ''}<span>${f ? esc(f.name) + (st.length > 1 ? ` +${st.length - 1}` : '') : 'No stop'}</span></span>
        <span class="wk__t">${f ? rangeShort(f) : ''}</span></button>`;
      const b = $('button', li);
      b.setAttribute('aria-label', `${DOWL[dowOf(k)]} ${monDay(k)}: ${f ? st.map(s => `${s.name}, ${range(s)}`).join('; ') : 'no stop posted'}`);
      b.addEventListener('click', () => select(k));
      ol.appendChild(li);
    }
    markSel();
  }
  function markSel() { $$('.wk').forEach(b => { const on = b.dataset.k === sel; b.classList.toggle('is-sel', on); b.setAttribute('aria-pressed', String(on)); }); }
  function select(k) { sel = k; feat = pickFeat(k); markSel(); renderNow(); }

  const stamp = ms => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const icsEsc = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  function ics(s) {
    const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nitro Pizza//Truck Schedule//EN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
      `UID:${s.startAt}-${s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}@${biz.website || 'nitropizzatruck.com'}`,
      `DTSTAMP:${stamp(Date.now())}`, `DTSTART:${stamp(s.startAt)}`, `DTEND:${stamp(s.endAt)}`,
      `SUMMARY:${icsEsc(`${biz.name} — ${s.name}`)}`, s.address ? `LOCATION:${icsEsc(s.address)}` : '',
      `DESCRIPTION:${icsEsc(`${biz.name} truck. Order: ${SITE}  ·  Updates: ${biz.handle}`)}`, `URL:${SITE}`,
      'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n');
    const url = URL.createObjectURL(new Blob([body], { type: 'text/calendar;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `nitro-pizza-${s.date}.ics`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('Calendar file downloaded. Open it to add the stop.');
  }
  async function share(s) {
    const day = s.date === today ? 'Today' : `${DOWL[dowOf(s.date)]} ${monDay(s.date)}`;
    const text = `${biz.name} truck: ${s.name}${s.address ? ', ' + s.address : ''}. ${day}, ${range(s)}.`;
    const url = /^https?:/.test(location.href) ? location.href.split('#')[0] : SITE;
    if (navigator.share) { try { await navigator.share({ title: biz.name, text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    toast((await copyText(`${text} ${url}`)) ? 'Stop details copied.' : text);
  }

  /* ================================================================== 4 */
  let uid = 0;
  function rng(seed) {
    let s = 7; for (const ch of String(seed)) s = (s * 31 + ch.charCodeAt(0)) % 2147483647;
    s = s || 1; return () => (s = s * 16807 % 2147483647) / 2147483647;
  }
  function scatter(r, n, maxR, minD) {
    const pts = []; let tries = 0;
    while (pts.length < n && tries++ < 600) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * maxR, x = 50 + Math.cos(a) * d, y = 50 + Math.sin(a) * d;
      if (pts.every(p => Math.hypot(p[0] - x, p[1] - y) >= minD)) pts.push([x, y]);
    }
    return pts;
  }
  const f1 = n => n.toFixed(1);
  function blob(r, cx, cy, base, wob, n = 20) {
    const p = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, rr = base + (r() - .5) * wob; p.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
    let d = `M${f1((p[0][0] + p[n - 1][0]) / 2)} ${f1((p[0][1] + p[n - 1][1]) / 2)}`;
    for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; d += ` Q${f1(a[0])} ${f1(a[1])} ${f1((a[0] + b[0]) / 2)} ${f1((a[1] + b[1]) / 2)}`; }
    return d + 'Z';
  }

  function pizzaArt(kind, seed) {
    const id = 'p' + (uid++), r = rng(seed + kind);
    let top = '';
    const spots = scatter(r, 12, 30, 6).map(([x, y]) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(1.6 + r() * 2.6)}" ry="${f1(1.2 + r() * 1.8)}" fill="#D58A35" opacity=".42"/>`).join('');
    if (kind === 'pepperoni') {
      top = scatter(r, 9, 27, 11.5).map(([x, y]) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="5.6" fill="url(#${id}pp)"/><circle cx="${f1(x)}" cy="${f1(y)}" r="3.4" fill="#6E140C" opacity=".38"/><ellipse cx="${f1(x - 1.8)}" cy="${f1(y - 2)}" rx="1.6" ry=".9" fill="#fff" opacity=".28"/>`).join('');
    } else if (kind === 'sausage') {
      top = scatter(r, 16, 29, 6.5).map(([x, y]) => `<path d="${blob(r, x, y, 2.6, 1.6, 7)}" fill="#6B3317"/><circle cx="${f1(x - .7)}" cy="${f1(y - .8)}" r=".9" fill="#A2602F"/>`).join('')
        + scatter(r, 7, 28, 9).map(([x, y]) => { const a = r() * 6.28; return `<path d="M${f1(x - 3.5 * Math.cos(a))} ${f1(y - 3.5 * Math.sin(a))} q${f1(3 * Math.cos(a + 1.57))} ${f1(3 * Math.sin(a + 1.57))} ${f1(7 * Math.cos(a))} ${f1(7 * Math.sin(a))}" stroke="#F4ECDC" stroke-width="1.3" fill="none" opacity=".9"/>`; }).join('');
    } else if (kind === 'veggie') {
      const arc = (x, y, c, w) => { const a = r() * 6.28; return `<path d="M${f1(x - 4 * Math.cos(a))} ${f1(y - 4 * Math.sin(a))} q${f1(3.4 * Math.cos(a + 1.57))} ${f1(3.4 * Math.sin(a + 1.57))} ${f1(8 * Math.cos(a))} ${f1(8 * Math.sin(a))}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`; };
      const pts = scatter(r, 20, 29, 6.2);
      top = pts.map(([x, y], i) => i % 3 === 0 ? arc(x, y, '#3F8E39', 2.4) : i % 3 === 1 ? arc(x, y, '#D9442A', 2.2) : `<circle cx="${f1(x)}" cy="${f1(y)}" r="2.5" fill="none" stroke="#161616" stroke-width="1.8"/>`).join('');
    } else {
      top = scatter(r, 30, 31, 3.4).map(([x, y]) => `<circle cx="${f1(x)}" cy="${f1(y)}" r=".7" fill="#4C6A2A"/>`).join('');
    }
    const char = Array.from({ length: 10 }, () => { const a = r() * 6.28, d = 43 + r() * 2.5; return `<ellipse cx="${f1(50 + Math.cos(a) * d)}" cy="${f1(50 + Math.sin(a) * d)}" rx="${f1(1.5 + r() * 2)}" ry="1.2" fill="#7A4116" opacity=".45" transform="rotate(${f1(a * 57.3)} ${f1(50 + Math.cos(a) * d)} ${f1(50 + Math.sin(a) * d)})"/>`; }).join('');
    const cuts = [0, 60, 120].map(a => `<line x1="${f1(50 + Math.cos(a / 57.3) * 46)}" y1="${f1(50 + Math.sin(a / 57.3) * 46)}" x2="${f1(50 - Math.cos(a / 57.3) * 46)}" y2="${f1(50 - Math.sin(a / 57.3) * 46)}" stroke="#5A2A08" stroke-width=".8" opacity=".35"/>`).join('');
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><defs>
      <radialGradient id="${id}c" cx="50%" cy="45%" r="55%"><stop offset=".72" stop-color="#E9B26A"/><stop offset=".9" stop-color="#C9813A"/><stop offset="1" stop-color="#9E5C22"/></radialGradient>
      <radialGradient id="${id}m" cx="42%" cy="38%" r="70%"><stop offset="0" stop-color="#FFE7A3"/><stop offset=".7" stop-color="#F5CB6A"/><stop offset="1" stop-color="#E4A947"/></radialGradient>
      <radialGradient id="${id}pp" cx="40%" cy="35%"><stop offset="0" stop-color="#D84A2C"/><stop offset="1" stop-color="#8F1D10"/></radialGradient>
      <radialGradient id="${id}g" cx="35%" cy="28%" r="60%"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
      <ellipse cx="50" cy="55" rx="47" ry="44" fill="#000" opacity=".55"/>
      <circle cx="50" cy="50" r="46.5" fill="url(#${id}c)"/>${char}
      <circle cx="50" cy="50" r="38.5" fill="#B3271C"/>
      <path d="${blob(r, 50, 50, 35, 4.5, 24)}" fill="url(#${id}m)"/>${spots}${top}${cuts}
      <circle cx="50" cy="50" r="46.5" fill="url(#${id}g)"/></svg>`;
  }

  function bitesArt(kind, seed) {
    const id = 'b' + (uid++), r = rng(seed + kind);
    const knots = [[33, 38, 16, 13, -20], [61, 34, 15, 12.5, 15], [47, 57, 17, 14, 5], [72, 58, 14.5, 12, -30], [27, 64, 14, 12, 25], [56, 79, 15, 11.5, -10]];
    const body = knots.map(([x, y, rx, ry, rot]) => `<g transform="rotate(${rot} ${x} ${y})"><ellipse cx="${x}" cy="${y + 2}" rx="${rx}" ry="${ry}" fill="#000" opacity=".35"/><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#${id}k)"/><path d="M${x - rx * .6} ${y - 2} q${rx * .6} ${ry * .7} ${rx * 1.2} 0" stroke="#8E5320" stroke-width="1.3" fill="none" opacity=".55"/></g>`).join('');
    let top = '';
    if (kind === 'bites-cheese') top = knots.map(([x, y]) => `<path d="${blob(r, x + 1, y - 3, 7, 3, 9)}" fill="#FBD978" opacity=".95"/>`).join('');
    if (kind === 'bites-sweet') top = knots.map(([x, y]) => `<path d="M${x - 9} ${y - 2} l4 -4 l4 4 l4 -4 l4 4" stroke="#FFF8EC" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`).join('') + scatter(r, 26, 36, 4).map(([x, y]) => `<circle cx="${f1(x)}" cy="${f1(y + 6)}" r=".9" fill="#6B3A12"/>`).join('');
    else top += scatter(r, 30, 36, 4).map(([x, y], i) => `<circle cx="${f1(x)}" cy="${f1(y + 6)}" r="${i % 2 ? .9 : .8}" fill="${i % 2 ? '#FFF6E6' : '#4F7A2A'}"/>`).join('');
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="${id}k" cx="40%" cy="32%" r="75%"><stop offset="0" stop-color="#F8D08A"/><stop offset=".6" stop-color="#D89645"/><stop offset="1" stop-color="#A2602A"/></radialGradient></defs>${body}${top}</svg>`;
  }

  function finishArt(color, seed, spicy) {
    const id = 'f' + (uid++), r = rng(seed);
    const flakes = spicy ? scatter(r, 14, 22, 4).map(([x, y]) => `<rect x="${f1(x)}" y="${f1(y)}" width="2" height="1.2" fill="#C4231A" transform="rotate(${f1(r() * 180)} ${f1(x)} ${f1(y)})"/>`).join('') : '';
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="${id}s" cx="42%" cy="38%" r="70%"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".35" stop-color="${color}" stop-opacity="1"/><stop offset="1" stop-color="${color}"/></radialGradient></defs>
      <ellipse cx="50" cy="57" rx="40" ry="38" fill="#000" opacity=".55"/>
      <circle cx="50" cy="50" r="37" fill="#262626"/><circle cx="50" cy="50" r="37" fill="none" stroke="#3B3B3B" stroke-width="2"/>
      <circle cx="50" cy="50" r="29" fill="url(#${id}s)"/>
      <path d="M33 52 q8 -10 17 -2 t17 -3" stroke="#fff" stroke-opacity=".28" stroke-width="2.4" fill="none" stroke-linecap="round"/>${flakes}
      <ellipse cx="40" cy="39" rx="8" ry="4" fill="#fff" opacity=".3"/></svg>`;
  }

  function glassArt(color, big) {
    const id = 'g' + (uid++);
    const g = 'M22 20 L98 20 L89 160 Q88 168 80 168 L40 168 Q32 168 31 160 Z';
    return `<svg viewBox="0 0 120 176" aria-hidden="true" style="--lc:${color}"><defs><clipPath id="${id}c"><path d="${g}"/></clipPath>
      <linearGradient id="${id}h" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".25" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
      <ellipse cx="60" cy="170" rx="34" ry="5" fill="#000" opacity=".6"/>
      <path d="M70 0 L86 2 L72 118" stroke="#f4f4f4" stroke-opacity=".85" stroke-width="5" fill="none" stroke-linecap="round"/>
      <g clip-path="url(#${id}c)">
        <rect width="120" height="176" fill="#fff" opacity=".04"/>
        <rect class="liq" x="0" y="52" width="120" height="124" style="fill:var(--lc)"/>
        <rect x="0" y="52" width="120" height="124" fill="#000" opacity=".12"/>
        <rect x="0" y="52" width="120" height="5" fill="#fff" opacity=".25"/>
        <rect x="36" y="60" width="22" height="22" rx="4" transform="rotate(14 47 71)" fill="#fff" opacity=".28"/>
        <rect x="60" y="74" width="20" height="20" rx="4" transform="rotate(-12 70 84)" fill="#fff" opacity=".22"/>
        ${big ? '<circle cx="48" cy="130" r="2.2" fill="#fff" opacity=".55"/><circle cx="70" cy="146" r="1.6" fill="#fff" opacity=".5"/><circle cx="58" cy="112" r="1.4" fill="#fff" opacity=".45"/>' : ''}
        <rect width="120" height="176" fill="url(#${id}h)"/>
      </g>
      <path d="${g}" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2.4" stroke-linejoin="round"/>
      <circle cx="96" cy="22" r="13" fill="#FFE458" stroke="#E8C21B" stroke-width="2"/><path d="M96 9 v26 M83 22 h26 M87 13 l18 18 M105 13 l-18 18" stroke="#F6D53A" stroke-width="1"/></svg>`;
  }

  function canArt(color) {
    return `<svg viewBox="0 0 26 44" aria-hidden="true"><rect x="2" y="5" width="22" height="35" rx="3" fill="${color}"/><rect x="2" y="16" width="22" height="9" fill="#fff" opacity=".85"/>
      <rect x="4" y="5" width="4" height="35" fill="#fff" opacity=".18"/><ellipse cx="13" cy="5" rx="11" ry="2.6" fill="#C9C9C9"/><ellipse cx="13" cy="4.6" rx="7" ry="1.4" fill="#9A9A9A"/><rect x="3" y="38" width="20" height="3" rx="1.5" fill="#B5B5B5"/></svg>`;
  }

  /* ================================================================== 5 */
  // Preview-only sample content so the menu can be judged with real-looking items.
  // Never shown when preview is false, and replaced automatically by real items.
  const SAMPLE = {
    pizza: [
      { name: 'Cheese', description: 'Red sauce, whole-milk mozzarella, oregano.', price: 13, art: 'cheese' },
      { name: 'Pepperoni', description: 'Red sauce, mozzarella and cupped pepperoni.', price: 15, art: 'pepperoni' },
      { name: 'Sausage & Onion', description: 'Red sauce, mozzarella, Italian sausage, sweet onion.', price: 16, art: 'sausage' },
      { name: 'Garden', description: 'Red sauce, mozzarella, green pepper, red pepper, black olive.', price: 15, art: 'veggie' }
    ],
    'bread-bites': [
      { name: 'Garlic Butter Bites', description: 'Dough knots tossed in garlic butter, parmesan and herbs.', price: 7, art: 'bites' },
      { name: 'Cheesy Bites', description: 'Dough knots baked with mozzarella. Red sauce on the side.', price: 8, art: 'bites-cheese' },
      { name: 'Cinnamon Sugar Bites', description: 'Dough knots, butter, cinnamon sugar and icing.', price: 7, art: 'bites-sweet' }
    ],
    finishes: [
      { name: 'Hot Honey', description: 'Sweet heat drizzled over any slice.', price: 1.5, color: '#E7A320', tags: ['Spicy'] },
      { name: 'Ranch', description: 'Cold and creamy, for dipping crust.', price: 1, color: '#F2EEE4' },
      { name: 'Garlic Butter', description: 'Brushed on the crust or served on the side.', price: 1, color: '#F2CF6E' },
      { name: 'Marinara', description: 'Warm red sauce for dunking.', price: 1, color: '#B3271C' }
    ]
  };
  const SAMPLE_PRICE = { lemonade: 5, drinks: 2.5 };
  const CAN = { coke: '#C8102E', 'diet coke': '#B9B9B9', sprite: '#1E8F3E', 'dr pepper': '#6B1424', water: '#4FA3D9' };

  const price = p => {
    if (p == null || p === '') return '';
    if (typeof p === 'number') return '$' + (p % 1 ? p.toFixed(2) : p);
    const s = String(p).trim(); return /^\d/.test(s) ? '$' + s : s;
  };
  function artFor(cat, it) {
    if (it.photo) return `<img src="${esc(it.photo)}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover">`;
    if (cat.id === 'pizza') return pizzaArt(it.art || ['cheese', 'pepperoni', 'sausage', 'veggie'][Math.abs(hash(it.name)) % 4], it.name);
    if (cat.id === 'bread-bites') return bitesArt(it.art || 'bites', it.name);
    if (cat.id === 'finishes') return finishArt(it.color || '#E7A320', it.name, (it.tags || []).some(t => /spic|hot/i.test(t)));
    if (cat.style === 'lemonade') return glassArt(it.color || '#FED504');
    if (cat.style === 'list') return canArt(it.color || CAN[it.name.toLowerCase()] || '#777');
    return pizzaArt('cheese', it.name);
  }
  function hash(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return h; }

  let MENU = [];
  function buildMenu() {
    let anySample = false;
    MENU = (C.menu || []).filter(c => c && c.name).map(c => {
      let items = (c.items || []).map(it => Object.assign({}, it));
      if (PREVIEW) {
        if (!items.length && SAMPLE[c.id]) { items = SAMPLE[c.id].map(x => Object.assign({ sample: true }, x)); anySample = true; }
        else if (SAMPLE_PRICE[c.id]) items.forEach(it => { if (it.price == null) { it.price = SAMPLE_PRICE[c.id]; it.sample = true; anySample = true; } });
      }
      return Object.assign({}, c, { items });
    });
    $('[data-sample-note]').hidden = !anySample;
  }

  function catContent(c, ci) {
    const items = c.items;
    if (!items.length) return `<p class="soonline">Lineup and prices announced soon.</p>`;
    if (c.style === 'lemonade') {
      const first = items[0];
      return `<div class="lemo" data-lemo="${ci}" style="--lc:${esc(first.color || '#FED504')}">
        <div class="lemo__glass">${glassArt(first.color || '#FED504', true)}</div>
        <div>
          <p class="lemo__label">Pick a flavor</p>
          <div class="flavs" role="radiogroup" aria-label="Lemonade flavor">${items.map((it, j) => `<button type="button" class="flav" role="radio" aria-checked="${j === 0}" data-j="${j}" style="--c:${esc(it.color || '#FED504')}"><i></i>${esc(it.name)}</button>`).join('')}</div>
          <p class="lemo__name" data-lemo-name>${esc(first.name)} lemonade</p>
          <p class="lemo__price" data-lemo-price>${esc(price(first.price))}</p>
        </div></div>`;
    }
    if (c.style === 'list') {
      return `<div class="drinks">${items.map((it, j) => `<button type="button" class="drink card--plain" data-ci="${ci}" data-j="${j}" style="cursor:pointer;color:inherit;text-align:left">${artFor(c, it)}<span><b>${esc(it.name)}</b><span>${esc(price(it.price))}</span></span></button>`).join('')}</div>`;
    }
    return `<div class="cards">${items.map((it, j) => `<button type="button" class="card${it.soldOut ? ' is-sold' : ''}" data-ci="${ci}" data-j="${j}">
        <span class="card__art">${artFor(c, it)}</span>
        <span class="card__body">
          <span class="card__top"><span class="card__name">${esc(it.name)}</span><span class="card__price">${esc(price(it.price))}</span></span>
          ${it.description ? `<span class="card__desc">${esc(it.description)}</span>` : ''}
          <span class="card__foot">${(it.tags || []).slice(0, 1).map(t => `<span class="card__tag">${esc(t)}</span>`).join('')}${it.soldOut ? '<span class="card__tag">Sold out</span>' : ''}<span class="card__more">Details <svg class="i" aria-hidden="true"><use href="#i-plus"/></svg></span></span>
        </span></button>`).join('')}</div>`;
  }

  function renderMenu() {
    buildMenu();
    const host = $('[data-menu]'), pills = $('[data-cats]');
    pills.innerHTML = MENU.map((c, i) => `<button type="button" class="cat-pill" data-ci="${i}">${esc(c.name)} <span>${c.items.length || '–'}</span></button>`).join('');
    host.innerHTML = MENU.map((c, i) => `<section class="mcat${i === 0 ? ' is-open' : ''}" id="cat-${esc(c.id || i)}" data-ci="${i}">
      <button type="button" class="mcat__btn" aria-expanded="${i === 0}" aria-controls="cp-${i}">
        <span class="mcat__title"><span class="mcat__name">${esc(c.name)}</span><span class="mcat__meta">${c.items.length ? `${c.items.length} ${c.items.length === 1 ? 'item' : 'items'}` : 'Coming soon'}${c.tagline ? ' · ' + esc(c.tagline) : ''}</span></span>
        <span class="mcat__chev" aria-hidden="true"><svg class="i"><use href="#i-down"/></svg></span>
        <span class="mcat__peek">${c.items.map(it => esc(it.name)).join(', ') || 'Lineup announced soon'}</span>
      </button>
      <div class="mcat__panel" id="cp-${i}"><div class="mcat__inner"><div class="mcat__content">${catContent(c, i)}</div></div></div>
    </section>`).join('');

    const setOpen = (sec, open) => { sec.classList.toggle('is-open', open); $('.mcat__btn', sec).setAttribute('aria-expanded', String(open)); syncAll(); };
    const allBtn = $('[data-expand-all]');
    const syncAll = () => { const all = $$('.mcat', host).every(s => s.classList.contains('is-open')); allBtn.textContent = all ? 'Collapse all' : 'Expand all'; };
    $$('.mcat__btn', host).forEach(b => b.addEventListener('click', () => { const s = b.closest('.mcat'); setOpen(s, !s.classList.contains('is-open')); }));
    allBtn.addEventListener('click', () => { const all = $$('.mcat', host).every(s => s.classList.contains('is-open')); $$('.mcat', host).forEach(s => setOpen(s, !all)); });
    syncAll();

    $$('.cat-pill', pills).forEach(p => p.addEventListener('click', () => {
      const s = $(`.mcat[data-ci="${p.dataset.ci}"]`, host);
      setOpen(s, true);
      s.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });
    }));
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => es.forEach(e => {
        if (!e.isIntersecting) return;
        $$('.cat-pill', pills).forEach(p => p.classList.toggle('is-on', p.dataset.ci === e.target.dataset.ci));
        const on = $('.cat-pill.is-on', pills); if (on) pills.scrollTo({ left: on.offsetLeft - 20, behavior: RM ? 'auto' : 'smooth' });
      }), { rootMargin: '-30% 0px -60% 0px' });
      $$('.mcat', host).forEach(s => io.observe(s));
    }
    $$('.cat-pill', pills)[0]?.classList.add('is-on');

    host.addEventListener('click', e => {
      const card = e.target.closest('[data-ci][data-j]');
      if (card) openItem(+card.dataset.ci, +card.dataset.j);
      const flav = e.target.closest('.flav');
      if (flav) {
        const box = flav.closest('[data-lemo]'), c = MENU[+box.dataset.lemo], it = c.items[+flav.dataset.j];
        $$('.flav', box).forEach(f => f.setAttribute('aria-checked', String(f === flav)));
        $('svg', box).style.setProperty('--lc', it.color || '#FED504');
        $('[data-lemo-name]', box).textContent = `${it.name} lemonade`;
        $('[data-lemo-price]', box).textContent = price(it.price);
      }
    });
  }

  const dlg = $('[data-item]');
  function openItem(ci, j) {
    const c = MENU[ci], it = c.items[j]; if (!it) return;
    $('[data-item-art]', dlg).innerHTML = artFor(c, it);
    $('[data-item-cat]', dlg).textContent = c.name + (it.sample ? ' · sample item' : '');
    $('[data-item-name]', dlg).textContent = it.name;
    $('[data-item-price]', dlg).textContent = price(it.price) || '';
    $('[data-item-desc]', dlg).textContent = it.description || '';
    $('[data-item-tags]', dlg).innerHTML = (it.tags || []).concat(it.soldOut ? ['Sold out'] : []).map(t => `<span>${esc(t)}</span>`).join('');
    const fi = MENU.findIndex(m => m.id === 'finishes'), pair = $('[data-item-pair]', dlg);
    pair.innerHTML = (c.id === 'pizza' || c.id === 'bread-bites') && fi > -1 && MENU[fi].items.length
      ? `<p>Finish it with</p><div>${MENU[fi].items.map((f, k) => `<button type="button" data-ci="${fi}" data-j="${k}">${esc(f.name)}${f.price != null ? ` · ${esc(price(f.price))}` : ''}</button>`).join('')}</div>` : '';
    $$('button', pair).forEach(b => b.addEventListener('click', () => openItem(+b.dataset.ci, +b.dataset.j)));
    if (!dlg.open) { dlg.showModal ? dlg.showModal() : dlg.setAttribute('open', ''); }
    dlg.scrollTop = 0;
  }
  function initItem() {
    if (!dlg) return;
    $('[data-item-close]', dlg).addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('close', () => { const t = $('[data-toast]'); if (t && t.parentElement === dlg) document.body.appendChild(t); });
  }

  /* ================================================================== 6 */
  function initWizard() {
    const f = $('[data-wiz]'); if (!f) return;
    const endpoint = (C.catering || {}).formEndpoint;
    const steps = $$('[data-step]', f), bars = $$('.wiz__prog i', f);
    const back = $('[data-wiz-back]', f), next = $('[data-wiz-next]', f), send = $('[data-wiz-send]', f), fine = $('[data-wiz-fine]', f);
    const occ = $('[data-group="occasion"]', f), guests = f.elements.guests;
    let step = 1, occasion = '';
    f.elements.date.min = today;
    $('[data-wiz-send-label]', f).textContent = endpoint ? 'Send request' : (IS_TOUCH ? 'Text this request' : 'Copy request');

    $$('.chip', occ).forEach(ch => ch.addEventListener('click', () => {
      occasion = ch.dataset.v; occ.classList.remove('is-bad');
      $$('.chip', occ).forEach(x => x.setAttribute('aria-checked', String(x === ch)));
    }));
    const markPreset = () => $$('[data-g]', f).forEach(b => b.classList.toggle('is-on', +b.dataset.g === +guests.value));
    $$('[data-step-guests]', f).forEach(b => b.addEventListener('click', () => { guests.value = Math.max(1, (+guests.value || 0) + +b.dataset.stepGuests); guests.removeAttribute('aria-invalid'); markPreset(); }));
    $$('[data-g]', f).forEach(b => b.addEventListener('click', () => { guests.value = b.dataset.g; guests.removeAttribute('aria-invalid'); markPreset(); }));
    guests.addEventListener('input', markPreset); markPreset();
    f.addEventListener('input', e => e.target.removeAttribute('aria-invalid'));

    const v = n => String(f.elements[n].value || '').trim();
    function valid(n) {
      let bad = null;
      const need = el => { if (!String(el.value).trim() || (el.checkValidity && !el.checkValidity())) { el.setAttribute('aria-invalid', 'true'); bad = bad || el; } };
      if (n === 1) { if (!occasion) { occ.classList.add('is-bad'); bad = bad || $('.chip', occ); } need(f.elements.date); }
      if (n === 2) { need(guests); need(f.elements.location); }
      if (n === 3) { need(f.elements.name); need(f.elements.phone); }
      if (bad) { bad.focus(); toast(n === 1 && !occasion ? 'Pick the occasion and a date.' : 'Fill in the highlighted fields.'); }
      return !bad;
    }
    function summary() {
      const d = v('date');
      const rows = [['Occasion', occasion], ['Date', d ? `${DOWL[dowOf(d)]}, ${monDay(d)}` : ''], ['Time', v('when')], ['Guests', `About ${v('guests')}`], ['Location', v('location')]];
      $('[data-wiz-sum]', f).innerHTML = rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('');
    }
    function show(n) {
      step = n;
      steps.forEach(s => { const on = +s.dataset.step === n; s.hidden = !on; s.classList.toggle('is-on', on); });
      bars.forEach((b, i) => b.classList.toggle('is-on', i < n));
      $('[data-wiz-n]', f).textContent = n;
      back.hidden = n === 1; next.hidden = n === 3; send.hidden = n !== 3;
      if (n === 3) summary();
      fine.textContent = n < 3 ? 'Takes about a minute.' : endpoint ? `Goes straight to the team. Prefer to talk? Call ${biz.phone}.` : IS_TOUCH ? `Opens a pre-filled text to ${biz.phone}.` : `Copies your request so you can text it to ${biz.phone}, or just call.`;
    }
    next.addEventListener('click', () => { if (valid(step)) { show(step + 1); const first = $('input, select', steps[step - 1]); first && first.focus({ preventScroll: true }); } });
    back.addEventListener('click', () => show(step - 1));
    f.addEventListener('submit', async e => {
      e.preventDefault();
      if (!valid(3)) return;
      const d = v('date');
      const msg = [`Hi ${biz.name}! Catering request:`, `Occasion: ${occasion}`, `Date: ${DOWL[dowOf(d)]}, ${monDay(d)}, ${d.slice(0, 4)} (${v('when')})`, `Guests: about ${v('guests')}`, `Location: ${v('location')}`, `Name: ${v('name')}`, `Phone: ${v('phone')}`, v('notes') && `Notes: ${v('notes')}`].filter(Boolean).join('\n');
      if (endpoint) {
        try {
          const r = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ occasion, date: d, when: v('when'), guests: v('guests'), location: v('location'), name: v('name'), phone: v('phone'), notes: v('notes'), message: msg }) });
          if (!r.ok) throw new Error('HTTP ' + r.status);
          toast("Request sent. We'll be in touch."); return;
        } catch (err) { copyText(msg); toast(`Couldn't send. Call or text ${biz.phone}; your request was copied.`); return; }
      }
      const copied = await copyText(msg);
      if (IS_TOUCH) { location.href = `sms:${TEL}${IS_IOS ? '&' : '?'}body=${encodeURIComponent(msg)}`; toast('Opening your messages…'); }
      else toast(copied ? `Request copied. Text it to ${biz.phone}.` : `Text this to ${biz.phone}: ${msg}`);
    });
    show(1);
  }

  /* ================================================================== 7 */
  function wireLinks() {
    $$('[data-link]').forEach(a => {
      const k = a.dataset.link;
      if (k === 'tel') { a.href = `tel:${TEL}`; return; }
      if (k === 'instagram' || k === 'facebook') { if (links[k]) { a.href = links[k]; a.target = '_blank'; a.rel = 'noopener'; } return; }
      if (k === 'order' || k === 'doordash') {
        const url = k === 'order' ? links.orderDirect : links.doordash;
        if (url) { a.href = url; a.target = '_blank'; a.rel = 'noopener'; return; }
        if (PREVIEW) { a.addEventListener('click', e => { e.preventDefault(); toast(k === 'order' ? 'Preview: add your online-ordering link as links.orderDirect in nitro.config.js.' : 'Preview: add your DoorDash store link as links.doordash in nitro.config.js.'); }); return; }
        if (k === 'order') { a.href = `tel:${TEL}`; } else a.hidden = true;
      }
    });
  }

  function openTracker() {
    if (WIDE.matches) {
      const n = $('.now'); n.animate && !RM && n.animate([{ background: 'rgba(250,2,68,.14)' }, { background: 'transparent' }], { duration: 1200 });
      $('.rail__body').scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setTracker(true);
    rail.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });
  }
  function setTracker(open) {
    rail.classList.toggle('is-open', open);
    $('[data-tracker-toggle]').setAttribute('aria-expanded', String(open));
  }

  function initShell() {
    $('[data-tracker-toggle]').addEventListener('click', () => setTracker(!rail.classList.contains('is-open')));
    $$('[data-open-tracker]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); setDrawer(false); openTracker(); }));

    const dd = $('[data-dd]'), ddBtn = $('[data-dd-btn]', dd), ddMenu = $('#order-menu');
    const setDD = open => { ddMenu.hidden = !open; dd.classList.toggle('is-open', open); ddBtn.setAttribute('aria-expanded', String(open)); };
    ddBtn.addEventListener('click', e => { e.stopPropagation(); setDD(ddMenu.hidden); });
    document.addEventListener('click', e => { if (!dd.contains(e.target)) setDD(false); });
    ddMenu.addEventListener('click', () => setDD(false));

    const drawer = $('#drawer'), burger = $('[data-drawer-toggle]');
    function setDrawer(open) {
      drawer.hidden = !open;
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      $('use', burger).setAttribute('href', open ? '#i-x' : '#i-menu');
      document.body.style.overflow = open ? 'hidden' : '';
    }
    burger.addEventListener('click', () => setDrawer(drawer.hidden));
    drawer.addEventListener('click', e => { if (e.target.closest('a')) setDrawer(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape') { setDD(false); if (!drawer.hidden) { setDrawer(false); burger.focus(); } } });

    const navMap = new Map($$('.top__nav a[href^="#"]').map(a => [a.getAttribute('href').slice(1), a]));
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => es.forEach(e => { const a = navMap.get(e.target.id); if (a && e.isIntersecting) { navMap.forEach(x => x.classList.remove('is-cur')); a.classList.add('is-cur'); } }), { rootMargin: '-40% 0px -55% 0px' });
      $$('#menu, #catering, #contact').forEach(s => io.observe(s));
    }
  }

  function renderFooter() {
    const now = Date.now(), up = STOPS.filter(s => s.endAt > now).slice(0, 4), ul = $('[data-foot-stops]');
    ul.innerHTML = up.length ? up.map(s => `<li><b>${s.date === today ? 'Today' : `${DOW[dowOf(s.date)]} ${dayNum(s.date)}`}</b><span>${esc(s.name)}</span><em>${rangeShort(s)}</em></li>`).join('')
      : `<li><b>Soon</b><span>Follow ${esc(biz.handle)}</span><em></em></li>`;
    const g = globalStatus(), H = $('[data-cta-h]'), S = $('[data-cta-sub]');
    const smp = g.s && g.s.sample ? ' (sample stop)' : '';
    if (g.kind === 'live') { H.textContent = "We're live right now."; S.textContent = `${g.s.name}${g.s.address ? ', ' + short(g.s.address) : ''}, until ${t12(g.s.end)}.${smp}`; }
    else if (g.kind === 'next' && g.s.date === today) { H.textContent = "Hungry? We're out today."; S.textContent = `${g.s.name} from ${t12(g.s.start)}.${smp}`; }
    else if (g.kind === 'next') { H.textContent = `Hungry? Next stop: ${when(g.s.date, today)}.`; S.textContent = `${g.s.name}, ${range(g.s)}.${smp}`; }
    else { H.textContent = 'Hungry? Follow the truck.'; S.textContent = `New stops post on ${biz.handle} first.`; }
  }

  function halftone() {
    const cv = $('[data-dots]'); if (!cv) return;
    const draw = () => {
      const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2), w = r.width, h = r.height;
      if (!w || !h) return;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
      const s = w < 420 ? 10 : 13, R = Math.max(w, h) * .62, L = Math.hypot(1, .62), dx = -1 / L, dy = -.62 / L;
      x.fillStyle = '#E3021C'; x.beginPath();
      for (let row = 0, y = 0; y <= h + s; row++, y = row * s * .866) {
        for (let px = (row % 2) * s / 2; px <= w + s; px += s) {
          const f = 1 - ((px - w) * dx + (y - h) * dy) / R; if (f <= 0) continue;
          const rad = s * .5 * Math.pow(Math.min(f, 1), .9); if (rad < .4) continue;
          x.moveTo(px + rad, y); x.arc(px, y, rad, 0, Math.PI * 2);
        }
      }
      x.fill();
    };
    draw(); let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(draw, 150); });
  }

  function entrance() {
    const rig = $('[data-rig]');
    if (rig && !RM) {
      const r = rig.getBoundingClientRect(), travel = r.right + 80;
      rig.style.setProperty('--from', `${-travel}px`);
      rig.style.setProperty('--turns', (travel / (Math.PI * r.width * .112)).toFixed(2));
      rig.style.setProperty('--drive', `${clamp(travel / 950, 1.5, 2.3).toFixed(2)}s`);
    }
    requestAnimationFrame(() => root.classList.add('is-in'));
  }

  function jsonld() {
    const data = [{ '@context': 'https://schema.org', '@type': 'FoodEstablishment', name: biz.name, url: SITE + '/', telephone: '+1-' + biz.phone, servesCuisine: 'Pizza', image: SITE + '/assets/img/og-image.jpg', logo: SITE + '/assets/img/icon-512.png', sameAs: [links.instagram, links.facebook].filter(Boolean), areaServed: biz.area || undefined }];
    STOPS.filter(s => !s.sample && s.endAt > Date.now()).slice(0, 10).forEach(s => data.push({
      '@context': 'https://schema.org', '@type': 'Event', name: `${biz.name} truck — ${s.name}`,
      startDate: new Date(s.startAt).toISOString(), endDate: new Date(s.endAt).toISOString(),
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', eventStatus: 'https://schema.org/EventScheduled',
      location: { '@type': 'Place', name: s.name, address: s.address || biz.area }, organizer: { '@type': 'Organization', name: biz.name, url: SITE + '/' }
    }));
    const t = document.createElement('script'); t.type = 'application/ld+json'; t.textContent = JSON.stringify(data.length === 1 ? data[0] : data); document.head.appendChild(t);
  }

  function tick() {
    const k = keyOf(Date.now());
    if (k !== today) { const was = sel === today; today = k; if (was || sel < today) sel = today; }
    if (sel === today) feat = pickFeat(sel);
    renderWeek(); renderNow(); renderBar(); renderFooter();
  }

  async function boot() {
    $$('[data-bind="year"]').forEach(e => { e.textContent = zParts(Date.now()).y; });
    $$('[data-bind="tz"]').forEach(e => { e.textContent = tzName(); });
    $$('[data-bind="area-suffix"]').forEach(e => { e.textContent = biz.area ? `, ${biz.area}` : ''; });
    wireLinks(); renderMenu(); initItem(); initWizard(); initShell(); halftone();
    await loadSchedule();
    sel = today; feat = pickFeat(today);
    tick();
    if (usingSample || (PREVIEW && (!links.orderDirect || !links.doordash))) $$('[data-preview-note]').forEach(e => { e.hidden = false; });
    jsonld();
    await Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), wait(900)]);
    entrance();
    setInterval(tick, 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
