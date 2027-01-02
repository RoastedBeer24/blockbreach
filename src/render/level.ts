// 맵을 그린다: 벽과 바닥, 합쳐 놓은 소품, 문, 유리, 하늘. 보이지 않는 방은 통째로 뺀다.
import type { V3 } from "../sim/math";
import * as THREE from "three";
import baked from "virtual:baked";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { LAYER, paintSurfaces } from "../art/surfaces";
import type { Built } from "../maps";
import { FRAME } from "../maps";
import type { MapDef, PropDef } from "../maps/types";
import type { GunId } from "../sim/arms";
import { hidden, STOCK } from "../sim/parts";
import { CELL_U, CELL_V, SWING, type Space } from "../sim/space";
import { charts, VOLS } from "./lightmap";
import { glassMaterial, modelMaterial, setVolume, shared, shellMaterial } from "./material";
import { crispTexture, discard, geometry, loadModel, pixels, readPixels, textureOf, type Model } from "./models";

const rgba = (d: ImageData) => new Uint8Array(d.data.buffer);
const GLOW = /^(ceiling_lamp|tube_lamp|bay_lamp|pendant_lamp|lamp_wall|street_lamp|floor_lamp|nightstand|motel_sign|office_sign)$/;

/** 문 하나의 상한 그림. 5밀리미터에 한 점. */
const DW = 192, DH = 416;
interface Chunk { room: number; meshes: THREE.Object3D[]; /** 방의 둘레와 벽 */ box?: THREE.Box3; wall?: THREE.Object3D }
/** 불투명한 것을 가까운 것부터 그리는 차례. 가려진 점은 셰이더를 돌리지 않는다. near는 카메라에서의 거리이고, 없으면(문, 손에 든 것) 먼저 그린다. */
export const nearFirst = (a: { renderOrder: number; object: THREE.Object3D; material: THREE.Material; id: number }, b: typeof a): number => a.renderOrder - b.renderOrder || (a.object.userData.near ?? 0) - (b.object.userData.near ?? 0) || a.material.id - b.material.id || a.id - b.id;
export class Level {
  readonly root = new THREE.Group();
  private chunks: Chunk[] = [];
  private doorMesh: { pivot: THREE.Group; room: [number, number]; tex: THREE.DataTexture; px: Uint8Array; fall: number; shake: number }[] = []; private beat = 0;
  /** 잠긴 문을 흔들거나 찼을 때 문짝이 덜컹인다. */
  rattle(i: number, k: number): void { const D = this.doorMesh[i]; if (D) D.shake = Math.max(D.shake, k); }
  private panes: THREE.Mesh[] = [];
  private glow: THREE.ShaderMaterial[] = [];
  private links: { a: number; b: number; box: THREE.Box3; door: number; /** 구멍이 놓인 면. a는 좌표가 작은 쪽이다 */ axis?: "x" | "z"; at?: number }[] = [];
  readonly seen = new Set<number>();
  tris = 0;
  private constructor(private map: Built, private sp: Space) {}

  static async load(map: Built, sp: Space, step: (k: number) => void): Promise<Level> {
    const L = new Level(map, sp), id = map.def.id, quads = map.shell.quads;
    const [light, vol] = await Promise.all([readPixels(baked[`${id}-light`]), readPixels(baked[`${id}-vol`])]); step(0.1);
    setVolume(VOLS[id], rgba(vol));
    const lt = new THREE.DataTexture(rgba(light), light.width, light.height, THREE.RGBAFormat); lt.magFilter = lt.minFilter = THREE.LinearFilter; lt.needsUpdate = true;
    const s = paintSurfaces(new Set(quads.map((q) => q.mat))); step(0.35); await new Promise((r) => setTimeout(r));
    const arr = new THREE.DataArrayTexture(s.data as Uint8Array<ArrayBuffer>, s.size, s.size, s.depth); arr.format = THREE.RGBAFormat; arr.wrapS = arr.wrapT = THREE.RepeatWrapping; arr.magFilter = THREE.NearestFilter; arr.minFilter = THREE.NearestMipmapLinearFilter; arr.generateMipmaps = true; arr.anisotropy = 4; arr.needsUpdate = true;
    L.shell(shellMaterial(arr, lt)); step(0.5);
    await L.props(); step(0.8); await L.show(); await L.doors(); L.glass(); L.sky(); L.portals(); step(1);
    return L;
  }
  private chunk(room: number): Chunk { let c = this.chunks.find((q) => q.room === room); if (!c) this.chunks.push((c = { room, meshes: [] })); return c; }
  private put(room: number, m: THREE.Object3D): void { m.matrixAutoUpdate = false; m.updateMatrix(); this.root.add(m); this.chunk(room).meshes.push(m); }

  private shell(mat: THREE.ShaderMaterial): void {
    const Q = this.map.shell.quads, C = charts(Q), [W, H] = C.size, by = new Map<number, number[]>();
    // 문틀과 창틀은 안팎에서 모두 보이므로 늘 그린다 (-2)
    const gates = this.map.def.carve.map((c) => c.b).filter((b) => Math.min(b.x1 - b.x0, b.z1 - b.z0) < 1), jamb = (q: (typeof Q)[0]) => { const p = [0, 0, 0]; p[q.axis] = q.d; p[q.axis === 0 ? 2 : 0] = (q.a0 + q.a1) / 2; p[q.axis === 1 ? 2 : 1] = (q.b0 + q.b1) / 2; return gates.some((b) => p[0] > b.x0 - 0.02 && p[0] < b.x1 + 0.02 && p[1] > b.y0 - 0.02 && p[1] < b.y1 + 0.02 && p[2] > b.z0 - 0.02 && p[2] < b.z1 + 0.02); };
    Q.forEach((q, i) => { const r = jamb(q) ? -2 : q.room >= 0 ? q.room : q.mat === "trim" || q.mat === "rail" || (q.mat === "stair" || (q.mat === "concrete" && this.map.def.id === "hq")) ? -2 : -1; const l = by.get(r); if (l) l.push(i); else by.set(r, [i]); });
    for (const [room, list] of by) {
      const pos: number[] = [], nor: number[] = [], uv: number[] = [], lm: number[] = [], lay: number[] = [], idx: number[] = [];
      for (const i of list) {
        const q = Q[i], c = C.list[i], ax = q.axis === 0 ? 2 : 0, bx = q.axis === 1 ? 2 : 1, n = [0, 0, 0], o = pos.length / 3, A = q.cutsA, B = q.cutsB; n[q.axis] = q.sign;
        // 잘린 데는 가장자리에서만 맞으면 된다 (이웃과 틈이 안 벌어지게). 안쪽까지 바둑판으로 나누면 넓은 마당이 수십만 조각이 되므로, 그때는 가운데에서 부챗살로 편다
        const na = A.length, nb = B.length, fan = 2 * (na + nb - 2) < 2 * (na - 1) * (nb - 1);
        const at: [number, number][] = fan ? [[(q.a0 + q.a1) / 2, (q.b0 + q.b1) / 2], ...A.slice(0, -1).map((a) => [a, B[0]] as [number, number]), ...B.slice(0, -1).map((b) => [A[na - 1], b] as [number, number]), ...A.slice(1).reverse().map((a) => [a, B[nb - 1]] as [number, number]), ...B.slice(1).reverse().map((b) => [A[0], b] as [number, number])] : B.flatMap((b) => A.map((a) => [a, b] as [number, number]));
        for (const [a, b] of at) {
          const p = [0, 0, 0]; p[q.axis] = q.d; p[ax] = a; p[bx] = b; pos.push(...p); nor.push(...n);
          // 나무 바닥은 z로 흐르고, 난간과 계단의 옆면은 제 높이에서 잰다
          uv.push(a / 4, (b - (q.axis === 1 ? 0 : q.base)) / 4); lay.push(LAYER[q.mat]);
          lm.push((c.x + 0.5 + ((a - q.a0) / (q.a1 - q.a0)) * (c.w - 1)) / W, (c.y + 0.5 + ((b - q.b0) / (q.b1 - q.b0)) * (c.h - 1)) / H);
        }
        const flip = (q.axis === 0 ? -1 : q.axis === 1 ? -1 : 1) * q.sign > 0;
        if (fan) { const k = at.length - 1; for (let i = 0; i < k; i++) { const v = o + 1 + i, w = o + 1 + ((i + 1) % k); if (flip) idx.push(o, v, w); else idx.push(o, w, v); } }
        else for (let b = 0; b < B.length - 1; b++) for (let a = 0; a < A.length - 1; a++) { const v = o + b * A.length + a, w = v + A.length; if (flip) idx.push(v, v + 1, w + 1, v, w + 1, w); else idx.push(v, w + 1, v + 1, v, w, w + 1); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("lm", new THREE.Float32BufferAttribute(lm, 2)); g.setAttribute("layer", new THREE.Float32BufferAttribute(lay, 1)); g.setIndex(idx); this.tris += idx.length / 3;
      const m = new THREE.Mesh(g, mat); this.put(room, m); if (room >= 0) { g.computeBoundingBox(); Object.assign(this.chunk(room), { box: g.boundingBox, wall: m }); }
    }
  }
  /** 소품을 그림 한 장과 방마다의 도형으로 합친다. */
  private models = new Map<string, Model>();
  /** 소품의 보이는 면에서 빛살이 닿는 자리. 부딪히는 상자는 둥글거나 기운 모양보다 커서, 그 위에 자국을 내면 허공에 뜬다. */
  touch(i: number, from: V3, d: V3, far: number): { p: V3; n: V3 } | null {
    const P = this.map.def.props[i], m = P && this.models.get(P.m); if (!m) return null; const a = ((P.turn ?? 0) * Math.PI) / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)), X = from.x - P.x, Z = from.z - P.z;
    const ox = X * c - Z * s, oy = from.y - (P.y ?? 0), oz = X * s + Z * c, dx = d.x * c - d.z * s, dy = d.y, dz = d.x * s + d.z * c, q = m.pos; let best = far, hit = -1;
    for (let k = 0; k < m.idx.length; k += 3) {
      const A = m.idx[k] * 3, B = m.idx[k + 1] * 3, C = m.idx[k + 2] * 3, ux = q[B] - q[A], uy = q[B + 1] - q[A + 1], uz = q[B + 2] - q[A + 2], vx = q[C] - q[A], vy = q[C + 1] - q[A + 1], vz = q[C + 2] - q[A + 2], px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz; if (det < 1e-9) continue;
      const tx = ox - q[A], ty = oy - q[A + 1], tz = oz - q[A + 2], u = (tx * px + ty * py + tz * pz) / det; if (u < 0 || u > 1) continue; const rx = ty * uz - tz * uy, ry = tz * ux - tx * uz, rz = tx * uy - ty * ux, w = (dx * rx + dy * ry + dz * rz) / det; if (w < 0 || u + w > 1) continue; const t = (vx * rx + vy * ry + vz * rz) / det; if (t > 0 && t < best) (best = t), (hit = A);
    }
    if (hit < 0) return null; const nx = m.nor[hit], nz = m.nor[hit + 2]; return { p: { x: from.x + d.x * best, y: from.y + d.y * best, z: from.z + d.z * best }, n: { x: nx * c + nz * s, y: m.nor[hit + 1], z: -nx * s + nz * c } };
  }
  private async props(): Promise<void> {
    const list = this.map.def.props, names = [...new Set(list.map((p) => p.m))], ms = this.models; await Promise.all(names.map(async (n) => void ms.set(n, await loadModel(n))));
    // 그림은 2048x4096까지 한 장에 담고, 넘치면 다음 장으로 넘긴다. 높이는 쓴 만큼만 잡는다 (두 번 줄이므로 4의 배수)
    const at = new Map<string, [number, number, number]>(), S = 2048, tall: number[] = []; let x = 0, y = 0, h = 0, page = 0;
    for (const m of [...ms.values()].sort((a, b) => b.img.height - a.img.height)) { if (x + m.img.width > S) (x = 0), (y += h), (h = 0); if (y + m.img.height > 4096) (x = y = h = 0), page++; at.set(m.name, [x, y, page]); x += m.img.width; h = Math.max(h, m.img.height); tall[page] = Math.ceil((y + h) / 4) * 4; }
    const sheets = tall.map((H, n) => {
      const map = crispTexture(S, H, () => { const px = new Uint8Array(S * H * 4); for (const m of ms.values()) { const [X, Y, P] = at.get(m.name)!; if (P !== n) continue; const d = pixels(m.img); for (let r = 0; r < d.height; r++) px.set(d.data.subarray(r * d.width * 4, (r + 1) * d.width * 4), ((Y + r) * S + X) * 4); } return px; });
      const lampOut = modelMaterial(map, 0, { glow: true }); lampOut.uniforms.uTint.value.w = 1; return { H, solid: modelMaterial(map, 0, { shine: true }), lampIn: modelMaterial(map, 0, { glow: true }), lampT: modelMaterial(map, 0, { glow: true }), lampOut };
    }); const hq = this.map.def.id === "hq"; this.glow = sheets.map((q) => (hq ? q.lampT : q.lampIn)); if (hq) for (const q of sheets) q.lampIn.uniforms.uTint.value.w = 1; // 본부에서는 훈련장의 등만 스위치를 따른다
    const by = new Map<string, PropDef[]>(); for (const p of list) { const r = this.roomOfProp(p), k = `${r}|${GLOW.test(p.m) && !p.off ? 1 : 0}|${at.get(p.m)![2]}`, l = by.get(k); if (l) l.push(p); else by.set(k, [p]); }
    for (const [k, l] of by) {
      const [room, lit, n] = k.split("|").map(Number), { H, solid, lampIn, lampT, lampOut } = sheets[n], drill = room >= 0 && this.map.def.rooms[room].id.startsWith("t_"); let nv = 0, ni = 0; for (const p of l) { const m = ms.get(p.m)!; nv += m.pos.length / 3; ni += m.idx.length; }
      const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni); let o = 0, q = 0;
      for (const p of l) {
        const m = ms.get(p.m)!, [X, Y] = at.get(p.m)!, a = ((p.turn ?? 0) * Math.PI) / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)), n = m.pos.length / 3;
        for (let i = 0; i < n; i++) { const px = m.pos[i * 3], pz = m.pos[i * 3 + 2], nx = m.nor[i * 3], nz = m.nor[i * 3 + 2], j = o + i; pos[j * 3] = p.x + px * c + pz * s; pos[j * 3 + 1] = (p.y ?? 0) + m.pos[i * 3 + 1]; pos[j * 3 + 2] = p.z - px * s + pz * c; nor[j * 3] = nx * c + nz * s; nor[j * 3 + 1] = m.nor[i * 3 + 1]; nor[j * 3 + 2] = -nx * s + nz * c; uv[j * 2] = (X + m.uv[i * 2] * m.img.width) / S; uv[j * 2 + 1] = (Y + m.uv[i * 2 + 1] * m.img.height) / H; }
        for (let i = 0; i < m.idx.length; i++) idx[q++] = m.idx[i] + o; o += n;
      }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); this.tris += ni / 3; this.put(room, new THREE.Mesh(g, lit ? (room >= 0 ? (drill ? lampT : lampIn) : lampOut) : solid));
    }
  }
  /** 걸고 눕혀 둔 총. 손에 드는 것과 같은 모델이다. */
  private async show(): Promise<void> {
    for (const q of this.map.def.show ?? []) {
      const m = await loadModel(q.m), mat = modelMaterial(textureOf(m), m.bones.length, { shine: true, rim: 0.12 }), mesh = new THREE.Mesh(geometry(m), mat), R = Math.PI / 180, M = new THREE.Matrix4().compose(new THREE.Vector3(q.x, q.y, q.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(q.rot[0] * R, q.rot[1] * R, q.rot[2] * R, "YXZ")), new THREE.Vector3(1, 1, 1));
      m.bones.forEach((b, i) => (mat.uniforms.uB.value as THREE.Matrix4[])[i].copy(b.name === "shell" || hidden(q.m, STOCK[q.m as GunId]).has(b.name) ? new THREE.Matrix4().makeScale(0, 0, 0) : M)); mesh.frustumCulled = false; this.put(this.map.shell.roomAt(q.x, q.y + 0.2, q.z), mesh);
    }
  }
  /** 물건이 놓인 방. 몸통의 한가운데로 본다. 발밑이나 머리 위로 보면 천장의 등이 위층 방의 것이 되어, 위층이 안 보일 때 함께 사라진다. */
  private roomOfProp(p: PropDef): number {
    if (/^(garage_door|dock_door)$/.test(p.m)) return -2; const m = this.models.get(p.m), f = this.map.shell.roomAt, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; if (m) for (let i = 0; i < m.pos.length; i++) { const k = i % 3; lo[k] = Math.min(lo[k], m.pos[i]); hi[k] = Math.max(hi[k], m.pos[i]); } else lo.fill(0), hi.fill(0);
    const a = ((p.turn ?? 0) * Math.PI) / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)), at = (x: number, y: number, z: number) => [p.x + x * c + z * s, (p.y ?? 0) + y, p.z - x * s + z * c] as const, X = (lo[0] + hi[0]) / 2, Y = (lo[1] + hi[1]) / 2, Z = (lo[2] + hi[2]) / 2, mid = at(X, Y, Z), r = f(...mid);
    if (r >= 0 || !this.map.def.mass.some(({ b }) => mid[0] > b.x0 && mid[0] < b.x1 && mid[1] > b.y0 && mid[1] < b.y1 && mid[2] > b.z0 && mid[2] < b.z1)) return r; // 한가운데가 벽 속이면(벽에 단 것) 앞쪽부터 둘러본다
    for (const q of [at(X, Y, hi[2] + 0.1), at(X, Y, Z + 0.4), at(X, Y, Z - 0.4), at(X + 0.4, Y, Z), at(X - 0.4, Y, Z), at(X, lo[1] - 0.1, Z), at(X, hi[1] + 0.1, Z)]) { const k = f(...q); if (k >= 0) return k; } return -1;
  }
  private async doors(): Promise<void> {
    for (const d of this.sp.doors) {
      const m = await loadModel(d.def.model), g = geometry(m), px = new Uint8Array(DW * DH), tex = new THREE.DataTexture(px, DW, DH, THREE.RedFormat); tex.magFilter = THREE.NearestFilter; tex.needsUpdate = true; const mesh = new THREE.Mesh(g, modelMaterial(textureOf(m), 0, { shine: true, door: { tex, w: d.w, h: d.h, raw: d.def.model === "door_steel" ? [0.45, 0.47, 0.5] : [0.5, 0.33, 0.17] } })), pivot = new THREE.Group(); pivot.rotation.order = "YXZ"; pivot.position.set(d.hx, d.def.y, d.hz); pivot.add(mesh); this.root.add(pivot);
      const p = d.def, k = 0.6, r = (x: number, z: number) => this.sp.room(x, p.y, z); this.doorMesh.push({ tex, px, fall: 0, shake: 0, pivot, room: p.axis === "x" ? [r(p.x, p.z - k), r(p.x, p.z + k)] : [r(p.x - k, p.z), r(p.x + k, p.z)] });
    }
  }
  /** 상한 문짝의 그림을 처음으로 되돌린다. */
  mend(which: (i: number) => boolean): void { this.doorMesh.forEach((D, i) => { if (!which(i)) return; D.px.fill(0); D.tex.needsUpdate = true; D.fall = D.shake = 0; const d = this.sp.doors[i]; D.pivot.position.set(d.hx, d.def.y, d.hz); }); }
  /** 총알이 지나간 문: 작은 구멍과 그 둘레의 결, 그리고 뜯겨 나간 칸을 그림에 적는다. */
  hurtDoor(i: number, u: number, v: number, r: number, gone: number[]): void {
    const D = this.doorMesh[i], d = this.sp.doors[i], set = (x: number, y: number, c: number) => { if (x >= 0 && y >= 0 && x < DW && y < DH && D.px[y * DW + x] < c) D.px[y * DW + x] = c; }, X = Math.floor((u / d.w) * DW), Y = Math.floor((v / d.h) * DH), R = Math.max(1, Math.round((r / d.w) * DW)), H = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return s - Math.floor(s); };
    for (let y = -R - 7; y <= R + 7; y++) for (let x = -R - 2; x <= R + 2; x++) { const q = Math.hypot(x, y); if (q <= R - 0.3) set(X + x, Y + y, 255); else if (q <= R + 0.8 || (Math.abs(x) <= R && H(X + x, i) > 0.45 && Math.abs(y) < R + 7 * H(X + x, Y))) set(X + x, Y + y, 130); }
    if (gone.length) { const cw = DW / CELL_U, ch = DH / CELL_V, open = (a: number, b: number) => a >= 0 && b >= 0 && a < CELL_U && b < CELL_V && d.cells[b * CELL_U + a] === 0, all = new Set(gone.flatMap((g) => [g, g - 1, g + 1, g - CELL_U, g + CELL_U])); for (const g of all) { const a = g % CELL_U, b = Math.floor(g / CELL_U); if (g < 0 || !open(a, b)) continue; for (let y = Math.floor(b * ch); y < (b + 1) * ch; y++) for (let x = Math.floor(a * cw); x < (a + 1) * cw; x++) { const e = Math.min(open(a - 1, b) ? 99 : x - a * cw, open(a + 1, b) ? 99 : (a + 1) * cw - x, open(a, b - 1) ? 99 : (y - b * ch) * 0.45, open(a, b + 1) ? 99 : ((b + 1) * ch - y) * 0.45), jag = 1 + H(x, g) * 9 * H(x >> 2, 3); if (e > jag) set(x, y, 255); else if (e > jag * 0.45 || H(x, y >> 3) > 0.55) set(x, y, 130); } } }
    D.tex.needsUpdate = true;
  }
  /** 창: 나무 틀과 살은 입체로, 유리는 판마다 따로. */
  private glass(): void {
    const g: THREE.BufferGeometry[] = [], bar = (w: MapDef["windows"][0], a0: number, a1: number, y0: number, y1: number, d: number) => { const b = new THREE.BoxGeometry(w.axis === "x" ? a1 - a0 : d, y1 - y0, w.axis === "x" ? d : a1 - a0); b.translate(w.x + (w.axis === "x" ? (a0 + a1) / 2 : 0), (y0 + y1) / 2, w.z + (w.axis === "z" ? (a0 + a1) / 2 : 0)); g.push(b); };
    for (const w of this.map.def.windows) { const h = w.w / 2, y0 = w.y + w.sill, y1 = y0 + w.h, F = FRAME; bar(w, -h, h, y0, y0 + F, 0.07); bar(w, -h, h, y1 - F, y1, 0.07); bar(w, -h, -h + F, y0 + F, y1 - F, 0.07); bar(w, h - F, h, y0 + F, y1 - F, 0.07); if (w.w >= 1.5) bar(w, -F / 2, F / 2, y0 + F, y1 - F, 0.06); bar(w, w.w >= 1.5 ? F / 2 + 0.06 : h - F - 0.1, w.w >= 1.5 ? F / 2 + 0.14 : h - F - 0.02, y0 + F * 0.3, y0 + F * 0.9, 0.11); }
    const px = new Uint8Array(4 * 4 * 4); for (let i = 0; i < 16; i++) { const v = 206 + ((i * 7) % 5) * 5; px.set([v, v - 3, v - 10, 255], i * 4); }
    if (g.length) this.put(-2, new THREE.Mesh(mergeGeometries(g), modelMaterial(crispTexture(4, 4, () => px), 0)));
    this.sp.glass.forEach(({ b }, i) => { const ax = b.x1 - b.x0 > b.z1 - b.z0, w = ax ? b.x1 - b.x0 : b.z1 - b.z0, h = b.y1 - b.y0, m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassMaterial([w, h], i + 1)); m.position.set((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2); if (!ax) m.rotation.y = -Math.PI / 2; m.renderOrder = 5; m.updateMatrix(); m.matrixAutoUpdate = false; this.root.add(m); this.panes.push(m); });
  }
  private dome!: THREE.ShaderMaterial; /** 비가 오면 구름이 달과 별을 가린다 */ rain(on: boolean): void { this.dome.uniforms.uCloud.value = on ? 1 : 0; }
  private sky(): void {
    const m = new THREE.Mesh(new THREE.SphereGeometry(90, 24, 16), (this.dome = new THREE.ShaderMaterial({ uniforms: { uCloud: { value: 0 }, uDay: { value: this.map.def.day ? 1 : 0 }, uDawn: { value: this.map.def.dawn ? 1 : 0 } }, side: THREE.BackSide, depthWrite: false, vertexShader: "varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); gl_Position = p.xyww; }", fragmentShader: "uniform float uCloud, uDay, uDawn; varying vec3 d; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5); } void main(){ vec3 n = normalize(d); float y = max(n.y, 0.); if (uDay > 0.5) { vec3 k = mix(vec3(0.74,0.84,0.93), vec3(0.24,0.47,0.80), pow(y, 0.55)); vec2 p = floor(n.xz / (n.y + 0.42) * 14.) / 7.; float q = 0.5 + 0.28 * sin(p.x * 2.1 + p.y * 1.3) * sin(p.y * 2.7 - p.x * 0.6 + 1.) + 0.22 * sin(p.x * 5.3 - p.y * 3.9 + 2.) + 0.16 * (h(p * 9.) - 0.5); k = mix(k, vec3(0.97,0.98,1.), step(0.66, q) * smoothstep(0.03, 0.3, y) * (q > 0.78 ? 1. : 0.72)); float s = dot(n, normalize(vec3(0.34,0.66,0.67))); k += vec3(1.,0.93,0.75) * (smoothstep(0.9985, 0.999, s) + 0.35 * smoothstep(0.94, 1., s)); float e = floor(atan(n.x, n.z) * 14.), o = 0.03 + h(vec2(e, 2.)) * 0.09; if (n.y < o) { vec2 w = floor(vec2(atan(n.x, n.z) * 140., n.y * 130.)); k = mix(vec3(0.52,0.57,0.63), vec3(0.66,0.69,0.72), h(vec2(e, 5.))); if (n.y > 0.012 && mod(w.x, 3.) > 0.5 && mod(w.y, 2.) < 1.) k *= 0.82; } if (n.y < 0.) { float t = (cameraPosition.y + 0.3) / -n.y; vec2 g = cameraPosition.xz + n.xz * t; vec3 r = vec3(0.285,0.29,0.305) * (0.93 + 0.14 * h(floor(g * 2.5)) * exp(-t * 0.05)); k = mix(vec3(0.5,0.55,0.61), r, exp(-t * 0.016)); } gl_FragColor = vec4(k, 1.); return; } vec3 c = mix(vec3(0.16,0.19,0.29), vec3(0.03,0.05,0.12), pow(y, 0.5)); vec2 g = floor(vec2(atan(n.x, n.z) * 90., n.y * 110.)); c += step(0.9935, h(g)) * vec3(0.5,0.55,0.65) * smoothstep(0.05, 0.4, y) * h(g + 3.); vec2 q = vec2(atan(n.x, n.z), n.y); vec2 mo = floor((q - vec2(2.6, 0.45)) * 60.); if (abs(mo.x + .5) + abs(mo.y + .5) < 5.) c = vec3(0.86,0.88,0.82); { float cl = 0.5 + 0.25 * sin(n.x * 5. + n.z * 3.) * sin(n.z * 7. + 1.) + 0.25 * sin(n.x * 13. - n.z * 9.) ; c = mix(c, mix(vec3(0.13,0.14,0.2), vec3(0.055,0.065,0.1), min(1., y * 1.6)) * (0.8 + 0.35 * floor(cl * 5.) / 5.), uCloud); } if (uDawn > 0.5) { float e = 0.5 + 0.5 * n.x / max(0.2, length(n.xz)), v = floor(y * 46.) / 46.; vec3 m = mix(mix(vec3(0.34,0.36,0.47), vec3(0.95,0.56,0.33), e * e * e), vec3(0.13,0.19,0.34), pow(v, 0.42)); float s = 0.5 + 0.5 * sin(n.x * 4. + floor(n.y * 30.) * 1.9) * sin(n.z * 3. + floor(n.y * 30.) * 0.7); m = mix(m, mix(vec3(0.3,0.27,0.34), vec3(0.98,0.63,0.46), e * e), step(0.74, s) * smoothstep(0.02, 0.1, y) * smoothstep(0.55, 0.2, y) * 0.55); c = mix(m, c, 0.12); } float b = floor(atan(n.x, n.z) * 14.); float top = 0.03 + h(vec2(b, 2.)) * 0.07; if (n.y < top) { c = vec3(0.045,0.055,0.085); vec2 w = floor(vec2(atan(n.x, n.z) * 140., n.y * 130.)); if (n.y > 0.012 && h(w) > 0.9 && mod(w.x, 3.) > 0.5) c = vec3(0.55,0.42,0.2); } if (n.y < 0.) { float l = (cameraPosition.y + 0.05) / -n.y; vec2 g = cameraPosition.xz + n.xz * l; c = mix(vec3(0.045,0.055,0.085), vec3(0.078,0.09,0.1) * (0.82 + 0.22 * h(floor(g * 3.)) + 0.2 * h(floor(g * 0.3))), smoothstep(70., 8., l)); } gl_FragColor = vec4(c, 1.); }" })));
    m.frustumCulled = false; m.renderOrder = 4; this.root.add(m); this.chunk(-1).meshes.push(m);
  }
  /** 방과 방을 잇는 구멍들. */
  private portals(): void {
    const D = this.map.def, f = this.map.shell.roomAt, add = (x: number, y: number, z: number, axis: "x" | "z", w: number, h: number, door: number) => { const k = 0.45, a = axis === "x" ? f(x, y + 0.4, z - k) : f(x - k, y + 0.4, z), b = axis === "x" ? f(x, y + 0.4, z + k) : f(x + k, y + 0.4, z); this.links.push({ a, b, door, axis, at: axis === "x" ? z : x, box: new THREE.Box3(new THREE.Vector3(x - (axis === "x" ? w / 2 : 0.2), y, z - (axis === "z" ? w / 2 : 0.2)), new THREE.Vector3(x + (axis === "x" ? w / 2 : 0.2), y + h, z + (axis === "z" ? w / 2 : 0.2))) }); };
    this.sp.doors.forEach((d) => add(d.def.x, d.def.y, d.def.z, d.def.axis, d.w, d.h, d.i)); D.windows.forEach((w) => add(w.x, w.y + w.sill, w.z, w.axis, w.w, w.h, -1));
    for (const { b } of D.carve) { const X = b.x1 - b.x0, Z = b.z1 - b.z0; if (!D.props.some((p) => (p.m === "garage_door" || (p.m === "dock_door" && !p.y)) && Math.abs(p.z - (b.z0 + b.z1) / 2) < 0.4 && p.x > b.x0 && p.x < b.x1)) add((b.x0 + b.x1) / 2, b.y0, (b.z0 + b.z1) / 2, X > Z ? "x" : "z", Math.max(X, Z), b.y1 - b.y0, -1); }
    // 벽 없이 맞닿은 방 (계단과 복도)
    const R = D.rooms.flatMap((r, i) => r.rects.map((q) => ({ i, q, r })));
    for (const p of R) for (const q of R) if (p.i < q.i && p.q[0] <= q.q[2] && p.q[2] >= q.q[0] && p.q[1] <= q.q[3] && p.q[3] >= q.q[1] && p.r.y < q.r.y + q.r.h && p.r.y + p.r.h > q.r.y) this.links.push({ a: p.i, b: q.i, door: -1, box: new THREE.Box3(new THREE.Vector3(Math.max(p.q[0], q.q[0]) - 0.3, Math.max(p.r.y, q.r.y), Math.max(p.q[1], q.q[1]) - 0.3), new THREE.Vector3(Math.min(p.q[2], q.q[2]) + 0.3, Math.min(p.r.y + p.r.h, q.r.y + q.r.h), Math.min(p.q[3], q.q[3]) + 0.3)) });
  }
  private fr = new THREE.Frustum(); private pm = new THREE.Matrix4(); private big = new THREE.Box3();
  /** 이보다 먼 방은 벽만 그린다 (화질 설정) */ far = 99;
  /** also: 함께 볼 다른 눈 (손에 든 화면의 카메라). 두 눈에 보이는 방을 모두 그린다. */
  update(cam: THREE.PerspectiveCamera, power: number, also: THREE.PerspectiveCamera | null = null): void {
    for (let i = 0; i < this.doorMesh.length; i++) { const d = this.sp.doors[i]; const D = this.doorMesh[i]; if (d.fallen) { D.fall = Math.min(1, D.fall + 0.045); const k = D.fall ** 2; D.pivot.rotation.set(-(d.fallTo || d.to) * (Math.PI / 2) * k, d.base, 0); D.pivot.position.y = d.def.y + 0.05 * k; } else { D.shake *= 0.87; D.pivot.rotation.set(0, d.base + d.open * SWING + (D.shake > 0.0004 ? D.shake * Math.sin(++this.beat * 1.9) : 0), 0); } }
    this.sp.glass.forEach((g, i) => { const u = (this.panes[i].material as THREE.ShaderMaterial).uniforms; u.uBroken.value = g.broken ? 1 : 0; g.hits.forEach((h, k) => (u.uHits.value as THREE.Vector3[])[k]?.set(h.u, h.v, 1)); });
    for (const g of this.glow) g.uniforms.uTint.value.w = power; shared.uPower.value = power;
    // 지금 있는 방에서 열린 구멍을 따라 퍼져 나간다
    this.seen.clear(); if (also) this.flood(also); const here = this.flood(cam), p = cam.position, s = this.seen;
    // 가까운 방의 소품, 그 방의 벽, 다음 방의 차례로 그려, 가려질 곳을 헛되이 칠하지 않는다. 바깥은 안에서 볼 때 맨 나중이다
    for (const c of this.chunks) { const v = c.room === -2 || s.has(c.room); if (!v) { for (const m of c.meshes) m.visible = false; continue; } const d = c.room === -2 ? 0.4 : c.room === -1 ? (here >= 0 ? 90 : 0.6) : c.box ? c.box.distanceToPoint(p) : 0; for (const m of c.meshes) { m.visible = c.room < 0 || !!also || d < this.far || m === c.wall; m.userData.near = d + (m === c.wall ? 0.3 : 0); } }
    this.doorMesh.forEach((d) => { d.pivot.visible = s.has(d.room[0]) || s.has(d.room[1]); });
  }
  /** 이 눈에서 열린 구멍을 따라 보이는 방을 더한다. 서 있는 방을 준다. */
  private flood(cam: THREE.PerspectiveCamera): number {
    this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.pm);
    const p = cam.position, f = this.map.shell.roomAt, all = this.seen, s = new Set<number>(), here = f(p.x, p.y, p.z);
    const inside = this.map.def.mass.slice(0, this.map.def.mass.length).some(({ b }) => p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1 && p.y > b.y0 && p.y < b.y1), q: number[] = [];
    if (here < 0 && inside) { for (const l of this.links) if (this.big.copy(l.box).expandByScalar(0.35).containsPoint(p)) { q.push(l.a, l.b); } } else q.push(here);
    for (const r of q) s.add(r);
    while (q.length) { const r = q.pop()!; if (r === -1 && (inside || here >= 0)) continue; for (const l of this.links) { if (l.a !== r && l.b !== r) continue; const o = l.a === r ? l.b : l.a; if (s.has(o)) continue; if (l.axis) { const c = l.axis === "x" ? p.z : p.x; if (l.a === r ? c > l.at! + 0.4 : c < l.at! - 0.4) continue; } /* 눈은 구멍의 이쪽에 있어야 너머가 보인다 */ if (l.door >= 0 && Math.abs(this.sp.doors[l.door].open) < 0.004 && !this.sp.doors[l.door].holed) continue; if (!this.fr.intersectsBox(l.box) && !this.big.copy(l.box).expandByScalar(0.6).containsPoint(p)) continue; s.add(o); q.push(o); } }
    for (const r of s) all.add(r); return here;
  }
  /** 이 불빛의 뿔이 화면에 드는가. 뿔을 감싸는 공으로 본다. */
  /** 닫힌 문에 붙어 있던 것을 지금 문짝의 자리로 옮긴다 (열리거나 쓰러진 문을 따라간다). */
  carry(i: number, M: THREE.Matrix4): THREE.Matrix4 { const D = this.doorMesh[i], d = this.sp.doors[i]; if (!D) return M; D.pivot.updateMatrix(); return M.premultiply(new THREE.Matrix4().makeRotationY(d.base).setPosition(D.pivot.position.x, d.def.y, D.pivot.position.z).invert()).premultiply(D.pivot.matrix); }
  shines(p: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, far: number, cone: number): boolean { const r = far / (2 * cone); this.ball.center.set(p.x + d.x * r, p.y + d.y * r, p.z + d.z * r); this.ball.radius = r + 0.5; return this.fr.intersectsSphere(this.ball); }
  private ball = new THREE.Sphere();
  dispose(): void { discard(this.root); }
}
