// Плавность «Где что лежит» (образец — motion.js Корзинки): выделение вкладки переезжает, экран въезжает,
// вещи переезжают на новые места, значок места летит в его заголовок, окна и сообщения появляются мягко.
// app.js каждый раз рисует экран заново: before() запоминает, где что стояло, after() двигает новое со старого места.
// Нажатий движение не держит; ошибка здесь не мешает записи данных (safe внизу); анимация в системе выключена — движения нет.
window.MO = (() => {
  const EASE = "cubic-bezier(.22,.8,.3,1)";
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const moves = () => !calm.matches && !document.hidden;
  const near = r => r.width > 0 && r.bottom > -100 && r.top < innerHeight + 100;
  const TABS = { places: 0, check: 1, dates: 2 };
  const go = (el, k, duration, o) => el.animate(k, { duration, easing: EASE, ...o });

  // ---------- выделение вкладки: плашка едет, пока едет — своего фона у кнопки нет ----------
  const BARS = [[".tabs", "button"], ["#side", ".si"], ["#side", ".pl"]];
  const live = []; // едущая плашка каждого ряда
  const boxOf = b => ({ x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight });
  const pressed = ([bar, b]) => { const e = document.querySelector(`${bar} ${b}[aria-pressed="true"]`); return e && e.offsetWidth ? e : null; };
  function barsNow() {
    return BARS.map((b, n) => {
      if (live[n]) { // посреди движения — откуда она сейчас
        const s = live[n].s, a = s.getBoundingClientRect(), p = s.parentElement && s.parentElement.getBoundingClientRect(), q = s.parentElement;
        if (p) return { x: a.left - p.left - q.clientLeft + q.scrollLeft, y: a.top - p.top - q.clientTop + q.scrollTop, w: a.width, h: a.height };
      }
      const e = pressed(b); return e && boxOf(e);
    });
  }
  function slide(n, bar, b, o) {
    if (live[n]) live[n].end();
    const t = boxOf(b); if (!o || Math.abs(o.x - t.x) + Math.abs(o.y - t.y) < 2) return;
    const s = document.createElement("i"), css = getComputedStyle(b); s.className = "slider"; s.setAttribute("aria-hidden", "true");
    Object.assign(s.style, { width: t.w + "px", height: t.h + "px", transform: `translate(${t.x}px,${t.y}px)`, borderRadius: css.borderRadius, background: css.backgroundColor });
    b.style.background = "none"; bar.prepend(s);
    const me = live[n] = { s, end() { s.remove(); b.style.background = ""; if (live[n] === me) live[n] = null; } };
    go(s, [{ transform: `translate(${o.x}px,${o.y}px)`, width: o.w + "px", height: o.h + "px" }, {}], 200);
    setTimeout(me.end, 200);
  }
  // «день / месяц» в окне вещи: ряд рисуется заново прямо в щелчке
  let seg = null;
  const segOf = e => { const s = e.target.closest && e.target.closest(".pk .seg"); return s && { n: s.closest(".pk").dataset.n, b: s.querySelector('[aria-pressed="true"]') }; };
  document.addEventListener("click", e => { const s = segOf(e); seg = s && s.b ? { n: s.n, o: boxOf(s.b) } : null; }, true);
  document.addEventListener("click", () => {
    if (!seg || !moves()) return;
    const bar = document.querySelector(`#modalRoot .pk[data-n="${seg.n}"] .seg`), b = bar && bar.querySelector('[aria-pressed="true"]');
    if (b) slide(BARS.length, bar, b, seg.o); seg = null;
  });

  // ---------- кто есть кто на экране ----------
  function keyed(main) {
    const m = new Map(), set = (k, el) => { if (!m.has(k)) m.set(k, el); };
    main.querySelectorAll(".sec").forEach((s, n) => {
      const h = s.querySelector("h2"), name = h ? h.firstChild.textContent.trim() : n; set("s:" + name, s);
      s.querySelectorAll(".row,.kit,.gh,.add,.btns").forEach(el => {
        const b = el.matches(".kit") ? el.querySelector("[data-go]") : el, d = b.dataset;
        const id = d.item || d.go || d.rule || (el.matches(".add,.btns") ? el.className : (el.querySelector(".nm") || el.firstChild).textContent);
        set(name + ":" + el.classList[0] + ":" + id, el);
      });
    });
    return m;
  }
  const isSec = k => k.startsWith("s:");

  // ---------- до и после рисования ----------
  let last = null, from = null, movingT = 0;
  // значок места, на которое нажали: после go() страница уже прокручена вверх, поэтому место — в момент щелчка
  document.addEventListener("click", e => {
    const r = e.target.closest && e.target.closest(".row"), p = r && r.querySelector(".ic,.kico");
    from = p ? { r: p.getBoundingClientRect(), el: p, go: r.dataset.go, t: Date.now() } : null;
  }, true);
  const fresh = () => from && Date.now() - from.t < 600 ? from : null;

  function before(main) {
    if (!moves()) return null;
    const w = { bars: barsNow(), at: new Map(), cnt: [...document.querySelectorAll(".cnt")].map(c => c.textContent) };
    keyed(main).forEach((el, k) => {
      const r = el.getBoundingClientRect();
      if (near(r)) w.at.set(k, { r, el, cls: el.parentElement.className, q: (el.querySelector(".qn") || {}).textContent });
    });
    return w;
  }
  function after(main, w, ctx) {
    const was = last; last = ctx;
    if (!w || !was || !moves()) return;
    BARS.forEach((b, n) => { const e = pressed(b); if (e) slide(n, document.querySelector(b[0]), e, w.bars[n]); else if (live[n]) live[n].end(); });
    document.querySelectorAll(".tabs .cnt").forEach((c, n) => { if (c.textContent !== w.cnt[n]) go(c, [{ transform: "scale(1.35)" }, {}], 200); });
    if (ctx.typing) return; // набирают в поиске — экран не двигается
    if (was.tab !== ctx.tab || was.cur !== ctx.cur) {
      const f = fresh(), em = main.querySelector(".ptitle .em");
      if (f && em && f.go === ctx.cur) fly(f, em);
      from = null;
      if (was.tab === "search" || ctx.tab === "search") return void go(main, [{ opacity: 0 }, {}], 200);
      const d = was.tab !== ctx.tab ? TABS[ctx.tab] - TABS[was.tab] : ctx.depth - was.depth;
      return void go(main, [{ transform: `translateX(${d < 0 ? -32 : 32}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], 200);
    }
    if (ctx.tab === "search") return;
    const now = keyed(main), rects = new Map(), shift = new Map(); let moved = false;
    now.forEach((el, k) => rects.set(k, el.getBoundingClientRect()));
    const from0 = (k, r) => { const o = w.at.get(k); if (!o) return null; const d = [o.r.left - r.left, o.r.top - r.top]; return Math.hypot(...d) < 900 ? d : null; };
    const move = (el, x, y) => { if (Math.hypot(x, y) > 3) { moved = true; go(el, [{ transform: `translate(${x}px,${y}px)` }, { transform: "none" }], 240); } };
    now.forEach((el, k) => { // сначала разделы целиком
      if (!isSec(k)) return; const r = rects.get(k), d = near(r) && from0(k, r);
      if (d) { shift.set(el, d); move(el, ...d); }
    });
    now.forEach((el, k) => { // потом строки — относительно своего раздела
      if (isSec(k)) return; const r = rects.get(k); if (!near(r)) return;
      const d = from0(k, r), [px, py] = shift.get(el.closest(".sec")) || [0, 0];
      if (!d) return void go(el, [{ opacity: 0 }, {}], 180);
      move(el, d[0] - px, d[1] - py);
      const q = el.querySelector(".qn"), o = w.at.get(k); if (q && o.q && q.textContent !== o.q) go(q, [{ transform: "scale(1.35)" }, {}], 180);
    });
    if (moved) { main.classList.add("moving"); clearTimeout(movingT); movingT = setTimeout(() => main.classList.remove("moving"), 250); }
    if (was.sort === ctx.sort) { let n = 0; w.at.forEach((o, k) => { if (!isSec(k) && !now.has(k) && n++ < 14) ghost(o); }); }
  }

  // ушедшая строка тает на своём месте, остальные съезжаются
  const plain = root => { root.querySelectorAll("*").forEach(x => [...x.attributes].forEach(a => { if (/^(id|name|for|data-)/.test(a.name)) x.removeAttribute(a.name); })); root.inert = true; root.setAttribute("aria-hidden", "true"); return root; };
  function ghost(o) {
    const g = document.createElement("div"); g.className = o.cls + " melt"; g.append(o.el); plain(g);
    Object.assign(g.style, { left: o.r.left + "px", top: o.r.top + "px", width: o.r.width + "px", height: o.r.height + "px" });
    document.body.append(g); bye(g, [{}, { opacity: 0, transform: "scale(.96)" }], 160);
  }
  function bye(el, k, duration) {
    el.animate(k, { duration, easing: "ease-out", fill: "forwards" });
    setTimeout(() => el.remove(), duration); // не по концу анимации: в свёрнутом окне она стоит
  }
  function fly(a, to) {
    const b = to.getBoundingClientRect(), css = getComputedStyle(to), c = to.cloneNode(true);
    c.className = "flying"; c.setAttribute("aria-hidden", "true");
    Object.assign(c.style, { left: b.left + "px", top: b.top + "px", width: b.width + "px", height: b.height + "px", fontSize: css.fontSize, borderRadius: css.borderRadius, background: css.backgroundColor });
    document.body.append(c); to.style.opacity = 0;
    go(c, [{ transform: `translate(${a.r.left - b.left}px,${a.r.top - b.top}px) scale(${a.r.width / b.width})` }, { transform: "none" }], 260);
    setTimeout(() => { to.style.opacity = ""; c.remove(); }, 260);
  }

  // ---------- окна ----------
  function opened(ov, m, again) {
    const f = fresh(); from = null;
    if (!moves()) return;
    if (again) return void go(m, [{ opacity: .3 }, {}], 160);
    go(ov, [{ backgroundColor: "rgba(0,0,0,0)" }, {}], 200);
    if (f) { // вещь — из своего значка
      const r = m.getBoundingClientRect(); m.style.transformOrigin = `${f.r.left + f.r.width / 2 - r.left}px ${f.r.top + f.r.height / 2 - r.top}px`;
      go(m, [{ opacity: 0, transform: "scale(.8)" }, { opacity: 1, transform: "none" }], 260);
    } else go(m, [{ opacity: 0, transform: "translateY(48px)" }, { opacity: 1, transform: "none" }], 260);
  }
  // уходит копия окна, само окно убрано сразу: под копией всё нажимается
  function closed(ov) {
    if (!ov || !moves()) return;
    const c = ov.cloneNode(true), a = ov.querySelectorAll("input,select,textarea"), y = ov.firstChild.scrollTop;
    c.querySelectorAll("input,select,textarea").forEach((x, n) => { x.value = a[n].value; x.checked = a[n].checked; x.autofocus = false; });
    plain(c).classList.add("leaving"); document.body.append(c); c.firstChild.scrollTop = y;
    go(c.firstChild, [{}, { opacity: 0, transform: "translateY(48px)" }], 190, { easing: "ease-in", fill: "forwards" });
    bye(c, [{}, { backgroundColor: "rgba(0,0,0,0)" }], 190);
  }
  function asked(ov) { if (moves()) { go(ov, [{ opacity: 0 }, {}], 160); go(ov.firstChild, [{ transform: "scale(.96)" }, {}], 160); } }

  // ---------- сообщение внизу ----------
  function toastIn(el, isNew) {
    if (el._bye) { el._bye.cancel(); el._bye = null; isNew = true; }
    if (isNew && moves()) go(el, [{ opacity: 0, transform: "translate(-50%,10px)" }, { opacity: 1, transform: "translate(-50%,0)" }], 180);
  }
  function toastOut(el) {
    if (!moves()) return el.remove();
    const a = el._bye = el.animate([{}, { opacity: 0, transform: "translate(-50%,8px)" }], { duration: 160, easing: "ease-out", fill: "forwards" });
    setTimeout(() => { if (el._bye === a) el.remove(); }, 160);
  }

  const safe = f => (...a) => { try { return f(...a); } catch (e) { console.error(e); return null; } };
  return { before: safe(before), after: safe(after), opened: safe(opened), closed: safe(closed), asked: safe(asked), toastIn: safe(toastIn), toastOut: safe(toastOut) };
})();
