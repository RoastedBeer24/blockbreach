// 진압 모드: 적이 많고 함정과 숨은 척하는 적이 없다. 시민은 구하는 것이 임무의 목표인 맵에 한 명만 있다.
import type { Spot } from "../maps/types";
import { GUNS } from "./arms";
import { hood } from "./bank";
import { makePlant, stashDye } from "./dye";
import { dist3, v3 } from "./math";
import type { World } from "./world";

export type Mode = "normal" | "crush";
export const MODES: Record<Mode, { name: string; note: string }> = {
  normal: { name: "일반", note: "시민과 함정이 있다. 누구인지 보고 쏜다" },
  crush: { name: "진압", note: "적이 훨씬 많고 항복하지 않는다. 기관총을 든 자도 있다. 함정은 없다. 경고도 체포도 필요 없다" },
};
/** 적의 수, 중무장과 방탄판의 몫, 무른 정도(수가 많은 만큼 하나하나는 일반보다 조금 굼뜨다), 구할 사람. */
const CAST: Record<string, { n: [number, number]; heavy: number; vest: number; ease: number; save?: { model: string; name: string } }> = {
  house: { n: [10, 12], heavy: 0.1, vest: 0.35, ease: 1.7, save: { model: "civ_woman", name: "마라 헤일" } },
  motel: { n: [16, 18], heavy: 0.16, vest: 0.55, ease: 1.2 },
  bank: { n: [18, 20], heavy: 0.16, vest: 0.55, ease: 0.8, save: { model: "civ_man", name: "지점장" } },
  dye: { n: [22, 24], heavy: 0.16, vest: 0.55, ease: 1.3, save: { model: "worker_a", name: "기술자" } },
  cold: { n: [16, 18], heavy: 0.16, vest: 0.55, ease: 0.8, save: { model: "worker_a", name: "지게차 기사" } },
};
const PLAIN = ["sus_hood", "sus_jacket", "sus_red", "sus_hood_b", "sus_jacket_b", "sus_track"];
/** 배역을 세운다. first는 먼저 채울 방들 (모텔에서 일당이 빌린 방). */
export function castCrush(w: World, first: string[] = []): void {
  if (w.map.def.id === "dye") { makePlant(w); stashDye(w); }
  const R = w.rng, D = w.map.def, C = CAST[D.id], T = D.tune!, used = new Map<string, number>(); w.setEase(C.ease);
  const n = R.int(C.n[0], C.n[1]) + (w.level === "easy" ? -2 : 0), big = Math.max(1, Math.round(n * C.heavy)), kinds: string[] = []; for (let i = 0; i < big; i++) kinds.push(i % 2 ? "sus_tank" : "sus_heavy"); while (kinds.length < n) kinds.push(...R.shuffle([...PLAIN])); kinds.length = n; R.shuffle(kinds);
  // 방마다 고르게: 아직 적은 방부터 채우고, 서로 붙어 서지 않게 한다
  const l = R.shuffle([...D.sus]), key = (s: Spot) => `${s.room}${s.y}`, far = (s: Spot) => w.actors.every((a) => a.side === "cop" || dist3(a, s) > 1.1); let left = first.length * 2;
  for (const k of kinds) {
    const ok = l.filter(far), own = left-- > 0 ? ok.filter((s) => first.includes(s.room)) : [], s = (own.length ? own : ok.length ? ok : l).reduce((a, b) => ((used.get(key(b)) ?? 0) < (used.get(key(a)) ?? 0) ? b : a)); l.splice(l.indexOf(s), 1); used.set(key(s), (used.get(key(s)) ?? 0) + 1);
    const a = w.enlist(s, k, C.vest); a.brain!.fake = a.brain!.fake && R.chance(0.5); if (D.id === "bank" && R.chance(0.3)) hood(a); if (D.rooms[w.roomOf(a)]?.fumes) { hood(a); if (R.chance(0.6)) a.guns[0] = { id: "knife", ammo: GUNS.knife.ammo[0], load: 1, chamber: true, mags: [] }; } if (!l.length) break;
  }
  // 기관총을 든 적 하나. 첫 임무에는 없다
  if (D.id !== "house") { const a = w.actors.find((q) => q.brain && q.guns[0]?.id === "wasr10" && !D.rooms[w.roomOf(q)]?.fumes); if (a) a.guns[0] = { id: "pkm", ammo: "54r", load: 100, chamber: true, mags: [100] }; }
  if (!C.save) return; const s = R.pick(D.civ.filter((q) => w.actors.every((a) => a.side === "cop" || dist3(a, q) > 0.9))), c = w.add({ side: "civ", model: C.save.model, name: C.save.name, x: s.x, y: s.y, z: s.z, yaw: R.range(-3, 3) }); c.pose = "cower"; c.torch = false;
  // 같은 방의 권총을 든 적이 방패로 삼을 수 있다
  if (R.chance(T.hostage)) { const a = w.actors.filter((q) => q.brain && GUNS[q.guns[0]!.id].pistol && w.roomOf(q) === w.roomOf(c))[0]; if (a) { const b = a.brain!; b.taker = true; b.rover = false; b.nerve = R.range(0.3, 0.75); b.home = v3(a.x, a.y, a.z); } }
}
