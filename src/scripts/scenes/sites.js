// Cena 0 · Sites e páginas: o layout vira página no computador, bloco por bloco; a luz leva
// a mesma página para o celular e ela vai ao ar. Depois, cada toque em "Agendar" leva o
// contato pela luz até o WhatsApp, a IA ou o sistema da empresa.
import gsap from 'gsap';
import { samplePath, lineTab, odometer, wordsHTML, revealWords, typeText, arriveAt, seeded, idle } from './engine.js';

// quem toca em "Agendar", de onde e para onde o contato vai (dados fictícios)
const CONTATOS = [
  { from: 'phone', to: 'whats', time: '23:47', text: 'Carla quer agendar' },
  { from: 'desk', to: 'sistema', text: 'Pedro cadastrado' },
  { from: 'phone', to: 'ia', time: '06:10', text: 'Atendendo a Luana' },
  { from: 'desk', to: 'whats', text: 'Bruno pediu preço' },
  { from: 'phone', to: 'sistema', time: '19:32', text: 'Renata cadastrada' },
  { from: 'desk', to: 'ia', text: 'Atendendo o Júlio' },
];
const URL = 'suaempresa.com.br';
// a ordem em que a luz monta a página do computador
const BUILD = ['d-nav', 'd-title', 'd-sub', 'd-btn', 'd-img'];
// cada peça do computador e o par dela no celular (a luz leva uma até a outra)
const PAIRS = [['d-nav', 'm-nav'], ['d-img', 'm-img'], ['d-title', 'm-title'], ['d-sub', 'm-sub'], ['d-btn', 'm-btn'], ['d-btn2', 'm-btn2']];
const PHONE = ['m-bar', 'm-nav', 'm-img', 'm-title', 'm-sub', 'm-btn', 'm-btn2'];

export function createSites(root, light, env) {
  const $ = (s) => root.querySelector(s);
  const $$ = (s) => [...root.querySelectorAll(s)];
  const tall = () => env.tall();
  const fmt = () => (tall() ? 't' : 'w');
  const vbw = () => (tall() ? 800 : 1600);
  const rnd = seeded(31);

  const plan = $('[data-plan]'), grid = $('.si-grid');
  const browser = $('[data-browser]'), phone = $('[data-phone]');
  const url = $('[data-url]'), lock = $('[data-lock]'), live = $('[data-live]');
  const countEl = $('[data-count]');
  const count = countEl ? odometer(countEl, 312) : null;
  const countWrap = countEl ? countEl.closest('.si-count') : null;
  const clock = odometer($('[data-clock]'), '23:47');
  const tap = $('[data-tap]'), cursor = $('[data-cursor]');
  const dests = Object.fromEntries($$('[data-dest]').map((el) => [el.dataset.dest, el]));
  const words = $$('[data-words]');
  let ci = 0, firstArrive = 0;

  // a peça existe neste formato? (decidido pelo estilo de posição, sem medir a tela)
  const has = (el) => !!el && el.style.getPropertyValue(`--x${fmt()}`) !== '';
  const parts = (k) => $$(`[data-part="${k}"]`).filter(has);
  const sk = (k) => $$(`[data-sk="${k}"]`);
  // caixa de uma peça em u (a partir do estilo inline)
  function box(el) {
    const st = el.style, f = fmt();
    const g = (k) => parseFloat(st.getPropertyValue(`--${k}${f}`)) || 0;
    return { x: g('x'), y: g('y'), w: g('w'), h: g('h') };
  }
  // onde a luz encosta em cada bloco: no começo do texto ou no meio da peça
  function anchor(k) {
    const b = box(parts(k)[0]);
    if (k === 'd-nav') return [b.x + 16, b.y + b.h / 2];
    if (k === 'd-title' || k === 'd-sub') return [b.x + 4, b.y + Math.min(b.h / 2, 30)];
    return [b.x + b.w / 2, b.y + b.h / 2];
  }
  // centro de uma peça que não tem posição própria (o selo "No ar" fica dentro da barra)
  function center(el) {
    const r = el.getBoundingClientRect(), R = root.getBoundingClientRect();
    if (!R.width) return [vbw() - 80, 54];
    const k = vbw() / R.width;
    return [(r.left + r.width / 2 - R.left) * k, (r.top + r.height / 2 - R.top) * k];
  }

  /* ---------- trilhos da luz (calculados no ócio e guardados por formato) ---------- */
  const tabs = {};
  const railEl = (k) => $(`.sc__svg--${fmt()} [data-rail="${k}"]`);
  function tab(k) {
    const key = fmt() + k;
    return tabs[key] || (tabs[key] = samplePath(railEl(k), 6));
  }
  function warm() {
    const run = () => $$(`.sc__svg--${fmt()} [data-rail]`).forEach((p) => tab(p.dataset.rail));
    if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 2000 }); else setTimeout(run, 300);
  }
  const wire = (s) => $(`.sc__svg--${fmt()} [data-wire="${s}"]`);
  // ponta do trilho e a direção em que a luz chega nela
  function tip(T) {
    const n = T.n, p = T.pts;
    const x = p[(n - 1) * 2], y = p[(n - 1) * 2 + 1];
    return [x, y, Math.atan2(y - p[(n - 2) * 2 + 1], x - p[(n - 2) * 2])];
  }

  function setDest(k, text) {
    for (const [key, el] of Object.entries(dests)) {
      if (key === k && text) el.querySelector('[data-done]').textContent = text;
      el.classList.toggle('is-lit', key === k);
    }
  }

  /* ---------- estado inicial: só o layout fantasma ---------- */
  function arm() {
    plan.style.visibility = 'visible';
    gsap.set(grid, { opacity: 0 });
    $$('.si-line, .si-x').forEach((p) => gsap.set(p, { autoAlpha: 1, drawSVG: '0%' }));
    gsap.set($$('.si-sk, .si-tag'), { autoAlpha: 0 });
    gsap.set([browser, phone], { autoAlpha: 0 });
    gsap.set($$('[data-part]'), { autoAlpha: 0, scale: 1 });
    words.forEach((el) => { el.innerHTML = wordsHTML(el.dataset.words); });
    url.textContent = '';
    gsap.set([lock, live, countWrap].filter(Boolean), { autoAlpha: 0 });
    if (count) count.set(312, true);
    clock.set('23:47', true);
    gsap.set(Object.values(dests), { autoAlpha: 0, y: 14 });
    setDest(null);
    $$('.wire').forEach((w) => { w.classList.remove('is-lit'); gsap.set(w, { drawSVG: '0%' }); });
    gsap.set(tap, { autoAlpha: 0, scale: 1 });
    gsap.set(cursor, { autoAlpha: 0, scale: 1, '--dx': 0, '--dy': 0 });
    ci = 0;
    warm();
    // a linha do tempo nasce no ócio: quando a cena aparecer, só falta dar o play
    idle(() => { if (!master) build(); });
  }

  /* ---------- uma peça fica pronta: o bloco cinza some e a de verdade aparece ---------- */
  function built(tl, k, at, a) {
    const els = parts(k);
    if (!els.length) return;
    const big = k.endsWith('img');
    const ghost = sk(k);
    if (ghost.length) tl.to(ghost, { autoAlpha: 0, duration: 0.3 }, at);
    els.forEach((el) => {
      if (el.dataset.words) {
        tl.set(el, { autoAlpha: 1 }, at);
        tl.add(revealWords(el, { stagger: 0.06 }), at + 0.02);
      } else {
        tl.fromTo(el, { autoAlpha: 0, scale: big ? 1.05 : 0.96 }, { autoAlpha: 1, scale: 1, duration: big ? 0.8 : 0.5, ease: 'expo.out', immediateRender: false }, at);
      }
    });
    if (a) tl.call(() => light.flash(a[0], a[1], { r: big ? 180 : 70, alpha: big ? 0.75 : 0.5 }), null, at);
  }

  // enxame: a página do computador vira luz e se remonta no celular
  function swarmParts() {
    const out = [];
    const n = tall() ? 4 : 5;
    PAIRS.forEach(([a, b], i) => {
      const dst = parts(b)[0];
      if (!dst) return;
      const A = box(parts(a)[0] || parts('d-title')[0]), B = box(dst);
      for (let j = 0; j < n; j++) {
        const x0 = A.x + A.w * (0.1 + 0.8 * rnd()), y0 = A.y + A.h * (0.2 + 0.6 * rnd());
        const x1 = B.x + B.w * (0.1 + 0.8 * rnd()), y1 = B.y + B.h * (0.2 + 0.6 * rnd());
        out.push({
          x0, y0, x1, y1,
          cx: (x0 + x1) / 2 + (rnd() - 0.5) * 140, cy: Math.min(y0, y1) - 70 - rnd() * 110,
          delay: i * 0.07 + rnd() * 0.14, dur: 0.55 + rnd() * 0.3, s: 7 + rnd() * 6, a: 0.55 + rnd() * 0.4,
        });
      }
    });
    return out;
  }

  /* ---------- montagem ---------- */
  function assembly() {
    const tl = gsap.timeline();
    const inPlan = (sel) => [...plan.querySelectorAll(`.sc__svg--${fmt()} ${sel}`)];
    const devLines = inPlan('[data-sk="browser"], [data-sk="phone"]');
    const blockLines = inPlan('.si-line, .si-x').filter((p) => !devLines.includes(p));

    // 1) o layout: contornos das telas, blocos cinza e etiquetas
    tl.to(grid, { opacity: 0.12, duration: 0.5 }, 0);
    tl.to(devLines, { drawSVG: '100%', duration: 0.75, ease: 'power2.inOut', stagger: 0.05 }, 0);
    tl.to(blockLines, { drawSVG: '100%', duration: 0.5, ease: 'power2.out', stagger: 0.03 }, 0.3);
    tl.to($$('.si-sk').filter(has), { autoAlpha: 1, duration: 0.3, stagger: 0.015 }, 0.2);
    tl.to($$('.si-tag').filter(has), { autoAlpha: 1, duration: 0.35, stagger: 0.05 }, 0.5);

    // 2) a luz entra pela borda e monta a página do computador, bloco por bloco
    let t = 0.95;
    const steps = BUILD.filter((k) => parts(k).length);
    let prev = [-30, anchor(steps[0])[1]];
    steps.forEach((k, i) => {
      const a = anchor(k);
      const T = lineTab(prev[0], prev[1], a[0], a[1]);
      const o = i === 0
        ? { dur: 0.34, ease: 'power2.in', tail: 90 }
        : { dur: Math.max(0.2, Math.min(0.36, T.L / 1500)), ease: 'power2.inOut', tail: 90 };
      tl.add(light.comet(T, { ...o, size: 0.8 }), t);
      const at = t + arriveAt(T, o);
      if (i === 0) {
        // a janela do navegador fica de verdade quando a luz chega
        tl.to(browser, { autoAlpha: 1, duration: 0.5 }, at - 0.05);
        tl.to(sk('browser'), { autoAlpha: 0, duration: 0.45 }, at);
        built(tl, 'addr', at);
      }
      built(tl, k, at, a);
      if (k === 'd-btn') {
        built(tl, 'd-btn2', at + 0.1);
        tl.call(() => light.burst(a[0], a[1], 2), null, at);
      }
      prev = a;
      t = at + (k === 'd-title' ? 0.32 : 0.1);
    });

    // 3) a luz leva a mesma página para o celular
    const S = t + 0.05;
    tl.add(light.swarm(swarmParts(), { total: 1.5 }), S);
    tl.to(phone, { autoAlpha: 1, duration: 0.5 }, S + 0.1);
    tl.to(sk('phone'), { autoAlpha: 0, duration: 0.5 }, S + 0.35);
    const mk = PHONE.filter((k) => parts(k).length);
    mk.forEach((k, i) => built(tl, k, S + 0.55 + i * 0.09));
    t = S + 0.55 + mk.length * 0.09 + 0.25;

    // 4) no ar: o endereço aparece, o selo acende e o layout se recolhe
    tl.to(lock, { autoAlpha: 1, duration: 0.3 }, t);
    tl.add(typeText(url, URL, 40), t + 0.05);
    tl.call(() => {
      const b = box(parts('addr')[0]);
      light.flash(b.x + b.w / 2, b.y + b.h / 2, { r: 130, alpha: 0.55 });
    }, null, t + 0.5);
    tl.to(live, { autoAlpha: 1, duration: 0.35 }, t + 0.55);
    tl.call(() => { const [x, y] = center(live); light.flash(x, y, { r: 80, alpha: 0.7 }); }, null, t + 0.55);
    tl.to(grid, { opacity: 0, duration: 0.6 }, t + 0.2);
    tl.set(plan, { visibility: 'hidden' }, t + 0.85);

    // 5) a página já nasce ligada ao resto: WhatsApp, IA e sistema
    const C = t + 0.6;
    tl.to($$(`.sc__svg--${fmt()} .wire`), { drawSVG: '100%', duration: 0.55, ease: 'power2.out', stagger: 0.04 }, C);
    tl.to(Object.values(dests), { autoAlpha: 1, y: 0, duration: 0.6, ease: 'expo.out', stagger: 0.08 }, C + 0.1);
    if (countWrap) tl.to(countWrap, { autoAlpha: 1, duration: 0.4 }, C + 0.2);
    return tl;
  }

  /* ---------- alguém toca em "Agendar" e a luz leva o contato ---------- */
  function contact(tl, at, c) {
    const k = `${c.from}:${c.to}`;
    let t = at;
    if (c.from === 'phone') {
      // no celular (a hora do celular é a da visita)
      tl.call(() => clock.set(c.time), null, t);
      t += 0.6;
      tl.fromTo(tap, { autoAlpha: 0, scale: 0.5 }, { autoAlpha: 1, scale: 1, duration: 0.16, ease: 'power2.out', immediateRender: false }, t);
      tl.to(parts('m-btn'), { scale: 0.95, duration: 0.1, ease: 'power1.inOut', yoyo: true, repeat: 1 }, t + 0.04);
      tl.to(tap, { autoAlpha: 0, scale: 1.4, duration: 0.5, ease: 'power2.out' }, t + 0.2);
      t += 0.14;
    } else {
      // no computador, o cursor vai até o botão e clica
      const [ox, oy] = tall() ? [150, -120] : [260, -160];
      tl.fromTo(cursor, { autoAlpha: 0, '--dx': ox, '--dy': oy }, { autoAlpha: 1, duration: 0.25, immediateRender: false }, t);
      tl.to(cursor, { '--dx': 0, '--dy': 0, duration: 0.75, ease: 'power3.inOut' }, t);
      tl.to(cursor, { scale: 0.86, duration: 0.09, yoyo: true, repeat: 1 }, t + 0.78);
      tl.to(parts('d-btn'), { scale: 0.95, duration: 0.1, ease: 'power1.inOut', yoyo: true, repeat: 1 }, t + 0.78);
      tl.to(cursor, { '--dx': 80, '--dy': 120, autoAlpha: 0, duration: 0.8, ease: 'power2.inOut' }, t + 1.3);
      t += 0.86;
    }
    // a luz corre pelo fio até o destino, que acende com o recado
    const T = tab(k);
    const o = { dur: Math.max(0.42, Math.min(1.05, T.L / 1150)), tail: 170 };
    const [ex, ey, dir] = tip(T);
    const segs = (railEl(k).dataset.segs || '').split(' ').map(wire).filter(Boolean);
    tl.call(() => segs.forEach((w) => w.classList.add('is-lit')), null, t);
    tl.add(light.comet(T, {
      ...o,
      onArrive: () => {
        light.flash(ex, ey, { r: tall() ? 90 : 110, alpha: 0.85 });
        light.burst(ex, ey, 2, { dir });
      },
    }), t);
    const arr = t + arriveAt(T, o);
    // o cartão apaga um instante antes, para o recado novo entrar com a luz
    tl.call(() => dests[c.to].classList.remove('is-lit'), null, Math.max(t, arr - 0.3));
    tl.call(() => setDest(c.to, c.text), null, arr);
    tl.call(() => segs.forEach((w) => w.classList.remove('is-lit')), null, arr + 1.3);
    return arr;
  }
  const visit = () => { if (count) count.set(count.value + 1); };

  /* ---------- ciclo de 11 s: um contato pelo celular e outro pelo computador ---------- */
  function cycle(first) {
    const tl = gsap.timeline();
    const D = 11;
    for (let t = 1.2; t < D; t += 1.4 + rnd() * 1.6) tl.call(visit, null, t);
    const a1 = contact(tl, first ? 0.2 : 0.5, CONTATOS[ci++ % CONTATOS.length]);
    contact(tl, 5.7, CONTATOS[ci++ % CONTATOS.length]);
    if (first) firstArrive = a1;
    tl.set({}, {}, D);
    return tl;
  }

  let master = null, settleAt = 0;
  function build() {
    master = gsap.timeline({ paused: true });
    const a = assembly();
    master.add(a, 0);
    const c0 = a.duration() + 0.3;
    master.add(cycle(true), c0);
    // quadro parado: a página no ar e o primeiro contato já entregue
    settleAt = c0 + firstArrive + 0.9;
    queue();
  }
  function queue() {
    master.call(() => {
      const now = master.time();
      master.getChildren(false, true, true).forEach((ch) => { if (ch.endTime() < now - 20) master.remove(ch); });
      master.add(cycle(false), master.duration());
      queue();
    }, null, master.duration());
  }

  // quadro completo e parado: usado quando a pausa é ligada antes de a cena tocar
  function settle() {
    if (!master) build();
    master.pause();
    master.seek(settleAt, false);
  }
  return {
    name: 'sites',
    arm,
    start() { if (!master) build(); master.play(); },
    pause() { master?.pause(); },
    resume() { if (!master) build(); master.play(); },
    settle,
    // mudou o formato (16:10 ↔ 4:5): refaz com os trilhos do formato novo, no mesmo estado
    reformat(state) {
      if (master) { master.kill(); master = null; }
      light.clear();
      arm();
      if (state === 'running') { build(); master.play(); }
      else if (state === 'paused') settle();
    },
    get timeline() { return master; },
  };
}
