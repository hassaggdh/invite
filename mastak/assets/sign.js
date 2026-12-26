/* sign.js: Sign.mount(root,opts) -> {play, update, destroy}
   opts: {name, kind:'st'|'dr', theme:'tw'|'cc', by:['الجهة الأولى','الجهة الثانية'], line, hold, decline, onConfirm, onDecline}
   الجهة الفاضية ما ينرسم لها سطر. كل النصوص تنحط بـ textContent. */
(() => {
  'use strict';
  const D = document, raf = requestAnimationFrame.bind(window);
  const P = { tw: ['#7159B8', '#B1B2DA'], cc: ['#358B9A', '#E8F0F1'] };
  const w = a => 'rgba(255,255,255,' + a + ')';
  const CSS = `
.sg{position:relative;direction:rtl;color:#fff;font-family:SH,SHF,IT,system-ui,sans-serif;width:100%;-webkit-tap-highlight-color:#0000}
.sg-line{font-size:14px;color:${w('.62')};text-align:center;margin:0 0 16px;text-wrap:balance}
.sg-row{position:relative;display:flex;align-items:flex-start;gap:16px;height:80px;padding:8px 4px 0;opacity:.4;transition:.6s}
.sg-row:after{content:"";position:absolute;right:40px;left:0;bottom:8px;height:1px;background:${w('.12')}}
.sg-ok,.sg-act{opacity:1}
.sg-g{height:96px;--c:var(--a)}
.sg path{stroke-linecap:round;stroke-linejoin:round;fill:none}
.sg-mk{flex:none;margin-top:7px;width:18px;height:18px;border-radius:50%;border:1px solid ${w('.34')};display:grid;place-items:center;transition:.4s}
.sg-mk svg{width:12px;margin:1px 0 0 1px}
.sg-mk path{stroke:#fff;stroke-width:2.2;stroke-dasharray:1;stroke-dashoffset:1;opacity:0;transition:stroke-dashoffset .35s .12s}
.sg-ok .sg-mk{background:var(--c);border-color:#0000}
.sg-ok .sg-mk path{stroke-dashoffset:0;opacity:1}
.sg-act .sg-mk{border-color:${w('.85')}}
.sg-nm{font-size:22px;line-height:32px;font-weight:700;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sg-g .sg-nm{font-size:26px;line-height:40px}
.sg-g .sg-mk{margin-top:11px}
.sg-sv{position:absolute;right:44px;top:30px;width:270px;height:46px;overflow:visible;pointer-events:none;stroke-dasharray:1;stroke-dashoffset:1;opacity:0}
.sg-g .sg-sv{top:40px}
.sg-sv path{stroke-width:1.4}
.sg-sv path+path{stroke-width:1.1}
.sg-h{display:grid;justify-items:center;gap:16px;margin-top:24px;opacity:0;transform:translateY(8px);transition:.6s;pointer-events:none}
.sg-on .sg-h{opacity:1;transform:none;pointer-events:auto}
.sg-k{--m:radial-gradient(farthest-side,#0000 calc(100% - 5px),#000 calc(100% - 4.5px));position:relative;width:100px;height:100px;border-radius:50%;cursor:pointer;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;outline:0;transition:transform .25s}
.sg-k:before,.sg-k:after{content:"";position:absolute;inset:0;border-radius:50%;-webkit-mask:var(--m);mask:var(--m)}
.sg-k:before{background:conic-gradient(var(--a),var(--b),var(--a));opacity:.28}
.sg-k:after{background:conic-gradient(var(--a),var(--b) calc(var(--p,0)*360deg),#0000 0)}
.sg-on .sg-k:before{animation:sg-br 2.6s ease-in-out infinite}
@keyframes sg-br{50%{opacity:.55;transform:scale(1.07)}}
.sg-k i{position:absolute;inset:11px;border-radius:50%;background:${w('.07')};border:1px solid ${w('.18')};-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);display:grid;place-items:center;transition:.3s}
.sg-k svg{grid-area:1/1;width:26px;stroke:#fff;stroke-width:1.8;transition:.3s}
.sg-ck{opacity:0;transform:scale(.6)}
.sg-dn .sg-pn{opacity:0}
.sg-dn .sg-ck{opacity:1;transform:none}
.sg-hd .sg-k{transform:scale(.96)}
.sg-hd .sg-k i{background:${w('.11')}}
.sg-hd .sg-k:before,.sg-dn .sg-k:before{animation:none}
.sg-dn .sg-k i{background:${w('.14')}}
.sg-dn .sg-k:after{background:conic-gradient(var(--a),var(--b),var(--a))}
.sg-dn .sg-k{animation:sg-s .5s cubic-bezier(.3,1.6,.5,1)}
@keyframes sg-s{40%{transform:scale(1.08)}}
.sg-k:focus-visible{outline:1px solid ${w('.5')};outline-offset:6px}
.sg-lb{font-size:17px;color:${w('.85')};text-align:center;transition:.4s}
.sg-dn .sg-lb,.sg-dn .sg-no{opacity:0;pointer-events:none}
.sg-no{background:none;border:0;padding:8px 16px;font:13px SH,SHF,IT,sans-serif;color:${w('.46')};text-decoration:underline ${w('.2')};text-underline-offset:5px;cursor:pointer;transition:.4s}
.sg-no:hover,.sg-no:focus-visible{color:${w('.8')};outline:0}
.sg-cur{position:absolute;left:0;top:0;z-index:5;pointer-events:none;opacity:0}
.sg-cur svg{position:absolute;right:-2px;top:-1px;width:16px;filter:drop-shadow(0 1px 1px #0005)}
.sg-cur b{position:absolute;right:12px;top:15px;padding:1px 6px 2px;border-radius:4px 2px 4px 4px;font:700 11px/16px SH,SHF,IT,sans-serif;white-space:nowrap}
@media(prefers-reduced-motion:reduce){.sg *{animation:none!important}}`;

  /* توقيع بخط اليد، ثابت لكل اسم */
  const sig = (s, st, en) => {
    const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    let x = 262, y = 30, t;
    const a = 8 + r() * 8, wd = 9 + r() * 11, q = .08 + r() * .25, e = 18 + r() * 44, p = [[x, y + 4]];
    st = st ?? Math.floor(r() * 3);
    if (st === 0) p.push([x - 5, 3 + r() * 5], [x - 10, y + 2]);
    else if (st === 1) p.push([x - 16, 6], [x - 30, 15], [x - 14, y + 6], [x - 26, y]);
    else p.push([x + 4, y - 15], [x - 12, y - 8], [x - 16, y + 6]);
    x = p[p.length - 1][0];
    while (x > e) {
      t = r();
      if (t < q) { p.push([x - 7, y - 14], [x + 2, y - 10], [x - 4, y + 2]); x -= 13; }
      else if (t < q + .13) { p.push([x - 5, y + 14], [x - 12, y + 2]); x -= 12; }
      else { x -= wd * (.6 + r() * .8); y = 30 - a * (r() - .25); p.push([x, y]); }
    }
    if (en ?? (r() * 2 | 0)) p.push([x - 8, y + 5], [x - 14, y - 6], [x - 18, y - 18]);
    else p.push([x - 10, y + 8], [x + 16, 42], [x + 120 + r() * 60, 37]);
    const k = v => v.toFixed(1);
    let d = 'M' + p[0];
    for (let i = 0; i < p.length - 1; i++) {
      const b = p[i - 1] || p[i], c = p[i], f = p[i + 1], g = p[i + 2] || f;
      d += 'C' + [k(c[0] + (f[0] - b[0]) / 6), k(c[1] + (f[1] - b[1]) / 6), k(f[0] - (g[0] - c[0]) / 6), k(f[1] - (g[1] - c[1]) / 6), k(f[0]), k(f[1])];
    }
    return d;
  };
  const hash = n => { let s = 7; for (let i = 0; i < n.length; i++) s = (s * 31 + n.charCodeAt(i)) % 2147483646; return s + 1; };
  /* التوقيعان الأصليان مرسومان يدويًا من رقمين ثابتين؛ أي اسم ثاني ياخذ توقيع من حروفه */
  const clubSig = n => n === 'نادي طويق' ? sig(555, 1, 0) : n === 'نادي الحاسبات' ? sig(2024, 0, 1) : sig(hash(n));
  const cls = (n, c, v) => n.classList.toggle(c, !!v);
  const eo = t => 1 - Math.pow(1 - t, 3);
  const eio = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(2 - 2 * t, 3) / 2;

  function mount(root, o) {
    o = o || {};
    if (!D.getElementById('sg-css')) { const st = D.createElement('style'); st.id = 'sg-css'; st.textContent = CSS; D.head.appendChild(st); }
    const th = o.theme === 'cc' ? 'cc' : 'tw', ot = th === 'cc' ? 'tw' : 'cc';
    const guest = n => { n = (n || '').trim(); return o.kind !== 'dr' || /^سعادة/.test(n) ? n : (/^(د\s*\.|د\s|الدكتور|دكتور)/.test(n) ? 'سعادة ' : 'سعادة د. ') + n; };
    const clubs = (o.by || []).map((n, i) => ({ n: (n || '').trim(), c: i ? P.cc[0] : P.tw[0], ink: i ? P.cc[0] : P.tw[1] })).filter(r => r.n);
    const rows = clubs.map(r => ({ ...r, d: clubSig(r.n) })).concat({ n: guest(o.name), c: '', ink: '#fff', d: sig(hash(guest(o.name))) });
    const last = rows.length - 1, rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let dead = false;

    const el = D.createElement('div'); el.className = 'sg'; el.style.cssText = '--a:' + P[th][0] + ';--b:' + P[ot][0];
    el.innerHTML = '<p class="sg-line" data-f="line"></p>' + rows.map((r, i) =>
      '<div class="sg-row' + (i === last ? ' sg-g"' : '" style="--c:' + r.c + '"') + '><span class="sg-mk"><svg viewBox="0 0 12 12"><path pathLength="1" d="M2.6 6.3l2.3 2.3 4.6-5"/></svg></span><span class="sg-nm"></span>' +
      '<svg class="sg-sv" viewBox="0 0 270 46" stroke="' + r.ink + '"><path pathLength="1" d="' + r.d + '"/><path pathLength="1" d="' + r.d + '" transform="translate(.7 -.7)"/></svg></div>').join('') +
      '<div class="sg-h"><div class="sg-k" role="button" tabindex="0"><i><svg class="sg-pn" viewBox="0 0 24 24"><path d="M4 20l1-4.5L16 4.5l3.5 3.5-11 11zM14 7l3.5 3.5M4 20h7"/></svg><svg class="sg-ck" viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9"/></svg></i></div>' +
      '<div class="sg-lb" aria-hidden="true" data-f="hold"></div><button type="button" class="sg-no" data-f="decline"></button></div>';
    const all = q => el.querySelectorAll(q), R = all('.sg-row'), S = all('.sg-sv'), N = all('.sg-nm'), btn = all('.sg-k')[0];
    let done = false;
    function label(x) {
      all('.sg-line')[0].textContent = x.line || ''; all('.sg-lb')[0].textContent = x.hold || ''; all('.sg-no')[0].textContent = x.decline || '';
      btn.setAttribute('aria-label', done ? 'تم تأكيد الحضور' : x.hold || 'تأكيد الحضور');
      rows.forEach((r, i) => { N[i].textContent = r.n; });
    }
    clubs.forEach((r, i) => { N[i].dataset.f = r.c === P.tw[0] ? 'by1' : 'by2'; });
    label(o);
    root.appendChild(el);
    const g = N[last], z = g.scrollWidth / g.clientWidth;
    if (z > 1) g.style.fontSize = Math.max(17, 26 / z) + 'px';

    const tween = (ms, fn) => new Promise(res => { let t0; const f = t => { if (dead) return; t0 = t0 || t; const k = Math.min(1, (t - t0) / ms); fn(k); if (k < 1) raf(f); else res(); }; raf(f); });
    const wait = ms => tween(ms, () => {});
    /* مؤشر باسم الجهة يجي ويوقّع مكانها */
    function sign(i, delay) {
      const c = D.createElement('div'), v = S[i], p = v.firstChild, len = p.getTotalLength(), col = rows[i].c;
      const at = k => { const e = el.getBoundingClientRect(), s = v.getBoundingClientRect(), q = p.getPointAtLength(len * k), z = s.width / 270 || 1, y = e.width / el.offsetWidth || 1; return [(s.left - e.left + q.x * z) / y, (s.top - e.top + q.y * z) / y]; };
      const mv = (x, y, op) => { c.style.transform = 'translate(' + x + 'px,' + y + 'px)'; c.style.opacity = op; };
      c.className = 'sg-cur';
      c.innerHTML = '<svg viewBox="0 0 20 20"><path d="M18 1.5v15l-4.2-4-2.9 6.2-2.5-1.2 2.8-6H5z" fill="' + col + '" stroke="#fff" stroke-width="1.2"/></svg><b style="background:' + col + '"></b>';
      c.lastChild.textContent = rows[i].n;
      el.appendChild(c);
      let b;
      return wait(delay).then(() => {
        b = at(0); const a = [-50, b[1] + 70], m = [b[0] - 90, b[1] + 46];
        return tween(680, k => { const e = eo(k), u = 1 - e; mv(u * u * a[0] + 2 * u * e * m[0] + e * e * b[0], u * u * a[1] + 2 * u * e * m[1] + e * e * b[1], Math.min(1, k * 3)); });
      }).then(() => tween(780, k => { const e = eio(k), q = at(e); v.style.strokeDashoffset = 1 - e; v.style.opacity = 1; mv(q[0], q[1], 1); }))
        .then(() => { cls(R[i], 'sg-ok', 1); b = at(1); return tween(460, k => { const e = eio(k); mv(b[0] - 70 * e, b[1] + 24 * e, 1 - e); }); })
        .then(() => c.remove());
    }

    /* الضغط المطوّل: توقيع الضيف ينرسم مع الضغط ويرجع لو رفع إصبعه */
    const gp = S[last];
    let pr = 0, held = false, lastT = 0, ac, lp = 0, h0, p0;
    const draw = () => { btn.style.setProperty('--p', pr); gp.style.strokeDashoffset = 1 - eio(pr); gp.style.opacity = pr > 0 ? 1 : 0; };
    const step = t => {
      lp = 0; if (dead || done) return;
      const dt = lastT ? Math.min(50, t - lastT) : 16; lastT = t;
      pr = held ? Math.min(1, p0 + Math.max(0, performance.now() - h0) / 1200) : Math.max(0, pr - dt / 450 * (.4 + pr));
      draw(); if (pr >= 1) return fin();
      if (held || pr > 0) lp = raf(step);
    };
    const down = e => {
      if (done || !el.classList.contains('sg-on')) return;
      if (e && e.pointerId != null) try { btn.setPointerCapture(e.pointerId); } catch (x) {}
      try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (x) {}
      held = true; h0 = performance.now(); p0 = pr; cls(el, 'sg-hd', 1);
      if (!lp) { lastT = 0; lp = raf(step); }
    };
    const up = () => { held = false; cls(el, 'sg-hd', 0); };
    const fin = () => {
      done = true; up(); cls(el, 'sg-dn', 1); cls(R[last], 'sg-act', 0); cls(R[last], 'sg-ok', 1);
      btn.setAttribute('aria-disabled', 'true'); btn.setAttribute('aria-label', 'تم تأكيد الحضور');
      try { navigator.vibrate && navigator.vibrate([12, 40, 18]); } catch (x) {}
      try { const t = ac.currentTime, os = ac.createOscillator(), gn = ac.createGain(), v = gn.gain; os.frequency.value = 900; v.setValueAtTime(.05, t); v.exponentialRampToValueAtTime(1e-4, t + .07); os.connect(gn).connect(ac.destination); os.start(t); os.stop(t + .08); } catch (x) {}
      setTimeout(() => { if (!dead && o.onConfirm) o.onConfirm(); }, 650);
    };
    btn.addEventListener('pointerdown', down);
    ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'].forEach(n => btn.addEventListener(n, up));
    btn.addEventListener('contextmenu', e => e.preventDefault());
    const key = f => e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) f(); } };
    btn.addEventListener('keydown', key(down)); btn.addEventListener('keyup', key(up));
    all('.sg-no')[0].addEventListener('click', () => { if (!done && o.onDecline) o.onDecline(); });

    let pl;
    const on = () => { cls(R[last], 'sg-act', 1); cls(el, 'sg-on', 1); };
    /* الجهات موقّعة أصلًا والزر جاهز: للمعاينة، وبدون حركة */
    const settle = () => { clubs.forEach((_, i) => { S[i].style.cssText = 'stroke-dashoffset:0;opacity:1'; cls(R[i], 'sg-ok', 1); }); on(); };
    return {
      play: still => pl || (pl = still ? Promise.resolve(settle()) : rm
        ? wait(30).then(() => { clubs.forEach((_, i) => setTimeout(() => { S[i].style.cssText = 'stroke-dashoffset:0;opacity:1;transition:opacity .6s'; cls(R[i], 'sg-ok', 1); }, i * 300)); return wait(900); }).then(on)
        : Promise.all(clubs.map((_, i) => sign(i, i * 380))).then(on)),
      /* يغيّر الكلام مكانه. يرجّع false لو تغيّرت الجهات، وقتها لازم mount جديد */
      update: x => { const same = (x.by || []).map(n => (n || '').trim()).filter(Boolean).join('\n') === clubs.map(r => r.n).join('\n'); if (same) label(x); return same; },
      destroy: () => { dead = true; try { if (ac) ac.close(); } catch (x) {} el.remove(); }
    };
  }
  window.Sign = { mount };
})();
