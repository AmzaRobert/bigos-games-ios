// Conturi Bigos Burgers: Google sau email, cod de verificare pe mail la prima logare,
// profil (nume, poză, telefon), puncte și listă sincronizate în cont.
(() => {
  const $ = i => document.getElementById(i);
  const CFG = window.BIGOS_CFG || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const H = () => window.BIGOS_HOOKS || {};
  const toast = m => { const t = $('toast'); if (!t) return; t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2200); };
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };

  const CAP = window.Capacitor;
  const NATIVE = !!(CAP && CAP.isNativePlatform && CAP.isNativePlatform());
  const DESK = !!window.bigosDesk;
  const APP_REDIRECT = (CFG.appScheme || 'ro.bigos.gameshub') + '://auth';
  const WEB_REDIRECT = location.protocol.startsWith('http') ? location.origin + location.pathname : (CFG.webUrl || '');
  const READY = !!(CFG.supabaseUrl && CFG.supabaseKey && window.supabase);

  let sb = null, user = null, prof = null, view = 'start', email = '', busy = false, cool = 0, coolT = null, err = '';
  if (READY) {
    sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, {
      auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: !NATIVE && !DESK, storageKey: 'bigos-auth' }
    });
  }

  // ---------- mesaje de eroare în română ----------
  function ro(e) {
    const m = String((e && (e.message || e.error_description)) || e || '');
    if (/security purposes|rate limit|too many/i.test(m)) return 'Ai cerut prea multe coduri. Așteaptă puțin și încearcă din nou.';
    if (/expired|invalid.*(otp|token)|token.*(invalid|expired)/i.test(m)) return 'Cod greșit sau expirat. Verifică mailul sau cere alt cod.';
    if (/provider is not enabled|unsupported provider/i.test(m)) return 'Logarea cu Google nu e activă încă.';
    if (/signups not allowed|user not found/i.test(m)) return 'Nu există cont pentru acest email.';
    if (/email.*invalid|invalid.*email|unable to validate email/i.test(m)) return 'Adresa de email nu pare corectă.';
    if (/network|fetch|failed to fetch/i.test(m)) return 'Nu e conexiune la internet. Încearcă din nou.';
    return 'A apărut o eroare. Încearcă din nou.';
  }

  // ---------- sincronizare puncte și listă ----------
  const KEYS = ['games', 'X', 'O', 'cpu', 'D', 'fb', 'fbg', 'xn', 'pX', 'pO'];
  const z = () => ({ games: 0, X: 0, O: 0, cpu: 0, D: 0, fb: 0, fbg: 0, xn: 0, pX: 0, pO: 0, fbBest: 0 });
  const num = o => { const r = z(); KEYS.concat('fbBest').forEach(k => r[k] = Math.max(0, +((o || {})[k]) || 0)); return r; };
  let syncing = null;
  // soldul de pe server: cheltuit, câștigat și corecția plafonului zilnic (adj; lipsește în baza veche)
  const setSlot = r => { if (r) LS.set('bigos-slot', Object.assign({}, LS.get('bigos-slot', {}), { spent: r.spent || 0, won: r.won || 0, adj: r.adj || 0 })); };
  function syncStats() { if (!user || !prof) return Promise.resolve(true); return syncing || (syncing = doSync().finally(() => { syncing = null; })); }
  async function doSync() {
    let good = false;
    try {
      const { data, error } = await sb.from('profiles').select('*').eq('id', user.id).single();
      if (error) throw error;
      let row = data;
      const cloud = num(data.stats), local = num(LS.get('bigos-stats', {}));
      const base = num(LS.get('bigos-sync-base-' + user.id, {}));
      const out = z(); KEYS.forEach(k => out[k] = cloud[k] + Math.max(0, local[k] - base[k]));
      out.fbBest = Math.max(cloud.fbBest, local.fbBest);
      if (KEYS.concat('fbBest').some(k => out[k] !== cloud[k])) {
        const r = await sb.from('profiles').update({ stats: out, updated_at: new Date().toISOString() }).eq('id', user.id).select('*').single(); if (r.error) throw r.error;
        row = r.data || row;
        if ((row.adj || 0) < (data.adj || 0)) toast('Ai atins limita de puncte din jocuri pentru azi');
      }
      LS.set('bigos-stats', Object.assign(LS.get('bigos-stats', {}), out));
      LS.set('bigos-sync-base-' + user.id, out);
      prof = Object.assign({}, prof, row, { stats: out }); setSlot(row);
      if (H().stats) H().stats();
      good = true;
    } catch (e) { /* încercăm la următoarea deschidere */ }
    return good;
  }
  async function pullList() {
    if (!user || !prof) return;
    const lts = +LS.get('bigos-lista-ts', 0) || 0, cts = +prof.list_ts || 0;
    const local = LS.get('bigos-lista', []);
    if (cts > lts || (!local.length && (prof.list || []).length)) {
      LS.set('bigos-lista', prof.list || []); LS.set('bigos-lista-ts', cts);
      if (H().reloadList) H().reloadList();
    } else if (lts > cts) pushList();
  }
  let pushT = null;
  function pushList() {
    if (!user || !prof) return;
    clearTimeout(pushT);
    pushT = setTimeout(async () => {
      const list = LS.get('bigos-lista', []), ts = +LS.get('bigos-lista-ts', Date.now()) || Date.now();
      const r = await sb.from('profiles').update({ list, list_ts: ts, updated_at: new Date().toISOString() }).eq('id', user.id);
      if (!r.error) { prof.list = list; prof.list_ts = ts; }
    }, 800);
  }
  addEventListener('bigos:list', pushList);
  addEventListener('focus', () => syncStats());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncStats(); });

  // ---------- profil ----------
  async function loadProfile() {
    if (!user) { prof = null; return; }
    let { data } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
    if (!data) { await new Promise(r => setTimeout(r, 900)); ({ data } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle()); }
    prof = data || null;
    setSlot(prof);
  }
  async function onUser(u, fresh) {
    user = u || null;
    if (!user) { prof = null; paint(); return; }
    await loadProfile();
    if (prof && prof.verified) { await syncStats(); await pullList(); }
    paint();
    if (fresh && prof && !prof.verified) { openA('verify'); }
    else if (fresh && prof && prof.verified && !$('acct').hidden) { view = 'profile'; render(); }
  }

  // ---------- autentificare ----------
  async function google(provider) {
    err = ''; busy = true; render();
    try {
      if (NATIVE || DESK) {
        const { data, error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo: APP_REDIRECT, skipBrowserRedirect: true, queryParams: provider === 'google' ? { prompt: 'select_account' } : {} } });
        if (error) throw error;
        if (NATIVE && CAP.Plugins.Browser) await CAP.Plugins.Browser.open({ url: data.url });
        else window.open(data.url, '_blank');
        busy = false; view = 'wait'; render();
      } else {
        const { error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo: WEB_REDIRECT, queryParams: provider === 'google' ? { prompt: 'select_account' } : {} } });
        if (error) throw error;
      }
    } catch (e) { busy = false; err = ro(e); render(); }
  }
  async function handleUrl(url) {
    if (!url || url.indexOf('://auth') < 0) return;
    try {
      if (NATIVE && CAP.Plugins.Browser) CAP.Plugins.Browser.close().catch(() => {});
      const u = new URL(url.replace(/^[a-z0-9.+-]+:\/\//i, 'https://x/'));
      const code = u.searchParams.get('code');
      const e = u.searchParams.get('error_description');
      if (e) throw new Error(e);
      if (code) { const { error } = await sb.auth.exchangeCodeForSession(code); if (error) throw error; }
    } catch (e) { err = ro(e); view = 'start'; openA('start'); }
  }
  async function sendCode(addr, create) {
    err = ''; busy = true; render();
    try {
      const { error } = await sb.auth.signInWithOtp({ email: addr, options: { shouldCreateUser: create } });
      if (error) throw error;
      email = addr; view = 'code'; startCool(); toast('Ți-am trimis codul pe mail');
    } catch (e) { err = ro(e); }
    busy = false; render();
    const c = $('aCode'); if (c) c.focus();
  }
  async function verifyCode(code) {
    err = ''; busy = true; render();
    try {
      const { data, error } = await sb.auth.verifyOtp({ email, token: code, type: 'email' });
      if (error) throw error;
      await sb.rpc('mark_verified');
      user = data.user || user; await loadProfile();
      if (prof) prof.verified = true;
      await syncStats(); await pullList();
      view = 'profile'; toast('Cont verificat. Bine ai venit!');
    } catch (e) { err = ro(e); }
    busy = false; render(); paint();
  }
  function startCool() { cool = 60; clearInterval(coolT); coolT = setInterval(() => { cool--; const b = $('aResend'); if (b) { b.disabled = cool > 0; b.textContent = cool > 0 ? `Retrimite codul (${cool}s)` : 'Retrimite codul'; } if (cool <= 0) clearInterval(coolT); }, 1000); }
  // ștergerea contului din aplicație (cerută de App Store și Google Play)
  async function deleteAccount() {
    if (busy || !user) return;
    busy = true; err = ''; render();
    try {
      await sb.storage.from('avatars').remove([user.id + '/avatar.jpg']).catch(() => {});
      const r = await sb.rpc('delete_my_account');
      if (r.error) throw r.error;
      busy = false; view = 'start';
      await logout();
      toast('Contul a fost șters');
    } catch (e) { busy = false; err = 'Nu am putut șterge contul. Verifică internetul și încearcă din nou.'; render(); }
  }
  // la ieșire salvăm întâi punctele în cont; dacă nu merge, clientul alege
  async function askLogout() {
    if (busy) return; busy = true; err = ''; render();
    const good = !prof || !prof.verified || await Promise.race([syncStats(), new Promise(r => setTimeout(() => r(false), 8000))]);
    busy = false; if (good) return logout();
    view = 'out'; render();
  }
  async function logout() {
    const id = user && user.id;
    await sb.auth.signOut().catch(() => {});
    ['bigos-stats', 'bigos-xo', 'bigos-lista', 'bigos-lista-ts', 'bigos-flappy-best', 'bigos-slot', 'bigos-slot-pend', 'bigos-codes-cache'].forEach(LS.del);
    if (id) LS.del('bigos-sync-base-' + id);
    user = null; prof = null;
    if (H().stats) H().stats(); if (H().reloadList) H().reloadList();
    closeA(); paint(); toast('Te-ai deconectat');
  }
  async function saveProfile(f) {
    err = ''; busy = true; render();
    try {
      const name = f.name.value.trim().slice(0, 60), phone = f.phone.value.replace(/[^\d+ ]/g, '').trim().slice(0, 20);
      const r = await sb.from('profiles').update({ name, phone, updated_at: new Date().toISOString() }).eq('id', user.id);
      if (r.error) throw r.error;
      prof.name = name; prof.phone = phone; toast('Profil salvat');
    } catch (e) { err = ro(e); }
    busy = false; render(); paint();
  }
  async function uploadAvatar(file) {
    if (!file) return;
    busy = true; render();
    try {
      const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(file); });
      const S = 320, c = document.createElement('canvas'); c.width = c.height = S;
      const m = Math.min(img.width, img.height), x = c.getContext('2d');
      x.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, S, S);
      const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .86));
      const path = user.id + '/avatar.jpg';
      const up = await sb.storage.from('avatars').upload(path, blob, { upsert: true, contentType: 'image/jpeg' });
      if (up.error) throw up.error;
      const url = sb.storage.from('avatars').getPublicUrl(path).data.publicUrl + '?v=' + Date.now();
      const r = await sb.from('profiles').update({ avatar_url: url }).eq('id', user.id);
      if (r.error) throw r.error;
      prof.avatar_url = url; toast('Poza a fost schimbată');
    } catch (e) { err = ro(e); }
    busy = false; render(); paint();
  }

  // ---------- interfață ----------
  const G_ICON = '<svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
  const X_BTN = '<button class="back" id="aX" aria-label="Închide"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
  const pts = s => { s = num(s); return Math.max(0, s.games * 10 + (s.X + s.O) * 5 + s.fb * 2 + ((prof && prof.adj) || 0) - ((prof && prof.spent) || 0) + ((prof && prof.won) || 0)); };
  const initial = () => esc(((prof && prof.name) || (user && user.email) || '?').trim().charAt(0).toUpperCase());
  const av = (cls) => prof && prof.avatar_url ? `<img class="${cls}" src="${esc(prof.avatar_url)}" alt="" referrerpolicy="no-referrer">` : `<span class="${cls} ini">${initial()}</span>`;

  function render() {
    const box = $('acctIn'); if (!box) return;
    const E = err ? `<p class="aerr" role="alert">${esc(err)}</p>` : '';
    const dis = busy ? ' disabled' : '';
    let h = '';
    if (!READY) {
      h = `<div class="lh"><h2>Contul meu</h2>${X_BTN}</div><div class="apad"><div class="ahero"><img src="assets/logo.png" alt=""><p>Conturile BIGOS se activează în curând. Până atunci, punctele și lista rămân salvate pe acest telefon.</p></div></div>`;
    } else if (user && prof && prof.verified && view !== 'code' && view !== 'del' && view !== 'out') {
      h = `<div class="lh"><h2>Contul meu</h2>${X_BTN}</div><div class="apad">
        <div class="aprof"><label class="aav" title="Schimbă poza">${av('aimg')}<input type="file" accept="image/*" id="aFile" hidden><span class="acam"><svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg></span></label>
        <div><b>${esc(prof.name || 'Fan BIGOS')}</b><small>${esc(user.email || '')}</small><span class="aok">✓ Email verificat</span></div></div>
        <div class="astat"><div><b>${pts(prof.stats)}</b><span>puncte BIGOS</span></div><div><b>${(prof.list || []).reduce((s, r) => s + (r.q || 0), 0)}</b><span>produse în listă</span></div></div>
        <form id="aForm" class="aform"><label>Nume<input name="name" maxlength="60" autocomplete="name" value="${esc(prof.name || '')}" placeholder="Cum te strigăm?"></label>
        <label>Telefon<input name="phone" type="tel" maxlength="20" autocomplete="tel" inputmode="tel" value="${esc(prof.phone || '')}" placeholder="07xx xxx xxx"></label>
        ${E}<button class="pill r"${dis}>${busy ? 'Se salvează…' : 'Salvează profilul'}</button></form>
        <div class="apx" id="aPlus"></div>
        <button class="pill o" id="aOut"${dis}>Deconectează-te</button>
        <p class="anote">Punctele și lista ta sunt salvate în cont și apar pe orice telefon sau calculator pe care intri.</p>
        <button class="alink adel" id="aDel">Șterge contul</button></div>`;
    } else if (user && view === 'out') {
      h = `<div class="lh"><h2>Deconectare</h2>${X_BTN}</div><div class="apad">
        <p class="atxt"><b>Nu am putut salva ultimele puncte în cont.</b> Verifică internetul. Dacă ieși acum, punctele câștigate de la ultima salvare se pierd.</p>
        <button class="pill r" id="aOut2"${dis}>${busy ? 'Se salvează…' : 'Încearcă din nou'}</button>
        <button class="pill o" id="aOut3">Ies oricum</button><button class="alink" id="aBack2">Rămân în cont</button></div>`;
    } else if (user && view === 'del') {
      h = `<div class="lh"><h2>Șterge contul</h2>${X_BTN}</div><div class="apad">
        <p class="atxt"><b>Ștergerea e definitivă.</b> Se șterg contul, profilul, poza, punctele, lista de produse și toate codurile tale (inclusiv cele nefolosite). Nu le mai putem recupera.</p>
        ${E}<button class="pill r" id="aDelGo"${dis}>${busy ? 'Se șterge…' : 'Da, șterge-mi contul'}</button>
        <button class="pill o" id="aBack2">Renunț</button></div>`;
    } else if (user && prof && !prof.verified && view !== 'code') {
      email = user.email || email;
      h = `<div class="lh"><h2>Verifică emailul</h2>${X_BTN}</div><div class="apad">
        <div class="ahero">${av('aimg')}<p>La prima logare îți trimitem un <b>cod de verificare</b> pe <b>${esc(email)}</b>. Îl introduci și contul e gata.</p></div>
        ${E}<button class="pill r" id="aSendV"${dis}>${busy ? 'Se trimite…' : 'Trimite codul pe mail'}</button>
        <button class="pill o" id="aOut">Folosește alt cont</button></div>`;
    } else if (view === 'code') {
      h = `<div class="lh"><h2>Codul din mail</h2>${X_BTN}</div><div class="apad">
        <p class="atxt">Am trimis un cod pe <b>${esc(email)}</b>. Uită-te și în Spam sau Promoții.</p>
        <form id="aCodeF" class="aform"><input id="aCode" class="acode" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]*" maxlength="8" placeholder="••••••" aria-label="Codul din mail">
        ${E}<button class="pill r"${dis}>${busy ? 'Se verifică…' : 'Verifică codul'}</button></form>
        <button class="pill o" id="aResend" ${cool > 0 ? 'disabled' : ''}>${cool > 0 ? `Retrimite codul (${cool}s)` : 'Retrimite codul'}</button>
        <button class="alink" id="aBack">Schimbă adresa de email</button></div>`;
    } else if (view === 'wait') {
      h = `<div class="lh"><h2>Contul meu</h2>${X_BTN}</div><div class="apad"><div class="ahero"><img src="assets/logo.png" alt=""><p>Termină logarea cu Google în fereastra care s-a deschis. Te întorci automat aici.</p></div>${E}<button class="alink" id="aBack">Înapoi</button></div>`;
    } else {
      h = `<div class="lh"><h2>Contul meu</h2>${X_BTN}</div><div class="apad">
        <div class="ahero"><img src="assets/logo.png" alt=""><p><b>Fă-ți cont BIGOS.</b> Îți păstrezi punctele și lista de produse pe orice telefon. Zâmbește, Bigos te iubește!</p></div>
        ${CFG.google ? `<button class="pill gbtn" id="aG"${dis}>${G_ICON}<span>Continuă cu Google</span></button>
        ${CFG.apple ? `<button class="pill o" id="aAp"${dis}>Continuă cu Apple</button>` : ''}<div class="aor"><span>sau cu emailul</span></div>` : ''}
        <form id="aMail" class="aform"><input name="email" type="email" required autocomplete="email" inputmode="email" placeholder="adresa@email.com" value="${esc(email)}" aria-label="Email">
        ${E}<button class="pill y"${dis}>${busy ? 'Se trimite…' : 'Trimite-mi codul'}</button></form>
        <p class="anote">Nu ai nevoie de parolă: îți trimitem un cod pe mail de fiecare dată când intri de pe un dispozitiv nou.</p>
        <p class="anote">Când îți faci cont, accepți <a href="terms.html">Termenii</a> și <a href="privacy.html">Politica de confidențialitate</a>.</p></div>`;
    }
    box.innerHTML = h;
    const on = (id, ev, fn) => { const e = $(id); if (e) e[ev] = fn; };
    on('aX', 'onclick', closeA);
    on('aG', 'onclick', () => google('google')); on('aAp', 'onclick', () => google('apple'));
    on('aMail', 'onsubmit', e => { e.preventDefault(); const v = e.target.email.value.trim().toLowerCase(); if (v) sendCode(v, true); });
    on('aSendV', 'onclick', () => sendCode(email, false));
    on('aCodeF', 'onsubmit', e => { e.preventDefault(); const v = $('aCode').value.replace(/\D/g, ''); if (v.length >= 6) verifyCode(v); else { err = 'Codul are cel puțin 6 cifre.'; render(); } });
    on('aCode', 'oninput', e => { e.target.value = e.target.value.replace(/\D/g, ''); });
    on('aResend', 'onclick', () => sendCode(email, !(user && prof)));
    on('aBack', 'onclick', () => { err = ''; view = 'start'; render(); });
    on('aOut', 'onclick', askLogout); on('aOut2', 'onclick', askLogout); on('aOut3', 'onclick', logout);
    dispatchEvent(new Event('bigos:acct'));
    on('aDel', 'onclick', () => { err = ''; view = 'del'; render(); });
    on('aBack2', 'onclick', () => { err = ''; view = 'start'; render(); });
    on('aDelGo', 'onclick', deleteAccount);
    on('aForm', 'onsubmit', e => { e.preventDefault(); saveProfile(e.target); });
    on('aFile', 'onchange', e => uploadAvatar(e.target.files[0]));
  }
  function openA(v) { if (v) view = v; err = err && v === 'start' ? err : ''; render(); $('acct').hidden = false; document.body.style.overflow = 'hidden'; }
  function closeA() { $('acct').hidden = true; document.body.style.overflow = ''; if (view !== 'code') view = 'start'; }
  $('acct').onclick = e => { if (e.target.id === 'acct') closeA(); };

  // card în "Mai mult" și banner pe Acasă
  function paint() {
    dispatchEvent(new Event('bigos:account'));
    const card = $('acctCard'), home = $('acctHome');
    const ok = user && prof && prof.verified;
    if (card) card.innerHTML = ok
      ? `<button class="acard" id="acOpen">${av('aimg sm')}<span><b>${esc(prof.name || 'Fan BIGOS')}</b><small>${esc(user.email || '')}</small></span><em>Profil</em></button>`
      : `<button class="acard in" id="acOpen"><span><b>${user ? 'Verifică-ți emailul' : 'Creează cont / Intră'}</b><small>${user ? 'Mai ai un pas: codul din mail' : (CFG.google ? 'Cu Google sau cu emailul' : 'Cu emailul, fără parolă')}</small></span><em>${user ? 'Continuă' : 'Intră'}</em></button>`;
    // salutul stă în „Mai mult” (cererea lui Amza, 26.12); pe Acasă rămâne doar invitația de cont pentru vizitatori
    const hi = $('acctHi');
    if (hi) hi.innerHTML = READY && ok ? `<p class="ahi">Salut, <b>${esc((prof.name || 'fan BIGOS').split(' ')[0])}</b>! Punctele tale sunt în siguranță.</p>` : '';
    if (home && (!READY || ok)) home.innerHTML = '';
    else if (home) home.innerHTML = `<button class="ahome" id="ahOpen"><span><b>Fă-ți cont BIGOS</b> și păstrezi punctele pe orice telefon</span><em>Intră</em></button>`;
    const o = () => openA(user && prof && !prof.verified ? 'verify' : (ok ? 'profile' : 'start'));
    if ($('acOpen')) $('acOpen').onclick = o;
    if ($('ahOpen')) $('ahOpen').onclick = o;
  }

  // ---------- pornire ----------
  paint();
  if (READY) {
    sb.auth.onAuthStateChange((ev, session) => {
      const u = session && session.user;
      if (ev === 'SIGNED_IN' && (!user || user.id !== (u && u.id))) setTimeout(() => onUser(u, true), 0);
      else if (ev === 'SIGNED_OUT') setTimeout(() => onUser(null), 0);
      else if (ev === 'INITIAL_SESSION') setTimeout(() => onUser(u, false), 0);
    });
    if (!NATIVE && !DESK && /[?&](code|error)=/.test(location.search)) {
      setTimeout(() => { const u = new URL(location.href); ['code', 'error', 'error_code', 'error_description', 'state'].forEach(k => u.searchParams.delete(k)); history.replaceState(null, '', u.pathname + u.search + u.hash); }, 1500);
    }
    if (NATIVE && CAP.Plugins.App) {
      CAP.Plugins.App.addListener('appUrlOpen', e => handleUrl(e.url));
      CAP.Plugins.App.getLaunchUrl && CAP.Plugins.App.getLaunchUrl().then(r => r && handleUrl(r.url)).catch(() => {});
    }
    if (DESK) window.bigosDesk.onAuthUrl(handleUrl);
  }
  window.BIGOS_ACCOUNT = { open: () => openA(), get sb() { return sb; }, get user() { return user; }, get prof() { return prof; },
    sync: syncStats, set(o) { prof = Object.assign({}, prof, o); }, async reload() { if (!user) return; await loadProfile(); paint(); if (H().stats) H().stats(); } };
})();
