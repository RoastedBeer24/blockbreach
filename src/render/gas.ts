// 최루 연기: 규칙의 덩어리(sim/gas.ts)를 그 자리에 그린다. 그림은 pixelfx로 그려 둔 뭉게구름이다.
import * as THREE from "three";
import type { World } from "../sim/world";
import { sheetOf } from "./fx";
import { gasMaterial } from "./material";

const MAX = 170;
export class GasLayer {
  readonly mesh: THREE.InstancedMesh; private info: THREE.InstancedBufferAttribute; private mat: THREE.ShaderMaterial; private M = new THREE.Matrix4(); /** 카메라가 연기 속에 얼마나 잠겼는가 */ inside = 0; /** 연막 속에 얼마나 잠겼는가 */ fog = 0;
  constructor() { const g = new THREE.PlaneGeometry(1, 1); this.info = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); g.setAttribute("info", this.info); this.mat = gasMaterial(); this.mesh = new THREE.InstancedMesh(g, this.mat, MAX); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.count = 0; this.mesh.visible = false; }
  update(w: World, cam: THREE.Camera, t: number, seen: (x: number, y: number, z: number) => boolean, dt: number): void {
    const P = w.gas.puffs, c = cam.position; const now = P.length ? Math.min(1, w.gas.at(w, c) * 1.1) : 0; this.inside += (now - this.inside) * Math.min(1, dt * 4); { const q = P.length ? Math.min(1, w.gas.fog(w, c) * 2.4) : 0; this.fog += (q - this.fog) * Math.min(1, dt * 4); } this.mesh.visible = P.length > 0; if (!P.length) return;
    const s = sheetOf("gas"); if (!s) return; const u = this.mat.uniforms; u.tMap.value = s.tex; u.uGrid.value.set(s.cols, s.rows, s.n);
    const l = P.map((q) => ({ q, d: Math.hypot(q.x - c.x, q.y - c.y, q.z - c.z) })).filter((o) => seen(o.q.x, o.q.y - 0.4, o.q.z)).sort((a, b) => a.d - b.d).slice(0, MAX).reverse(); this.mesh.count = l.length;
    l.forEach(({ q }, i) => { const k = q.r * (q.s ? 2.5 : 2.1), b = Math.sin(t * 0.5 + q.seed) * 0.05; this.M.makeScale(k, k * 0.92, 1).setPosition(q.x, q.y + b, q.z); this.mesh.setMatrixAt(i, this.M); this.info.setXYZW(i, (t * 7 + q.seed * 5) % s.n, Math.min(1, w.gas.power(q)), q.seed * 0.61, q.s ? 1 : 0); }); this.mesh.instanceMatrix.needsUpdate = true; this.info.needsUpdate = true;
  }
}
