// 배율 조준경의 렌즈: 좁은 화각으로 따로 그린 장면을 뒤 렌즈 안에만 비춘다. 조준 무늬와 눈 자리에서 벗어날 때의 그늘도 여기서 그린다.
import * as THREE from "three";
import type { Scope } from "../sim/parts";
const RET = { ring: 0, chevron: 1, cross: 2 } as const;
export class Lens {
  readonly mesh: THREE.Mesh; private mat: THREE.ShaderMaterial; private rt: THREE.WebGLRenderTarget | null = null; private cam = new THREE.PerspectiveCamera(10, 1, 0.05, 200);
  /** 지금 장면을 비추는가, 부드럽게 따라온 배율 */ live = false; power = 1;
  constructor() {
    this.mat = new THREE.ShaderMaterial({ transparent: false, side: THREE.DoubleSide, uniforms: { uMap: { value: null }, uOn: { value: 0 }, uOff: { value: new THREE.Vector2() }, uRet: { value: 0 }, uHalf: { value: 0.1 }, uBox: { value: 1 } },
      vertexShader: "varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `varying vec2 q; uniform sampler2D uMap; uniform float uOn, uRet, uHalf, uBox; uniform vec2 uOff;
        float bar(vec2 p, vec2 a, vec2 b){ vec2 d = abs(p - (a + b) * 0.5) - abs(b - a) * 0.5; return step(max(d.x, d.y), 0.0); }
        void main(){
          float r = length(q); vec3 glass = mix(vec3(0.05, 0.08, 0.12), vec3(0.16, 0.11, 0.07), smoothstep(0.3, 1.0, r)) + smoothstep(0.1, 0.0, abs(q.x + q.y * 0.6 + 0.5) - 0.07) * 0.1;
          vec3 c = texture2D(uMap, q * 0.5 + 0.5).rgb; vec2 p = floor(q * 120.0 + 0.5) / 120.0; float black = 0.0, red = 0.0, halo = 0.0;
          if (uRet < 0.5) { float R = 0.0105 / uHalf, d = length(p), w = max(0.014, 0.0012 / uHalf), t = (min(abs(p.x), abs(p.y)) < w * 0.7 && d > R * 0.9 && d < R * 1.25) ? 1.0 : 0.0; red = max(max(step(abs(d - R), w), step(d, max(0.018, 0.0011 / uHalf))), t); halo = step(abs(d - R), w * 2.2); }
          else if (uRet < 1.5) { float y = -p.y; red = step(0.0, y) * step(y, 0.12) * step(abs(abs(p.x) - y * 0.62), 0.021); halo = step(-0.02, y) * step(y, 0.14) * step(abs(abs(p.x) - y * 0.62), 0.04);
            black = bar(p, vec2(-0.006, -0.62), vec2(0.006, -0.14)); black = max(black, bar(p, vec2(-0.09, -0.23), vec2(0.09, -0.218))); black = max(black, bar(p, vec2(-0.07, -0.33), vec2(0.07, -0.318))); black = max(black, bar(p, vec2(-0.055, -0.45), vec2(0.055, -0.438))); black = max(black, bar(p, vec2(-0.04, -0.6), vec2(0.04, -0.588))); }
          else { vec2 a = abs(p); black = max(step(a.y, 0.005) * step(0.07, a.x), step(a.x, 0.005) * step(0.07, a.y)); black = max(black, max(step(a.y, 0.02) * step(0.6, a.x), step(a.x, 0.02) * step(0.6, -p.y))); for (int i = 1; i < 5; i++) { float k = float(i) * 0.11; black = max(black, step(abs(a.x - k), 0.0045) * step(a.y, 0.022)); black = max(black, step(abs(-p.y - k), 0.0045) * step(a.x, 0.03)); } red = step(length(p), 0.02); halo = step(length(p), 0.034); }
          c = mix(c, vec3(0.01), black * 0.92); c = mix(c, c * 0.55, halo * 0.5); c = mix(c, vec3(1.0, 0.13, 0.07), red);
          // 눈 자리: 총이 눈의 축에서 벗어나면 반대쪽부터 검은 달이 파고든다
          float e = length(q + uOff), shade = smoothstep(uBox, uBox - 0.16, e) * smoothstep(1.0, 0.94, r); c *= shade; gl_FragColor = vec4(mix(glass, c, uOn), 1.0);
        }` });
    this.mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 40), this.mat); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 4;
  }
  /** 총의 행렬에 맞춰 놓는다. at은 뒤 렌즈의 자리 (총의 좌표, 미터), view는 손의 카메라, main은 장면의 카메라. */
  set(S: Scope | undefined, base: THREE.Matrix4, at: THREE.Vector3, ads: number, view: THREE.PerspectiveCamera, main: THREE.PerspectiveCamera): void {
    this.live = false; this.mesh.visible = !!S; if (!S) return; const r = S.r * 0.01; this.mesh.position.copy(at).applyMatrix4(base); this.mesh.quaternion.setFromRotationMatrix(base); this.mesh.scale.setScalar(r); const U = this.mat.uniforms, p = this.mesh.position, d = Math.max(0.02, -p.z), tv = Math.tan((view.fov * Math.PI) / 360), tm = Math.tan((main.fov * Math.PI) / 360), half = ((r / d / tv) * tm) / this.power;
    this.live = ads > 0.3; U.uOn.value = Math.max(0, Math.min(1, (ads - 0.35) / 0.4)); U.uRet.value = RET[S.ret]; U.uHalf.value = half; const x = p.x / d, y = p.y / d, ax = new THREE.Vector3(0, 0, -1).transformDirection(base); U.uOff.value.set((x - ax.x * 1.0) * 9, (y - ax.y) * 9); U.uBox.value = 1.12 - Math.min(0.12, (this.power - 1) * 0.02) - (1 - ads) * 0.9; this.cam.fov = (Math.atan(half) * 360) / Math.PI;
  }
  /** 장면을 렌즈의 화각으로 그린다. */
  draw(gl: THREE.WebGLRenderer, scene: THREE.Scene, c: THREE.PerspectiveCamera): void {
    if (!this.live) return; const H = gl.getDrawingBufferSize(new THREE.Vector2()).y, n = H > 900 ? 768 : 512; if (!this.rt || this.rt.width !== n) { this.rt?.dispose(); this.rt = new THREE.WebGLRenderTarget(n, n, { samples: 2 }); this.mat.uniforms.uMap.value = this.rt.texture; }
    const k = this.cam; k.position.copy(c.position); k.quaternion.copy(c.quaternion); k.near = c.near; k.far = c.far; k.updateProjectionMatrix(); k.updateMatrixWorld(true); gl.setRenderTarget(this.rt); gl.clear(); gl.render(scene, k); gl.setRenderTarget(null);
  }
}
