import { Stage } from './stage.js'; import { View } from './view.js'; import { theTown } from './town.js'; import { U } from './light.js';
const q = new URLSearchParams(location.search); theTown(q.get('town') ?? undefined);
await document.fonts.ready; const stage = new Stage(), view = new View(stage.place, document.getElementById('cv'), { msaa: +(q.get('msaa') ?? 4) }); view.stage = stage;
window.CAFE = { stage, view, U, at: (t, o = {}) => { stage.at(t, o); view.t = (t / 1000) % 86400; } };
