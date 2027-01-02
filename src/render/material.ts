// 모든 것이 함께 쓰는 셰이더. 미리 구운 빛에 손전등과 총구 불빛을 더한다.
// 켜진 등의 수가 바뀌어도 셰이더를 다시 짜지 않으므로 끊기지 않는다.
import * as THREE from "three";
import { PEAK, type VolDef } from "./lightmap";

export const SPOTS = 6, FLASHES = 8, /** 그 가운데 번쩍임이 쓰는 수. 나머지는 야광봉의 것이고, 마지막 하나는 경광등이다 (outside.ts) */ BURSTS = 4;
export const shared = {
  uWarm: { value: new THREE.Color(1.0, 0.8, 0.56) }, uCool: { value: new THREE.Color(0.82, 0.93, 1.0) }, uSky: { value: new THREE.Color(0.34, 0.47, 0.78) }, uPower: { value: 1 }, uExpo: { value: 1.25 },
  uSpotP: { value: Array.from({ length: SPOTS }, () => new THREE.Vector4(0, -99, 0, 0)) }, uSpotD: { value: Array.from({ length: SPOTS }, () => new THREE.Vector4(0, -1, 0, 0.9)) }, uSpotC: { value: Array.from({ length: SPOTS }, () => new THREE.Color(0, 0, 0)) },
  /** 켜진 불빛의 수 */ uSpotN: { value: 0 }, uFlashN: { value: 0 }, uFlashP: { value: Array.from({ length: FLASHES }, () => new THREE.Vector4(0, -99, 0, 0.01)) }, uFlashC: { value: Array.from({ length: FLASHES }, () => new THREE.Color(0, 0, 0)) },
  /** 그 빛이 미치는 방 (x0, z0, x1, z1)과 높이. 벽 너머로 새지 않게 한다 */ uFlashB: { value: Array.from({ length: FLASHES }, () => new THREE.Vector4(-1e4, -1e4, 1e4, 1e4)) }, uFlashY: { value: Array.from({ length: FLASHES }, () => new THREE.Vector2(-1e4, 1e4)) },
  /** 손전등의 그림자 (shade.ts) */ tShade: { value: null as THREE.DepthTexture | null }, uShN: { value: 0 }, uShS: { value: new THREE.Vector2(1, 1) }, uShM: { value: Array.from({ length: SPOTS }, () => new THREE.Matrix4()) },
  tVol: { value: null as THREE.Data3DTexture | null }, uVolO: { value: new THREE.Vector3() }, uVolS: { value: new THREE.Vector3(1, 1, 1) }, uFog: { value: new THREE.Vector4(0.02, 0.032, 0.06, 0.012) },
  /** 불을 끈 곳 (x0, z0, x1, z1)과 어두운 정도 */ uDim: { value: new THREE.Vector4(0, 0, 0, 0) }, uDimK: { value: 0 }, /** 야간투시경: 켜짐, 증폭, 잡티의 때 */ uNv: { value: new THREE.Vector3(0, 1, 0) }, /** 비에 젖은 정도 */ uWet: { value: 0 },
};
let vol: { v: VolDef; d: Uint8Array } | null = null;
/** 그 자리의 밝기 (야간투시경의 자동 증폭과, 어두운 곳인지 알아보는 데 쓴다). */
export function ambient(x: number, y: number, z: number): number {
  if (!vol) return 0; const { v, d } = vol, c = (q: number, n: number) => Math.max(0, Math.min(n - 1, Math.round(q))), i = (c((y - v.y) / v.s, v.ny) * v.nz + c((z - v.z) / v.s, v.nz)) * v.nx + c((x - v.x) / v.s, v.nx), s = [0, 1, 2].map((k) => (d[i * 4 + k] / 255) ** 2 * PEAK), D = shared.uDim.value, dim = x > D.x && x < D.z && z > D.y && z < D.w && y > -0.2 ? 1 - 0.985 * shared.uDimK.value : 1; return (s[0] * 0.75 * shared.uPower.value + s[1] * 0.92 + s[2] * 0.5) * dim;
}
export function setVolume(v: VolDef, data: Uint8Array): void {
  vol = { v, d: data };
  shared.tVol.value?.dispose();
  // 그림은 층마다 (x, z), 텍스처도 (x, z, y) 차례다
  const t = new THREE.Data3DTexture(data as unknown as Uint8Array<ArrayBuffer>, v.nx, v.nz, v.ny); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  shared.tVol.value = t; shared.uVolO.value.set(v.x - v.s / 2, v.y - v.s / 2, v.z - v.s / 2); shared.uVolS.value.set(1 / (v.nx * v.s), 1 / (v.ny * v.s), 1 / (v.nz * v.s));
}
export const LIGHT = /* glsl */ `
  uniform vec3 uWarm, uCool, uSky, uVolO, uVolS; uniform float uPower, uExpo; uniform vec4 uFog, uDim; uniform float uDimK; uniform vec3 uNv;
  float lamps(vec3 p) { return 1.0 - 0.985 * uDimK * step(uDim.x, p.x) * step(p.x, uDim.z) * step(uDim.y, p.z) * step(p.z, uDim.w) * step(-0.2, p.y); }
  uniform vec4 uSpotP[${SPOTS}], uSpotD[${SPOTS}], uFlashP[${FLASHES}], uFlashB[${FLASHES}]; uniform vec2 uFlashY[${FLASHES}]; uniform vec3 uSpotC[${SPOTS}], uFlashC[${FLASHES}];
  uniform int uSpotN, uFlashN; uniform mediump sampler3D tVol;
  uniform int uShN;
  #ifdef PLAIN
  float shaded(int i, vec3 p, vec3 n) { return 1.0; }
  #else
  uniform highp sampler2DShadow tShade; uniform vec2 uShS; uniform mat4 uShM[${SPOTS}];
  float shaded(int i, vec3 p, vec3 n) {
    vec4 h = uShM[i] * vec4(p + n * 0.022, 1.0); if (h.w <= 0.0) return 1.0; vec3 q = h.xyz / h.w; q.z -= 0.00012;
    vec2 o = uShS * 0.8; return 0.25 * (textureLod(tShade, q + vec3(o.x, o.y, 0.0), 0.0) + textureLod(tShade, q + vec3(-o.x, o.y, 0.0), 0.0) + textureLod(tShade, q + vec3(o.x, -o.y, 0.0), 0.0) + textureLod(tShade, q + vec3(-o.x, -o.y, 0.0), 0.0));
  }
  #endif
  vec3 baked(vec3 s) { vec3 l = s * s * ${PEAK.toFixed(2)}; return l.r * uWarm * uPower + l.g * uCool + l.b * uSky; }
  vec3 volume(vec3 p) { vec3 q = (p - uVolO) * uVolS; return baked(texture(tVol, clamp(q.xzy, 0.002, 0.998)).rgb) * lamps(p); }
  vec3 live(vec3 p, vec3 n) {
    vec3 sum = vec3(0.0);
    for (int i = 0; i < ${SPOTS}; i++) {
      if (i >= uSpotN) break;
      vec3 v = p - uSpotP[i].xyz; float q = dot(v, uSpotD[i].xyz), s = dot(v, v), e = uSpotD[i].w; if (q <= 0.0 || s > uSpotP[i].w * uSpotP[i].w || q * q <= e * e * s) continue; // 뿔 밖은 제곱근을 구하기 전에 거른다
      float d = sqrt(s), c = q / d, k; v /= d; k = smoothstep(e, mix(e, 1.0, 0.55), c) * 0.75 + smoothstep(mix(e, 1.0, 0.62), 1.0, c) * 0.85; if (i < uShN) { k *= shaded(i, p, n); if (k <= 0.0) continue; }
      sum += uSpotC[i] * k * (0.25 + 0.75 * max(0.0, -dot(v, n))) / (1.0 + d * d * 0.055) * smoothstep(uSpotP[i].w, uSpotP[i].w - 0.5, d);
    }
    for (int i = 0; i < ${FLASHES}; i++) {
      if (i >= uFlashN) break;
      vec3 v = uFlashP[i].xyz - p; float r = uFlashP[i].w, s = dot(v, v); if (s > r * r || p.x < uFlashB[i].x || p.z < uFlashB[i].y || p.x > uFlashB[i].z || p.z > uFlashB[i].w || p.y < uFlashY[i].x || p.y > uFlashY[i].y) continue; float d = sqrt(s);
      float a = 1.0 - d / r; sum += uFlashC[i] * a * a * (0.35 + 0.65 * max(0.0, dot(v / max(d, 0.001), n)));
    }
    return sum;
  }
  /** 열화상에서 차가운 것: 빛과 상관없이 면의 방향과 무늬만 어렴풋이 보인다. */
  vec3 cold(vec3 a, vec3 n, float dist) { return vec3((0.13 + 0.07 * n.y + 0.035 * n.x + 0.1 * dot(a, vec3(0.33))) * mix(0.6, 1.0, exp(-dist * 0.06))); }
  vec3 finish(vec3 c, float dist) {
    if (uNv.x > 1.5) return vec3(0.15);
    if (uNv.x > 0.5) return max(c, 0.0) * exp(-dist * 0.018) + 0.0003; // 투시경: 밝기 그대로 넘기고, 증폭은 night.ts가 한다
    c = mix(c, uFog.rgb, 1.0 - exp(-dist * uFog.w));
    c *= uExpo; c = c * (1.0 + c * 0.18) / (1.0 + c * 0.62);
    return pow(max(c, 0.0), vec3(1.0 / 2.2));
  }
  vec3 lin(vec3 c) { return c * c * (c * 0.305 + 0.695); }`;

/** 그림자를 드리울 때의 겉모습: 깊이만 남긴다. */
const shadeOf = (m: THREE.ShaderMaterial, bones = 0, door = false): THREE.ShaderMaterial => { m.userData.shade = new THREE.ShaderMaterial({ uniforms: { ...(bones ? { uB: m.uniforms.uB } : {}), ...(door ? { tHurt: m.uniforms.tHurt, uDoor: m.uniforms.uDoor } : {}) }, side: THREE.DoubleSide, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 3, vertexShader: `${bones ? `attribute float bone; uniform mat4 uB[${bones}];` : ""} varying vec3 vB; void main() { vB = position; gl_Position = projectionMatrix * viewMatrix * ${bones ? "uB[int(bone + 0.5)]" : "modelMatrix"} * vec4(position, 1.0); }`, fragmentShader: `varying vec3 vB; ${door ? "uniform sampler2D tHurt; uniform vec2 uDoor;" : ""} void main() { ${door ? "if (texture2D(tHurt, vB.xy / uDoor).r > 0.8) discard;" : ""} gl_FragColor = vec4(1.0); }` }); const off = m.dispose.bind(m); m.dispose = () => { (m.userData.shade as THREE.Material).dispose(); off(); }; return m; };
/** 벽과 바닥. */
export const shellMaterial = (arr: THREE.DataArrayTexture, light: THREE.Texture) => shadeOf(new THREE.ShaderMaterial({
  uniforms: { ...shared, tMap: { value: arr }, tLight: { value: light } },
  vertexShader: /* glsl */ `attribute float layer; attribute vec2 lm; varying vec2 vUv, vLm; varying vec3 vP, vN; varying float vD; flat varying float vLayer;
    void main() { vUv = uv; vLm = lm; vLayer = layer; vN = normal; vP = position; vec4 m = viewMatrix * vec4(position, 1.0); vD = -m.z; gl_Position = projectionMatrix * m; }`,
  fragmentShader: /* glsl */ `precision highp sampler2DArray; uniform sampler2DArray tMap; uniform sampler2D tLight; uniform float uWet; varying vec2 vUv, vLm; varying vec3 vP, vN; varying float vD; flat varying float vLayer;
    ${LIGHT}
    float ph(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4758.5); } float puddle(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(ph(i), ph(i + vec2(1.0, 0.0)), f.x), mix(ph(i + vec2(0.0, 1.0)), ph(i + vec2(1.0, 1.0)), f.x), f.y); }
    void main() { vec4 tx = texture(tMap, vec3(vUv, vLayer)); vec3 a = lin(tx.rgb), n = vN; float gl = clamp((1.0 - tx.a) * 4.636, 0.0, 1.0);
      // 줄눈과 결의 골을 빛이 타고 넘는다: 이웃한 점의 밝기 차이로 면을 살짝 기울인다
      float e = 1.0 / 256.0, h0 = dot(tx.rgb, vec3(0.33)), hu = dot(texture(tMap, vec3(vUv + vec2(e, 0.0), vLayer)).rgb, vec3(0.33)) - h0, hv = dot(texture(tMap, vec3(vUv + vec2(0.0, e), vLayer)).rgb, vec3(0.33)) - h0; vec3 U = abs(vN.x) > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0), W = abs(vN.y) > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0); n = normalize(vN - (U * hu + W * hv) * 1.5 * smoothstep(9.0, 2.0, vD));
      vec3 lmap = texture2D(tLight, vLm).rgb; if (uWet > 0.0 && vN.y > 0.5) { float q = uWet * smoothstep(0.1, 0.26, lmap.b), pool = smoothstep(0.52, 0.66, puddle(vP.xz * 0.55) * 0.65 + puddle(vP.xz * 1.7 + 9.0) * 0.35); a *= 1.0 - q * (0.3 + 0.25 * pool); gl = max(gl, q * (0.45 + 0.5 * pool)); n = normalize(mix(n, vN, q * pool)); } // 젖은 바닥: 어두워지고 되비춘다
      vec3 l = baked(lmap) * lamps(vP) * (vN.y < -0.5 ? 1.25 : 1.0) + vec3(0.012, 0.014, 0.02); vec3 dyn = live(vP, n), c = a * (l + dyn);
      if (gl > 0.02 && vD < 14.0) { vec3 V = normalize(cameraPosition - vP), R = reflect(-V, n); float F = 0.04 + 0.7 * pow(1.0 - max(dot(V, n), 0.0), 4.0); vec3 env = volume(vP + vN * 0.25 + R * 0.9); c += env * F * gl * (0.5 + 0.9 * smoothstep(0.1, 0.9, abs(R.y))); for (int i = 0; i < ${SPOTS}; i++) { if (i >= uSpotN) break; vec3 L = uSpotP[i].xyz - vP; float q = length(L); if (q > uSpotP[i].w) continue; L /= q; if (-dot(L, uSpotD[i].xyz) <= uSpotD[i].w) continue; c += uSpotC[i] * smoothstep(uSpotD[i].w, 1.0, -dot(L, uSpotD[i].xyz)) * pow(max(dot(R, L), 0.0), 40.0) * gl * 0.35 / (1.0 + q * 0.25); } }
      gl_FragColor = vec4(uNv.x > 1.5 ? cold(a, vN, vD) : finish(c, vD), 1.0); }`,
}));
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
export function modelMaterial(map: THREE.Texture, bones: number, o: { rim?: number; view?: boolean; glow?: boolean; shine?: boolean; /** 피가 배는 몸 */ blood?: boolean; /** 상하는 문: 구멍의 그림과 드러난 속의 색 */ door?: { tex: THREE.Texture; w: number; h: number; raw: [number, number, number] } } = {}): THREE.ShaderMaterial {
  const made = new THREE.ShaderMaterial({
    side: o.door ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: { ...shared, tMap: { value: map }, uRim: { value: o.rim ?? 0 }, uTint: { value: new THREE.Vector4(0, 0, 0, 0) }, uHot: { value: o.glow ? 0.62 : 0 }, uAt: { value: new THREE.Vector3() }, uTurn: viewTurn, ...(o.blood ? { uW: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -9, 0, 0)) } } : {}), ...(o.door ? { tHurt: { value: o.door.tex }, uDoor: { value: new THREE.Vector2(o.door.w, o.door.h) }, uRaw: { value: new THREE.Vector3(...o.door.raw) } } : {}), ...(bones ? { uB: { value: Array.from({ length: bones }, () => new THREE.Matrix4()) } } : {}) },
    vertexShader: /* glsl */ `${bones ? `attribute float bone; uniform mat4 uB[${bones}];` : ""} varying vec2 vUv; varying vec3 vP, vN, vE, vB; varying float vD;
      void main() { vUv = uv; vB = position; mat4 M = ${bones ? "uB[int(bone + 0.5)]" : "modelMatrix"}; vec4 w = M * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(M) * normal); vec4 m = ${o.view ? "w" : "viewMatrix * w"}; vE = ${o.view ? "-w.xyz" : "cameraPosition - w.xyz"}; vD = ${o.view ? "0.0" : "-m.z"}; gl_Position = projectionMatrix * m; }`,
    fragmentShader: /* glsl */ `uniform sampler2D tMap; uniform float uRim, uHot; uniform vec4 uTint; uniform vec3 uAt; uniform mat3 uTurn; varying vec2 vUv; varying vec3 vP, vN, vE, vB; varying float vD; ${o.blood ? "uniform vec4 uW[6];" : ""} ${o.door ? "uniform sampler2D tHurt; uniform vec2 uDoor; uniform vec3 uRaw;" : ""}
      ${LIGHT}
      void main() {
        vec4 tex = texture2D(tMap, vUv); vec3 a = lin(tex.rgb), n = normalize(vN);
        ${o.door ? `if (!gl_FrontFacing) n = -n; { float h = texture2D(tHurt, vB.xy / uDoor).r; if (h > 0.8) discard; float g = fract(sin(dot(floor(vB.xy * vec2(260.0, 60.0)), vec2(12.9, 78.2))) * 43758.5); if (!gl_FrontFacing) { a = uRaw * (0.35 + 0.3 * g); tex.a = 1.0; } else if (h > 0.3) { a = uRaw * (0.7 + 0.6 * g); tex.a = 1.0; } }` : ""}
        ${o.blood ? `for (int i = 0; i < 6; i++) { if (uW[i].w <= 0.0) continue; vec3 q = vB - uW[i].xyz; float wv = sin(vB.x * 61.0 + float(i) * 2.0) * sin(vB.y * 47.0 + 1.3) * sin(vB.z * 53.0 + 0.7), fine = sin(vB.x * 171.0) * sin(vB.y * 143.0 + float(i)), run = q.y < 0.0 ? 0.42 + 0.3 * abs(sin(vB.x * 88.0 + vB.z * 70.0)) : 1.0, d = length(q * vec3(1.0, run, 1.0)) + wv * 0.016 + fine * 0.004, w = uW[i].w, k = smoothstep(w, w * 0.72, d); if (k > 0.0) { a = mix(a, mix(a * vec3(0.55, 0.04, 0.035) + vec3(0.05, 0.0, 0.0), vec3(0.075, 0.002, 0.003), smoothstep(w * 0.9, w * 0.35, d)), k * 0.95); tex.a = mix(tex.a, 0.885, k * smoothstep(w * 0.9, w * 0.3, d)); } }` : ""}
        ${o.glow ? "vec3 l = volume(vP + n * 0.3); float e = smoothstep(0.80, 0.95, min(a.r, a.g)); vec3 q = a * (l + live(vP, n)) ; gl_FragColor = vec4(finish(mix(q, a * 1.9, e * uTint.a * lamps(vP)), vD), 1.0);" : `
        ${o.view ? `vec3 l = volume(uAt) * (0.92 + 0.34 * n.y - 0.16 * n.x) + vec3(0.03, 0.034, 0.042); vec3 dyn = vec3(0.0); for (int i = 0; i < ${FLASHES}; i++) { if (i >= uFlashN) break; float d = length(uFlashP[i].xyz - uAt), r = uFlashP[i].w; if (d < r) { float k = 1.0 - d / r; dyn += uFlashC[i] * k * k * 0.3; } }` : `vec3 l = volume(vP + n * 0.3) * (0.95 + 0.2 * n.y + 0.07 * n.x - 0.05 * n.z) + vec3(0.012, 0.014, 0.02); vec3 dyn = live(vP, n);`}
        vec3 c = a * (l + dyn);
        float r = pow(1.0 - max(0.0, dot(n, normalize(vE))), 2.5); c += r * uRim * (l * 0.55 + vec3(0.025, 0.03, 0.04));
        ${o.view || o.shine ? GLOSS(!!o.view) : ''}
        c = mix(c, uTint.rgb, uTint.a); gl_FragColor = vec4(finish(c, vD), 1.0);`}
        if (uNv.x > 1.5) { gl_FragColor = vec4(uHot > 0.0 ? vec3(uHot * ((vB.y > 1.52 ? 1.0 : 0.74) + 0.1 * n.y - 0.07 * (1.0 - max(0.0, dot(n, normalize(vE)))) + 0.16 * (dot(a, vec3(0.33)) - 0.1))) : cold(a, n, vD), 1.0); }
      }`,
  });
  return o.view ? made : shadeOf(made, bones, !!o.door);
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
        vec3 glare = vec3(0.0); for (int i = 0; i < ${SPOTS}; i++) { if (i >= uSpotN) break; vec3 L = uSpotP[i].xyz - vP; float d = length(L); L /= d; if (dot(L, N) < 0.0 || d > uSpotP[i].w) continue; float on = smoothstep(uSpotD[i].w, 1.0, -dot(L, uSpotD[i].xyz)); glare += uSpotC[i] * on * (pow(max(dot(R, L), 0.0), 260.0) * 2.6 + pow(max(dot(R, L), 0.0), 26.0) * 0.16) / (1.0 + d * 0.12); }
        // 닦다 만 얼룩과 모서리의 먼지
        vec2 e = min(g, uSize - g); float dirt = smoothstep(0.09, 0.0, min(e.x, e.y)) * 0.1 + step(0.82, h1(floor(g.x * 9.0 + g.y * 5.0) + 40.0)) * 0.025;
        vec3 lit = room * 0.6 + live(vP, N) * 0.8; vec3 c = refl * mirror + glare + lit * (crack * 0.95 + frost * 0.8 + dirt) + vec3(0.02, 0.045, 0.05) * 0.4;
        float a = clamp(mirror * 0.85 + crack + frost * 0.8 + dirt + max(glare.r, glare.g) * 0.8 + 0.05, 0.0, 0.96); gl_FragColor = vec4(finish(c / max(a, 0.05), vD), a); if (uNv.x > 1.5) gl_FragColor = vec4(vec3(0.17 + 0.02 * vN.x), uBroken > 0.5 ? a : 1.0);
      }`,
  });
}
/** 떨어지는 유리 조각. 기울기에 따라 반짝인다. */
export const shardMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...shared },
  vertexShader: /* glsl */ `varying vec3 vP, vN; varying float vD; void main() { vec4 w = instanceMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(instanceMatrix) * normal); vec4 m = viewMatrix * w; vD = -m.z; gl_Position = projectionMatrix * m; }`,
  fragmentShader: /* glsl */ `varying vec3 vP, vN; varying float vD; ${LIGHT} void main() { vec3 V = normalize(cameraPosition - vP), N = dot(V, vN) > 0.0 ? vN : -vN, l = volume(vP + vec3(0.0, 0.2, 0.0)) + live(vP, N); float s = pow(max(0.0, reflect(-V, N).y), 6.0); gl_FragColor = vec4(finish(l * (vec3(0.42, 0.56, 0.56) + s * 1.5), vD), 0.38 + 0.5 * s); }`,
});

/** 연기 덩어리: 카메라를 보는 판. 빛은 덩어리마다 한 번만 셈한다. info는 [장, 진하기, 기울기]. */
export const gasMaterial = () => new THREE.ShaderMaterial({
  uniforms: { ...shared, tMap: { value: null }, uGrid: { value: new THREE.Vector3(1, 1, 1) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: /* glsl */ `attribute vec4 info; varying vec2 vUv, vN2, vQ; varying float vA, vD, vMix, vS; varying vec3 vL; uniform vec3 uGrid; precision highp sampler3D; ${LIGHT}
    vec2 cell(float f) { float c = mod(f, uGrid.x), r = floor(f / uGrid.x); vec2 q = vec2(uv.x, 1.0 - uv.y); return (vec2(c, r) + clamp(q, 0.01, 0.99)) / uGrid.xy; }
    void main() { vQ = position.xy * 2.0; vec3 at = instanceMatrix[3].xyz; vec2 s = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz)); float a = info.z, k = sin(a) * 0.35; vec2 p = position.xy * s; p = vec2(p.x * cos(k) - p.y * sin(k), p.x * sin(k) + p.y * cos(k)); vec4 m = viewMatrix * vec4(at, 1.0); vD = -m.z; m.xy += p; float f = floor(info.x); vMix = fract(info.x); vS = info.w; vUv = cell(f); vN2 = cell(mod(f + 1.0, uGrid.z)); vA = info.y * smoothstep(0.25, 1.3, vD); vL = volume(at) * 1.15 + live(at, normalize(cameraPosition - at)) * 0.5 + vec3(0.02, 0.022, 0.026); gl_Position = projectionMatrix * m; }`,
  fragmentShader: /* glsl */ `uniform sampler2D tMap; varying vec2 vUv, vN2, vQ; varying float vA, vD, vMix, vS; varying vec3 vL; ${LIGHT} void main() { if (uNv.x > 1.5) discard; vec4 c = mix(texture2D(tMap, vUv), texture2D(tMap, vN2), vMix); float r = length(floor(vQ * 16.0 + 0.5) / 16.0), a = c.a * min(1.0, vA * mix(0.5, 1.25, vS)) * smoothstep(0.86, mix(0.2, 0.45, vS), r); /* 가운데가 짙고 가로 갈수록 옅다. 네모난 결은 남긴다 */ if (a < 0.01) discard; vec3 col = mix(c.rgb / max(c.a, 0.05), vec3(0.93), vS * 0.55); gl_FragColor = vec4(finish(lin(col) * vL, vD), a); }`,
});
/** 이펙트 판. uLit이 1이면(연기, 먼지) 그 자리의 빛을 받는다. */
export const spriteMaterial = () => new THREE.ShaderMaterial({
  uniforms: { ...shared, tMap: { value: null }, uCell: { value: new THREE.Vector4() }, uMul: { value: 1 }, uLit: { value: 0 }, uAt: { value: new THREE.Vector3() } }, transparent: true, depthWrite: false, depthTest: true, premultipliedAlpha: true, side: THREE.DoubleSide,
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
  fragmentShader: /* glsl */ `uniform sampler2D tMap; uniform vec4 uCell; uniform float uMul, uLit; uniform vec3 uAt; varying vec2 vUv; ${LIGHT} void main(){ if (uNv.x > 1.5 && uLit > 0.5) discard; vec4 c = texture2D(tMap, uCell.xy + vec2(vUv.x, 1.0 - vUv.y) * uCell.zw); if (c.a + c.r + c.g + c.b < 0.01) discard; vec3 l = vec3(1.0); if (uLit > 0.5) { l = volume(uAt) + live(uAt, normalize(cameraPosition - uAt)) * 0.28 + 0.015; l = pow(clamp(l * 1.15, 0.0, 1.5), vec3(0.5)); } gl_FragColor = vec4(c.rgb * uMul * l, c.a * mix(1.0, uMul, uLit)); }`,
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

/** 핏자국. kind = (0 방울 / 1 튄 자국 / 2 고인 피, 씨앗, 크기, 태어난 때). 두께가 있는 액체로 보고, 두께의 기울기로 빛을 되비춘다. */
export const bloodMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { ...shared, uNow: { value: 0 } },
  vertexShader: /* glsl */ `attribute vec4 kind; varying vec3 vP, vN, vX, vY; varying vec2 vQ; flat varying vec4 vK; varying float vD; void main() { vK = kind; vQ = position.xy * kind.z; vec4 w = instanceMatrix * vec4(position, 1.0); vP = w.xyz; mat3 m3 = mat3(instanceMatrix); vX = normalize(m3[0]); vY = normalize(m3[1]); vN = normalize(m3[2]); vec4 m = viewMatrix * w; vD = -m.z; gl_Position = projectionMatrix * m; }`,
  fragmentShader: /* glsl */ `uniform float uNow; varying vec3 vP, vN, vX, vY; varying vec2 vQ; flat varying vec4 vK; varying float vD; ${LIGHT}
    float h1(float p) { return fract(sin(p * 91.7 + vK.y * 7.31) * 43758.5); }
    float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + vK.y) * 43758.5); }
    float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
    float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
    float cap(vec2 p, vec2 a, vec2 b, float ra, float rb) { vec2 d = b - a, q = p - a; float t = clamp(dot(q, d) / max(dot(d, d), 1e-6), 0.0, 1.0); return length(q - d * t) - mix(ra, rb, t); }
    /** 물가까지의 거리 (안쪽이 음수, 미터). */
    float shape(vec2 q) {
      float S = vK.z, age = max(0.0, uNow - vK.w);
      if (vK.x < 0.5) { float a = h1(1.0) * 6.28, l = S * 0.2 * h1(2.0); vec2 d = vec2(cos(a), sin(a)); return smin(length(q) - S * 0.33, cap(q, vec2(0.0), d * (S * 0.3 + l), S * 0.16, S * 0.03), S * 0.12) + (ns(q / S * 5.0) - 0.5) * S * 0.05; }
      if (vK.x > 1.5) { float R = S * 0.36; vec2 w = q + (vec2(ns(q * 5.0), ns(q * 5.0 + 9.0)) - 0.5) * S * 0.22; float d = length(w) - R; for (int i = 0; i < 4; i++) { float f = float(i); vec2 c = vec2(cos(h1(f) * 6.28), sin(h1(f) * 6.28)) * S * (0.16 + 0.12 * h1(f + 5.0)); d = smin(d, length(q - c) - S * (0.1 + 0.1 * h1(f + 9.0)), S * 0.14); } return d; }
      // 튄 자국: 뭉친 덩이, 바깥으로 길쭉하게 날아간 방울들, 벽이면 흘러내리는 줄기
      vec2 o = q - vec2(0.0, abs(vN.y) < 0.5 ? S * 0.18 : 0.0); float B = S * 0.5, d = length(o) - B * 0.26;
      for (int i = 0; i < 6; i++) { float f = float(i), a = h1(f) * 6.28, r = B * (0.18 + 0.2 * h1(f + 3.0)); d = smin(d, length(o - vec2(cos(a), sin(a)) * r) - B * (0.07 + 0.12 * h1(f + 7.0)), B * 0.12); }
      for (int i = 0; i < 16; i++) { float f = float(i) + 20.0, a = h1(f) * 6.28, r = B * (0.42 + 0.5 * h1(f + 40.0)); vec2 e = vec2(cos(a), sin(a)); float z = B * (0.012 + 0.05 * pow(h1(f + 80.0), 3.0)); d = min(d, cap(o, e * r, e * (r + B * 0.13 * h1(f + 60.0)), z, z * 0.35)); }
      if (abs(vN.y) < 0.5) for (int i = 0; i < 4; i++) { float f = float(i) + 120.0; if (h1(f) < 0.25) continue; float x = B * (h1(f + 1.0) - 0.5) * 0.6, L = B * (0.3 + 0.9 * h1(f + 2.0)) * (1.0 - exp(-max(0.0, age - h1(f + 3.0) * 1.2) / (1.6 + 2.5 * h1(f + 4.0)))), w = 0.0028 + 0.0022 * h1(f + 5.0); float sx = x + sin(o.y * 60.0 + f) * 0.0016; d = smin(d, max(abs(o.x - sx) - w * (0.55 + 0.45 * smoothstep(-L, 0.0, o.y)), max(o.y - 0.0, -L - o.y)), 0.006); d = smin(d, length((o - vec2(sx, -L)) * vec2(1.0, 0.72)) - w * 1.55, 0.004); }
      return d;
    }
    float thick(float d) { float e = clamp(-d / (vK.x > 1.5 ? 0.02 : 0.007), 0.0, 1.0); return sqrt(e * (2.0 - e)); }
    void main() {
      float d = shape(vQ), aa = max(fwidth(d), 0.0004), cover = smoothstep(aa, -aa, d); if (cover < 0.01) discard;
      float e = 0.0016, t = thick(d); vec2 g = vec2(thick(shape(vQ + vec2(e, 0.0))) - t, thick(shape(vQ + vec2(0.0, e))) - t) * (vK.x > 1.5 ? 1.5 : 0.8) + (vec2(ns(vQ * 34.0 + 3.0), ns(vQ * 34.0 + 17.0)) - 0.5) * 0.06 * t;
      vec3 N = normalize(vN - vX * g.x - vY * g.y), V = normalize(cameraPosition - vP), R = reflect(-V, N), l = volume(vP + vN * 0.15) + live(vP, vN) + 0.01;
      vec3 c = mix(vec3(0.36, 0.022, 0.014), vec3(0.105, 0.003, 0.004), smoothstep(0.1, 1.0, t)) * l; float F = 0.04 + 0.96 * pow(1.0 - max(dot(V, N), 0.0), 5.0);
      vec3 env = volume(vP + vN * 0.3 + R * 0.7); c += env * F * (0.5 + 1.6 * smoothstep(0.55, 0.95, R.y)) + env * smoothstep(0.93, 0.985, R.y) * 0.3 * t;
      for (int i = 0; i < ${SPOTS}; i++) { if (uSpotP[i].w <= 0.0) continue; vec3 L = uSpotP[i].xyz - vP; float q = length(L); L /= q; float on = smoothstep(uSpotD[i].w, 1.0, -dot(L, uSpotD[i].xyz)); c += uSpotC[i] * on * (pow(max(dot(R, L), 0.0), 220.0) * 1.8 + pow(max(dot(R, L), 0.0), 24.0) * 0.1) / (1.0 + q * 0.2); }
      gl_FragColor = vec4(finish(c, vD), cover * mix(0.82, 0.985, t));
    }`,
});
