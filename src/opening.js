// How the painting comes up. The first time somebody looks in, it gets painted in front of them. After that it comes out of a blur.
// Every town looks different and no evening is like the last, so the picture is always the café's own, as it is at that moment.
import BRUSH from 'painter:text';
const nap = (ms) => new Promise((ok) => setTimeout(ok, ms)), soon = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
const able = () => typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && 'transferControlToOffscreen' in HTMLCanvasElement.prototype;
/** cv: the painting, just drawn. Settles when it's done, or says no if there's no brush here */
async function painted(cv, curtain, tone, begun) {
  const shot = new Promise((ok) => cv.toBlob(ok, 'image/jpeg', .94)), over = document.createElement('canvas'), paper = over.transferControlToOffscreen(), url = URL.createObjectURL(new Blob([BRUSH], { type: 'text/javascript' })); let brush;
  try {
    brush = new Worker(url); const word = (k) => new Promise((ok, no) => { brush.addEventListener('message', ({ data }) => { if (data[k]) ok(); if (data.failed) no(Error(data.failed)); }); brush.addEventListener('error', () => no(Error('no brush'))); });
    const on = word('begun'), off = word('finished'); off.catch(() => {}); on.catch(() => {}); const picture = await shot; if (!picture) throw Error('no picture'); brush.postMessage({ canvas: paper, picture, tone, rich: matchMedia('(pointer:coarse)').matches ? .6 : 1 }, [paper]);
    await Promise.race([on, nap(1500).then(() => { throw Error('too slow'); })]); over.className = 'strokes'; over.setAttribute('aria-hidden', 'true'); cv.after(over); await soon(); curtain.classList.add('up'); begun();
    await Promise.race([off, nap(6000)]); over.classList.add('dry'); setTimeout(() => { brush.terminate(); over.remove(); }, 1000);
  } catch (e) { brush?.terminate(); over.remove(); throw e; } finally { URL.revokeObjectURL(url); }
}
/** again: whether they've been here before. calm: they'd rather nothing moved. begun: something can be seen. Settles when people may start walking */
export async function comeUp({ cv, curtain, again, calm, begun }) {
  const tone = (getComputedStyle(curtain).backgroundColor.match(/\d+/g) ?? [13, 20, 26]).slice(0, 3).map((v) => v / 255);
  if (!again && !calm && able()) try { await painted(cv, curtain, tone, begun); return 'painted'; } catch { /* then the other way */ }
  if (!calm) cv.classList.add('blurred'); await soon(); curtain.classList.add('up'); begun(); cv.classList.add('clearing'); cv.classList.remove('blurred'); setTimeout(() => cv.classList.remove('clearing'), 1700); return calm ? 'faded' : 'cleared';
}
/** A thumbnail of how it looks just now, kept for next time: one for every three hours of the day. The page shows it, out of focus, before anything else is ready */
export function remember(cv, hour, day, keep) {
  const c = document.createElement('canvas'); c.width = 96; c.height = Math.max(24, Math.min(200, Math.round(96 * cv.height / cv.width))); c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height);
  let all = {}; try { all = JSON.parse(keep('looks') ?? '{}') ?? {}; } catch { /* then start again */ } all[Math.floor(hour / 3)] = [day, c.toDataURL('image/jpeg', .7)]; keep('looks', JSON.stringify(all));
}
