/* ==========================================================================
   NITRO PIZZA — site engine (v2)
   Reads window.NITRO (nitro.config.js). No frameworks, no build step.
     1. utils + timezone-correct time
     2. schedule (config stops, Google Sheet CSV, preview sample stops)
     3. tracker rail (status, countdown, week, directions, calendar, share)
     4. menu board
     5. links + catering form
     6. shell (sheet, drawer, top bar), entrance motion, halftone
     7. JSON-LD + boot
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
  const DESK = matchMedia('(min-width: 1100px)');

  /* ---------------------------------------------------------------- 1 */
  const pad = n => String(n).padStart(2, '0');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const wait = ms => new Promise(r => setTimeout(r, ms));

  let toastT;
  function toast(msg) {
    const t = $('[data-toast]'); if (!t) return;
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

  /* ---------------------------------------------------------------- 2 */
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

  let STOPS = [], usingSample = false, sheetFailed = false;
  async function loadSchedule() {
    const list = [], sc = C.schedule || {};
    (sc.stops || []).forEach(s => { const n = norm(s); if (n) list.push(n); });
    if (sc.sheetCsvUrl) {
      try {
        const r = await fetch(sc.sheetCsvUrl, { cache: 'no-store' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const rows = parseCSV(await r.text()), head = (rows.shift() || []).map(h => h.trim().toLowerCase());
        rows.forEach(c => { const o = {}; head.forEach((h, i) => { o[h] = c[i]; }); const n = norm(o); if (n) list.push(n); });
      } catch (e) { sheetFailed = true; console.warn('[nitro] schedule sheet failed:', e); }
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

  /* ---------------------------------------------------------------- 3 */
  const rail = $('.rail');
  let today = keyOf(Date.now()), sel = today, feat = 0;
  const N = n => $(`[data-now="${n}"]`, rail);

  function globalStatus(now = Date.now()) {
    const live = STOPS.find(s => s.startAt <= now && now < s.endAt);
    if (live) return { kind: 'live', s: live };
    const next = STOPS.find(s => s.startAt > now);
    return next ? { kind: 'next', s: next } : { kind: 'none' };
  }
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
      const nx = STOPS.find(s => s.startAt > now && s.date !== sel && s.date > sel) || STOPS.find(s => s.startAt > now);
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
      else if (isToday) { label = 'Wrapped for today'; }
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
      } else {
        bar.hidden = true;
        N('left').textContent = isToday && s.startAt > now ? `opens in ${dur(s.startAt - now)}` : '';
      }
      acts.hidden = false;
      const d = N('dir');
      d.hidden = !s.address; if (s.address) d.href = dirUrl(s.address, IS_IOS);
      N('ics').onclick = () => ics(s);
      N('share').onclick = () => share(s);
      if (isToday && !live && s.startAt <= now) {
        const nx = STOPS.find(x => x.startAt > now);
        if (nx) { jump.hidden = false; jump.textContent = `Next: ${when(nx.date, today)} ${t12(nx.start)} — ${nx.name}`; jump.onclick = () => select(nx.date); }
      } else if (st.length > 1) {
        const o = (feat + 1) % st.length;
        jump.hidden = false; jump.textContent = `Also ${isToday ? 'today' : 'this day'}: ${st[o].name}, ${rangeShort(st[o])}`;
        jump.onclick = () => { feat = o; renderNow(); };
      } else if (!isToday) {
        jump.hidden = false; jump.textContent = 'Back to today'; jump.onclick = () => select(today);
      }
    }
    $('.now__state span:last-child', rail).textContent = label;
    rail.dataset.state = isToday ? state : (st.length ? 'next' : 'none');
    renderBar();
  }

  function renderBar() {
    const g = globalStatus();
    const L = $('[data-bar="label"]'), Nm = $('[data-bar="name"]');
    if (g.kind === 'live') { L.textContent = `Live now · until ${t12(g.s.end)}`; Nm.textContent = g.s.name; }
    else if (g.kind === 'next') { L.textContent = `Next · ${when(g.s.date, today)} ${t12(g.s.start)}`; Nm.textContent = g.s.name; }
    else { L.textContent = 'Schedule'; Nm.textContent = `Follow ${biz.handle}`; }
    $('.rail__bar').dataset.state = g.kind;
    if (!DESK.matches) rail.dataset.state = g.kind;
  }

  function renderWeek() {
    const ol = $('[data-week]'); if (!ol) return;
    ol.innerHTML = '';
    const now = Date.now();
    for (let i = 0; i < 7; i++) {
      const k = addDays(today, i), st = byDay(k), f = st[0];
      const live = st.some(s => s.startAt <= now && now < s.endAt);
      const li = document.createElement('li');
      li.innerHTML = `<button type="button" class="wk${st.length ? '' : ' is-off'}${i === 0 ? ' is-today' : ''}" data-k="${k}" ${live ? 'data-state="live"' : ''}>
        <span class="wk__d"><span class="wk__dow">${i === 0 ? 'Today' : DOW[dowOf(k)]}</span><span class="wk__num">${dayNum(k)}</span></span>
        <span class="wk__stop">${live ? '<i class="dot"></i>' : ''}<span>${f ? esc(f.name) + (st.length > 1 ? ` +${st.length - 1}` : '') : 'No stop'}</span></span>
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

  /* ---------------------------------------------------------------- 4 */
  const price = p => {
    if (p == null || p === '') return '';
    if (typeof p === 'number') return '$' + (p % 1 ? p.toFixed(2) : p);
    const s = String(p).trim(); return /^\d/.test(s) ? '$' + s : s;
  };
  function renderMenu() {
    const host = $('[data-menu]'); if (!host) return;
    host.innerHTML = (C.menu || []).filter(c => c && c.name).map(c => {
      const items = c.items || [];
      const rows = items.length ? items.map(it => {
        const pr = price(it.price);
        return `<li class="it${it.soldOut ? ' is-sold' : ''}">
          ${it.photo ? `<img class="it__ph" src="${esc(it.photo)}" alt="${esc(it.name)}" loading="lazy">` : ''}
          <span class="it__nm">${it.color ? `<i class="it__sw" style="--c:${esc(it.color)}"></i>` : ''}${esc(it.name)}${(it.tags || []).map(t => `<span class="it__tg">${esc(t)}</span>`).join('')}${it.soldOut ? '<span class="it__tg">Sold out</span>' : ''}</span>
          ${pr ? `<span class="it__ld"></span><span class="it__pr">${esc(pr)}</span>` : ''}
          ${it.description ? `<span class="it__ds">${esc(it.description)}</span>` : ''}
        </li>`;
      }).join('') : `<li class="cat__soon">Announcing soon</li>`;
      return `<section class="cat" aria-label="${esc(c.name)}">
        <div class="cat__h"><h3>${esc(c.name)}</h3>${c.tagline ? `<p>${esc(c.tagline)}</p>` : ''}</div>
        <ul>${rows}</ul></section>`;
    }).join('');
  }

  /* ---------------------------------------------------------------- 5 */
  function wireLinks() {
    $$('[data-link]').forEach(a => {
      const k = a.dataset.link;
      if (k === 'tel') { a.href = `tel:${TEL}`; return; }
      if (k === 'instagram' || k === 'facebook') { if (links[k]) { a.href = links[k]; a.target = '_blank'; a.rel = 'noopener'; } return; }
      if (k === 'order' || k === 'doordash') {
        const url = k === 'order' ? links.orderDirect : links.doordash;
        if (url) { a.href = url; a.target = '_blank'; a.rel = 'noopener'; return; }
        if (PREVIEW) {
          a.addEventListener('click', e => { e.preventDefault(); toast(k === 'order' ? 'Preview: add your online-ordering link as links.orderDirect in nitro.config.js.' : 'Preview: add your DoorDash store link as links.doordash in nitro.config.js.'); });
          return;
        }
        if (k === 'order') { a.href = `tel:${TEL}`; if (!a.querySelector('.i')) a.textContent = a.classList.contains('rail__bar-order') ? 'Call' : 'Call to order'; }
        else a.hidden = true;
      }
    });
  }

  function initCatering() {
    const f = $('[data-cform]'); if (!f) return;
    const endpoint = (C.catering || {}).formEndpoint;
    const label = $('[data-cform-label]', f), fine = $('[data-cform-fine]', f);
    f.elements.date.min = today;
    if (endpoint) { label.textContent = 'Send request'; fine.textContent = `Goes straight to the team. Prefer to talk? Call ${biz.phone}.`; }
    else if (!IS_TOUCH) { label.textContent = 'Copy my request'; fine.textContent = `Copies your request so you can text it to ${biz.phone}, or just call.`; }
    f.addEventListener('input', e => e.target.removeAttribute('aria-invalid'));
    f.addEventListener('submit', async e => {
      e.preventDefault();
      let bad = null;
      ['name', 'date', 'guests', 'location'].forEach(n => {
        const el = f.elements[n];
        if (!String(el.value).trim() || (el.checkValidity && !el.checkValidity())) { el.setAttribute('aria-invalid', 'true'); bad = bad || el; }
      });
      if (bad) { bad.focus(); toast('Fill in the highlighted fields.'); return; }
      const v = n => String(f.elements[n].value || '').trim(), d = v('date');
      const msg = [`Hi ${biz.name}! Catering request:`, `Name: ${v('name')}`, v('phone') && `Phone: ${v('phone')}`,
        `Date: ${DOWL[dowOf(d)]}, ${monDay(d)}, ${d.slice(0, 4)}`, `Guests: about ${v('guests')}`, `Location: ${v('location')}`, v('notes') && `Details: ${v('notes')}`].filter(Boolean).join('\n');
      if (endpoint) {
        try {
          const r = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ name: v('name'), phone: v('phone'), date: d, guests: v('guests'), location: v('location'), notes: v('notes'), message: msg }) });
          if (!r.ok) throw new Error('HTTP ' + r.status);
          f.reset(); toast("Request sent. We'll be in touch."); return;
        } catch (err) { copyText(msg); toast(`Couldn't send. Call or text ${biz.phone}; your request was copied.`); return; }
      }
      const copied = await copyText(msg);
      if (IS_TOUCH) { location.href = `sms:${TEL}${IS_IOS ? '&' : '?'}body=${encodeURIComponent(msg)}`; toast('Opening your messages…'); }
      else toast(copied ? `Request copied. Text it to ${biz.phone}.` : `Text this to ${biz.phone}: ${msg}`);
    });
  }

  /* ---------------------------------------------------------------- 6 */
  function initShell() {
    const scrim = $('[data-scrim]'), drawer = $('#drawer'), burger = $('[data-drawer-toggle]'), handle = $('[data-sheet-toggle]');
    const setSheet = open => {
      if (DESK.matches) return;
      rail.classList.toggle('is-open', open);
      handle.setAttribute('aria-expanded', String(open));
      scrim.hidden = !open;
      document.body.style.overflow = open ? 'hidden' : '';
    };
    const setDrawer = open => {
      drawer.hidden = !open;
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      $('use', burger).setAttribute('href', open ? '#i-x' : '#i-menu');
      document.body.style.overflow = open ? 'hidden' : '';
    };
    handle.addEventListener('click', () => setSheet(!rail.classList.contains('is-open')));
    scrim.addEventListener('click', () => setSheet(false));
    $$('[data-sheet-open]').forEach(b => b.addEventListener('click', () => { setDrawer(false); if (DESK.matches) { const w = $('.now'); w && w.scrollIntoView({ block: 'nearest' }); } else setSheet(true); }));
    $$('[data-sheet-open-link]').forEach(a => a.addEventListener('click', e => { if (!DESK.matches) { e.preventDefault(); setSheet(true); } }));
    burger.addEventListener('click', () => setDrawer(drawer.hidden));
    drawer.addEventListener('click', e => { if (e.target.closest('a')) setDrawer(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape') { setSheet(false); if (!drawer.hidden) { setDrawer(false); burger.focus(); } } });
    DESK.addEventListener('change', () => { setSheet(false); setDrawer(false); rail.classList.remove('is-open'); scrim.hidden = true; renderNow(); });

    const top = $('[data-top]');
    const onScroll = () => top.classList.toggle('is-stuck', scrollY > 8);
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
    const navMap = new Map($$('.top__nav a').map(a => [a.getAttribute('href').slice(1), a]));
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => es.forEach(e => { const a = navMap.get(e.target.id); if (a && e.isIntersecting) { navMap.forEach(x => x.classList.remove('is-cur')); a.classList.add('is-cur'); } }), { rootMargin: '-40% 0px -55% 0px' });
      $$('#menu, #catering, #contact').forEach(s => io.observe(s));
    }
  }

  function halftone() {
    const cv = $('[data-dots]'); if (!cv) return;
    const draw = () => {
      const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2), w = r.width, h = r.height;
      if (!w || !h) return;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
      const s = w < 420 ? 10 : 13, R = Math.max(w, h) * .62, dx = -1 / Math.hypot(1, .62), dy = -.62 / Math.hypot(1, .62);
      x.fillStyle = '#E3021C'; x.beginPath();
      for (let row = 0, y = 0; y <= h + s; row++, y = row * s * .866) {
        for (let px = (row % 2) * s / 2; px <= w + s; px += s) {
          const f = 1 - ((px - w) * dx + (y - h) * dy) / R;
          if (f <= 0) continue;
          const rad = s * .5 * Math.pow(Math.min(f, 1), .9);
          if (rad < .4) continue;
          x.moveTo(px + rad, y); x.arc(px, y, rad, 0, Math.PI * 2);
        }
      }
      x.fill();
    };
    draw(); let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(draw, 150); });
  }

  function entrance() {
    $$('.rail__body > *').forEach((el, i) => el.style.setProperty('--i', i));
    const rig = $('[data-rig]');
    if (rig && !RM) {
      const r = rig.getBoundingClientRect();
      const travel = r.right + 80;
      rig.style.setProperty('--from', `${-travel}px`);
      rig.style.setProperty('--turns', (travel / (Math.PI * r.width * .112)).toFixed(2));
      rig.style.setProperty('--drive', `${clamp(travel / 950, 1.5, 2.3).toFixed(2)}s`);
    }
    requestAnimationFrame(() => root.classList.add('is-in'));
  }

  /* ---------------------------------------------------------------- 7 */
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
    if (k !== today) { const was = sel === today; today = k; if (was || sel < today) sel = today; renderWeek(); }
    if (sel === today) feat = pickFeat(sel);
    renderNow(); renderWeek();
  }

  async function boot() {
    $$('[data-bind="year"]').forEach(e => { e.textContent = zParts(Date.now()).y; });
    $$('[data-bind="tz"]').forEach(e => { e.textContent = tzName(); });
    $$('[data-bind="area"]').forEach(e => { if (biz.area) e.textContent = biz.area; else e.remove(); });
    wireLinks(); renderMenu(); initCatering(); initShell(); halftone();
    await loadSchedule();
    sel = today; feat = pickFeat(today);
    renderWeek(); renderNow();
    if (usingSample || (PREVIEW && (!links.orderDirect || !links.doordash))) $$('[data-preview-note]').forEach(e => { e.hidden = false; });
    jsonld();
    await Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), wait(900)]);
    entrance();
    setInterval(tick, 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
