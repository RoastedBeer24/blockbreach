// 손에 든 화면: 정찰 카메라가 보는 것을 따로 그려, 왼손의 화면에 흑백으로 띄운다.
import * as THREE from "three";
import type { Head } from "../sim/cam";
import { shared, SPOTS } from "./material";

export class Monitor {
  readonly cam = new THREE.PerspectiveCamera(84, 1.6, 0.02, 60); readonly mesh: THREE.Mesh; private rt: THREE.WebGLRenderTarget | null = null; private mat: THREE.ShaderMaterial; /** 지금 보는 머리 */ head: Head | null = null; private on = 0;
  constructor() {
    this.mat = new THREE.ShaderMaterial({ uniforms: { uMap: { value: null }, uOn: { value: 0 }, uT: { value: 0 } }, vertexShader: "varying vec2 q; void main() { q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform sampler2D uMap; uniform float uOn, uT; varying vec2 q; float h(vec2 p) { vec3 v = fract(vec3(p.xyx) * 0.1031); v += dot(v, v.yzx + 33.33); return fract((v.x + v.y) * v.z); }
        void main() { vec2 c = q - 0.5; vec2 p = 0.5 + c * (1.0 + dot(c, c) * 0.12); vec2 g = floor(q * vec2(480.0, 300.0)); float L = dot(texture2D(uMap, p).rgb, vec3(0.32, 0.5, 0.18)) * 7.0; L = pow(L / (1.0 + L), 0.66); L += (h(g + fract(uT * 7.1) * 311.0) - 0.5) * 0.06; L *= 0.93 + 0.07 * sin(g.y * 2.1); L *= 1.0 - dot(c, c) * 0.9;
          vec3 o = mix(vec3(0.02, 0.026, 0.03), vec3(0.86, 0.93, 0.95), clamp(L, 0.0, 1.0)); vec2 a = abs(c); float m = step(0.44, a.x) * step(a.x, 0.445) * step(0.33, a.y) * step(a.y, 0.43) + step(0.425, a.y) * step(a.y, 0.434) * step(0.37, a.x) * step(a.x, 0.445); o = mix(o, vec3(0.9), m * 0.7);
          float up = smoothstep(0.0, 1.0, uOn); o = mix(vec3(0.012, 0.014, 0.016), o, up * step(abs(c.y), 0.5 * smoothstep(0.0, 0.5, uOn))); gl_FragColor = vec4(o, 1.0); }` });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.162, 0.102), this.mat); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 3;
  }
  aim(h: Head | null, dt: number, t: number): void {
    this.head = h; this.on = h ? Math.min(1, this.on + dt / 0.45) : 0; this.mat.uniforms.uOn.value = this.on; this.mat.uniforms.uT.value = t % 100; if (!h) return; const c = this.cam; c.position.set(h.p.x, h.p.y, h.p.z); c.rotation.set(h.pitch, h.yaw, 0, "YXZ"); if (c.fov !== h.fov) { c.fov = h.fov; c.updateProjectionMatrix(); } c.updateMatrixWorld(true);
  }
  /** 장면을 그려 둔다. 카메라의 적외선 등은 이 그림에서만 비친다. */
  draw(gl: THREE.WebGLRenderer, scene: THREE.Scene): void {
    if (!this.head) return; if (!this.rt) { this.rt = new THREE.WebGLRenderTarget(640, 400, { type: THREE.HalfFloatType, samples: 2 }); this.mat.uniforms.uMap.value = this.rt.texture; }
    const n = shared.uSpotN.value, c = this.cam, f = new THREE.Vector3(0, 0, -1).transformDirection(c.matrixWorld), nv = shared.uNv.value, was = nv.x; if (n < SPOTS) { shared.uSpotP.value[n].set(c.position.x, c.position.y, c.position.z, 11); shared.uSpotD.value[n].set(f.x, f.y, f.z, 0.55); shared.uSpotC.value[n].setRGB(0.34, 0.34, 0.34); shared.uSpotN.value = n + 1; }
    nv.x = 1; gl.setRenderTarget(this.rt); gl.setClearColor(0x000000, 1); gl.clear(); gl.render(scene, c); gl.setRenderTarget(null); gl.setClearColor(0x05070c, 1); nv.x = was; shared.uSpotN.value = n; if (n < SPOTS) shared.uSpotP.value[n].set(0, -99, 0, 0);
  }
}
