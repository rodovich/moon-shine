// "The Beacon's Eye": the azimuth collimator of the belfry (PZL-301, beam B).
import { STEP_BACK } from './stage-frame.js';
import { UI_LAYOUT, contains } from './ui-layout.js';
import { controlValue } from './world.js';

const MIRROR = 'calavero.belfry_mirror';
const DETENTS = 4;
const BULLSEYE = 3;
const TAP_GUARD = 20; // ticks, so a second tap on Nina's line does not lock the same detent again

/**
 * Each turn writes the mirror's control at once, so the speaking tube always reads back what the
 * glass shows. `pan` is the column of the panorama in view, in whole pixels, easing to the detent.
 */
export const beaconsEye = {
  init(state, world) {
    const detent = Number(controlValue(state, world, MIRROR));
    return { detent, pan: (detent - 1) * UI_LAYOUT.beaconsEye.spacing, age: 0 };
  },
  step(data, { nav, interact, click }, { state, sfx }) {
    const { eye, spacing, left, right } = UI_LAYOUT.beaconsEye;
    const tapped = (r) => Boolean(click) && contains(r, click.x, click.y);
    data.age++;
    if (tapped(STEP_BACK)) return { outcome: 'back' };

    const turn = nav.x || Number(tapped(right.hit)) - Number(tapped(left.hit));
    const detent = Math.min(DETENTS, Math.max(1, data.detent + turn));
    if (detent !== data.detent) {
      data.detent = detent;
      state.controls[MIRROR] = String(detent);
      sfx('mirror_turn');
    }
    const gap = (data.detent - 1) * spacing - data.pan;
    data.pan += Math.sign(gap) * Math.ceil(Math.abs(gap) / 7);

    if (interact || (tapped(eye) && data.age > TAP_GUARD)) {
      return { outcome: data.detent === BULLSEYE ? 'lock3' : `wrong${data.detent}` };
    }
    return null;
  },
};
