// Recompense BIGOS: oferte și produse cumpărate cu puncte. Ofertele vin din tabelul „rewards” din Supabase;
// cumpărarea se face pe server (redeem_reward), care scade punctele și dă un cod de arătat la casă.
(() => {
  const $ = i => document.getElementById(i);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const A = () => window.BIGOS_ACCOUNT || {};
  const pts = () => +window.BIGOS_POINTS || 0;
  let items = null, soon = [], codes = [], armed = null, busy = false, err = {}, loading = false, failed = false, staleTs = 0;
  // copie locală a ofertelor și a codurilor: fără internet, clientul tot își vede codul la casă și ofertele (doar citire)
  const RC = 'bigos-rw-cache', CC = 'bigos-codes-cache';
  const getC = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const putC = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  function useCache() {
    const rc = getC(RC), u = A().user, cc = getC(CC), now = Date.now();
    if (rc && Array.isArray(rc.data)) { items = rc.data.filter(r => (!r.starts_at || Date.parse(r.starts_at) <= now) && (!r.ends_at || Date.parse(r.ends_at) >= now)); staleTs = rc.ts || 0; }
    else items = items || [];
    if (u && cc && cc.uid === u.id && Array.isArray(cc.data)) codes = cc.data; else if (!u) codes = [];
  }

  async function load() {
    const sb = A().sb; if (!sb || loading) return; loading = true;
    try {
      const { data, error: rErr } = await sb.from('rewards').select('*').eq('active', true).order('sort').order('created_at', { ascending: false });
      if (rErr) throw rErr;
      failed = false; staleTs = 0; putC(RC, { ts: Date.now(), data: data || [] });
      const now = Date.now();
      items = (data || []).filter(r => (!r.starts_at || Date.parse(r.starts_at) <= now) && (!r.ends_at || Date.parse(r.ends_at) >= now));
      // „În curând”: ofertele care încep în următoarele 3 zile apar pe Acasă ca teaser, fără cumpărare (doar citire, din starts_at)
      soon = (data || []).filter(r => r.starts_at && Date.parse(r.starts_at) > now && Date.parse(r.starts_at) - now <= 3 * 864e5 && (!r.ends_at || Date.parse(r.ends_at) > Date.parse(r.starts_at)))
        .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at)).slice(0, 4);
      if (A().user) {
        const v = await sb.from('vouchers').select('code, prize, created_at, redeemed_at, reward_id').order('created_at', { ascending: false }).limit(30);
        if (!v.error) { codes = v.data || []; putC(CC, { uid: A().user.id, data: codes }); }
        else { const cc = getC(CC); if (cc && cc.uid === A().user.id && Array.isArray(cc.data)) codes = cc.data; }
      } else codes = [];
      loading = false; fresh(); render(); dispatchEvent(new Event('bigos:codes')); return;
    } catch (e) { failed = true; useCache(); }
    loading = false; render();
  }
  // internetul a revenit: reîncarcă singur
  addEventListener('online', () => { if (failed) load(); });
  const ago = ts => { const m = Math.round((Date.now() - ts) / 6e4); return m < 1 ? 'acum' : m < 60 ? `acum ${m} min` : m < 1440 ? `acum ${Math.round(m / 60)} h` : new Date(ts).toLocaleDateString('ro-RO', { day: 'numeric', month: 'long' }); };
  const OFFT = () => `<div class="rwarn" role="status"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 8.5a15 15 0 0 1 20 0M5 12a10 10 0 0 1 14 0M8.5 15.5a5 5 0 0 1 7 0"/><path d="M3 3l18 18"/></svg><div><b>${items && items.length ? 'Ofertele salvate ' + (staleTs ? ago(staleTs) : '') : 'Nu am putut încărca ofertele'}</b><span>${navigator.onLine === false ? 'Nu ai internet.' : 'Conexiunea la BIGOS nu merge acum.'} Codurile tale rămân valabile.</span></div><button class="pill w" data-rretry>Încearcă din nou</button></div>`;
  // „Ofertă nouă”: punct roșu pe tab-ul Recompense și eticheta „Nou” pe ofertele pe care clientul nu le-a văzut încă (doar local)
  const NEW = 'bigos-rw-seen';
  let unseen = new Set();
  const recOn = () => { const v = $('v-recompense'); return v && !v.hidden; };
  function fresh() {
    if (!items) return;
    let seen = null; try { seen = JSON.parse(localStorage.getItem(NEW)); } catch (e) {}
    const ids = items.map(r => String(r.id));
    if (!Array.isArray(seen)) { try { localStorage.setItem(NEW, JSON.stringify(ids)); } catch (e) {} seen = ids; } // prima pornire: doar memorăm
    unseen = new Set(ids.filter(i => !seen.includes(i)));
    if (recOn()) markSeen(); // pe ecranul Recompense: etichetele „Nou” rămân cât stă aici, punctul dispare
    dot();
  }
  function markSeen() {
    if (!items) return;
    let seen = []; try { seen = JSON.parse(localStorage.getItem(NEW)) || []; } catch (e) {}
    const all = [...new Set([...seen.map(String), ...items.map(r => String(r.id))])].slice(-200);
    try { localStorage.setItem(NEW, JSON.stringify(all)); } catch (e) {}
  }
  function dot() {
    const b = document.querySelector('.nav button[data-go="recompense"]'); if (!b) return;
    let d = b.querySelector('.ndot');
    const n = recOn() ? 0 : unseen.size;
    if (!n) { if (d) d.remove(); b.setAttribute('aria-label', 'Recompense'); return; }
    if (!d) { d = document.createElement('span'); d.className = 'ndot'; d.setAttribute('aria-hidden', 'true'); b.appendChild(d); }
    d.textContent = n > 9 ? '9+' : n;
    b.setAttribute('aria-label', `Recompense, ${n === 1 ? 'o ofertă nouă' : n + ' oferte noi'}`);
  }
  const isNew = r => unseen.has(String(r.id));
  const NEWTAG = '<span class="rnew">Nou</span>';

  const SKEL = '<div class="rc skc" aria-hidden="true"><div class="ri sk"></div><div class="rb"><i class="sk t"></i><i class="sk l"></i><i class="sk l l2"></i><i class="sk p"></i></div></div>'.repeat(2) + '<span class="vh" role="status">Se încarcă recompensele…</span>';
  const ended = r => r.ends_at ? 'Valabil până pe ' + new Date(r.ends_at).toLocaleDateString('ro-RO', { day: 'numeric', month: 'long' }) : '';
  // termen apropiat: „Mai sunt X ore” pe ofertele care se termină în cel mult 7 zile (doar citire, din ends_at)
  const nr = (n, one, many) => n === 1 ? one : n + (n % 100 >= 20 || n % 100 === 0 ? ' de ' : ' ') + many;
  function left(end) {
    const ms = Date.parse(end) - Date.now(); if (!(ms > 0) || ms > 7 * 864e5) return null;
    const m = Math.ceil(ms / 6e4), h = Math.floor(ms / 36e5), d = Math.max(1, Math.round(ms / 864e5));
    const t = m < 60 ? nr(m, 'un minut', 'minute') : h < 24 ? nr(h, 'o oră', 'ore') : nr(d, 'o zi', 'zile');
    return { t: (/^(o|un) /.test(t) ? 'Mai e ' : 'Mai sunt ') + t, hot: ms < 864e5 };
  }
  const CAL = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>';
  const CLK = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  const endTag = (r, cls) => { const L = r.ends_at && left(r.ends_at); return L ? `<span class="${cls}${L.hot ? ' hot24' : ''}" data-end="${esc(r.ends_at)}">${CLK}<span>${L.t}</span></span>` : ''; };
  const TZ = 'Europe/Bucharest';
  const dkey = t => { try { return new Date(t).toLocaleDateString('en-CA', { timeZone: TZ }); } catch (e) { return new Date(t).toISOString().slice(0, 10); } };
  function starts(st) {
    const t = Date.parse(st), ms = t - Date.now(); if (!(ms > 0)) return null;
    if (ms < 36e5) return 'Începe în ' + nr(Math.max(1, Math.ceil(ms / 6e4)), 'un minut', 'minute');
    let hm = ''; try { hm = new Date(t).toLocaleTimeString('ro-RO', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }); } catch (e) {}
    const at = hm && hm !== '00:00' ? ' la ' + hm : '';
    const dd = Math.round((Date.parse(dkey(t)) - Date.parse(dkey(Date.now()))) / 864e5);
    if (dd <= 0) return 'Începe azi' + at;
    if (dd === 1) return 'Începe mâine' + at;
    let wd = ''; try { wd = new Date(t).toLocaleDateString('ro-RO', { timeZone: TZ, weekday: 'long' }); } catch (e) {}
    return 'Începe ' + (wd || 'în ' + dd + ' zile') + at;
  }
  function tickEnd() {
    let gone = false;
    document.querySelectorAll('[data-start]').forEach(el => {
      const L = starts(el.dataset.start); if (!L) { gone = true; return; }
      const s = el.querySelector('span'); if (s && s.textContent !== L) s.textContent = L;
    });
    if (gone && soon.length && !loading) { load(); return; }
    document.querySelectorAll('[data-end]').forEach(el => {
      const L = left(el.dataset.end);
      if (!L) { if (Date.parse(el.dataset.end) <= Date.now()) gone = true; el.remove(); return; }
      const s = el.querySelector('span'); if (s && s.textContent !== L.t) s.textContent = L.t;
      el.classList.toggle('hot24', L.hot);
    });
    if (gone && items) { const now = Date.now(); items = items.filter(r => !r.ends_at || Date.parse(r.ends_at) >= now); render(); }
  }
  setInterval(tickEnd, 15000);
  function button(r) {
    const u = A().user, p = A().prof;
    if (failed && u) return `<button class="pill w" disabled>Ai nevoie de internet ca să folosești oferta</button>`;
    if (!u || !p || !p.verified) return `<button class="pill r" data-acc>Intră în cont ca să folosești oferta</button>`;
    const used = r.once_per_user && codes.some(c => c.reward_id === r.id);
    if (used) return `<button class="pill w" disabled>Ai folosit deja oferta</button>`;
    const c = r.cost_points || 0;
    if (c > pts()) return `<button class="pill w" disabled>Îți mai trebuie ${c - pts()} puncte</button>`;
    if (armed === r.id) return `<button class="pill conf" data-go-r="${r.id}">${busy ? 'Se procesează…' : c ? `Confirmă: −${c} puncte` : 'Confirmă activarea'}</button>`;
    return `<button class="pill r" data-arm="${r.id}">${c ? `Cumpără cu ${c} puncte` : 'Activează oferta'}</button>`;
  }
  // card „Punctele tale” pe Acasă: progres până la următoarea recompensă (doar citire)
  let barP = 0;
  function home() {
    const el = $('hPts'); if (!el) return;
    const P = pts(), u = A().user, p = A().prof, ok = u && p && p.verified;
    const list = (items || []).filter(r => r.cost_points > 0 && !(r.once_per_user && codes.some(c => c.reward_id === r.id))).sort((a, b) => a.cost_points - b.cost_points);
    const next = list.find(r => r.cost_points > P), have = list.filter(r => r.cost_points <= P).pop();
    let pct = 0, msg = '';
    if (next) { pct = Math.max(3, Math.min(100, P / next.cost_points * 100)); msg = `Mai ai <b>${next.cost_points - P} puncte</b> până la <b>${esc(next.title)}</b>`; }
    else if (have) pct = 100;
    if (have) msg = `<span class="ok">Poți lua acum: <b>${esc(have.title)}</b></span>` + (next ? ' · ' + msg : '');
    if (!msg) msg = items && !list.length ? 'Strânge puncte jucând. Recompensele pe puncte apar aici în curând.' : 'Joacă X și 0, Flappy Burger sau BIGOS CASINO ca să strângi puncte.';
    check(P, list);
    // bara se umple de la valoarea văzută ultima dată (doar transform, fără width)
    const anim = homeOn() && Math.abs(barP - pct) > .5;
    const cel = celT && Date.now() < celUntil;
    el.classList.toggle('cel', !!cel);
    const wait = items === null && A().sb;
    el.innerHTML = (cel ? `<span class="hcel" role="status"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.85 5.95 6.55.85-4.8 4.55 1.2 6.5L12 17.3l-5.8 3.15 1.2-6.5-4.8-4.55 6.55-.85z"/></svg><span>Recompensă deblocată! <b>${esc(celT)}</b></span></span>` : '') +
      `<span class="hp1"><b>${P}</b><small>${P === 1 ? 'punct' : 'puncte'}<br>BIGOS</small>${have && ok ? '<em>Folosește</em>' : ''}</span>` +
      (wait ? '<i class="sk"></i><i class="sk l"></i>' : '') +
      (list.length ? `<span class="hpb" role="progressbar" aria-label="Progres până la următoarea recompensă" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}"><i style="--p:${anim ? barP : pct}%"></i></span>` : '') +
      (wait ? '' : `<span class="hpm">${msg}${have && !ok ? ' · intră în cont ca să le folosești' : ''}</span>`);
    if (anim) { const bi = el.querySelector('.hpb i'); if (bi) { bi.getBoundingClientRect(); requestAnimationFrame(() => { bi.style.setProperty('--p', pct + '%'); }); } }
    if (homeOn() || anim) barP = pct;
  }
  // sărbătoare când punctele trec pragul unei recompense (doar vizual, ținem minte local ultimul prag văzut)
  const SEEN = 'bigos-pts-seen';
  let celT = '', celUntil = 0;
  const homeOn = () => { const v = $('v-acasa'); return v && !v.hidden && !document.hidden; };
  function check(P, list) {
    if (items === null) return;
    let seen = NaN; try { seen = parseInt(localStorage.getItem(SEEN), 10); } catch (e) {}
    const save = () => { try { localStorage.setItem(SEEN, String(P)); } catch (e) {} };
    if (isNaN(seen) || P <= seen) { if (P !== seen) save(); return; }
    const hit = list.filter(r => r.cost_points > seen && r.cost_points <= P).pop();
    if (!hit) return save();
    if (!homeOn()) return; // așteptăm până clientul vede Acasă
    save(); celT = hit.title || 'o recompensă BIGOS'; celUntil = Date.now() + 4200;
    setTimeout(() => confetti($('hPts')), 60);
    try { navigator.vibrate && navigator.vibrate([30, 40, 30]); } catch (e) {}
    clearTimeout(check.t); check.t = setTimeout(() => { celT = ''; home(); }, 4300);
  }
  function confetti(el) {
    if (!el || (matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    const r = el.getBoundingClientRect(), box = document.createElement('div');
    box.className = 'cfx'; box.setAttribute('aria-hidden', 'true');
    box.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
    const C = ['#ffc72c', '#ffe066', '#da291c', '#ff8a00', '#ffffff', '#5fe39a'];
    for (let i = 0; i < 46; i++) {
      const b = document.createElement('i'), a = Math.random() * Math.PI * 2, d = 70 + Math.random() * 130;
      b.style.cssText = `--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d - 60}px;--r:${(Math.random() * 720 - 360) | 0}deg;background:${C[i % C.length]};animation-delay:${(Math.random() * .18).toFixed(2)}s;` +
        (i % 3 ? '' : 'border-radius:50%;width:8px;height:8px;') + `left:${30 + Math.random() * 40}%;top:${25 + Math.random() * 30}%`;
      box.appendChild(b);
    }
    document.body.appendChild(box); setTimeout(() => box.remove(), 2200);
  }
  // carusel „Oferte BIGOS” pe Acasă: ofertele active din tabelul rewards (doar citire)
  function offers() {
    const sec = $('hOff'), el = $('hOffers'); if (!sec || !el) return;
    if (!A().sb || (items !== null && !items.length && !soon.length)) { sec.hidden = true; return; }
    sec.hidden = false;
    if (items === null) { el.innerHTML = '<div class="ho skc" aria-hidden="true"><div class="hoi sk"></div><div class="hob"><i class="sk t"></i><i class="sk l"></i></div></div>'.repeat(2); return; }
    const P = pts(), u = A().user, p = A().prof, ok = u && p && p.verified;
    const list = items.slice(0, 8);
    el.innerHTML = list.map(r => {
      const c = r.cost_points || 0, used = ok && r.once_per_user && codes.some(v => v.reward_id === r.id);
      const st = used ? '<span class="hos u">Folosită</span>' : !c ? '' : c <= P ? '<span class="hos g">Poți lua acum</span>' : `<span class="hos">Încă ${c - P} puncte</span>`;
      return `<button class="ho" data-rid="${r.id}">` +
        `<div class="hoi${r.image ? '' : ' nf'}"${r.image ? ` style="background-image:url('${esc(r.image)}')"` : ''}>${r.image ? '' : '<img src="assets/logo.png" alt="">'}${isNew(r) ? NEWTAG : ''}${c ? `<span class="hot">${c} puncte</span>` : '<span class="hot o">Ofertă</span>'}${endTag(r, 'hoend')}</div>` +
        `<div class="hob"><h3>${esc(r.title)}</h3><div class="hom">${r.price_text ? `<b>${esc(r.price_text)}</b>` : ''}${st}</div></div></button>`;
    }).join('') + soon.map(r => {
      const c = r.cost_points || 0, L = starts(r.starts_at) || 'În curând';
      return `<div class="ho soon" role="group" aria-label="În curând: ${esc(r.title)}, ${esc(L.toLowerCase())}">` +
        `<div class="hoi${r.image ? '' : ' nf'}"${r.image ? ` style="background-image:url('${esc(r.image)}')"` : ''}>${r.image ? '' : '<img src="assets/logo.png" alt="">'}<span class="hot s">În curând</span>` +
        `<span class="hostart" data-start="${esc(r.starts_at)}">${CAL}<span>${esc(L)}</span></span></div>` +
        `<div class="hob"><h3>${esc(r.title)}</h3><div class="hom">${r.price_text ? `<b>${esc(r.price_text)}</b>` : ''}${c ? `<span class="hos">${c} puncte</span>` : ''}</div></div></div>`;
    }).join('') + (items.length > 1 || (items.length && soon.length) ? '<button class="ho more" data-go="recompense"><span>Toate ofertele</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>' : '');
  }
  // „Portofel” pe Acasă: codurile active (nefolosite, neexpirate), cu ceasul de 48h, ca să nu fie uitate (doar citire)
  function wallet() {
    const el = $('hWal'); if (!el) return;
    const T = window.BIGOS_TIMER, act = A().user && T ? codes.filter(v => !v.redeemed_at && !T.expired(v.created_at)) : [];
    if (!act.length) { el.hidden = true; el.innerHTML = ''; return; }
    act.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)); // cel care expiră primul, sus
    el.hidden = false;
    el.innerHTML = `<div class="walh"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h12v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2"/><circle cx="16" cy="14.5" r="1.4"/></svg><h2 id="hWalT">${act.length > 1 ? `Ai ${act.length} coduri active` : 'Ai un cod activ'}</h2></div>` +
      act.slice(0, 3).map(v => `<button class="walc" data-full="${esc(v.code)}"><div class="walt"><small>${esc(v.prize)}</small><b>${esc(v.code)}</b></div>${T.html(v.created_at)}</button>`).join('') +
      (Date.parse(act[0].created_at) + T.H48 - Date.now() < 3 * 3600e3 ? `<p class="walw" role="status"><b>Codul ${esc(act[0].code)} expiră în mai puțin de 3 ore.</b> Folosește-l azi la BIGOS.</p>` : '') +
      (act.length > 3 ? `<button class="walm" data-wal>Vezi toate cele ${act.length} coduri</button>` : '') +
      '<p>Apasă pe cod ca să-l arăți mare la casă. Merge o singură dată.</p>';
    T.tick();
  }
  // Cod pe tot ecranul, pentru casier: fundal alb, codul foarte mare, premiul și ceasul de 48h; ecranul rămâne aprins (Wake Lock)
  let fullEl = null, lock = null, fullCode = '';
  function full(code) {
    const v = codes.find(c => c.code === code) || { code, prize: ($('rCodeT') && $('rCodeT').textContent) || '', created_at: new Date().toISOString() };
    const T = window.BIGOS_TIMER;
    if (!fullEl) {
      fullEl = document.createElement('div'); fullEl.id = 'cFull'; fullEl.className = 'cfull';
      fullEl.setAttribute('role', 'dialog'); fullEl.setAttribute('aria-modal', 'true'); fullEl.setAttribute('aria-labelledby', 'cFullL');
      document.body.appendChild(fullEl);
      fullEl.addEventListener('click', e => { if (e.target.closest('[data-cfx]')) closeFull(); });
      document.addEventListener('bigos:expired', e => { if (fullEl && !fullEl.hidden && e.target.closest && e.target.closest('#cFull')) fullEl.classList.add('ex'); });
      addEventListener('keydown', e => { if (e.key === 'Escape' && fullEl && !fullEl.hidden) closeFull(); });
      document.addEventListener('visibilitychange', () => { if (!document.hidden && fullEl && !fullEl.hidden) wake(); });
    }
    fullCode = v.code; const n = String(v.code).length;
    fullEl.classList.remove('ex');
    fullEl.innerHTML = `<div class="cfh"><img src="assets/logo.png" alt="BIGOS"><button class="cfcl" data-cfx aria-label="Închide">×</button></div>` +
      `<div class="cfm"><p class="cfl" id="cFullL">Arată acest cod la casă</p>${v.prize ? `<h2 class="cfp">${esc(v.prize)}</h2>` : ''}` +
      `<div class="cfc" style="font-size:${n > 8 ? 46 : n > 6 ? 58 : 72}px" aria-label="Codul ${esc(String(v.code).split('').join(' '))}">${esc(v.code)}</div>` +
      (window.BIGOS_QR ? `<div class="cfq" aria-hidden="true">${window.BIGOS_QR('BIGOS:V:' + v.code, { size: 190 })}</div>` : '') +
      `<div class="cft">${T ? T.html(v.created_at) : ''}</div><p class="cfe">Codul a expirat. Nu mai poate fi folosit.</p>` +
      `<p class="cfn">Casierul scanează sau scrie codul. Merge o singură dată, în 48 de ore de la primire.</p></div>` +
      `<button class="pill r cfok" data-cfx>Gata</button>`;
    fullEl.hidden = false; document.documentElement.classList.add('cfon');
    T && T.tick(); wake();
    try { fullEl.querySelector('.cfok').focus({ preventScroll: true }); } catch (e) {}
  }
  async function wake() { try { if (navigator.wakeLock && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch (e) { lock = null; } }
  function closeFull() {
    if (!fullEl) return; fullEl.hidden = true; document.documentElement.classList.remove('cfon');
    try { lock && lock.release(); } catch (e) {} lock = null; fullCode = '';
  }
  // Recompensele pe trepte de puncte (ca la Royal Perks/KFC: întâi cele ieftine, „valoare rapidă”) – doar afișare,
  // ordinea din tabel rămâne în fiecare treaptă; sub 2 trepte lista rămâne simplă
  const TIERS = [[0, 0, 'Oferte', 'fără puncte'], [1, 100, 'Până la 100', 'de puncte'], [101, 250, '100 – 250', 'de puncte'], [251, 500, '250 – 500', 'de puncte'], [501, 1e9, 'Peste 500', 'de puncte']];
  function tiers(list) {
    const g = TIERS.map(t => ({ t, list: list.filter(r => { const c = r.cost_points || 0; return c >= t[0] && c <= t[1]; }) })).filter(x => x.list.length);
    if (g.length < 2) return [{ t: null, list }];
    return g;
  }
  const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  const OKI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  function tierHead(g) {
    const t = g.t, u = A().user, p = A().prof, ok = u && p && p.verified, P = pts();
    const buy = g.list.filter(r => !(r.once_per_user && codes.some(c => c.reward_id === r.id)));
    const n = buy.length, can = buy.filter(r => (r.cost_points || 0) <= P).length;
    const min = buy.reduce((m, r) => Math.min(m, r.cost_points || 0), 1e9);
    let st = '', cls = '';
    if (!t[1]) st = `<span class="rts o">${g.list.length === 1 ? '1 ofertă' : g.list.length + ' oferte'}</span>`;
    else if (!ok || !n) st = `<span class="rts">${g.list.length === 1 ? '1 recompensă' : g.list.length + ' recompense'}</span>`;
    else if (can === n) { st = `<span class="rts ok">${OKI}${n === 1 ? 'O poți lua acum' : 'Le poți lua acum'}</span>`; cls = ' on'; }
    else if (can) { st = `<span class="rts ok">${OKI}Poți lua ${can} din ${n}</span>`; cls = ' on'; }
    else st = `<span class="rts lk">${LOCK}Mai ai ${min - P} puncte</span>`;
    return `<div class="rtier${cls}${t[1] ? '' : ' of'}" role="heading" aria-level="3"><span class="rtn"><b>${t[2]}</b><small>${t[3]}</small></span>${st}</div>`;
  }
  const card = r => `<div class="rc" id="rw-${r.id}">${r.image ? `<div class="ri" style="background-image:url('${esc(r.image)}')"></div>` : ''}<div class="rb">
      <h3>${isNew(r) ? NEWTAG : ''}${esc(r.title)}</h3>${r.description ? `<p>${esc(r.description)}</p>` : ''}
      <div class="rp">${r.cost_points ? `<span class="rtag">${r.cost_points} puncte</span>` : '<span class="rtag o">Ofertă</span>'}${r.price_text ? `<b>${esc(r.price_text)}</b>` : ''}${endTag(r, 'rend')}</div>
      ${button(r)}${err[r.id] ? `<p class="rerr">${esc(err[r.id])}</p>` : ''}
      ${ended(r) || r.once_per_user ? `<small>${[ended(r), r.once_per_user ? 'O singură dată pe cont' : ''].filter(Boolean).join(' · ')}</small>` : ''}</div></div>`;
  function render() {
    home(); offers(); wallet();
    if ($('rPts')) $('rPts').textContent = pts();
    const list = $('rList'); if (!list) return;
    if (!A().sb) { list.innerHTML = '<p class="empty">Recompensele merg cu cont BIGOS, care se activează în curând.</p>'; return; }
    if (items === null) { list.innerHTML = SKEL; return; }
    if (!items.length) list.innerHTML = failed ? OFFT() : '<p class="empty">Ofertele BIGOS apar aici în curând. Strânge puncte jucând!</p>';
    else list.innerHTML = (failed ? OFFT() : '') + tiers(items).map(g => (g.t ? tierHead(g) : '') + g.list.map(card).join('')).join('');
    const mine = $('rMine');
    if (mine) {
      mine.hidden = !codes.length;
      $('rCodes').innerHTML = codes.map(v => { const off = v.redeemed_at || (window.BIGOS_TIMER && BIGOS_TIMER.expired(v.created_at));
        return `<${off ? 'div' : `button data-full="${esc(v.code)}"`} class="vc${off ? ' used' : ' on'}"><div><b>${esc(v.code)}</b><small>${esc(v.prize)} · ${new Date(v.created_at).toLocaleDateString('ro-RO')}${off ? '' : '<span class="vfull">Arată la casă ›</span>'}</small></div>${v.redeemed_at ? '<em>Folosit</em>' : (!window.BIGOS_TIMER ? '<em>Valabil</em>' : BIGOS_TIMER.expired(v.created_at) ? '<em class="x">Expirat</em>' : BIGOS_TIMER.html(v.created_at))}</${off ? 'div' : 'button'}>`; }).join('');
      window.BIGOS_TIMER && BIGOS_TIMER.tick();
    }
  }
  const ro = e => {
    const m = String((e && (e.message || e.details)) || e || '');
    if (/not_enough_points/.test(m)) return 'Nu ai destule puncte.';
    if (/already_used/.test(m)) return 'Ai folosit deja oferta asta.';
    if (/reward_unavailable/.test(m)) return 'Oferta nu mai e disponibilă.';
    if (/not_verified|not_signed_in|JWT/i.test(m)) return 'Intră din nou în cont și încearcă iar.';
    if (/sold_out_today/.test(m)) return 'S-au dat toate codurile de azi pentru oferta asta. Revino mâine.';
    if (/fetch|network/i.test(m)) return 'Nu e conexiune la internet.';
    return 'Ceva n-a mers. Încearcă din nou.';
  };
  async function redeem(id) {
    if (busy) return; busy = true; err[id] = ''; render();
    try {
      const { data, error } = await A().sb.rpc('redeem_reward', { r_id: id });
      if (error) throw error;
      try { localStorage.setItem('bigos-slot', JSON.stringify(Object.assign({}, getC('bigos-slot'), { spent: data.spent, won: data.won }))); } catch (e) {}
      if (A().reload) await A().reload();
      $('rCodeT').textContent = data.prize; $('rCodeV').textContent = data.code; if ($('rCodeFull')) $('rCodeFull').dataset.full = data.code; window.BIGOS_TIMER && BIGOS_TIMER.mount($('rCodeTm')); $('rCode').hidden = false;
      armed = null; await load();
    } catch (e) { err[id] = ro(e); armed = null; }
    busy = false; render();
  }
  document.addEventListener('click', e => {
    const o = e.target.closest('.ho[data-rid]');
    if (o) {
      const id = o.dataset.rid; window.BIGOS_HOOKS && BIGOS_HOOKS.go ? BIGOS_HOOKS.go('recompense') : (location.hash = '#recompense');
      let n = 0; const f = () => { const c = $('rw-' + id); if (c) { c.scrollIntoView({ block: 'center', behavior: 'smooth' }); c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash'); } else if (++n < 30) setTimeout(f, 150); };
      setTimeout(f, 120); return;
    }
    if (e.target.closest('[data-rretry]')) { const b = e.target.closest('[data-rretry]'); b.textContent = 'Se încarcă…'; b.disabled = true; load(); return; }
    const fc = e.target.closest('[data-full]');
    if (fc) { full(fc.dataset.full); return; }
    if (e.target.closest('[data-wal]')) {
      window.BIGOS_HOOKS && BIGOS_HOOKS.go ? BIGOS_HOOKS.go('recompense') : (location.hash = '#recompense');
      let n = 0; const f = () => { const m = $('rMine'); if (m && !m.hidden) m.scrollIntoView({ block: 'start', behavior: 'smooth' }); else if (++n < 30) setTimeout(f, 150); };
      setTimeout(f, 150); return;
    }
    const t = e.target.closest('[data-arm],[data-go-r],[data-acc]'); if (!t) return;
    if (t.hasAttribute('data-acc')) { if (A().open) A().open(); return; }
    if (t.dataset.arm) { armed = +t.dataset.arm; err = {}; render(); clearTimeout(render.t); render.t = setTimeout(() => { if (!busy) { armed = null; render(); } }, 5000); return; }
    if (t.dataset.goR) redeem(+t.dataset.goR);
  });
  if ($('rCodeOk')) $('rCodeOk').onclick = () => { $('rCode').hidden = true; };
  if ($('rCode')) $('rCode').onclick = e => { if (e.target.id === 'rCode') $('rCode').hidden = true; };
  addEventListener('bigos:account', () => { if (!$('v-recompense').hidden || items === null) load(); else render(); });
  addEventListener('bigos:points', () => { home(); offers(); });
  document.addEventListener('bigos:expired', e => { if (e.target.closest && e.target.closest('#hWal')) setTimeout(wallet, 50); });
  window.BIGOS_REWARDS = { show() { dot(); render(); load(); }, home() { if (!recOn()) { fresh(); offers(); } home(); }, full, closeFull, codes: () => codes, load };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) home(); });
  home(); offers(); setTimeout(() => { if (items === null && A().sb) load(); }, 600);
  if (location.hash === '#recompense') setTimeout(() => window.BIGOS_REWARDS.show(), 300);
})();
