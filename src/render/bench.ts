// 장비 창의 작업대: 고른 총이나 사람을 실시간으로 그린다. 부품은 총 모델에 든 진짜 부품을 움직여 끼우고 뺀다.
// 게임과 같은 화면(canvas)의 가운데 자리에 그리고, 창이 열려 있는 동안만 돈다.
import * as THREE from "three";
import { JOINTS, WEAR } from "../art/model/people";
import { GUNS, like, THROWS, type AmmoId, type GunId, type ThrowId, type VestId } from "../sim/arms";
import { hidden, MAINS, SLOTS, type Parts, type Slot, SIDES } from "../sim/parts";
import type { Actor } from "../sim/world";
import { modelMaterial, shared } from "./material";
import { geometry, loadModel, textureOf, type Model } from "./models";
import { BOX } from "./fit";
import { Rig } from "./pose";
import { visorPane, goggle, wears, type Worn } from "./wear";

export type Place = Slot | "ammo";
export interface Man { name: string; model: string; vest: VestId; helmet: boolean; nvg: boolean; mask: boolean; face?: boolean; flir?: boolean; main: GunId; bangs: number }
export type Show = { k: "gun"; id: GunId; parts: Parts; ammo: AmmoId | null } | { k: "man"; man: Man; look: "all" | "body" | "head" } | { k: "bangs"; l: ThrowId[] };
interface Prop { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; names: string[]; box: Map<string, THREE.Box3>; B: THREE.Matrix4[] }
/** 끼우거나 빼는 한 동작. out은 빠지는 뼈, in은 들어오는 뼈. */
interface Move { slot: Place; t: number; out: string[]; in: string[]; rung: boolean }
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), OUT = 0.24, IN = 0.42, ZERO = new THREE.Matrix4().makeScale(0, 0, 0), SPIN = Math.PI / 2;
const ease = (k: number) => 1 - (1 - k) ** 3, clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), damp = (a: number, b: number, r: number, dt: number) => a + (b - a) * (1 - Math.exp(-r * dt));
/** 자리마다 부품이 오가는 길 (cm). 소음기는 총구 앞에서 돌려 끼운다. */
const PATH: Record<Place, [number, number, number]> = { rail: [0, 10, -5], optic: [0, 11, 3], muzzle: [0, 0, -17], grip: [0, -12, 0], light: [0, 0, -14], laser: [0, 8, -7], shells: [-9, 0, 0], mag: [0, -17, 1.5], stock: [0, 0, 15], ammo: [0, -17, 1.5] };
/** 옆이 아니라 앞을 보여 주는 도구와 그 각도. */
const FLAT = new Map<string, number>([["batshield", Math.PI - 0.5], ["bunker", Math.PI - 0.5], ["charge", -0.4], ["slugs", -0.35], ["robot", Math.PI - 0.7], ["medkit", 0.5], ["climb_fold", 0.45]]);
const mags = BOX;

export class Bench {
  open = false; /** 끼워지는 순간의 소리 */ onSound: (k: "fit" | "screw" | "strap" | "click") => void = () => {}; /** 다 찍힌 사진 */ onShot: (key: string, url: string) => void = () => {};
  readonly cam = new THREE.PerspectiveCamera(20, 1, 0.05, 40); private sc = new THREE.Scene(); private back: THREE.Mesh; private props = new Map<string, Prop>(); private vol: THREE.Data3DTexture;
  private what: Show | null = null; private yaw = SPIN - 0.3; private pitch = 0.12; private yawT = SPIN - 0.3; private pitchT = 0.12; private zoom = 1; private zoomT = 1; private at = V(); private atT = V(); private place: Place | null = null; private far = 1; private fresh = true; private kick = 0; private vk = 0; private t = 0;
  private moves: Move[] = []; private ghost: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; bones: string[]; hide: string[]; slot: Place } | null = null; private rig = new Rig(); private posed = ""; private worn = new Map<string, number>(); private flip = 1; private bangK = [0, 0, 0, 0]; private bangId: (ThrowId | null)[] = [null, null, null, null]; private face = 0; private round: { id: AmmoId | null; k: number; next: AmmoId | null } = { id: null, k: 0, next: null };
  private rt: THREE.WebGLRenderTarget | null = null; private shots = new Map<string, string>(); private queue: { key: string; draw: () => boolean }[] = []; private area = { x: 0, y: 0, w: 1, h: 1 };

  constructor(private gl: THREE.WebGLRenderer, private actor: () => Actor) {
    this.back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uA: { value: 1 } }, vertexShader: "varying vec2 p; void main(){ p = position.xy; gl_Position = vec4(position.xy, 1., 1.); }", fragmentShader: "varying vec2 p; uniform float uA; void main(){ vec2 q = vec2(p.x * uA, p.y + 0.1); float d = length(q); float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5) / 255.; gl_FragColor = vec4(mix(vec3(0.125, 0.165, 0.21), vec3(0.043, 0.063, 0.086), smoothstep(0.05, 1.35, d)) + n, 1.); }" })); this.back.frustumCulled = false; this.back.renderOrder = -10; this.sc.add(this.back);
    // 작업대의 빛: 위가 밝고 아래가 어두운 방 하나. 어느 맵에서 열어도 같다
    const px = new Uint8Array(2 * 2 * 2 * 4); for (let i = 0; i < 8; i++) px.set(i >> 2 ? [62, 122, 60, 255] : [66, 78, 84, 255], i * 4); // 차례는 (x, z, y)
    this.vol = new THREE.Data3DTexture(px as unknown as Uint8Array<ArrayBuffer>, 2, 2, 2); this.vol.format = THREE.RGBAFormat; this.vol.type = THREE.UnsignedByteType; this.vol.minFilter = this.vol.magFilter = THREE.LinearFilter; this.vol.unpackAlignment = 1; this.vol.needsUpdate = true;
  }
  /** 쓰는 모델을 미리 읽는다. */
  async load(): Promise<void> { await Promise.all([...MAINS, ...SIDES, "taser7", "spray", "bola", "breach", "strongarm", "hawk", "baton", "flashbang", "rounds", "batshield", "bunker", "halligan", "ram", "pickset", "charge", "slugs", "robot", "medkit", "camkit", "climb_fold", "lemur", "comtac", "pvs31", "officer", "officer_b", "officer_c"].map((n) => this.prop(n))); for (const q of Object.values(THROWS)) for (let i = 0; i < 4; i++) await this.prop(q.model, i ? `${q.model}${i}` : q.model); await this.prop("c50"); }
  private async prop(name: string, key = name): Promise<void> {
    const m: Model = await loadModel(name), man = name.startsWith("officer"), mat = modelMaterial(textureOf(m), m.bones.length, { rim: man ? 0.3 : 0.12, shine: true }), mesh = new THREE.Mesh(geometry(m), mat), box = new Map<string, THREE.Box3>(); mesh.frustumCulled = false; mesh.visible = false; this.sc.add(mesh);
    m.bones.forEach((b) => box.set(b.name, new THREE.Box3())); const p = V(); for (const i of m.idx) box.get(m.bones[m.bone[i]].name)!.expandByPoint(p.fromArray(m.pos, i * 3)); this.props.set(key, { mesh, mat, names: m.bones.map((b) => b.name), box, B: mat.uniforms.uB.value as THREE.Matrix4[] });
  }
  /** 뼈 여럿을 감싸는 상자. */
  private bounds(p: Prop, bones: string[]): THREE.Box3 { const o = new THREE.Box3(); for (const b of bones) { const q = p.box.get(b); if (q && !q.isEmpty()) o.union(q); } return o; }

  // ---- 무엇을 보여 줄 것인가
  show(s: Show): void {
    const was = this.what; this.what = s; this.unpreview();
    if (s.k === "gun") {
      if (was?.k !== "gun" || was.id !== s.id) { this.moves.length = 0; this.round = { id: s.ammo, k: 0, next: s.ammo }; this.fresh = true; this.view(null, was?.k !== "gun"); if (was) this.vk = 0.5; return; }
      for (const d of SLOTS[s.id] ?? []) if ((was.parts[d.slot] ?? "") !== (s.parts[d.slot] ?? "")) this.swap(d.slot, this.bones(s.id, d.slot, was.parts), this.bones(s.id, d.slot, s.parts));
      if (was.ammo !== s.ammo) { this.moves = this.moves.filter((m) => m.slot !== "ammo"); this.moves.push({ slot: "ammo", t: 0, out: ["mag"], in: ["mag"], rung: false }); this.round.next = s.ammo; }
      if (!this.place) this.atT.copy(this.whole(s).getCenter(V()));
    } else if (s.k === "man") {
      if (was?.k !== "man" || was.man.name !== s.man.name) { this.worn.clear(); this.flip = (s.man.nvg || s.man.flir) && s.man.helmet ? 1 : 0; this.posed = ""; if (was?.k !== "man") this.fresh = true; this.view(null, was?.k !== "man"); } if (was?.k !== "man" || was.look !== s.look) this.aim();
    } else { this.atT.x = (Math.max(1, s.k === "bangs" ? s.l.length : 1) - 4) * 0.0425; if (was?.k !== "bangs") { this.bangK = [0, 1, 2, 3].map((i) => (i < s.l.length ? 1 : 0)); this.bangId = [0, 1, 2, 3].map((i) => s.l[i] ?? null); this.fresh = true; this.view(null, true); } }
  }
  /** 달린 것까지 감싸는 상자. 화면에 다 들어오게 물러날 때 쓴다. */
  private whole(s: Extract<Show, { k: "gun" }>): THREE.Box3 { const p = this.props.get(s.id)!, off = hidden(s.id, s.parts); return this.bounds(p, p.names.filter((n) => !off.has(n) && !n.startsWith("shell"))); }
  private bones(id: GunId, slot: Slot, p: Parts): string[] { const d = SLOTS[id]!.find((q) => q.slot === slot)!, k = p[slot]; return ((k && d.list[k]) || d.none).bones; }
  private swap(slot: Place, a: string[], b: string[]): void { this.moves = this.moves.filter((m) => m.slot !== slot); const out = a.filter((q) => !b.includes(q)); this.moves.push({ slot, t: out.length ? 0 : OUT, out, in: b.filter((q) => !a.includes(q)), rung: false }); }
  /** 자리를 가까이 본다. null이면 전체. */
  view(place: Place | null, now = false): void { this.place = place; this.aim(); if (now) { this.yaw = this.yawT - 0.5; this.pitch = this.pitchT; this.zoom = this.zoomT * 0.9; this.at.copy(this.atT); } }
  /** 그 자리의 가운데 (총의 좌표). 비어 있으면 달릴 수 있는 것의 자리. */
  private anchor(id: GunId, slot: Place): THREE.Vector3 {
    const p = this.props.get(id)!; if (slot === "ammo") return this.bounds(p, GUNS[id as GunId]?.single ? [p.names.includes("pump") ? "pump" : "lifter"] : ["mag"]).getCenter(V());
    const d = SLOTS[id]!.find((q) => q.slot === slot)!, l = Object.values(d.list).flatMap((q) => q.bones).filter((b) => b !== "irDn" && b !== "mount"); return this.bounds(p, l).getCenter(V());
  }
  private aim(): void {
    const s = this.what; if (!s) return;
    if (s.k === "gun") {
      const all = this.whole(s).getCenter(V()); if (!this.place) { this.atT.copy(all); this.yawT = FLAT.get(s.id) ?? SPIN - 0.3; this.pitchT = s.id === ("robot" as GunId) ? 0.42 : 0.13; this.zoomT = 1; return; }
      const a = this.anchor(s.id, this.place), right = a.x > 0.008, Y: Record<Place, [number, number, number]> = { rail: [1.3, 0.3, 1.7], optic: [0.86, 0.3, 2.5], muzzle: [2.05, 0.14, 2.5], grip: [1.75, -0.22, 2.4], light: [2, 0.12, 2.5], mag: [1.42, 0.04, 1.6], stock: [1.3, 0.16, 1.9], laser: [1.95, 0.42, 2.5], shells: [1.5, 0.14, 2.4], ammo: [1.42, 0.04, 1.5] }, [y, p, z] = Y[this.place]; this.atT.copy(a).lerp(all, this.place === "ammo" ? 0.35 : 0.12); this.yawT = right ? -y : y; this.pitchT = p; this.zoomT = z * (SIDES.includes(s.id) ? 0.62 : 1);
    } else if (s.k === "man") { const L = s.look; this.atT.set(0, L === "head" ? 1.72 : L === "body" ? 1.34 : 0.95, 0); this.yawT = Math.PI - 0.5; this.pitchT = L === "head" ? 0.02 : 0.06; this.zoomT = L === "head" ? 2.5 : L === "body" ? 1.45 : 1; }
    else { this.atT.set((Math.max(1, s.k === "bangs" ? s.l.length : 1) - 4) * 0.0425, 0.012, 0); this.yawT = 0.5; this.pitchT = 0.22; this.zoomT = 1; }
  }
  drag(dx: number, dy: number): void { this.yawT += dx * 0.008; this.pitchT = clamp(this.pitchT + dy * 0.006, -0.9, 1.1); }
  wheel(d: number): void { this.zoomT = clamp(this.zoomT * Math.exp(-d * 0.0012), 0.7, 5); }
  /** 끼우기 전에 반투명하게 얹어 본다. */
  preview(slot: Slot, key: string): void {
    const s = this.what; if (s?.k !== "gun") return; this.unpreview(); const p = this.props.get(s.id)!, cur = this.bones(s.id, slot, s.parts), want = this.bones(s.id, slot, { [slot]: key }), bones = want.filter((b) => !cur.includes(b)); if (!bones.length) return;
    const mat = p.mat.clone(); mat.uniforms.uB = { value: p.B.map(() => ZERO.clone()) }; mat.uniforms.tMap = p.mat.uniforms.tMap; for (const [k, u] of Object.entries(shared)) mat.uniforms[k] = u; mat.uniforms.uTint = { value: new THREE.Vector4(0.42, 0.72, 1, 0.45) }; mat.transparent = true; mat.blending = THREE.CustomBlending; mat.blendSrc = THREE.ConstantAlphaFactor; mat.blendDst = THREE.OneMinusConstantAlphaFactor; mat.blendAlpha = 0.62;
    const mesh = new THREE.Mesh(p.mesh.geometry, mat); mesh.frustumCulled = false; this.sc.add(mesh); this.ghost = { mesh, mat, bones, hide: cur.filter((b) => !want.includes(b)), slot };
  }
  unpreview(): void { if (!this.ghost) return; this.sc.remove(this.ghost.mesh); this.ghost.mat.dispose(); this.ghost = null; }

  // ---- 한 장면
  /** el은 가운데 빈자리의 네모 (CSS 점). */
  frame(dt: number, r: { x: number; y: number; w: number; h: number }): void {
    this.t += dt; this.area = r; const s = this.what, gl = this.gl, k = dt; if (!s || r.w < 8 || r.h < 8) return; for (const p of this.props.values()) p.mesh.visible = false; if (this.face3) this.face3.visible = false;
    this.yaw += Math.atan2(Math.sin(this.yawT - this.yaw), Math.cos(this.yawT - this.yaw)) * (1 - Math.exp(-9 * k)); this.pitch = damp(this.pitch, this.pitchT, 9, k); this.zoom = damp(this.zoom, this.zoomT, 8, k); this.at.lerp(this.atT, 1 - Math.exp(-8 * k)); this.vk += (-this.kick * 260 - this.vk * 17) * Math.min(k, 0.033); this.kick += this.vk * Math.min(k, 0.033);
    const aspect = r.w / r.h, half = Math.tan((this.cam.fov * Math.PI) / 360); this.cam.aspect = aspect; let dist = 1;
    if (s.k === "gun") { const b = this.whole(s), L = Math.max(b.max.z - b.min.z, FLAT.has(s.id) ? b.max.x - b.min.x : 0), H = b.max.y - b.min.y; dist = Math.max((L * 0.6) / (half * aspect), (H * 1.2) / half, 0.5); this.drawGun(s, this.pose(), dt); }
    else if (s.k === "man") { dist = Math.max(1.1 / half, 0.62 / (half * aspect)); this.drawMan(s.man, dt); } else { dist = Math.max(0.14 / half, 0.24 / (half * aspect)); this.drawBangs(s.l, dt); }
    this.far = this.fresh ? dist : damp(this.far, dist, 6, dt); this.fresh = false; dist = this.far; this.cam.position.set(0, 0, dist / this.zoom); this.cam.rotation.set(0, 0, 0); this.cam.near = 0.02; this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(true); (this.back.material as THREE.ShaderMaterial).uniforms.uA.value = aspect;
    this.studio(dist / this.zoom, () => { const H = gl.domElement.clientHeight || innerHeight; gl.setRenderTarget(null); gl.setViewport(0, 0, gl.domElement.clientWidth || innerWidth, H); gl.setClearColor(0x0b1016, 1); gl.clear(); gl.setScissorTest(true); gl.setScissor(r.x, H - r.y - r.h, r.w, r.h); gl.setViewport(r.x, H - r.y - r.h, r.w, r.h); gl.render(this.sc, this.cam); gl.setScissorTest(false); gl.setViewport(0, 0, gl.domElement.clientWidth || innerWidth, H); gl.setClearColor(0x05070c, 1); });
    for (let i = 0; i < 2 && this.queue.length; i++) { const q = this.queue[0]; if (!q.draw()) break; this.queue.shift(); }
  }
  /** 돌려 놓은 자세: 보는 점이 가운데에 온다. 끼울 때 살짝 눌렸다 돌아온다. */
  private pose(): THREE.Matrix4 { const sway = Math.sin(this.t * 0.6) * 0.012; return new THREE.Matrix4().makeRotationX(this.pitch + sway * 0.4).multiply(new THREE.Matrix4().makeRotationY(this.yaw + sway)).multiply(new THREE.Matrix4().makeTranslation(-this.at.x, -this.at.y - this.kick * 0.02, -this.at.z)); }
  /** 빛과 방을 작업대의 것으로 바꿔 그리고 되돌린다. */
  private studio(d: number, f: () => void): void {
    const S = shared, keep = { v: S.tVol.value, o: S.uVolO.value.clone(), s: S.uVolS.value.clone(), nv: S.uNv.value.x, fog: S.uFog.value.w, expo: S.uExpo.value, dim: S.uDimK.value, pow: S.uPower.value, n: S.uSpotN.value, f: S.uFlashN.value };
    S.tVol.value = this.vol; S.uVolO.value.set(-2, -0.75, -2); S.uVolS.value.set(0.25, 1 / 1.5, 0.25); S.uNv.value.x = 0; S.uFog.value.w = 0; S.uExpo.value = 1.75; S.uDimK.value = 0; S.uPower.value = 1; S.uFlashN.value = 0; S.uSpotN.value = 3;
    const spot = (i: number, x: number, y: number, z: number, k: number, r: number, g: number, b: number) => { const p = V(x, y, z).multiplyScalar(d), n = p.clone().negate().normalize(); S.uSpotP.value[i].set(p.x, p.y, p.z, 60); S.uSpotD.value[i].set(n.x, n.y, n.z, 0.3); S.uSpotC.value[i].setRGB(r * k, g * k, b * k); };
    spot(0, -0.7, 0.9, 0.9, 1.7, 1, 0.95, 0.87); spot(1, 0.9, 0.35, -0.75, 0.9, 0.62, 0.8, 1); spot(2, 0.5, -0.3, 1, 0.28, 0.8, 0.9, 1); // 앞 왼쪽 위의 큰 등, 뒤에서 테두리를 밝히는 푸른 등, 아래 그늘을 푸는 등
    try { f(); } finally { S.tVol.value = keep.v; S.uVolO.value.copy(keep.o); S.uVolS.value.copy(keep.s); S.uNv.value.x = keep.nv; S.uFog.value.w = keep.fog; S.uExpo.value = keep.expo; S.uDimK.value = keep.dim; S.uPower.value = keep.pow; S.uSpotN.value = keep.n; S.uFlashN.value = keep.f; for (let i = 0; i < 3; i++) S.uSpotP.value[i].set(0, -99, 0, 0); S.uSpotN.value = 0; }
  }
  /** 부품이 자리에서 얼마나 떨어졌는가. u가 1이면 멀리, 0이면 끼워졌다. */
  private slide(p: Prop, id: GunId, slot: Place, bones: string[], u: number): THREE.Matrix4 {
    const [x, y0, z] = PATH[slot], y = slot === "ammo" && GUNS[id]?.clip ? 12 : y0 /* 클립은 위로 드나든다 */, a = this.bounds(p, bones).getCenter(V()), side = slot === "light" && Math.abs(a.x) > 0.008 ? Math.sign(a.x) * 7 : 0, M = new THREE.Matrix4();
    if (slot === "muzzle") { const w = clamp((u - 0.16) / 0.84), n = clamp(u / 0.16); M.makeTranslation(0, 0, (z * w - 2.2 * n) * 0.01); M.multiply(new THREE.Matrix4().makeTranslation(a.x, a.y, 0)).multiply(new THREE.Matrix4().makeRotationZ(n * 5.5)).multiply(new THREE.Matrix4().makeTranslation(-a.x, -a.y, 0)); } else if (slot === "light" || slot === "optic" || slot === "laser") { const w = clamp((u - 0.3) / 0.7), n = clamp(u / 0.3); M.makeTranslation((x + side * w) * 0.01, y * w * 0.01, ((slot === "optic" ? z : z * 0.55) * w + (slot === "optic" ? 1.2 : -2.5) * n) * 0.01); } // 레일 위에 얹은 뒤 끝까지 민다
    else M.makeTranslation(x * u * 0.01, y * u * 0.01, z * u * 0.01);
    const k = clamp((1 - u) / 0.12); if (k < 1) M.multiply(new THREE.Matrix4().makeTranslation(a.x, a.y, a.z)).multiply(new THREE.Matrix4().makeScale(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(-a.x, -a.y, -a.z)); void id; return M;
  }
  private drawGun(s: Extract<Show, { k: "gun" }>, P: THREE.Matrix4, dt: number): void {
    const p = this.props.get(s.id)!, off = hidden(s.id, s.parts), at = new Map<string, THREE.Matrix4>(), gone = new Set<string>(); p.mesh.visible = true;
    for (const m of this.moves) {
      const was = m.t; m.t += dt; const leaving = m.t < OUT, u = leaving ? (m.t / OUT) ** 2 : 1 - ease(clamp((m.t - OUT) / IN)), l = m.slot === "ammo" ? p.names.filter((n) => mags.test(n) && !off.has(n)) : leaving ? m.out : m.in; if (was < 0.03 && m.out.length && m.slot !== "ammo" && !m.rung && was === 0) this.onSound("click"); if (m.slot === "ammo" && leaving && was === 0) this.onSound("click");
      if (l.length) { const M = this.slide(p, s.id, m.slot, l, u); for (const b of l) at.set(b, M); } if (leaving) for (const b of m.in) if (m.slot !== "ammo") gone.add(b); if (!leaving && m.slot === "ammo") this.round.id = this.round.next;
      if (!m.rung && m.t > OUT + IN * (m.slot === "muzzle" ? 0.36 : 0.5)) { m.rung = true; if (m.in.length || m.slot === "ammo") { this.onSound(m.slot === "muzzle" ? "screw" : "fit"); this.vk += 1.1; } }
    }
    this.moves = this.moves.filter((m) => m.t < OUT + IN); const G = this.ghost; p.names.forEach((n, i) => { const M = at.get(n), hide = (off.has(n) && !M) || gone.has(n) || n.startsWith("shell") || G?.hide.includes(n); if (hide) p.B[i].copy(ZERO); else if (M) p.B[i].multiplyMatrices(P, M); else p.B[i].copy(P); });
    if (G) { const B = G.mat.uniforms.uB.value as THREE.Matrix4[], lift = this.slide(p, s.id, G.slot, G.bones, 0.02 + 0.02 * Math.sin(this.t * 4)); p.names.forEach((n, i) => (G.bones.includes(n) ? B[i].multiplyMatrices(P, G.slot === "muzzle" ? new THREE.Matrix4() : lift) : B[i].copy(ZERO))); G.mesh.visible = true; }
    // 고른 탄은 탄창 옆에 크게 띄운다
    this.round.k = damp(this.round.k, this.place === "ammo" ? 1 : 0, 9, dt); const R = this.props.get("rounds")!; if (this.round.id && this.round.k > 0.01) { R.mesh.visible = true; this.oneRound(R, this.round.id, new THREE.Matrix4().makeTranslation(-0.17 * (1.5 / this.zoom), -0.075, 0.1).multiply(new THREE.Matrix4().makeRotationZ(-0.28)).multiply(new THREE.Matrix4().makeRotationY(this.t * 0.7)), (this.round.id.startsWith("40") ? 0.24 : 0.42) * this.round.k); }
  }
  private oneRound(R: Prop, id: AmmoId, M: THREE.Matrix4, k: number): void { const c = this.bounds(R, [id]).getCenter(V()); R.names.forEach((n, i) => (n === id ? R.B[i].copy(M).multiply(new THREE.Matrix4().makeScale(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z)) : R.B[i].copy(ZERO))); }
  private face3: ReturnType<typeof visorPane> | null = null;
  private stand(m: Man): Actor { return { ...this.actor(), x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, yaw: 0, pitch: 0, pose: "stand", hp: 100, vx: 0, vz: 0, lean: 0, crouch: 0, seat: null, climb: null, rag: null, reload: 0, swap: 0, swing: -1, pain: 0, stun: 0, aiming: false, run: false, ads: 0, pt: 0, kickP: 0, hit: 0, dist: 0, blind: 0, tool: "", grab: -1, held: -1, hands: 0, size: m.model === "officer_c" ? 0.96 : 1, order: undefined } as unknown as Actor; }
  private drawMan(m: Man, dt: number): void {
    const p = this.props.get(m.model)!, n = JOINTS.length, o: Worn = { vest: m.vest, helmet: m.helmet, face: m.face, main: m.main, bangs: m.bangs }, a = this.stand(m), first = !this.posed; if (first) { this.rig = new Rig(); for (let i = 0; i < 50; i++) this.rig.update(a, 0, 0, 0, 1, 0.05, null); this.posed = m.name; } this.rig.update(a, 0, 0, 0, this.t, dt, null); // 총을 들리면 가슴을 가린다
    const P = this.pose(); p.mesh.visible = true; JOINTS.forEach((_, i) => p.B[i].multiplyMatrices(P, this.rig.mats[i])); let rang = false;
    WEAR.forEach((w, i) => { // 1이면 입었고 0이면 벗었다. 조끼와 헬멧은 위에서, 주머니는 앞에서 온다
      const on = wears(w.name, o), hair = w.name === "hair", was = this.worn.get(w.name) ?? (on ? 1 : 0), q = first ? (on ? 1 : 0) : hair || w.name === "bare" ? ((this.worn.get(hair ? "helm" : "vest") ?? 0) > 0.55 || (hair ? m.helmet : m.vest !== "none") ? 0 : 1) : clamp(was + (on ? dt / 0.45 : -dt / 0.3)); this.worn.set(w.name, q); if (on && !hair && w.name !== "bare" && was < 0.8 && q >= 0.8) rang = true; if (q <= 0) { p.B[n + i].copy(ZERO); return; }
      const u = 1 - (on ? ease(q) : Math.sqrt(q)), U = 1 / 16, big = w.name === "plate" || w.name === "soft" || w.name === "helm" || w.name === "visor", d = big ? V(0, (w.name === "helm" ? 7 : w.name === "visor" ? 4 : 13) * u, 0) : w.name.startsWith("bang") ? V(0, -1 * u, 5 * u) : V(0, 0, -6 * u), k = clamp(q / 0.15), c = p.box.get(w.name)!.getCenter(V()), H = p.B[JOINTS.findIndex((j) => j.name === w.parent)]; p.B[n + i].copy(H).multiply(new THREE.Matrix4().makeTranslation(d.x * U + c.x, d.y * U + c.y, d.z * U + c.z)).multiply(new THREE.Matrix4().makeScale(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
    }); this.worn.set("vest", Math.max(this.worn.get("plate") ?? 0, this.worn.get("soft") ?? 0)); if (rang) this.onSound("strap");
    const f = this.props.get("c50")!, had = this.face; this.face = first ? (m.mask ? 1 : 0) : clamp(this.face + (m.mask ? dt / 0.45 : -dt / 0.3)); if (m.mask && had < 0.8 && this.face >= 0.8) this.onSound("strap"); if (this.face > 0) { f.mesh.visible = true; const u = 1 - (m.mask ? ease(this.face) : Math.sqrt(this.face)), k = clamp(this.face / 0.15), c = f.box.get("body")!.getCenter(V()); for (const b of f.B) b.copy(p.B[JOINTS.findIndex((j) => j.name === "head")]).multiply(new THREE.Matrix4().makeTranslation(c.x, c.y - u * 0.1, c.z - u * 0.35)).multiply(new THREE.Matrix4().makeScale(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z)); }
    if (m.face || (this.worn.get("visor") ?? 0) > 0.5) { if (!this.face3) this.sc.add((this.face3 = visorPane())); this.face3.visible = true; this.face3.matrix.copy(p.B[n + WEAR.findIndex((w) => w.name === "visor")]); this.face3.matrixWorldNeedsUpdate = true; }
    const v = this.props.get(m.flir ? "breach" : "pvs31")!, was = this.flip; this.flip = damp(this.flip, (m.nvg || m.flir) && m.helmet ? 1 : 0, 8, dt); if ((m.nvg || m.flir) && m.helmet && was < 0.6 && this.flip >= 0.6) this.onSound("fit"); if (this.flip > 0.02) { v.mesh.visible = true; goggle(v.B, p.B[JOINTS.findIndex((j) => j.name === "head")], clamp(this.flip * 1.6 - 0.6)); const k = clamp(this.flip * 2.5), T = new THREE.Matrix4().makeTranslation(0, 0, (-(1 - this.flip) * 5) / 16), c = v.box.get("body")!.getCenter(V()); for (const b of v.B) b.multiply(T).multiply(new THREE.Matrix4().makeTranslation(c.x, c.y, c.z)).multiply(new THREE.Matrix4().makeScale(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z)); }
  }
  /** 주머니 네 칸. 바뀐 칸은 있던 것이 빠지고 새것이 들어온다. */
  private drawBangs(l: ThrowId[], dt: number): void {
    const P = this.pose(); for (let i = 0; i < 4; i++) {
      const want = l[i] ?? null, was = this.bangK[i], same = this.bangId[i] === want && want; let q = (this.bangK[i] = clamp(was + (same ? dt / 0.35 : -dt / 0.2))); if (!same && q <= 0) { this.bangId[i] = want; q = 0; } const id = this.bangId[i]; if (!id || q <= 0) continue; if (same && was < 0.8 && q >= 0.8) this.onSound("strap");
      const p = this.props.get(i ? `${THROWS[id].model}${i}` : THROWS[id].model)!, u = 1 - (same ? ease(q) : Math.sqrt(q)), k = clamp(q * 6), low = p.box.get("body")!.min.y; p.mesh.visible = true; const M = new THREE.Matrix4().makeTranslation((i - 1.5) * 0.085, u * 0.09 - 0.056 - low, 0).multiply(new THREE.Matrix4().makeRotationY(0.3 + i * 0.5)).multiply(new THREE.Matrix4().makeScale(k, k, k)); for (const b of p.B) b.multiplyMatrices(P, M);
    }
  }
  /** 총 위의 자리들이 화면의 어디에 있는가 (가운데 자리의 왼쪽 위에서 잰 CSS 점). */
  marks(): { slot: Place; x: number; y: number }[] {
    const s = this.what; if (s?.k !== "gun" || !SLOTS[s.id]) return []; const P = this.pose(), l: Place[] = [...SLOTS[s.id]!.map((d) => d.slot), "ammo"]; return l.map((slot) => { const v = this.anchor(s.id, slot), body = this.bounds(this.props.get(s.id)!, ["body"]); if (slot !== "ammo" && !(s.parts[slot] ?? "")) v.clamp(body.min, body.max); v.applyMatrix4(P).project(this.cam); return { slot, x: ((v.x + 1) / 2) * this.area.w, y: ((1 - v.y) / 2) * this.area.h }; });
  }
  get busy(): boolean { return this.moves.length > 0; }

  // ---- 목록에 쓸 사진
  /** 찍어 둔 사진. 아직이면 찍을 차례에 넣고 빈 글을 준다 (다 찍으면 onShot). */
  shot(key: string): string { const u = this.shots.get(key); if (u !== undefined) return u; if (!this.queue.some((q) => q.key === key)) this.queue.push({ key, draw: () => { const r = this.take(key); this.shots.set(key, r); this.onShot(key, r); return true; } }); return ""; }
  private take(key: string): string {
    const [k, a, b, c] = key.split("|"), s: [Prop, THREE.Matrix4][] = [], all = [...this.props.values()].map((p) => [p, p.mesh.visible] as const); for (const [p] of all) p.mesh.visible = false; const turn = (yaw: number, pitch: number, box: THREE.Box3) => { const m = box.getCenter(V()); return new THREE.Matrix4().makeRotationX(pitch).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeTranslation(-m.x, -m.y, -m.z)); }; let near = false; let size = V(1, 1, 1), M = new THREE.Matrix4(), wide = 1.08;
    const fill = (p: Prop, on: (n: string) => boolean, box: THREE.Box3, yaw: number, pitch: number) => { M = turn(yaw, pitch, box); size = new THREE.Box3().copy(box).applyMatrix4(M).getSize(V()); p.mesh.visible = true; p.names.forEach((n, i) => p.B[i].copy(on(n) ? M : ZERO)); s.push([p, M]); };
    if (k === "gun") { const p = this.props.get(a)!, off = hidden(a, Object.fromEntries((b ? b.split(",") : []).map((q) => q.split(":")))), on = (n: string) => !off.has(n) && n !== "shell"; fill(p, on, this.bounds(p, p.names.filter(on)), SPIN - 0.22, 0.12); }
    else if (k === "part") {
      const id = a as GunId, d = SLOTS[id]!.find((q) => q.slot === b)!, q = c ? d.list[c] : d.none, p = this.props.get(a)!, x = this.anchor(id, d.slot).x > 0.008 ? -1 : 1;
      if (q.bones.length) { const only = q.bones.filter((n) => n !== "irDn" || q.bones.length === 1), l = only.length ? only : q.bones; fill(p, (n) => l.includes(n), this.bounds(p, l), x * (b === "muzzle" ? 2 : b === "optic" ? 0.9 : 2.1), b === "grip" ? 0 : 0.24); }
      else { near = true; const off = hidden(id, {}), B = this.bounds(p, ["body"]), at = this.anchor(id, d.slot).clamp(B.min, B.max), r = 0.05, up = b === "grip" ? at.setY(0.035) : at, box = new THREE.Box3(up.clone().addScalar(-r), at.clone().addScalar(r)); fill(p, (n) => !off.has(n) && n !== "shell", box, x * (b === "optic" ? 0.9 : 1.9), 0.2); if (b === "muzzle") M.premultiply(new THREE.Matrix4().makeTranslation(-x * 0.03, 0, 0)); wide = 0.8; p.names.forEach((n, i) => p.B[i].copy(!off.has(n) && n !== "shell" ? M : ZERO)); } // 뗀 자리를 가까이 보여 준다
    } else if (k === "ammo") { const p = this.props.get("rounds")!; fill(p, (n) => n === a, this.bounds(p, [a]), 0, 0.3); M.premultiply(new THREE.Matrix4().makeRotationZ(-0.9)); size = V(this.bounds(p, [a]).getSize(V()).y * 0.95, this.bounds(p, [a]).getSize(V()).y * 0.72, 0.1); p.names.forEach((n, i) => p.B[i].copy(n === a ? M : ZERO)); }
    else if (k === "wear") { const p = this.props.get("officer")!; fill(p, (n) => n === a, this.bounds(p, [a]), Math.PI - 0.45, 0.1); } else if (k === "man") { const p = this.props.get(a)!, l = ["head", "helm", "spine", "plate"]; fill(p, (n) => l.includes(n), this.bounds(p, ["head", "helm"]), Math.PI - 0.4, 0.04); wide = 1.5; } else { const p = this.props.get(a)!; fill(p, () => true, this.bounds(p, p.names), FLAT.has(a) ? FLAT.get(a)! : a === "pvs31" || a === "breach" || a === "c50" || a === "comtac" ? Math.PI - 0.6 : /^(flashbang|chaser|stinger|ninebang|smoker|glowstick)$/.test(a) ? 0.6 + SPIN : SPIN - 0.3, 0.16); }
    const W = 384, H = 216, gl = this.gl, rt = (this.rt ??= new THREE.WebGLRenderTarget(W, H, { samples: 4 })), cam = this.cam, h = Math.tan((cam.fov * Math.PI) / 360), d = Math.max((size.y * wide) / 2 / h, (size.x * wide) / 2 / (h * (W / H))) + size.z / 2, px = new Uint8Array(W * H * 4); cam.aspect = W / H; cam.position.set(0, 0, d); cam.rotation.set(0, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); this.back.visible = false; if (this.face3) this.face3.visible = false; const G = this.ghost?.mesh, gv = G?.visible; if (G) G.visible = false;
    this.studio(d, () => { gl.setRenderTarget(rt); gl.setClearColor(0x000000, 0); gl.clear(); gl.render(this.sc, cam); gl.readRenderTargetPixels(rt, 0, 0, W, H, px); gl.setRenderTarget(null); gl.setClearColor(0x05070c, 1); }); this.back.visible = true; if (G) G.visible = gv!; for (const [p, v] of all) p.mesh.visible = v;
    const e = document.createElement("canvas"), im = new ImageData(W, H); e.width = W; e.height = H;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = ((H - 1 - y) * W + x) * 4, o = (y * W + x) * 4, al = px[i + 3] / 255 || 1, f = near ? Math.max(Math.abs(x / W - 0.5) * 2, Math.abs(y / H - 0.5) * 2) : 0; for (let q = 0; q < 3; q++) im.data[o + q] = Math.min(255, (px[i + q] / al) * (k === "ammo" ? 0.9 : 1.3) + 8);
      im.data[o + 3] = px[i + 3] * (1 - clamp((f - 0.6) / 0.4)); // 가까이 찍은 것은 가장자리를 흐려 잘린 티를 없앤다
    }
    e.getContext("2d")!.putImageData(im, 0, 0); return e.toDataURL();
  }
  /** 창을 닫을 때: 움직이던 것을 끝낸다. */
  close(): void { this.open = false; this.unpreview(); this.moves.length = 0; this.what = null; this.place = null; }
}
