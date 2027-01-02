// 총구 불꽃, 벽에 튀는 가루, 불똥, 섬광탄. pixelfx로 그린다. 게임을 켤 때 한 번 그려 두고 되풀이해 쓴다.
import { flare, hex, Lights, mix, P, Particles, Rng, sparkle, type FxModule, type Painter } from "pixelfx";

const mod = (size: [number, number], origin: [number, number], duration: number, make: (R: Rng) => { update(dt: number): void; draw(p: Painter): void }, seed = 1, fps = 24): FxModule => ({ meta: { size, origin, duration, loop: false, fps, options: { seed } }, create: (o: unknown) => make(new Rng((o as { seed: number }).seed)) });
const FIRE = ["#5a1c08", "#a83a0c", "#ea7a1c", "#ffb840", "#ffe48a", "#fff8dc"].map(hex);
/** 총구 불꽃: 한 덩이로 터져 고르지 않은 혀 몇 갈래가 짧게 뻗고, 바로 사그라든다. tongues 갈래 수, len 길이, core 덩어리, side 옆으로만 새는가(소염기). */
const muzzle = (seed: number, o: { tongues: number; len: number; core: number; side?: boolean; sparks?: number; smoke?: number }) => mod([96, 96], [48, 48], 0.22, (R) => {
  const T = Array.from({ length: o.tongues }, (_, i) => { const a = o.side ? [-1.57, -0.75, -2.4, 0.15, 3.0][i % 5] + R.range(-0.25, 0.25) : R.range(0, 6.283), l = o.len * R.range(0.45, 1); return { a, l, w: R.range(0.55, 1), b: R.range(-0.5, 0.5) }; }), B = Array.from({ length: 7 }, () => [R.range(-1, 1), R.range(-1, 1), R.range(0.45, 1)]); let t = 0; const ps = new Particles({ rng: R, ground: () => 99 });
  for (let i = 0; i < (o.sparks ?? 4); i++) { const a = R.range(0, 6.283), v = R.range(90, 260); ps.spawn(P.SPARK, 0, 0, Math.cos(a) * v, Math.sin(a) * v, R.range(0.03, 0.1)); }
  for (let i = 0; i < (o.smoke ?? 4); i++) ps.spawn(P.VAPOUR, R.range(-5, 5), R.range(-5, 5), R.range(-26, 26), R.range(-30, 4), 0.2, mix(hex("#6e6862"), hex("#a49c92"), R.next()), R.range(4, 8), 0.025);
  return { update(dt) { t += dt; ps.update(dt); }, draw(p) {
    ps.draw(p); if (t > 0.055) return; const k = 1 - t / 0.07;
    p.glow(0, 0, (o.core * 2 + o.len * 0.5) * k, FIRE[1], 0.35 * k);
    for (const q of T) for (let s = 0; s < 9; s++) { const u = s / 9, r = o.core * 0.62 * q.w * (1 - u) ** 1.3 * k, a = q.a + q.b * u * u, L = q.l * u * (0.6 + 0.4 * k); if (r > 0.6) p.circle(Math.cos(a) * L, Math.sin(a) * L, r, FIRE[u > 0.62 ? 2 : u > 0.34 ? 3 : 4], 1); }
    for (const [x, y, r] of B) p.circle(x * o.core * 0.5, y * o.core * 0.5, r * o.core * 0.6 * k, FIRE[4], 1); p.circle(0, 0, o.core * 0.52 * k, FIRE[5], 1); p.glow(0, 0, o.core * 1.5, FIRE[4], 0.8 * k);
  } };
}, seed, 40);
/** 쏜 뒤 총구에서 피어오르는 연기 한 오라기. */
const wisp = (seed: number, big: number) => mod([80, 96], [40, 76], 1.25, (R) => {
  const ps = new Particles({ rng: R, ground: () => 999 }), sway = R.range(-9, 9); for (let i = 0; i < 9; i++) ps.spawn(P.VAPOUR, R.range(-2, 2), R.range(-2, 1), sway * R.range(0.3, 1) + R.range(-4, 4), R.range(-46, -18), R.range(0.6, 1.15), mix(hex("#7d7a76"), hex("#b9b5af"), R.next()), R.range(3, 7.5) * big, R.range(0, 0.12));
  return { update(dt) { ps.update(dt); }, draw(p) { ps.draw(p); } };
}, seed);
/** 벽에 맞은 자리: 가루가 앞으로 뿜었다가 가라앉는다. */
const puff = (lo: string, hi: string, sparks = 0, seed = 2, haze = true) => mod([96, 96], [48, 54], 1.4, (R) => {
  const A = hex(lo), B = hex(hi), ps = new Particles({ rng: R, ground: () => 99 }), li = new Lights(); if (sparks) li.add(0, 0, 14, hex("#ffd27a"), 0.9, 0.1);
  for (let i = 0; i < 9; i++) { const a = R.range(-2.8, -0.35), v = R.range(14, 70); ps.spawn(P.DUST, R.range(-2, 2), R.range(-2, 2), Math.cos(a) * v, Math.sin(a) * v, R.range(0.3, 0.66), mix(A, B, R.next()), R.range(2.4, 5.4)); }
  for (let i = 0; i < 12; i++) { const a = R.range(-3, -0.1), v = R.range(60, 170); ps.spawn(P.GRIT, 0, 0, Math.cos(a) * v, Math.sin(a) * v, R.range(0.25, 0.6), mix(A, B, R.next()), 1.3); }
  for (let i = 0; i < sparks; i++) { const a = R.range(-3.1, 0), v = R.range(90, 260); ps.spawn(P.SPARK, 0, 0, Math.cos(a) * v, Math.sin(a) * v, R.range(0.1, 0.34)); }
  if (haze) for (let i = 0; i < 8; i++) ps.spawn(P.VAPOUR, R.range(-6, 6), R.range(-6, 4), R.range(-16, 16), R.range(-14, 3), R.range(0.8, 1.35), mix(A, B, R.next()), R.range(6, 12), R.range(0, 0.1));
  let t = 0; return { update(dt) { t += dt; ps.update(dt); li.update(dt); }, draw(p) { ps.draw(p); li.draw(p); if (sparks && t < 0.05) sparkle(p, 0, 0, 8, hex("#fff6d8"), hex("#ffb84a")); } };
}, seed);
const burst = mod([200, 200], [100, 104], 1.3, (R) => {
  const ps = new Particles({ rng: R, ground: () => 40 }), li = new Lights(), W = ["#7a8aa0", "#b8c8e0", "#e4eefc", "#ffffff"].map(hex); li.add(0, 0, 96, W[2], 1, 0.4); li.add(0, 0, 44, W[3], 1, 0.22);
  for (let i = 0; i < 70; i++) { const a = R.range(0, 6.283), v = R.range(90, 420); ps.spawn(P.SPARK, 0, 0, Math.cos(a) * v, Math.sin(a) * v - 40, R.range(0.15, 0.7)); }
  for (let i = 0; i < 22; i++) { const a = R.range(0, 6.283), v = R.range(10, 80); ps.spawn(P.SMOKE, R.range(-8, 8), R.range(-8, 6), Math.cos(a) * v, Math.sin(a) * v - 10, R.range(0.6, 1.25), mix(hex("#6e7480"), hex("#c8ccd4"), R.next()), R.range(7, 15), R.range(0, 0.08)); }
  let t = 0; return { update(dt) { t += dt; ps.update(dt); li.update(dt); }, draw(p) { ps.draw(p); li.draw(p); if (t < 0.12) { flare(p, 0, 0, 70 * (1 - t / 0.14), 1, W); p.circle(0, 0, 26 * (1 - t / 0.14), W[3], 1); } } };
}, 5);
const splinter = mod([140, 140], [70, 74], 0.9, (R) => {
  const ps = new Particles({ rng: R, ground: () => 60 }), A = hex("#6b4526"), B = hex("#d0a064");
  for (let i = 0; i < 40; i++) { const a = R.range(0, 6.283), v = R.range(60, 260); ps.spawn(P.GRIT, R.range(-8, 8), R.range(-10, 10), Math.cos(a) * v, Math.sin(a) * v - 50, R.range(0.35, 0.85), mix(A, B, R.next()), R.range(1.2, 2.6)); }
  for (let i = 0; i < 12; i++) { const a = R.range(0, 6.283), v = R.range(14, 70); ps.spawn(P.DUST, R.range(-8, 8), R.range(-10, 10), Math.cos(a) * v, Math.sin(a) * v, R.range(0.4, 0.85), mix(hex("#8a7a64"), hex("#c8b898"), R.next()), R.range(5, 9)); }
  return { update(dt) { ps.update(dt); }, draw(p) { ps.draw(p); } };
}, 7);
const zap = mod([48, 48], [24, 24], 0.3, (R) => { const ps = new Particles({ rng: R, ground: () => 99, sparks: ["#1a4a9a", "#4aa0ff", "#c8ecff", "#ffffff"].map(hex) }); for (let i = 0; i < 14; i++) { const a = R.range(0, 6.283), v = R.range(40, 150); ps.spawn(P.SPARK, 0, 0, Math.cos(a) * v, Math.sin(a) * v, R.range(0.08, 0.26)); } let t = 0; return { update(dt) { t += dt; ps.update(dt); }, draw(p) { ps.draw(p); if (t < 0.12) p.glow(0, 0, 16, hex("#5ab4ff"), 1 - t / 0.12); } }; }, 9);
const hurt = mod([48, 48], [24, 26], 0.45, (R) => { const ps = new Particles({ rng: R, ground: () => 99 }), A = hex("#4a0c10"), B = hex("#a02424"); for (let i = 0; i < 7; i++) { const a = R.range(0, 6.283), v = R.range(10, 46); ps.spawn(P.DUST, 0, 0, Math.cos(a) * v, Math.sin(a) * v, R.range(0.16, 0.4), mix(A, B, R.next()), R.range(1.6, 3.6)); } for (let i = 0; i < 9; i++) { const a = R.range(0, 6.283), v = R.range(40, 110); ps.spawn(P.GRIT, 0, 0, Math.cos(a) * v, Math.sin(a) * v - 20, R.range(0.2, 0.42), mix(A, B, R.next()), 1.2); } return { update(dt) { ps.update(dt); }, draw(p) { ps.draw(p); } }; }, 11);

/** 타오르는 불덩이: 아래가 희고 위로 갈수록 붉다. 솟다가 잘게 부서진다. */
const blaze = (seed: number) => mod([64, 80], [32, 54], 0.5, (R) => {
  const L = Array.from({ length: 15 }, () => ({ x: R.range(-9, 9), v: R.range(38, 92), r: R.range(4, 9.5), d: R.range(0, 0.16), w: R.range(-9, 9) })), ps = new Particles({ rng: R, ground: () => 999 }); for (let i = 0; i < 8; i++) ps.spawn(P.SPARK, R.range(-6, 6), 0, R.range(-60, 60), R.range(-150, -40), R.range(0.15, 0.45)); let t = 0;
  return { update(dt) { t += dt; ps.update(dt); }, draw(p) { for (const pass of [0, 1]) for (const q of L) { const u = (t - q.d) / 0.32; if (u < 0 || u > 1) continue; const y = -q.v * u * 0.32, r = q.r * (1 - u) ** 0.8 * (pass ? 0.55 : 1); if (r > 0.7) p.circle(q.x * (1 - u * 0.5) + Math.sin(u * 5 + q.w) * 2, y, r, FIRE[pass ? (u < 0.3 ? 5 : u < 0.6 ? 4 : 3) : u < 0.35 ? 3 : u < 0.7 ? 2 : 1], 1); } ps.draw(p); } };
}, seed, 30);
/** 되풀이되는 뭉게구름: 덩이들이 제자리에서 부풀고 돈다. 처음과 끝이 이어진다. */
const cloud = mod([64, 64], [32, 32], 2, (R) => {
  const L = Array.from({ length: 34 }, (_, i) => { const a = i * 2.4 + R.range(-0.3, 0.3), d = Math.sqrt(1 - i / 34) * 20; return { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.86, r: R.range(6, 11) * (1 - d / 40), p: R.range(0, 6.283), v: R.range(1.2, 3), c: mix(hex("#9ea19a"), hex("#dedfd6"), R.range(0, 0.8) * (0.55 - (Math.sin(a) * d) / 60)) }; }); let t = 0;
  return { update(dt) { t += dt; }, draw(p) { const w = (t / 2) * 6.283; for (const q of L) p.circle(q.x + Math.cos(w + q.p) * q.v, q.y + Math.sin(w + q.p) * q.v, q.r + Math.sin(w * 2 + q.p) * 0.8, q.c, 1); } };
}, 77, 8);
export const FX: Record<string, FxModule> = {
  gas: cloud, pava: puff("#8a6a3a", "#e6d2a0", 0, 91), mist: mod([64, 64], [32, 32], 0.4, (R) => { const ps = new Particles({ rng: R, ground: () => 999 }); for (let i = 0; i < 16; i++) { const a = R.range(0, 6.283), v = R.range(4, 34); ps.spawn(P.VAPOUR, R.range(-6, 6), R.range(-6, 6), Math.cos(a) * v, Math.sin(a) * v, R.range(0.15, 0.38), mix(hex("#c8752a"), hex("#ecc58c"), R.next()), R.range(1.6, 4.4)); } return { update(dt) { ps.update(dt); }, draw(p) { ps.draw(p); } }; }, 93, 30), sting: puff("#2a2b2d", "#8a8c90", 26, 78),
  rifle0: muzzle(3, { tongues: 4, len: 30, core: 9, side: true, sparks: 7 }), rifle1: muzzle(14, { tongues: 3, len: 26, core: 10, side: true, sparks: 6 }), rifle2: muzzle(29, { tongues: 5, len: 33, core: 8, side: true, sparks: 8 }),
  pistol0: muzzle(5, { tongues: 2, len: 15, core: 8, sparks: 3, smoke: 3 }), pistol1: muzzle(16, { tongues: 3, len: 18, core: 7, sparks: 2, smoke: 3 }), pistol2: muzzle(31, { tongues: 2, len: 13, core: 9, sparks: 3, smoke: 4 }),
  shot0: muzzle(41, { tongues: 5, len: 32, core: 12, sparks: 16, smoke: 10 }), shot1: muzzle(52, { tongues: 6, len: 36, core: 11, sparks: 18, smoke: 11 }), wisp0: wisp(61, 1), wisp1: wisp(62, 0.85), wisp2: wisp(63, 1.2),
  plaster: puff("#a89f8e", "#efe9da"), wood: puff("#6b4a2c", "#c79c66", 0, 4), metal: puff("#6a6e74", "#aeb4bc", 16, 6), stone: puff("#77746c", "#bdb8ab", 4, 8), soil: puff("#4a3a26", "#8a7450", 0, 10), cloth: puff("#9a9284", "#ddd6c6", 0, 12), glass: puff("#8fb0c0", "#eef8ff", 0, 13, false),
  blaze0: blaze(201), blaze1: blaze(202), blaze2: blaze(203), bang: burst, splinter, zap, hurt,
};
