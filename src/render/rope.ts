// 레펠 줄: 고리에서 난간을 넘어, 매달린 사람의 허리를 지나 땅까지 늘어진다. 그리고 방에 놓인 증거물.
import * as THREE from "three";
import { modelMaterial } from "./material";
import { crispTexture } from "./models";
import type { World } from "../sim/world";

const UP = new THREE.Vector3(0, 1, 0), R = 0.008;
export class RopeLayer {
  readonly root = new THREE.Group(); private segs: THREE.Mesh[] = []; private geo: THREE.BufferGeometry; private mat: THREE.ShaderMaterial; private sway = new Map<number, THREE.Vector3>();
  constructor() {
    this.geo = new THREE.BoxGeometry(R * 2, 1, R * 2, 1, 6, 1); this.geo.translate(0, 0.5, 0);
    this.mat = modelMaterial(crispTexture(4, 32, () => { const p = new Uint8Array(4 * 32 * 4); for (let i = 0; i < 128; i++) { const x = i % 4, y = i >> 2, on = (x + y) % 8 < 2, v = (x * 7 + y * 13) % 5; p.set(on ? [214 + v, 120 + v, 40, 255] : [44 + v * 2, 48 + v * 2, 54 + v * 2, 255], i * 4); } return p; }), 0);
  }
  private put(n: number, a: THREE.Vector3, b: THREE.Vector3): void { let m = this.segs[n]; if (!m) { m = new THREE.Mesh(this.geo, this.mat); m.frustumCulled = false; m.matrixAutoUpdate = false; this.root.add(m); this.segs.push(m); } const d = b.clone().sub(a), l = Math.max(0.001, d.length()); m.visible = true; m.matrix.compose(a, new THREE.Quaternion().setFromUnitVectors(UP, d.divideScalar(l)), new THREE.Vector3(1, l, 1)); m.matrixWorldNeedsUpdate = true; }
  update(w: World, k: number, dt: number, waist: (id: number) => THREE.Vector3 | null): void {
    let n = 0; const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    for (const a of w.actors) {
      const r = a.rope; if (!r) { this.sway.delete(a.id); continue; } const A = r.a, x = a.px + (a.x - a.px) * k, y = a.py + (a.y - a.py) * k, z = a.pz + (a.z - a.pz) * k, me = a === w.me, hip = (!me && waist(a.id)) || V(x - (me ? 0.17 * A.out : 0), y + 0.98, z - A.out * (me ? 0.24 : 0.16)), ring = V(A.x, A.top + 0.55, A.z + A.out * 0.26), over = r.s === "hang" || r.s === "in" || Math.abs(z - A.wall) < 0.3 || (z - A.wall) * A.out > 0;
      const e0 = V(A.x + r.lat * 0.72, A.top + 0.925, A.wall - A.out * 0.26), e1 = V(A.x + r.lat * 0.88, A.top + 0.925, A.wall + A.out * 0.03);
      if (over) { this.put(n++, ring, e0); this.put(n++, e0, e1); if (!(me && r.s === "in")) this.put(n++, e1, hip); /* 뛰어드는 동안에는 줄이 눈앞을 가린다 */ } else this.put(n++, ring, hip);
      // 남은 줄은 땅까지 늘어지고, 움직임을 늦게 따라온다
      const foot = this.sway.get(a.id) ?? V(x, 0, z), q = 1 - Math.exp(-2.4 * dt), low = Math.max(0.02, w.sp.ground(x, y, A.wall + A.out * 0.6, 0.02)); foot.x += (x - foot.x) * q; foot.z += (A.wall + A.out * 0.5 - foot.z) * q; foot.y = low; this.sway.set(a.id, foot); if (over && r.s !== "in" && y > low + 0.3) this.put(n++, hip, foot);
    }
    for (; n < this.segs.length; n++) this.segs[n].visible = false;
  }
}
