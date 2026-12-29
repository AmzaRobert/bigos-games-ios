// Panoul BIGOS: interfața proprietarului pentru meniu, poze, prețuri, oferte și setări.
// Baza de date: docs/2026-12-27_actualizare.sql. Cine nu e în admin_emails nu poate schimba nimic, indiferent ce face pagina asta.
(() => {
  const $ = i => document.getElementById(i), app = $('app'), C = window.BIGOS_CFG || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const clone = o => o === undefined ? undefined : JSON.parse(JSON.stringify(o));
  // aceeași formă indiferent de ordinea câmpurilor (baza de date le reordonează)
  const canon = o => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((r, x) => (r[x] = v[x], r), {}) : v);
  const rand = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
  const nr = (n, one, many) => n === 1 ? one : n + (n % 100 >= 20 || (n && n % 100 === 0) ? ' de ' : ' ') + many;
  const fmt = p => String(p).replace('.', ',');
  const lei = p => p === 1 ? '1 leu' : fmt(p) + ' lei';
  const TZ = 'Europe/Bucharest';
  const dtf = (t, o) => { try { return new Intl.DateTimeFormat('ro-RO', { timeZone: TZ, ...o }).format(new Date(t)); } catch (e) { return ''; } };
  const when = t => dtf(t, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ', ora ' + dtf(t, { hour: '2-digit', minute: '2-digit' });
  const whenS = t => dtf(t, { day: 'numeric', month: 'long' }) + ', ' + dtf(t, { hour: '2-digit', minute: '2-digit' });
  const safeUrl = u => { u = String(u || ''); return /^https:\/\//i.test(u) || (C.supabaseUrl && u.startsWith(C.supabaseUrl + '/')) || /^assets\/[\w./-]+$/.test(u) ? u : ''; };
  const LS = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };

  const P = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const I = {
    x: P('<path d="M6 6l12 12M18 6L6 18"/>'), up: P('<path d="M12 19V6M6 11l6-6 6 6"/>'), dn: P('<path d="M12 5v13M6 13l6 6 6-6"/>'),
    eye: P('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'), noeye: P('<path d="M3 3l18 18M10 5.3A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3 3.7M6 7.2A17 17 0 0 0 2 12s3.6 7 10 7a10 10 0 0 0 4.3-1"/>'),
    dots: P('<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>')
  };
  // desenele folosite în aplicație când produsul nu are poză
  const PIC = {
    beer: '<path d="M6 7h9v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><path d="M15 10h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-2M9 11v6M12 11v6"/>', coffee: '<path d="M5 9h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16"/>',
    drink: '<path d="M6 6h12l-1.5 14a1.5 1.5 0 0 1-1.5 1.3H9a1.5 1.5 0 0 1-1.5-1.3z"/><path d="M6.5 11h11M13 6l2-4h3"/>', can: '<rect x="7" y="4" width="10" height="17" rx="2"/><path d="M7 8h10M7 17h10"/>',
    sauce: '<path d="M4 12h16a8 8 0 0 1-16 0z"/><path d="M8 12c0-2 1.5-3 4-3s4 1 4 3"/>', dessert: '<path d="M4 11a8 8 0 0 1 16 0z"/><path d="M3 14h18M4.5 17h15a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3z"/>'
  };
  const iconFor = cat => ({ bere: 'beer', coffee: 'coffee', specialcoffee: 'coffee', racoritoare: 'drink', sosuri: 'sauce' }[cat] || 'dessert');
  const itemPic = (it, cls) => {
    const u = safeUrl(it.pic) || (it.img && /^[\w-]+$/.test(it.img) ? `assets/menu/${it.img}.webp` : '');
    if (u) return `<img class="${cls}" src="${esc(u)}" alt="" loading="lazy" decoding="async">`;
    return `<span class="${cls}" style="background:${/^#[0-9a-f]{3,8}$/i.test(it.c || '') ? it.c : '#c9761b'}">${P(PIC[it.icon] || PIC.dessert)}</span>`;
  };

  // ---------- mesaje, ferestre ----------
  function toast(m, bad) {
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const t = document.createElement('div'); t.className = 'toast' + (bad ? ' no' : ''); t.setAttribute('role', bad ? 'alert' : 'status'); t.textContent = m;
    const d = [...document.querySelectorAll('dialog[open]')].pop(); (d || document.body).appendChild(t); setTimeout(() => t.remove(), bad ? 6000 : 3000);
  }
  function dlg({ title, html, foot, guard, onclose }) {
    document.querySelectorAll('.toast').forEach(t => t.remove()); const d = document.createElement('dialog'); d.className = 'dl'; d.setAttribute('aria-label', title);
    d.innerHTML = `<div class="dh"><h2>${esc(title)}</h2><button type="button" class="ib" data-x aria-label="Închide">${I.x}</button></div><div class="db">${html}</div>${foot ? `<div class="df">${foot}</div>` : ''}`;
    document.body.appendChild(d); let asking = false, done = false;
    d.finish = v => { if (done) return; done = true; if (d.open) d.close(); d.remove(); onclose && onclose(v); };
    d.leave = async () => { if (asking || d.locked) return; if (guard) { asking = true; const ok = await guard(); asking = false; if (!ok) return; } d.finish(); };
    d.addEventListener('cancel', e => { if (e.target !== d) return; e.preventDefault(); d.leave(); }); // Esc sau butonul „înapoi” pe Android
    d.addEventListener('close', e => { if (e.target === d) d.finish(); });
    d.querySelector('[data-x]').onclick = () => d.leave();
    d.showModal(); return d;
  }
  const ask = ({ title, html, yes, no, danger }) => new Promise(ok => {
    const d = dlg({ title, html, foot: `<button type="button" class="pill o" data-n>${esc(no || 'Nu, înapoi')}</button><button type="button" class="pill ${danger ? 'r' : 'y'}" data-y>${esc(yes)}</button>`, onclose: v => ok(!!v) });
    d.querySelector('[data-n]').onclick = () => d.finish(false); d.querySelector('[data-y]').onclick = () => d.finish(true);
  });
  async function work(b, txt, fn) { // un singur clic, cu text cât se lucrează
    if (!b || b.disabled) return; const h = b.innerHTML, d = b.closest('dialog'); b.disabled = true; b.textContent = txt; if (d) d.locked = true;
    try { return await fn(); } finally { b.disabled = false; b.innerHTML = h; if (d) d.locked = false; }
  }
  function mark(el, m) { // eroare lângă câmp
    if (!el) return; el.classList.add('bad'); el.setAttribute('aria-invalid', 'true'); const h = el.closest('.f') || el.parentNode;
    const s = document.createElement('span'); s.className = 'ferr'; s.setAttribute('role', 'alert'); s.textContent = m; h.appendChild(s);
  }
  const unmark = r => { r.querySelectorAll('.ferr').forEach(e => e.remove()); r.querySelectorAll('.bad').forEach(e => { e.classList.remove('bad'); e.removeAttribute('aria-invalid'); }); };
  function firstBad(r) { const b = r.querySelector('.bad'); if (b) { const d = b.closest('details'); if (d) d.open = true; b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'center' }); } return !!b; }

  function ro(e) {
    const m = String((e && (e.message || e.error_description || e.msg)) || e || ''), c = String((e && (e.code || e.statusCode)) || '');
    if (/security purposes|rate limit|too many/i.test(m)) return 'Prea multe încercări. Așteaptă câteva minute și încearcă din nou.';
    if (/JWT|PGRST30[0-3]|refresh token|session.*(missing|not found)/i.test(m + c)) return 'Sesiunea a expirat. Ieși din panou și intră din nou.';
    if (/fetch|network|timeout|load failed/i.test(m)) return 'Nu e conexiune la internet. Nu s-a salvat nimic. Încearcă din nou.';
    if (/too_big/.test(m)) return 'Meniul e prea mare ca să fie salvat. Scurtează textele sau șterge produse vechi.';
    if (/bucket not found/i.test(m)) return 'Locul pentru poze nu există încă. Rulează întâi fișierul de actualizare a bazei de date.';
    if (/maximum allowed size|payload too large/i.test(m)) return 'Poza e prea mare.';
    if (/mime type/i.test(m)) return 'Tipul acesta de poză nu e acceptat. Alege o poză obișnuită (JPG sau PNG).';
    if (/not_admin|row-level security|permission denied|42501/i.test(m + c) || c === '403') return 'Nu ai voie să faci schimbarea. Ieși din panou și intră din nou.';
    if (/PGRST20[2-5]|42P01|42883|schema cache|does not exist/.test(m + c)) return 'Baza de date nu e actualizată. Rulează întâi fișierul de actualizare.';
    if (/23514|23502|22P02|22003/.test(c)) return 'O valoare nu e acceptată. Verifică ce ai scris.';
    return 'A apărut o eroare și nu s-a salvat. Încearcă din nou.';
  }
  async function q(p) { const r = await p; if (r.error) throw r.error; return r.data; }
  const missing = e => /PGRST20[25]|42P01|42883/.test(String(e && e.code)) || /could not find the (function|table)|schema cache/i.test(String(e && e.message));

  // ---------- intrare în cont ----------
  if (!window.supabase || !C.supabaseUrl) { app.innerHTML = `<p class="err">Panoul nu s-a încărcat întreg. Verifică internetul și reîncarcă pagina.</p>`; return; }
  const sb = window.supabase.createClient(C.supabaseUrl, C.supabaseKey, { auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'bigos-panou' } });
  // Un singur cont de administrator, fără adresă reală; panoul cere doar codul, iar codul îl verifică serverul (nu e scris nicăieri în pagini).
  const ADM = 'panou@bigos-burgers.invalid';
  let user = null, view = 'load', err = '', tab = 'azi', S = {}, OV = null;
  const errH = () => err ? `<p class="err" role="alert">${esc(err)}</p>` : '';
  const shell = on => { $('tabs').hidden = !on; document.body.classList.toggle('out', !on); if (!on) $('dirty').hidden = true; };
  function gate(v) {
    if (v) view = v; shell(false);
    const L = '<img class="logo" src="assets/logo.png" alt="">';
    if (view === 'load') app.innerHTML = '<p class="ldg" role="status">Se încarcă panoul…</p>';
    else if (view === 'login') app.innerHTML = `<div class="login card">${L}<h1>Panou BIGOS</h1>
      <form id="fIn" novalidate><input type="text" name="username" value="panou" autocomplete="username" hidden><label class="f">Codul de intrare<span class="pwr"><input type="password" name="code" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false"><button type="button" class="ib" data-a="eye" aria-label="Arată codul" aria-pressed="false">${I.eye}</button></span></label>${errH()}<button class="pill r">Intră</button></form></div>`;
    else if (view === 'noadmin') app.innerHTML = `<div class="login card">${L}<h1>Intrarea nu mai e valabilă</h1><p class="lead">Ieși și scrie din nou codul.</p><button class="pill r" data-a="logout">Scriu codul din nou</button></div>`;
    else if (view === 'nodb') app.innerHTML = `<div class="login card">${L}<h1>Mai e un pas de făcut</h1><p class="lead">Baza de date a aplicației nu e încă actualizată.</p>
      <p class="info">Întâi trebuie rulat fișierul <b>actualizare_BIGOS.sql</b>: în Supabase, la „SQL Editor”, lipești tot fișierul și apeși „Run”. Apoi te întorci aici.</p>
      <button class="pill r" data-a="recheck">Am rulat fișierul, verifică</button><button class="pill o" data-a="logout">Înapoi</button></div>`;
    else if (view === 'fail') app.innerHTML = `<div class="login card">${L}<h1>Panoul nu s-a deschis</h1>${errH()}<button class="pill r" data-a="recheck">Încearcă din nou</button><button class="pill o" data-a="logout">Înapoi</button></div>`;
    const f = app.querySelector('#fIn [name=code]'); if (f) f.focus();
  }
  async function check() {
    err = '';
    try {
      if (!await q(sb.rpc('is_admin'))) return gate('noadmin');
    } catch (e) { if (missing(e)) return gate('nodb'); err = ro(e).replace(' Nu s-a salvat nimic.', '').replace(' și nu s-a salvat', ''); return gate('fail'); }
    view = 'app'; shell(true); openTab(/^#(azi|meniu|oferte|setari)$/.test(location.hash) ? location.hash.slice(1) : 'azi'); loadMenu();
  }
  async function start() {
    let s = null; try { s = (await sb.auth.getSession()).data.session; } catch (e) {}
    user = s && s.user || null; return user ? check() : gate('login');
  }
  sb.auth.onAuthStateChange((ev, s) => { if (ev === 'SIGNED_OUT' && view !== 'login') setTimeout(() => { user = null; document.querySelectorAll('dialog').forEach(d => d.remove()); gate('login'); }, 0); else if (s && s.user) user = s.user; });

  // ---------- secțiuni ----------
  function openTab(t) {
    tab = t; document.querySelectorAll('#tabs button').forEach(b => b.dataset.tab === t ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
    history.replaceState(null, '', '#' + t); scrollTo(0, 0); ({ azi, meniu, oferte, setari })[t](); paintDirty();
  }
  $('tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) openTab(b.dataset.tab); };
  const fail = (e, a) => `<div class="card"><p class="err" role="alert">${esc(ro(e).replace(' Nu s-a salvat nimic.', '').replace(' și nu s-a salvat', ''))}</p><button class="pill y" data-a="${a}">Încearcă din nou</button></div>`;
  async function loadSettings() { const d = await q(sb.from('app_settings').select('key,val')); S = {}; d.forEach(r => S[r.key] = +r.val); return S; }

  // ---------- Azi ----------
  const EV = { deschis_nou: 'Prima deschidere pe un telefon', meniu: 'Meniul', jocuri: 'Jocurile', recompense: 'Recompensele', scoruri: 'Scorurile', mai: 'Mai mult', xo: 'X și 0', flappy: 'Flappy Burger', slot: 'BIGOS CASINO', tycoon: 'BIGOS Tycoon', produs: 'Pagina unui produs', lista: 'Lista de comandă', bolt: 'Trimiteri la Bolt Food', glovo: 'Trimiteri la Glovo', suna: 'Butonul Sună', harta: 'Harta', cont: 'Contul' };
  const stars = n => `<span class="st" role="img" aria-label="${n} din 5 stele">${'★'.repeat(n)}${'☆'.repeat(5 - n)}</span>`;
  async function azi() {
    if (!OV) app.innerHTML = '<h1>Azi la BIGOS</h1><p class="ldg" role="status">Se încarcă numerele…</p>';
    let o; try { o = OV = await q(sb.rpc('admin_overview')); } catch (e) { if (tab === 'azi') app.innerHTML = '<h1>Azi la BIGOS</h1>' + fail(e, 'reazi'); return; }
    if (tab !== 'azi' || view !== 'app') return;
    const days = [], by = {}, tot = {}; (o.zile || []).forEach(r => { if (r.ev === 'deschis') by[r.day] = r.n; else tot[r.ev] = (tot[r.ev] || 0) + r.n; });
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
    for (let i = 13; i >= 0; i--) { const d = new Date(Date.parse(today + 'T12:00:00Z') - i * 864e5).toISOString().slice(0, 10); days.push([d, by[d] || 0]); }
    const max = Math.max(1, ...days.map(d => d[1])), sum = days.reduce((a, d) => a + d[1], 0);
    const kp = (n, t, s) => `<div class="card"><b>${esc(typeof n === 'number' ? n.toLocaleString('ro-RO') : n)}</b><span>${t}</span>${s ? `<small>${s}</small>` : ''}</div>`;
    const L = (o.pareri || []), er = (o.erori || []);
    app.innerHTML = `<h1>Azi la BIGOS</h1><p class="lead">${esc(dtf(Date.now(), { weekday: 'long', day: 'numeric', month: 'long' }))}</p>
    ${(o.pin_ok || 0) < 6 ? `<div class="err">PIN-ul casei ${o.pin_ok ? 'e prea scurt' : 'nu e setat'}. Pune unul de cel puțin 6 cifre.<br><button class="pill r s" data-a="topin" style="margin-top:10px">Schimbă PIN-ul</button></div>` : ''}
    <div class="kp">${kp(o.coduri_azi, 'coduri date azi', `${o.coduri_30} în ultimele 30 de zile`)}${kp(o.folosite_azi, 'coduri folosite azi', `${o.folosite_30} în ultimele 30 de zile`)}
    ${kp(o.conturi, 'conturi de clienți', o.conturi_noi ? `+${o.conturi_noi} în ultimele 7 zile` : 'niciunul nou în 7 zile')}${kp(+o.lei_30 ? lei(+o.lei_30) : '–', 'bonuri cu puncte', +o.lei_30 ? 'în ultimele 30 de zile' : S.puncte_leu === 0 ? 'punctele pe bon sunt oprite' : 'niciunul în 30 de zile')}</div>
    <div class="cols"><div>
    <section class="card"><h2 class="h2" style="margin-top:0">Deschideri ale aplicației</h2>${sum ? `<p class="sm" style="margin:-4px 0 12px">Ultimele 14 zile, în total ${sum.toLocaleString('ro-RO')}</p><ol class="bars">${days.map(([d, n]) => `<li${d === today ? ' class="t"' : ''}><span>${d === today ? 'Azi' : esc(dtf(d + 'T12:00:00Z', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, ''))}</span><div>${n ? `<i style="width:calc((100% - 46px)*${(n / max).toFixed(3)})"></i>` : ''}<b>${n}</b></div></li>`).join('')}</ol>` : '<p class="sm" style="margin:0">Încă nu sunt date. Numărătoarea începe după ce clienții primesc versiunea nouă a aplicației.</p>'}
    ${Object.keys(tot).length ? `<details style="margin-top:10px"><summary>Ce deschid clienții</summary><ul class="of">${Object.entries(tot).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<li><span>${esc(EV[k] || k)}</span><em><b>${n}</b></em></li>`).join('')}</ul></details>` : ''}</section>
    <section class="card"><h2 class="h2" style="margin-top:0">Coduri pe ofertă</h2><p class="sm" style="margin:-4px 0 10px">Ultimele 30 de zile</p>${(o.pe_oferta || []).length ? `<ul class="of">${o.pe_oferta.map(x => `<li><span><b>${esc(x.prize)}</b></span><em><b>${x.n}</b> ${x.n === 1 ? 'dat' : 'date'} · <b>${x.f}</b> ${x.f === 1 ? 'folosit' : 'folosite'}</em></li>`).join('')}</ul>` : '<p class="sm" style="margin:0">Niciun cod în ultimele 30 de zile.</p>'}</section>
    </div><div>
    <section class="card"><h2 class="h2" style="margin-top:0">Ce spun clienții</h2>${L.length ? `${o.pareri_medie ? `<p class="sm" style="margin:-4px 0 10px">Media pe 30 de zile: <b>${fmt(o.pareri_medie)} din 5</b></p>` : ''}${L.slice(0, 6).map(fb).join('')}${L.length > 6 ? `<details><summary>Vezi și restul (${L.length - 6})</summary>${L.slice(6).map(fb).join('')}</details>` : ''}` : '<p class="sm" style="margin:0">Încă nu sunt păreri. Clienții pot da stele după ce folosesc un cod la casă.</p>'}</section>
    <section class="card"><h2 class="h2" style="margin-top:0">Conturi suspecte</h2>${(o.suspecte || []).length ? `<p class="sm" style="margin:-4px 0 10px">Conturi cu foarte multe puncte sau cărora sistemul le-a oprit puncte în plus.</p><ul class="of">${o.suspecte.map(x => `<li><span>${esc(x.email)}</span><em><b>${x.puncte}</b> puncte · <b>${x.oprite}</b> oprite · <b>${x.coduri}</b> ${x.coduri === 1 ? 'cod' : 'coduri'}</em></li>`).join('')}</ul>` : '<p class="sm" style="margin:0">Niciunul. Totul pare în regulă.</p>'}</section>
    <section class="card" style="padding:6px 16px"><details><summary>Erori tehnice (${er.length})</summary>${er.length ? '<p class="sm">Pentru cine se ocupă de aplicație.</p>' + er.map(x => `<div class="er">${esc(x.day)} · ${esc(x.n)}× · ${esc(x.page)} · v${esc(x.ver)}<br>${esc(x.msg)}</div>`).join('') : '<p class="sm">Nicio eroare în ultimele 14 zile.</p>'}</details></section>
    </div></div>`;
    if (S.puncte_leu === undefined) loadSettings().catch(() => {});
  }
  const fb = x => `<div class="fb">${stars(Math.max(0, Math.min(5, x.stars | 0)))} <small>${esc(whenS(x.created_at))}</small>${x.txt ? `<p>${esc(x.txt)}</p>` : ''}</div>`;

  // ---------- Meniu: date, ciornă ----------
  const DK = 'bigos-panou-draft';
  let B = null, D = null, stale = false, menuErr = null, find = '', order = null; const openC = new Set();
  function norm(d) {
    d = clone(d) || {}; const inf = window.BIGOS_INFO || {};
    const locs = (d.info && Array.isArray(d.info.locations) && d.info.locations.length ? d.info.locations : clone(inf.locations)) || [];
    const m = (Array.isArray(d.menu) ? d.menu : clone(window.BIGOS_MENU)) || [];
    return { v: 1, menu: m.map(c => ({ ...c, items: (c.items || []).map((it, i) => ({ ...it, id: it.id || c.id + '-' + i })) })), info: { ...(d.info || {}), locations: locs, updated: (d.info && d.info.updated) || inf.updated || '' } };
  }
  const isDirty = () => !!(B && D && canon(B.data) !== canon(D));
  async function fetchMenu() { const r = await q(sb.from('app_content').select('data,updated_at').eq('key', 'menu').maybeSingle()); return { data: norm(r ? r.data : {}), at: r ? r.updated_at : null }; }
  async function loadMenu() {
    menuErr = null;
    try {
      B = await fetchMenu(); const s = LS.get(DK);
      if (s && s.data && Array.isArray(s.data.menu)) { D = norm(s.data); stale = (s.at || null) !== B.at; if (!isDirty()) { LS.del(DK); stale = false; } } else { D = clone(B.data); stale = false; }
    } catch (e) { menuErr = e; }
    paintDirty(); if (tab === 'meniu') meniu();
  }
  function touch(redraw) { // după orice modificare: ciorna se ține minte pe telefon
    if (isDirty()) { if (!LS.set(DK, { data: D, at: stale ? (LS.get(DK) || {}).at || null : B.at, ts: Date.now() })) toast('Ciorna nu încape pe telefon. Publică înainte să închizi pagina.', true); } else { LS.del(DK); stale = false; }
    paintDirty(); if (redraw !== false && tab === 'meniu') meniu();
  }
  function paintDirty() {
    const on = view === 'app' && isDirty(); $('dirty').hidden = !on; document.body.classList.toggle('dirty', on);
    if (on) { const n = diff(B.data, D).reduce((s, g) => s + g.rows.length, 0); $('dirtyT').textContent = n > 1 ? `Ai ${nr(n, '', 'modificări')} nepublicate` : 'Ai o modificare nepublicată'; }
  }
  addEventListener('storage', e => { if (e.key === DK && B && view === 'app' && !document.querySelector('dialog[open]')) loadMenu(); });
  document.addEventListener('visibilitychange', async () => { // a publicat altcineva cât timp pagina a stat deschisă?
    if (document.hidden || view !== 'app' || !B || document.querySelector('dialog[open]')) return;
    try { const r = await q(sb.from('app_content').select('updated_at').eq('key', 'menu').maybeSingle()); if ((r ? r.updated_at : null) !== B.at) loadMenu(); } catch (e) {}
  });

  // ---------- ce s-a schimbat ----------
  const prices = it => it.v ? it.v.map(v => [v[0], v[1]]) : [['', it.p]];
  const priceT = it => it.v ? it.v.map(v => `${v[0]} ${fmt(v[1])}`).join(', ') + ' lei' : lei(it.p);
  function diff(a, b) {
    const g = { p: [], n: [], x: [], h: [], o: [], l: [] }, A = new Map(), Bm = new Map(), row = (n, h, warn) => ({ n, h, warn });
    a.menu.forEach(c => c.items.forEach(i => A.set(i.id, [i, c]))); b.menu.forEach(c => c.items.forEach(i => Bm.set(i.id, [i, c])));
    const arrow = (x, y) => `<s>${esc(x)}</s> → <strong>${esc(y)}</strong>`;
    Bm.forEach(([y, cy], id) => {
      const o = A.get(id); if (!o) { g.n.push(row(y.n, `${esc(priceT(y))} · în ${esc(cy.name)}${y.off ? ' · ascuns' : ''}`)); return; }
      const [x, cx] = o, px = prices(x), py = prices(y), ot = [];
      if (!!x.v === !!y.v && px.length === py.length) px.forEach((p, k) => { if (p[1] !== py[k][1]) g.p.push(row(y.n + (py[k][0] ? ' · ' + py[k][0] : ''), arrow(lei(p[1]), lei(py[k][1])), py[k][1] >= p[1] * 1.5 || py[k][1] <= p[1] * .6)); });
      else g.p.push(row(y.n, arrow(priceT(x), priceT(y))));
      if (!!x.off !== !!y.off) g.h.push(row(y.n, y.off ? 'se ascunde' : 'se vede din nou'));
      if (x.n !== y.n) ot.push('numele: ' + arrow(x.n, y.n));
      if ((x.pic || '') !== (y.pic || '')) ot.push(y.pic ? 'poză nouă' : 'poza dinainte');
      if ((x.tag || '') !== (y.tag || '')) ot.push('eticheta: ' + arrow(x.tag || 'fără', y.tag || 'fără'));
      if (!!x.v === !!y.v && px.length === py.length && px.some((p, k) => p[0] !== py[k][0])) ot.push('numele variantelor');
      const w = i => canon([i.w || '', (i.v || []).map(v => v[2] || '')]), ing = i => canon([i.d || null, (i.v || []).map(v => v[3] || null)]);
      if (px.length === py.length && w(x) !== w(y)) ot.push('gramajul');
      if (px.length === py.length && ing(x) !== ing(y)) ot.push('ingredientele');
      if (cx.id !== cy.id) ot.push(`mutat în ${esc(cy.name)}`);
      if (ot.length) g.o.push(row(y.n, ot.join(' · ')));
    });
    A.forEach(([x], id) => { if (!Bm.has(id)) g.x.push(row(x.n, 'nu mai apare în meniu')); });
    const ca = new Map(a.menu.map(c => [c.id, c])), cb = new Map(b.menu.map(c => [c.id, c]));
    cb.forEach((c, id) => {
      const o = ca.get(id); if (!o) { g.o.push(row(c.name, 'categorie nouă')); return; }
      if (o.name !== c.name) g.o.push(row('Categorie', arrow(o.name, c.name)));
      const s1 = o.items.map(i => i.id).filter(i => c.items.some(z => z.id === i)), s2 = c.items.map(i => i.id).filter(i => o.items.some(z => z.id === i));
      if (s1.join() !== s2.join()) g.o.push(row(c.name, 'altă ordine a produselor'));
    });
    ca.forEach((c, id) => { if (!cb.has(id)) g.x.push(row(c.name, 'categoria se șterge')); });
    if ([...ca.keys()].filter(i => cb.has(i)).join() !== [...cb.keys()].filter(i => ca.has(i)).join()) g.o.push(row('Categorii', 'altă ordine'));
    b.info.locations.forEach(l => { const o = a.info.locations.find(z => z.id === l.id) || {}; if ((o.hours || '') !== (l.hours || '')) g.l.push(row(l.name, 'programul: ' + arrow(o.hours || 'nu se afișează', l.hours || 'nu se afișează'))); if ((o.phone || '') !== (l.phone || '')) g.l.push(row(l.name, 'telefonul: ' + arrow(o.phone || 'numărul principal', l.phone || 'numărul principal'))); });
    const r = [['Prețuri', g.p], ['Produse noi', g.n], ['Se șterg', g.x], ['Se ascund sau reapar', g.h], ['Alte schimbări', g.o], ['Restaurante', g.l]].filter(z => z[1].length).map(z => ({ t: z[0], rows: z[1] }));
    if (!r.length && canon(a) !== canon(b)) r.push({ t: 'Alte schimbări', rows: [row('Meniu', 'schimbări mici')] });
    return r;
  }
  const okP = p => typeof p === 'number' && isFinite(p) && p > 0 && p < 1000;
  function problems() { const r = []; D.menu.forEach(c => { if (!String(c.name || '').trim()) r.push('O categorie nu are nume.'); c.items.forEach(i => { if (!String(i.n || '').trim()) r.push(`Un produs din „${c.name}” nu are nume.`); if (!prices(i).length || prices(i).some(p => !okP(p[1]))) r.push(`„${i.n}” nu are un preț bun.`); }); }); if (!D.menu.some(c => c.items.some(i => !i.off))) r.push('Meniul nu are niciun produs vizibil.'); return r; }

  async function publish(btn) {
    const bad = problems(); if (bad.length) return void dlg({ title: 'Mai e ceva de corectat', html: `<ul>${bad.slice(0, 12).map(x => `<li>${esc(x)}</li>`).join('')}</ul>` });
    try {
      const f = await work(btn, 'Se verifică…', fetchMenu);
      if (!f) return; if (f.at !== B.at) { B = f; stale = true; touch(); if (!isDirty()) { toast('Modificările tale sunt deja publicate.'); return; } }
    } catch (e) { return toast(ro(e), true); }
    const g = diff(B.data, D);
    const d = dlg({ title: 'Publici modificările?', html: (stale ? '<p class="err"><b>Meniul a fost publicat între timp din alt loc.</b> Citește lista cu atenție: dacă publici, rămâne ce ai tu în ciornă și se pierd schimbările făcute de celălalt. Le mai găsești la „Versiuni vechi”.</p>' : '') +
      g.map(z => `<h3 class="h3">${esc(z.t)}</h3><ul class="dif">${z.rows.map(r => `<li><b>${esc(r.n)}</b>: ${r.h}${r.warn ? '<span class="warn">Diferență mare. E bine așa?</span>' : ''}</li>`).join('')}</ul>`).join('') + '<p class="sm">Clienții văd schimbările la următoarea deschidere a aplicației.</p>',
      foot: '<button type="button" class="pill o" data-n>Înapoi</button><button type="button" class="pill r" data-y>Publică acum</button>' });
    d.querySelector('[data-n]').onclick = () => d.finish();
    d.querySelector('[data-y]').onclick = e => work(e.currentTarget, 'Se publică…', async () => {
      const out = clone(D); out.v = 1; out.info.updated = new Intl.DateTimeFormat('ro-RO', { timeZone: TZ, month: 'long', year: 'numeric' }).format(new Date());
      try {
        let r;
        if (B.at) r = await q(sb.from('app_content').update({ data: out }).eq('key', 'menu').eq('updated_at', B.at).select('updated_at')); // se scrie doar peste versiunea pe care am văzut-o
        else r = await q(sb.from('app_content').insert({ key: 'menu', data: out }).select('updated_at')).catch(x => { if (String(x.code) === '23505') return []; throw x; });
        if (!r || r.length !== 1) {
          const f = await fetchMenu();
          if (f.at !== B.at) { d.finish(); B = f; stale = true; touch(); toast('Chiar acum a publicat altcineva. Nu s-a salvat. Apasă din nou „Publică” și vezi diferențele.', true); return; }
          throw { code: '42501', message: 'permission denied' };
        }
        B = { data: norm(out), at: r[0].updated_at }; D = clone(B.data); stale = false; LS.del(DK); d.finish(); touch(); toast('Publicat! Meniul nou e în aplicație.');
      } catch (x) { toast(ro(x), true); }
    });
  }
  async function discard() {
    if (await ask({ title: 'Renunți la modificări?', html: '<p>Tot ce ai schimbat și n-ai publicat se pierde. Meniul din aplicație rămâne cum e acum.</p>', yes: 'Renunț la ele', danger: true })) { D = clone(B.data); stale = false; LS.del(DK); touch(); toast('Ai revenit la meniul publicat.'); }
  }
  async function history_(btn) {
    let L; try { L = await work(btn, 'Se încarcă…', () => q(sb.from('app_content_hist').select('id,saved_at').eq('key', 'menu').order('id', { ascending: false }).limit(30))); } catch (e) { return toast(ro(e), true); }
    if (!L) return;
    const d = dlg({ title: 'Versiuni vechi', html: L.length ? `<p class="info">Alegi o versiune, o vezi în ciornă și o publici doar dacă îți place.</p><ul class="of">${L.map(h => `<li style="align-items:center"><span><b>Meniul de dinainte de</b><br>${esc(when(h.saved_at))}</span><button type="button" class="pill y s" data-h="${+h.id}">Alege</button></li>`).join('')}</ul>` : '<p>Încă nu sunt versiuni vechi. De fiecare dată când publici, meniul dinainte se păstrează aici.</p>' });
    d.querySelectorAll('[data-h]').forEach(b => b.onclick = async () => {
      if (isDirty() && !await ask({ title: 'Ai modificări nepublicate', html: '<p>Versiunea veche le înlocuiește. Continui?</p>', yes: 'Da, înlocuiește', danger: true })) return;
      try { const r = await work(b, 'Se aduce…', () => q(sb.from('app_content_hist').select('data').eq('id', b.dataset.h).maybeSingle())); if (!r || !r.data) throw 0; D = norm(r.data); D.info.updated = B.data.info.updated; d.finish(); touch(); toast(isDirty() ? 'Versiunea veche e în ciornă. Verific-o și apasă „Publică”.' : 'E la fel cu meniul publicat acum.'); }
      catch (e) { toast('Versiunea nu s-a putut aduce. Încearcă din nou.', true); }
    });
  }

  // ---------- Meniu: ecran ----------
  const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const loc = id => { for (const c of D.menu) { const i = c.items.findIndex(x => x.id === id); if (i >= 0) return { c, i, it: c.items[i] }; } return null; };
  function meniu() {
    if (menuErr) { app.innerHTML = '<h1>Meniu</h1>' + fail(menuErr, 'remenu'); return; }
    if (!D) { app.innerHTML = '<h1>Meniu</h1><p class="ldg" role="status">Se încarcă meniul…</p>'; return; }
    app.innerHTML = `<h1>Meniu</h1><p class="lead">Apasă pe un produs ca să-i schimbi prețul, poza sau ingredientele. Clienții văd schimbările doar după ce apeși „Publică”.</p>
    ${stale ? '<div class="err"><b>Meniul a fost publicat între timp din alt loc.</b> Ciorna ta e făcută după meniul vechi. Verifică lista înainte să publici, sau renunță la ciornă.</div>' : ''}
    <div class="find"><input type="search" id="find" placeholder="Caută un produs" aria-label="Caută un produs" value="${esc(find)}" autocomplete="off"></div>
    <div id="cats"></div>
    <div class="row" style="margin:4px 0 10px"><button class="pill w s" data-a="addcat">+ Categorie nouă</button><button class="pill w s" data-a="hist">Versiuni vechi</button></div>
    <h2 class="h2" id="locs">Restaurante: program și telefon</h2><div class="cols">${D.info.locations.map(locH).join('')}</div>`;
    cats(); $('find').oninput = e => { find = e.target.value; cats(); };
  }
  function cats() {
    const f = fold(find.trim()), box = $('cats'); if (!box) return;
    const H = D.menu.map(c => {
      const its = f ? c.items.filter(i => fold(i.n).includes(f)) : c.items; if (f && !its.length) return '';
      const op = f || openC.has(c.id), hid = c.items.filter(i => i.off).length, or = order === c.id && !f;
      return `<section class="card cat"><div class="cath"><button class="cn" data-a="tog" data-c="${esc(c.id)}" aria-expanded="${!!op}"><span>${esc(c.name)}</span><small>${c.items.length === 1 ? '1 produs' : nr(c.items.length, '', 'produse')}${hid ? ` · ${hid} ${hid === 1 ? 'ascuns' : 'ascunse'}` : ''}</small></button><button class="ib" data-a="cat" data-c="${esc(c.id)}" aria-label="Schimbă categoria ${esc(c.name)}">${I.dots}</button></div>
      ${op ? `<div class="its">${its.map((it, i) => `<div class="it${it.off ? ' hid' : ''}"><button class="o" data-a="item" data-i="${esc(it.id)}">${itemPic(it, 'th')}<span><b>${esc(it.n)}${it.tag ? ` <span class="tg${it.tag === 'Nou' ? ' n' : ''}">${esc(it.tag)}</span>` : ''}${it.off ? ' <span class="tg h">Ascuns</span>' : ''}</b><small>${it.v ? it.v.map(v => `${esc(v[0])} <strong>${esc(fmt(v[1]))}</strong>`).join(' · ') + ' lei' : `<strong>${esc(lei(it.p))}</strong>`}</small></span></button>
        ${or ? `<button class="ib" data-a="mv" data-d="-1" data-i="${esc(it.id)}" aria-label="Mută mai sus ${esc(it.n)}"${i ? '' : ' disabled'}>${I.up}</button><button class="ib" data-a="mv" data-d="1" data-i="${esc(it.id)}" aria-label="Mută mai jos ${esc(it.n)}"${i < its.length - 1 ? '' : ' disabled'}>${I.dn}</button>`
        : `<button class="ib${it.off ? ' off' : ''}" data-a="off" data-i="${esc(it.id)}" aria-label="${it.off ? 'Arată din nou' : 'Ascunde'} ${esc(it.n)}" title="${it.off ? 'Arată din nou' : 'Ascunde din aplicație'}">${it.off ? I.noeye : I.eye}</button>`}</div>`).join('') || '<p class="sm" style="padding:14px 16px;margin:0">Niciun produs aici.</p>'}
      ${f ? '' : `<div class="catf"><button class="pill y s" data-a="add" data-c="${esc(c.id)}">+ Produs nou</button>${c.items.length > 1 ? `<button class="pill w s" data-a="ord" data-c="${esc(c.id)}">${or ? 'Gata cu ordinea' : 'Schimbă ordinea'}</button>` : ''}</div>`}</div>` : ''}</section>`;
    }).join('');
    box.innerHTML = H || `<p class="card">Niciun produs nu se potrivește cu „${esc(find)}”.</p>`;
  }
  const hm = h => { const m = /(\d{1,2}):(\d{2})\D+(\d{1,2}):(\d{2})/.exec(h || ''); return m ? [m[1].padStart(2, '0') + ':' + m[2], m[3].padStart(2, '0') + ':' + m[4]] : null; };
  function locH(l) {
    const h = hm(l.hours);
    return `<section class="card" data-l="${esc(l.id)}"><h3 style="font-size:19px">${esc(l.name)}</h3><p class="sm" style="margin:2px 0 12px">${esc(l.address)}</p>
      <label class="sw"><input type="checkbox" data-lo="on"${h ? ' checked' : ''}><i></i><span>Arată programul</span></label>
      <div class="g2" style="margin-bottom:14px"${h ? '' : ' hidden'}><label class="f">Deschide la<input type="time" data-lo="a" value="${h ? h[0] : ''}"></label><label class="f">Închide la<input type="time" data-lo="b" value="${h ? h[1] : ''}"></label></div>
      <label class="f" style="margin:0">Telefon<input type="tel" data-lo="tel" inputmode="tel" value="${esc(l.phone || '')}" placeholder="${esc((window.BIGOS_INFO || {}).phone || '')}"><small>Gol = numărul principal al restaurantului.</small></label></section>`;
  }
  app.addEventListener('change', e => {
    const k = e.target.dataset.lo; if (!k || !D) return; const box = e.target.closest('[data-l]'), l = D.info.locations.find(z => z.id === box.dataset.l); if (!l) return;
    const g = n => box.querySelector(`[data-lo=${n}]`); unmark(box);
    if (k === 'on') { if (g('on').checked) { if (!g('a').value) g('a').value = '11:00'; if (!g('b').value) g('b').value = '23:00'; } g('a').closest('.g2').hidden = !g('on').checked; }
    if (k === 'tel') {
      const t = g('tel').value.trim(), n = t.replace(/[^\d+]/g, '');
      if (!t) { l.phone = null; l.phoneRaw = null; } else if (!/^(\+\d{10,14}|0\d{9})$/.test(n)) return mark(g('tel'), 'Numărul nu pare întreg. Nu l-am schimbat.'); else { l.phone = t; l.phoneRaw = n[0] === '0' ? '+4' + n : n; }
    } else if (!g('on').checked) l.hours = null;
    else { if (!g('a').value || !g('b').value) return mark(g(g('a').value ? 'b' : 'a'), 'Pune ambele ore.'); if (g('a').value === g('b').value) return mark(g('b'), 'Orele sunt la fel.'); l.hours = `${g('a').value} – ${g('b').value}`; }
    touch(false);
  });
  function catDlg(c) {
    const nou = !c, i = nou ? -1 : D.menu.indexOf(c);
    const d = dlg({ title: nou ? 'Categorie nouă' : c.name, html: `<label class="f">Numele categoriei<input type="text" id="cN" maxlength="40" value="${esc(nou ? '' : c.name)}"></label>
      ${nou ? '' : `<div class="row" style="margin-bottom:18px"><button type="button" class="pill w s" data-m="-1"${i ? '' : ' disabled'}>Mută mai sus</button><button type="button" class="pill w s" data-m="1"${i < D.menu.length - 1 ? '' : ' disabled'}>Mută mai jos</button></div><button type="button" class="pill x s" data-del>Șterge categoria</button>`}`,
      foot: `<button type="button" class="pill r" data-ok>${nou ? 'Adaugă' : 'Gata'}</button>` });
    const N = d.querySelector('#cN');
    const save = () => { unmark(d); const n = N.value.trim(); if (!n) return mark(N, 'Scrie un nume.'), firstBad(d); if (D.menu.some(z => z !== c && fold(z.name) === fold(n))) return mark(N, 'Există deja o categorie cu numele ăsta.'), firstBad(d); if (nou) { const id = 'c-' + rand(8); D.menu.push({ id, name: n, items: [] }); openC.add(id); } else c.name = n; d.finish(); touch(); };
    d.querySelector('[data-ok]').onclick = save; N.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); save(); } };
    d.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { const a = D.menu.indexOf(c), z = a + +b.dataset.m; if (z < 0 || z >= D.menu.length) return; D.menu.splice(a, 1); D.menu.splice(z, 0, c); touch(); d.querySelector('[data-m="-1"]').disabled = !z; d.querySelector('[data-m="1"]').disabled = z === D.menu.length - 1; toast(`${c.name}: locul ${z + 1} din ${D.menu.length}`); });
    const x = d.querySelector('[data-del]'); if (x) x.onclick = async () => { if (await ask({ title: 'Ștergi categoria?', html: `<p>„${esc(c.name)}” se șterge${c.items.length ? ` împreună cu ${c.items.length === 1 ? 'produsul din ea' : `cele ${nr(c.items.length, '', 'produse')} din ea`}` : ''}. Dacă vrei doar să dispară o vreme, ascunde produsele.</p>`, yes: 'Șterge', danger: true })) { D.menu.splice(D.menu.indexOf(c), 1); d.finish(); touch(); } };
  }

  // ---------- un produs ----------
  const inT = v => Array.isArray(v) ? v.join('\n') : (v == null ? '' : String(v));
  function outT(txt, was, empty) { // listele rămân liste, textele rămân texte
    if (txt === inT(was)) return was; const L = txt.split('\n').map(s => s.trim()).filter(Boolean);
    if (!L.length) return empty; return typeof was === 'string' ? L.join(', ') : L;
  }
  const inP = s => { s = String(s).replace(/lei|\s/gi, '').replace(',', '.'); return /^\d+(\.\d{1,2})?$/.test(s) ? +s : NaN; };
  function itemDlg(id, catId) {
    const L = id ? loc(id) : null, nou = !L; let cat = nou ? catId : L.c.id;
    const it = nou ? { n: '', id: 'n-' + rand(10), icon: iconFor(catId), c: '#c9761b' } : clone(L.it);
    const first = () => canon([it, cat, raw(), read0(true)]); let start0 = '';
    const d = dlg({ title: nou ? 'Produs nou' : it.n, html: '<form id="iF" novalidate></form>', foot: `${nou ? '' : '<button type="button" class="pill x" data-del>Șterge</button>'}<button type="button" class="pill r" data-ok>Gata</button>`,
      guard: async () => first() === start0 || ask({ title: 'Închizi fără să salvezi?', html: '<p>Ce ai schimbat la produsul ăsta se pierde.</p>', yes: 'Închide', no: 'Rămân aici', danger: true }) });
    const F = d.querySelector('#iF'), raw = () => [...F.querySelectorAll('input,textarea,select')].map(e => e.type === 'checkbox' ? e.checked : e.value);
    const vH = (v, k, n) => `<div class="vb" data-v="${k}"><div class="g2"><label class="f">Varianta<input type="text" data-k="l" maxlength="30" value="${esc(v[0])}" placeholder="ex. Dublu"></label><label class="f">Preț<span class="suf"><input type="text" data-k="p" inputmode="decimal" value="${typeof v[1] === 'number' ? fmt(v[1]) : ''}"><span>lei</span></span></label></div>
      <details><summary>Gramaj și ingrediente${Array.isArray(v[3]) ? ` (${v[3].length})` : ''}</summary><label class="f">Gramaj<input type="text" data-k="w" maxlength="20" value="${esc(v[2] || '')}" placeholder="ex. 325g"></label><label class="f">Ingrediente, câte unul pe rând<textarea data-k="d" rows="6">${esc(inT(v[3]))}</textarea></label></details>
      <div class="row" style="justify-content:flex-end"><button type="button" class="ib" data-vm="-1" aria-label="Mută varianta mai sus"${k ? '' : ' disabled'}>${I.up}</button><button type="button" class="ib" data-vm="1" aria-label="Mută varianta mai jos"${k < n - 1 ? '' : ' disabled'}>${I.dn}</button><button type="button" class="ib" data-vx aria-label="Șterge varianta"${n > 1 ? '' : ' disabled'}>${I.x}</button></div></div>`;
    function paint() {
      const D0 = typeof it.d === 'string';
      F.innerHTML = `<div style="margin-bottom:10px">${itemPic(it, 'pic')}</div><div class="row" style="margin-bottom:18px"><button type="button" class="pill y s" data-foto>${it.pic || it.img ? 'Schimbă poza' : 'Pune o poză'}</button>${it.pic ? `<button type="button" class="pill w s" data-nofoto>${it.img ? 'Pune poza dinainte' : 'Scoate poza'}</button>` : ''}</div>
      <label class="f">Numele produsului<input type="text" name="n" maxlength="60" value="${esc(it.n)}"></label>
      <div class="f">Preț<div class="seg" role="group"><button type="button" data-vv="0" aria-pressed="${!it.v}">Un singur preț</button><button type="button" data-vv="1" aria-pressed="${!!it.v}">Mai multe variante</button></div></div>
      ${it.v ? it.v.map((v, k) => vH(v, k, it.v.length)).join('') + '<button type="button" class="pill w s" data-va style="margin-bottom:18px">+ Altă variantă</button>'
        : `<div class="g2" style="margin-bottom:14px"><label class="f">Preț<span class="suf"><input type="text" name="p" inputmode="decimal" value="${typeof it.p === 'number' ? fmt(it.p) : ''}"><span>lei</span></span></label><label class="f">Gramaj<input type="text" name="w" maxlength="20" value="${esc(it.w || '')}" placeholder="ex. 165g"></label></div>
        <label class="f">${D0 ? 'Descriere' : 'Ingrediente, câte unul pe rând'}<textarea name="d" rows="${D0 ? 3 : 5}">${esc(inT(it.d))}</textarea></label>`}
      <div class="f">Etichetă<div class="seg" role="group">${['', 'Nou', 'Popular'].map(t => `<button type="button" data-tg="${t}" aria-pressed="${(it.tag || '') === t}">${t || 'Fără'}</button>`).join('')}</div></div>
      <label class="f">Categoria<select name="cat">${D.menu.map(c => `<option value="${esc(c.id)}"${c.id === cat ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
      <label class="sw" style="margin:0"><input type="checkbox" name="on"${it.off ? '' : ' checked'}><i></i><span>Se vede în aplicație<small>Oprește-l când produsul s-a terminat.</small></span></label>`;
    }
    // citește câmpurile în „it”; cu „soft” doar întoarce valorile, fără să schimbe produsul
    function read0() { return it.v ? it.v.length : 0; }
    function read() {
      const setO = (k, v) => { if (v === undefined || v === '') { if (!(it[k] === '' && v === '')) delete it[k]; } else it[k] = v; };
      it.n = F.n.value.trim() === it.n.trim() ? it.n : F.n.value.trim(); cat = F.cat.value; if (F.on.checked) delete it.off; else it.off = true;
      if (it.v) F.querySelectorAll('[data-v]').forEach((b, k) => {
        const g = z => b.querySelector(`[data-k=${z}]`).value, v = it.v[k], w = g('w').trim();
        v[0] = g('l').trim(); v[1] = g('p').trim() === '' ? null : inP(g('p')); if (w !== (v[2] || '')) v[2] = w; if (v[2] === undefined) v[2] = ''; const t = outT(g('d'), v[3], null); v[3] = t === undefined ? null : t;
      }); else { it.p = F.p.value.trim() === '' ? undefined : inP(F.p.value); setO('w', F.w.value.trim()); setO('d', outT(F.d.value, it.d, undefined)); }
    }
    F.onsubmit = e => { e.preventDefault(); save(); };
    F.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return; const ds = b.dataset; let re = true;
      if ('foto' in ds) { read(); const u = await photo('meniu'); if (!u) return; it.pic = u; }
      else if ('nofoto' in ds) { read(); delete it.pic; }
      else if (ds.vv !== undefined) { read(); if (ds.vv === '1' && !it.v) { it.v = [['Normal', typeof it.p === 'number' ? it.p : null, it.w || '', Array.isArray(it.d) ? it.d : null]]; if (Array.isArray(it.d)) delete it.d; it.v.push(['', null, '', null]); delete it.p; delete it.w; } else if (ds.vv === '0' && it.v) { if (it.v.length > 1 && it.v.some((v, k) => k && (v[0] || v[1])) && !await ask({ title: 'Rămâne un singur preț?', html: `<p>Se păstrează prima variantă (${esc(it.v[0][0])}), celelalte se șterg.</p>`, yes: 'Da', danger: true })) return; const v = it.v[0]; delete it.v; if (typeof v[1] === 'number') it.p = v[1]; if (v[2]) it.w = v[2]; if (v[3] && !it.d) it.d = v[3]; } else re = false; }
      else if ('va' in ds) { read(); const l = it.v[it.v.length - 1]; it.v.push(['', null, '', l && Array.isArray(l[3]) ? l[3].slice() : null]); }
      else if ('vx' in ds) { read(); it.v.splice(+b.closest('[data-v]').dataset.v, 1); }
      else if (ds.vm) { read(); const k = +b.closest('[data-v]').dataset.v, v = it.v.splice(k, 1)[0]; it.v.splice(k + +ds.vm, 0, v); }
      else if (ds.tg !== undefined) { read(); if (ds.tg) it.tag = ds.tg; else delete it.tag; }
      else re = false;
      if (re) { const op = [...F.querySelectorAll('details')].map(x => x.open), y = d.querySelector('.db').scrollTop; paint(); if (!('vx' in ds) && !ds.vm) F.querySelectorAll('details').forEach((x, k) => x.open = !!op[k]); d.querySelector('.db').scrollTop = y; }
    };
    function save() {
      read(); unmark(F); if (!it.n) mark(F.n, 'Scrie numele produsului.');
      const PM = 'Prețul e un număr mai mare ca 0 și mai mic ca 1000.';
      if (it.v) { const seen = new Set(); F.querySelectorAll('[data-v]').forEach((b, k) => { const v = it.v[k], l = b.querySelector('[data-k=l]'); if (!okP(v[1])) mark(b.querySelector('[data-k=p]'), PM); if (!v[0]) mark(l, 'Scrie numele variantei.'); else if (seen.has(fold(v[0]))) mark(l, 'Varianta asta există deja.'); seen.add(fold(v[0])); }); }
      else if (!okP(it.p)) mark(F.p, PM);
      if (firstBad(F)) return;
      const to = D.menu.find(c => c.id === cat); if (!to) return;
      if (nou) to.items.push(it); else { const now = loc(it.id); if (!now) return d.finish(); if (now.c === to) now.c.items[now.i] = it; else { now.c.items.splice(now.i, 1); to.items.push(it); } }
      openC.add(cat); d.finish(); touch(); if (isDirty()) toast(nou ? 'Adăugat în ciornă. Mai apasă „Publică”.' : 'Salvat în ciornă. Mai apasă „Publică”.');
    }
    d.querySelector('[data-ok]').onclick = save;
    const x = d.querySelector('[data-del]'); if (x) x.onclick = async () => { if (await ask({ title: 'Ștergi produsul?', html: `<p>„${esc(it.n)}” dispare din meniu. Dacă s-a terminat doar pentru azi, mai bine îl ascunzi.</p>`, yes: 'Șterge', danger: true })) { const now = loc(it.id); if (now) now.c.items.splice(now.i, 1); d.finish(); touch(); } };
    paint(); start0 = first(); if (nou) F.n.focus();
  }

  // ---------- poze: alegere, încadrare 4:3, micșorare, urcare ----------
  function photo(dir) {
    return new Promise(done => {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.hidden = true; document.body.appendChild(inp);
      inp.oncancel = () => { inp.remove(); done(null); };
      inp.onchange = async () => {
        const f = inp.files[0]; inp.remove(); if (!f) return done(null);
        const url = URL.createObjectURL(f), im = new Image(); im.src = url;
        try { await im.decode(); if (!im.naturalWidth) throw 0; } catch (e) { URL.revokeObjectURL(url); toast('Poza asta nu se poate deschide. Alege o poză obișnuită (JPG sau PNG) sau fă o captură de ecran a ei.', true); return done(null); }
        const W = im.naturalWidth, H = im.naturalHeight, bw = Math.min(W, H * 4 / 3); let z = 1, cx = W / 2, cy = H / 2, up = null;
        const d = dlg({ title: 'Potrivește poza', html: `<canvas id="cv" class="pic" width="640" height="480" tabindex="0" role="img" aria-label="Previzualizarea pozei. Mută cu săgețile." style="touch-action:none;cursor:grab;max-height:none"></canvas><p class="sm" style="margin:8px 0 0">Trage de poză cu degetul ca să o muți.</p><label class="f" style="margin:12px 0 0">Mărește<input type="range" min="1" max="3" step="0.05" value="1"></label>${bw < 400 ? '<p class="err" style="margin:10px 0 0">Poza e mică și s-ar putea vedea neclar.</p>' : ''}<div data-e></div>`,
          foot: '<button type="button" class="pill o" data-n>Renunță</button><button type="button" class="pill r" data-y>Folosește poza</button>', onclose: v => { URL.revokeObjectURL(url); done(v || null); } });
        const cv = d.querySelector('#cv');
        const draw = (c = cv) => { const w = bw / z, h = w * 3 / 4; cx = Math.max(w / 2, Math.min(W - w / 2, cx)); cy = Math.max(h / 2, Math.min(H - h / 2, cy)); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, cx - w / 2, cy - h / 2, w, h, 0, 0, c.width, c.height); };
        draw(); d.querySelector('input').oninput = e => { z = +e.target.value; draw(); };
        cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); up = [e.clientX, e.clientY]; }; cv.onpointerup = cv.onpointercancel = () => up = null;
        cv.onpointermove = e => { if (!up) return; const k = bw / z / cv.clientWidth; cx -= (e.clientX - up[0]) * k; cy -= (e.clientY - up[1]) * k; up = [e.clientX, e.clientY]; draw(); };
        cv.onkeydown = e => { const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (m) { e.preventDefault(); cx += m[0] * bw / z / 20; cy += m[1] * bw / z / 20; draw(); } };
        d.querySelector('[data-n]').onclick = () => d.finish(null);
        d.querySelector('[data-y]').onclick = e => work(e.currentTarget, 'Se urcă poza…', async () => {
          d.querySelector('[data-e]').innerHTML = '';
          try {
            const b = await shrink(draw, Math.min(900, Math.max(320, Math.round(bw / z)))), name = `${dir}/${Date.now()}-${rand(6)}.${b.type === 'image/webp' ? 'webp' : 'jpg'}`;
            await q(sb.storage.from('poze').upload(name, b, { contentType: b.type, cacheControl: '31536000', upsert: false }));
            d.finish(sb.storage.from('poze').getPublicUrl(name).data.publicUrl);
          } catch (x) { d.querySelector('[data-e]').innerHTML = `<p class="err" role="alert" style="margin:12px 0 0">Poza nu s-a urcat. ${esc(ro(x).replace(' Nu s-a salvat nimic.', ''))}</p>`; d.querySelector('.db').scrollTop = 1e5; }
        });
      };
      inp.click();
    });
  }
  async function shrink(draw, w) {
    const MAX = 245 * 1024; let last = null;
    for (; w >= 320; w = Math.round(w * .8)) {
      const c = document.createElement('canvas'); c.width = w; c.height = Math.round(w * 3 / 4); draw(c);
      for (const t of ['image/webp', 'image/jpeg']) for (const k of [.86, .78, .7, .6, .5]) {
        const b = await new Promise(r => c.toBlob(r, t, k)); if (!b || b.type !== t) break; // telefonul nu știe webp → jpeg
        last = b; if (b.size <= MAX) return b; if (t === 'image/webp' && k === .5) break;
      }
    }
    if (!last) throw new Error('mime type'); return last;
  }

  // ---------- Oferte ----------
  let R = null;
  const off0 = t => { const p = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(t).reduce((r, x) => (r[x.type] = +x.value, r), {}); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(t / 1000) * 1000; };
  const toL = iso => { if (!iso) return ''; const t = Date.parse(iso); return new Date(t + off0(t)).toISOString().slice(0, 16); };
  const fromL = s => { if (!s) return null; const t = Date.parse(s + ':00Z'); if (isNaN(t)) return null; let r = t - off0(t); r = t - off0(r); return new Date(r).toISOString(); };
  const state = r => { const n = Date.now(); return !r.active ? ['', 'Oprită'] : r.ends_at && Date.parse(r.ends_at) < n ? ['', 'S-a terminat'] : r.starts_at && Date.parse(r.starts_at) > n ? ['so', 'Începe pe ' + whenS(r.starts_at)] : ['on', 'Merge acum']; };
  const offPic = (r, cls) => safeUrl(r.image) ? `<img class="${cls}" src="${esc(safeUrl(r.image))}" alt="" loading="lazy">` : `<img class="${cls} nf" src="assets/logo.png" alt="">`;
  const limT = r => r.daily_limit ? nr(r.daily_limit, 'cel mult un cod', 'coduri') + ' pe zi' : S.coduri_zi ? nr(S.coduri_zi, 'un cod', 'coduri') + ' pe zi (limita generală)' : 'fără limită pe zi';
  async function loadR() { R = await q(sb.from('rewards').select('*').order('sort').order('created_at', { ascending: false })); }
  async function oferte() {
    if (!R) app.innerHTML = '<h1>Oferte</h1><p class="ldg" role="status">Se încarcă ofertele…</p>'; else drawR();
    try { await Promise.all([loadR(), loadSettings()]); } catch (e) { if (tab === 'oferte') app.innerHTML = '<h1>Oferte</h1>' + fail(e, 'reoferte'); return; }
    if (tab === 'oferte' && view === 'app') drawR();
  }
  function drawR() {
    app.innerHTML = `<h1>Oferte</h1><p class="lead">Aici schimbările se văd imediat în aplicație, fără „Publică”. Clientul primește un cod și îl arată la casă.</p>
    <button class="pill r wide" data-a="newoff" style="margin-bottom:16px">+ Ofertă nouă</button>
    <div class="cols">${R.map((r, i) => { const s = state(r); return `<section class="card" data-r="${+r.id}"><div class="ofc">${offPic(r, 'oi')}<div><span class="stt ${s[0]}">${esc(s[1])}</span><h3>${esc(r.title)}</h3>
      <p><b>${r.cost_points ? nr(r.cost_points, 'un punct', 'puncte') : 'Gratis, fără puncte'}</b>${r.price_text ? ' · la casă: <b>' + esc(r.price_text) + '</b>' : ''}</p>
      <p>${esc(limT(r))}${r.once_per_user ? ' · o singură dată de client' : ''}${r.ends_at ? (Date.parse(r.ends_at) < Date.now() ? '<br>S-a terminat pe ' : '<br>Se termină pe ') + esc(whenS(r.ends_at)) : ''}</p></div></div>
      <div class="ofa"><button class="pill y s" data-a="editoff" data-r="${+r.id}">Modifică</button><button class="pill w s" data-a="onoff" data-r="${+r.id}">${r.active ? 'Oprește' : 'Pornește'}</button><span style="flex:1"></span><button class="ib" data-a="mvoff" data-d="-1" data-r="${+r.id}" aria-label="Mută mai sus ${esc(r.title)}"${i ? '' : ' disabled'}>${I.up}</button><button class="ib" data-a="mvoff" data-d="1" data-r="${+r.id}" aria-label="Mută mai jos ${esc(r.title)}"${i < R.length - 1 ? '' : ' disabled'}>${I.dn}</button></div></section>`; }).join('')}</div>${R.length ? '' : '<p class="card">Nu ai nicio ofertă încă. Apasă „Ofertă nouă”.</p>'}`;
  }
  const one = d => { if (!d || d.length !== 1) throw { code: '42501', message: 'permission denied' }; return d[0]; }; // 0 rânduri = baza de date a refuzat în tăcere
  const upR = async (id, o) => { const r = one(await q(sb.from('rewards').update(o).eq('id', id).select())); const i = R.findIndex(x => x.id === r.id); if (i >= 0) R[i] = r; return r; };
  async function moveR(id, dir, b) {
    const i = R.findIndex(r => r.id === id), j = i + dir; if (i < 0 || j < 0 || j >= R.length) return;
    await work(b, '…', async () => { const L = R.slice(); L.splice(j, 0, L.splice(i, 1)[0]); try { for (let k = 0; k < L.length; k++) if (L[k].sort !== (k + 1) * 10) await upR(L[k].id, { sort: (k + 1) * 10 }); R.sort((a, z) => a.sort - z.sort); } catch (e) { toast('Ordinea nu s-a salvat. ' + ro(e), true); await loadR().catch(() => {}); } });
    if (tab === 'oferte') drawR();
  }
  function costT(c) {
    if (!c) return 'Gratis: orice client cu cont poate lua codul, fără să joace. Pune o limită de coduri pe zi.';
    const w = Math.ceil(c / 15), zi = S.puncte_zi ? Math.ceil(c / S.puncte_zi) : 0;
    return `Clientul strânge punctele din cam ${nr(w, 'o victorie', 'victorii')} la X și 0 (15 puncte fiecare).${zi > 1 ? ` Îi trebuie cel puțin ${nr(zi, '', 'zile')} de joc.` : ''}${S.puncte_leu ? ` Sau din cumpărături de ${Math.ceil(c / S.puncte_leu)} lei.` : ''}`;
  }
  function offDlg(r) {
    const nou = !r; let image = r ? r.image : null, start0 = '';
    r = r || { title: '', description: '', cost_points: 100, price_text: '', once_per_user: false, active: true, starts_at: null, ends_at: null, daily_limit: null };
    const d = dlg({ title: nou ? 'Ofertă nouă' : 'Modifică oferta', html: `<div class="prev"><small>Așa se vede în aplicație</small><div id="oP"></div></div><form id="oF" novalidate>
      <div class="row" style="margin-bottom:18px"><button type="button" class="pill y s" data-foto></button><button type="button" class="pill w s" data-nofoto>Scoate poza</button></div>
      <label class="f">Titlul<input type="text" name="title" maxlength="60" value="${esc(r.title)}" placeholder="ex. Smash Burger"></label>
      <label class="f">Descriere<textarea name="description" maxlength="300" rows="3" placeholder="Ce primește clientul">${esc(r.description || '')}</textarea></label>
      <label class="f">Câte puncte costă<span class="suf"><input type="text" name="cost_points" inputmode="numeric" value="${esc(r.cost_points)}"></span><small id="oC"></small></label>
      <label class="f">Ce plătește la casă<input type="text" name="price_text" maxlength="30" value="${esc(r.price_text || '')}" placeholder="ex. 5 lei"><small>Gol = nu se afișează niciun preț. Textul apare și casierului, lângă cod.</small></label>
      <label class="f">Coduri pe zi, cel mult<input type="text" name="daily_limit" inputmode="numeric" value="${esc(r.daily_limit || '')}" placeholder="${S.coduri_zi || 'fără limită'}"><small>Gol = limita generală din Setări${S.coduri_zi ? ` (${S.coduri_zi})` : ''}. După atâtea coduri, oferta se închide până a doua zi.</small></label>
      <label class="sw"><input type="checkbox" name="once_per_user"${r.once_per_user ? ' checked' : ''}><i></i><span>O singură dată de client<small>Fiecare cont poate lua un singur cod.</small></span></label>
      <div class="f"><label for="oS">Începe pe</label><div class="dt"><input type="datetime-local" id="oS" name="starts_at" value="${toL(r.starts_at)}"><button type="button" class="ib" data-clr="starts_at" aria-label="Șterge data de început">${I.x}</button></div><small data-t="starts_at"></small></div>
      <div class="f"><label for="oE">Se termină pe</label><div class="dt"><input type="datetime-local" id="oE" name="ends_at" value="${toL(r.ends_at)}"><button type="button" class="ib" data-clr="ends_at" aria-label="Șterge data de sfârșit">${I.x}</button></div><small data-t="ends_at"></small></div>
      <label class="sw"><input type="checkbox" name="active"${r.active ? ' checked' : ''}><i></i><span>Oferta e pornită<small>Oprită = clienții nu o văd. Codurile deja luate merg în continuare.</small></span></label>
      ${nou ? '' : '<button type="button" class="alink" data-del style="padding:0">Șterge oferta de tot</button>'}</form>`,
      foot: `<button type="button" class="pill r" data-ok>${nou ? 'Adaugă oferta' : 'Salvează'}</button>`,
      guard: async () => sig() === start0 || ask({ title: 'Închizi fără să salvezi?', html: '<p>Ce ai schimbat la ofertă se pierde.</p>', yes: 'Închide', no: 'Rămân aici', danger: true }) });
    const F = d.querySelector('#oF'), int = v => /^\d+$/.test(v.trim()) ? +v : NaN;
    const vals = () => ({ title: F.title.value.trim(), description: F.description.value.trim() || null, image: image || null, cost_points: F.cost_points.value.trim() === '' ? NaN : int(F.cost_points.value), price_text: F.price_text.value.trim() || null, once_per_user: F.once_per_user.checked, active: F.active.checked,
      starts_at: F.starts_at.value === toL(r.starts_at) ? r.starts_at : fromL(F.starts_at.value), ends_at: F.ends_at.value === toL(r.ends_at) ? r.ends_at : fromL(F.ends_at.value), daily_limit: F.daily_limit.value.trim() ? int(F.daily_limit.value) : null });
    const sig = () => canon(vals());
    function prev() {
      const v = vals(), s = safeUrl(v.image), c = v.cost_points || 0;
      d.querySelector('#oP').innerHTML = `<div class="rc">${s ? `<div class="ri"></div>` : ''}<div class="rb"><h3>${esc(v.title || 'Titlul ofertei')}</h3>${v.description ? `<p>${esc(v.description)}</p>` : ''}<div class="rp">${c ? `<span class="rtag">${nr(c, 'un punct', 'puncte').replace(' de ', ' ')}</span>` : '<span class="rtag o">Ofertă</span>'}${v.price_text ? `<b>${esc(v.price_text)}</b>` : ''}</div><span class="pill r" aria-hidden="true">${c ? `Cumpără cu ${c} puncte` : 'Activează oferta'}</span>${v.ends_at || v.once_per_user ? `<small>${[v.ends_at && 'Valabil până pe ' + dtf(v.ends_at, { day: 'numeric', month: 'long' }), v.once_per_user && 'O singură dată pe cont'].filter(Boolean).join(' · ')}</small>` : ''}</div></div>`;
      if (s) d.querySelector('.ri').style.backgroundImage = `url("${s.replace(/["\\\s]/g, encodeURIComponent)}")`;
      d.querySelector('#oC').textContent = isNaN(v.cost_points) ? 'Scrie un număr întreg. 0 = gratis.' : costT(v.cost_points);
      d.querySelector('[data-t=starts_at]').textContent = v.starts_at ? when(v.starts_at) + ' (ora României)' : 'Gol = începe imediat.'; d.querySelector('[data-t=ends_at]').textContent = v.ends_at ? when(v.ends_at) + ' (ora României)' : 'Gol = merge până o oprești tu.';
      d.querySelector('[data-foto]').textContent = image ? 'Schimbă poza' : 'Pune o poză'; d.querySelector('[data-nofoto]').hidden = !image;
    }
    F.oninput = prev; F.onsubmit = e => { e.preventDefault(); d.querySelector('[data-ok]').click(); };
    F.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      if ('foto' in b.dataset) { const u = await photo('oferte'); if (u) { image = u; prev(); d.querySelector('.db').scrollTop = 0; } }
      else if ('nofoto' in b.dataset) { image = null; prev(); }
      else if (b.dataset.clr) { F[b.dataset.clr].value = ''; prev(); }
      else if ('del' in b.dataset) {
        if (!await ask({ title: 'Ștergi oferta de tot?', html: `<p>De obicei e mai bine s-o oprești: o poți porni din nou oricând. Dacă o ștergi, nu se mai poate aduce înapoi. Codurile deja luate rămân valabile.</p>`, yes: 'Șterge', danger: true })) return;
        await work(b, 'Se șterge…', async () => { try { one(await q(sb.from('rewards').delete().eq('id', r.id).select('id'))); R = R.filter(x => x.id !== r.id); d.finish(); drawR(); toast('Oferta a fost ștearsă.'); } catch (x) { toast(ro(x), true); } });
      }
    };
    d.querySelector('[data-ok]').onclick = async e => {
      const b = e.currentTarget, v = vals(); unmark(F);
      if (!v.title) mark(F.title, 'Scrie titlul ofertei.');
      if (isNaN(v.cost_points) || v.cost_points > 1e6) mark(F.cost_points, 'Scrie un număr întreg, de la 0 în sus.');
      if (v.daily_limit !== null && !(v.daily_limit >= 1 && v.daily_limit <= 1e6)) mark(F.daily_limit, 'Scrie un număr de la 1 în sus sau lasă gol.');
      if (v.ends_at && v.starts_at && Date.parse(v.ends_at) <= Date.parse(v.starts_at)) mark(F.ends_at, 'Sfârșitul trebuie să fie după început.');
      else if (v.ends_at && v.active && v.ends_at !== r.ends_at && Date.parse(v.ends_at) < Date.now()) mark(F.ends_at, 'Data asta a trecut deja.');
      if (firstBad(F)) return;
      await work(b, 'Se salvează…', async () => {
        try {
          if (nou) { v.sort = R.length ? Math.min(...R.map(x => x.sort)) - 10 : 10; R.unshift(one(await q(sb.from('rewards').insert(v).select()))); } else await upR(r.id, v);
          d.finish(); if (tab === 'oferte') drawR(); toast(v.active ? 'Salvat. Oferta e în aplicație.' : 'Salvat. Oferta e oprită.');
        } catch (x) { toast(ro(x), true); }
      });
    };
    prev(); start0 = sig();
  }

  // ---------- Setări ----------
  const SET = [
    ['puncte_leu', 'Puncte la cumpărături', 'Câte puncte primește clientul pentru fiecare leu de pe bon. Merge și cu virgulă, de exemplu 0,5. 0 = oprit.', v => v ? `La un bon de 40 lei clientul primește ${nr(Math.floor(+(40 * v).toFixed(4)), 'un punct', 'puncte')}. Casierul le dă din pagina casei, la „Puncte pe bon”.` : 'Acum e oprit: casa nu dă puncte pe bon.', 100],
    ['puncte_prieten', 'Invită un prieten', 'Câte puncte primește fiecare dintre cei doi, după prima vizită a prietenului la restaurant. 0 = oprit.', v => v ? `Clientul primește ${nr(v, 'un punct', 'puncte')} și prietenul la fel. Merge pentru cel mult 20 de prieteni.` : 'Acum e oprit.', 10000],
    ['puncte_zi', 'Puncte din jocuri pe zi', 'Cât poate strânge un client din jocuri într-o zi.', v => v ? `Adică cel mult ${nr(Math.floor(v / 15), 'o victorie', 'victorii')} la X și 0 pe zi.` : 'Cu 0, jocurile nu mai dau puncte noi.', 100000],
    ['puncte_rezerva', 'Rezerva de puncte', 'Cât se adună pentru cine n-a mai jucat câteva zile.', v => { const z = +S.puncte_zi || 0; return z && v > z ? `După o pauză, clientul poate strânge ${nr(v, 'un punct', 'puncte')} dintr-odată.` : 'Dacă e mai mică decât punctele pe zi, contează punctele pe zi.'; }, 100000],
    ['puncte_start', 'Puncte aduse în contul nou', 'Cât poate aduce în cont cineva care a jucat înainte să-și facă cont.', v => v ? `Cel mult ${nr(v, 'un punct', 'puncte')}.` : 'Cu 0, contul nou pornește de la zero.', 100000],
    ['coduri_zi', 'Coduri pe zi la o ofertă', 'Limita pentru ofertele care nu au limita lor. 0 = fără limită.', v => v ? `După ${nr(v, 'un cod', 'coduri')}, oferta se închide până a doua zi.` : 'Atenție: fără limită, se pot da oricâte coduri.', 100000]
  ];
  async function setari() {
    app.innerHTML = '<h1>Setări</h1><p class="ldg" role="status">Se încarcă setările…</p>';
    let pin = null; try { await loadSettings(); try { OV = await q(sb.rpc('admin_overview')); pin = OV.pin_ok || 0; } catch (e) {} } catch (e) { if (tab === 'setari') app.innerHTML = '<h1>Setări</h1>' + fail(e, 'resetari'); return; }
    if (tab !== 'setari' || view !== 'app') return;
    app.innerHTML = `<h1>Setări</h1><p class="lead">Fiecare setare are butonul ei „Salvează” și se aplică imediat.</p>
    <div class="cols"><section class="card" id="pinC"><h2 class="h2" style="margin-top:0">PIN-ul casei</h2>${pin === null ? '' : pin < 6 ? `<p class="err">${pin ? `PIN-ul de acum are doar ${pin} cifre și se poate ghici.` : 'Nu e setat niciun PIN, deci casa nu poate folosi coduri.'} Pune unul de cel puțin 6 cifre.</p>` : '<p class="okb">PIN-ul e setat și destul de lung.</p>'}
      <form id="fPin" novalidate><label class="f">PIN nou<input type="text" name="pin" inputmode="numeric" autocomplete="off" maxlength="12" placeholder="6 până la 12 cifre"><small>Spune-l casierilor: PIN-ul vechi nu mai merge. Schimbarea deblochează și casa, dacă s-a greșit PIN-ul de prea multe ori.</small></label><button class="pill r">Schimbă PIN-ul</button></form></section>
    <section class="card"><h2 class="h2" style="margin-top:0">Pagina casei</h2><p class="sm" style="margin:0 0 14px">Aici casierii verifică codurile clienților. Deschide-o pe telefonul de la casă și păstreaz-o la favorite.</p><a class="pill y" href="casa.html" target="_blank" rel="noopener">Deschide casa</a>
      </section><section class="card"><h2 class="h2" style="margin-top:0">Codul de intrare</h2><p class="sm" style="margin:0 0 14px">Cine știe codul poate schimba tot din panou. Alege unul lung, pe care nu-l ghicește nimeni.</p>
      <form id="fCod" novalidate><input type="text" name="username" value="panou" autocomplete="username" hidden><label class="f">Cod nou<input type="password" name="nou" autocomplete="new-password" maxlength="72"></label><label class="f">Scrie-l încă o dată<input type="password" name="nou2" autocomplete="new-password" maxlength="72"></label><button class="pill r">Schimbă codul</button></form>
      <h2 class="h2">Telefonul acesta</h2><button class="pill o" data-a="logout">Ieși din panou</button></section></div>
    <h2 class="h2">Puncte și coduri</h2><div class="cols">${SET.map(([k, t, x, f, max]) => S[k] === undefined ? '' : `<form class="card" data-s="${k}" novalidate><label class="f"><span style="font:700 19px/1.2 Oswald,sans-serif">${t}</span><small>${x}</small><input type="text" name="v" inputmode="decimal" value="${String(S[k]).replace('.', ',')}"></label><p class="info" data-ex>${esc(f(S[k]))}</p><button class="pill r s" disabled>Salvează</button></form>`).join('')}</div>
    <h2 class="h2">Ce e nou în aplicație</h2><section class="card" id="nou">${nouH(false)}</section>`;
  }
  // noutățile fiecărei versiuni: clienții nu le văd în aplicație
  const nouH = all => { const N = window.BIGOS_NOUTATI || []; return (all ? N : N.slice(0, 3)).map(x => `<h3 style="font-size:18px;margin:14px 0 6px">${/^\d/.test(x.v) ? 'Versiunea ' : ''}${esc(x.v)}</h3><ul style="margin:0;padding-left:20px;line-height:1.45">${x.t.map(t => `<li style="margin-bottom:6px">${esc(t)}</li>`).join('')}</ul>`).join('') + (all || N.length < 4 ? '' : '<button type="button" class="pill o" data-a="nou" style="margin-top:14px">Vezi toate versiunile</button>'); };
  const nrErr = s => s[0] === 'puncte_leu' ? `Scrie un număr între 0 și ${s[4]}, cu cel mult două zecimale.` : `Scrie un număr întreg între 0 și ${s[4]}.`;
  const setVal = f => { const s = SET.find(z => z[0] === f.dataset.s), t = f.v.value.trim(), v = (s[0] === 'puncte_leu' ? /^\d+([.,]\d{1,2})?$/ : /^\d+$/).test(t) ? +t.replace(',', '.') : NaN; return { s, v, ok: v >= 0 && v <= s[4] }; };
  app.addEventListener('input', e => {
    const f = e.target.closest('form[data-s]'); if (!f) return; const { s, v, ok } = setVal(f); unmark(f);
    f.querySelector('[data-ex]').textContent = ok ? s[3](v) : nrErr(s); f.querySelector('button').disabled = ok && v === S[s[0]];
  });

  // ---------- evenimente ----------
  app.addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target, b = f.querySelector('button:not([type=button])');
    if (f.id === 'fIn') {
      unmark(f); const c = f.code.value; if (!c) { mark(f.code, 'Scrie codul.'); return firstBad(f); }
      await work(b, 'Se verifică…', async () => { err = '';
        try { const r = await q(sb.auth.signInWithPassword({ email: ADM, password: c })); user = r.user; }
        catch (x) { err = /invalid login|invalid_credentials/i.test(String(x.message) + x.code) ? 'Cod greșit. Dacă ești sigur că e bun, verifică dacă fișierul de actualizare a fost rulat în Supabase.' : ro(x).replace(' Nu s-a salvat nimic.', '').replace(' și nu s-a salvat', ''); return gate('login'); }
        gate('load'); await check(); });
    } else if (f.id === 'fCod') {
      unmark(f); const c = f.nou.value, d = f.nou2.value; if (c.length < 10) mark(f.nou, 'Codul are cel puțin 10 caractere.'); else if (c !== d) mark(f.nou2, 'Cele două coduri nu sunt la fel.'); if (firstBad(f)) return;
      await work(b, 'Se schimbă…', async () => { try { await q(sb.auth.updateUser({ password: c })); f.reset(); toast('Codul de intrare a fost schimbat.'); }
        catch (x) { const m = String(x.message) + x.code; toast(/same_password|different from the old/i.test(m) ? 'Codul nou e la fel cu cel vechi.' : /weak/i.test(m) ? 'Codul e prea simplu. Alege altul, mai lung.' : /reauth/i.test(m) ? 'Ieși din panou, intră din nou și schimbă apoi codul.' : ro(x), true); } });
    } else if (f.id === 'fPin') {
      unmark(f); const p = f.pin.value.trim(); if (!/^\d{6,12}$/.test(p)) { mark(f.pin, 'PIN-ul are între 6 și 12 cifre.'); return firstBad(f); }
      if (/^(\d)\1+$/.test(p) || '01234567890123'.includes(p) || '98765432109876'.includes(p)) { mark(f.pin, 'E prea ușor de ghicit. Alege altul.'); return firstBad(f); }
      if (!await ask({ title: 'Schimbi PIN-ul casei?', html: `<p>PIN-ul nou va fi <b>${esc(p)}</b>. Notează-l și spune-l casierilor: cel vechi nu mai merge.</p>`, yes: 'Schimbă' })) return;
      await work(b, 'Se schimbă…', async () => { try { if (await q(sb.rpc('admin_set_pin', { v: p })) !== 'ok') throw { code: '22P02', message: 'bad' }; toast('PIN-ul casei a fost schimbat.'); await setari(); } catch (x) { toast(ro(x), true); } });
    } else if (f.dataset.s) {
      const { s, v, ok } = setVal(f); if (!ok) { unmark(f); mark(f.v, nrErr(s)); return firstBad(f); }
      let good = false; await work(b, 'Se salvează…', async () => { try { S[s[0]] = one(await q(sb.from('app_settings').update({ val: v }).eq('key', s[0]).select('val'))).val; S[s[0]] = +S[s[0]]; good = true; toast('Salvat: ' + s[1].toLowerCase() + '.'); } catch (x) { toast(ro(x), true); } });
      if (good) b.disabled = true;
    }
  });
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const a = b.dataset.a, x = b.dataset;
    if (a === 'nou') { $('nou').innerHTML = nouH(true); return; }
    if (a === 'eye') { const i = b.parentNode.querySelector('input'), on = i.type === 'password'; i.type = on ? 'text' : 'password'; b.innerHTML = on ? I.noeye : I.eye; b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Ascunde codul' : 'Arată codul'); i.focus(); return; }
    if (a === 'recheck') { gate('load'); return user ? check() : start(); }
    if (a === 'logout') {
      if (isDirty() && !await ask({ title: 'Ieși din cont?', html: '<p>Modificările nepublicate rămân salvate pe acest telefon și le găsești când intri din nou.</p>', yes: 'Ieși' })) return;
      return work(b, 'Se iese…', async () => { await sb.auth.signOut({ scope: 'local' }).catch(() => {}); user = null; OV = R = B = D = null; err = ''; gate('login'); });
    }
    if (a === 'reazi') return azi(); if (a === 'reoferte') return oferte(); if (a === 'resetari') return setari(); if (a === 'topin') { openTab('setari'); return; }
    if (a === 'remenu') { menuErr = null; D = null; meniu(); return loadMenu(); }
    if (a === 'publish') return publish(b); if (a === 'discard') return discard();
    if (a === 'newoff') return offDlg(null);
    if (x.r) { const r = R && R.find(z => z.id === +x.r); if (!r) return; if (a === 'editoff') return offDlg(r); if (a === 'mvoff') return moveR(r.id, +x.d, b);
      if (a === 'onoff') { let ok = false; await work(b, 'Se salvează…', async () => { try { await upR(r.id, { active: !r.active }); ok = true; } catch (z) { toast(ro(z), true); } }); if (ok) { drawR(); toast(r.active ? 'Oferta e oprită. Clienții nu o mai văd.' : 'Oferta e pornită.'); } return; } }
    if (!D) return;
    if (a === 'hist') return history_(b); if (a === 'addcat') return catDlg(null); if (a === 'item') return itemDlg(x.i); if (a === 'add') return itemDlg(null, x.c);
    if (a === 'tog') { openC.has(x.c) ? openC.delete(x.c) : openC.add(x.c); order = null; cats(); const n = document.querySelector(`[data-a=tog][data-c="${CSS.escape(x.c)}"]`); return n && n.focus({ preventScroll: true }); }
    if (a === 'ord') { order = order === x.c ? null : x.c; return cats(); } if (a === 'cat') return catDlg(D.menu.find(c => c.id === x.c));
    if (a === 'off') { const L = loc(x.i); if (!L) return; if (L.it.off) delete L.it.off; else L.it.off = true; touch(false); cats(); return; }
    if (a === 'mv') { const L = loc(x.i); if (!L) return; const j = L.i + +x.d; if (j < 0 || j >= L.c.items.length) return; L.c.items.splice(L.i, 1); L.c.items.splice(j, 0, L.it); touch(false); cats(); const n = [...document.querySelectorAll('[data-a=mv]')].find(z => z.dataset.i === x.i && z.dataset.d === x.d && !z.disabled); if (n) n.focus({ preventScroll: true }); }
  });
  start();
})();
