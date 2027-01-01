// 봇이 임무를 하는 동안 모든 사람의 몸과 뼈를 매 틱 재어, 벽이나 서로에게 파묻힌 몸과 튀는 동작을 찾는다.
//   TOOL=play|raid LEVEL=normal npx tsx tools/audit.ts 4 100 [front|roof]
import * as THREE from "three";
import { POINTS } from "../src/art/model/guns";
import { Rig } from "../src/render/pose";
import { JOINTS } from "../src/art/model/people";
import { World, DT, type Actor } from "../src/sim/world";

type Note = { n: number; max: number; ex: string[] };
const R = new Map<string, Note>(), memo = new WeakMap<World, Map<number, { rig: Rig; p: number[][]; key: string; since: number; root: number[] }>>(), old = World.prototype.step;
const note = (k: string, v: number, ex: string) => { const q = R.get(k) ?? { n: 0, max: 0, ex: [] }; q.n++; if (v > q.max) { q.max = v; q.ex.unshift(ex); q.ex.length = Math.min(q.ex.length, 4); } R.set(k, q); };
const what = (a: Actor) => (a.rag ? "누운 몸" : a.rope ? `줄:${a.rope.s}` : a.climb ? "넘기" : a.nest ? "숨음" : a.seat ? "앉음" : `${a.pose}${a.brain?.mode ? `:${a.brain.mode}` : a.order ? `:${a.order.k}` : ""}${a.pain > 0 ? ":아픔" : ""}${a.stun > 0.3 ? ":휘청" : ""}${a.reload > 0 ? ":장전" : ""}${a.swap > 0.1 ? ":바꿔 듦" : ""}${a.tool ? `:${a.tool}` : ""}`);
let ticks = 0, guns = 0; const dir = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => { const l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1; return { x: (b.x - a.x) / l, y: (b.y - a.y) / l, z: (b.z - a.z) / l }; };
World.prototype.step = function (i) {
  old.call(this, i); const w = this as World; if (!w.mission) return; ticks++; let m = memo.get(w); if (!m) memo.set(w, (m = new Map()));
  for (const a of w.actors) {
    if (a.gone || a.nest) { m.delete(a.id); continue; } let q = m.get(a.id); if (!q) m.set(a.id, (q = { rig: new Rig(), p: [], key: "", since: 0, root: [] }));
    const g = w.gunOf(a), id = a.tool && a.hp > 0 ? a.tool : a.pose === "cuffed" ? null : g && a.pose === "stand" ? g.id : null; q.rig.probe = (b, t) => { const e = { x: b.x, y: b.y + w.eyeH(b) * 0.8, z: b.z }, L = Math.hypot(t.x - e.x, t.y - e.y, t.z - e.z), h = w.sp.ray(e, dir(e, t), L + 0.03); return h ? L + 0.03 - h.t : 0; }; q.rig.update(a, a.x, a.y, a.z, w.t, DT, id);
    const ps = JOINTS.map((j) => { const v = q!.rig.joint(j.name); return [v.x, v.y, v.z]; }), key = what(a), at = `씨앗 ${w.seed} ${w.t.toFixed(2)}초 ${a.name}#${a.id} ${q.key}→${key} @${a.x.toFixed(2)},${a.y.toFixed(2)},${a.z.toFixed(2)} ${w.roomName(w.roomOf(a), a.y)}`;
    if (q.p.length) { const dx = a.x - q.root[0], dy = a.y - q.root[1], dz = a.z - q.root[2], jump = Math.hypot(dx, dy, dz); if (jump > (Math.abs(dy) < 0.21 ? 0.3 : 0.14)) note(`자리가 튐 ${key}`, jump, at); ps.forEach((p, n) => { const ey = p[1] - q!.p[n][1], d = Math.hypot(p[0] - q!.p[n][0] - dx, Math.min(Math.abs(ey), Math.abs(ey - dy)), p[2] - q!.p[n][2] - dz); if (a === w.me) return; /* 봇은 고개를 한 번에 돌린다 */ if (d > 0.13) note(`뼈가 튐 ${q!.key}→${key}`, d, `${JOINTS[n].name} ${at}`); }); }
    q.p = ps; q.key = key; q.root = [a.x, a.y, a.z]; if (ps.some((p) => p.some((v) => !Number.isFinite(v)))) note("셈이 깨짐", 1, at);
    if (!a.rag && !a.climb && !a.rope && !a.seat && a.hp > 0) {
      if (w.sp.blocked(a.x, a.y, a.z, 0.1, 1.1)) note(`몸이 벽이나 가구 속 ${key}`, 1, at); const gr = w.sp.ground(a.x, a.y, a.z, 0.15); if (gr > -5 && Math.abs(a.y - gr) > 0.21 && !a.air) note(`떠 있거나 묻힘 ${key}`, Math.abs(a.y - gr), at);
      for (const b of w.actors) if (b.id > a.id && !b.rag && !b.gone && !b.nest && !b.rope && !b.climb && b.hp > 0 && a.grab !== b.id && b.grab !== a.id && Math.abs(a.y - b.y) < 1) { const d = Math.hypot(a.x - b.x, a.z - b.z); if (d < 0.3) note(`둘이 겹침 ${[key, what(b)].sort().join(" + ")}`, 0.3 - d, `${at} / ${b.name}#${b.id}`); }
      const head = ps[JOINTS.findIndex((j) => j.name === "head")]; if (!w.sp.clear({ x: a.x, y: a.y + 0.9, z: a.z }, { x: head[0], y: head[1] + 0.1, z: head[2] })) note(`머리가 벽 너머 ${key}`, 1, at);
    }
    if (q.rig.gunOn && g && id === g.id && !a.rope && !a.climb) { const P = POINTS[g.id]?.muzzle ?? [0, 0, -20], t = new THREE.Vector3(P[0] * 0.01, P[1] * 0.01, P[2] * 0.01).applyMatrix4(q.rig.gun), c = { x: a.x, y: a.y + w.eyeH(a) * 0.8, z: a.z }, h = w.sp.ray(c, dir(c, t), 3), L = Math.hypot(t.x - c.x, t.y - c.y, t.z - c.z); guns++; if (h && h.t < L - 0.06) note(`총구가 벽 속 ${key}`, L - h.t, `${g.id} ${at}`); }
    if (a.rag && a.rag.asleep) { const c = ps[JOINTS.findIndex((j) => j.name === "spine")]; if (w.sp.blocked(c[0], c[1] - 0.05, c[2], 0.05, 0.1)) note("누운 몸이 가구 속", 1, at); }
  }
};
process.on("exit", () => { console.log(`\n== 잰 틱 ${ticks}, 총을 든 사람 ${guns}`); for (const [k, q] of [...R].sort((a, b) => b[1].n - a[1].n).slice(0, 45)) console.log(`${String(q.n).padStart(6)}번 최대 ${q.max.toFixed(2)}  ${k}\n          ${q.ex.slice(0, 2).join("\n          ")}`); });
await import(process.env.TOOL === "raid" ? "./raid" : "./play");
