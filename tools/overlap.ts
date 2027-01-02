// 놓인 모델끼리 블록 단위로 파고든 데를 찾는다: npx tsx tools/overlap.ts   (소품, 단서, 증거. 받쳐 놓인 정도는 셈하지 않는다)
import { MODELS } from "../src/art/model";
import { MAPS } from "../src/maps";
import { KIT } from "../src/sim/arms";
import { World } from "../src/sim/world";
type B = [number, number, number, number, number, number]; interface Put { m: string; x: number; y: number; z: number; turn: number }
const boxes = (p: Put): B[] => (MODELS[p.m]?.boxes ?? []).map((b) => { const c = Math.round(Math.cos((p.turn * Math.PI) / 2)), s = Math.round(Math.sin((p.turn * Math.PI) / 2)), r = (b.rot ?? [0, 0, 0]) as number[], mid = b.from.map((v, i) => (v + b.to[i]) / 2), f = Math.abs(r[0]) + Math.abs(r[1]) + Math.abs(r[2]) > 12 ? 0.6 : 1, l = b.from.map((v, i) => mid[i] + (v - mid[i]) * f), h = b.to.map((v, i) => mid[i] + (v - mid[i]) * f), X = [l[0] * c + l[2] * s, h[0] * c + h[2] * s], Z = [-l[0] * s + l[2] * c, -h[0] * s + h[2] * c]; return [p.x + Math.min(...X) / 16, p.y + l[1] / 16, p.z + Math.min(...Z) / 16, p.x + Math.max(...X) / 16, p.y + h[1] / 16, p.z + Math.max(...Z) / 16] as B; });
const deep = (a: B, b: B): number => Math.min(a[3] - b[0], b[3] - a[0], a[4] - b[1], b[4] - a[1], a[5] - b[2], b[5] - a[2]);
const hull = (l: B[]): B => l.reduce((q, b) => [Math.min(q[0], b[0]), Math.min(q[1], b[1]), Math.min(q[2], b[2]), Math.max(q[3], b[3]), Math.max(q[4], b[4]), Math.max(q[5], b[5])] as B);
const seen = new Map<string, number>(); const cmp = (a: Put, A: B[], b: Put, C: B[], tag: string): void => { if (!A.length || !C.length || deep(hull(A), hull(C)) < 0.012) return; let d = 0; for (const p of A) for (const q of C) d = Math.max(d, deep(p, q)); if (d > 0.012) { const k = `${tag} ${a.m} @${a.x.toFixed(2)},${a.y.toFixed(2)},${a.z.toFixed(2)} + ${b.m} @${b.x.toFixed(2)},${b.y.toFixed(2)},${b.z.toFixed(2)}`; seen.set(k, Math.max(seen.get(k) ?? 0, d)); } };
for (const [id, def] of Object.entries(MAPS)) {
  const P: Put[] = def.props.map((p) => ({ m: p.m, x: p.x, y: p.y ?? 0, z: p.z, turn: p.turn ?? 0 })), L = P.map(boxes); for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) if (Math.hypot(P[i].x - P[j].x, P[i].z - P[j].z) < 3) cmp(P[i], L[i], P[j], L[j], id);
  if (id !== "hq") for (let s = 1; s <= 14; s++) { const w = new World(id, KIT, s); for (const q of [...w.clues.map((c) => ({ ...c })), ...(w.deal?.proofs ?? []).map((p) => ({ m: p.k === "crate" ? "gun_crate" : p.k === "powder" ? "powder" : "ledger", x: p.x, y: p.y, z: p.z, turn: p.turn }))]) { const Q = boxes(q); P.forEach((p, i) => { if (Math.hypot(p.x - q.x, p.z - q.z) < 2.5) cmp(q, Q, p, L[i], `${id} 씨앗`); }); } }
}
for (const [k, d] of [...seen].sort((a, b) => b[1] - a[1])) console.log(`${(d * 100).toFixed(1)}cm  ${k}`); console.log(`${seen.size}곳`);
