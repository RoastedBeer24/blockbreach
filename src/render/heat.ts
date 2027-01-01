// 열화상 단안경의 그림. 몸의 온기만 밝게 보인다: 어둠과 연기는 지나 보지만 벽과 유리는 지나지 못한다. 쓰고 있을 때만 돈다.
import * as THREE from "three";
import { shared } from "./material";

/** 화면 높이를 1로 잰 단안경의 반지름과 가운데의 자리. */
export const LENS = { r: 0.37, x: 0.05, y: 0.02 };
export class Heat {
  private to = new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); private scene = new THREE.Scene(); private cam = new THREE.Camera(); private quad: THREE.Mesh; private bg = new THREE.Color(0x0b0b0b);
  private mat = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, uniforms: { t: { value: this.to.texture }, uAsp: { value: 1.7 }, uOn: { value: 1 }, uT: { value: 0 }, uC: { value: new THREE.Vector3(LENS.x, LENS.y, LENS.r) }, uPx: { value: new THREE.Vector2() } },
    vertexShader: "varying vec2 q; void main() { q = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: /* glsl */ `uniform sampler2D t; uniform float uAsp, uOn, uT; uniform vec3 uC; uniform vec2 uPx; varying vec2 q;
      float h(vec2 p) { vec3 v = fract(vec3(p.xyx) * 0.1031); v += dot(v, v.yzx + 33.33); return fract((v.x + v.y) * v.z); }
      void main() {
        vec2 c = (q - 0.5) * vec2(uAsp, 1.0) - uC.xy - vec2(0.0, (1.0 - uOn) * 0.9); float r = length(c) / uC.z;
        if (r > 1.0) { float rim = smoothstep(1.17, 1.15, r), fade = smoothstep(1.9, 1.1, r) * 0.45; gl_FragColor = vec4(vec3(0.012 + 0.05 * smoothstep(1.02, 1.1, r) * smoothstep(1.15, 1.1, r) * (0.5 + 0.5 * c.y / uC.z)), max(rim, 0.22 + fade)); return; }
        vec2 g = floor(q / uPx); float L = texture2D(t, q).r, s = (texture2D(t, q + vec2(uPx.x, 0.0)).r + texture2D(t, q - vec2(uPx.x, 0.0)).r + texture2D(t, q + vec2(0.0, uPx.y)).r + texture2D(t, q - vec2(0.0, uPx.y)).r) * 0.25;
        L += (L - s) * 0.5 + (h(g + fract(uT * 7.1) * 311.0) - 0.5) * 0.035 + (h(vec2(g.x, 3.0)) - 0.5) * 0.012;
        // 흰색이 뜨거운 것. 가장 뜨거운 곳은 누렇게 달아오른다
        vec3 col = mix(vec3(0.03, 0.04, 0.06), vec3(0.80, 0.82, 0.84), clamp(L * 1.08, 0.0, 1.0)); col = mix(col, vec3(1.0, 0.86, 0.52), smoothstep(0.84, 1.02, L) * 0.75);
        col *= smoothstep(1.0, 0.86, r) * 0.55 + 0.45; col *= 0.94 + 0.06 * step(0.5, fract(q.y / uPx.y)); gl_FragColor = vec4(col, 1.0); }`,
  });
  constructor() { this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); this.quad.frustumCulled = false; this.scene.add(this.quad); }
  /** 이미 그려 둔 화면 위에 단안경을 얹는다. on은 눈앞에 내려온 정도. */
  draw(gl: THREE.WebGLRenderer, world: THREE.Scene, c: THREE.PerspectiveCamera, on: number, t: number): void {
    const H = 256, W = Math.round(H * c.aspect); if (this.to.width !== W) this.to.setSize(W, H); const was = shared.uNv.value.x; shared.uNv.value.x = 2; gl.setRenderTarget(this.to); gl.setClearColor(this.bg, 1); gl.clear(); gl.render(world, c); shared.uNv.value.x = was; gl.setRenderTarget(null); gl.setClearColor(0x05070c, 1);
    const u = this.mat.uniforms; u.uAsp.value = c.aspect; u.uOn.value = on; u.uT.value = t % 100; (u.uPx.value as THREE.Vector2).set(1 / W, 1 / H); gl.clearDepth(); gl.render(this.scene, this.cam);
  }
}
