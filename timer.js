// Ceas de valabilitate pentru coduri (48 de ore de la primire), actualizat în timp real.
(function () {
  const H48 = 48 * 3600e3;
  const css = `.vt{display:inline-flex;align-items:center;gap:7px;background:#fff;border-radius:999px;padding:4px 11px 4px 5px;box-shadow:0 1px 4px rgba(0,0,0,.12);font:700 15px/1 Oswald,sans-serif;color:#1a1a1a;letter-spacing:.5px;white-space:nowrap}
.vt svg{width:26px;height:26px;flex:none;overflow:visible}
.vt .pie{transition:stroke-dasharray .4s linear}
.vt.low{color:#d6001c}.vt.low svg{animation:vtPulse 1s ease-in-out infinite}
.vt.exp{color:#8a7d66;background:#f1ece2;box-shadow:none}
@keyframes vtPulse{50%{transform:scale(1.12)}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // cronometru: cadran roz, felie roșie = timpul rămas, buton sus
  const svg = () => `<svg viewBox="0 0 26 26" aria-hidden="true">
    <rect class="k" x="11" y="0.5" width="4" height="3.5" rx="1.2" fill="#e0001b"/>
    <rect class="k" x="19.3" y="3.2" width="3" height="2.6" rx="1" fill="#e0001b" transform="rotate(45 20.8 4.5)"/>
    <circle class="f" cx="13" cy="15" r="10.5" fill="#fde3e3" stroke="#f3b6b6" stroke-width="1.5"/>
    <circle class="pie" cx="13" cy="15" r="4.75" fill="none" stroke="#e0001b" stroke-width="9.5" transform="rotate(-90 13 15)" stroke-dasharray="0 30"/>
    <circle cx="13" cy="15" r="1.3" fill="#7a0010"/></svg>`;

  const pad = n => String(n).padStart(2, '0');
  function paint(el) {
    const exp = +el.dataset.exp, left = exp - Date.now();
    const t = el.querySelector('b'), pie = el.querySelector('.pie');
    const C = 2 * Math.PI * 4.75;
    if (left <= 0) {
      el.classList.add('exp'); el.classList.remove('low');
      t.textContent = 'Expirat'; pie.setAttribute('stroke-dasharray', `0 ${C}`); color(el, 0); el.querySelectorAll('.k,.f').forEach(n => n.setAttribute('fill', '#cfc6b6'));
      if (!el.dataset.done) { el.dataset.done = 1; el.dispatchEvent(new CustomEvent('bigos:expired', { bubbles: true })); }
      return;
    }
    const s = Math.floor(left / 1000);
    t.textContent = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
    const fr = Math.min(1, left / H48);
    pie.setAttribute('stroke-dasharray', `${(C * fr).toFixed(2)} ${C.toFixed(2)}`);
    color(el, Math.round(120 * fr)); // 120 = verde, 60 = galben, 0 = roșu
    el.classList.toggle('low', left < 3 * 3600e3);
  }
  function color(el, h) {
    const main = `hsl(${h},${h > 30 && h < 90 ? 95 : 85}%,${h > 90 ? 38 : h > 30 ? 46 : 45}%)`;
    el.querySelectorAll('.k').forEach(k => k.setAttribute('fill', main));
    el.querySelector('.pie').setAttribute('stroke', main);
    el.querySelector('.f').setAttribute('fill', `hsl(${h},85%,93%)`);
    el.querySelector('.f').setAttribute('stroke', `hsl(${h},60%,78%)`);
    el.querySelector('circle:last-child').setAttribute('fill', `hsl(${h},90%,20%)`);
  }
  function tick() { document.querySelectorAll('.vt[data-exp]').forEach(paint); }
  setInterval(tick, 1000);

  window.BIGOS_TIMER = {
    H48,
    expires: created => (created ? Date.parse(created) : Date.now()) + H48,
    expired: created => Date.parse(created) + H48 <= Date.now(),
    html(created) {
      return `<span class="vt" data-exp="${this.expires(created)}" title="Timp rămas până expiră codul">${svg()}<b>48:00:00</b></span>`;
    },
    mount(node, created) { if (!node) return; node.innerHTML = this.html(created); tick(); },
    tick
  };
})();
