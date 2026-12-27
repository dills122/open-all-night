// Small helpers: numbers that are the same for everybody, and a pot that shapes get melted into.
import * as T from 'three';
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, ramp = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
/** a number from 0 to 1 that depends only on what you ask it */
let salt = 2166136261;
/** every town has its own luck */
export const setLuck = (name) => { salt = 2166136261; for (const c of String(name)) { salt ^= c.charCodeAt(0); salt = Math.imul(salt, 16777619); } };
export const dice = (...k) => { let h = salt; for (const x of k) { const s = String(x); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= 124; h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; h = Math.imul(h, 3266489917); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
export const pick = (a, ...k) => a[Math.floor(dice(...k) * a.length)];
/** slow wandering number, -1 to 1 */
export const drift = (x, seed = 0) => { const i = Math.floor(x), f = x - i, k = f * f * (3 - 2 * f); return mix(dice('d', seed, i), dice('d', seed, i + 1), k) * 2 - 1; };
const C = new T.Color(), M = new T.Matrix4(), N3 = new T.Matrix3(), V = new T.Vector3();
/** Everything static gets melted into one shape. aux = brush direction (0–1 of a half turn, -1 for whatever suits), glow, snow, kind */
export class Pot {
  p = []; n = []; c = []; a = [];
  geo(g, m, color, o = {}) { const s = g.index ? g.toNonIndexed() : g, P = s.attributes.position, N = s.attributes.normal; C.set(color); if (m) N3.getNormalMatrix(m); const col = [C.r, C.g, C.b]; for (let i = 0; i < P.count; i++) { V.fromBufferAttribute(P, i); if (m) V.applyMatrix4(m); this.p.push(V.x, V.y, V.z); V.fromBufferAttribute(N, i); if (m) V.applyMatrix3(N3).normalize(); this.n.push(V.x, V.y, V.z); this.c.push(...col); this.a.push(o.h ?? -1, o.g ?? 0, o.s ?? 0, o.k ?? 0); } return this; }
  box(x0, y0, z0, x1, y1, z1, color, o) { return this.geo(new T.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)), M.makeTranslation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), color, o); }
  rod(x0, y0, z0, x1, y1, z1, r, color, o = {}) { const a = new T.Vector3(x0, y0, z0), b = new T.Vector3(x1, y1, z1), d = b.clone().sub(a), l = d.length(); M.compose(a.add(b).multiplyScalar(.5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()), new T.Vector3(1, 1, 1)); return this.geo(new T.CylinderGeometry(o.r2 ?? r, r, l, o.n ?? 8), M, color, o); }
  ball(x, y, z, r, color, o = {}) { M.compose(V.set(x, y, z).clone(), new T.Quaternion(), new T.Vector3(r * (o.x ?? 1), r * (o.y ?? 1), r * (o.z ?? 1))); return this.geo(new T.IcosahedronGeometry(1, o.d ?? 2), M, color, o); }
  lathe(x, y, z, pts, color, o = {}) { M.makeTranslation(x, y, z); return this.geo(new T.LatheGeometry(pts.map(([a, b]) => new T.Vector2(a, b)), o.n ?? 14), M, color, o); }
  /** flat shape in x and y, pushed back by d */
  slab(pts, z, d, color, o = {}) { const s = new T.Shape(pts.map(([a, b]) => new T.Vector2(a, b))), g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); M.makeTranslation(o.x ?? 0, o.y ?? 0, z); if (o.m) M.premultiply(o.m); return this.geo(g, M, color, o); }
  done() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('aux', new T.Float32BufferAttribute(this.a, 4)); return g; }
}
