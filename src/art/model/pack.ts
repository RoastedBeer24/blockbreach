// 게임이 읽는 줄인 꼴. gltf는 블록마다 마디가 있어 크다. 뼈마다 합쳐 정수로 적으면 몇 분의 일이 된다.
import { POINTS } from "./points";
import type { ModelDef } from "./types";

interface Gltf { nodes: { name?: string; mesh?: number; children?: number[]; translation?: number[]; rotation?: number[] }[]; scenes: { nodes: number[] }[]; meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[]; accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number; type: string }[]; bufferViews: { buffer: number; byteOffset?: number }[]; buffers: { uri: string }[]; images: { uri: string }[] }
/** 총과 손은 1단위가 1센티미터, 나머지는 1/16미터. */
export const unitOf = (name: string) => (name in POINTS || name === "hands" || /^(drink_|cup$|card$|rounds$|tripwire$)/.test(name) ? 0.01 : 1 / 16);
export interface Packed { n: number; ni: number; s: number; geo: string; png: string }
type Q = [number, number, number, number];
const spin = (q: Q, v: number[]) => { const [x, y, z, w] = q, [a, b, c] = v, tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx]; };
const mulQ = (a: Q, b: Q): Q => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
/** 뽑는 도구에서만 부른다 (Node). */
export function packModel(raw: string, def: ModelDef, unit: number, squeeze: (b: Buffer) => string): string {
  const g = JSON.parse(raw) as Gltf, k = unit * 16, names = def.bones.map((b) => b.name), bufs = g.buffers.map((b) => { const u = Buffer.from(b.uri.slice(b.uri.indexOf(",") + 1), "base64"); return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer; });
  const get = (i: number) => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], n = a.count * ({ SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type] ?? 1), T = a.componentType === 5126 ? Float32Array : a.componentType === 5123 ? Uint16Array : Uint32Array, from = (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return new T(bufs[v.buffer].slice(from, from + n * T.BYTES_PER_ELEMENT)); };
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], bone: number[] = [], idx: number[] = [];
  const visit = (i: number, P: number[], R: Q) => {
    const n = g.nodes[i], t = spin(R, n.translation ?? [0, 0, 0]), at = [P[0] + t[0], P[1] + t[1], P[2] + t[2]], q = mulQ(R, (n.rotation ?? [0, 0, 0, 1]) as Q);
    if (n.mesh !== undefined) { const b = Math.max(0, names.indexOf((n.name ?? "").replace(/_b\d+.*$/, ""))); for (const p of g.meshes[n.mesh].primitives) { const A = get(p.attributes.POSITION), B = get(p.attributes.NORMAL), U = get(p.attributes.TEXCOORD_0), I = get(p.indices), o = pos.length / 3; for (let j = 0; j < A.length; j += 3) { const v = spin(q, [A[j], A[j + 1], A[j + 2]]), m = spin(q, [B[j], B[j + 1], B[j + 2]]); pos.push((v[0] + at[0]) * k, (v[1] + at[1]) * k, (v[2] + at[2]) * k); nor.push(...m); bone.push(b); } uv.push(...U); for (const j of I) idx.push(j + o); } }
    n.children?.forEach((c) => visit(c, at, q));
  };
  g.scenes[0].nodes.forEach((i) => visit(i, [0, 0, 0], [0, 0, 0, 1]));
  const nv = bone.length, s = Math.max(...pos.map(Math.abs)) / 32000, buf = Buffer.alloc(nv * 14 + idx.length * 2); let o = 0;
  for (const v of pos) (buf.writeInt16LE(Math.round(v / s), o), (o += 2)); for (const v of uv) (buf.writeUInt16LE(Math.round(Math.max(0, Math.min(1, v)) * 65535), o), (o += 2)); for (const v of nor) buf.writeInt8(Math.round(v * 127), o++); for (const v of bone) buf.writeUInt8(v, o++); for (const v of idx) (buf.writeUInt16LE(v, o), (o += 2));
  return JSON.stringify({ n: nv, ni: idx.length, s, geo: squeeze(buf), png: g.images[0].uri } satisfies Packed);
}
