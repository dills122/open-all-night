// What you can hear from across the road: the harbor, the weather, and a warm room behind glass.
import { clamp, ramp, dice, mix, drift } from './kit.js';
import { weather, sun, tide } from './heavens.js';
import { now } from './plan.js';
import { dark, dayOf, H, special } from './almanac.js';
import { playing } from './radio.js';
import { footfalls, laneAt, seatedInside, streetPan } from './street.js';
const DESK = { pn: [.95, -.05, .009, .55], gl: [.3, .2, .002, .6], vcP: [.85, -.1, .002, .14], cb: [.95, 0, .006, .25], clS: [.26, .2, .024, .28], fl: [.5, .1, .04, .14], vln: [.45, -.2, .1, .4], vla: [.45, .15, .12, .4], vc: [.5, .2, .1, .4] };
const unpack = (bin) => { const n = new DataView(bin).getUint32(0, true); return [JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, n))), 4 + n]; };
export async function makeSound(ctx, bin) {
  const g = (v, to) => { const n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); return n; }, f = (type, fr, q = .7, gain) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = fr; n.Q.value = q; if (gain) n.gain.value = gain; return n; }, chain = (...n) => { n.reduce((a, b) => (a.connect(b), b)); return n[0]; }, pan = (v, to) => { const n = ctx.createStereoPanner(); n.pan.value = v; if (to) n.connect(to); return n; };
  const [idx, off] = unpack(bin), I = {}; await Promise.all(Object.entries(idx).filter(([k]) => k in DESK || k === 'room').flatMap(([k, L]) => L.map(async ([key, o, l]) => { const buf = await ctx.decodeAudioData(bin.slice(off + o, off + o + l)), d = buf.getChannelData(0); let pk = 0, on = 0; for (let i = 0; i < d.length; i++) pk = Math.max(pk, Math.abs(d[i])); while (on < 4000 && Math.abs(d[on]) < pk * .02) on++; (I[k] ??= []).push({ key, buf, on: on / buf.sampleRate }); }))); for (const k in I) I[k].sort((a, b) => a.key - b.key);
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = .01; comp.release.value = .3; const out = g(0, ctx.destination), trim = g(.57), soft = ctx.createWaveShaper(); soft.curve = Float32Array.from({ length: 4097 }, (_, i) => { const x = i / 1024 - 2, a = Math.abs(x); return Math.sign(x) * (a < .7 ? a : .7 + .27 * Math.tanh((a - .7) / .27)); }); /* however loud it gets, it never crackles */ chain(comp, trim, soft, out); const S = { ctx, on: false, out };
  const ir = (sec, dec, tone, pre = 0) => { const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate); let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1; for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const t = i / ctx.sampleRate - pre; l += (rnd() - l) * tone; d[i] = t < 0 ? 0 : l * Math.exp(-t * dec) * Math.min(1, t / .004); } } return b; };
  // ---- the room, and the glass in front of it ----
  const windowPan = pan(0, comp);
  const glass = f('lowpass', 800, .5), glass2 = f('lowpass', 1600, .4), roomOut = g(.8, windowPan), inside = g(1);
  chain(inside, glass, glass2, roomOut);
  const walls = ctx.createConvolver(); walls.buffer = ir(.7, 9, .45); walls.connect(g(.29, inside));
  // music comes through the glass one way and everything else another, so each can have its own slider
  const music = g(1), room = g(1, inside), small = g(1, walls), street = g(1, comp); music.connect(g(.75, inside)); music.connect(walls);
  // ---- outside ----
  const out2 = g(1, street), bay = ctx.createConvolver(); bay.buffer = ir(3.4, 1.7, .22, .03); bay.connect(g(.4, out2)); const snowy = f('lowpass', 9000, .4); snowy.connect(out2);
  // Crossfade into a continuation of the noise, with constant power.
  // Replaying the last few milliseconds made a rhythmic dip in the rain.
  const loopEnd = ctx.sampleRate * 4, blend = Math.round(ctx.sampleRate * .08);
  const noise = ctx.createBuffer(1, loopEnd + blend, ctx.sampleRate);
  {
    const d = noise.getChannelData(0);
    let s = 11;
    for (let i = 0; i < d.length; i++) d[i] = ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
    for (let i = 0; i < blend; i++) {
      const a = i / blend * Math.PI / 2;
      d[i] = d[loopEnd + i] * Math.cos(a) + d[i] * Math.sin(a);
    }
  }
  const hiss = (rate = 1, at = 0) => {
    const s = ctx.createBufferSource();
    s.buffer = noise; s.loop = true; s.loopEnd = loopEnd / ctx.sampleRate;
    s.playbackRate.value = rate;
    s.start(0, at);
    return s;
  };
  // Cancel both sounding notes and ones scheduled just ahead when the
  // listener changes town, rewinds or comes back from a suspended tab.
  const live = new Set();
  const watch = (source, gain) => {
    live.add(gain);
    source.onended = () => { live.delete(gain); gain.disconnect(); };
  };
  const burst = (t, to, type, fr, q, atk, d, v, sweep) => { const s = ctx.createBufferSource(), b = f(type, fr, q), a = g(0, to); t = Math.max(ctx.currentTime, t); s.buffer = noise; s.connect(b); b.connect(a); if (sweep) { b.frequency.setValueAtTime(fr, t); b.frequency.exponentialRampToValueAtTime(sweep, t + atk + d); } a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(v, t + atk); a.gain.setTargetAtTime(0, t + atk, d / 4); s.start(t, dice('n', t.toFixed(2)) * 3); s.stop(t + atk + d * 1.6); watch(s, a); };
  /** a ringing thing: [how many times the note, how loud, how long] */
  const ring = (t, to, fr, v, parts, atk = .002) => { t = Math.max(ctx.currentTime, t); for (const [m, l, d] of parts) { const o = ctx.createOscillator(), a = g(0, to); o.frequency.value = fr * m; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(v * l, t + atk); a.gain.setTargetAtTime(0, t + atk, d / 4); o.connect(a); o.start(t); o.stop(t + atk + d * 1.5); watch(o, a); } };
  // Keep the radio small and warm. No announcer in the rests.
  const radio = g(0, music), set = f('highpass', 90, .6), desk = {};
  chain(set, f('lowpass', 3600, .5), radio);
  for (const [k, [v, p]] of Object.entries(DESK)) desk[k] = g(v, pan(p, set));
  const note = (inst, midi, t, dur, vel) => { if (inst === 'tap') return burst(t, set, 'bandpass', 5200, .5, .012, .16, .035 * vel); if (inst === 'swish') return burst(t, set, 'bandpass', 2100, .5, dur * .45, dur * .5, .014 * vel); const L = I[inst]; let s = L[0]; for (const x of L) if (Math.abs(x.key - midi) < Math.abs(s.key - midi)) s = x; const rate = 2 ** ((midi - s.key) / 12), [, , atk, rel] = DESK[inst], src = ctx.createBufferSource(), a = g(0, desk[inst]); t = Math.max(ctx.currentTime, t); src.buffer = s.buf; src.playbackRate.value = rate; src.connect(a); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(vel, t + atk); a.gain.setValueAtTime(vel, t + Math.max(atk, dur)); a.gain.setTargetAtTime(0, t + Math.max(atk, dur), rel / 2.5); src.start(t, s.on); src.stop(t + Math.max(atk, dur) + rel * 2.4); watch(src, a); };
  let tune = null, base = 0, ni = 0;
  // These are the two existing nine-person recordings. No exposed solo
  // voices, even close to the glass. Overlap long, soft-edged sections.
  const crowd = g(0), voices = f('lowpass', 370, .5);
  chain(crowd, f('highpass', 125, .5), voices, room);
  // Disperse syllables in the room reflections before they reach the glass.
  const diffuse = ctx.createConvolver();
  diffuse.buffer = ir(1.1, 5.4, .42);
  diffuse.connect(crowd);
  let nextVoices = 0;
  function murmur(at, t) {
    const group = I.room, key = Math.floor(t / 1000);
    const src = ctx.createBufferSource(), a = g(0, diffuse);
    src.buffer = group[Math.floor(dice('voices', key) * group.length)].buf;
    src.playbackRate.value = .94 + .09 * dice('rate', key);
    const len = 11 + dice('phrase', key) * 5;
    const offset = 1 + (src.buffer.duration - len * 1.04 - 3) * dice('part', key);
    src.connect(a);
    a.gain.setValueAtTime(0, at);
    a.gain.linearRampToValueAtTime(1, at + 3);
    a.gain.setValueAtTime(1, at + len - 3);
    a.gain.linearRampToValueAtTime(0, at + len);
    src.start(at, offset);
    src.stop(at + len + .05);
    watch(src, a);
    nextVoices = at + len - 3;
  }
  const layer = (type, fr, q, rate, p, to = snowy) => { const b = f(type, fr, q), a = g(0); hiss(rate, Math.abs(p) * 2).connect(b); b.connect(a); const pn = pan(p, to); a.connect(pn); return { a: a.gain, b: b.frequency, p: pn.pan }; };
  const waves = [-.7, -.35, -.55].map((p, i) => layer('lowpass', 400, .3, .5 + i * .13, p));
  const wind = [layer('bandpass', 320, .7, .7, -.4), layer('bandpass', 520, .7, .8, .45)];
  const rain = [layer('bandpass', 2300, .35, 1, -.3), layer('bandpass', 3200, .3, .9, .35)];
  const roof = layer('lowpass', 700, .4, .8, 0), far = layer('lowpass', 220, .55, .4, .08);
  // Two short, dark reflections off the shopfronts. Only sounds on the
  // pavement and road reach them. The harbour and the radio stay clear.
  const pavement = g(.98, snowy);
  const stone = f('lowpass', 1550, .5);
  chain(pavement, f('highpass', 165, .5), stone);
  for (const [seconds, side, gain] of [[.024, -.65, .14], [.046, .6, .095]]) {
    const delay = ctx.createDelay(.1);
    delay.delayTime.value = seconds;
    delay.channelCountMode = 'explicit';
    delay.channelCount = 1;
    chain(stone, delay, g(gain), pan(side, snowy));
  }
  const lanes = [-1, 1].map(dir => ({
    dir, tyres: layer('bandpass', 680, .65, .85 + dir * .05, dir * .65, pavement),
    motor: layer('lowpass', 170, .85, .4 + dir * .06, dir * .65, pavement)
  }));
  const latch = pan(.36, pavement);
  const cups = g(1, room);
  const go = (p, x, k = .4) => p.setTargetAtTime(x, ctx.currentTime, k);
  let last = null, slowAt = null, w, night, heads, opened, scheduledUntil, nextCup, nextBoom;
  S.reset = () => {
    last = slowAt = null;
    tune = null;
    nextVoices = nextCup = nextBoom = 0;
    go(crowd.gain, 0, .1);
    for (const a of live) {
      a.gain.cancelScheduledValues(ctx.currentTime);
      a.gain.setTargetAtTime(0, ctx.currentTime, .025);
    }
    live.clear();
  };

  function surroundings(t, tracks, off) {
    w = weather(t);
    night = ramp(4, -8, sun(t).alt);
    heads = seatedInside(tracks, t);
    go(crowd.gain, .021 * ramp(1, 9, heads), 3);
    go(radio.gain, off ? 0 : mix(.84, .71, ramp(6, 18, heads)), .6);
    const sec = t / 1000;
    const bustle = (.6 + .4 * drift(sec / 13, 'road')) * (1 - .78 * night);
    go(far.a, (.028 + .048 * bustle) * (special(dayOf(t)).regatta ? 1.2 : 1), 3);
    go(far.b, 145 + 165 * bustle, 2);
    const sea = .012 + .015 * w.wind;
    waves.forEach((q, i) => {
      const u = (sec * (.045 + i * .009) + i / 3) % 1;
      const k = Math.sin(Math.PI * u) ** 2;
      go(q.a, sea * (.3 + k * (.55 + .22 * tide(t))), 2);
      go(q.b, 200 + 300 * k, 1.6);
    });
    wind.forEach((q, i) => {
      const k = .6 + .35 * drift(sec / 8, i);
      go(q.a, .025 * w.wind * k, 2);
      go(q.b, (i ? 420 : 230) * (1 + .3 * k * w.wind), 2);
    });
    // A gust reaches one side of the road a little before the other.
    rain.forEach((q, i) => {
      const gust = drift((sec - i * 1.4) / 5, 'shower');
      go(q.a, (.016 + .002 * gust) * w.rain, 1.2);
      go(q.b, (i ? 3200 : 2300) * (1 + .12 * gust), 1.5);
    });
    go(roof.a, (.018 + .003 * drift(sec / 4, 'roof')) * w.rain, 1.5);
    go(snowy.frequency, w.snow > .05 ? 1650 : 7000, 2);
  }

  function passing(cars, t, frame) {
    for (const { dir, tyres, motor } of lanes) {
      const { level, pan, body } = laneAt(cars, t, dir);
      const wet = w.rain, nearLane = dir > 0 ? 1 : .78;
      go(tyres.a, level * nearLane * (.025 + .018 * wet) * (1 - .6 * w.snow), .22);
      go(tyres.b, 570 + 780 * wet + level * 165, .25);
      go(motor.a, body * nearLane * .066, .2);
      go(motor.b, 155 + 45 * level - 34 * dir * pan, .22);
      const position = streetPan(pan, frame, dir > 0 ? .28 : .36);
      for (const q of [tyres, motor]) go(q.p, position, .12);
    }
  }

  function steps(tracks, from, until, t, c, frame) {
    const events = footfalls(tracks, from, until);
    for (const step of events) {
      const at = Math.max(c, c + (step.time - t) / 1000);
      const to = pan(streetPan(step.pan, frame), pavement);
      const gain = step.level * (.52 + .44 * step.touch) * (1 - .6 * w.snow) / Math.sqrt(events.length);
      // The muted heel lands first, followed by the sole brushing the flags.
      burst(at, to, 'lowpass', 195 + 160 * step.shoe, .85, .007, .085, .13 * gain);
      const sole = at + .018 + .014 * (1 - step.touch);
      burst(sole, to, 'bandpass', 720 + 690 * step.shoe, .8, .008, .07, .027 * gain, 450);
      burst(sole + .036, to, 'bandpass', 1650 + w.rain * 600, .5, .02, .12, .009 * gain, 830);
    }
  }

  // Rain landing on the sill and flags. Pick a jittered instant per
  // town-clock interval, so the texture is independent of frame rate.
  function drops(from, until, t, c, frame) {
    if (w.rain < .05) return;
    for (let i = Math.floor(from / 260); i <= Math.floor(until / 260); i++) {
      const time = (i + dice('drop', i)) * 260;
      if (time <= from || time > until || dice('fall', i) > .18 + .7 * w.rain) continue;
      const side = dice('sill', i) < .5 ? -.32 : .4;
      const spot = side + .2 * (dice('spot', i) - .5);
      const to = pan(streetPan(spot, frame), pavement);
      const size = dice('dropSize', i);
      const tone = 850 + 1750 * (1 - size);
      burst(c + (time - t) / 1000, to, 'bandpass', tone, 1.2, .003,
        .04 + .055 * size, (.01 + .013 * size) * Math.sqrt(w.rain), tone * .65);
    }
  }

  function doorSound(c, door) {
    if (!opened && door > .18) {
      opened = true;
      burst(c, latch, 'bandpass', 650, 1.1, .006, .09, .043);
      burst(c + .04, latch, 'bandpass', 410, 1.3, .05, .32, .024, 240);
      ring(c + .08, latch, 1050, .0018, [[1, 1, .38], [1.55, .38, .24]], .012);
    } else if (opened && door < .05) {
      opened = false;
      burst(c, latch, 'lowpass', 245, .8, .009, .19, .13);
      burst(c + .048, latch, 'bandpass', 710, 1.1, .005, .085, .038);
    }
  }

  /** t is town time in milliseconds. All scheduling uses the audio clock. */
  S.update = (t, { frame, near = 0, door = 0, flash = 0, aside = 0 } = {}) => {
    const c = ctx.currentTime;
    if (last !== null && (t < last || t - last > 1500)) S.reset();
    if (last === null) {
      last = scheduledUntil = t;
      opened = door > .12;
    }
    const { plan: P, tracks } = now(t), off = dark(t);
    if (slowAt === null || t - slowAt >= 1000) {
      slowAt = t;
      surroundings(t, tracks, off);
    }
    const through = clamp(near * .72 + door * .19);
    // Point sounds follow the camera more than the wide café windows.
    go(latch.pan, streetPan(.36, frame), .16);
    go(windowPan.pan, .28 * (streetPan(.07, frame) - .07), .55);
    // Distant traffic drifts along the quay and barely moves with the view.
    go(far.p, .08 + .09 * drift(t / 17000, 'quay') + .11 * streetPan(0, frame), 1.2);
    go(voices.frequency, 370 + 110 * door + 45 * near, .28);
    go(glass.frequency, 1500 + 2300 * through, .42);
    go(glass2.frequency, 2800 + 2000 * through, .45);
    go(roomOut.gain, (.76 + .26 * through) * (1 - .35 * aside), .55);
    go(out2.gain, 1 - .25 * near, .6);

    const current = playing(t);
    if (!tune || tune.start !== current.start) {
      tune = current;
      base = c + (tune.start - t) / 1000;
      ni = 0;
    }
    while (ni < tune.notes.length && base + tune.notes[ni][0] < c - .02) ni++;
    while (!off && ni < tune.notes.length && base + tune.notes[ni][0] < c + 1.2) {
      const [s, i, p, d, v] = tune.notes[ni++];
      // The older holiday arrangements have stronger winds and strings.
      note(i, p, base + s, d, tune.kind === 'song' ? v : v * .62);
    }
    if (heads >= 2 && nextVoices < c + .5) murmur(Math.max(c + .05, nextVoices), t);
    passing(P.cars, t, frame);
    // Share a short look-ahead window. Allow a slightly late footfall,
    // but never replay missed rain or pile up sounds after a long frame.
    const until = t + 180;
    drops(Math.max(scheduledUntil, t), until, t, c, frame);
    steps(tracks, Math.max(scheduledUntil, t - 45), until, t, c, frame);
    scheduledUntil = until;
    doorSound(c, door);

    const due = (x) => x > last && x <= t;
    if (c >= nextCup && P.cups.some(q => due(q.a) || due(q.b))) {
      nextCup = c + 2.5;
      burst(c, cups, 'bandpass', 640, .8, .003, .09, .036);
      ring(c + .03, small, 1300 + dice('cup', t) * 360, .011, [[1, 1, .14], [2.18, .35, .08]]);
    }
    // A single distant clock strike. Ferry departures and the fireworks
    // still belong to the harbor, well behind the street.
    const hour = Math.floor(t / H) * H;
    if (due(hour) && night < .6)
      ring(c + .1, bay, 325, .006, [[.5, .42, 4], [1, 1, 3], [1.48, .3, 2]], .025);
    for (const [a, b] of P.ferry) if (due(a - 4 * 6e4) || due(b - 2e4))
      ring(c + .1, bay, 98, .008, [[1, 1, 4], [1.498, .55, 3]], .48);
    if (flash > .8 && c >= nextBoom) {
      nextBoom = c + 1.2;
      burst(c + .35, bay, 'lowpass', 115, .5, .025, .7, .11);
    }
    last = t;
  };

  /** two sliders, 0 to 1. The painter's own idea of loud is at .7 */
  const loud = (v) => (clamp(v) / .7) ** 1.7; S.mix = (m, e, k = .06) => { go(music.gain, loud(m), k); for (const n of [room, small, street]) go(n.gain, loud(e), k); };
  S.start = () => {
    S.on = true;
    if (ctx.state === 'suspended' && !ctx.startRendering) ctx.resume();
    out.gain.cancelScheduledValues(ctx.currentTime);
    go(out.gain, 1, .7);
  };
  S.stop = () => {
    S.on = false;
    S.reset();
    out.gain.cancelScheduledValues(ctx.currentTime);
    go(out.gain, 0, .25);
    setTimeout(() => !S.on && !ctx.startRendering && ctx.suspend(), 1500);
  };
  S.radio = () => tune;
  S.parts = { radio, crowd, out2, roomOut, cups, small };
  return S;
}
