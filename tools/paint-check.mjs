// Run after npm run build. Pass a previous index.html to check a baseline.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
const url = pathToFileURL(process.argv[2] || 'dist/index.html');
url.search = 'still=1';
const browser = await chromium.launch({ args: process.platform === 'darwin'
  ? ['--enable-gpu', '--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

// Reproject the two neighbouring frames onto the middle one. Counting changes
// at a fixed screen pixel would also count a perfectly steady moving edge.
function measure({ time, zoom, dx = 0, dz = 0, tick = 0, light: lighting, frames, w = 960, h = 480, walk = false }) {
  const { view, stage, at, U } = window.CAFE, gl = view.gl.getContext();
  view.size(w, h, 1, .75);
  const rgba = new Uint8Array(w * h * 4);
  function draw(i) {
    view.look(1.09 + dx * i, walk ? .397 : .433, zoom + dz * i);
    // Frozen guests, reflections and camera. Only the sun or clouds move.
    at(Date.parse(time) + tick * i, lighting === 'cloud' ? { cloud: .32 + .011*i } : {});
    if (lighting === 'sun') {
      const direction = U.uSunDir.value;
      direction.x += .00016*i;
      direction.normalize();
    }
    view.draw();
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    if (gl.getError() !== gl.NO_ERROR) throw Error('WebGL read failed');
    const light = new Float32Array(w * h);
    for (let j = 0; j < light.length; j++) {
      light[j] = .25 * rgba[j*4] + .6 * rgba[j*4+1] + .15 * rgba[j*4+2];
    }
    const frame = { light, rect: view.rect };
    if (walk) {
      const b = stage.bodies.find(b => b.open && b.seg.do === 'walk');
      if (!b) throw Error('Missing pedestrian in front of the shop');
      const p = view.cam.position.clone().set(b.x, b.y + .82, b.z).project(view.cam);
      frame.x = (p.x + 1) * w / 2;
      frame.y = (p.y + 1) * h / 2;
    }
    return frame;
  }
  function sample({ light, rect }, x, y) {
    const u = (x - rect.x) / rect.w * w - .5, v = (y - rect.y) / rect.h * h - .5;
    if (u < 0 || v < 0 || u >= w - 1 || v >= h - 1) return NaN;
    const col = Math.floor(u), row = Math.floor(v), i = row*w + col;
    const fx = u - col, fy = v - row;
    return (light[i]*(1-fx) + light[i+1]*fx)*(1-fy) + (light[i+w]*(1-fx) + light[i+w+1]*fx)*fy;
  }
  let prev = draw(0), mid = draw(1), rate = 0, peaks = 0, motion = 0;
  for (let i = 2; i < frames; i++) {
    const next = draw(i), r = mid.rect;
    let count = 0, flashes = 0, bright = 0;
    for (let y = 4; y < h - 4; y++) for (let x = 4; x < w - 4; x++) {
      // Follow the strips of glass and pavement on either side of the
      // walker. Exclude the torso and measure at fixed background points.
      if (walk) {
        const distance = Math.abs(x - mid.x) / h;
        if (distance < .057 || distance > .123 || Math.abs(y - mid.y) > .20 * h) continue;
      }
      const px = r.x + (x + .5) * r.w / w, py = r.y + (y + .5) * r.h / h;
      const l = mid.light[x + y*w], a = l - sample(prev, px, py), b = sample(next, px, py) - l;
      if (!Number.isFinite(a + b)) continue;
      count++;
      motion += Math.abs(a);
      if (a * b < 0 && Math.min(Math.abs(a), Math.abs(b)) > (walk ? 10 : 24)) {
        flashes++;
        if (a > 0) bright++;
      }
    }
    if (!count) throw Error('No overlapping pixels');
    rate += flashes / count;
    peaks += bright / count;
    prev = mid;
    mid = next;
  }
  if (!motion) throw Error('No motion detected');
  const ppm = n => Math.round(1e6 * n / (frames - 2));
  return { total: ppm(rate), bright: ppm(peaks) };
}

// Pre-filter history is valid for small continuous steps only. A camera
// cut or a different world must start with a clean frame.
function checkHistory(time) {
  const { view, at, setFinish } = window.CAFE, painter = view.paint;
  const render = (offset, x, zoom = 2) => {
    view.look(x, .45, zoom);
    at(time + offset);
    view.draw();
    return painter.u.uReuse.value;
  };
  const expect = (actual, expected, label) => {
    if (actual !== expected) throw Error('Incorrect paint history on ' + label);
  };
  view.size(960, 480);
  setFinish('midpoint');
  expect(render(0, 1), false, 'first frame');
  expect(render(41, 1.001), true, 'pan');
  expect(render(82, 1.001, 2.02), true, 'zoom');
  expect(render(123, 1.4), false, 'camera cut');
  expect(render(86400123, 1.4), false, 'next day');
  expect(render(123, 1.4), false, 'rewind');
  view.size(390, 780);
  expect(render(164, 1.4), false, 'resize');
  expect(render(205, 1.4), true, 'second portrait frame');
  painter.reset();
  expect(render(246, 1.4), false, 'town reset');
  setFinish('layered');
  expect(render(287, 1.4), false, 'Layered');
  setFinish('midpoint');
  expect(render(328, 1.4), false, 'return to Midpoint');
  if ('finish' in painter) {
    setFinish('combined');
    expect(render(369, 1.4), false, 'Midpoint to Combined');
    expect(render(410, 1.4), true, 'Combined');
    setFinish('midpoint');
    expect(render(451, 1.4), false, 'Combined to Midpoint');
  }
}

// Render each instant twice, with and without the preceding frame. This
// isolates light borrowed from the background from genuine walking motion.
function walkerTrail(finish) {
  const { view, stage, at, setFinish } = window.CAFE;
  const gl = view.gl.getContext(), W = 1512, H = 734, w = 208, h = 310;
  setFinish(finish);
  view.size(W, H);
  view.look(1.09, .397, 1.8);
  const read = (x, y) => {
    const data = new Uint8Array(w * h * 4);
    gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
    if (gl.getError() !== gl.NO_ERROR) throw Error('Walker read failed');
    return data;
  };
  let bright = 0;
  for (const dt of [650, 2680, 4700]) {
    const t = Date.parse('2027-03-24T08:11:39Z') + dt;
    view.paint.reset();
    at(t - 42);
    view.draw();
    at(t);
    view.draw();
    if (!view.paint.u.uReuse.value) throw Error('Lost background smoothing');
    const b = stage.bodies.find(b => b.z > 0 && b.seg.do === 'walk');
    if (!b) throw Error('Missing breakfast walker');
    const p = view.cam.position.clone().set(b.x, b.y + .82, b.z).project(view.cam);
    const x = Math.round(((p.x + 1) * W - w) / 2), y = Math.round(((p.y + 1) * H - h) / 2);
    const a = read(x, y);
    view.paint.reset();
    view.draw();
    const clean = read(x, y);
    for (let i = 0; i < a.length; i += 4) {
      const delta = .25*(a[i]-clean[i]) + .6*(a[i+1]-clean[i+1]) + .15*(a[i+2]-clean[i+2]);
      if (delta > 8) bright++;
    }
  }
  return bright;
}

try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url.href);
  await page.waitForFunction(() => window.CAFE, null, { timeout: 60000 });
  const time = '2027-06-18T13:22:10Z';
  const breakfast = '2027-03-24T08:11:44Z';
  const cases = {
    daylight: { time, zoom: 1, tick: 41, frames: 24 },
    shadow: { time: breakfast, zoom: 1, light: 'sun', frames: 48 },
    shadowClose: { time: breakfast, zoom: 2.15, light: 'sun', frames: 48 },
    cloudCover: { time: breakfast, zoom: 1, light: 'cloud', frames: 48 },
    pan: { time, zoom: 1.75, dx: .0009, frames: 32 },
    zoom: { time, zoom: 1.28, dz: .019, frames: 25 },
    portrait: { time, zoom: 1.02, dz: .008, frames: 24, w: 390, h: 780 },
    night: { time: '2027-06-01T22:15:00Z', zoom: 1.7, dx: .001, frames: 28 }
  };
  const styles = await page.evaluate(() => {
    const paint = window.CAFE.view.paint;
    // Older builds exposed just a boolean in still mode.
    window.CAFE.setFinish = name => {
      if ('finish' in paint) paint.finish = name;
      else paint.layered = name === 'layered';
    };
    return 'finish' in paint ? ['midpoint', 'layered', 'combined']
      : 'layered' in paint ? ['midpoint', 'layered'] : ['baseline'];
  });
  const switchable = styles.length > 1;
  const initial = await page.evaluate(() => window.CAFE.view.paint.finish);
  if (!process.argv[2]) assert.equal(initial, 'combined', 'Default paint finish');
  const temporal = await page.evaluate(() => 'uReuse' in window.CAFE.view.paint.u);
  if (temporal) await page.evaluate(checkHistory, Date.parse(time));
  if (switchable) {
    // The finishes must actually differ, then reproduce the same frame
    // when we return to the first one without advancing the simulation.
    const [different, restored] = await page.evaluate(({ t, styles }) => {
      const { view, at, setFinish } = window.CAFE;
      view.size(960, 480, 1, .75);
      at(Date.parse(t));
      const draw = finish => {
        setFinish(finish);
        view.draw();
        return view.gl.domElement.toDataURL();
      };
      const images = styles.map(draw);
      return [new Set(images).size === styles.length, draw(styles[0]) === images[0]];
    }, { t: breakfast, styles });
    assert.ok(different && restored, 'Brushwork must change and switch back cleanly');
  }
  if (styles.includes('combined')) {
    const before = await page.evaluate(walkerTrail, 'midpoint');
    const after = await page.evaluate(walkerTrail, 'combined');
    console.log('Bright walker trail pixels, Midpoint', before, 'Combined', after);
    assert.ok(before > 0 && after < before * .15, 'Walker left a bright trail');
    const walk = { time: '2027-03-24T08:11:39Z', zoom: 1.8, tick: 42, frames: 64, w: 1536, h: 768, walk: true };
    const flashes = {};
    for (const name of ['layered', 'combined']) {
      await page.evaluate(name => window.CAFE.setFinish(name), name);
      flashes[name] = (await page.evaluate(measure, walk)).bright;
    }
    console.log('Bright flashes beside the walker per million pixels per frame', flashes);
    if (!process.argv[2]) assert.ok(flashes.combined < flashes.layered * .6, 'Shopfront shimmer regression');
  }
  for (const style of styles) {
    if (switchable) await page.evaluate(name => window.CAFE.setFinish(name), style);
    for (const [name, shot] of Object.entries(cases)) {
      const { total, bright } = await page.evaluate(measure, shot);
      console.log(style, name, total, 'flashes per million pixels per frame,', bright, 'bright');
      // Allow for rasterizer differences. The camera tests keep time fixed.
      const limit = shot.light ? 5 : shot.tick ? 12 : 1200;
      if (total > limit) errors.push(style + ' ' + name + ' flicker regression');
      if (temporal && style !== 'layered' && ['pan', 'zoom', 'portrait'].includes(name) && bright > 150) {
        errors.push(style + ' ' + name + ' highlight regression');
      }
    }
  }
  if (switchable) {
    url.search = new URLSearchParams({ compare: '1', peek: '1', town: 'Kittisea', at: breakfast });
    await page.goto(url.href);
    await page.waitForFunction(() => window.CAFE && !document.getElementById('curtain'), null, { timeout: 60000 });
    const stage = await page.evaluateHandle(() => window.CAFE.stage);
    const start = await page.evaluate(() => window.CAFE.time());
    if (temporal) {
      assert.equal(await page.getAttribute('#' + (initial || 'layered'), 'aria-pressed'), 'true');
      await page.click('#midpoint');
      await page.waitForFunction(() => window.CAFE.view.paint.u.uReuse.value);
    }
    await page.click('#layered');
    assert.equal(await page.getAttribute('#layered', 'aria-pressed'), 'true');
    await page.waitForFunction(() => window.CAFE.view.paint.u.uLayered.value);
    await page.keyboard.press('1');
    await page.waitForFunction(() => !window.CAFE.view.paint.u.uLayered.value);
    assert.equal(await page.getAttribute('#midpoint', 'aria-pressed'), 'true');
    if (styles.includes('combined')) {
      await page.keyboard.press('3');
      await page.waitForFunction(() => window.CAFE.view.paint.u.uCombined.value);
      assert.equal(await page.getAttribute('#combined', 'aria-pressed'), 'true');
      assert.equal(await page.getAttribute('#midpoint', 'aria-pressed'), 'false');
    }
    assert.ok(await page.evaluate(s => window.CAFE.stage === s, stage));
    assert.ok(await page.evaluate(() => window.CAFE.time()) > start);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
