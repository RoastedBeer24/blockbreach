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

/** 창유리: 비스듬할수록 방을 되비추고, 손전등은 번쩍인다. 총알 자리에는 구멍과 금이, 무너지면 틀에 조각이 남는다. */
export function glassMaterial(size: [number, number], seed: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { ...shared, uSize: { value: new THREE.Vector2(...size) }, uSeed: { value: seed }, uBroken: { value: 0 }, uHits: { value: Array.from({ length: 4 }, () => new THREE.Vector3(0, 0, 0)) } },
    vertexShader: /* glsl */ `varying vec2 vM; varying vec3 vP, vN; varying float vD; uniform vec2 uSize; void main() { vM = uv * uSize; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vec4 m = viewMatrix * w; vD = -m.z; gl_Position = projectionMatrix * m; }`,
    fragmentShader: /* glsl */ `uniform vec2 uSize; uniform float uSeed, uBroken; uniform vec3 uHits[4]; varying vec2 vM; varying vec3 vP, vN; varying float vD;
      ${LIGHT}
      float h1(float p) { return fract(sin(p * 91.7 + uSeed * 13.1) * 43758.5); }
      // 틀에 박혀 남은 조각: 폭이 제각각인 뾰족한 이
      float tooth(float t, float side) { float o = 0.0; for (int j = 0; j < 2; j++) { float w = j == 0 ? 0.21 : 0.083, q = t / w + h1(side + float(j)) * 3.0, c = floor(q), f = q - c, pk = 0.12 + 0.76 * h1(c + side * 17.0), tall = h1(c * 1.7 + side * 31.0 + float(j) * 5.0); tall = (j == 0 ? tall * tall * tall * 0.4 : tall * tall * 0.09) + 0.006; o = max(o, tall * (f < pk ? f / pk : (1.0 - f) / (1.0 - pk))); } return o; }
      void main() {
        vec2 g = (floor(vM * 125.0) + 0.5) / 125.0; float crack = 0.0, frost = 0.0;
        if (uBroken > 0.5) {
          float a = tooth(g.y, 1.0) - g.x, b = tooth(g.y, 2.0) - (uSize.x - g.x), c = tooth(g.x, 3.0) - g.y, d = tooth(g.x, 4.0) * 1.3 - (uSize.y - g.y), k = max(max(a, b), max(c, d)); if (k < 0.0) discard; crack = step(k, 0.009) * 0.9; frost = 0.12;
        }
        for (int i = 0; i < 4; i++) {
          if (uHits[i].z < 0.5 || uBroken > 0.5) continue; vec2 q = g - uHits[i].xy; float r = length(q), n = 13.0, s = (atan(q.y, q.x) / 6.2832 + 0.5) * n, id = floor(s), fi = float(i) * 7.0;
          if (r < 0.0075) discard;
          float at = 0.25 + 0.5 * h1(id + fi), bend = (h1(id * 3.0 + fi) - 0.5) * r * 1.2, dist = abs((fract(s) - at) / n * 6.2832 + bend) * r, len = 0.06 + 0.42 * h1(id * 5.0 + fi) * h1(id * 2.0 + fi + 3.0);
          crack = max(crack, step(dist, 0.0042) * step(r, len) * (0.9 - 0.5 * r / len));
          for (int j = 0; j < 3; j++) { float R = 0.03 + 0.036 * float(j) + 0.012 * h1(id + float(j) * 11.0 + fi); crack = max(crack, step(abs(r - R), 0.0042) * step(0.42, h1(id * 7.0 + float(j) + fi)) * 0.7); }
          frost = max(frost, smoothstep(0.026, 0.008, r) * 0.85);
        }
        vec3 V = normalize(cameraPosition - vP), N = dot(V, vN) > 0.0 ? vN : -vN, R = reflect(-V, N); float nv = max(0.0, dot(N, V)), F = 0.045 + 0.955 * pow(1.0 - nv, 5.0);
        vec3 room = volume(vP + N * 0.5 + R * 0.6), back = volume(vP - N * 0.5); float lum = dot(room, vec3(0.33)), far = dot(back, vec3(0.33));
        // 밝은 쪽에서 어두운 쪽을 보면 거울에 가까워진다
        float mirror = clamp(F * 1.5 + 0.16 * smoothstep(0.0, 0.5, lum - far), 0.0, 0.8);
        float wall = floor((R.y * 3.0 + 0.4 * R.x) * 3.0) / 3.0; vec3 refl = room * (0.42 + 0.34 * smoothstep(-0.6, 1.2, wall)) + uSky * 0.03;
        vec3 glare = vec3(0.0); for (int i = 0; i < ${SPOTS}; i++) { if (uSpotP[i].w <= 0.0) continue; vec3 L = uSpotP[i].xyz - vP; float d = length(L); L /= d; if (dot(L, N) < 0.0 || d > uSpotP[i].w) continue; float on = smoothstep(uSpotD[i].w, 1.0, -dot(L, uSpotD[i].xyz)); glare += uSpotC[i] * on * (pow(max(dot(R, L), 0.0), 260.0) * 2.6 + pow(max(dot(R, L), 0.0), 26.0) * 0.16) / (1.0 + d * 0.12); }
        // 닦다 만 얼룩과 모서리의 먼지
        vec2 e = min(g, uSize - g); float dirt = smoothstep(0.09, 0.0, min(e.x, e.y)) * 0.1 + step(0.82, h1(floor(g.x * 9.0 + g.y * 5.0) + 40.0)) * 0.025;
        vec3 lit = room * 0.6 + live(vP, N) * 0.8; vec3 c = refl * mirror + glare + lit * (crack * 0.95 + frost * 0.8 + dirt) + vec3(0.02, 0.045, 0.05) * 0.4;
        float a = clamp(mirror * 0.85 + crack + frost * 0.8 + dirt + max(glare.r, glare.g) * 0.8 + 0.05, 0.0, 0.96); gl_FragColor = vec4(finish(c / max(a, 0.05), vD), a);
      }`,
  });
}
/** 떨어지는 유리 조각. 기울기에 따라 반짝인다. */
export const shardMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...shared },
  vertexShader: /* glsl */ `varying vec3 vP, vN; varying float vD; void main() { vec4 w = instanceMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(instanceMatrix) * normal); vec4 m = viewMatrix * w; vD = -m.z; gl_Position = projectionMatrix * m; }`,
  fragmentShader: /* glsl */ `varying vec3 vP, vN; varying float vD; ${LIGHT} void main() { vec3 V = normalize(cameraPosition - vP), N = dot(V, vN) > 0.0 ? vN : -vN, l = volume(vP + vec3(0.0, 0.2, 0.0)) + live(vP, N); float s = pow(max(0.0, reflect(-V, N).y), 6.0); gl_FragColor = vec4(finish(l * (vec3(0.42, 0.56, 0.56) + s * 1.5), vD), 0.38 + 0.5 * s); }`,
});

/** 이펙트 판. uLit이 1이면(연기, 먼지) 그 자리의 빛을 받는다. */
export const spriteMaterial = (view: boolean) => new THREE.ShaderMaterial({
  uniforms: { ...shared, tMap: { value: null }, uCell: { value: new THREE.Vector4() }, uMul: { value: 1 }, uLit: { value: 0 }, uAt: { value: new THREE.Vector3() } }, transparent: true, depthWrite: false, depthTest: !view, premultipliedAlpha: true, side: THREE.DoubleSide,
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
  fragmentShader: /* glsl */ `uniform sampler2D tMap; uniform vec4 uCell; uniform float uMul, uLit; uniform vec3 uAt; varying vec2 vUv; ${LIGHT} void main(){ vec4 c = texture2D(tMap, uCell.xy + vec2(vUv.x, 1.0 - vUv.y) * uCell.zw); if (c.a + c.r + c.g + c.b < 0.01) discard; vec3 l = vec3(1.0); if (uLit > 0.5) { l = volume(uAt) + live(uAt, normalize(cameraPosition - uAt)) * 0.7 + 0.015; l = pow(clamp(l * 1.15, 0.0, 1.5), vec3(0.5)); } gl_FragColor = vec4(c.rgb * uMul * l, c.a * mix(1.0, uMul, uLit)); }`,
});
/** 탄피와 파편. 면마다 색을 갖고, shine만큼 둘레를 되비춘다. */
export const looseMaterial = (shine: number) => new THREE.ShaderMaterial({
  uniforms: { ...shared, uShine: { value: shine } },
  vertexShader: /* glsl */ `attribute vec3 tone; varying vec3 vP, vN, vC; varying float vD; void main() { vC = tone;
    #ifdef USE_INSTANCING_COLOR
      vC *= instanceColor;
    #endif
    vec4 w = instanceMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(instanceMatrix) * normal); vec4 m = viewMatrix * w; vD = -m.z; gl_Position = projectionMatrix * m; }`,
  fragmentShader: /* glsl */ `uniform float uShine; varying vec3 vP, vN, vC; varying float vD; ${LIGHT} void main() { vec3 N = normalize(vN), V = normalize(cameraPosition - vP), l = volume(vP + vec3(0.0, 0.12, 0.0)) * (0.85 + 0.3 * N.y) + live(vP, N) + 0.012, R = reflect(-V, N); float s = smoothstep(0.2, 0.95, R.y) * 1.5 + smoothstep(0.3, 0.0, abs(R.y)) * 0.35; gl_FragColor = vec4(finish(vC * l * (1.0 + uShine * s * 1.6), vD), 1.0); }`,
});
