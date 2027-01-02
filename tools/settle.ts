// 한 평면에 겹친 면은 볼 때마다 앞뒤가 바뀌어 깜빡인다. 같은 쪽을 보며 겹친 두 블록 가운데 나중에 적은 것을
// 머리카락만큼 부풀려 위에 앉힌다. 모델을 뽑을 때 저절로 하므로 블록을 적을 때 신경 쓰지 않아도 된다.
import * as THREE from "three";
import type { BoxDef, ModelDef } from "../src/art/model/types";

/** 한 번에 띄우는 폭 (텍스처 픽셀). 게임의 1/800칸이라 눈에는 보이지 않는다. */
const LIFT = 0.04;
const RAD = Math.PI / 180;

interface Side { box: number; n: THREE.Vector3; d: number; o: THREE.Vector3; u: THREE.Vector3; v: THREE.Vector3; a: number; b: number }

const spin = (r?: readonly number[]) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((r?.[0] ?? 0) * RAD, (r?.[1] ?? 0) * RAD, (r?.[2] ?? 0) * RAD, "ZYX"));
const about = (p: readonly number[], r?: readonly number[]) => new THREE.Matrix4().makeTranslation(p[0], p[1], p[2]).multiply(spin(r)).multiply(new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2]));

/** 함께 보이는 일이 없는 부품들. 표정, 앞머리, 뒷머리처럼 하나만 고르는 것이다. */
function apart(a: BoxDef, b: BoxDef): boolean {
  if (a.bone === b.bone) return false;
  const kin = (s: string) => /^(face|bang|hair|side|ear|horn|beard)(?=_)/.exec(s)?.[1] ?? (/^(hat|beret|straw|kerchief|hood|bandage)$/.test(s) ? "hat" : undefined);
  return !!kin(a.bone) && kin(a.bone) === kin(b.bone);
}

function sidesOf(def: ModelDef): Side[] {
  const bones = new Map<string, THREE.Matrix4>(), at = (name: string): THREE.Matrix4 => {
    const had = bones.get(name);
    if (had) return had;
    const b = def.bones.find((q) => q.name === name), m = b ? about(b.pivot, b.rot) : new THREE.Matrix4();
    if (b?.parent) m.premultiply(at(b.parent));
    bones.set(name, m);
    return m;
  };
  return def.boxes.flatMap((b, box) => {
    const m = at(b.bone).clone();
    if (b.rot) m.multiply(about(b.pivot ?? b.from.map((v, k) => (v + b.to[k]) / 2), b.rot));
    return [0, 1, 2].flatMap((k) => [b.from, b.to].map((side, hi): Side => {
      const i = (k + 1) % 3, j = (k + 2) % 3, p = b.from.slice(), n = [0, 0, 0], u = [0, 0, 0], v = [0, 0, 0];
      p[k] = side[k];
      n[k] = hi ? 1 : -1;
      u[i] = 1;
      v[j] = 1;
      const vec = (q: number[]) => new THREE.Vector3(q[0], q[1], q[2]), N = vec(n).transformDirection(m), O = vec(p).applyMatrix4(m);
      return { box, n: N, d: N.dot(O), o: O, u: vec(u).transformDirection(m), v: vec(v).transformDirection(m), a: b.to[i] - b.from[i], b: b.to[j] - b.from[j] };
    }));
  });
}

/** 두 네모가 겹치는가. 가장자리만 닿은 것은 겹친 것이 아니다. */
function over(p: Side, q: Side): boolean {
  const c = (s: Side) => s.o.clone().addScaledVector(s.u, s.a / 2).addScaledVector(s.v, s.b / 2), gap = c(q).sub(c(p));
  return [p.u, p.v, q.u, q.v].every((ax) => {
    const r = [p, q].reduce((sum, s) => sum + (Math.abs(ax.dot(s.u)) * s.a + Math.abs(ax.dot(s.v)) * s.b) / 2, 0);
    return Math.abs(gap.dot(ax)) < r - 0.05;
  });
}

/** 이보다 가까운 두 면은 앞뒤를 가리지 못한다. */
const NEAR = LIFT * 0.6, REACH = LIFT * 8;
/** 블록마다 부풀릴 양을 정해 돌려준다. */
export function settle(def: ModelDef): ModelDef {
  // 블록 i의 면이 블록 k의 면보다 얼마나 앞에 있는가 (겹친 면마다)
  const planes = sidesOf(def), gaps = def.boxes.map(() => [] as [number, number][]);
  planes.sort((a, b) => a.d - b.d);
  for (let i = 0; i < planes.length; i++)
    for (let j = i + 1; j < planes.length && planes[j].d - planes[i].d < REACH; j++) {
      const p = planes[i], q = planes[j];
      if (p.box === q.box || p.n.dot(q.n) < 0.9998 || apart(def.boxes[p.box], def.boxes[q.box]) || !over(p, q)) continue;
      gaps[p.box].push([q.box, p.d - q.d]);
      gaps[q.box].push([p.box, q.d - p.d]);
    }
  const up: number[] = [];
  def.boxes.forEach((_, i) => {
    const seen = gaps[i].filter(([k]) => k < i);
    let n = 0;
    while (seen.some(([k, d]) => Math.abs(d + n - up[k]) < NEAR)) n += LIFT;
    up.push(n);
  });
  return { ...def, boxes: def.boxes.map((b, i) => (up[i] && !b.still ? { ...b, inflate: (b.inflate ?? 0) + up[i] } : b)) };
}
