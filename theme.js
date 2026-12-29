// Mod întunecat: automat după telefon, sau ales în Mai mult → Aspect. Rulează în <head>, înainte să se deseneze ceva.
(() => {
  const K = 'bigos-tema', mq = matchMedia('(prefers-color-scheme: dark)');
  const get = () => { try { return localStorage.getItem(K) || 'auto'; } catch (e) { return 'auto'; } };
  const apply = () => {
    const t = get(), on = t === 'negru' || (t === 'auto' && mq.matches);
    document.documentElement.classList.toggle('dk', on);
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = on ? '#161617' : '#ffc72c';
  };
  apply();
  if (mq.addEventListener) mq.addEventListener('change', apply); else if (mq.addListener) mq.addListener(apply);
  window.BIGOS_TEMA = { get, set(t) { try { localStorage.setItem(K, t); } catch (e) {} apply(); } };
})();
