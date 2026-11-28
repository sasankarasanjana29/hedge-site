// Two small touches, both quiet: the nav lifts into a glass pill once you scroll, and sections
// rise into place once as they come into view. Without JavaScript everything simply shows.
document.documentElement.classList.add('js');

const nav = document.getElementById('nav');
const lift = () => nav.classList.toggle('lifted', window.scrollY > 24);
lift();
window.addEventListener('scroll', lift, { passive: true });

// The hero's floating cards arrive one after another.
document.querySelectorAll('.hero .float').forEach((el, i) => el.style.setProperty('--d', `${250 + i * 140}ms`));

const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!still && 'IntersectionObserver' in window) {
  const groups = [...document.querySelectorAll('.bento, .small-grid')];
  const items = [...document.querySelectorAll('.bento-wrap h2, .screens h2, .screens .tabs, .duo h2, .duo-stage, .smalls h2, .faq, .end')];
  // Cards in a grid stagger a little, left to right.
  groups.forEach((g) => [...g.children].forEach((c, i) => { c.style.setProperty('--d', `${(i % 3) * 70}ms`); items.push(c); }));
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('in');
      seen.unobserve(e.target);
    }
  }, { rootMargin: '0px 0px -8% 0px' });
  items.forEach((el) => { el.classList.add('rise'); seen.observe(el); });
}

// The waving Hedge watches the cursor (or a finger, while it's down). Each pupil heads for the
// pointer within its own eye: a near pointer moves it a little, a far one to the rim. With Reduce
// Motion he keeps the eyes he was drawn with.
const hedge = document.querySelector('.hero-hedge');
if (hedge && !still) {
  const eyes = [...hedge.querySelectorAll('.pupil')].map((el) => {
    const [cx, cy, mx, my] = el.dataset.eye.split(' ').map(Number);
    const [rx, ry] = el.dataset.rest.split(' ').map(Number);
    return { el, cx, cy, mx, my, rx, ry, x: 0, y: 0, tx: 0, ty: 0 };
  });
  let pointer = null;
  let frame = 0;
  let last = 0;
  let rest;

  const aim = () => {
    const box = hedge.getBoundingClientRect();
    const scale = box.width / 360;
    for (const e of eyes) {
      if (!pointer) { e.tx = 0; e.ty = 0; continue; }
      const dx = pointer.x - (box.left + e.cx * scale);
      const dy = pointer.y - (box.top + e.cy * scale);
      const d = Math.hypot(dx, dy) || 1;
      const reach = 1 - Math.exp(-d / 90);
      e.tx = e.cx + (dx / d) * e.mx * reach - e.rx;
      e.ty = e.cy + (dy / d) * e.my * reach - e.ry;
    }
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); }
  };

  const step = (now) => {
    const k = 1 - Math.exp(-(now - last) / 70);
    last = now;
    let moving = false;
    for (const e of eyes) {
      e.x += (e.tx - e.x) * k;
      e.y += (e.ty - e.y) * k;
      if (Math.abs(e.tx - e.x) > 0.02 || Math.abs(e.ty - e.y) > 0.02) moving = true;
      e.el.setAttribute('transform', `translate(${e.x.toFixed(2)} ${e.y.toFixed(2)})`);
    }
    frame = moving ? requestAnimationFrame(step) : 0;
  };

  window.addEventListener('pointermove', (ev) => {
    if (ev.pointerType === 'touch' && !ev.isPrimary) return;
    clearTimeout(rest);
    pointer = { x: ev.clientX, y: ev.clientY };
    aim();
  }, { passive: true });
  window.addEventListener('pointerdown', (ev) => { clearTimeout(rest); pointer = { x: ev.clientX, y: ev.clientY }; aim(); }, { passive: true });
  // A finger lifts, or the mouse leaves the window: after a beat he looks back at you.
  const goHome = (delay) => { clearTimeout(rest); rest = setTimeout(() => { pointer = null; aim(); }, delay); };
  window.addEventListener('pointerup', (ev) => { if (ev.pointerType !== 'mouse') goHome(1200); }, { passive: true });
  window.addEventListener('pointercancel', () => goHome(1200), { passive: true });
  document.documentElement.addEventListener('mouseleave', () => goHome(300));
  window.addEventListener('scroll', () => { if (pointer) aim(); }, { passive: true });
}

// The screens: a tab shows its panel and hides the others. Arrow keys move along the tabs, and a link to
// a panel's id (#after-you-pay) opens that one.
const tabs = [...document.querySelectorAll('.screens .tab')];
if (tabs.length) {
  const panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));
  const show = (i, focus) => {
    tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
    panels.forEach((p, k) => { p.classList.toggle('on', k === i); p.classList.remove('swap'); });
    void panels[i].offsetWidth; // restart the fade for a panel shown again
    panels[i].classList.add('swap');
    const row = tabs[i].parentElement;
    if (row.scrollWidth > row.clientWidth) row.scrollTo({ left: tabs[i].offsetLeft - row.offsetLeft - 20, behavior: still ? 'auto' : 'smooth' });
    if (focus) tabs[i].focus();
  };
  tabs.forEach((t, k) => {
    t.addEventListener('click', () => show(k));
    t.addEventListener('keydown', (e) => {
      const to = { ArrowRight: k + 1, ArrowLeft: k - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      show((to + tabs.length) % tabs.length, true);
    });
  });
  const fromHash = panels.findIndex((p) => '#' + p.id === location.hash);
  if (fromHash > 0) show(fromHash);
  // Hidden panels' screenshots wait for display; fetch them once the section is near, so a tap shows them at once
  if ('IntersectionObserver' in window) {
    const near = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      document.querySelectorAll('.screens img[loading="lazy"]').forEach((img) => { img.loading = 'eager'; });
      near.disconnect();
    }, { rootMargin: '800px 0px' });
    near.observe(document.querySelector('.screens'));
  }
}

// The app clips play only while on screen (and never with Reduce Motion, which keeps the poster).
const clips = document.querySelectorAll('video.clip');
if (!still && 'IntersectionObserver' in window) {
  const watch = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) e.target.play().catch(() => {});
      else e.target.pause();
    }
  }, { threshold: 0.35 });
  clips.forEach((v) => watch.observe(v));
}

// The big name in the footer pops up letter by letter the first time it comes into view.
const mark = document.querySelector('.wordmark');
if (mark) {
  if (still || !('IntersectionObserver' in window)) mark.classList.add('pop');
  else {
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      mark.classList.add('pop');
      io.disconnect();
    }, { threshold: 0.1 });
    io.observe(mark);
  }
}

// iPhone Duo folds like the simulator's. The angle (0 open, 180 shut) runs on a spring, so a tap
// swings it with a little weight and a drag follows the finger. The hinge holds any angle, as a real
// one does; let go near an end and it settles there. It opens once by itself when it scrolls into view.
const fold = document.getElementById('fold');
if (fold) {
  const dev = fold.querySelector('.fold-dev');
  const alt = document.getElementById('duo-shot');
  const leaf = fold.querySelector('.fold-leaf');
  // The device's thickness, from the leaf's width: about one twentieth, as the Duo's half is.
  const depth = () => fold.style.setProperty('--t', `${Math.max(6, leaf.offsetWidth * 0.05).toFixed(1)}px`);
  depth();
  window.addEventListener('resize', depth, { passive: true });
  let a = 0, v = 0, target = 0, raf = 0, last = 0;
  // Set once a visitor folds it themselves, so the opening hint never undoes what they did.
  let touched = false;
  const paint = () => {
    // On .fold, so the shadow underneath reads the angle too.
    fold.style.setProperty('--a', a.toFixed(2));
    // Flat and open, it drops the 3D layer so the screen stays sharp.
    dev.classList.toggle('flat', a === 0);
    const shut = target > 90;
    fold.setAttribute('aria-pressed', String(shut));
    fold.setAttribute('aria-label', shut ? 'iPhone Duo, folded shut. Tap to open it, or drag it' : 'iPhone Duo, open. Tap to fold it shut, or drag it');
  };
  const step = (t) => {
    // Real time, whatever the frame rate: a slow phone skips frames but the fold still takes the same
    // half second. Small fixed steps keep the spring steady.
    let dt = Math.min(0.1, (t - (last || t)) / 1000) || 0.016;
    last = t;
    // stiffness 170, damping 22: about 0.84 of critical, so it lands with the faintest bounce
    for (; dt > 0; dt -= 1 / 240) {
      const h = Math.min(dt, 1 / 240);
      v += (170 * (target - a) - 22 * v) * h;
      a += v * h;
    }
    if (Math.abs(target - a) < 0.05 && Math.abs(v) < 0.05) { a = target; v = 0; raf = 0; last = 0; paint(); return; }
    paint();
    raf = requestAnimationFrame(step);
  };
  const go = (to) => {
    target = Math.max(0, Math.min(180, to));
    if (still) { a = target; v = 0; paint(); return; }
    if (!raf) raf = requestAnimationFrame(step);
  };

  let drag = null;
  fold.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    touched = true;
    drag = { x: e.clientX, a0: a, moved: false, id: e.pointerId, half: fold.offsetWidth / 2 };
  });
  fold.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 6) return;
    if (!drag.moved) { drag.moved = true; fold.setPointerCapture(e.pointerId); fold.classList.add('dragging'); cancelAnimationFrame(raf); raf = 0; v = 0; }
    // Dragging right lays the left half over; a half-width drag is a full fold.
    a = target = Math.max(0, Math.min(180, drag.a0 + (dx / drag.half) * 180));
    paint();
  });
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const moved = drag.moved;
    drag = null;
    fold.classList.remove('dragging');
    if (!moved) { go(a < 90 ? 180 : 0); return; }
    if (a < 22) go(0); else if (a > 158) go(180);
  };
  fold.addEventListener('pointerup', end);
  fold.addEventListener('pointercancel', end);
  fold.addEventListener('keydown', (e) => {
    touched = true;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(target < 90 ? 180 : 0); }
    if (e.key === 'ArrowRight') { e.preventDefault(); go(target + 30); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(target - 30); }
  });

  // Shut at first, then it opens as it comes into view: a hint that it moves.
  if (!still && 'IntersectionObserver' in window) {
    a = target = 180; paint();
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((x) => x.isIntersecting)) return;
      io.disconnect();
      setTimeout(() => { if (!touched) go(0); }, 450);
    }, { threshold: 0.6 });
    io.observe(fold);
  } else paint();

  // Budget and Entries swap what the open screen shows.
  const buttons = [...document.querySelectorAll('.duo-pick .tab')];
  buttons.forEach((b) => b.addEventListener('click', () => {
    touched = true;
    if (b.getAttribute('aria-pressed') === 'true') return;
    buttons.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    // ?v= so a browser never keeps an older picture under the same name
    const src = `assets/duo-${b.dataset.shot}.webp?v=3`;
    fold.style.setProperty('--shot', `url(${src})`);
    alt.src = src;
    alt.alt = b.dataset.alt;
    if (target > 90) go(0);
  }));
}
