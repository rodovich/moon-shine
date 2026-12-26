import { beaconsEye } from './beacons-eye.js';
import { coldBox } from './cold-box.js';
import { liveCore } from './live-core.js';
import { twoSheets } from './two-sheets.js';

const stages = new Map();

/**
 * Register a stage with init(state, world, scriptStep) and step(data, input, { state, world, sfx }).
 * Keep progress in the JSON object returned by init. Input has a discrete nav
 * vector, interact and cancel flags, and a screen-space click or null.
 * Interact is ignored for the first guardTicks ticks, 20 unless the stage says otherwise.
 * Return null to stay open or { outcome } to select an on branch. Set
 * handlesCancel to true to receive Esc in step. By default Esc selects back.
 */
export function registerStage(id, def) {
  stages.set(id, def);
}

export const getStage = (id) => stages.get(id);
export const hasStage = (id) => stages.has(id);

registerStage('two_sheets', twoSheets);
registerStage('beacons_eye', beaconsEye);
registerStage('live_core', liveCore);
registerStage('cold_box', coldBox);
