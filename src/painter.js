// The brush at work, in a worker, so that nothing on the page holds it up. It gets one finished picture and paints it stroke by stroke.
import { brush } from './brush.js';
const TAKES = 2100; let it, last = 0; const gaps = [];
onmessage = async ({ data: { canvas, picture, tone, rich } }) => {
  try {
    const image = await createImageBitmap(picture), flat = new OffscreenCanvas(128, 72).getContext('2d', { willReadFrequently: true }); canvas.width = image.width; canvas.height = image.height; flat.drawImage(image, 0, 0, 128, 72);
    const made = brush(canvas, { tone, rich }); if (!made) return postMessage({ failed: 1 });
    made.small(image, flat.getImageData(0, 0, 128, 72).data); made.warm(); made.fine(image); it = made; last = performance.now(); postMessage({ begun: 1 }); requestAnimationFrame(paint);
  } catch (e) { postMessage({ failed: String(e) }); }
};
function paint() {
  const now = performance.now(), gone = now - last; last = now; gaps.push(gone);
  // after a hitch the brush goes on where it was. Only a computer that's slow all the time gets bigger steps
  const slow = gaps.length > 5 && gaps.slice(-6).reduce((a, b) => a + b, 0) > 540; it.to(it.stage + (slow ? gone : Math.min(gone, 60)) / TAKES);
  if (it.stage < 1) requestAnimationFrame(paint); else postMessage({ finished: 1 });
}
