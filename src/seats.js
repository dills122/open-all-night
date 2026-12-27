/** where people can be. at = where they sit, face = which way they look (0 is towards us, turning left is plus), table = where their cup goes */
export const SEATS = {
  w1a: { at: [-3.35, -1.35], face: 90, table: [-2.92, -1.35] }, w1b: { at: [-1.85, -1.35], face: -90, table: [-2.28, -1.35] }, w2a: { at: [-.35, -1.35], face: 90, table: [.08, -1.35] }, w2b: { at: [1.15, -1.35], face: -90, table: [.72, -1.35] }, w3a: { at: [2.65, -1.35], face: 90, table: [3.08, -1.35] }, w3b: { at: [4.15, -1.35], face: -90, table: [3.72, -1.35] },
  b1: { at: [-3.55, -4.35], face: 90, table: [-3.0, -4.35] }, b2: { at: [-1.85, -4.35], face: -90, table: [-2.4, -4.35] },
  s1: { at: [-.1, -3.62], face: 180, table: [-.1, -4.2], stool: 1 }, s2: { at: [.95, -3.62], face: 180, table: [.95, -4.2], stool: 1 }, s3: { at: [2.0, -3.62], face: 180, table: [2.0, -4.2], stool: 1 }, s4: { at: [3.05, -3.62], face: 180, table: [3.05, -4.2], stool: 1 },
  o1a: { at: [-2.75, 1.5], face: 90, table: [-2.3, 1.5], out: 1 }, o1b: { at: [-1.2, 1.5], face: -90, table: [-1.65, 1.5], out: 1 }, o2a: { at: [1.0, 1.5], face: 90, table: [1.45, 1.5], out: 1 }, o2b: { at: [2.55, 1.5], face: -90, table: [2.1, 1.5], out: 1 },
};
