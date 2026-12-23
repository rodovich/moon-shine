// Plays Acts 0, 1 and 2 in real Chrome, using trusted input only, to the frontier on the sea-bed.
// Usage: node tools/play-act2.mjs keyboard|touch [url]
// Screenshots go to out/act2-chrome. The first two acts are play-act1.mjs, checks and all.
import { playAct2 } from './act2-route.mjs';

globalThis.playOnward = playAct2;
await import('./play-act1.mjs');
