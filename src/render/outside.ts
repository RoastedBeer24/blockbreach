// 현장의 바깥: 번갈아 도는 경광등, 비와 젖은 바닥, 통제선을 지키는 사람들. 규칙에는 끼어들지 않는다.
import * as THREE from "three";
import { place } from "../maps";
import { type Actor, type World } from "../sim/world";
import { clamp, damp, v3, wrap, type V3 } from "../sim/math";
import { FLASHES, LIGHT, shared } from "./material";

/** 이 판에 비가 오는가. 함께하는 사람들도 같은 씨앗이라 같다. */
export const rains = (w: World): boolean => !!w.mission && !w.map.def.day && !w.map.def.dawn && Math.imul(w.seed ^ 0x5bd1, 0x9e3779b1) >>> 0 < 0.34 * 2 ** 32;
/** 통제선을 지키는 사람: 모델, x, z, 보는 쪽. */
const POSTS: Record<string, [string, number, number, number][]> = {
  house: [["patrol_a", 7.1, 27.2, 0.1], ["medic_a", 14.6, 27.4, 0.5], ["patrol_a", -8.3, 21.6, -1.1]],
  motel: [["patrol_a", 26.9, 24.5, 0.4], ["medic_a", 9.9, 24.4, 0.3], ["patrol_a", -3.2, 23.4, -0.7]],
  bank: [["patrol_a", 14.8, 34.6, 0.2], ["medic_a", 4.6, 36.2, 0.3], ["patrol_a", 31.8, 34.8, -0.2], ["patrol_a", 45.4, 28.6, 1.2]],
  dye: [["patrol_a", 23.2, 49.4, 0.2], ["medic_a", 41.2, 49.8, 0.3], ["patrol_a", 38.6, 53.4, -0.3]],
  cold: [["patrol_a", 27.9, 34.8, 0.5], ["medic_a", 22.6, 34.9, 0.4], ["patrol_a", -4, 26, -0.9]],
};
const SKY = new THREE.Color(0.34, 0.47, 0.78), /** 새벽의 하늘빛 */ DAWN = new THREE.Color(0.92, 0.84, 0.95), /** 한낮의 볕 */ DAY = new THREE.Color(1, 0.95, 0.85);
/** 쇼가 아닌 사람 하나: 규칙의 명단에는 없고 그려지기만 한다. */
export function bystander(w: World, id: number, model: string, x: number, y: number, z: number, yaw: number): Actor {
  const a = structuredClone(w.me) as Actor; return Object.assign(a, { id, model, name: "", x, y, z, px: x, py: y, pz: z, yaw, pitch: 0, vx: 0, vz: 0, vy: 0, dist: 0, hp: 100, man: false, guns: [null, null, null], slot: 0, vest: "none", plate: 0, helm: false, helmet: 0, visor: 0, mask: false, masked: false, gear: "none", gearN: 0, pose: "stand", torch: false, laser: undefined, aiming: false, ads: 0, pt: 0, reload: 0, swap: 0, swing: -1, seat: null, rope: null, rung: undefined, climb: null, load: undefined, crouch: 0, lean: 0, order: undefined, brain: undefined, safe: true, gone: false, nest: undefined, tool: undefined, tend: undefined, stun: 0, blind: 0, pain: 0, zap: undefined, gas: 0, rag: null, side: "cop", fall: 0, kickP: 0, kickY: 0, run: false }); }
export class Outside {
  readonly root = new THREE.Group(); readonly people: Actor[] = []; readonly rain: boolean; private lights: { p: THREE.Vector3; s: THREE.Sprite; blue: boolean; k: number }[] = []; private mat: THREE.ShaderMaterial[] = []; private look: { a: Actor; yaw: number; t: number; turn: number }[] = []; private t = 0; wet = 0;
  get seed(): number { return this.w.seed >>> 0; }
  constructor(private w: World, tex: THREE.Texture) {
    this.rain = rains(w); const D = w.map.def; if (!w.mission) return;
    for (const q of D.props) { if (q.m !== "patrol" && q.m !== "ambulance") continue; const tall = q.m === "ambulance", dx = tall ? 0.45 : 0.3; for (const s of [-1, 1]) { const b = place([s * dx, tall ? 2.68 : 1.52, tall ? -0.88 : 0, s * dx, 0, tall ? -0.88 : 0], q), m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: s > 0 ? 0x3a6bff : 0xff2a22, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })), p = new THREE.Vector3(b.x0, (tall ? 2.68 : 1.52) + 0.02, b.z0); m.position.copy(p); m.scale.setScalar(1.5); m.renderOrder = 6; this.root.add(m); this.lights.push({ p, s: m, blue: s > 0, k: (q.x * 0.37 + q.z * 0.21) % 1 }); } }
    (POSTS[D.id] ?? []).forEach(([m, x, z, yaw], i) => { const a = bystander(w, 900 + i, m, x, 0, z, yaw); this.people.push(a); this.look.push({ a, yaw, t: 2 + i * 1.7, turn: yaw }); });
    const top = this.tops(); if (this.rain) this.pour(top); this.dust(top);
  }
  /** 비가 닿는 높이의 그림. 지붕 밑으로는 떨어지지 않는다. */
  private tops(): { t: THREE.DataTexture; o: THREE.Vector2; s: THREE.Vector2 } {
    const b = this.w.map.def.bounds, S = 0.4, nx = Math.ceil((b.x1 - b.x0) / S), nz = Math.ceil((b.z1 - b.z0) / S), d = new Float32Array(nx * nz); for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const h = this.w.sp.ray(v3(b.x0 + (i + 0.5) * S, 18, b.z0 + (k + 0.5) * S), v3(0, -1, 0), 19); d[k * nx + i] = h ? h.y : 0; }
    const t = new THREE.DataTexture(d, nx, nz, THREE.RedFormat, THREE.FloatType); t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; return { t, o: new THREE.Vector2(b.x0, b.z0), s: new THREE.Vector2(1 / (nx * S), 1 / (nz * S)) };
  }
  /** 그리는 양 (화질의 연기와 파편). */ fx = 1; private air = 0; private motes: THREE.InstancedBufferGeometry | null = null; private drops: { g: THREE.InstancedBufferGeometry; n: number }[] = [];
  /** 총격과 폭발이 공기를 흐린다. 먼지가 불빛 속에서 보인다. */
  stir(k: number): void { this.air = Math.min(1, this.air + k); }
  /** 방 안의 공기에 떠 있는 먼지. 빛을 받는 곳에서만 보인다. */
  private dust(top: ReturnType<Outside["tops"]>): void {
    this.layer(top, 1100, `uniform float uK; void main() { vec3 S = vec3(7.0, 3.4, 7.0), q = rnd * S; float a = rnd.x * 40.0; q += vec3(sin(uT * 0.13 + a), sin(uT * 0.09 + a * 1.7) * 0.6 - uT * 0.012, cos(uT * 0.11 + a * 2.3)) * 0.35; vec3 w = uC - S * 0.5 + mod(q - uC, S); float on = step(w.y + 0.15, roof(w.xz)) * step(fract(rnd.y * 37.0 + rnd.z * 11.0), 0.22 + 0.78 * uK); vec3 v = (viewMatrix * vec4(w, 1.0)).xyz; float d = -v.z, r = (0.0018 + 0.0026 * rnd.z) * (1.0 + 0.35 * d); v.xy += vec2(position.x, position.y - 0.5) * r * 2.0; vQ = vec2(position.x * 2.0, position.y * 2.0 - 1.0); vL = live(w, normalize(cameraPosition - w)) * smoothstep(0.45, 1.1, d) * smoothstep(4.2, 2.6, d) * (0.35 + 0.65 * uK); gl_Position = on < 0.5 || d < 0.4 ? vec4(9.0) : projectionMatrix * vec4(v, 1.0); }`,
      "void main() { float b = dot(vL, vec3(0.34)); if (b < 0.012) discard; gl_FragColor = vec4(uNv.x > 1.5 ? vec3(0.1) : vec3(0.95, 0.9, 0.82), min(0.5, b * 0.9)); }", (g) => (this.motes = g));
  }
  private layer(top: ReturnType<Outside["tops"]>, n: number, vert: string, frag: string, keep?: (g: THREE.InstancedBufferGeometry) => void): void { this.make(top)(n, vert, frag, keep); }
  private make(top: ReturnType<Outside["tops"]>): (n: number, vert: string, frag: string, keep?: (g: THREE.InstancedBufferGeometry) => void) => void { return (n: number, vert: string, frag: string, keep?: (g: THREE.InstancedBufferGeometry) => void) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const r = new Float32Array(n * 3); for (let i = 0; i < r.length; i++) r[i] = Math.random(); g.setAttribute("rnd", new THREE.InstancedBufferAttribute(r, 3)); g.instanceCount = n;
      const m = new THREE.ShaderMaterial({ uniforms: { ...shared, uT: { value: 0 }, uK: { value: 0 }, uC: { value: new THREE.Vector3() }, tTop: { value: top.t }, uO: { value: top.o }, uS: { value: top.s } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, /* 빗방울과 먼지는 그림자까지 셈하지 않는다. 점마다 그림자를 읽히면 그래픽카드가 크게 애를 먹는다 */ vertexShader: `#define PLAIN
      attribute vec3 rnd; uniform float uT; uniform vec3 uC; uniform sampler2D tTop; uniform vec2 uO, uS; varying vec2 vQ; varying vec3 vL; ${LIGHT} float roof(vec2 p) { vec2 q = (p - uO) * uS; return q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0 ? 0.0 : texture2D(tTop, q).r; } ${vert}`, fragmentShader: `varying vec2 vQ; varying vec3 vL; uniform vec3 uNv; ${frag}` }), q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = 6; this.root.add(q); this.mat.push(m); if (keep) keep(g); else this.drops.push({ g, n }); }; }
  private pour(top: ReturnType<Outside["tops"]>): void {
    const make = this.make(top);
    make(1500, `void main() { vec3 S = vec3(15.0, 9.0, 15.0), q = rnd * S; q.y -= uT * (8.0 + 2.5 * rnd.x); vec3 w = uC - S * 0.5 + mod(q - uC, S); float h = roof(w.xz); float on = step(h + 0.05, w.y); vec3 e = normalize(vec3(cameraPosition.z - w.z, 0.0, w.x - cameraPosition.x) + 1e-4); float d = distance(w.xz, cameraPosition.xz); w += e * position.x * (0.007 + 0.0011 * d) * on + vec3(0.02, 1.0, 0.01) * position.y * 0.42 * on; vQ = vec2(position.x + 0.5, position.y); vL = (volume(w) + live(w, vec3(0.0, 1.0, 0.0)) * 0.6 + vec3(0.05, 0.06, 0.08)) * smoothstep(0.35, 1.2, d); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); if (on < 0.5) gl_Position = vec4(9.0); }`,
      "void main() { float a = sin(vQ.y * 3.1416) * 0.3; gl_FragColor = vec4(uNv.x > 1.5 ? vec3(0.1) : pow(min(vL, 1.0), vec3(0.6)) * 0.85, a); }");
    make(420, `float ha(float n) { return fract(sin(n * 91.7) * 4358.5); } void main() { float life = 0.3, n = uT / life + rnd.x * 7.0, k = floor(n), f = fract(n); vec2 c = floor(uC.xz / 9.0) * 9.0, p = vec2(ha(k + rnd.y * 53.0), ha(k * 1.3 + rnd.z * 71.0)) * 18.0; vec2 x = uC.xz - 9.0 + mod(p - uC.xz, 18.0); float h = roof(x); float r = 0.015 + 0.05 * f; vec3 w = vec3(x.x, h + 0.012, x.y) + vec3(position.x, 0.0, position.y - 0.5) * r * 2.0; vQ = vec2(position.x * 2.0, position.y * 2.0 - 1.0); vL = (volume(w + vec3(0.0, 0.2, 0.0)) + live(w, vec3(0.0, 1.0, 0.0)) + vec3(0.04)) * (1.0 - f); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
      "void main() { float d = length(vQ), a = smoothstep(1.0, 0.8, d) * smoothstep(0.45, 0.75, d) * 0.5; gl_FragColor = vec4(uNv.x > 1.5 ? vec3(0.1) : pow(min(vL, 1.0), vec3(0.6)), a * min(1.0, dot(vL, vec3(1.0)) * 2.0)); }");
  }
  // ---- 상황이 끝난 뒤: 구급대와 경찰이 열린 문으로 들어와 쓰러진 사람과 묶인 사람에게 간다
  private crew: { a: Actor; way: V3[]; i: number; kneel: boolean; face: V3; wait: number }[] = []; private sent = false;
  private send(): void {
    const w = this.w, N = w.nav, from = this.people.map((p) => v3(p.x, 0, p.z)), lying = w.actors.filter((a) => a.side !== "cop" && (a.hp <= 0 || a.pose === "down" || a.bleed > 0)), held = w.actors.filter((a) => a.hp > 0 && a.pose === "cuffed" && a.side === "sus"), kept = w.actors.filter((a) => a.side === "civ" && a.hp > 0 && a.safe); const hurt = w.actors.filter((a) => a.side === "cop" && a.hp <= 0 && a !== w.me);
    const jobs: { model: string; to: Actor; kneel: boolean }[] = [...[...hurt, ...lying].slice(0, 3).map((to) => ({ model: "medic_a", to, kneel: true })), ...held.slice(0, 2).map((to) => ({ model: "patrol_a", to, kneel: false })), ...kept.slice(0, 1).map((to) => ({ model: "medic_a", to, kneel: false }))].slice(0, 5);
    jobs.forEach((j, n) => {
      const body = j.to.rag ? v3(j.to.rag.p[0], j.to.y, j.to.rag.p[2]) : v3(j.to.x, j.to.y, j.to.z);
      // 몸에서 반 발짝 떨어진, 설 수 있는 자리
      let to: V3 | null = null; for (let q = 0; q < 10 && !to; q++) { const g = (q * Math.PI * 2) / 10 + n, m = N.near(body.x + Math.cos(g) * 1, body.y, body.z + Math.sin(g) * 1, 2); if (m >= 0 && Math.abs(N.y[m] - body.y) < 0.5 && w.sp.clear(v3(N.x[m], N.y[m] + 0.8, N.z[m]), v3(body.x, body.y + 0.6, body.z))) to = v3(N.x[m], N.y[m], N.z[m]); } if (!to) return;
      // 제 차에서 떠나되, 그 자리에서 길이 없으면 다른 차에서 온다
      let at!: V3, way: V3[] | null = null; const k0 = j.model === "medic_a" ? 1 : 0; for (let q = 0; q < from.length && !(way && way.length > 1); q++) { const s = from[(k0 + q) % from.length], a0 = N.near(s.x + 0.8 * (n % 3) - 0.8, 0, s.z - 0.5, 8); if (a0 < 0) continue; at = v3(N.x[a0], N.y[a0], N.z[a0]); way = N.path(at, to, (d) => { const D = w.sp.doors[d]; return D.broken || Math.abs(D.open) > 0.5 ? 0 : Infinity; }); } if (!way || way.length < 2) return;
      const a = bystander(w, 920 + n, j.model, at.x, at.y, at.z, 0); this.people.push(a); this.crew.push({ a, way: way.map((p) => v3(p.x, p.y, p.z)), i: 0, kneel: j.kneel, face: body, wait: n * 0.9 });
    });
  }
  private march(dt: number): void {
    for (const c of this.crew) {
      const a = c.a; a.px = a.x; a.py = a.y; a.pz = a.z; if ((c.wait -= dt) > 0) continue; let go = dt * 2.7, sx = a.x, sz = a.z; while (go > 0 && c.i < c.way.length) { const p = c.way[c.i], d = Math.hypot(p.x - a.x, p.z - a.z); if (d <= go) { a.x = p.x; a.z = p.z; a.y = p.y; go -= d; c.i++; } else { a.x += ((p.x - a.x) / d) * go; a.z += ((p.z - a.z) / d) * go; a.y += (p.y - a.y) * Math.min(1, go / d); go = 0; } } const mx = a.x - sx, mz = a.z - sz, m = Math.hypot(mx, mz); void sz; a.vx = mx / Math.max(dt, 1e-3); a.vz = mz / Math.max(dt, 1e-3); a.dist += m;
      const end = c.i >= c.way.length, ahead = c.way[Math.min(c.way.length - 1, c.i + 3)], want = end ? Math.atan2(-(c.face.x - a.x), -(c.face.z - a.z)) : Math.hypot(ahead.x - a.x, ahead.z - a.z) > 0.05 ? Math.atan2(-(ahead.x - a.x), -(ahead.z - a.z)) : a.yaw; a.yaw = wrap(a.yaw + clamp(wrap(want - a.yaw), -dt * 6, dt * 6)); a.crouch = damp(a.crouch, end && c.kneel ? 1 : 0, 5, dt); a.pitch = damp(a.pitch, end && c.kneel ? -0.7 : 0, 5, dt); if (end) a.vx = a.vz = 0;
    }
  }
  /** 번쩍임 하나: 두 번 짧게 켜지고 쉰다. 눈을 찌르지 않게 둥글린다. */
  private beat(t: number): number { const u = ((t % 1) + 1) % 1, f = (c: number) => Math.exp(-(((u - c) / 0.055) ** 2)); return Math.min(1, f(0.12) + f(0.3)); }
  update(dt: number, cam: THREE.PerspectiveCamera, soft: number): void {
    this.t += dt; const t = this.t, c = cam.position, K = soft; let red = 0, blue = 0, near: { p: THREE.Vector3; v: number; blue: boolean } | null = null, nd = 14;
    for (const l of this.lights) { const v = this.beat(t * 0.92 + (l.blue ? 0.5 : 0) + l.k * 0.15) * K, d = l.p.distanceTo(c); (l.s.material as THREE.SpriteMaterial).opacity = v * 0.85; l.s.scale.setScalar(0.5 + 1.1 * v); if (l.blue) blue = Math.max(blue, v); else red = Math.max(red, v); if (v > 0.15 && d < nd) { nd = d; near = { p: l.p, v, blue: l.blue }; } }
    this.air = damp(this.air, 0, 0.028, dt); if (this.motes) this.motes.instanceCount = this.fx < 0.5 ? 0 : Math.round(1100 * this.fx); for (const d of this.drops) d.g.instanceCount = Math.round(d.n * Math.max(0.35, this.fx));
    const S0 = this.w.map.def.dawn ? DAWN : SKY; if (this.w.map.def.day) shared.uSky.value.copy(DAY); else shared.uSky.value.setRGB(S0.r + red * 0.42 + blue * 0.03, S0.g + red * 0.02 + blue * 0.1, S0.b + red * 0.04 + blue * 0.62); const F = FLASHES - 1, P = shared.uFlashP.value[F]; if (near) { P.set(near.p.x, near.p.y + 0.3, near.p.z, 8.5); shared.uFlashC.value[F].setRGB(near.blue ? 0.05 : 0.8, near.blue ? 0.16 : 0.05, near.blue ? 1 : 0.06).multiplyScalar(near.v * 0.75); shared.uFlashN.value = FLASHES; } else P.set(0, -99, 0, 0.01);
    this.wet = damp(this.wet, this.rain ? 1 : 0, 99, 1); shared.uWet.value = this.rain ? 1 : this.w.map.def.dawn ? 0.6 : 0; for (const m of this.mat) { m.uniforms.uT.value = t % 600; m.uniforms.uK.value = this.air; m.uniforms.uC.value.copy(c); }
    if (this.w.phase === "clear" && !this.sent) { this.sent = true; this.send(); } if (this.crew.length) this.march(Math.min(dt, 0.05));
    // 지키는 사람들은 이따금 둘러본다
    for (const q of this.look) { const a = q.a; a.px = a.x; a.pz = a.z; a.py = a.y; if ((q.t -= dt) <= 0) { q.t = 3 + Math.random() * 5; q.turn = q.yaw + (Math.random() - 0.5) * 1.5; } const d = wrap(q.turn - a.yaw); a.yaw = wrap(a.yaw + clamp(d, -dt * 1.1, dt * 1.1)); a.pitch = Math.sin(t * 0.3 + q.yaw) * 0.06; }
  }
  free(): void { for (const m of this.mat) { m.uniforms.tTop.value.dispose(); m.dispose(); } for (const l of this.lights) l.s.material.dispose(); shared.uSky.value.copy(SKY); shared.uWet.value = 0; }
}
