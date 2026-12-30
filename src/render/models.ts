// Blockbench에서 뽑은 .gltf를 읽어 모델마다 도형 하나로 합친다. 뼈는 번호로 적어 셰이더가 움직인다.
import * as THREE from "three";
import { MODELS } from "../art/model";
import { POINTS } from "../art/model/guns";

const files = import.meta.glob("../art/model/*.gltf", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
interface Gltf { nodes: { name?: string; mesh?: number; children?: number[]; translation?: number[]; rotation?: number[] }[]; scenes: { nodes: number[] }[]; meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[]; accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number; type: string }[]; bufferViews: { buffer: number; byteOffset?: number }[]; buffers: { uri: string }[]; images: { uri: string }[] }
export interface Model { name: string; pos: Float32Array; nor: Float32Array; uv: Float32Array; bone: Float32Array; idx: Uint32Array; img: HTMLImageElement; bones: { name: string; parent: number; at: THREE.Vector3 }[] }
const cache = new Map<string, Promise<Model>>();
/** 총과 손은 1단위가 1센티미터, 나머지는 1/16미터. */
export const unitOf = (name: string) => (name in POINTS || name === "hands" ? 0.01 : 1 / 16);

export function loadModel(name: string): Promise<Model> {
  let p = cache.get(name); if (!p) cache.set(name, (p = read(name))); return p;
}
async function read(name: string): Promise<Model> {
  const raw = files[`../art/model/${name}.gltf`]; if (!raw) throw new Error(`모델 파일이 없다: ${name}`);
  const g = JSON.parse(raw) as Gltf, def = MODELS[name], k = unitOf(name) * 16;
  const bufs = g.buffers.map((b) => { const s = atob(b.uri.slice(b.uri.indexOf(",") + 1)), o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return o.buffer; });
  const get = (i: number) => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], n = a.count * ({ SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type] ?? 1), T = a.componentType === 5126 ? Float32Array : a.componentType === 5123 ? Uint16Array : Uint32Array, from = (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return new T(bufs[v.buffer].slice(from, from + n * T.BYTES_PER_ELEMENT)); };
  const img = new Image(); await new Promise<void>((ok, no) => { img.onload = () => ok(); img.onerror = () => no(new Error(`${name}: 텍스처`)); img.src = g.images[0].uri; });
  const names = def.bones.map((b) => b.name), pos: number[] = [], nor: number[] = [], uv: number[] = [], bone: number[] = [], idx: number[] = [], v = new THREE.Vector3(), N = new THREE.Matrix3();
  const visit = (i: number, up: THREE.Matrix4) => {
    const n = g.nodes[i], m = up.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...((n.translation ?? [0, 0, 0]) as [number, number, number])), new THREE.Quaternion(...((n.rotation ?? [0, 0, 0, 1]) as [number, number, number, number])), new THREE.Vector3(1, 1, 1)));
    if (n.mesh !== undefined) {
      const b = Math.max(0, names.indexOf((n.name ?? "").replace(/_b\d+.*$/, "")));
      for (const p of g.meshes[n.mesh].primitives) {
        const P = get(p.attributes.POSITION), Q = get(p.attributes.NORMAL), U = get(p.attributes.TEXCOORD_0), I = get(p.indices), o = pos.length / 3; N.getNormalMatrix(m);
        for (let q = 0; q < P.length; q += 3) { v.set(P[q], P[q + 1], P[q + 2]).applyMatrix4(m).multiplyScalar(k); pos.push(v.x, v.y, v.z); v.set(Q[q], Q[q + 1], Q[q + 2]).applyMatrix3(N).normalize(); nor.push(v.x, v.y, v.z); bone.push(b); }
        uv.push(...U); for (const q of I) idx.push(q + o);
      }
    }
    n.children?.forEach((c) => visit(c, m));
  };
  g.scenes[0].nodes.forEach((i) => visit(i, new THREE.Matrix4()));
  return { name, pos: Float32Array.from(pos), nor: Float32Array.from(nor), uv: Float32Array.from(uv), bone: Float32Array.from(bone), idx: Uint32Array.from(idx), img, bones: def.bones.map((b) => ({ name: b.name, parent: b.parent ? names.indexOf(b.parent) : -1, at: new THREE.Vector3(...b.pivot).multiplyScalar(unitOf(name)) })) };
}
export function geometry(m: Model): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(m.pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(m.nor, 3)); g.setAttribute("uv", new THREE.BufferAttribute(m.uv, 2)); g.setAttribute("bone", new THREE.BufferAttribute(m.bone, 1)); g.setIndex(new THREE.BufferAttribute(m.idx, 1)); return g;
}
/** 멀리서 자글거리지 않게 두 번까지 줄인 그림을 함께 둔다. 더 줄이면 이웃한 면의 색이 섞인다. */
export function crispTexture(w: number, h: number, data: Uint8Array | Uint8ClampedArray): THREE.DataTexture {
  const levels = [{ data: new Uint8Array(data), width: w, height: h }];
  for (let l = 0; l < 2; l++) { const p = levels[l], W = p.width >> 1, H = p.height >> 1, o = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 4; c++) { const a = (y * 2 * p.width + x * 2) * 4 + c; o[(y * W + x) * 4 + c] = (p.data[a] + p.data[a + 4] + p.data[a + p.width * 4] + p.data[a + p.width * 4 + 4] + 2) >> 2; } levels.push({ data: o, width: W, height: H }); }
  const t = new THREE.DataTexture(levels[0].data, w, h, THREE.RGBAFormat); t.mipmaps = levels as unknown as THREE.DataTexture["mipmaps"]; t.generateMipmaps = false; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
export function pixels(img: HTMLImageElement): ImageData { const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const x = c.getContext("2d", { willReadFrequently: true })!; x.drawImage(img, 0, 0); return x.getImageData(0, 0, img.width, img.height); }
const tex = new Map<string, THREE.DataTexture>();
export function textureOf(m: Model): THREE.DataTexture { let t = tex.get(m.name); if (!t) { const d = pixels(m.img); tex.set(m.name, (t = crispTexture(d.width, d.height, d.data))); } return t; }
export async function readPixels(url: string): Promise<ImageData> { const i = new Image(); await new Promise<void>((ok, no) => { i.onload = () => ok(); i.onerror = no; i.src = url; }); return pixels(i); }
