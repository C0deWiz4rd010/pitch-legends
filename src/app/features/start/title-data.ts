// Written by tools/menu-kit/pack-title.mjs. What the scripts know about their pictures; do not edit by hand.
import type { TitleData } from './stage/title-picture';

/** The painted ledge starts 975 pixels below the upper edge of the upright picture. */
export const TUNNEL: Record<'wide' | 'upright', TitleData> = {
  wide: {size: [2560, 1080], camera: {position: [-1.6, 1.5, 10], yaw: -0.0698, frustum: {left: -0.8133, right: 0.488, top: 0.283, bottom: -0.266}}, exposure: 1, floods: [{towards: [0.0477, 0.2958, -0.9541], color: [0.8, 0.91, 1], intensity: 2.6}, {towards: [-0.2717, 0.326, -0.9055], color: [0.8, 0.91, 1], intensity: 0.45}], lamps: [{at: [-4.4, 3.5, 6.4], color: [1, 0.82, 0.58], power: 1}, {at: [-5, 3.7208, 0.5771], color: [1, 0.69, 0.38], power: 1.9}, {at: [-3.35, 3.7208, 0.5771], color: [1, 0.69, 0.38], power: 1.9}, {at: [-7.53, 3.1408, 0.4628], color: [1, 0.69, 0.38], power: 1.25}, {at: [2.52, 3.1408, 0.4628], color: [1, 0.69, 0.38], power: 1.25}], masts: {at: [[2.2243, 11.15, -78.5], [16.0303, 11.15, -78.5]], color: [0.8, 0.91, 1]}, mouth: {half: 1.85, spring: 2.35, rise: 1, depth: 3.2, portal: 0.11, wall: [-9, 3.1], ceiling: 4.6}, out: {position: [0, 1.5, -3.55], yaw: -0.1327, stand: -60.5, size: [1600, 900], frustum: {left: -0.566, right: 0.566, bottom: -0.3088, top: 0.328}}, mat: {top: 0.021, near: 0.35, far: -3.3, half: 1.73}, spots: {bench: {at: [2.12, 0, 1.77], seat: 0.46}}, places: {prize: [1174, 363, 183, 134]}},
  upright: {size: [1500, 1688], camera: {position: [-0.15, 1.62, 9.2], yaw: -0.0105, frustum: {left: -0.5039, right: 0.5039, top: 0.46, bottom: -0.674}}, exposure: 1, floods: [{towards: [0.0477, 0.2958, -0.9541], color: [0.8, 0.91, 1], intensity: 2.6}, {towards: [-0.2717, 0.326, -0.9055], color: [0.8, 0.91, 1], intensity: 0.45}], lamps: [{at: [-4.4, 3.5, 6.4], color: [1, 0.82, 0.58], power: 1}, {at: [-1.22, 5.1808, 0.5581], color: [1, 0.69, 0.38], power: 1.9}, {at: [2.52, 3.1408, 0.4628], color: [1, 0.69, 0.38], power: 0.9}], masts: {at: [[-5.9297, 11.15, -78.5], [7.7515, 11.15, -78.5]], color: [0.8, 0.91, 1]}, mouth: {half: 1.85, spring: 2.35, rise: 1, depth: 3.2, portal: 0.11, wall: [-9, 3.1], ceiling: 6}, out: {position: [0, 1.62, -3.55], yaw: -0.014, stand: -60.5, size: [920, 900], frustum: {left: -0.44, right: 0.44, bottom: -0.4309, top: 0.43}}, mat: {top: 0.021, near: 0.35, far: -3.3, half: 1.73}, spots: {bench: {at: [2.12, 0, 1.77], seat: 0.46}}, places: {front: [0, 975, 1500, 713], prize: [949, 931, 163, 199]}},
};

/** The men as they were taken in the wide picture: left, top, width and height there, the place they stand at in metres, and the middle of the head from 0 to 1. */
export interface Shot { at: [number, number, number, number]; spot: [number, number, number]; head: [number, number] }
export const SHOTS: Record<string, Record<string, Shot>> = {
  captain: {
    rest: {at: [1872.8, 460, 452, 613.6], spot: [0.74, 0, 2.6], head: [0.8133, 0.4936]},
    play: {at: [1841.6, 460, 482.4, 613.6], spot: [0.74, 0, 2.6], head: [0.8124, 0.4935]},
    honours: {at: [1872.8, 419.2, 452, 654.4], spot: [0.74, 0, 2.6], head: [0.8133, 0.4936]},
  },
  joker: {
    rest: {at: [1308.8, 479.2, 407.2, 595.2], spot: [-1.5, 0, 3.6], head: [0.5871, 0.535]},
    legends: {at: [1308.8, 479.2, 407.2, 595.2], spot: [-1.5, 0, 3.6], head: [0.5882, 0.5351]},
    honours: {at: [1308.8, 466.4, 407.2, 608], spot: [-1.5, 0, 3.6], head: [0.5875, 0.5357]},
  },
  newcomer: {
    rest: {at: [1768, 467.2, 524, 604.8], spot: [0.98, 0.021, -1.15], head: [0.7424, 0.5034]},
    create: {at: [1755.2, 465.6, 513.6, 606.4], spot: [0.84, 0.021, -1.05], head: [0.7395, 0.5024]},
    legends: {at: [1756.8, 463.2, 503.2, 608.8], spot: [0.84, 0.021, -1.05], head: [0.7392, 0.5022]},
    studio: {at: [1755.2, 461.6, 589.6, 610.4], spot: [0.84, 0.021, -1.05], head: [0.7393, 0.5023]},
    honours: {at: [1758.4, 458.4, 570.4, 613.6], spot: [0.84, 0.021, -1.05], head: [0.7393, 0.5023]},
  },
  veteran: {
    rest: {at: [1620, 479.2, 399.2, 592.8], spot: [0.03, 0.021, -0.7], head: [0.6908, 0.5078]},
    quick: {at: [1610.4, 476.8, 420, 595.2], spot: [-0.14, 0.021, -0.55], head: [0.6762, 0.5074]},
    legends: {at: [1610.4, 478.4, 326.4, 592.8], spot: [-0.14, 0.021, -0.55], head: [0.6756, 0.5073]},
  },
  keeper: {
    rest: {at: [2130.4, 523.2, 401.6, 548], spot: [2.28, 0, 1.52], head: [0.9134, 0.5773]},
    challenges: {at: [2130.4, 516.8, 401.6, 554.4], spot: [2.28, 0, 1.52], head: [0.9134, 0.5723]},
    honours: {at: [2130.4, 520, 401.6, 551.2], spot: [2.28, 0, 1.52], head: [0.9134, 0.5726]},
  },
};
