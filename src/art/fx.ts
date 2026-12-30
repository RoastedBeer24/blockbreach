// 총구 불꽃, 벽에 튀는 가루, 불똥, 섬광탄. pixelfx로 그린다. 게임을 켤 때 한 번 그려 두고 되풀이해 쓴다.
import { flare, hex, Lights, mix, P, Particles, Rng, sparkle, type FxModule, type Painter } from "pixelfx";

const mod = (size: [number, number], origin: [number, number], duration: number, make: (R: Rng) => { update(dt: number): void; draw(p: Painter): void }, seed = 1): FxModule => ({ meta: { size, origin, duration, loop: false, fps: 24, options: { seed } }, create: (o: unknown) => make(new Rng((o as { seed: number }).seed)) });
const FIRE = ["#5a1c08", "#a83a0c", "#ea7a1c", "#ffb840", "#ffe48a", "#fff8dc"].map(hex);
/** 앞에서 본 총구 불꽃. 세 갈래로 터졌다가 연기로 꺼진다. */
const muzzle = (seed: number, big: number) => mod([72, 72], [36, 36], 0.2, (R) => {
  const arms = Array.from({ length: 5 }, (_, i) => [i * 1.257 + R.range(-0.35, 0.35), R.range(11, 21) * big]); let t = 0; const ps = new Particles({ rng: R, ground: () => 99 });
  for (let i = 0; i < 9; i++) { const a = R.range(0, 6.28), v = R.range(60, 190); ps.spawn(P.SPARK, 0, 0, Math.cos(a) * v, Math.sin(a) * v, R.range(0.05, 0.16)); }
  for (let i = 0; i < 4; i++) ps.spawn(P.VAPOUR, R.range(-3, 3), R.range(-3, 3), R.range(-20, 20), R.range(-26, -4), 0.2, hex("#8a8078"), R.range(3, 6), 0.03);
  return { update(dt) { t += dt; ps.update(dt); }, draw(p) {
    if (t < 0.07) { const k = 1 - t / 0.09; for (const [a, l] of arms) { const L = l * k; for (let s = 0; s < 3; s++) p.beam(0, 0, Math.cos(a) * L * (1 - s * 0.22), Math.sin(a) * L * (1 - s * 0.22), (3.4 - s) * k * big, FIRE[3 + s], 0.95); } p.circle(0, 0, 6.5 * k * big, FIRE[5], 1); p.glow(0, 0, 30 * k * big, FIRE[3], 0.75 * k); p.glow(0, 0, 13 * big, FIRE[4], k); }
    ps.draw(p); } };
}, seed);
/** 벽에 맞은 자리: 가루가 앞으로 뿜었다가 가라앉는다. */
const puff = (lo: string, hi: string, sparks = 0, seed = 2) => mod([80, 80], [40, 46], 0.7, (R) => {
  const A = hex(lo), B = hex(hi), ps = new Particles({ rng: R, ground: () => 99 }), li = new Lights(); if (sparks) li.add(0, 0, 14, hex("#ffd27a"), 0.9, 0.1);
  for (let i = 0; i < 9; i++) { const a = R.range(-2.8, -0.35), v = R.range(14, 70); ps.spawn(P.DUST, R.range(-2, 2), R.range(-2, 2), Math.cos(a) * v, Math.sin(a) * v, R.range(0.3, 0.66), mix(A, B, R.next()), R.range(2.4, 5.4)); }
  for (let i = 0; i < 12; i++) { const a = R.range(-3, -0.1), v = R.range(60, 170); ps.spawn(P.GRIT, 0, 0, Math.cos(a) * v, Math.sin(a) * v, R.range(0.25, 0.6), mix(A, B, R.next()), 1.3); }
  for (let i = 0; i < sparks; i++) { const a = R.range(-3.1, 0), v = R.range(90, 260); ps.spawn(P.SPARK, 0, 0, Math.cos(a) * v, Math.sin(a) * v, R.range(0.1, 0.34)); }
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

export const FX: Record<string, FxModule> = {
  muzzle0: muzzle(3, 1), muzzle1: muzzle(14, 1.05), muzzle2: muzzle(27, 0.95), muzzle_big: muzzle(41, 1.4),
  plaster: puff("#a89f8e", "#efe9da"), wood: puff("#6b4a2c", "#c79c66", 0, 4), metal: puff("#6a6e74", "#aeb4bc", 16, 6), stone: puff("#77746c", "#bdb8ab", 4, 8), soil: puff("#4a3a26", "#8a7450", 0, 10), cloth: puff("#9a9284", "#ddd6c6", 0, 12), glass: puff("#8fb0c0", "#eef8ff", 5, 13),
  bang: burst, splinter, zap, hurt,
};
