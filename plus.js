// Funcții adăugate pe 27.12.2026: butonul Înapoi, ferestre accesibile, versiune nouă, meniul din panou, cardul de client,
// invitații, ziua de naștere, „Cum a fost?”, BIGOS Tycoon în cont, statistici și erori fără date personale.
// Ce ține de baza de date pornește singur după ce se rulează docs/2026-12-27_actualizare.sql; până atunci stă ascuns.
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => '&#' + m.charCodeAt(0) + ';');
  const LS = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const A = () => window.BIGOS_ACCOUNT || {}, H = () => window.BIGOS_HOOKS || {}, CFG = window.BIGOS_CFG || {};
  const toast = m => H().toast && H().toast(m);
  const NATIVE = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
  const verified = () => A().user && A().prof && A().prof.verified;
  const viewNow = () => { const v = document.querySelector('.view:not([hidden])'); return v ? v.id.slice(2) : 'acasa'; };

  // ---------- 1. Înapoi: închide fereastra deschisă, apoi revine la Acasă, abia apoi iese ----------
  const click = id => () => { const b = $(id); if (b) b.click(); };
  const OV = [['cFull', () => BIGOS_REWARDS.closeFull()], ['twPick', null], ['onb', click('onbSkip')], ['rCode'], ['acct', click('aX')], ['prod', () => H().closeProd()], ['lst', () => H().closeL()]];
  const openOv = () => OV.find(([id]) => { const e = $(id); return e && !e.hidden && !e.classList.contains('out'); });
  try { history.scrollRestoration = 'manual'; } catch (e) {} // altfel Înapoi ar arunca pagina sus
  const guarded = () => !!(history.state && history.state.g);
  function sync() {
    const need = !!openOv() || viewNow() !== 'acasa';
    if (need && !guarded()) history.pushState({ g: 1 }, '', '#' + viewNow());
    else if (!need && guarded()) history.back();
  }
  window.BIGOS_BACK = { go(v) {
    if (v !== 'acasa') { if (guarded()) history.replaceState({ g: 1 }, '', '#' + v); else history.pushState({ g: 1 }, '', '#' + v); }
    else if (guarded() && !openOv()) history.back();
    else if (!guarded() && location.hash !== '#acasa') history.replaceState(null, '', '#acasa');
  } };
  if (viewNow() !== 'acasa' && !guarded()) { const v = viewNow(); history.replaceState(null, '', '#acasa'); history.pushState({ g: 1 }, '', '#' + v); }
  addEventListener('popstate', () => {
    if (guarded()) return;
    const o = openOv(), v = viewNow();
    if (o) {
      if (o[0] !== 'twPick') { if (o[1]) o[1](); else $(o[0]).hidden = true; }
      if (v !== 'acasa' || openOv()) history.pushState({ g: 1 }, '', '#' + v);
    }
  });

  // ---------- 2. Ferestre: rol, focus înăuntru, fundalul nu mai primește focus ----------
  const NAMES = { prod: 'Detalii produs', lst: 'Lista mea', acct: 'Contul meu', rCode: 'Codul tău' };
  let lastFocus = null, inertOn = false;
  function dialogs() {
    const o = openOv(), on = !!o && !!NAMES[o[0]];
    if (on) {
      const e = $(o[0]); e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); if (!e.getAttribute('aria-label')) e.setAttribute('aria-label', NAMES[o[0]]);
      if (!e.contains(document.activeElement)) { if (!inertOn) lastFocus = document.activeElement; const f = e.firstElementChild || e; f.tabIndex = -1; f.style.outline = 'none'; f.focus({ preventScroll: true }); }
    }
    if (on !== inertOn) {
      document.querySelectorAll('.bar, main.view, .nav, #lbar').forEach(x => { x.inert = on; }); inertOn = on;
      if (!on && lastFocus && lastFocus.isConnected && lastFocus.getClientRects().length) { lastFocus.focus({ preventScroll: true }); lastFocus = null; }
    }
  }
  const mo = new MutationObserver(() => { dialogs(); sync(); });
  const watch = () => OV.forEach(([id]) => { const e = $(id); if (e && !e.dataset.w) { e.dataset.w = 1; mo.observe(e, { attributes: true, attributeFilter: ['hidden'] }); } });
  watch(); new MutationObserver(() => { const n = [...document.body.children].some(e => e.id && !e.dataset.w && OV.some(o => o[0] === e.id)); if (n) { watch(); dialogs(); sync(); } }).observe(document.body, { childList: true });
  sync();

  const tb = $('tema');
  if (tb && window.BIGOS_TEMA) {
    const bs = [...tb.children], paint = () => bs.forEach(b => { const on = b.dataset.t === BIGOS_TEMA.get(); b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
    const pick = b => { BIGOS_TEMA.set(b.dataset.t); paint(); };
    tb.onclick = e => { const b = e.target.closest('button'); if (b) pick(b); };
    tb.onkeydown = e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const b = bs[(bs.indexOf(document.activeElement) + d + 3) % 3]; pick(b); b.focus(); };
    paint();
  }

  // ---------- 3. Versiune nouă (doar în aplicația Android instalată din fișier) ----------
  const newer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
  async function checkUpdate() {
    const box = $('hUpd'); if (!box || !NATIVE || Capacitor.getPlatform() !== 'android' || window.BIGOS_STORE) return;
    try {
      const r = await fetch(CFG.webUrl + 'descarca/app.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return;
      const j = await r.json();
      if (!/^\d+\.\d+\.\d+$/.test(j.version) || !newer(j.version, window.BIGOS_VERSION) || LS.get('bigos-upd-x') === j.version) { box.innerHTML = ''; return; }
      box.innerHTML = `<section class="hnt"><div><b>Versiune nouă</b>Ai ${esc(window.BIGOS_VERSION)}, a apărut ${esc(j.version)}.</div><button class="pill r" id="updGo">Descarcă</button><button class="hx" id="updX" aria-label="Ascunde">×</button></section>`;
      $('updGo').onclick = () => { const url = CFG.webUrl + 'descarca/BIGOS-BURGERS.apk?v=' + j.version; const B = Capacitor.Plugins.Browser; if (B) B.open({ url }); else open(url, '_blank'); };
      $('updX').onclick = () => { LS.set('bigos-upd-x', j.version); box.innerHTML = ''; };
    } catch (e) { /* fără internet: verificăm data viitoare */ }
  }
  setTimeout(checkUpdate, 2500);

  // ---------- 4. Baza de date nouă: setări + meniul publicat din panou ----------
  const rest = (path, o) => fetch(CFG.supabaseUrl + '/rest/v1/' + path, Object.assign({ headers: { apikey: CFG.supabaseKey, 'Content-Type': 'application/json' } }, o));
  let SET = LS.get('bigos-set', null), touched = false;
  addEventListener('pointerdown', () => { touched = true; }, { once: true, capture: true });
  async function loadContent() {
    if (!CFG.supabaseUrl) return;
    const miss = LS.get('bigos-db-miss', 0); if (!SET && Date.now() - miss < 3 * 36e5) return; // baza încă nu e actualizată: nu întrebăm la fiecare pornire
    try {
      const r = await rest('app_settings?select=key,val');
      if (!r.ok) { if (r.status === 404) { LS.set('bigos-db-miss', Date.now()); SET = null; localStorage.removeItem('bigos-set'); } return; }
      SET = Object.fromEntries((await r.json()).map(x => [x.key, +x.val])); LS.set('bigos-set', SET); extras();
      const have = LS.get('bigos-content', null);
      const h = await rest('app_content?key=eq.menu&select=updated_at'); if (!h.ok) return;
      const row = (await h.json())[0];
      if (!row) { if (have) { localStorage.removeItem('bigos-content'); refresh(); } return; }
      if (have && have.u === row.updated_at) return;
      const d = await rest('app_content?key=eq.menu&select=data,updated_at'); if (!d.ok) return;
      const n = (await d.json())[0]; if (!n || !BIGOS_CONTENT.clean(n.data)) return;
      LS.set('bigos-content', { u: n.updated_at, data: n.data }); refresh();
    } catch (e) { /* fără internet */ }
  }
  // meniu nou: reîncărcăm imediat dacă n-ai apucat să faci nimic, altfel când pui telefonul jos
  function refresh() {
    if (!touched && !openOv()) { location.reload(); return; }
    document.addEventListener('visibilitychange', function f() { if (document.hidden && !openOv()) { document.removeEventListener('visibilitychange', f); location.reload(); } });
  }
  setTimeout(loadContent, 600);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { loadContent(); checkUpdate(); } });

  // ---------- 5. În „Contul meu”: cardul de client, invitația, ziua de naștere ----------
  const MON = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
  const rpc = async (f, a) => { const r = await A().sb.rpc(f, a); if (r.error) throw r.error; return r.data; };
  const net = 'Nu a mers. Verifică internetul și încearcă din nou.';
  async function profile() {
    const box = $('aPlus'); if (!box || !SET || !verified()) return;
    const p = A().prof, lei = SET.puncte_leu > 0, fr = SET.puncte_prieten > 0; let h = '';
    if ((lei || fr) && !p.member_code) { try { const c = await rpc('ensure_member'); A().set({ member_code: c }); return profile(); } catch (e) { return; } }
    if (lei) h += `<section><h3>Cardul meu BIGOS</h3><p>Arată-l la casă când plătești: primești ${SET.puncte_leu < 1 ? 'un punct la fiecare ' + String(+(1 / SET.puncte_leu).toFixed(2)).replace('.', ',') + ' lei' : (SET.puncte_leu === 1 ? 'un punct' : String(SET.puncte_leu).replace('.', ',') + ' puncte') + ' la fiecare leu'}.</p><div class="qr" aria-hidden="true">${window.BIGOS_QR ? BIGOS_QR('BIGOS:M:' + p.member_code, { size: 180 }) : ''}</div><span class="mc">${esc(p.member_code)}</span></section>`;
    if (fr) h += `<section><h3>Invită un prieten</h3><p>Prietenul îți scrie codul în contul lui nou. După prima lui vizită la BIGOS primiți fiecare ${SET.puncte_prieten} de puncte.</p>${lei ? '' : `<span class="mc">${esc(p.member_code)}</span>`}<button class="pill y" id="invS" style="width:100%;margin-top:8px">Trimite invitația</button>` +
      (!p.referred_by && Date.now() - Date.parse(p.created_at) < 14 * 864e5 ? `<p style="margin-top:14px"><label for="invC">Ai primit un cod de la un prieten?</label></p><div class="rw"><input id="invC" maxlength="8" autocapitalize="characters" autocomplete="off" placeholder="Codul lui"><button class="pill o" id="invG">Folosește</button></div>` : '') + '</section>';
    h += p.bday ? `<section><h3>Ziua ta: ${+p.bday.slice(3)} ${MON[+p.bday.slice(0, 2) - 1]}</h3><p style="margin:0">În săptămâna aceea primești pe Acasă un cod cu 20% reducere la un produs.</p></section>`
      : `<section><h3>Când e ziua ta?</h3><p>În săptămâna aceea primești un cod cu 20% reducere la un produs. Data nu se mai poate schimba după ce o salvezi.</p><div class="rw"><select id="bdD" aria-label="Ziua"><option value="">Ziua</option>${Array.from({ length: 31 }, (_, i) => `<option>${i + 1}</option>`).join('')}</select><select id="bdM" aria-label="Luna"><option value="">Luna</option>${MON.map((m, i) => `<option value="${i + 1}">${m}</option>`).join('')}</select><button class="pill y" id="bdG">Salvează</button></div></section>`;
    box.innerHTML = h;
    if ($('invS')) $('invS').onclick = async () => {
      const text = `Hai în aplicația BIGOS! Fă-ți cont și scrie codul meu: ${p.member_code}. După prima ta vizită primim amândoi puncte. ${CFG.webUrl}`;
      try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('Invitația e copiată'); } } catch (e) { if (e.name !== 'AbortError') toast('Codul tău: ' + p.member_code); }
    };
    if ($('invG')) $('invG').onclick = async e => {
      const c = $('invC').value.trim(); if (!c) return; e.target.disabled = true;
      try { const r = await rpc('use_invite', { v_code: c }); toast({ ok: 'Cod salvat. Vă așteptăm la BIGOS!', not_found: 'Codul nu există', self: 'Nu poți folosi codul acesta', already: 'Ai folosit deja un cod', too_old: 'Codul merge doar la conturi noi' }[r] || 'Nu a mers'); if (r === 'ok') { await A().reload(); profile(); } } catch (x) { toast(net); }
      e.target.disabled = false;
    };
    if ($('bdG')) $('bdG').onclick = async e => {
      const d = +$('bdD').value, m = +$('bdM').value; if (!d || !m) { toast('Alege ziua și luna'); return; } e.target.disabled = true;
      try { const r = await rpc('set_birthday', { d, m }); toast({ ok: 'Am notat ziua ta', bad_date: 'Data nu există', already: 'Ziua e deja salvată' }[r] || 'Nu a mers'); if (r !== 'bad_date') { await A().reload(); profile(); } } catch (x) { toast(net); }
      e.target.disabled = false;
    };
  }
  addEventListener('bigos:acct', () => { profile(); });

  // ---------- 6. Pe Acasă: cadoul de ziua ta și „Cum a fost?” (doar când e cazul) ----------
  const bdayOpen = p => { if (!p.bday || !p.bday_at || Date.now() - Date.parse(p.bday_at) < 7 * 864e5) return false; const t = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Bucharest' })); t.setHours(0, 0, 0, 0);
    return [0, -1].some(k => { const y = t.getFullYear() + k, leap = new Date(y, 1, 29).getMonth() === 1; const b = p.bday === '02-29' && !leap ? new Date(y, 1, 28) : new Date(y, +p.bday.slice(0, 2) - 1, +p.bday.slice(3)); const d = Math.round((t - b) / 864e5); return d >= 0 && d <= 6; }); };
  function gift() {
    const el = $('hGift'); if (!el) return; const p = A().prof, cs = window.BIGOS_REWARDS ? BIGOS_REWARDS.codes() : [];
    if (!SET || !verified() || !bdayOpen(p) || LS.get('bigos-bday-x', 0) > Date.now() - 200 * 864e5 || cs.some(c => c.kind === 'birthday' && Date.now() - Date.parse(c.created_at) < 300 * 864e5)) { el.innerHTML = ''; return; }
    if (el.firstChild) return;
    el.innerHTML = '<section class="hnt gift"><div><b>La mulți ani!</b>Ai 20% reducere la un produs. Codul e valabil 48 de ore de când îl iei.</div><button class="pill r" id="bdGo">Ia codul</button></section>';
    $('bdGo').onclick = async e => { e.target.disabled = true;
      try { const r = await rpc('claim_birthday'); if (r.ok || r.reason === 'already') LS.set('bigos-bday-x', Date.now()); el.innerHTML = ''; await BIGOS_REWARDS.load(); if (r.ok) BIGOS_REWARDS.full(r.code); else toast(r.reason === 'already' ? 'Ai luat deja codul anul acesta' : 'Cadoul nu e disponibil acum'); }
      catch (x) { toast(net); e.target.disabled = false; } };
  }
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.85 5.95 6.55.85-4.8 4.55 1.2 6.5L12 17.3l-5.8 3.15 1.2-6.5-4.8-4.55 6.55-.85z"/></svg>';
  function ask() {
    const el = $('hAsk'); if (!el || el.firstChild) return; if (!SET || !verified() || !window.BIGOS_REWARDS) return;
    const done = LS.get('bigos-fb-x', []), c = BIGOS_REWARDS.codes().find(v => v.redeemed_at && Date.now() - Date.parse(v.redeemed_at) < 5 * 864e5 && Date.now() - Date.parse(v.redeemed_at) > 20 * 6e4 && !done.includes(v.code));
    if (!c) return; let n = 0; const fin = () => { LS.set('bigos-fb-x', [...done, c.code].slice(-40)); el.innerHTML = ''; };
    el.innerHTML = `<section class="hnt col"><div style="display:flex"><div style="flex:1"><b>Cum a fost la BIGOS?</b>${esc(c.prize)}</div><button class="hx" id="fbX" aria-label="Ascunde">×</button></div><div class="strs" role="group" aria-label="Nota ta">${[1, 2, 3, 4, 5].map(i => `<button data-s="${i}" aria-label="${i === 1 ? 'o stea' : i + ' stele'}" aria-pressed="false">${STAR}</button>`).join('')}</div><div id="fbM" hidden><textarea id="fbT" maxlength="500" placeholder="Vrei să ne spui mai mult? (opțional)" aria-label="Părerea ta"></textarea><button class="pill r" id="fbG" style="width:100%;margin-top:8px">Trimite</button></div></section>`;
    $('fbX').onclick = fin;
    el.querySelector('.strs').onclick = e => { const b = e.target.closest('button'); if (!b) return; n = +b.dataset.s; el.querySelectorAll('.strs button').forEach(x => { x.classList.toggle('on', +x.dataset.s <= n); x.setAttribute('aria-pressed', +x.dataset.s === n); }); $('fbM').hidden = false; };
    $('fbG').onclick = async e => { e.target.disabled = true; try { await rpc('send_feedback', { v_code: c.code, v_stars: n, v_txt: $('fbT').value }); fin(); toast('Mulțumim! Părerea ta a ajuns la noi.'); } catch (x) { toast(net); e.target.disabled = false; } };
  }
  function extras() { gift(); ask(); if ($('acct') && !$('acct').hidden) profile(); }
  addEventListener('bigos:codes', extras); addEventListener('bigos:account', () => { if (!verified()) { $('hGift').innerHTML = ''; $('hAsk').innerHTML = ''; } setTimeout(extras, 50); tycoon(); });

  // ---------- 7. BIGOS Tycoon salvat în cont ----------
  let twBusy = false, twAsk = false;
  const T = 'bigos-tycoon', TS = 'bigos-tycoon-sync';
  async function tycoon() {
    if (!SET || !verified() || twBusy || twAsk) return; twBusy = true;
    try {
      const uid = A().user.id, sb = A().sb, mark = ts => LS.set(TS, { uid, ts });
      const loc = LS.get(T, null), lts = loc ? +loc.seen || 0 : 0, st = LS.get(TS, null), mine = st && st.uid === uid ? st.ts : null;
      if (mine !== null && loc && lts === mine && Date.now() - (tycoon.at || 0) < 6e4) return;
      const { data, error } = await sb.from('tycoon_saves').select('data,ts').eq('user_id', uid).maybeSingle(); if (error) return; tycoon.at = Date.now();
      const up = async () => { const r = await sb.from('tycoon_saves').upsert({ user_id: uid, data: loc, ts: lts, updated_at: new Date().toISOString() }); if (!r.error) mark(lts); };
      const down = () => { LS.set(T, data.data); mark(+data.ts); };
      if (!data) { if (loc) await up(); return; }
      if (!loc) { down(); return; }
      if (+data.ts === lts) { mark(lts); return; }
      if (mine !== null) { const lNew = lts !== mine, cNew = +data.ts !== mine; if (lNew && !cNew) { await up(); return; } if (cNew && !lNew) { down(); return; } if (!cNew) return; }
      twAsk = true; pick(loc, data.data, up, down);
    } catch (e) { /* data viitoare */ } finally { twBusy = false; }
  }
  // două jocuri diferite (telefon și cont): clientul alege, nimic nu se pierde pe ascuns
  function pick(a, b, up, down) {
    const info = s => `${Math.round(+s.money || 0).toLocaleString('ro-RO')} bani · jucat ultima dată pe ${new Date(+s.seen || Date.now()).toLocaleDateString('ro-RO', { day: 'numeric', month: 'long' })}`;
    const d = document.createElement('div'); d.id = 'twPick'; d.className = 'sheet tws'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'twH');
    d.innerHTML = `<div><h2 id="twH">Ai două jocuri BIGOS Tycoon</h2><p>Unul e pe telefon, altul în cont. Cu care continui? Celălalt se șterge.</p><div style="display:grid;gap:12px"><button class="pill r" id="twA" style="height:auto;padding:12px;display:grid">Cel de pe telefon<small style="font:700 13px Nunito;text-transform:none">${esc(info(a))}</small></button><button class="pill y" id="twB" style="height:auto;padding:12px;display:grid">Cel din cont<small style="font:700 13px Nunito;text-transform:none">${esc(info(b))}</small></button><button class="pill o" id="twC">Aleg mai târziu</button></div></div>`;
    document.body.appendChild(d); $('twA').focus();
    const end = () => { d.hidden = true; d.remove(); sync(); };
    $('twA').onclick = async () => { end(); await up(); twAsk = false; toast('Am păstrat jocul de pe telefon'); };
    $('twB').onclick = () => { down(); end(); twAsk = false; toast('Am pus jocul din cont'); };
    $('twC').onclick = end;
  }
  addEventListener('pageshow', () => setTimeout(tycoon, 1500));

  // ---------- 8. Statistici și erori, fără date personale ----------
  let evs = new Set();
  const hit = e => { evs.add(e); };
  const send = (f, body) => { if (!SET) return; try { rest('rpc/' + f, { method: 'POST', body: JSON.stringify(body), keepalive: true }).catch(() => {}); } catch (e) {} };
  const day = new Date().toLocaleDateString('en-CA');
  hit('deschis'); if (LS.get('bigos-day') !== day) { hit('deschis_nou'); LS.set('bigos-day', day); }
  const flush = () => { if (evs.size && SET) { send('hit', { evs: [...evs] }); evs = new Set(); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); }); addEventListener('pagehide', flush);
  document.addEventListener('click', e => {
    const g = e.target.closest('a[href^="games/"]'); if (g) { const m = g.getAttribute('href').match(/games\/(\w+)/); if (m) hit(m[1]); }
    const o = e.target.closest('[data-open]'); if (o) hit(o.dataset.open);
    if (e.target.closest('a[href^="tel:"]')) hit('suna'); if (e.target.closest('.hl,.hi,.rloc')) hit('harta');
    const v = e.target.closest('[data-go]'); if (v && v.dataset.go !== 'acasa') hit(v.dataset.go);
  }, true);
  ['prod:produs', 'lst:lista', 'acct:cont'].forEach(x => { const [id, ev] = x.split(':'); new MutationObserver(() => { if (!$(id).hidden) hit(ev); }).observe($(id), { attributes: true, attributeFilter: ['hidden'] }); });
  let sent = 0;
  const bad = m => { if (sent++ < 5) send('log_error', { m: String(m).replace(/https?:\/\/\S+/g, u => u.split(/[?#]/)[0]).slice(0, 300), pg: viewNow(), vr: window.BIGOS_VERSION }); };
  addEventListener('error', e => { if (e.message) bad(e.message + ' @' + String(e.filename || '').split('/').pop().split('?')[0] + ':' + e.lineno); });
  addEventListener('unhandledrejection', e => { const m = e.reason && e.reason.message; if (m && !/fetch|network|abort/i.test(m)) bad('promise: ' + m); });
})();
