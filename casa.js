// Casa BIGOS: folosirea codurilor (voucher) și punctele pe bon, cu PIN-ul casei.
// QR: 'BIGOS:V:COD' = cod de ofertă, 'BIGOS:M:CODCLIENT' = cardul clientului.
// Merge și cu baza de date veche (redeem_voucher aruncă 'bad_pin') și cu cea nouă (întoarce ok:false + reason).
(() => {
  const $ = i => document.getElementById(i), C = window.BIGOS_CFG || {};
  const sb = window.supabase && C.supabaseUrl ? window.supabase.createClient(C.supabaseUrl, C.supabaseKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }) : null;
  let mode = 'V', rate = 0, busy = false, unsure = null, hold = 0;
  const SS = { get() { try { return sessionStorage.getItem('bigos-casa-pin') || ''; } catch (e) { return ''; } }, set(v) { try { v ? sessionStorage.setItem('bigos-casa-pin', v) : sessionStorage.removeItem('bigos-casa-pin'); } catch (e) {} } };
  $('pin').value = SS.get();

  const nr = (n, one, many) => n === 1 ? one : n + (n % 100 >= 20 || (n && n % 100 === 0) ? ' de ' : ' ') + many;
  const when = t => new Date(t).toLocaleString('ro-RO', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const clean = (s, n) => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, n);
  const lei = () => { const m = $('lei').value.trim().replace(/\s*lei$/i, '').replace(',', '.'); return /^\d+(\.\d{1,2})?$/.test(m) ? +m : NaN; };
  // QR-ul nostru; acceptă și cititoarele de coduri cu fir, care „tastează” textul (uneori cu alt semn în loc de „:”)
  const parse = t => { const m = /^BIGOS[^A-Z0-9]?(?:(V)[^A-Z0-9]?([A-Z0-9]{6})|(M)[^A-Z0-9]?([A-Z0-9]{8}))$/.exec(String(t).toUpperCase().trim()); return m && { kind: m[1] || m[3], code: m[2] || m[4] }; };

  // ---------- rezultatul mare, verde sau roșu ----------
  const ICO = { ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>', no: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>' };
  function show(ok, t, s) {
    const o = $('out'); o.className = ok ? 'ok' : 'no'; o.innerHTML = `<i>${ok ? ICO.ok : ICO.no}</i><b></b><span></span>`;
    o.children[1].textContent = t; o.children[2].textContent = s || ''; o.children[2].hidden = !s; o.hidden = false;
    scrollTo(0, 0);
    try { navigator.vibrate && navigator.vibrate(ok ? 90 : [180, 90, 180]); } catch (e) {}
  }
  const hide = () => { $('out').hidden = true; };

  // ---------- cele două moduri ----------
  function label() {
    const b = $('go'); if (busy) { b.textContent = 'Se verifică…'; return; }
    if (mode === 'V') { const c = clean($('code').value, 6); b.textContent = c.length === 6 ? 'Folosește codul ' + c : 'Verifică și folosește codul'; }
    else {
      const l = lei(), p = l >= 1 ? Math.floor(+(l * rate).toFixed(4)) : 0;
      $('leiH').textContent = p ? 'Clientul primește ' + nr(p, 'un punct', 'puncte') + '.' : (rate < 1 ? 'Un punct la fiecare ' + String(+(1 / rate).toFixed(2)).replace('.', ',') + ' lei.' : (rate === 1 ? 'Un punct' : String(rate).replace('.', ',') + ' puncte') + ' pentru fiecare leu.');
      b.textContent = p ? 'Dă ' + nr(p, 'un punct', 'puncte') : 'Dă punctele';
    }
  }
  function setMode(m) {
    mode = m; const v = m === 'V';
    $('pV').hidden = !v; $('pM').hidden = v; $('mV').setAttribute('aria-pressed', v); $('mM').setAttribute('aria-pressed', !v);
    $('sub').textContent = v ? 'Verificare coduri (jackpot și recompense)' : 'Puncte pentru cumpărături';
    $('note').textContent = v ? 'Un cod valid se marchează imediat ca folosit și nu mai poate fi folosit a doua oară.' : 'Clientul își găsește codul (QR) în aplicația BIGOS, în contul lui.';
    $('scan').querySelector('span').textContent = v ? 'Scanează QR' : 'Scanează cardul clientului';
    label();
  }
  $('mV').onclick = () => { hide(); setMode('V'); }; $('mM').onclick = () => { hide(); setMode('M'); };
  async function settings() {
    if (!sb) return;
    try {
      const { data, error } = await sb.from('app_settings').select('val').eq('key', 'puncte_leu').maybeSingle();
      if (error) { if (!/PGRST205|42P01/.test(error.code || '')) return; } // baza veche: tabelul nu există → modul rămâne ascuns
      rate = +(data && data.val) || 0;
    } catch (e) { return; }
    $('modes').hidden = !rate; if (!rate && mode === 'M') setMode('V'); label();
  }

  // ---------- câmpuri ----------
  function fill(r) { // r = QR citit; întoarce un mesaj dacă nu se potrivește
    if (r.kind === 'M') {
      if (!rate) return 'Ăsta e cardul clientului, nu un cod de ofertă. Cere-i codul din „Recompense”.';
      setMode('M'); $('mem').value = r.code.slice(0, 8); $('mem').classList.add('scanned');
      setTimeout(() => $('lei').focus(), 50);
    } else {
      setMode('V'); $('code').value = r.code.slice(0, 6); $('code').classList.add('scanned'); $('codeH').hidden = false;
      setTimeout(() => ($('pin').value ? $('go') : $('pin')).focus(), 50);
    }
    label(); return '';
  }
  function typed(el, n) {
    el.classList.remove('scanned'); $('codeH').hidden = true;
    const q = parse(el.value);
    if (q) { hold = Date.now() + 500; hide(); const m = fill(q); if (m) { el.value = ''; show(false, 'Cod greșit', m); } return; }
    if (/^BIGOS[^A-Z0-9]/i.test(el.value)) return; // cititorul cu fir încă „tastează”
    const c = clean(el.value, n); if (el.value.toUpperCase() !== c) el.value = c;
    if (c) hide(); label();
  }
  $('code').oninput = e => typed(e.target, 6); $('mem').oninput = e => typed(e.target, 8);
  $('lei').oninput = () => { hide(); label(); };

  // ---------- trimitere ----------
  const call = (fn, a) => Promise.race([sb.rpc(fn, a), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 15000))]).then(r => { if (r.error) throw r.error; return r.data || {}; });
  function pinTrouble(r) {
    if (r === 'bad_pin') { SS.set(''); show(false, 'PIN greșit', 'Scrie din nou PIN-ul casei. După mai multe greșeli, casa se blochează 10 minute.'); $('pin').value = ''; $('pin').focus(); return true; }
    if (r === 'locked') { show(false, 'Casa e blocată', 'S-a greșit PIN-ul de prea multe ori. Încearcă din nou peste 10 minute. Acum NU s-a înregistrat nimic.'); return true; }
    if (r === 'no_pin') { show(false, 'PIN-ul nu e setat', 'Patronul îl setează din panou, la Setări.'); return true; }
    return false;
  }
  async function voucher(pin) {
    const code = clean($('code').value, 6);
    if (code.length < 6) { show(false, 'Codul nu e întreg', 'Codul are 6 semne, litere și cifre.'); $('code').focus(); return; }
    let d; const again = unsure === 'V' + code; unsure = null;
    try { d = await call('redeem_voucher', { v_code: code, v_pin: pin }); }
    catch (e) {
      if (/bad_pin/.test(e.message || '')) { if (again) unsure = 'V' + code; return void pinTrouble('bad_pin'); }
      unsure = 'V' + code;
      show(false, 'Nu e conexiune', 'Nu știm dacă a mers codul ' + code + '. Verifică internetul și apasă din nou butonul.'); return;
    }
    if (pinTrouble(d.reason)) { if (again) unsure = 'V' + code; return; }
    SS.set(pin);
    if (d.ok) show(true, d.prize || 'Cod valid', 'Cod ' + code + ' valid, primit pe ' + when(d.created_at) + '. Acum e folosit.');
    else if (d.reason === 'used' && again && Math.abs(Date.now() - Date.parse(d.redeemed_at)) < 3e5) show(true, 'Cod valid', 'Codul ' + code + ' a mers la încercarea dinainte, când a căzut internetul. Premiul îl vezi pe telefonul clientului.');
    else if (d.reason === 'used') show(false, 'Cod deja folosit', 'Codul ' + code + ' a fost folosit pe ' + when(d.redeemed_at) + '.');
    else if (d.reason === 'expired') show(false, 'Cod expirat', 'Codul ' + code + ' era valabil 48 de ore și a expirat pe ' + when(d.expired_at) + '.');
    else show(false, 'Cod inexistent', 'Codul ' + code + ' nu există. Verifică literele și cifrele: de obicei e cifra 0, nu litera O.');
    $('code').value = ''; $('code').classList.remove('scanned'); $('codeH').hidden = true;
  }
  async function points(pin) {
    const m = clean($('mem').value, 8), l = lei();
    if (m.length < 8) { show(false, 'Codul nu e întreg', 'Codul de client are 8 semne. Mai ușor: scanează QR-ul.'); $('mem').focus(); return; }
    if (!(l >= 1 && l <= 1000)) { show(false, 'Suma nu e bună', 'Scrie cât e bonul, între 1 și 1000 de lei. De exemplu: 42,50'); $('lei').focus(); return; }
    let d; const key = 'M' + m + l, again = unsure === key; unsure = null;
    try { d = await call('casa_points', { v_member: m, v_lei: l, v_pin: pin }); }
    catch (e) {
      if (/bad_pin/.test(e.message || '')) { if (again) unsure = key; return void pinTrouble('bad_pin'); }
      if (/PGRST202/.test(e.code || '')) { show(false, 'Punctele pe bon nu merg încă', 'Baza de date trebuie actualizată. Spune-i patronului.'); return; }
      unsure = key; show(false, 'Nu e conexiune', 'Nu știm dacă s-au dat punctele. Verifică internetul și apasă din nou butonul în cel mult 2 minute.'); return;
    }
    if (pinTrouble(d.reason)) { if (again) unsure = key; return; }
    SS.set(pin);
    const done = () => { $('mem').value = ''; $('lei').value = ''; $('mem').classList.remove('scanned'); };
    if (d.ok) { show(true, '+' + nr(d.points, 'un punct', 'puncte'), (d.name || 'Clientul') + ' a primit punctele pentru bonul de ' + String(l).replace('.', ',') + ' lei.'); done(); }
    else if (d.reason === 'duplicate' && again) { show(true, 'Punctele sunt date', 'Au ajuns la încercarea dinainte, când a căzut internetul.'); done(); }
    else if (d.reason === 'duplicate') { show(false, 'Bon trecut deja', 'Același client, aceeași sumă, acum mai puțin de 2 minute. Punctele au fost date o dată. Dacă sunt chiar două bonuri, așteaptă 2 minute.'); done(); }
    else if (d.reason === 'off') { show(false, 'Punctele pe bon sunt oprite', 'Patronul le pornește din panou, la Setări.'); settings(); }
    else if (d.reason === 'bad_amount') { show(false, 'Suma nu e bună', 'Bonul trebuie să fie între 1 și 1000 de lei.'); $('lei').focus(); }
    else { show(false, 'Client negăsit', 'Codul ' + m + ' nu există. Cere clientului să deschidă din nou codul în aplicație.'); $('mem').classList.remove('scanned'); }
  }
  $('f').onsubmit = async e => {
    e.preventDefault(); if (busy || Date.now() < hold) return;
    const pin = $('pin').value.trim(); hide();
    if (!sb) return show(false, 'Nu e conexiune', 'Pagina nu s-a încărcat întreagă. Reîncarcă pagina.');
    const need = mode === 'V' ? $('code') : $('mem');
    if (need.value && !pin) { show(false, 'Lipsește PIN-ul', 'Scrie PIN-ul casei.'); $('pin').focus(); return; }
    busy = true; $('go').disabled = $('scan').disabled = true; label();
    try { await (mode === 'V' ? voucher(pin) : points(pin)); }
    catch (err) { show(false, 'Ceva n-a mers', 'Încearcă din nou.'); }
    busy = false; $('go').disabled = $('scan').disabled = false; label();
  };

  // ---------- camera ----------
  let stream = null, run = 0, jsq = null;
  const msg = t => { $('camMsg').textContent = t; };
  const lazy = () => window.jsQR ? Promise.resolve() : (jsq = jsq || new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/jsqr.js'; s.onload = ok; s.onerror = () => { jsq = null; s.remove(); no(new Error('jsqr')); }; document.head.appendChild(s); }));
  function stopCam() {
    run++; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; $('vid').srcObject = null;
    if (!$('cam').hidden) { $('cam').hidden = true; $('scan').focus({ preventScroll: true }); }
  }
  async function native() {
    try { if (window.BarcodeDetector && (await BarcodeDetector.getSupportedFormats()).includes('qr_code')) return new BarcodeDetector({ formats: ['qr_code'] }); } catch (e) {}
    return null;
  }
  async function startCam() {
    hide(); $('cam').hidden = false; $('camX').focus({ preventScroll: true }); msg('Pornește camera…'); const me = ++run;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return msg('Camera nu poate fi folosită aici. Închide și scrie codul cu mâna.');
    let st;
    try { st = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } }); }
    catch (e) {
      if (me !== run) return;
      return msg(/NotAllowed|Security|Permission/i.test(e.name) ? 'Nu ai dat voie la cameră. Apasă pe lacătul de lângă adresa paginii, dă voie la Cameră, apoi încearcă din nou. Poți scrie și codul cu mâna.'
        : /NotFound|Overconstrained/i.test(e.name) ? 'Nu am găsit nicio cameră. Închide și scrie codul cu mâna.' : 'Camera nu pornește. Poate o folosește altă aplicație. Închide și scrie codul cu mâna.');
    }
    if (me !== run) return st.getTracks().forEach(t => t.stop());
    stream = st; const v = $('vid'); v.srcObject = st; try { await v.play(); } catch (e) {}
    let det = await native(), bad = 0;
    if (!det) try { await lazy(); } catch (e) { if (me === run) msg('Cititorul de coduri nu s-a încărcat. Verifică internetul sau scrie codul cu mâna.'); return; }
    if (me !== run) return;
    msg('Ține telefonul la o palmă de cod.');
    const cv = document.createElement('canvas'), x = cv.getContext('2d', { willReadFrequently: true });
    while (me === run) {
      let t = '';
      if (v.videoWidth) try {
        if (det) { const r = await det.detect(v); t = r.length ? r[0].rawValue : ''; bad = 0; }
        else {
          const k = Math.min(1, 800 / Math.max(v.videoWidth, v.videoHeight)); cv.width = Math.round(v.videoWidth * k); cv.height = Math.round(v.videoHeight * k);
          x.drawImage(v, 0, 0, cv.width, cv.height); const im = x.getImageData(0, 0, cv.width, cv.height);
          const r = window.jsQR(im.data, im.width, im.height, { inversionAttempts: 'dontInvert' }); t = r ? r.data : '';
        }
      } catch (e) { if (det && ++bad > 3) { det = null; try { await lazy(); } catch (e2) { msg('Cititorul de coduri nu merge. Scrie codul cu mâna.'); return; } } }
      if (me !== run) return;
      if (t) {
        const q = parse(t);
        if (!q) msg('QR-ul acesta nu e de la BIGOS.');
        else { const m = fill(q); if (m) msg(m); else { stopCam(); try { navigator.vibrate && navigator.vibrate(40); } catch (e) {} (q.kind === 'M' ? $('lei') : $('pin').value ? $('go') : $('pin')).focus(); return; } }
      }
      await new Promise(r => setTimeout(r, 120));
    }
  }
  $('scan').onclick = startCam; $('camX').onclick = stopCam;
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('cam').hidden) stopCam(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopCam(); else settings(); });
  addEventListener('pagehide', stopCam); addEventListener('online', settings);

  setMode('V'); settings();
})();
