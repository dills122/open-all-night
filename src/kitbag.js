// A few plain shapes, stamped out hundreds of times: every arm, teacup, dog and snowflake is one of these.
import * as T from 'three';
import { PARTS, U, depthMat } from './light.js';
const G = { limb: new T.LatheGeometry([[0, -1], [.6, -.97], [.9, -.88], [1, -.72], [1, .72], [.9, .88], [.6, .97], [0, 1]].map(([a, b]) => new T.Vector2(a, b)), 9), ball: new T.SphereGeometry(1, 14, 10), box: new T.BoxGeometry(1, 1, 1), tube: new T.CylinderGeometry(1, 1, 1, 14), bell: new T.LatheGeometry([[0, 0], [1, 0], [.97, .15], [.82, .6], [.68, 1], [0, 1.02]].map(([a, b]) => new T.Vector2(a, b)), 14), dome: new T.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), trunk: new T.LatheGeometry([[0, -.02], [.8, 0], [.84, .2], [.9, .5], [1, .8], [.86, .94], [.45, 1.03], [0, 1.05]].map(([a, b]) => new T.Vector2(a, b)), 14) };
const MANY = { limb: 900, ball: 1100, box: 1300, tube: 500, bell: 160, dome: 220, trunk: 90 };
const C = new Map(), col = (c) => { let v = C.get(c); if (!v) { v = new T.Color(c); C.set(c, v); } return v; };
const m = new T.Matrix4(), a = new T.Vector3(), b = new T.Vector3(), d = new T.Vector3(), s = new T.Vector3(), q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), e = new T.Euler();
export class Bag {
  constructor(scene) { this.k = {}; for (const n in G) { const g = G[n].clone(), N = MANY[n], M = new T.InstancedMesh(g, PARTS, N); g.setAttribute('iCol', new T.InstancedBufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('iAux', new T.InstancedBufferAttribute(new Float32Array(N * 4), 4)); M.frustumCulled = false; M.count = 0; scene.add(M); this.k[n] = { M, n: 0, N, c: g.attributes.iCol, x: g.attributes.iAux }; } }
  empty() { for (const n in this.k) this.k[n].n = 0; }
  /** h: which way the brush goes, 0 to 1, or -1 to let the light decide. g: glow. snow settles on s. */
  put(n, M4, color, o) { const K = this.k[n]; if (K.n >= K.N) return; const i = K.n++; M4.toArray(K.M.instanceMatrix.array, i * 16); const c = col(color), j = i * 3, l = i * 4; K.c.array[j] = c.r; K.c.array[j + 1] = c.g; K.c.array[j + 2] = c.b; K.x.array[l] = o?.h ?? -1; K.x.array[l + 1] = o?.g ?? 0; K.x.array[l + 2] = o?.s ?? 0; K.x.array[l + 3] = o?.k ?? 0; }
  /** something long from one place to another */
  limb(p, r, w, color, o, n = 'limb') { a.set(p[0], p[1], p[2]); b.set(r[0], r[1], r[2]); d.subVectors(b, a); const L = d.length() || 1e-4; q.setFromUnitVectors(UP, d.divideScalar(L)); a.add(b).multiplyScalar(.5); const half = n === 'limb' ? L / 2 + w * .5 : L; m.compose(a, q, s.set(w, half, o?.w2 ?? w)); this.put(n, m, color, o); }
  at(n, x, y, z, sx, sy, sz, color, o, ry = 0, rx = 0, rz = 0) { q.setFromEuler(e.set(rx, ry, rz, 'YXZ')); m.compose(a.set(x, y, z), q, s.set(sx, sy, sz)); this.put(n, m, color, o); }
  full() { for (const n in this.k) { const K = this.k[n]; K.M.count = K.n; K.M.instanceMatrix.needsUpdate = K.c.needsUpdate = K.x.needsUpdate = true; } }
}
export { U, depthMat };
