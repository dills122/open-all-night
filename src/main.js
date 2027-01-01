// Hangs the painting, winds the clock, and gets out of the way.
import { Stage } from './stage.js'; import { View, SHOP } from './view.js'; import { theTown, HOME } from './town.js'; import { found, SEED } from './mine.js'; import { U } from './light.js'; import { forgetPlans, plan } from './plan.js'; import { forgetLooks } from './looks.js'; import { forget, dayOf, OPENING, DAY, MIN } from './almanac.js'; import { clock, today, sky, who, since, describe } from './label.js'; import { makeSound } from './sound.js'; import { clamp, ramp } from './kit.js'; import { forgetSongs } from './radio.js'; import { warm, rehearse, done } from './ready.js'; import { comeUp, remember } from './opening.js';
const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.slice(1)), ask = (k) => h.get(k) ?? q.get(k), still = q.has('still'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const keep = (k, v) => { try { if (v === undefined) return localStorage.getItem('open-all-night:' + k); localStorage.setItem('open-all-night:' + k, v); } catch { /* private window */ } return null; };
// ---- whose town is it? The first time you look in, one gets made for you, and it's yours from then on. A link can take you to somebody else's ----
const local = () => Date.now() - new Date().getTimezoneOffset() * MIN; let own = null; if (!still) { const [seed, ...name] = (keep('town') ?? '').split(' '); if (SEED.test(seed) && name.length) own = { name: name.join(' '), seed }; }
const mine = () => { if (!own) { own = found(dayOf(local())); keep('town', `${own.seed} ${own.name}`); keep('days', ''); } return own; }, asked = ask('town') || (still && HOME);
let { name: town, seed } = asked ? { name: asked.slice(0, 24), seed: SEED.test(ask('seed') ?? '') ? ask('seed') : '' } : mine(), shift = 0; const isMine = () => !!own && town === own.name && seed === own.seed;
// a town with a seed keeps your time. The ones anybody can find by name all keep London's, so that everybody sees the same thing at once
const base = () => (seed ? local() : Date.now()), time = () => base() + shift; { const a = ask('at'); if (a) { const t = Date.parse(/Z$|[+-]\d\d:\d\d$/.test(a) ? a : a + 'Z'); if (Number.isFinite(t)) shift = t - base(); } }
const initialTown = theTown(town, seed);
// The renderer plans tomorrow as well. Ignore later saves when the clock moves back.
if (!still && !shift) await initialTown.load(dayOf(time()) + 1);
// if the graphics gave up here within the last day, go easy on them: [when, how often in a row]
const tired = ((keep('tired') ?? (/^tired /.test(window.name) ? window.name.slice(6) : null)) ?? '0 0').split(' ').map(Number), weary = Date.now() - tired[0] < 864e5 ? tired[1] : 0;
let stage, view; try { await Promise.all(['700 40px Caveat', '400 20px VT323', '700 40px "Cormorant Garamond"', '500 20px "Cormorant Garamond"'].map((f) => document.fonts.load(f))); stage = new Stage(); view = new View(stage.place, $('cv'), { msaa: +(q.get('msaa') ?? (weary ? 0 : 4)) }); view.stage = stage; } catch (e) { $('sorry').hidden = false; throw e; }
const finishes = ['midpoint', 'layered', 'combined'];
if (finishes.includes(q.get('paint'))) view.paint.finish = q.get('paint');
const at = (t, o = {}) => { stage.at(t, o); view.t = t / 1000; };
if (still) { window.CAFE = { stage, view, U, at }; $('curtain').hidden = true; } else open();

function open() {
  // ---- how good it can look here. Start in the middle and see how the machine feels about it ----
  const dpr = Math.min(devicePixelRatio || 1, 2.5), LEVELS = [[.55, .7], [.75, .75], [1, .75], [1.35, .75], [1.7, .75], [2, .75]].filter(([z], i) => i < 3 || z <= dpr + .01); let lv = Math.min(2, LEVELS.length - 1), best = weary ? Math.max(0, 2 - weary) : LEVELS.length - 1, slow = 0, quick = 0; const px = new Uint8Array(4), gl = view.gl.getContext();
  const size = () => view.size(Math.max(1, innerWidth), Math.max(1, innerHeight), LEVELS[lv][0], LEVELS[lv][1]);
  const cam = { x: 1, y: .5, z: 1 }, want = { x: 1, y: .5, z: 1 }; size(); if (innerWidth < innerHeight) want.x = 1.1; Object.assign(want, view.fit(want.x, want.y, want.z)); Object.assign(cam, want);
  const near = () => { const r = view.rect, cx = r.x + r.w / 2, cy = r.y + r.h / 2, dx = Math.max(0, SHOP[0] - cx, cx - SHOP[2]), dy = Math.max(0, SHOP[1] - cy, cy - SHOP[3]); return ramp(.62, .17, r.h) * ramp(.3, .02, Math.hypot(dx, dy)); };
  // ---- the clock on the card ----
  let [before = 0, lately = 0] = (keep('days') || '0 0').split(' ').map(Number); // the day you were last here, and the latest one
  const dress = (n) => { const me = isMine(), day = theTown().opened; if (me && !shift && n > lately) { before = lately; lately = n; keep('days', `${before} ${lately}`); } $('time').textContent = seed ? 'It keeps the same time you do.' : 'It runs on real time, set to London.'; $('whose').textContent = me ? `${town} was made for you ${n > day ? `on ${today(day * DAY + DAY / 2).replace(/^\w+, /, '')}, the first time you looked in` : 'today'}. Nobody else has it.` : seed ? `${town} belongs to whoever sent you here.` : `Anybody else looking in on ${town} right now sees exactly what you see.`; const x = me && !shift ? since(before, n) : ''; $('since').textContent = x; $('since').hidden = !x; $('later').hidden = !!x; $('bMine').hidden = me; $('bMine').textContent = own ? `Back to ${own.name}` : 'Make a town of your own'; $('seed').hidden = !seed; $('seed').textContent = `${town}’s seed is ${seed}`; $('then').min = new Date(day * DAY).toISOString().slice(0, 16); };
  let savedTown, savedDay;
  function saveDay(n) {
    if (shift) return;
    const current = theTown();
    if (current === savedTown && n === savedDay) return;
    savedTown = current;
    savedDay = n;
    void current.flush();
  }
  let shown = ''; const words = (t) => { const k = Math.floor(t / MIN) + town + seed; if (k === shown) return; shown = k; $('when').textContent = `${town}, ${today(t)}, ${clock(t)}`; $('sky').textContent = sky(t); $('who').textContent = who(t); dress(dayOf(t)); saveDay(dayOf(t)); $('cv').setAttribute('aria-label', describe(t, town)); if (!$('roll').hidden && page === dayOf(t)) slips(t); };
  // ---- the receipts ----
  let page = dayOf(time()); const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const slips = (t) => { const P = plan(page), T = dayOf(t), done = P.roll.filter((r) => r.t <= t).sort((a, b) => b.t - a.t), B = page === T && t < P.boardAt ? theTown().day(page - 1).board : P.board; $('rollDay').textContent = page === T ? 'Today' : page === T - 1 ? 'Yesterday' : today(page * DAY + DAY / 2); $('chalk').textContent = `${B.soup}\n${B.line}`; $('prev').disabled = page <= Math.min(OPENING, T); $('next').disabled = page >= T;
    $('slips').replaceChildren(...(done.length ? done.map((r) => { const li = el('li'), d = el('div'); li.append(el('time', new Date(r.t).toISOString().slice(11, 16)), d); if (r.label) d.append(el('b', r.label)); if (r.items) d.append(el('b', r.items)); if (r.note) d.append(el('i', r.note)); return li; }) : [el('li', 'Nothing yet. Give it a minute.', 'none')])); };
  const turn = (by) => { page = clamp(page + by, Math.min(OPENING, dayOf(time())), dayOf(time())); slips(time()); $('roll').firstElementChild.scrollTop = 0; }; $('prev').onclick = () => turn(-1); $('next').onclick = () => turn(1);
  const roll = (show = $('roll').hidden) => { $('roll').hidden = !show; $('bRoll').setAttribute('aria-expanded', show); document.body.classList.toggle('reading', show); if (show) { page = dayOf(time()); slips(time()); } (show ? $('rollShut') : $('card').hidden ? $('cv') : $('bRoll')).focus({ preventScroll: true }); wake(); }; $('bRoll').onclick = () => roll(); $('rollShut').onclick = () => roll(false);
  // ---- the card. Nobody has to read it. There's just a small light in the corner, in case they wonder ----
  const known = () => { document.body.classList.add('known'); try { localStorage.setItem('open-all-night', 'known'); } catch { /* private window */ } }; try { if (localStorage.getItem('open-all-night')) known(); } catch { /* private window */ }
  const card = (show = $('card').hidden) => { $('card').hidden = !show; $('tag').setAttribute('aria-expanded', show); document.body.classList.toggle('open', show); if (show) { known(); $('card').scrollTop = 0; $('card').focus({ preventScroll: true }); } else { $('back').hidden = true; tell($('town'), false); $('tag').focus({ preventScroll: true }); $('tag').blur(); } wake(); }; const tell = (f, on = f.hidden) => { f.hidden = !on; if (f.id === 'town') $('bTown').setAttribute('aria-expanded', on); if (on) f.scrollIntoView({ block: 'nearest' }); }; $('tag').onclick = () => card(true); $('shut').onclick = () => card(false);
  // ---- other towns, other times ----
  const go = () => { shown = ''; forget(); forgetPlans(); forgetLooks(); forgetSongs(); theTown(town, seed); stage.reset(); view.paint.reset(); snd?.reset(); page = dayOf(time()); words(time()); }, address = () => { const p = new URLSearchParams({ town }); if (seed) p.set('seed', seed); if (shift) p.set('at', new Date(time()).toISOString().slice(0, 16) + 'Z'); return '#' + p; };
  const link = () => { try { history.replaceState(null, '', isMine() && !shift ? location.pathname + location.search : address()); } catch { /* some frames won't let you */ } }, move = (to) => { const t = time(); ({ name: town, seed } = to); if (shift) shift = t - base(); go(); link(); }; addEventListener('hashchange', () => location.reload());
  $('town').onsubmit = (e) => { e.preventDefault(); const x = $('name').value.trim().replace(/\s+/g, ' ').slice(0, 24); if (x) move({ name: x[0].toUpperCase() + x.slice(1), seed: '' }); }; $('bMine').onclick = () => { move(mine()); $('name').value = town; };
  $('bLink').onclick = async () => { const b = $('bLink'), url = (top === window && /^http/.test(location.protocol) ? location.origin + location.pathname : document.querySelector('[property="og:url"]').content) + address(); try { await navigator.clipboard.writeText(url); b.textContent = 'Copied'; } catch { $('name').value = url; $('name').select(); b.textContent = 'It’s in the box. Copy it from there'; } setTimeout(() => { b.textContent = 'Copy a link to this town'; }, 4000); };
  $('bTown').onclick = () => { $('name').value = seed ? '' : town; tell($('town')); if (!$('town').hidden) $('name').select(); }; let knocks = 0; $('title').onclick = () => { if (++knocks >= 3) { knocks = 0; $('then').value = new Date(time()).toISOString().slice(0, 16); tell($('back'), true); } };
  $('back').onsubmit = (e) => { e.preventDefault(); const t = Date.parse($('then').value + 'Z'); if (Number.isFinite(t)) { shift = t - base(); go(); link(); } }; $('now').onclick = () => { shift = 0; go(); link(); };
  // ---- your lamp, and the sound ----
  const lamp = (on = !stage.lamp) => { stage.lamp = on; document.body.classList.toggle('lit', on); $('bLamp').setAttribute('aria-pressed', on); }; $('bLamp').onclick = () => lamp();
  // It always opens quiet. Then there's a speaker in the corner that asks, and once you've said yes, two sliders
  let snd = null, busy = false; const ears = $('ears'), sliders = [$('vMusic'), $('vFx')];
  const vol = () => sliders.map((e) => e.value / 100);
  const mixed = () => { for (const e of sliders) { e.style.setProperty('--v', e.value + '%'); keep(e.id, e.value); } snd?.mix(...vol()); heardAs(); }, heardAs = () => { const on = !!snd?.on, b = $('bSound'); ears.classList.toggle('on', on && vol().some((v) => v > 0)); ears.classList.toggle('live', on); $('mix').hidden = !on; b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Turn the sound off' : 'Turn the sound on'); $('say').textContent = on ? '' : 'Turn the sound on?'; if (on) ears.classList.add('heard'); };
  for (const e of sliders) { const v = keep(e.id); if (v !== null && v >= 0 && v <= 100) e.value = v; e.style.setProperty('--v', e.value + '%'); e.oninput = mixed; }
  const sound = async () => {
    if (busy) return;
    const b = $('bSound');
    if (!snd?.on && !vol().some((v) => v > 0)) {
      for (const e of sliders) e.value = e.defaultValue;
      mixed();
    }
    if (snd) { if (snd.on) snd.stop(); else snd.start(); return heardAs(); }
    busy = true; b.setAttribute('aria-busy', 'true'); $('say').textContent = 'One moment…'; try { const ctx = new (window.AudioContext ?? window.webkitAudioContext)(), raw = $('snd').textContent; ctx.resume(); snd = await makeSound(ctx, Uint8Array.from(atob(raw), (c) => c.charCodeAt(0)).buffer); snd.mix(...vol(), .001); snd.start(); heardAs(); } catch (e) { console.error(e); $('say').textContent = 'No sound here, sorry'; b.disabled = true; } busy = false; b.removeAttribute('aria-busy');
  };
  $('bSound').onclick = sound;
  let heard = 0;
  const hear = (hidden) => {
    if (!snd?.on) return;
    const n = performance.now();
    if (n - heard < 90) return;
    heard = n;
    snd.update(shownTime(), {
      frame: hidden ? null : view.rect,
      near: hidden ? 0 : near(),
      door: hidden ? 0 : stage.door ?? 0,
      flash: hidden ? 0 : stage.glows.reduce((a, g) => Math.max(a, g[3]), 0)
    });
  };
  setInterval(() => document.hidden && hear(true), 400);
  if (document.fullscreenEnabled) { $('full').hidden = false; $('full').onclick = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else { await document.documentElement.requestFullscreen(); card(false); await navigator.wakeLock?.request('screen'); } } catch { /* it's only a painting */ } }; }
  // ---- when nobody's touching anything, there's only the painting ----
  let rest = 0; const wake = (ms = 6500) => { document.body.classList.remove('idle'); clearTimeout(rest); rest = setTimeout(() => { if ($('roll').hidden && $('card').hidden && !$('tag').matches(':hover') && !ears.matches(':hover') && !ears.querySelector(':focus-visible')) document.body.classList.add('idle'); else wake(); }, ms); };
  for (const e of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'focusin']) addEventListener(e, () => wake(), { passive: true });
  // Switch finishes without restarting the clock, camera or town.
  if (q.has('compare')) {
    const select = (finish) => {
      view.paint.finish = finish;
      for (const name of finishes) $(name).setAttribute('aria-pressed', name === finish);
    };
    for (const name of finishes) $(name).onclick = () => select(name);
    select(view.paint.finish);
    $('brushes').hidden = false;
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.repeat || e.target.matches('input') || !$('card').hidden || !$('roll').hidden) return;
      const finish = finishes[Number(e.key) - 1];
      if (finish) select(finish);
    });
  }
  // ---- looking closer ----
  const cv = $('cv'), hands = new Map(); let pinch = 0, moved = 0, tap = 0; const spot = (x, y, r = view.frame(want)) => [r.x + x / innerWidth * r.w, r.y + (1 - y / innerHeight) * r.h], zoom = (k, x = innerWidth / 2, y = innerHeight / 2) => { const a = spot(x, y); want.z = clamp(want.z * k, 1, 6); const r = view.frame(want), b = [r.x + x / innerWidth * r.w, r.y + (1 - y / innerHeight) * r.h]; Object.assign(want, view.fit(want.x + a[0] - b[0], want.y + a[1] - b[1], want.z)); }, drag = (dx, dy) => { const r = view.frame(want); Object.assign(want, view.fit(want.x - dx / innerWidth * r.w, want.y + dy / innerHeight * r.h, want.z)); };
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); hands.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; if (hands.size === 1) moved = 0; cv.classList.add('held'); });
  cv.addEventListener('pointermove', (e) => { const p = hands.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; hands.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy); if (hands.size === 1) drag(dx, dy); else if (hands.size === 2) { const [a, b] = [...hands.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; drag(dx / 2, dy / 2); if (pinch) zoom(d / pinch, mx, my); pinch = d; } });
  const lift = (e) => { if (!hands.delete(e.pointerId)) return; pinch = 0; if (!hands.size) { cv.classList.remove('held'); if (moved < 8 && e.type === 'pointerup') { if (e.timeStamp - tap < 340) { want.z > 2.4 ? Object.assign(want, view.fit(innerWidth < innerHeight ? 1.1 : 1, .5, 1)) : zoom(2.6, e.clientX, e.clientY); tap = 0; } else { tap = e.timeStamp; if (!$('roll').hidden) roll(false); else if (!$('card').hidden) card(false); } } } }; cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 20 : 1), -120, 120) * (e.ctrlKey ? .012 : .0018)), e.clientX, e.clientY); }, { passive: false }); addEventListener('gesturestart', (e) => e.preventDefault());
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!$('roll').hidden) return roll(false); if (!$('card').hidden) return card(false); } if (e.target.matches('input:not([type=range])') || e.metaKey || e.ctrlKey || e.altKey) return; const s = innerWidth * .08, K = { ArrowLeft: () => drag(s, 0), ArrowRight: () => drag(-s, 0), ArrowUp: () => drag(0, s), ArrowDown: () => drag(0, -s), '+': () => zoom(1.25), '=': () => zoom(1.25), '-': () => zoom(.8), m: sound, l: () => lamp(), r: () => roll(), i: () => card(), '?': () => card() }[e.key]; if (K && !(e.key.startsWith('Arrow') && e.target.closest('aside,#card,#ears'))) { K(); e.preventDefault(); } });
  let stretched = false; addEventListener('resize', () => { stretched = true; }); cv.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); const n = Date.now() - tired[0] < 6e5 ? tired[1] + 1 : 1, note = `${Date.now()} ${n}`, back = () => location.reload(); keep('tired', note); if (keep('tired') !== note) window.name = 'tired ' + note;
    // once or twice it comes back by itself, lighter, and not before somebody looks. After that it hangs still until it's asked
    if (n > 2) { const c = $('curtain') ?? document.body.appendChild(Object.assign(document.createElement('div'), { id: 'curtain' })); c.className = 'again'; try { const l = Object.values(JSON.parse(keep('looks') ?? '{}')).sort((a, b) => b[0] - a[0])[0]; if (l && !c.querySelector('img')) c.prepend(Object.assign(new Image(), { src: l[1], alt: '' })); } catch { /* then a plain one */ } $('rests').hidden = false; $('rests').lastElementChild.onclick = back; }
    else if (document.hidden) document.addEventListener('visibilitychange', back, { once: true }); else setTimeout(back, 1500);
  });
  // ---- painting. The canvas goes blank whenever it changes size, so that only ever happens in the same breath as painting it again ----
  const paint = (t) => { at(t); view.draw(); }, clocked = (t) => { const a = performance.now(); paint(t); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - a; }, pace = calm ? 100 : 41;
  /** change how fine the painting is, by fading from the old one */
  const finer = (to, t) => { const G = $('ghost'); G.width = cv.width; G.height = cv.height; G.getContext('2d').drawImage(cv, 0, 0); G.className = 'on'; lv = to; size(); view.look(cam.x, cam.y, cam.z); paint(t); requestAnimationFrame(() => requestAnimationFrame(() => { G.className = 'off'; })); setTimeout(() => { if (G.className === 'off') { G.className = ''; G.width = G.height = 1; } }, 1700); };
  // before the curtain goes up: get everything ready, then paint a few and see how long they take, light ones first. The next step up is only tried if it looks like it would do
  const trial = async () => { size(); const t0 = performance.now(); paint(time()); await done(view.gl); const ms = performance.now() - t0; return ms > 250 ? ms : Math.min(clocked(time()), clocked(time())); }, cost = (i) => LEVELS[i][0] ** 2;
  const opening = async () => {
    at(time()); const { paint: P, cam: eye } = view, walkers = stage.bodies; await warm(view.gl, () => { view.draw(); P.maskWalkers(eye, walkers); });
    view.size(Math.max(1, innerWidth), Math.max(1, innerHeight), 90 / Math.max(90, innerHeight), .75); await rehearse(view.gl, () => paint(time()));
    lv = 0; for (let ms = await trial(); lv < best && (lv < 2 ? ms * cost(lv + 1) / cost(lv) < pace * .7 : ms < pace * .32);) { lv++; ms = await trial(); if (ms > pace * .7) { lv--; size(); break; } }
    await rise(); requestAnimationFrame(frame);
  };
  // While it's being painted nobody moves. Then the clock catches up, a little faster than it should for a few seconds, so that nobody has to jump
  let behind = 0, since0 = 0, slot = -1; const shownTime = () => time() - Math.max(0, behind - .2 * (performance.now() - since0)), hourAt = (t) => t / 36e5 % 24;
  const rise = async () => {
    const t0 = time(), from = performance.now(), again = !!keep('seen'); view.look(cam.x, cam.y, cam.z); paint(t0); words(t0);
    const how = await comeUp({ cv, curtain: $('curtain'), again, calm, begun: () => { performance.mark('opening:picture'); setTimeout(() => $('curtain').remove(), 1000); const T = $('tag'); T.hidden = ears.hidden = false; T.className = 'wait'; setTimeout(() => { ears.classList.remove('wait'); wake(8000); }, 4000); setTimeout(() => { T.className = ''; wake(); }, 6800); } });
    keep('seen', 1); behind = performance.now() - from; since0 = performance.now(); performance.mark('opening:living', { detail: how });
  };
  let last = 0, count = 0, first = true, rested = 0, painting = false, took = 0;
  const frame = (n) => { requestAnimationFrame(frame); if (painting /* one picture at a time, so that the rest of the computer gets its turn */ || n - last < pace - 6) return; const dt = Math.min(.2, (n - last) / 1000); last = n; if (stretched) { stretched = false; size(); Object.assign(want, view.fit(want.x, want.y, want.z)); } const k = calm ? 1 : 1 - Math.exp(-dt * 7); for (const a of ['x', 'y', 'z']) { cam[a] += (want[a] - cam[a]) * k; if (Math.abs(want[a] - cam[a]) < 1e-4) cam[a] = want[a]; } view.look(cam.x, cam.y, cam.z);
    const t = shownTime(); const began = performance.now(); if (++count % 12) paint(t); else { const ms = took > 150 ? (paint(t), took) : clocked(t); /* where a picture takes that long, nobody should have to stand and wait for it */ if (ms > pace * .85) slow++, quick = 0; else if (ms < pace * .25) quick++, slow = 0; else slow = quick = 0; if (n - rested > 5000) { if (slow > 2 && lv > 0) { best = lv - 1; finer(lv - 1, t); rested = n; slow = quick = 0; } else if (quick > 12 && lv < best) { finer(lv + 1, t); rested = n; slow = quick = 0; } } } painting = true; done(view.gl).then(() => { painting = false; took = performance.now() - began; }); words(t); hear(false);
    // next time, this is the first thing they see
    if (isMine() && !shift && cam.z < 1.02 && Math.floor(hourAt(t) / 3) !== slot && n - rested > 9e3) { slot = Math.floor(hourAt(t) / 3); view.draw(); remember(cv, hourAt(t), t / DAY, keep); }
    if (first) { first = false; rested = n; } };
  opening().catch((e) => { if (!gl.isContextLost()) $('sorry').hidden = false; throw e; }); if (q.has('peek')) window.CAFE = { stage, view, want, cam, time, finer, get lv() { return lv; }, get snd() { return snd; } };
}
