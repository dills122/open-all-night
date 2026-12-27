// Nell plays one move a night and Idris plays one a day. They never see each other do it.
// These are famous old games, so neither of them knows how well it's going.
const GAMES = [
  'e4 e5 f4 exf4 Bc4 Qh4+ Kf1 b5 Bxb5 Nf6 Nf3 Qh6 d3 Nh5 Nh4 Qg5 Nf5 c6 g4 Nf6 Rg1 cxb5 h4 Qg6 h5 Qg5 Qf3 Ng8 Bxf4 Qf6 Nc3 Bc5 Nd5 Qxb2 Bd6 Bxg1 e5 Qxa1+ Ke2 Na6 Nxg7+ Kd8 Qf6+ Nxf6 Be7#',
  'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#',
  'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O d3 Qb3 Qf6 e5 Qg6 Re1 Nge7 Ba3 b5 Qxb5 Rb8 Qa4 Bb6 Nbd2 Bb7 Ne4 Qf5 Bxd3 Qh5 Nf6+ gxf6 exf6 Rg8 Rad1 Qxf3 Rxe7+ Nxe7 Qxd7+ Kxd7 Bf5+ Ke8 Bd7+ Kf8 Bxe7#',
  'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Qd3 e5 dxe5 Qa5+ Bd2 Qxe5 O-O-O Nxe4 Qd8+ Kxd8 Bg5+ Kc7 Bd8#',
  'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1 Bxf7+ Ke7 Nd5#',
];
const start = () => [...'RNBQKBNR'].map((p) => 'w' + p).concat(Array(8).fill('wP'), Array(32).fill(null), Array(8).fill('bP'), [...'RNBQKBNR'].map((p) => 'b' + p));
const sq = (s) => 'abcdefgh'.indexOf(s[0]) + 8 * (+s[1] - 1);
const clear = (B, a, b) => { const dx = Math.sign(b % 8 - a % 8), dy = Math.sign((b >> 3) - (a >> 3)); for (let s = a + dx + 8 * dy; s !== b; s += dx + 8 * dy) if (B[s]) return false; return true; };
const reach = (B, p, a, b, take) => { const dx = b % 8 - a % 8, dy = (b >> 3) - (a >> 3), X = Math.abs(dx), Y = Math.abs(dy), up = p[0] === 'w' ? 1 : -1; switch (p[1]) { case 'N': return X * Y === 2; case 'B': return X === Y && clear(B, a, b); case 'R': return !(X && Y) && clear(B, a, b); case 'Q': return (X === Y || !(X && Y)) && clear(B, a, b); case 'K': return X < 2 && Y < 2; default: return take ? X === 1 && dy === up : X === 0 && (dy === up || (dy === 2 * up && (a >> 3) === (up > 0 ? 1 : 6) && !B[a + 8 * up])); } };
const king = (B, c) => B.indexOf(c + 'K'), hit = (B, s, by) => B.some((p, a) => p?.[0] === by && a !== s && reach(B, p, a, s, true));
/** every position of a game, checked as it goes */
export function positions(g) { let B = start(); const out = [{ B, from: -1, to: -1 }]; GAMES[g].split(' ').forEach((mv, i) => { const c = i % 2 ? 'b' : 'w', r = i % 2 ? 56 : 0, N = [...B], m = mv.replace(/[+#]/g, ''); let from, to; if (m[0] === 'O') { const long = m.length > 3; from = r + 4; to = r + (long ? 2 : 6); N[to] = N[from]; N[from] = null; N[r + (long ? 3 : 5)] = N[r + (long ? 0 : 7)]; N[r + (long ? 0 : 7)] = null; } else { const pc = /[KQRBN]/.test(m[0]) ? m[0] : 'P', take = m.includes('x'); to = sq(m.slice(-2)); const hint = m.replace(/^[KQRBN]/, '').slice(0, -2).replace('x', ''), can = B.map((p, a) => a).filter((a) => { if (B[a] !== c + pc || !reach(B, B[a], a, to, take || !!B[to])) return false; if ([...hint].some((h) => (h >= 'a' ? 'abcdefgh'[a % 8] !== h : +h !== (a >> 3) + 1))) return false; const T = [...B]; T[to] = T[a]; T[a] = null; return !hit(T, king(T, c), c === 'w' ? 'b' : 'w'); }); if (can.length !== 1 || (take && !B[to]) || B[to]?.[0] === c) throw new Error(`game ${g} move ${i + 1} ${mv}: ${can.length} ways`); from = can[0]; N[to] = N[from]; N[from] = null; } B = N; out.push({ B, from, to }); }); return out; }
const all = GAMES.map((_, i) => positions(i)); export const count = GAMES.length;
/** the board after this many moves since the café opened its doors to us; a finished game is left up for a day */
export function chess(moves) { let m = Math.max(0, moves), g = 0; for (;;) { const P = all[g % all.length]; if (m < P.length + 2) return { ...P[Math.min(m, P.length - 1)], game: g, move: Math.min(m, P.length - 1), over: m >= P.length - 1 }; m -= P.length + 2; g++; } }
