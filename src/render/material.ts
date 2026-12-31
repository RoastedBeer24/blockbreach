// 모든 것이 함께 쓰는 셰이더. 미리 구운 빛에 손전등과 총구 불빛을 더한다.
// 켜진 등의 수가 바뀌어도 셰이더를 다시 짜지 않으므로 끊기지 않는다.
import * as THREE from "three";
import { PEAK, type VolDef } from "./lightmap";

export const SPOTS = 6, FLASHES = 4;
export const shared = {
  uWarm: { value: new THREE.Color(1.0, 0.8, 0.56) }, uCool: { value: new THREE.Color(0.82, 0.93, 1.0) }, uSky: { value: new THREE.Color(0.34, 0.47, 0.78) }, uPower: { value: 1 }, uExpo: { value: 1.25 },
  uSpotP: { value: Array.from({ length: SPOTS }, () => new THREE.Vector4(0, -99, 0, 0)) }, uSpotD: { value: Array.from({ length: SPOTS }, () => new THREE.Vector4(0, -1, 0, 0.9)) }, uSpotC: { value: Array.from({ length: SPOTS }, () => new THREE.Color(0, 0, 0)) },
  uFlashP: { value: Array.from({ length: FLASHES }, () => new THREE.Vector4(0, -99, 0, 0.01)) }, uFlashC: { value: Array.from({ length: FLASHES }, () => new THREE.Color(0, 0, 0)) },
  tVol: { value: null as THREE.Data3DTexture | null }, uVolO: { value: new THREE.Vector3() }, uVolS: { value: new THREE.Vector3(1, 1, 1) }, uFog: { value: new THREE.Vector4(0.02, 0.032, 0.06, 0.012) },
};
export function setVolume(v: VolDef, data: Uint8Array): void {
  shared.tVol.value?.dispose();
  // 그림은 층마다 (x, z), 텍스처도 (x, z, y) 차례다
  const t = new THREE.Data3DTexture(data as unknown as Uint8Array<ArrayBuffer>, v.nx, v.nz, v.ny); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  shared.tVol.value = t; shared.uVolO.value.set(v.x - v.s / 2, v.y - v.s / 2, v.z - v.s / 2); shared.uVolS.value.set(1 / (v.nx * v.s), 1 / (v.ny * v.s), 1 / (v.nz * v.s));
}
const LIGHT = /* glsl */ `
  uniform vec3 uWarm, uCool, uSky, uVolO, uVolS; uniform float uPower, uExpo; uniform vec4 uFog;
  uniform vec4 uSpotP[${SPOTS}], uSpotD[${SPOTS}], uFlashP[${FLASHES}]; uniform vec3 uSpotC[${SPOTS}], uFlashC[${FLASHES}];
  uniform mediump sampler3D tVol;
  vec3 baked(vec3 s) { vec3 l = s * s * ${PEAK.toFixed(2)}; return l.r * uWarm * uPower + l.g * uCool + l.b * uSky; }
  vec3 volume(vec3 p) { vec3 q = (p - uVolO) * uVolS; return baked(texture(tVol, clamp(q.xzy, 0.002, 0.998)).rgb); }
  vec3 live(vec3 p, vec3 n) {
    vec3 sum = vec3(0.0);
    for (int i = 0; i < ${SPOTS}; i++) {
      if (uSpotP[i].w <= 0.0) continue;
      vec3 v = p - uSpotP[i].xyz; float d = length(v); if (d > uSpotP[i].w) continue; v /= d;
      float c = dot(v, uSpotD[i].xyz), e = uSpotD[i].w, k = smoothstep(e, mix(e, 1.0, 0.55), c) * 0.75 + smoothstep(mix(e, 1.0, 0.62), 1.0, c) * 0.85;
      sum += uSpotC[i] * k * (0.25 + 0.75 * max(0.0, -dot(v, n))) / (1.0 + d * d * 0.055) * smoothstep(uSpotP[i].w, uSpotP[i].w - 0.5, d);
    }
    for (int i = 0; i < ${FLASHES}; i++) {
      vec3 v = uFlashP[i].xyz - p; float d = length(v), r = uFlashP[i].w; if (d > r) continue;
      float a = 1.0 - d / r; sum += uFlashC[i] * a * a * (0.35 + 0.65 * max(0.0, dot(v / max(d, 0.001), n)));
    }
    return sum;
  }
  vec3 finish(vec3 c, float dist) {
    c = mix(c, uFog.rgb, 1.0 - exp(-dist * uFog.w));
    c *= uExpo; c = c * (1.0 + c * 0.18) / (1.0 + c * 0.62);
    return pow(max(c, 0.0), vec3(1.0 / 2.2));
  }
  vec3 lin(vec3 c) { return c * c * (c * 0.305 + 0.695); }`;

/** 벽과 바닥. */
export const shellMaterial = (arr: THREE.DataArrayTexture, light: THREE.Texture) => new THREE.ShaderMaterial({
  uniforms: { ...shared, tMap: { value: arr }, tLight: { value: light } },
  vertexShader: /* glsl */ `attribute float layer; attribute vec2 lm; varying vec2 vUv, vLm; varying vec3 vP, vN; varying float vD; flat varying float vLayer;
    void main() { vUv = uv; vLm = lm; vLayer = layer; vN = normal; vP = position; vec4 m = viewMatrix * vec4(position, 1.0); vD = -m.z; gl_Position = projectionMatrix * m; }`,
  fragmentShader: /* glsl */ `precision highp sampler2DArray; uniform sampler2DArray tMap; uniform sampler2D tLight; varying vec2 vUv, vLm; varying vec3 vP, vN; varying float vD; flat varying float vLayer;
    ${LIGHT}
    void main() { vec3 a = lin(texture(tMap, vec3(vUv, vLayer)).rgb); vec3 l = baked(texture2D(tLight, vLm).rgb) * (vN.y < -0.5 ? 1.25 : 1.0) + vec3(0.012, 0.014, 0.02); gl_FragColor = vec4(finish(a * (l + live(vP, vN)), vD), 1.0); }`,
});
/** 윤기: 천장의 등과 벽을 흉내 낸 둘레를 되비춘다. 총을 돌리면 빛줄기가 면을 따라 흐른다. */
const GLOSS = (view: boolean) => `
        float gl = clamp((1.0 - tex.a) * 4.636, 0.0, 1.0);
        if (gl > 0.02) {
          vec3 N = ${view ? "normalize(uTurn * n)" : "n"}, V = ${view ? "normalize(uTurn * normalize(vE))" : "normalize(vE)"}, R = reflect(-V, N), Lr = ${view ? "volume(uAt + R * 0.5)" : "volume(vP + n * 0.3 + R * 0.4)"};
          float up = R.y, strip = smoothstep(0.12, 0.0, abs(fract(R.x * 0.9 + R.z * 0.5 + 0.25) - 0.5) - 0.06) * smoothstep(0.35, 0.8, up), sky = smoothstep(-0.25, 0.95, up), wall = smoothstep(0.35, 0.0, abs(up - 0.05)) * 0.3;
          float env = sky * 0.42 + wall + strip * (0.7 + 1.9 * gl), F = 0.05 + 0.4 * gl * gl + (1.0 - 0.4 * gl) * pow(1.0 - max(0.0, dot(N, V)), 5.0) * 0.55;
          c = c * (1.0 - 0.35 * gl) + (Lr + ${view ? "dyn * 2.0" : "dyn * 0.4"}) * env * F * (0.35 + 0.65 * gl) * mix(vec3(1.0), a / max(max(a.r, max(a.g, a.b)), 0.02), 0.55 * gl);
        }`;
/** 블록 모델. 뼈마다의 행렬로 움직이고, 공간의 빛을 읽는다. bones가 0이면 움직이지 않는다. */
export const viewTurn = { value: new THREE.Matrix3() };
export function modelMaterial(map: THREE.Texture, bones: number, o: { rim?: number; view?: boolean; glow?: boolean; shine?: boolean } = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, tMap: { value: map }, uRim: { value: o.rim ?? 0 }, uTint: { value: new THREE.Vector4(0, 0, 0, 0) }, uAt: { value: new THREE.Vector3() }, uTurn: viewTurn, ...(bones ? { uB: { value: Array.from({ length: bones }, () => new THREE.Matrix4()) } } : {}) },
    vertexShader: /* glsl */ `${bones ? `attribute float bone; uniform mat4 uB[${bones}];` : ""} varying vec2 vUv; varying vec3 vP, vN, vE; varying float vD;
      void main() { vUv = uv; mat4 M = ${bones ? "uB[int(bone + 0.5)]" : "modelMatrix"}; vec4 w = M * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(M) * normal); vec4 m = ${o.view ? "w" : "viewMatrix * w"}; vE = ${o.view ? "-w.xyz" : "cameraPosition - w.xyz"}; vD = ${o.view ? "0.0" : "-m.z"}; gl_Position = projectionMatrix * m; }`,
    fragmentShader: /* glsl */ `uniform sampler2D tMap; uniform float uRim; uniform vec4 uTint; uniform vec3 uAt; uniform mat3 uTurn; varying vec2 vUv; varying vec3 vP, vN, vE; varying float vD;
      ${LIGHT}
      void main() {
        vec4 tex = texture2D(tMap, vUv); vec3 a = lin(tex.rgb), n = normalize(vN);
        ${o.glow ? "vec3 l = volume(vP + n * 0.3); float e = smoothstep(0.80, 0.95, min(a.r, a.g)); vec3 q = a * (l + live(vP, n)) ; gl_FragColor = vec4(finish(mix(q, a * 1.9, e * uTint.a), vD), 1.0);" : `
        ${o.view ? `vec3 l = volume(uAt) * (0.92 + 0.34 * n.y - 0.16 * n.x) + vec3(0.03, 0.034, 0.042); vec3 dyn = vec3(0.0); for (int i = 0; i < ${FLASHES}; i++) { float d = length(uFlashP[i].xyz - uAt), r = uFlashP[i].w; if (d < r) { float k = 1.0 - d / r; dyn += uFlashC[i] * k * k * 0.3; } }` : `vec3 l = volume(vP + n * 0.3) * (0.95 + 0.2 * n.y + 0.07 * n.x - 0.05 * n.z) + vec3(0.012, 0.014, 0.02); vec3 dyn = live(vP, n);`}
        vec3 c = a * (l + dyn);
        float r = pow(1.0 - max(0.0, dot(n, normalize(vE))), 2.5); c += r * uRim * (l * 0.55 + vec3(0.025, 0.03, 0.04));
        ${o.view || o.shine ? GLOSS(!!o.view) : ''}
        c = mix(c, uTint.rgb, uTint.a); gl_FragColor = vec4(finish(c, vD), 1.0);`}
      }`,
  });
}
