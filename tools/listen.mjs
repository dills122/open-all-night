// Render the browser mix offline. node tools/listen.mjs OUTDIR SECONDS 'name=2027-06-01T21:00Z{"near":1}'
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { build } from 'esbuild';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
const [out, duration, ...shots] = process.argv.slice(2);
const check = out === '--check';
const sec = check ? 16 : Number(duration);
if (check) shots.push(
  'breakfast=2027-03-24T08:11:44Z{"scene":true}',
  'street=2027-03-24T08:11:44Z{"scene":true,"mix":[0,0.7]}',
  'leftView=2027-03-24T08:11:44Z{"scene":true,"mix":[0,0.7],"frame":{"cx":0.5,"w":0.8}}',
  'rightView=2027-03-24T08:11:44Z{"scene":true,"mix":[0,0.7],"frame":{"cx":1.5,"w":0.8}}',
  'rain=2027-03-06T09:00:00Z{"scene":true,"mix":[0,0.7]}',
  'music=2027-03-24T08:11:44Z{"scene":true,"mix":[0.7,0]}',
  'muted=2027-03-24T08:11:44Z{"scene":true,"mix":[0,0]}',
  'traffic=2027-03-24T08:24:34Z{"scene":true,"mix":[1,1]}',
  'holiday=2026-12-25T09:07:44Z{"scene":true,"near":1}',
  'midnight=2026-12-31T23:59:56Z{"scene":true,"near":1,"mix":[1,1]}',
  'late=2027-06-01T22:15:44Z{"scene":true}'
);
if (!(sec > 0 && Number.isFinite(sec)) || !shots.length) throw Error('Expected OUTDIR SECONDS name=ISO_TIME');
if (!check) fs.mkdirSync(out, { recursive: true });
const script = await build({
  stdin: { contents: `
    import { makeSound } from './src/sound.js';
    import { theTown } from './src/town.js';
    import { Stage } from './src/stage.js';
    window.listen = { makeSound, theTown, Stage };
  `, resolveDir: process.cwd() }, bundle: true, write: false, format: 'iife'
});

async function render({ bin, t, o, sec, check }) {
  const { makeSound, theTown, Stage } = window.listen;
  theTown();
  const stage = o.scene ? new Stage() : null;
  const data = Uint8Array.from(atob(bin), c => c.charCodeAt(0)).buffer;
  const rate = 24000, ctx = new OfflineAudioContext(2, rate * sec, rate);
  const sound = await makeSound(ctx, data);
  sound.start();
  if (o.mix) sound.mix(...o.mix, .001);
  if (o.only) {
    const { radio, crowd, out2, roomOut, cups, small } = sound.parts;
    if (o.only !== 'radio') radio.disconnect();
    if (o.only !== 'crowd') crowd.disconnect();
    if (o.only !== 'out') out2.disconnect();
    if (o.only === 'out') roomOut.disconnect();
    cups.disconnect();
    small.disconnect();
  }
  function update(x) {
    const time = t + Math.round(x * 1000);
    stage?.at(time);
    const door = stage ? stage.door : Number(!!o.door && x > 4 && x < 6);
    const flash = stage ? stage.glows.reduce((a, g) => Math.max(a, g[3]), 0)
      : Number(!!o.flash && x % 4.6 > 1.2 && x % 4.6 < 1.6);
    sound.update(time, { ...o, door, flash });
  }
  update(0);
  const ticks = [];
  for (let i = 1; i / 10 < sec; i++) {
    ticks.push(ctx.suspend(i / 10).then(() => {
      try { update(ctx.currentTime); } finally { ctx.resume(); }
    }));
  }
  const [buffer] = await Promise.all([ctx.startRendering(), ...ticks]);
  const samples = new Int16Array(buffer.length * 2);
  let peak = 0, sum = 0, left = 0;
  for (let channel = 0; channel < 2; channel++) {
    const values = buffer.getChannelData(channel);
    for (let i = 0; i < values.length; i++) {
      const v = values[i];
      if (!Number.isFinite(v)) throw Error('Invalid sample');
      peak = Math.max(peak, Math.abs(v));
      sum += v * v;
      if (!channel) left += v * v;
      samples[i * 2 + channel] = Math.max(-1, Math.min(1, v)) * 32767;
    }
  }
  const rms = Math.sqrt(sum / samples.length);
  if (check) return { peak, rms, balance: sum ? (sum - 2 * left) / sum : 0 };
  const bytes = new Uint8Array(samples.buffer);
  let raw = '';
  for (let i = 0; i < bytes.length; i += 32768) raw += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return { peak, rms, pcm: btoa(raw), rate };
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.on('pageerror', e => console.error(e.message));
  await page.setContent('<p>');
  await page.addScriptTag({ content: script.outputFiles[0].text });
  const bin = fs.readFileSync('assets/sound.bin').toString('base64');
  const balance = {};
  for (const shot of shots) {
    const [, name, time, options] = shot.match(/^([^=]+)=([^{]+)({.*})?$/);
    const t = Date.parse(time), o = options ? JSON.parse(options) : {};
    if (!Number.isFinite(t)) throw Error('Invalid time');
    const r = await page.evaluate(render, { bin, t, o, sec, check });
    const db = 20 * Math.log10(r.rms + 1e-9);
    console.log(name.padEnd(10), 'peak', r.peak.toFixed(3), 'rms', db.toFixed(1), 'dB');
    if (check) {
      balance[name] = r.balance;
      // Leave headroom even on the near view at full volume. Check the
      // effects separately so a louder radio cannot hide a missing street.
      const ceiling = { street: -36, breakfast: -30, music: -30, late: -30, holiday: -32 }[name] ?? -20;
      if (name === 'muted' ? r.peak > .0001 : r.peak > .85 || db < -55 || db > ceiling)
        throw Error('Unexpected level in ' + name);
      continue;
    }
    const d = Buffer.from(r.pcm, 'base64'), h = Buffer.alloc(44);
    h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8);
    h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22);
    h.writeUInt32LE(r.rate, 24); h.writeUInt32LE(r.rate * 4, 28); h.writeUInt16LE(4, 32);
    h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40);
    fs.writeFileSync(out + '/' + name + '.wav', Buffer.concat([h, d]));
  }
  // An identical walk should sound further right when looking to its left.
  if (check && !(balance.leftView > balance.street + .02 && balance.street > balance.rightView + .02))
    throw Error('Street sounds did not follow the camera ' + JSON.stringify(balance));
} finally {
  await browser.close();
}
