// Behind the curtain. The graphics card needs a program of its own for every kind of thing it draws, and making one can take it half a second, above all on Windows, in which the whole browser stands still.
// So they are all made on the side first, and then tried out a few at a time in small pictures nobody sees.
const nap = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** when the graphics card is through with everything it has been told to draw */
export const done = (gl) => new Promise((ok) => {
  const g = gl.getContext(), mark = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0); g.flush();
  const look = () => { if (mark && !g.isContextLost() && g.getSyncParameter(mark, g.SYNC_STATUS) !== g.SIGNALED) return setTimeout(look, 3); g.deleteSync(mark); ok(); }; setTimeout(look);
});

/** Makes every program that `draw` needs, and those for whatever in its scenes can't be seen just now. Nothing is drawn yet */
export async function warm(gl, draw) {
  const own = gl.render, wanted = []; gl.render = (what, cam) => { wanted.push([what, cam, what.overrideMaterial]); }; try { draw(); } finally { gl.render = own; }
  for (const [what, cam, plain] of wanted) {
    if (!plain) { gl.compile(what, cam); continue; }
    // the same scene drawn all in one material, for its shadows
    const was = []; what.traverse((m) => { if (m.material) { was.push([m, m.material]); m.material = plain; } }); gl.compile(what, cam); for (const [m, material] of was) m.material = material;
  }
  // a question about one of them would have to wait until the card is through with all, so only this one is asked
  while (gl.info.programs.some((p) => !p.isReady())) await nap(15);
  for (const p of [...gl.info.programs]) { p.getUniforms(); p.getAttributes(); await nap(0); }
}

/** The first time a program is used takes a while as well. `draw` paints small pictures, each with a few more of them */
export async function rehearse(gl, draw) {
  const own = gl.render, met = new Set(), known = (m) => met.has(gl.properties.get(m).currentProgram ?? m); let some = 3, left = 0, more = true;
  const meet = (m) => { if (known(m)) return true; if (left < 1) { more = true; return false; } left--; met.add(gl.properties.get(m).currentProgram ?? m); return true; };
  gl.render = (what, cam) => {
    if (!what.isScene) { if (meet(what.material)) own.call(gl, what, cam); return; }
    const later = new Set(); what.traverseVisible((o) => { const m = o.material; if (m?.visible && !meet(m)) later.add(m); });
    for (const m of later) m.visible = false; own.call(gl, what, cam); for (const m of later) m.visible = true;
  };
  try { while (more) { more = false; left = some; const t = performance.now(); draw(); await done(gl); const ms = performance.now() - t; some = ms < 60 ? some * 3 : ms > 250 ? 1 : some; } } finally { gl.render = own; }
}
