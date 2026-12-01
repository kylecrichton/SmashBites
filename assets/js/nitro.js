/* ==========================================================================
   NITRO PIZZA — site engine
   No frameworks, no build step. Reads everything from window.NITRO
   (nitro.config.js). Sections:
     1. utils + time (timezone-correct, no libraries)
     2. schedule (config stops + Google Sheet CSV + preview sample data)
     3. status (live / next / none) → nav chip, hero pill, dock, stop card
     4. week strip + day card + map + truck drive-in
     5. menu (tabs, lemonade glasses, drinks)
     6. links (order / DoorDash / social / phone fallbacks)
     7. catering form (endpoint or pre-filled text message)
     8. motion (hero FX canvas, intro, reveals, tickers, parallax)
     9. preview checklist, JSON-LD, boot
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
  const DIGITS = (biz.phone || '').replace(/\D/g, '');
  const TEL = DIGITS ? '+1' + DIGITS : '';
  const IS_TOUCH = matchMedia('(pointer: coarse)').matches;
  const IS_IOS = /iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const SITE = 'https://' + (biz.website || 'nitropizzatruck.com');

  /* ======================================================================
     1. UTILS + TIME
     ====================================================================== */
  const pad = n => String(n).padStart(2, '0');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const wait = ms => new Promise(r => setTimeout(r, ms));

  let toastTimer;
  function toast(msg) {
    const t = $('[data-toast]');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('is-on'), 4200);
  }

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (_) { /* ignore */ }
      ta.remove(); return ok;
    }
  }

  const partsFmt = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit'
  });
  function zParts(ms) {
    const o = {};
    for (const p of partsFmt.formatToParts(new Date(ms))) o[p.type] = p.value;
    return { y: +o.year, m: +o.month, d: +o.day, h: (+o.hour) % 24, mi: +o.minute, s: +o.second };
  }
  const keyOf = ms => { const p = zParts(ms); return `${p.y}-${pad(p.m)}-${pad(p.d)}`; };
  const addDays = (key, n) => { const [y, m, d] = key.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
  const dowOf = key => { const [y, m, d] = key.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
  function offsetAt(ms) { const p = zParts(ms); return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(ms / 1000) * 1000; }
  /** wall-clock time in the truck's timezone → epoch ms */
  function zToUtc(key, hm) {
    const [y, m, d] = key.split('-').map(Number);
    const [h, mi] = hm.split(':').map(Number);
    const guess = Date.UTC(y, m - 1, d, h, mi);
    let ts = guess - offsetAt(guess);
    const o2 = offsetAt(ts);
    if (guess - o2 !== ts) ts = guess - o2;
    return ts;
  }
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const DOWL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monDay = key => { const [, m, d] = key.split('-').map(Number); return `${MON[m - 1]} ${d}`; };
  function fmtTime(hm) {
    let [h, m] = hm.split(':').map(Number);
    const ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return m ? `${h}:${pad(m)} ${ap}` : `${h} ${ap}`;
  }
  const fmtRange = s => `${fmtTime(s.start)} – ${fmtTime(s.end)}`;
  function fmtDur(ms) {
    const mins = Math.max(1, Math.round(ms / 60000));
    const h = Math.floor(mins / 60), m = mins % 60;
    if (h >= 24) { const d = Math.round(h / 24); return `${d} day${d > 1 ? 's' : ''}`; }
    return h ? `${h}h ${pad(m)}m` : `${m} min`;
  }
  function tzLabel() {
    try {
      const n = new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'long' }).formatToParts(new Date()).find(p => p.type === 'timeZoneName').value;
      return n.replace(/ (Standard|Daylight) Time$/, '').replace(/ Time$/, '');
    } catch (_) { return TZ; }
  }
  const shortAddr = a => (a || '').split(',')[0].trim();

  /* ======================================================================
     2. SCHEDULE
     ====================================================================== */
  function parseTime(v) {
    if (v == null || v === '') return null;
    const m = String(v).trim().toLowerCase().replace(/\./g, '').match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm|a|p)?$/);
    if (!m) return null;
    let h = +m[1]; const mi = +(m[2] || 0); const ap = m[3];
    if (ap) { if (ap[0] === 'p' && h < 12) h += 12; if (ap[0] === 'a' && h === 12) h = 0; }
    if (h > 23 || mi > 59) return null;
    return `${pad(h)}:${pad(mi)}`;
  }
  function parseDate(v) {
    const s = String(v || '').trim();
    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
    if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${pad(m[1])}-${pad(m[2])}`;
    return null;
  }
  function parseCSV(text) {
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') q = false;
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(x => x.trim() !== ''));
  }
  function normStop(s) {
    const date = parseDate(s.date), start = parseTime(s.start);
    if (!date || !start) return null;
    const end = parseTime(s.end) || `${pad((+start.slice(0, 2) + 3) % 24)}${start.slice(2)}`;
    const startAt = zToUtc(date, start);
    let endAt = zToUtc(date, end);
    if (endAt <= startAt) endAt += 864e5;
    return {
      date, start, end, startAt, endAt,
      name: String(s.name || '').trim() || `${biz.name} truck`,
      address: String(s.address || '').trim(),
      note: String(s.note || '').trim(),
      sample: !!s.sample
    };
  }

  /** Clearly-labelled sample stops, ONLY in preview mode with no real data. */
  function sampleStops(todayKey) {
    const H = zParts(Date.now()).h;
    const area = biz.area || '';
    const city = area.split(',')[0] || '';
    const where = hood => (city ? `${hood}, ${area}` : hood);
    const out = [];
    const add = (off, start, end, name, hood) => out.push({ date: addDays(todayKey, off), start, end, name, address: where(hood), sample: true });
    if (H >= 9 && H <= 21) add(0, `${pad(H - 1)}:00`, `${pad(Math.min(H + 2, 23))}:${H + 2 > 23 ? '59' : '00'}`, H >= 16 ? 'Brewery Night' : 'Midtown Lunch Run', H >= 16 ? 'Benson' : 'Midtown');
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

  let STOPS = [];
  let usingSample = false;
  let sheetFailed = false;
  async function loadSchedule() {
    const list = [];
    const sched = C.schedule || {};
    (sched.stops || []).forEach(s => { const n = normStop(s); if (n) list.push(n); });
    if (sched.sheetCsvUrl) {
      try {
        const r = await fetch(sched.sheetCsvUrl, { cache: 'no-store' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const rows = parseCSV(await r.text());
        const head = (rows.shift() || []).map(h => h.trim().toLowerCase());
        rows.forEach(cells => {
          const o = {}; head.forEach((h, i) => { o[h] = cells[i]; });
          const n = normStop(o); if (n) list.push(n);
        });
      } catch (e) { sheetFailed = true; console.warn('[nitro] schedule sheet could not be loaded:', e); }
    }
    if (!list.length && PREVIEW) {
      sampleStops(keyOf(Date.now())).forEach(s => { const n = normStop(s); if (n) list.push(n); });
      usingSample = true;
    }
    list.sort((a, b) => a.startAt - b.startAt);
    STOPS = list;
  }
  const byDay = key => STOPS.filter(s => s.date === key);

  /* ======================================================================
     3. STATUS
     ====================================================================== */
  function status(now = Date.now()) {
    const live = STOPS.find(s => s.startAt <= now && now < s.endAt);
    if (live) return { kind: 'live', stop: live };
    const next = STOPS.find(s => s.startAt > now);
    if (next) return { kind: 'next', stop: next };
    return { kind: 'none' };
  }
  function whenLabel(stop, todayKey) {
    if (stop.date === todayKey) return 'Today';
    if (stop.date === addDays(todayKey, 1)) return 'Tomorrow';
    return DOWL[dowOf(stop.date)];
  }
  function renderStatus() {
    const now = Date.now();
    const today = keyOf(now);
    const st = status(now);
    const chip = $('[data-status="chip"]'), chipText = $('[data-status="chip-text"]');
    const pill = $('[data-status="pill"]');
    const dock = $('[data-status="dock"]');
    let chipT, label, name, meta;
    if (st.kind === 'live') {
      const s = st.stop;
      chipT = `Live · ${s.name}`;
      label = 'Live now';
      name = s.name;
      meta = `Until ${fmtTime(s.end)}${s.address ? ' · ' + shortAddr(s.address) : ''}`;
    } else if (st.kind === 'next') {
      const s = st.stop, w = whenLabel(s, today);
      chipT = `Next · ${w === 'Today' || w === 'Tomorrow' ? w : DOW[dowOf(s.date)]} ${fmtTime(s.start)}`;
      label = w === 'Today' ? 'Up next · today' : `Next stop · ${w}`;
      name = s.name;
      meta = `${fmtRange(s)}${s.address ? ' · ' + shortAddr(s.address) : ''}`;
    } else {
      chipT = `Schedule on ${biz.handle}`;
      label = 'No stops posted';
      name = `Follow ${biz.handle}`;
      meta = 'Truck locations post on social first';
    }
    if (chip) chip.dataset.state = st.kind;
    if (chipText) chipText.textContent = chipT;
    if (pill) {
      pill.dataset.state = st.kind;
      $('[data-status="pill-label"]').textContent = label + (usingSample ? ' · sample' : '');
      $('[data-status="pill-name"]').textContent = name;
      $('[data-status="pill-meta"]').textContent = meta;
    }
    if (dock) dock.textContent = st.kind === 'live' ? 'Live now' : 'Find truck';
  }

  /* ======================================================================
     4. WEEK + DAY + MAP + TRUCK
     ====================================================================== */
  let todayKey = keyOf(Date.now());
  let selKey = todayKey;
  let featured = 0;
  let mapReady = false;
  let lastMapQ = null;

  function renderWeek() {
    const list = $('[data-week]');
    if (!list) return;
    list.innerHTML = '';
    for (let i = 0; i < 7; i++) {
      const key = addDays(todayKey, i);
      const stops = byDay(key);
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'day' + (stops.length ? '' : ' is-off') + (i === 0 ? ' is-today' : '');
      b.dataset.key = key;
      const first = stops[0];
      b.innerHTML =
        (i === 0 ? '<span class="day__tag">Today</span>' : '') +
        `<span class="day__dow">${DOW[dowOf(key)]}</span>` +
        `<span class="day__date">${monDay(key)}</span>` +
        `<span class="day__name">${first ? esc(first.name) : 'Off'}</span>` +
        `<span class="day__time">${first ? fmtRange(first) : 'No stop posted'}</span>` +
        (stops.length > 1 ? `<span class="day__more">+${stops.length - 1} more</span>` : '');
      b.setAttribute('aria-label', `${DOWL[dowOf(key)]} ${monDay(key)}: ${first ? stops.map(s => `${s.name}, ${fmtRange(s)}`).join('; ') : 'no stop posted'}`);
      b.addEventListener('click', () => selectDay(key, true));
      li.appendChild(b);
      list.appendChild(li);
    }
    markSelected();
  }
  function markSelected() {
    $$('.day').forEach(d => {
      const on = d.dataset.key === selKey;
      d.classList.toggle('is-selected', on);
      d.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function pickFeatured(key) {
    const stops = byDay(key);
    if (key !== todayKey || !stops.length) return 0;
    const now = Date.now();
    let i = stops.findIndex(s => s.startAt <= now && now < s.endAt);
    if (i < 0) i = stops.findIndex(s => s.startAt > now);
    if (i < 0) i = stops.length - 1;
    return i;
  }
  function selectDay(key, user) {
    selKey = key;
    featured = pickFeatured(key);
    markSelected();
    renderDay(user);
  }

  function directionsUrl(addr, apple) {
    const q = encodeURIComponent(addr);
    return apple ? `https://maps.apple.com/?daddr=${q}&dirflg=d` : `https://www.google.com/maps/dir/?api=1&destination=${q}`;
  }

  function renderDay(animate) {
    const card = $('.stop-card');
    if (!card) return;
    const D = n => $(`[data-day="${n}"]`, card.parentElement.parentElement);
    const stops = byDay(selKey);
    const isToday = selKey === todayKey;
    const now = Date.now();
    const badge = D('badge'), badgeText = D('badge-text');
    badge.className = 'badge';
    D('date').textContent = `${isToday ? 'Today · ' : ''}${DOWL[dowOf(selKey)]}, ${monDay(selKey)}`;
    const meter = D('meter'), note = D('note'), actions = D('actions'), alt = D('alt-map'), also = D('also');

    if (!stops.length) {
      badge.classList.add('is-off');
      badgeText.textContent = isToday ? 'No stop today' : 'Day off';
      D('name').textContent = isToday ? 'Not out today' : 'No stop posted';
      const nxt = STOPS.find(s => s.date > selKey || (s.date === selKey && s.startAt > now));
      D('addr').textContent = nxt ? `Next stop: ${whenLabel(nxt, todayKey)}, ${monDay(nxt.date)} — ${nxt.name}` : `Watch ${biz.handle} for the next stop.`;
      D('time').textContent = nxt ? fmtRange(nxt) : 'Schedule updates post on social';
      meter.hidden = true; note.hidden = true; actions.hidden = true; also.hidden = true;
      alt.textContent = nxt ? 'Jump to that stop →' : '';
      alt.removeAttribute('target');
      alt.href = '#today';
      alt.onclick = nxt ? (e => { e.preventDefault(); selectDay(nxt.date, true); }) : null;
      setMap(null);
    } else {
      const s = stops[clamp(featured, 0, stops.length - 1)];
      const live = s.startAt <= now && now < s.endAt;
      if (isToday) {
        if (live) { badge.classList.add('is-live'); badgeText.textContent = 'Live now'; }
        else if (s.startAt > now) { badge.classList.add('is-next'); badgeText.textContent = 'Up next'; }
        else { badge.classList.add('is-done'); badgeText.textContent = 'Wrapped'; }
      } else { badge.classList.add('is-next'); badgeText.textContent = selKey === addDays(todayKey, 1) ? 'Tomorrow' : 'Coming up'; }
      if (s.sample) badgeText.textContent += ' · sample';

      D('name').textContent = s.name;
      D('addr').textContent = s.address || 'Exact spot posted on social';
      D('time').textContent = `${fmtRange(s)} · ${tzLabel()}`;

      if (live) {
        meter.hidden = false;
        const p = clamp((now - s.startAt) / (s.endAt - s.startAt), 0, 1);
        const fill = D('meter-fill');
        requestAnimationFrame(() => fill.style.setProperty('--p', (p * 100).toFixed(1) + '%'));
        D('meter-label').textContent = `Serving now · closes in ${fmtDur(s.endAt - now)}`;
      } else if (isToday && s.startAt > now) {
        meter.hidden = false;
        D('meter-fill').style.setProperty('--p', '0%');
        D('meter-label').textContent = `Window opens in ${fmtDur(s.startAt - now)}`;
      } else meter.hidden = true;

      const noteText = s.note || (s.sample ? 'Sample stop — preview mode only. Real stops replace this automatically.' : '');
      note.textContent = noteText; note.hidden = !noteText;

      actions.hidden = false;
      const dir = D('directions');
      if (s.address) {
        dir.hidden = false;
        dir.href = directionsUrl(s.address, IS_IOS);
        alt.textContent = IS_IOS ? 'Open in Google Maps instead' : 'Open in Apple Maps instead';
        alt.href = directionsUrl(s.address, !IS_IOS);
        alt.target = '_blank';
        alt.onclick = null;
      } else { dir.hidden = true; alt.textContent = ''; }
      D('ics').onclick = () => downloadICS(s);
      D('share').onclick = () => shareStop(s);

      if (stops.length > 1) {
        also.hidden = false;
        also.innerHTML = stops.map((o, i) =>
          `<li><button type="button" data-i="${i}" aria-current="${i === featured}">${esc(o.name)} <small>${fmtRange(o)}</small></button></li>`).join('');
        $$('button', also).forEach(b => b.addEventListener('click', () => { featured = +b.dataset.i; renderDay(true); }));
      } else also.hidden = true;
      setMap(s);
    }
    if (animate && !RM) {
      card.classList.remove('is-swap'); void card.offsetWidth; card.classList.add('is-swap');
    }
  }

  function setMap(s) {
    const frame = $('[data-day="map"]');
    const tag = $('[data-day="maptag"]');
    if (!frame) return;
    tag.textContent = s ? (s.address ? shortAddr(s.address) : s.name) : '';
    const q = s && s.address ? s.address : null;
    if (!mapReady || q === lastMapQ) return;
    lastMapQ = q;
    if (q) frame.src = `https://maps.google.com/maps?q=${encodeURIComponent(q)}&z=14&ie=UTF8&iwloc=&output=embed`;
    else frame.removeAttribute('src');
    frame.style.visibility = q ? 'visible' : 'hidden';
  }

  function icsStamp(ms) { return new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }
  function icsEsc(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
  function downloadICS(s) {
    const body = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nitro Pizza//Truck Schedule//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:${s.startAt}-${s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}@${biz.website || 'nitropizzatruck.com'}`,
      `DTSTAMP:${icsStamp(Date.now())}`,
      `DTSTART:${icsStamp(s.startAt)}`,
      `DTEND:${icsStamp(s.endAt)}`,
      `SUMMARY:${icsEsc(`${biz.name} — ${s.name}`)}`,
      s.address ? `LOCATION:${icsEsc(s.address)}` : '',
      `DESCRIPTION:${icsEsc(`${biz.name} truck. Order: ${SITE}/#order  ·  Updates: ${biz.handle}`)}`,
      `URL:${SITE}/#today`,
      'END:VEVENT', 'END:VCALENDAR'
    ].filter(Boolean).join('\r\n');
    const url = URL.createObjectURL(new Blob([body], { type: 'text/calendar;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = `nitro-pizza-${s.date}.ics`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('Calendar event downloaded — open it to add the stop.');
  }
  async function shareStop(s) {
    const day = s.date === todayKey ? 'Today' : `${DOWL[dowOf(s.date)]} ${monDay(s.date)}`;
    const text = `${biz.name} truck — ${s.name}${s.address ? ', ' + s.address : ''}. ${day}, ${fmtRange(s)}.`;
    const url = /^https?:/.test(location.href) ? location.href.split('#')[0] + '#today' : SITE + '/#today';
    if (navigator.share) { try { await navigator.share({ title: biz.name, text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    toast((await copyText(`${text} ${url}`)) ? 'Stop details copied — paste them anywhere.' : text);
  }

  function initRig() {
    const stage = $('.mapstage'), rig = $('[data-rig]');
    if (!stage || !rig) return;
    const io = new IntersectionObserver(es => {
      es.forEach(e => {
        if (!e.isIntersecting) return;
        mapReady = true;
        const s = byDay(selKey)[featured];
        setMap(byDay(selKey).length ? s : null);
        if (!RM && !rig.classList.contains('is-arrived') && e.intersectionRatio > 0.3) {
          const r = rig.getBoundingClientRect();
          const travel = r.right + 60;
          const tire = r.width * 0.112;
          rig.style.setProperty('--from', `${-travel}px`);
          rig.style.setProperty('--turns', (travel / (Math.PI * tire)).toFixed(2));
          rig.style.setProperty('--drive', `${clamp(travel / 900, 1.6, 2.4).toFixed(2)}s`);
          rig.classList.add('is-arrived');
        }
        if (rig.classList.contains('is-arrived') || RM) io.disconnect();
      });
    }, { threshold: [0, 0.31, 0.5], rootMargin: '200px 0px 0px 0px' });
    io.observe(stage);
  }

  /* ======================================================================
     5. MENU
     ====================================================================== */
  const fmtPrice = p => {
    if (p == null || p === '') return '';
    if (typeof p === 'number') return '$' + (p % 1 ? p.toFixed(2) : p);
    const s = String(p).trim();
    return /^\d/.test(s) ? '$' + s : s;
  };
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const ch = sh => clamp(Math.round(((n >> sh) & 255) * f), 0, 255);
    return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
  }
  function glassSVG(c, i) {
    const id = 'g' + i;
    const bubbles = [[42, 3.1, 0], [58, 2.6, .9], [74, 3.6, 1.6], [50, 2.9, 2.2], [66, 3.3, .4]]
      .map(([x, t, dl], k) => `<circle class="bub" cx="${x}" cy="${166 - k * 3}" r="${1.6 + (k % 3) * .7}" fill="rgba(255,255,255,.75)" style="--t:${t}s;--dl:${dl}s"/>`).join('');
    const glass = 'M18 24 L102 24 L92 166 Q91 174 83 174 L37 174 Q29 174 28 166 Z';
    return `<svg class="glass" viewBox="0 0 120 184" aria-hidden="true">
      <defs>
        <clipPath id="${id}c"><path d="${glass}"/></clipPath>
        <linearGradient id="${id}l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${shade(c, .62)}"/></linearGradient>
      </defs>
      <path d="M68 2 L82 0 L74 120" stroke="${shade(c, .5)}" stroke-width="6" fill="none" stroke-linecap="round"/>
      <g clip-path="url(#${id}c)">
        <rect width="120" height="184" fill="rgba(255,255,255,.035)"/>
        <g transform="translate(0 60)">
          <path class="liquid-wave w2" d="M0 5 Q15 0 30 5 T60 5 T90 5 T120 5 T150 5 T180 5 V130 H0 Z" fill="${c}"/>
          <path class="liquid-wave" d="M0 8 Q15 2 30 8 T60 8 T90 8 T120 8 T150 8 T180 8 V130 H0 Z" fill="url(#${id}l)"/>
        </g>
        <rect x="34" y="66" width="24" height="24" rx="4" transform="rotate(16 46 78)" fill="rgba(255,255,255,.2)" stroke="rgba(255,255,255,.45)" stroke-width="1.2"/>
        <rect x="60" y="78" width="21" height="21" rx="4" transform="rotate(-12 70 88)" fill="rgba(255,255,255,.16)" stroke="rgba(255,255,255,.4)" stroke-width="1.2"/>
        ${bubbles}
        <path d="M27 34 L35 34 L33 160 L28 160 Z" fill="rgba(255,255,255,.16)"/>
      </g>
      <path d="${glass}" fill="none" stroke="rgba(255,255,255,.62)" stroke-width="2.4" stroke-linejoin="round"/>
      <ellipse cx="60" cy="24" rx="42" ry="3.4" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="1.6"/>
    </svg>`;
  }
  function panelHTML(cat, i, total) {
    let k = 0;
    const stg = () => `class="stg" style="--i:${k++}"`;
    const head =
      `<p class="panel-num stg" style="--i:${k++}">${pad(i + 1)} / ${pad(total)}</p>` +
      `<h3 class="panel-title stg" style="--i:${k++}">${esc(cat.name)}</h3>` +
      (cat.tagline ? `<p class="panel-tag stg" style="--i:${k++}">${esc(cat.tagline)}</p>` : '');
    const items = cat.items || [];
    if (cat.style === 'lemonade') {
      return head + `<div class="lemons">` + items.map((it, j) =>
        `<div ${stg()} ><div class="lemon" style="--c:${esc(it.color || '#FED504')}">${glassSVG(it.color || '#FED504', `${i}-${j}`)}
          <p class="lemon__name">${esc(it.name)}</p>${fmtPrice(it.price) ? `<p class="lemon__price">${esc(fmtPrice(it.price))}</p>` : ''}</div></div>`).join('') + `</div>`;
    }
    if (cat.style === 'list') {
      return head + `<ol class="drinks">` + items.map((it, j) => {
        const pr = fmtPrice(it.price);
        return `<li ${stg()}><small>${pad(j + 1)}</small><span>${esc(it.name)}</span>${pr ? `<span class="lead"></span><span class="price">${esc(pr)}</span>` : ''}</li>`;
      }).join('') + `</ol>`;
    }
    if (items.length) {
      return head + `<div class="items">` + items.map(it => {
        const pr = fmtPrice(it.price);
        return `<article ${stg()}><div class="item${it.soldOut ? ' is-sold' : ''}">
          ${it.photo ? `<div class="item__photo"><img src="${esc(it.photo)}" alt="${esc(it.name)}" loading="lazy"></div>` : ''}
          <div class="item__body">
            <div class="item__top"><h4 class="item__name">${esc(it.name)}</h4>${pr ? `<span class="item__price">${esc(pr)}</span>` : ''}</div>
            ${it.description ? `<p class="item__desc">${esc(it.description)}</p>` : ''}
            ${it.tags && it.tags.length ? `<div class="item__tags">${it.tags.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}
          </div></div></article>`;
      }).join('') + `</div>`;
    }
    return head + `<div class="soon stg" style="--i:${k++}">
      <p class="soon__label"><svg class="i" aria-hidden="true"><use href="#i-bolt"/></svg>Lineup dropping soon</p>
      <p class="soon__title">The ${esc(cat.name)} card is being finalized.</p>
      <p class="soon__text">Final ${esc(cat.name.toLowerCase())} and prices post here first — and on ${esc(biz.handle)}. Hungry now? Find the truck and order at the window.</p>
      <div class="soon__ctas">
        <a class="btn btn--red btn--sm" href="#today"><svg class="i" aria-hidden="true"><use href="#i-pin"/></svg><span>Find the truck</span></a>
        <a class="btn btn--dark btn--sm" href="${esc(links.instagram || '#follow')}" target="_blank" rel="noopener"><svg class="i" aria-hidden="true"><use href="#i-ig"/></svg><span>Follow for the drop</span></a>
      </div>
      ${PREVIEW ? `<p class="soon__dev">Owner note (preview only): add items to <code>menu → ${esc(cat.id)} → items</code> in <code>nitro.config.js</code>.</p>` : ''}
    </div>`;
  }

  function initMenu() {
    const cats = (C.menu || []).filter(c => c && c.name);
    const rail = $('[data-menu-tabs]'), panel = $('[data-menu-panel]'), ind = $('.lineup__ind');
    if (!rail || !panel || !cats.length) return;
    panel.id = 'menu-panel';
    const tabs = cats.map((c, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'tab'; b.setAttribute('role', 'tab');
      b.id = `tab-${c.id || i}`; b.setAttribute('aria-controls', 'menu-panel');
      b.innerHTML = `<small>${pad(i + 1)}</small><span>${esc(c.name)}</span>`;
      b.addEventListener('click', () => show(i, true));
      b.addEventListener('keydown', e => {
        const k = e.key; let n = null;
        if (k === 'ArrowDown' || k === 'ArrowRight') n = (i + 1) % cats.length;
        if (k === 'ArrowUp' || k === 'ArrowLeft') n = (i - 1 + cats.length) % cats.length;
        if (k === 'Home') n = 0; if (k === 'End') n = cats.length - 1;
        if (n != null) { e.preventDefault(); show(n, true); tabs[n].focus(); }
      });
      rail.appendChild(b);
      return b;
    });
    let cur = -1, busy = null;
    const moveInd = () => {
      const t = tabs[cur]; if (!t || !ind) return;
      ind.style.setProperty('--y', t.offsetTop + 'px');
      ind.style.setProperty('--h', t.offsetHeight + 'px');
    };
    function show(i, user) {
      if (i === cur) return;
      cur = i;
      tabs.forEach((t, j) => { t.setAttribute('aria-selected', j === i ? 'true' : 'false'); t.tabIndex = j === i ? 0 : -1; });
      panel.setAttribute('aria-labelledby', tabs[i].id);
      moveInd();
      if (user && tabs[i].scrollIntoView && matchMedia('(max-width: 960px)').matches) {
        tabs[i].scrollIntoView({ block: 'nearest', inline: 'center', behavior: RM ? 'auto' : 'smooth' });
      }
      const render = () => {
        panel.innerHTML = panelHTML(cats[i], i, cats.length);
        panel.classList.remove('is-out', 'is-in'); void panel.offsetWidth; panel.classList.add('is-in');
      };
      clearTimeout(busy);
      if (user && !RM) { panel.classList.add('is-out'); busy = setTimeout(render, 240); } else render();
    }
    show(0, false);
    addEventListener('resize', moveInd);
    if (document.fonts) document.fonts.ready.then(moveInd);
  }

  /* ======================================================================
     6. LINKS
     ====================================================================== */
  function wireLinks() {
    const missing = { order: !links.orderDirect, doordash: !links.doordash };
    $$('[data-link]').forEach(a => {
      const k = a.dataset.link;
      if (k === 'tel') { a.href = `tel:${TEL}`; return; }
      if (k === 'sms') { a.href = `sms:${TEL}`; return; }
      if (k === 'instagram' || k === 'facebook') {
        if (links[k]) { a.href = links[k]; a.target = '_blank'; a.rel = 'noopener'; }
        return;
      }
      if (k === 'order' || k === 'doordash') {
        const url = k === 'order' ? links.orderDirect : links.doordash;
        if (url) { a.href = url; a.target = '_blank'; a.rel = 'noopener'; return; }
        if (PREVIEW) {
          a.addEventListener('click', e => {
            e.preventDefault();
            toast(k === 'order'
              ? 'Preview: direct-ordering link not connected yet. Add it as links.orderDirect in nitro.config.js.'
              : 'Preview: DoorDash link not connected yet. Add it as links.doordash in nitro.config.js.');
          });
          return;
        }
        // live mode, no link: never ship a dead button
        if (k === 'order') {
          a.href = `tel:${TEL}`;
          const label = $('span:not(.ramp__num):not(.ramp__go):not(.ramp__streaks)', a);
          const title = $('.ramp__title', a);
          if (title) { title.textContent = 'Call to order'; const sub = $('.ramp__sub', a); if (sub) sub.textContent = biz.phone; }
          else if (label) label.textContent = a.classList.contains('dock__btn') ? 'Call' : 'Call to order';
        } else {
          (a.closest('li') || a).hidden = true;
          a.hidden = true;
        }
      }
    });
    if (!PREVIEW && missing.doordash) { const d = $('.dock'); if (d) d.style.gridTemplateColumns = '1fr 1fr'; }
    $$('[data-copy]').forEach(b => b.addEventListener('click', async () => {
      toast((await copyText(b.dataset.copy)) ? `Copied ${b.dataset.copy}` : b.dataset.copy);
    }));
  }

  /* ======================================================================
     7. CATERING
     ====================================================================== */
  function initCatering() {
    const f = $('[data-cform]');
    if (!f) return;
    const endpoint = (C.catering || {}).formEndpoint;
    const label = $('[data-cform-label]', f), fine = $('[data-cform-fine]', f);
    const date = f.elements.date;
    if (date) date.min = todayKey;
    if (endpoint) { label.textContent = 'Send request'; fine.textContent = `Goes straight to the Nitro Pizza team. Prefer to talk? Call ${biz.phone}.`; }
    else if (!IS_TOUCH) { label.textContent = 'Copy my request'; fine.textContent = `We'll copy your request so you can text it to ${biz.phone} — or just call.`; }

    f.addEventListener('input', e => { if (e.target.getAttribute('aria-invalid')) e.target.removeAttribute('aria-invalid'); });
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const req = ['name', 'date', 'guests', 'location'];
      let bad = null;
      req.forEach(n => {
        const el = f.elements[n];
        const ok = el && String(el.value).trim() && (!el.checkValidity || el.checkValidity());
        if (!ok) { el.setAttribute('aria-invalid', 'true'); bad = bad || el; }
      });
      if (bad) { bad.focus(); toast('Fill in the highlighted fields so we can quote your event.'); return; }
      const v = n => String(f.elements[n].value || '').trim();
      const d = v('date');
      const prettyDate = d ? `${DOWL[dowOf(d)]}, ${monDay(d)}, ${d.slice(0, 4)}` : '';
      const msg = [
        `Hi ${biz.name}! Catering request:`,
        `Name: ${v('name')}`,
        v('phone') && `Phone: ${v('phone')}`,
        `Date: ${prettyDate}`,
        `Guests: ~${v('guests')}`,
        `Location: ${v('location')}`,
        v('notes') && `Notes: ${v('notes')}`
      ].filter(Boolean).join('\n');

      if (endpoint) {
        try {
          const r = await fetch(endpoint, {
            method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ name: v('name'), phone: v('phone'), date: d, guests: v('guests'), location: v('location'), notes: v('notes'), _subject: 'Catering request — Nitro Pizza website', message: msg })
          });
          if (!r.ok) throw new Error('HTTP ' + r.status);
          f.reset(); toast("Request sent. We'll be in touch soon.");
          return;
        } catch (err) { console.warn('[nitro] catering endpoint failed', err); toast(`Couldn't send — call or text ${biz.phone}. Your request was copied.`); copyText(msg); return; }
      }
      const copied = await copyText(msg);
      if (IS_TOUCH) {
        location.href = `sms:${TEL}${IS_IOS ? '&' : '?'}body=${encodeURIComponent(msg)}`;
        toast('Opening your messages…');
      } else toast(copied ? `Request copied — text it to ${biz.phone} or paste it anywhere.` : `Text this to ${biz.phone}: ${msg}`);
    });
  }

  /* ======================================================================
     8. MOTION
     ====================================================================== */
  const TAU = Math.PI * 2;
  const easeOut = t => 1 - Math.pow(1 - t, 3);

  /** Graduated halftone field anchored to a corner — the wrap's signature texture. */
  function halftoneDots(w, h, corner, s, reach) {
    const dots = [];
    const dirs = { tl: [0, 0, 1, .62], br: [w, h, -1, -.62], tr: [w, 0, -1, .62], bl: [0, h, 1, -.62] };
    const [ox, oy, dx0, dy0] = dirs[corner];
    const L = Math.hypot(dx0, dy0), dx = dx0 / L, dy = dy0 / L;
    const R = reach * Math.max(w, h);
    const rowH = s * 0.866;
    for (let r = 0, y = 0; y <= h + s; r++, y = r * rowH) {
      for (let x = (r % 2) * s / 2; x <= w + s; x += s) {
        const f = 1 - ((x - ox) * dx + (y - oy) * dy) / R;
        if (f > 0) dots.push({ x, y, f: Math.min(f, 1.25), ph: (x + y) * 0.011 });
      }
    }
    return dots;
  }

  class HeroFX {
    constructor(canvas, hero) {
      this.c = canvas; this.hero = hero; this.x = canvas.getContext('2d');
      this.embers = []; this.sparks = []; this.rings = [];
      this.bloom = RM ? 1 : 0; this.running = false; this.inView = true; this.last = 0; this.t = 0;
      this.resize();
      addEventListener('resize', () => { clearTimeout(this._rt); this._rt = setTimeout(() => this.resize(), 120); });
    }
    resize() {
      const r = this.hero.getBoundingClientRect();
      this.dpr = Math.min(devicePixelRatio || 1, 2);
      this.w = r.width; this.h = r.height;
      this.c.width = Math.round(this.w * this.dpr); this.c.height = Math.round(this.h * this.dpr);
      this.x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.mobile = this.w < 700;
      this.s = this.mobile ? 11 : 14;
      // reach is relative to the longer side; portrait phones need a much tighter field
      this.dots = halftoneDots(this.w, this.h, 'tl', this.s, this.mobile ? .3 : .36)
        .concat(halftoneDots(this.w, this.h, 'br', this.s, this.mobile ? .24 : .3));
      this.maxEmbers = this.mobile ? 26 : 58;
      if (!this.running) this.draw(0);
    }
    spawnEmber(initial) {
      const w = this.w, h = this.h;
      return {
        x: Math.random() * w * 1.1 - w * .05,
        y: initial ? Math.random() * h : h + 10 + Math.random() * 40,
        vx: 8 + Math.random() * 34, vy: -(22 + Math.random() * 64),
        size: .7 + Math.random() * 2.2, life: 0, max: 3 + Math.random() * 5,
        hue: Math.random(), wob: Math.random() * TAU
      };
    }
    burst(px, py) {
      const n = this.mobile ? 70 : 130;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const sp = 260 + Math.random() * (this.mobile ? 520 : 900);
        this.sparks.push({ x: px + Math.cos(a) * 30, y: py + Math.sin(a) * 18, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * .7 - 60, life: 0, max: .45 + Math.random() * .75, w: 1 + Math.random() * 2.2 });
      }
      this.rings.push({ x: px, y: py, life: 0, max: .75, R: Math.max(this.w, this.h) * .55 });
      this.rings.push({ x: px, y: py, life: -.08, max: .9, R: Math.max(this.w, this.h) * .38 });
    }
    start() {
      if (RM) { this.draw(0); return; }
      while (this.embers.length < this.maxEmbers * .6) this.embers.push(this.spawnEmber(true));
      this.running = true; this.last = performance.now();
      const loop = now => {
        if (!this.running) return;
        const dt = Math.min(.05, (now - this.last) / 1000); this.last = now;
        if (this.inView && !document.hidden) { this.t += dt; this.step(dt); this.draw(this.t); }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }
    step(dt) {
      this.bloom = Math.min(1, this.bloom + dt / .9);
      if (this.embers.length < this.maxEmbers && Math.random() < .5) this.embers.push(this.spawnEmber(false));
      this.embers = this.embers.filter(e => {
        e.life += dt; e.wob += dt * 2;
        e.x += (e.vx + Math.sin(e.wob) * 12) * dt; e.y += e.vy * dt;
        return e.life < e.max && e.y > -20;
      });
      this.sparks = this.sparks.filter(p => {
        p.life += dt;
        const drag = Math.pow(.06, dt);
        p.vx *= drag; p.vy = p.vy * drag + 520 * dt;
        p.px = p.x; p.py = p.y; p.x += p.vx * dt; p.y += p.vy * dt;
        return p.life < p.max;
      });
      this.rings = this.rings.filter(r => (r.life += dt) < r.max);
    }
    draw(t) {
      const x = this.x, w = this.w, h = this.h;
      x.clearRect(0, 0, w, h);
      // halftone corners, breathing
      const b = easeOut(this.bloom);
      x.fillStyle = '#E3021C';
      x.beginPath();
      const half = this.s * .5;
      for (const d of this.dots) {
        const breathe = RM ? 1 : .84 + .16 * Math.sin(t * 1.5 - d.ph);
        const r = half * Math.pow(Math.min(d.f, 1), .8) * breathe * b * (d.f > 1 ? 1.12 : 1);
        if (r < .4) continue;
        x.moveTo(d.x + r, d.y); x.arc(d.x, d.y, r, 0, TAU);
      }
      x.fill();
      if (RM) return;
      x.globalCompositeOperation = 'lighter';
      for (const e of this.embers) {
        const k = e.life / e.max;
        const a = Math.sin(Math.PI * k) * (.55 + .45 * Math.sin(e.wob * 3));
        const col = e.hue < .45 ? '254,213,4' : e.hue < .8 ? '255,120,40' : '250,2,68';
        x.fillStyle = `rgba(${col},${(a * .18).toFixed(3)})`;
        x.beginPath(); x.arc(e.x, e.y, e.size * 3.2, 0, TAU); x.fill();
        x.fillStyle = `rgba(${col},${a.toFixed(3)})`;
        x.beginPath(); x.arc(e.x, e.y, e.size, 0, TAU); x.fill();
      }
      for (const p of this.sparks) {
        const k = 1 - p.life / p.max;
        x.strokeStyle = k > .55 ? `rgba(255,240,180,${k})` : `rgba(254,${Math.round(80 + 130 * k)},20,${k})`;
        x.lineWidth = p.w * k + .4;
        x.beginPath(); x.moveTo(p.px ?? p.x, p.py ?? p.y); x.lineTo(p.x, p.y); x.stroke();
      }
      for (const r of this.rings) {
        if (r.life < 0) continue;
        const k = r.life / r.max, e = easeOut(k);
        x.strokeStyle = `rgba(255,255,255,${(.55 * (1 - k)).toFixed(3)})`;
        x.lineWidth = 10 * (1 - k) + .5;
        x.beginPath(); x.ellipse(r.x, r.y, r.R * e, r.R * e * .55, 0, 0, TAU); x.stroke();
      }
      x.globalCompositeOperation = 'source-over';
    }
  }

  function staticHalftones() {
    const spots = [
      ['.today', 'tr', 'rgba(174,2,53,.8)', .3, { right: 0, top: 0, w: .55, h: .45 }],
      ['.lineup__stage', 'tr', 'rgba(174,2,53,.75)', .42, { right: 0, top: 0, w: .7, h: .6 }],
      ['.follow', 'br', '#E3021C', .34, { right: 0, bottom: 0, w: .6, h: .8 }],
      ['.cater', 'tr', 'rgba(174,2,53,.85)', .3, { right: 0, top: 0, w: .6, h: .5 }]
    ];
    const draw = () => spots.forEach(([sel, corner, color, reach, box]) => {
      const host = $(sel); if (!host) return;
      let cv = $(':scope > canvas.ht', host);
      if (!cv) { cv = document.createElement('canvas'); cv.className = 'ht'; cv.setAttribute('aria-hidden', 'true'); host.prepend(cv); }
      const hr = host.getBoundingClientRect();
      const w = Math.round(hr.width * box.w), h = Math.round(Math.min(hr.height * box.h, 900));
      const dpr = Math.min(devicePixelRatio || 1, 2);
      cv.width = w * dpr; cv.height = h * dpr;
      Object.assign(cv.style, { width: w + 'px', height: h + 'px', left: box.left != null ? '0' : 'auto', right: box.right != null ? '0' : 'auto', top: box.top != null ? '0' : 'auto', bottom: box.bottom != null ? '0' : 'auto' });
      const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      const s = w < 500 ? 10 : 13;
      x.fillStyle = color; x.beginPath();
      halftoneDots(w, h, corner, s, reach).forEach(d => {
        const r = s * .5 * Math.pow(Math.min(d.f, 1), .85);
        if (r < .4) return;
        x.moveTo(d.x + r, d.y); x.arc(d.x, d.y, r, 0, TAU);
      });
      x.fill();
    });
    draw();
    let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(draw, 200); });
  }

  function splitWords(el) {
    let i = 0;
    const walk = node => {
      Array.from(node.childNodes).forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span'); w.className = 'w';
            const inner = document.createElement('span'); inner.textContent = part; inner.style.setProperty('--i', i++);
            w.appendChild(inner); frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
  }
  function splitChars(el) {
    let i = 0;
    const walk = node => Array.from(node.childNodes).forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        for (const ch of n.textContent) { const s = document.createElement('span'); s.className = 'ch'; s.textContent = ch; s.style.setProperty('--i', i++); frag.appendChild(s); }
        n.replaceWith(frag);
      } else if (n.nodeType === 1) walk(n);
    });
    walk(el);
    el.setAttribute('aria-label', el.textContent);
  }
  function fitText(el) {
    const cs = getComputedStyle(el.parentElement);
    const box = el.parentElement.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    el.style.fontSize = '100px';
    const w = el.getBoundingClientRect().width;
    el.style.fontSize = clamp(Math.floor(100 * box / w * .985), 28, 230) + 'px';
  }

  function initReveals() {
    $$('[data-split]').forEach(splitWords);
    $$('[data-fit]').forEach(el => { splitChars(el); fitText(el); });
    addEventListener('resize', () => $$('[data-fit]').forEach(fitText));
    if (document.fonts) document.fonts.ready.then(() => $$('[data-fit]').forEach(fitText));
    // stagger siblings
    $$('[data-reveal="up"]').forEach(el => {
      const sibs = $$(':scope > [data-reveal="up"]', el.parentElement);
      el.style.setProperty('--d', (sibs.indexOf(el) * 0.09) + 's');
    });
    $$('.ramps [data-reveal]').forEach((el, i) => el.style.setProperty('--d', (i * 0.12) + 's'));
    const targets = $$('[data-reveal], [data-split], [data-fit]');
    if (RM || !('IntersectionObserver' in window)) { targets.forEach(t => t.classList.add('is-in')); return; }
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), { threshold: 0.16, rootMargin: '0px 0px -6% 0px' });
    targets.forEach(t => io.observe(t));
  }

  function initTickers() {
    $$('[data-ticker]').forEach(el => {
      const base = el.innerHTML;
      let html = base; el.innerHTML = html;
      let guard = 0;
      while (el.scrollWidth < innerWidth * 1.25 && guard++ < 12) { html += base; el.innerHTML = html; }
      el.innerHTML = html + html;
      const speed = el.closest('.ticker--back') ? 55 : 80;
      el.style.setProperty('--dur', (el.scrollWidth / 2 / speed).toFixed(1) + 's');
    });
  }

  function initScrollFX() {
    const nav = $('#nav'), hero = $('.hero'), inner = $('.hero__inner'), blades = $('.blades'), tickers = $('.tickers');
    let lastY = scrollY, skew = 0, ticking = false;
    const onScroll = () => {
      if (ticking) return; ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        const y = scrollY;
        nav.classList.toggle('is-stuck', y > 24);
        if (!RM && hero) {
          const hh = hero.offsetHeight, p = clamp(y / hh, 0, 1.2);
          if (p <= 1.1) {
            inner.style.transform = `translate3d(0, ${(p * 90).toFixed(1)}px, 0)`;
            inner.style.opacity = (1 - p * 1.05).toFixed(3);
            blades.style.transform = `translate3d(0, ${(p * -70).toFixed(1)}px, 0)`;
          }
          const v = y - lastY;
          skew = clamp(skew * .8 + v * .25, -10, 10);
          if (tickers) tickers.style.transform = `skewX(${(-skew).toFixed(2)}deg)`;
        }
        lastY = y;
      });
    };
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    // ease the ticker skew back to 0 when scrolling stops
    if (!RM) setInterval(() => { if (Math.abs(skew) > .05) { skew *= .7; if (tickers) tickers.style.transform = `skewX(${(-skew).toFixed(2)}deg)`; } }, 80);

    // current section in nav
    const map = new Map($$('.nav__links a').map(a => [a.getAttribute('href').slice(1), a]));
    const io = new IntersectionObserver(es => es.forEach(e => {
      const a = map.get(e.target.id); if (!a) return;
      if (e.isIntersecting) { map.forEach(x => x.classList.remove('is-current')); a.classList.add('is-current'); }
    }), { rootMargin: '-45% 0px -50% 0px' });
    $$('main > section[id]').forEach(s => io.observe(s));
  }

  function initParallax() {
    if (RM || !matchMedia('(pointer: fine)').matches) return;
    const hero = $('.hero'), logo = $('.hero__logo img'), a = $('.hero__line--a'), b = $('.hero__line--b');
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = null;
    hero.addEventListener('pointermove', e => {
      const r = hero.getBoundingClientRect();
      tx = (e.clientX - r.left) / r.width - .5; ty = (e.clientY - r.top) / r.height - .5;
      if (!raf) raf = requestAnimationFrame(tick);
    });
    hero.addEventListener('pointerleave', () => { tx = ty = 0; if (!raf) raf = requestAnimationFrame(tick); });
    function tick() {
      cx += (tx - cx) * .08; cy += (ty - cy) * .08;
      logo.style.transform = `translate3d(${(cx * 22).toFixed(2)}px, ${(cy * 14).toFixed(2)}px, 0)`;
      a.style.transform = `translate3d(${(cx * -16).toFixed(2)}px, ${(cy * -8).toFixed(2)}px, 0)`;
      b.style.transform = `translate3d(${(cx * -26).toFixed(2)}px, ${(cy * -10).toFixed(2)}px, 0)`;
      raf = (Math.abs(tx - cx) + Math.abs(ty - cy) > .001) ? requestAnimationFrame(tick) : null;
    }
  }

  function initHeroMedia() {
    const m = C.media || {}, host = $('[data-hero-media]');
    if (!host || !(m.heroVideo || m.heroPoster)) return;
    if (m.heroVideo && !RM && !(navigator.connection && navigator.connection.saveData)) {
      const v = document.createElement('video');
      Object.assign(v, { muted: true, loop: true, playsInline: true, autoplay: true, preload: 'metadata' });
      v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
      if (m.heroPoster) v.poster = m.heroPoster;
      v.src = m.heroVideo;
      host.appendChild(v);
      v.play().catch(() => { /* autoplay blocked: poster stays */ });
    } else if (m.heroPoster) {
      const img = new Image(); img.src = m.heroPoster; img.alt = ''; host.appendChild(img);
    }
  }

  function initIntro(fx) {
    const hero = $('.hero');
    if (RM) { fx && fx.start(); return; }
    root.classList.add('is-live');
    fx && fx.start();
    setTimeout(() => {
      const logo = $('.hero__logo');
      if (fx && logo) {
        const lr = logo.getBoundingClientRect(), hr = hero.getBoundingClientRect();
        fx.burst(lr.left - hr.left + lr.width / 2, lr.top - hr.top + lr.height / 2);
      }
      hero.classList.add('is-shake');
      setTimeout(() => hero.classList.remove('is-shake'), 460);
    }, 760);
  }

  function initNav() {
    const burger = $('.nav__burger'), mnav = $('#mnav');
    if (!burger || !mnav) return;
    $$('.mnav__links a').forEach((a, i) => a.style.setProperty('--i', i));
    const set = open => {
      mnav.hidden = !open;
      mnav.classList.toggle('is-open', open);
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      $('use', burger).setAttribute('href', open ? '#i-x' : '#i-menu');
      document.body.style.overflow = open ? 'hidden' : '';
      document.body.classList.toggle('nav-open', open);
      $('#nav').classList.toggle('is-stuck', open || scrollY > 24);
      if (open) $('a', mnav).focus();
    };
    burger.addEventListener('click', () => set(mnav.hidden));
    mnav.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && !mnav.hidden) { set(false); burger.focus(); } });
  }

  function initDock() {
    const dock = $('.dock'), ctas = $('.hero__ctas');
    if (!dock) return;
    if (!ctas || !('IntersectionObserver' in window)) { dock.classList.add('is-on'); return; }
    new IntersectionObserver(es => es.forEach(e => dock.classList.toggle('is-on', !e.isIntersecting)), { threshold: 0 }).observe(ctas);
  }

  /* ======================================================================
     9. PREVIEW CHECKLIST, JSON-LD, BOOT
     ====================================================================== */
  function initPreview() {
    const host = $('[data-preview]');
    if (!host || !PREVIEW) return;
    const cats = C.menu || [];
    const food = cats.filter(c => !c.style);
    const anyItems = food.some(c => (c.items || []).length);
    const anyPrice = cats.some(c => (c.items || []).some(i => i.price != null && i.price !== ''));
    const anyMedia = !!(C.media && C.media.heroVideo) || cats.some(c => (c.items || []).some(i => i.photo));
    const realSched = !!((C.schedule || {}).stops || []).length || !!(C.schedule || {}).sheetCsvUrl;
    const rows = [
      [!!links.orderDirect, 'Direct-ordering link', 'links.orderDirect'],
      [!!links.doordash, 'DoorDash store link', 'links.doordash'],
      [anyItems, 'Pizza / Bread Bites / Finishes items', 'menu → items'],
      [anyPrice, 'Final prices', 'price on each item'],
      [realSched && !sheetFailed, sheetFailed ? 'Schedule sheet failed to load' : (realSched ? 'Live schedule connected' : 'Real schedule (showing samples)'), 'schedule.sheetCsvUrl or stops'],
      [anyMedia, 'Your own food photos / kitchen video', 'media.heroVideo, item.photo'],
      [false, 'Verify Instagram + Facebook URLs open your profiles', 'links.instagram / facebook'],
      [false, `Confirm service area "${biz.area || '—'}"`, 'business.area']
    ];
    const todo = rows.filter(r => !r[0]).length;
    host.innerHTML = `
      <div class="preview__panel" id="preview-panel" hidden>
        <h4>Preview build</h4>
        <p>Sample schedule and placeholder links are on. Fill these in <code>nitro.config.js</code>, then set <code>preview: false</code>.</p>
        <ul>${rows.map(([ok, t, k]) => `<li class="${ok ? 'ok' : 'no'}"><b>${ok ? 'DONE' : 'TODO'}</b><span>${esc(t)}<br><code>${esc(k)}</code></span></li>`).join('')}</ul>
      </div>
      <button class="preview__pill" type="button" aria-expanded="false" aria-controls="preview-panel">● Preview · ${todo} to launch</button>`;
    host.hidden = false;
    const pill = $('.preview__pill', host), panel = $('#preview-panel');
    pill.addEventListener('click', () => { panel.hidden = !panel.hidden; pill.setAttribute('aria-expanded', String(!panel.hidden)); });
  }

  function injectJSONLD() {
    const sameAs = [links.instagram, links.facebook].filter(Boolean);
    const data = [{
      '@context': 'https://schema.org', '@type': 'FoodEstablishment',
      name: biz.name, url: SITE + '/', telephone: '+1-' + biz.phone,
      servesCuisine: 'Pizza', image: SITE + '/assets/img/og-image.jpg', logo: SITE + '/assets/img/icon-512.png',
      sameAs, areaServed: biz.area || undefined
    }];
    STOPS.filter(s => !s.sample && s.endAt > Date.now()).slice(0, 10).forEach(s => data.push({
      '@context': 'https://schema.org', '@type': 'Event',
      name: `${biz.name} truck — ${s.name}`,
      startDate: new Date(s.startAt).toISOString(), endDate: new Date(s.endAt).toISOString(),
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', eventStatus: 'https://schema.org/EventScheduled',
      location: { '@type': 'Place', name: s.name, address: s.address || biz.area },
      organizer: { '@type': 'Organization', name: biz.name, url: SITE + '/' }
    }));
    const tag = document.createElement('script');
    tag.type = 'application/ld+json';
    tag.textContent = JSON.stringify(data.length === 1 ? data[0] : data);
    document.head.appendChild(tag);
  }

  function bind() {
    $$('[data-bind="area"]').forEach(e => { if (biz.area) e.textContent = biz.area; else e.parentElement.textContent = 'Pizza truck'; });
    $$('[data-bind="year"]').forEach(e => { e.textContent = zParts(Date.now()).y; });
    $$('[data-bind="tzname"]').forEach(e => { e.textContent = tzLabel(); });
  }

  function tick() {
    const k = keyOf(Date.now());
    if (k !== todayKey) {
      const wasToday = selKey === todayKey;
      todayKey = k;
      if (wasToday || selKey < todayKey) selKey = todayKey;
      renderWeek();
    }
    renderStatus();
    if (selKey === todayKey) featured = pickFeatured(selKey);
    renderDay(false);
  }

  async function boot() {
    bind();
    wireLinks();
    initNav();
    initHeroMedia();
    initTickers();
    initMenu();
    initCatering();
    initReveals();
    initScrollFX();
    initParallax();
    initDock();

    const canvas = $('.hero__fx'), hero = $('.hero');
    const fx = canvas && canvas.getContext ? new HeroFX(canvas, hero) : null;
    if (fx && 'IntersectionObserver' in window) new IntersectionObserver(es => es.forEach(e => { fx.inView = e.isIntersecting; }), { threshold: 0 }).observe(hero);

    // don't start the entrance before the display font is in (no reflow mid-slam)
    const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
    await Promise.race([fontsReady, wait(1100)]);
    requestAnimationFrame(() => initIntro(fx));

    await loadSchedule();
    selKey = todayKey; featured = pickFeatured(todayKey);
    renderWeek();
    renderStatus();
    renderDay(false);
    initRig();
    staticHalftones();
    initPreview();
    injectJSONLD();
    setInterval(tick, 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
