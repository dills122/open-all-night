// Where you're looking from, and everything it takes to make one frame.
import * as T from 'three';
import { U, depthMat, setHour } from './light.js';
import { Painter } from './paint.js';
import { clamp } from './kit.js';
import { Overlay } from './overlay.js';
export const ASPECT = 2, FOV = 31.5, EYE = [-1.6, 4.5, 19.5], AIM = [.15, 2.95, 0];
const R = new T.Matrix4().makeScale(1, -1, 1);
export class View {
  constructor(place, canvas, o = {}) {
    this.place = place; const gl = this.gl = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false }); gl.setPixelRatio(1); gl.outputColorSpace = T.LinearSRGBColorSpace; gl.toneMapping = T.NoToneMapping; gl.info.autoReset = false;
    this.paint = new Painter(gl, o); this.over = new Overlay(); this.cam = new T.PerspectiveCamera(FOV, ASPECT, .5, 1200); this.cam.position.set(...EYE); this.cam.lookAt(...AIM); this.cam.layers.enable(1); this.cam.updateMatrixWorld(); U.uEye.value.set(...EYE);
    this.mir = this.cam.clone(); this.mir.matrixWorldAutoUpdate = false; this.mir.layers.enable(1);
    const shade = (s) => { const t = new T.WebGLRenderTarget(s, s); t.depthTexture = new T.DepthTexture(s, s, T.UnsignedIntType); return t; }; this.sunRT = shade(2048); this.spillRT = shade(1024); U.uSunMap.value = this.sunRT.depthTexture; U.uSpillMap.value = this.spillRT.depthTexture;
    this.sunCam = new T.OrthographicCamera(-20, 20, 18, -18, 1, 110); this.spillCam = new T.PerspectiveCamera(140, 1, .3, 26); this.spillCam.position.copy(U.uSpillPos.value); this.spillCam.lookAt(1.6, .6, 6); this.spillCam.updateMatrixWorld(); U.uSpillMat.value.multiplyMatrices(this.spillCam.projectionMatrix, this.spillCam.matrixWorldInverse);
    this.refl = new T.WebGLRenderTarget(4, 4, { type: this.paint.scene.texture.type }); U.uRefl.value = this.refl.texture; place.scene.traverse((m) => { if (m.renderOrder) m.layers.set(1); }); this.rect = { x: .5, y: 0, w: 1, h: 1 }; this.zoom = 1; this.cx = 1; this.cy = .5;
  }
  size(w, h, q = 1, k = .75) { this.W = w; this.H = h; const pw = Math.round(w * q), ph = Math.round(h * q); this.gl.setSize(pw, ph, false); this.paint.size(pw, ph, k); this.refl.setSize(this.paint.sw >> 1, this.paint.sh >> 1); this.look(this.cx, this.cy, this.zoom); }
  /** cx, cy: the middle of what you see, on a canvas 2 wide and 1 tall */
  look(cx, cy, zoom) { const a = this.W / this.H, w0 = Math.min(ASPECT, a), h0 = w0 / a; this.zoom = clamp(zoom, 1, 6); const w = w0 / this.zoom, h = h0 / this.zoom; this.cx = clamp(cx, w / 2, ASPECT - w / 2); this.cy = clamp(cy, h / 2, 1 - h / 2); this.rect = { x: this.cx - w / 2, y: this.cy - h / 2, w, h }; const F = 1000; for (const c of [this.cam, this.mir]) c.setViewOffset(F * ASPECT, F, this.rect.x * F, (1 - this.rect.y - h) * F, w * F, h * F); }
  draw() {
    const { gl, place: { scene }, paint } = this; gl.info.reset(); U.uT.value = this.t ?? 0;
    const d = U.uSunDir.value, sc = this.sunCam; sc.position.set(d.x * 50 - 1, d.y * 50 + 2, d.z * 50 - 4); sc.lookAt(-1, 2, -4); sc.updateMatrixWorld(); U.uSunMat.value.multiplyMatrices(sc.projectionMatrix, sc.matrixWorldInverse);
    scene.overrideMaterial = depthMat; const l = U.uSunCol.value; if (l.r + l.g + l.b > .02) { gl.setRenderTarget(this.sunRT); gl.render(scene, sc); } gl.setRenderTarget(this.spillRT); gl.render(scene, this.spillCam); scene.overrideMaterial = null;
    if (U.uWet.value > .02) { this.mir.matrixWorldInverse.multiplyMatrices(this.cam.matrixWorldInverse, R); this.mir.matrixWorld.copy(this.mir.matrixWorldInverse).invert(); U.uClip.value = 1; U.uRefl.value = null; gl.setRenderTarget(this.refl); gl.render(scene, this.mir); U.uClip.value = 0; U.uRefl.value = this.refl.texture; }
    U.uRes.value.set(paint.sw, paint.sh); gl.setRenderTarget(paint.scene); gl.render(scene, this.cam); paint.u.uNight.value = U.uNight.value; paint.draw(this.rect); if (this.stage) { this.over.set(this.t % 3600, this.stage.weather, this.stage.night, this.stage.steam, 1 / this.H * .9, this.stage.halos); gl.autoClear = false; gl.setRenderTarget(null); gl.render(this.over.scene, this.cam); gl.autoClear = true; } this.calls = gl.info.render.calls;
  }
}
