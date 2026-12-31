// 총마다의 자리 (센티미터). sight는 조준축, muzzle은 총구, eject는 탄피가 나오는 곳.
import type { V3 } from "./types";
export interface Points { muzzle: V3; sight: V3; left: V3; eject: V3; pistol?: boolean; light?: V3; mag?: V3 }
export const POINTS: Record<string, Points> = {
  m4a1: { muzzle: [0, 6.2, -55.4], sight: [0, 13.02, -6.4], left: [0, 3.2, -28], eject: [1.8, 6.3, -7], light: [-4.15, 6.2, -47], mag: [0, -9, -12.4] },
  mp5a5: { muzzle: [0, 5.2, -39], sight: [0, 13.59, -4.2], left: [0, 2.2, -23], eject: [1.8, 5.6, -7], light: [3.75, 4.6, -33.6], mag: [0, -9, -13] },
  r870: { muzzle: [0, 4.6, -67.5], sight: [0, 7.3, -3.6], left: [0, -0.4, -44], eject: [1.8, 4.2, -12], light: [2.95, 3.1, -65], mag: [0, -1, -12] },
  r870bb: { muzzle: [0, 4.6, -67.5], sight: [0, 7.3, -3.6], left: [0, -0.4, -44], eject: [1.8, 4.2, -12], light: [2.95, 3.1, -65], mag: [0, -1, -12] },
  vks: { muzzle: [0, 6.2, -48.6], sight: [0, 13.02, -6.4], left: [0, 3.2, -26], eject: [1.8, 6.3, -7], light: [-4.15, 6.2, -39], mag: [0, -7, -11.8] },
  hk416: { muzzle: [0, 6.2, -45.9], sight: [0, 13.02, -6.4], left: [0, 3.2, -27], eject: [1.8, 6.3, -7], light: [-4.25, 6.2, -40.6], mag: [0, -9, -12.4] },
  rattler: { muzzle: [0, 6.2, -33.7], sight: [0, 13.02, -6.4], left: [0, 3.2, -23], eject: [1.8, 6.3, -7], light: [-3.75, 6.2, -31.6], mag: [0, -9, -12.4] },
  mp7: { muzzle: [0, 5.2, -25.5], sight: [0, 11.76, -4.4], left: [0, -3, -14.8], eject: [2, 5.4, -5], light: [3.8, 5.1, -23.2], mag: [0, -12, 3] },
  benelli: { muzzle: [0, 4.6, -67.5], sight: [0, 10, -9.6], left: [0, -0.4, -34], eject: [1.8, 4.2, -12], light: [3.3, 2.4, -60.6], mag: [0, -1, -12] },
  p320: { muzzle: [0, 3.7, -15.6], sight: [0, 5.4, 2.4], left: [-1.6, -2.4, 0.4], eject: [1.4, 3.9, -6], pistol: true, light: [0, -0.85, -16.9], mag: [0, -9.8, 3] },
  usp45: { muzzle: [0, 3.7, -16.1], sight: [0, 5.45, 2.3], left: [-1.6, -2.4, 0.4], eject: [1.5, 3.9, -6], pistol: true, light: [0, -0.95, -17], mag: [0, -10, 3] },
  spray: { muzzle: [0, 3.9, -2.6], sight: [0, 5.4, 0], left: [0, -40, 0], eject: [0, 0, 0], pistol: true },
  glock17: { muzzle: [0, 3.3, -15.8], sight: [0, 4.98, 2], left: [-1.6, -2.4, 0.4], eject: [1.4, 3.6, -6], pistol: true, light: [0, -0.85, -16.9], mag: [0, -9.6, 3] },
  taser7: { muzzle: [0, 2.6, -16], sight: [0, 5.4, 1.4], left: [-1.6, -2.4, 0.4], eject: [0, 0, 0], pistol: true, light: [0, -0.3, -13.8], mag: [0, 2.6, -15] },
  wasr10: { muzzle: [0, 4.4, -58], sight: [0, 9, -13], left: [0, 1.6, -25], eject: [1.8, 5, -6], mag: [0, -9, -13] },
  m500: { muzzle: [0, 4.4, -67], sight: [0, 6.4, -6], left: [0, -0.4, -42], eject: [1.8, 4.2, -12] },
  m10: { muzzle: [0, 4.6, -18.8], sight: [0, 6.6, 0], left: [-1.6, -2.2, 0.4], eject: [0, 0, 0], pistol: true },
  knife: { muzzle: [0, 0, -20], sight: [0, 4, 0], left: [0, -40, 0], eject: [0, 0, 0] },
  strongarm: { muzzle: [0, 0, -12.5], sight: [0, 4, 0], left: [0, -40, 0], eject: [0, 0, 0], pistol: true },
  flashbang: { muzzle: [0, 0, 0], sight: [0, 6, 0], left: [0, -40, 0], eject: [0, 0, 0] },  chaser: { muzzle: [0, 0, 0], sight: [0, 6, 0], left: [0, -40, 0], eject: [0, 0, 0] },  stinger: { muzzle: [0, 0, 0], sight: [0, 6, 0], left: [0, -40, 0], eject: [0, 0, 0] },  canister: { muzzle: [0, 0, 0], sight: [0, 6, 0], left: [0, -40, 0], eject: [0, 0, 0] }, ram: { muzzle: [0, -9, -40], sight: [0, 6, 0], left: [0, 0, -28], eject: [0, 0, 0] }, scope: { muzzle: [0, 0, -42], sight: [0, 7.5, 0], left: [0, -40, 0], eject: [0, 0, 0] },
  cuffs: { muzzle: [0, 0, 0], sight: [0, 0, 0], left: [0, 0, 0], eject: [0, 0, 0] }, cat: { muzzle: [0, 0, 0], sight: [0, 0, 0], left: [0, 0, 0], eject: [0, 0, 0] }, wedge: { muzzle: [0, 0, 0], sight: [0, 0, 0], left: [0, 0, 0], eject: [0, 0, 0] }, boot: { muzzle: [0, 0, 0], sight: [0, 0, 0], left: [0, 0, 0], eject: [0, 0, 0] },
  batshield: { muzzle: [0, 0, 0], sight: [0, 0, 0], left: [0, 0, 0], eject: [0, 0, 0] }, picks: { muzzle: [0, 0, 0], sight: [0, 0, 0], left: [0, 0, 0], eject: [0, 0, 0] }, charge: { muzzle: [0, 0, 0], sight: [0, 0, 0], left: [0, 0, 0], eject: [0, 0, 0] }, clicker: { muzzle: [0, 0, 0], sight: [0, 0, 0], left: [0, 0, 0], eject: [0, 0, 0] }, slugs: { muzzle: [0, 0, 0], sight: [0, 0, 0], left: [0, 0, 0], eject: [0, 0, 0] }, robot: { muzzle: [0, 0, 0], sight: [0, 0, 0], left: [0, 0, 0], eject: [0, 0, 0] },
  halligan: { muzzle: [0, 0, -50], sight: [0, 4, 0], left: [0, 0, -26], eject: [0, 0, 0] },
};
