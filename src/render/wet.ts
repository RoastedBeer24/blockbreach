// 흘린 물과 음료: 떨어지는 방울, 바닥에 번졌다가 마르는 자국.
import * as THREE from "three";
import type { V3 } from "../sim/math";
import { ambient } from "./material";
interface Pool { m: THREE.Mesh; u: Record<string, THREE.IUniform>; x: number; z: number; y: number; r: number; to: number; age: number }
export class Wet {
  readonly root = new THREE.Group(); private drops: { p: THREE.Vector3; v: THREE.Vector3; c: THREE.Color; r: number }[] = []; private mesh: THREE.InstancedMesh; private pools: Pool[] = []; private geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  constructor() { this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.78 }), 64); this.mesh.frustumCulled = false; this.mesh.count = 0; this.root.add(this.mesh); }
  /** 방울을 뿌린다. n은 개수, v는 튀는 속도. */
  spill(p: THREE.Vector3, v: V3, n: number, color: readonly number[]): void { for (let i = 0; i < n && this.drops.length < 64; i++) { const c = new THREE.Color(color[0] / 255, color[1] / 255, color[2] / 255); this.drops.push({ p: p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.04, 0, (Math.random() - 0.5) * 0.04)), v: new THREE.Vector3(v.x + (Math.random() - 0.5) * 0.7, v.y + 0.3 + Math.random() * 0.5, v.z + (Math.random() - 0.5) * 0.7), c, r: 0.003 + Math.random() * 0.004 }); } }
  private puddle(x: number, y: number, z: number, add: number, c: THREE.Color): void {
    const near = this.pools.find((q) => Math.abs(q.y - y) < 0.05 && Math.hypot(q.x - x, q.z - z) < q.to + 0.04); if (near) { near.to = Math.min(0.3, Math.sqrt(near.to * near.to + add * add)); near.age = Math.min(near.age, 4); return; }
    if (this.pools.length > 26) { const o = this.pools.shift()!; this.root.remove(o.m); (o.m.material as THREE.Material).dispose(); }
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { uC: { value: c.clone() }, uS: { value: Math.random() * 50 }, uA: { value: 1 }, uL: { value: 0.5 } }, vertexShader: "varying vec2 q; varying vec3 vE; void main() { q = position.xz; vec4 w = modelMatrix * vec4(position, 1.0); vE = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: "uniform vec3 uC; uniform float uS, uA, uL; varying vec2 q; varying vec3 vE; void main() { float a = atan(q.y, q.x), r = length(q), R = 0.72 + 0.12 * sin(a * 3.0 + uS) + 0.08 * sin(a * 5.0 - uS * 2.0) + 0.04 * sin(a * 11.0 + uS * 3.0), d = R - r; if (d < 0.0) discard; vec3 e = normalize(vE); float f = pow(1.0 - e.y, 3.0), rim = smoothstep(0.1, 0.02, d), g = smoothstep(0.62, 0.9, sin(q.x * 3.0 + e.x * 6.0 + uS) * 0.5 + 0.5) * smoothstep(0.0, 0.2, d); vec3 wet = uC * 0.16 * uL, sky = vec3(0.86, 0.92, 0.97) * uL; float k = clamp(f * 0.75 + g * 0.35 + rim * 0.16, 0.0, 0.85); gl_FragColor = vec4(mix(wet, sky, k), (0.26 + k * 0.6) * uA * smoothstep(0.0, 0.04, d)); }" });
    const m = new THREE.Mesh(this.geo, mat); m.position.set(x, y + 0.004, z); m.renderOrder = 3; this.root.add(m); this.pools.push({ m, u: mat.uniforms, x, y, z, r: 0.01, to: add, age: 0 });
  }
  update(dt: number, floor: (p: THREE.Vector3) => number): void {
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3();
    this.drops = this.drops.filter((d) => { d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt); const g = floor(d.p); if (d.p.y <= g + 0.01 || d.p.y < -3) { if (g > -3) this.puddle(d.p.x, g, d.p.z, 0.016 + d.r * 4, d.c); return false; } return true; });
    this.mesh.count = this.drops.length; this.drops.forEach((d, i) => { Q.setFromUnitVectors(up, S.copy(d.v).normalize()); this.mesh.setMatrixAt(i, M.compose(d.p, Q, new THREE.Vector3(d.r, d.r * (1.2 + d.v.length() * 0.25), d.r))); this.mesh.setColorAt(i, d.c); }); this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.pools = this.pools.filter((q) => { q.age += dt; q.r += (q.to - q.r) * Math.min(1, dt * 3.5); const dry = Math.max(0, Math.min(1, (q.age - 26) / 26)); q.m.scale.setScalar(q.r * (1 - dry * 0.35) * 1.3); q.u.uA.value = 1 - dry; q.u.uL.value = 0.25 + Math.min(0.9, ambient(q.x, q.y + 0.4, q.z) * 1.6); if (dry >= 1) { this.root.remove(q.m); (q.m.material as THREE.Material).dispose(); return false; } return true; });
  }
  clear(): void { for (const q of this.pools) this.root.remove(q.m); this.pools = []; this.drops = []; }
}
