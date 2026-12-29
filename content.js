// Meniul și programul publicate din panou (tabelul app_content din Supabase).
// Pornim imediat cu ce s-a salvat ultima dată pe telefon; plus.js verifică dacă există ceva mai nou.
// Dacă lipsește ceva sau datele sunt stricate, rămâne meniul din menu.js.
(() => {
  const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
  const price = p => typeof p === 'number' && p > 0 && p < 10000;
  const base = ((window.BIGOS_CFG || {}).supabaseUrl || 'x:') + '/storage/v1/object/public/';
  function clean(d) {
    if (!d || !Array.isArray(d.menu)) return null;
    const ids = new Set();
    const menu = d.menu.map(c => ({ id: str(c.id, 40).replace(/[^\w-]/g, ''), name: str(c.name, 60), items: (Array.isArray(c.items) ? c.items : []).filter(i => i && !i.off && str(i.n, 80)).map(i => {
      const o = { id: str(i.id, 60).replace(/[^\w-]/g, ''), n: str(i.n, 80) };
      if (/^[\w-]+$/.test(i.img || '')) o.img = i.img;
      if (typeof i.pic === 'string' && i.pic.startsWith(base)) o.pic = i.pic;
      if (/^[a-z]+$/.test(i.icon || '')) o.icon = i.icon;
      if (/^#[0-9a-f]{3,8}$/i.test(i.c || '')) o.c = i.c;
      if (i.tag) o.tag = str(i.tag, 20);
      const desc = x => Array.isArray(x) ? x.map(y => str(y, 120)).filter(Boolean) : (x ? str(x, 400) : null);
      if (Array.isArray(i.v) && i.v.length) o.v = i.v.filter(v => Array.isArray(v) && price(v[1])).map(v => [str(v[0], 40), v[1], str(v[2], 30), desc(v[3])]);
      else { o.p = i.p; o.w = str(i.w, 30); o.d = desc(i.d); }
      if (o.v ? !o.v.length : !price(o.p)) return null;
      if (!o.id || ids.has(o.id)) return null; ids.add(o.id);
      return o;
    }).filter(Boolean) })).filter(c => c.id && c.name && c.items.length);
    return menu.length ? { menu, info: d.info || {} } : null;
  }
  try {
    const c = JSON.parse(localStorage.getItem('bigos-content')), m = c && clean(c.data);
    if (m) {
      window.BIGOS_MENU = m.menu; const I = window.BIGOS_INFO;
      if (typeof m.info.updated === 'string') I.updated = str(m.info.updated, 40);
      (Array.isArray(m.info.locations) ? m.info.locations : []).forEach(l => {
        const t = I.locations.find(x => x.id === l.id); if (!t) return;
        if (l.hours === null || l.hours === '' || /^\d{1,2}:\d{2} – \d{1,2}:\d{2}$/.test(l.hours || '')) t.hours = l.hours || null;
        if (l.address) t.address = str(l.address, 120);
        const ph = str(l.phoneRaw, 20).replace(/[^\d+]/g, ''); t.phoneRaw = ph || null; t.phone = ph ? str(l.phone, 24) || ph : null;
      });
    }
  } catch (e) {}
  window.BIGOS_CONTENT = { clean };
})();
