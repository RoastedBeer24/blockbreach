// 본부의 정수기와 자판기. 물은 액체로 그린다: 물통 속의 수면과 공기 방울, 꼭지에서 흐르는 줄기, 차오르는 종이컵.
import * as THREE from "three";
import { DRINKS, SIZE } from "../art/model/drinks";
import type { PropDef } from "../maps/types";
import { clamp, damp } from "../sim/math";
import { Bottle } from "./bottle";
import { modelMaterial } from "./material";
import { geometry, loadModel, textureOf } from "./models";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ease = (k: number) => k * k * (3 - 2 * k);
/** 물. uLevel 위의 점은 수면으로 눌러 내리고, 저으면(uStir) 출렁인다. 방울은 옆면을 따라 오른다. */
export function waterMaterial(o: { bubbles?: boolean; color?: [number, number, number]; alpha?: number } = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uLevel: { value: 9 }, uStir: { value: 0 }, uC: { value: new THREE.Vector3(...(o.color ?? [0.46, 0.72, 0.88])) }, uA: { value: o.alpha ?? 0.42 }, uFlow: { value: 0 } },
    vertexShader: "uniform float uT, uLevel, uStir; varying vec3 vP, vN, vE; varying float vTop; void main() { vec3 p = position; vTop = 0.0; if (p.y > uLevel) { p.y = uLevel + (sin(p.x * 46.0 + uT * 7.0) + sin(p.z * 39.0 - uT * 6.1)) * (0.0006 + 0.0032 * uStir); vTop = 1.0; } vP = p; vec4 w = modelMatrix * vec4(p, 1.0); vN = normalize(mat3(modelMatrix) * normal); vE = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `uniform float uT, uLevel, uStir, uA, uFlow; uniform vec3 uC; varying vec3 vP, vN, vE; varying float vTop;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
      void main() { vec3 e = normalize(vE), n = normalize(vN); if (dot(n, e) < 0.0) n = -n; float f = pow(1.0 - abs(dot(n, e)), 2.5); vec3 c = uC; float a = uA;
        float edge = smoothstep(0.012, 0.0, uLevel - vP.y); c = mix(c, vec3(0.93, 0.98, 1.0), edge * 0.55 + f * 0.55); a += edge * 0.3 + f * 0.35;
        float ca = sin(vP.x * 60.0 + sin(vP.y * 34.0 + uT * 1.3) * 1.6) * sin(vP.z * 55.0 + vP.y * 30.0 - uT); c += 0.07 * smoothstep(0.55, 1.0, ca);
        ${o.bubbles ? `if (uStir > 0.01) { vec2 q = vec2(atan(vP.z, vP.x) * 3.0, vP.y * 26.0 - uT * 7.0); for (int k = 0; k < 2; k++) { vec2 i = floor(q), g = fract(q) - 0.5; float r = h(i + float(k) * 9.0); if (r > 0.55) { vec2 o = g - vec2(h(i + 3.0) - 0.5, h(i + 5.0) - 0.5) * 0.5; float d = length(o * vec2(0.5, 1.0)) / (0.1 + 0.16 * h(i + 7.0)); float b = smoothstep(1.0, 0.8, d); c = mix(c, vec3(1.0), b * (0.35 + 0.5 * smoothstep(0.45, 0.9, d)) * uStir); a = max(a, b * 0.75 * uStir); } q = q * 1.7 + 4.0; } }` : ""}
        if (uFlow > 0.0) { c += 0.16 * sin(vP.y * 160.0 + uT * 42.0 + vP.x * 500.0); a = 0.62 + f * 0.3; }
        vec3 l = normalize(vec3(0.3, 0.9, 0.35)); float s = pow(max(0.0, dot(n, normalize(l + e))), 60.0); gl_FragColor = vec4(c + s * 0.9, min(0.96, a + s)); }`,
  });
}
/** 손에 든 컵 속의 물. 컵이 기울어도 수면은 늘 수평이고, 컵의 안쪽에서만 보인다. */
export const cupWater = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uInv: { value: new THREE.Matrix4() }, uT: { value: 0 }, uStir: { value: 0 }, modelViewMatrix_: { value: new THREE.Matrix4() } },
  vertexShader: "uniform mat4 uInv; varying vec3 vC, vV; varying vec2 vQ; void main() { vQ = position.xz; vec4 v = modelMatrix * vec4(position, 1.0); vV = v.xyz; vC = (uInv * v).xyz; gl_Position = projectionMatrix * viewMatrix * v; }",
  fragmentShader: `uniform float uT, uStir; uniform mat4 modelViewMatrix_; varying vec3 vC, vV; varying vec2 vQ; void main() { float r = length(vC.xz), R = 0.0225 + vC.y * 0.151; if (r > R || vC.y < 0.004 || vC.y > 0.078) discard;
    float k = 0.25 + uStir * 1.5, a = vQ.x * 7.0 + uT * 5.0, b = vQ.y * 8.0 - uT * 4.4, c0 = (vQ.x + vQ.y) * 11.0 + uT * 7.5; vec2 g = vec2(cos(a) * 0.9 + cos(c0) * 0.6, cos(b) * 0.9 + cos(c0) * 0.6) * 0.09 * k;
    vec3 n = normalize(mat3(modelViewMatrix_) * vec3(-g.x, 1.0, -g.y)), e = normalize(-vV); if (dot(n, e) < 0.0) n = -n; float f = 0.03 + 0.97 * pow(1.0 - max(0.0, dot(n, e)), 4.0), rim = smoothstep(R - 0.0032, R - 0.0006, r), s = pow(max(0.0, dot(n, normalize(vec3(-0.25, 0.8, 0.5) + e))), 90.0), s2 = pow(max(0.0, dot(n, normalize(vec3(0.5, 0.75, 0.2) + e))), 40.0) * 0.35, caus = smoothstep(0.7, 1.0, sin(a * 1.3 + sin(b)) * sin(b * 1.2 + sin(c0 * 0.6))) * 0.22; vec3 c = mix(vec3(0.72, 0.86, 0.93), vec3(0.93, 0.98, 1.0), clamp(f + caus + rim * 0.7, 0.0, 1.0)); gl_FragColor = vec4(c + (s + s2) * 0.9, clamp(0.2 + f * 0.55 + rim * 0.4 + caus + s + s2, 0.0, 0.95)); }` });
const lathe = (pts: [number, number][], seg = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
/** 물통의 옆모습 (거꾸로 꽂힌 통: 목이 아래). */
const JUG: [number, number][] = [[0.026, 0], [0.028, 0.045], [0.06, 0.075], [0.118, 0.105], [0.136, 0.135], [0.139, 0.16], [0.133, 0.178], [0.139, 0.196], [0.139, 0.245], [0.133, 0.262], [0.139, 0.28], [0.139, 0.33], [0.133, 0.347], [0.139, 0.365], [0.138, 0.4], [0.122, 0.43], [0.07, 0.442], [0, 0.444]];
/** 정수기를 실물보다 조금 키운 배수 (model/small.ts와 같다). */
const BIG = 1.15, TRAY = 0.612 * BIG;
const CUP_R = (y: number) => 0.0226 + (0.0112 * y) / 0.076, LEVEL0 = 0.36;
export interface Sip { item: string; left: number; hot: boolean; open: boolean }
interface Shelf { ids: string; row: number; front: THREE.Mesh }

export class Canteen {
  readonly root = new THREE.Group(); private water = waterMaterial({ bubbles: true }); private flow = waterMaterial(); private brew = waterMaterial({ alpha: 0.6 }); private cup!: THREE.Mesh; private inCup!: THREE.Mesh; private stream!: THREE.Mesh; private tap = V(); private level = LEVEL0; private at = V(); private face = 0;
  /** 컵: 0 없음, 1 놓는 중, 2 받는 중, 3 다 됨 */ stage = 0; private t = 0; private fill = 0; hot = false; private glug = 0; onSound: (k: string, p: THREE.Vector3) => void = () => {}; onSteam: (p: THREE.Vector3) => void = () => {};
  /** 손을 뻗어 꺼내는 중 */ taking = false;
  /** 자판기 */ pick = 0; phase: "idle" | "card" | "push" | "fall" | "ready" = "idle"; private vt = 0; private shelves: Shelf[] = []; private frame!: THREE.Mesh; private falling: { m: THREE.Mesh; v: number; p: THREE.Vector3; w: number } | null = null; private V0 = V(); private vf = 0; private flap!: THREE.Mesh; private coil = 0; private lamp!: THREE.Mesh; ready = false; private item = "";
  /** 맵에 정수기와 자판기가 있으면 짓는다. */
  static async make(props: PropDef[]): Promise<Canteen | null> { const c = props.find((p) => p.m === "water_cooler"), v = props.find((p) => p.m === "vending"); if (!c || !v) return null; const q = new Canteen(); await q.cooler(c); await q.machine(v); q.ready = true; return q; }
  private async cooler(p: PropDef): Promise<void> {
    this.at.set(p.x, 1.03 * BIG, p.z - 0.006); this.face = ((p.turn ?? 0) * Math.PI) / 2; const g = new THREE.Group(); g.position.copy(this.at); g.scale.setScalar(BIG); this.root.add(g);
    const shell = new THREE.Mesh(lathe(JUG), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: "varying vec3 vN, vE; varying float vY; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vY = position.y; vN = normalize(mat3(modelMatrix) * normal); vE = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }", fragmentShader: "varying vec3 vN, vE; varying float vY; void main() { vec3 e = normalize(vE), n = normalize(vN); if (dot(n, e) < 0.0) n = -n; float f = pow(1.0 - abs(dot(n, e)), 2.2), s = pow(max(0.0, dot(n, normalize(vec3(0.35, 0.8, 0.45) + e))), 40.0), k = smoothstep(0.75, 0.9, n.x * 0.8 + n.z * 0.55) * 0.18; gl_FragColor = vec4(mix(vec3(0.42, 0.66, 0.86), vec3(0.9, 0.96, 1.0), f + s), 0.13 + f * 0.5 + s * 0.8 + k); }" })), inner = new THREE.Mesh(lathe(JUG.map(([r, y]) => [Math.max(0, r - 0.004), y + 0.002]), 40), this.water), cap = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), this.brewTop([0.62, 0.84, 0.95], 0.5));
    shell.renderOrder = 6; inner.renderOrder = 4; cap.renderOrder = 5; this.top = cap; g.add(inner, cap, shell);
    const m = await loadModel("cup"), mat = modelMaterial(textureOf(m), 0, { shine: true }); this.cup = new THREE.Mesh(geometry(m), mat); this.cup.visible = false; this.inCup = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), this.brew); this.inCup.visible = false; this.inCup.renderOrder = 5;
    this.stream = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0034, 1, 10, 12, true).translate(0, -0.5, 0), this.flow); this.stream.visible = false; this.stream.renderOrder = 5; this.flow.uniforms.uFlow.value = 1; this.root.add(this.cup, this.inCup, this.stream);
  }
  private top!: THREE.Mesh; private brewTop(c: [number, number, number], a: number): THREE.ShaderMaterial { return waterMaterial({ color: c, alpha: a }); }
  private async machine(p: PropDef): Promise<void> {
    this.vf = ((p.turn ?? 0) * Math.PI) / 2; this.V0.set(p.x, 0, p.z); const g = new THREE.Group(); g.position.copy(this.V0); g.rotation.y = this.vf; this.root.add(g); const u = 1 / 16;
    const cols = 6, rows = 5; for (let i = 0; i < DRINKS.length; i++) await loadModel(`drink_${DRINKS[i].id}`);
    // 선반마다 음료를 두세 칸씩. 앞줄은 하나씩 움직이고, 뒷줄은 합쳐 둔다
    const plan = [[0, 0, 0, 1, 1, 1], [2, 2, 2, 3, 3, 3], [5, 5, 5, 0, 0, 1], [4, 4, 4, 7, 7, 7], [6, 6, 6, 6, 7, 7]];
    const mats = new Map<string, { g: THREE.BufferGeometry; m: THREE.ShaderMaterial }>(); for (const d of DRINKS) { const m = await loadModel(`drink_${d.id}`); mats.set(d.id, { g: geometry(m, "open"), m: modelMaterial(textureOf(m), 0, { shine: true }) }); }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const d = DRINKS[plan[rows - 1 - r][c]], q = mats.get(d.id)!, x = (-6.4 + c * 1.78) * u, y = (8.24 + r * 4.12) * u; for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(q.g, q.m); m.position.set(x, y + 0.002, (3.7 - k * 1.55) * u); m.rotation.y = (Math.sin(r * 7 + c * 3 + k) * 0.12); if (d.kind === "bottle") { const w = new Bottle(d.liquid); w.level(V(0, 1, 0), 1); m.add(w.root); } g.add(m); if (!k) this.shelves.push({ ids: d.id, row: r * cols + c, front: m }); } }
    this.lamp = new THREE.Mesh(new THREE.PlaneGeometry(10.4 * u, 0.5 * u), new THREE.MeshBasicMaterial({ color: 0xf2f8ff })); this.lamp.rotation.x = Math.PI / 2; this.lamp.position.set(-1.9 * u, 28.62 * u, 5.4 * u); g.add(this.lamp);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(10.8 * u, 20.6 * u), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: "varying vec2 q; void main() { q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "varying vec2 q; void main() { gl_FragColor = vec4(vec3(0.75, 0.86, 1.0) * (0.05 + 0.2 * pow(q.y, 3.0)), 1.0); }" })); glow.position.set(-1.9 * u, 18.35 * u, 6.7 * u); glow.renderOrder = 3; g.add(glow);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(10.8 * u, 20.6 * u), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: "varying vec2 q; varying vec3 vE; void main() { q = uv; vec4 w = modelMatrix * vec4(position, 1.0); vE = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }", fragmentShader: "varying vec2 q; varying vec3 vE; void main() { float x = q.x + q.y * 0.5 + normalize(vE).x * 0.6, s = smoothstep(0.06, 0.0, abs(x - 0.95)) + smoothstep(0.02, 0.0, abs(x - 1.1)) * 0.7; gl_FragColor = vec4(vec3(0.85, 0.93, 1.0), 0.03 + s * 0.1); }" })); glass.position.set(-1.9 * u, 18.35 * u, 7 * u); glass.renderOrder = 7; g.add(glass);
    const line = (w: number, h: number, x: number, y: number) => new THREE.PlaneGeometry(w, h).translate(x, y, 0), box = new THREE.BufferGeometry(), parts = [line(0.112, 0.006, 0, 0.115), line(0.112, 0.006, 0, -0.115), line(0.006, 0.23, 0.056, 0), line(0.006, 0.23, -0.056, 0)], pos: number[] = [], idx: number[] = []; parts.forEach((q, i) => { pos.push(...(q.getAttribute("position").array as Float32Array)); idx.push(...[0, 2, 1, 2, 3, 1].map((n) => n + i * 4)); }); box.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); box.setIndex(idx); this.frame = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: 0xffd257, transparent: true, depthTest: false })); this.frame.renderOrder = 9; this.frame.visible = false; g.add(this.frame);
    this.flap = new THREE.Mesh(new THREE.PlaneGeometry(10.2 * u, 3.8 * u).translate(0, -1.9 * u, 0), new THREE.MeshBasicMaterial({ color: 0x0c0f14, transparent: true, opacity: 0.55, side: THREE.DoubleSide })); this.flap.position.set(-1.9 * u, 6.8 * u, 6.8 * u); this.flap.renderOrder = 7; g.add(this.flap); this.shelves.sort((a, b) => a.row - b.row); this.pick = 14;
  }
  /** 꼭지 밑에 컵을 놓고 물을 받는다. */
  pour(hot: boolean): void { if (this.stage) return; this.stage = 1; this.t = 0; this.fill = 0; this.hot = hot; this.tap.set(this.at.x + (hot ? 0.069 : -0.069) * BIG, 0.755 * BIG, this.at.z + 0.083 * BIG); this.cup.visible = true; (this.brew.uniforms.uC.value as THREE.Vector3).set(0.52, 0.76, 0.9); this.onSound("cup", this.tap); }
  /** 다 받은 컵을 든다. */
  take(): Sip | null { if (this.stage !== 3) return null; this.stage = 0; this.cup.visible = this.inCup.visible = false; return { item: "cup", left: 1, hot: this.hot, open: true }; }
  /** 자판기 앞의 눈. 떨어진 뒤에는 투출구를 내려다본다. */
  eye(): { p: THREE.Vector3; yaw: number; pitch: number } { const low = this.phase === "fall" || this.phase === "ready" || this.taking, f = V(Math.sin(this.vf), 0, Math.cos(this.vf)), r = V(Math.cos(this.vf), 0, -Math.sin(this.vf)); return { p: this.V0.clone().addScaledVector(f, low ? 1.25 : 1.36).addScaledVector(r, low ? -0.1 : -0.03).add(V(0, low ? 1.1 : 1.24, 0)), yaw: this.vf, pitch: low ? -0.62 : -0.07 }; }
  /** 카드 단말기의 자리. */
  get reader(): THREE.Vector3 { return this.place(5.8, 22.35, 7.95); }
  private place(x: number, y: number, z: number): THREE.Vector3 { return new THREE.Vector3(x / 16, y / 16, z / 16).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.vf).add(this.V0); }
  /** 집어 들 것의 모습 (세계의 행렬, 바닥 가운데가 원점). */
  target(): THREE.Matrix4 { const m = this.stage === 3 ? this.cup : this.falling!.m; m.updateWorldMatrix(true, false); return m.matrixWorld.clone(); }
  /** 고르는 칸을 옮긴다 (칸 단위). */
  move(dx: number, dy: number): void { if (this.phase !== "idle") return; const c = clamp((this.pick % 6) + dx, 0, 5), r = clamp(Math.floor(this.pick / 6) + dy, 0, 4); this.pick = r * 6 + c; }
  get chosen(): (typeof DRINKS)[0] { return DRINKS.find((d) => d.id === this.shelves[this.pick].ids)!; }
  buy(): boolean { if (this.phase !== "idle") return false; this.phase = "card"; this.vt = 0; this.item = this.chosen.id; return true; }
  grab(): Sip | null { if (this.phase !== "ready" || !this.falling) return null; this.falling.m.parent?.remove(this.falling.m); this.falling = null; this.phase = "idle"; return { item: `drink_${this.item}`, left: 1, hot: false, open: false }; }
  update(dt: number, on: boolean): void {
    if (!this.ready) return; const T = (this.water.uniforms.uT.value += dt); this.flow.uniforms.uT.value = this.brew.uniforms.uT.value = T; const tm = this.top.material as THREE.ShaderMaterial; tm.uniforms.uT.value = T;
    // ---- 정수기
    const pouring = this.stage === 2; if (this.stage) this.t += dt;
    if (this.stage === 1) { const k = ease(clamp(this.t / 0.55)); this.cup.position.set(this.at.x - 0.235 * BIG + (this.tap.x - this.at.x + 0.235 * BIG) * k, 0.55 + (TRAY - 0.55) * clamp(k * 1.6) + Math.sin(k * Math.PI) * 0.03, this.tap.z + 0.09 * Math.sin(k * Math.PI)); if (this.t > 0.7) { this.stage = 2; this.t = 0; this.onSound("pour", this.tap); } }
    if (pouring) { this.fill = clamp((this.t - 0.12) / 2.3); this.glug -= dt; if (this.glug <= 0) { this.glug = 0.5 + Math.random() * 0.4; this.onSound("glug", this.at); } if (this.t > 2.5) { this.stage = 3; this.t = 0; } }
    this.level = damp(this.level, LEVEL0 - (this.stage >= 2 ? 0.012 * this.fill : 0), 2, dt); const st = this.water.uniforms.uStir; st.value = damp(st.value, pouring ? 1 : 0, pouring ? 6 : 1.4, dt); tm.uniforms.uStir.value = st.value; this.water.uniforms.uLevel.value = this.level; this.top.position.y = this.level; this.top.scale.setScalar(0.1335); this.top.position.y += Math.sin(T * 9) * 0.0008 * st.value;
    const cy = TRAY, h = 0.006 + 0.058 * this.fill; if (this.stage >= 2) { this.inCup.visible = this.fill > 0.02; this.inCup.position.set(this.tap.x, cy + h, this.tap.z); this.inCup.scale.setScalar(CUP_R(h) * 0.99); this.brew.uniforms.uStir.value = pouring ? 0.35 : damp(this.brew.uniforms.uStir.value, 0, 3, dt); this.cup.position.set(this.tap.x, cy, this.tap.z); if (this.hot && Math.random() < dt * 7) this.onSteam(V(this.tap.x, cy + 0.1, this.tap.z)); }
    this.stream.visible = pouring || (this.stage === 3 && this.t < 0.12); if (this.stream.visible) { const a = pouring ? clamp(this.t / 0.1) : 1, L = this.tap.y - cy - h, cut = pouring ? 0 : this.t / 0.12; this.stream.position.set(this.tap.x, this.tap.y - L * cut, this.tap.z); this.stream.scale.set(1 + Math.sin(T * 30) * 0.06, Math.max(0.001, L * a * (1 - cut)), 1 + Math.cos(T * 27) * 0.06); }
    // ---- 자판기
    const u = 1 / 16; this.frame.visible = on && this.phase === "idle" && !this.taking; const q = this.shelves[this.pick], fp = q.front.position, kind = SIZE[this.chosen.kind]; this.frame.position.set(fp.x, fp.y + 0.11, 4.75 * u); (this.frame.material as THREE.MeshBasicMaterial).opacity = 0.75 + Math.sin(T * 6) * 0.25;
    if (this.phase === "card" || this.phase === "push") this.vt += dt;
    if (this.phase === "card") { if (this.vt - dt < 0.62 && this.vt >= 0.62) this.onSound("beep", this.V0.clone().add(V(0, 1.3, 0))); if (this.vt > 1.15) { this.phase = "push"; this.vt = 0; this.onSound("motor", this.V0.clone().add(V(0, 1.2, 0))); } }
    if (this.phase === "push") { const k = clamp(this.vt / 1.1); this.coil = k; q.front.position.z = 3.7 * u + 1.98 * u * k; if (k >= 1) { const m = q.front.clone(); q.front.parent!.add(m); this.falling = { m, v: 0, p: m.position.clone(), w: 0 }; q.front.position.z = 3.7 * u - 0.097; this.phase = "fall"; this.vt = 0; } }
    else if (q && fp.z < 3.7 * u) fp.z = Math.min(3.7 * u, fp.z + dt * 0.16);
    if (this.phase === "fall" && this.falling) { const f = this.falling, g = 3.12 * u + kind.r * 0.01; f.v -= 9.8 * dt; f.m.position.y += f.v * dt; f.m.position.z = damp(f.m.position.z, 5.66 * u, 9, dt); if (f.m.position.y < g) { f.m.position.y = g; if (f.v < -0.7) { this.onSound("thunk", this.V0.clone().add(V(0, 0.3, 0))); f.v *= -0.2; } else { this.phase = "ready"; this.vt = 0; } } const low = f.m.position.y < 6.6 * u; f.m.rotation.z = damp(f.m.rotation.z, low ? Math.PI / 2 : 0.12, low ? 13 : 4, dt); f.m.rotation.y = damp(f.m.rotation.y, 0, 5, dt); if (low) f.m.position.x = damp(f.m.position.x, -1.4 * u + kind.h * 0.005, 6, dt); }
    this.flap.rotation.x = damp(this.flap.rotation.x, this.phase === "ready" ? -1.1 : 0, 8, dt);
  }
  dispose(): void { this.root.removeFromParent(); }
}
