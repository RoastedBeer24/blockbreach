// Blockbench에서 뽑은 .gltf를 읽어 모델마다 도형 하나로 합친다. 뼈는 번호로 적어 셰이더가 움직인다.
import * as THREE from "three";
import { MODELS } from "../art/model";
import { type Packed, unitOf } from "../art/model/pack";

const files = import.meta.glob("../art/model/*.pack", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
export interface Model { name: string; pos: Float32Array; nor: Float32Array; uv: Float32Array; bone: Float32Array; idx: Uint32Array; img: HTMLImageElement; bones: { name: string; parent: number; at: THREE.Vector3 }[] }
const cache = new Map<string, Promise<Model>>();
export function loadModel(name: string): Promise<Model> {
  let p = cache.get(name); if (!p) cache.set(name, (p = read(name))); return p;
}
async function read(name: string): Promise<Model> {
  const raw = files[`../art/model/${name}.pack`]; if (!raw) throw new Error(`모델 파일이 없다: ${name}`);
  const d = JSON.parse(raw) as Packed, s = atob(d.geo), z = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) z[i] = s.charCodeAt(i);
  const u = new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  const img = new Image(); await new Promise<void>((ok, no) => { img.onload = () => ok(); img.onerror = () => no(new Error(`${name}: 텍스처`)); img.src = d.png; });
  const v = new DataView(u.buffer), n = d.n, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), nor = new Float32Array(n * 3), bone = new Float32Array(n), idx = new Uint32Array(d.ni); let o = 0;
  for (let i = 0; i < n * 3; i++, o += 2) pos[i] = v.getInt16(o, true) * d.s; for (let i = 0; i < n * 2; i++, o += 2) uv[i] = v.getUint16(o, true) / 65535; for (let i = 0; i < n * 3; i++) nor[i] = v.getInt8(o++) / 127; for (let i = 0; i < n; i++) bone[i] = u[o++]; for (let i = 0; i < d.ni; i++, o += 2) idx[i] = v.getUint16(o, true);
  const def = MODELS[name], names = def.bones.map((b) => b.name);
  return { name, pos, nor, uv, bone, idx, img, bones: def.bones.map((b) => ({ name: b.name, parent: b.parent ? names.indexOf(b.parent) : -1, at: new THREE.Vector3(...b.pivot).multiplyScalar(unitOf(name)) })) };
}
/** skip: 빼고 그릴 뼈의 이름. */
export function geometry(m: Model, skip?: string): THREE.BufferGeometry {
  if (skip) { const b = m.bones.findIndex((q) => q.name === skip); m = { ...m, idx: m.idx.filter((_, i) => m.bone[m.idx[i - (i % 3)]] !== b) }; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(m.pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(m.nor, 3)); g.setAttribute("uv", new THREE.BufferAttribute(m.uv, 2)); g.setAttribute("bone", new THREE.BufferAttribute(m.bone, 1)); g.setIndex(new THREE.BufferAttribute(m.idx, 1)); return g;
}
/** 멀리서 자글거리지 않게 두 번까지 줄인 그림을 함께 둔다. 더 줄이면 이웃한 면의 색이 섞인다. */
export function crispTexture(w: number, h: number, make: () => Uint8Array | Uint8ClampedArray): THREE.DataTexture {
  // 그래픽카드에 올린 뒤에는 사본을 버린다. 카드가 그림을 잃으면(절전 등) 다시 만들어 올린다
  let kept: ReturnType<typeof shrink> | null = null; const at = (l: number) => ({ width: w >> l, height: h >> l, get data() { return (kept ??= shrink(w, h, make()))[l].data; } });
  const t = new THREE.DataTexture(null, w, h, THREE.RGBAFormat); t.image = at(0) as unknown as typeof t.image; t.onUpdate = () => { kept = null; };
  t.mipmaps = [at(0), at(1), at(2)] as unknown as THREE.DataTexture["mipmaps"]; t.generateMipmaps = false; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
function shrink(w: number, h: number, data: Uint8Array | Uint8ClampedArray): { data: Uint8Array; width: number; height: number }[] {
  const levels = [{ data: new Uint8Array(data.buffer as ArrayBuffer, data.byteOffset, data.length), width: w, height: h }];
  for (let l = 0; l < 2; l++) { const p = levels[l], W = p.width >> 1, H = p.height >> 1, o = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 4; c++) { const a = (y * 2 * p.width + x * 2) * 4 + c; o[(y * W + x) * 4 + c] = (p.data[a] + p.data[a + 4] + p.data[a + p.width * 4] + p.data[a + p.width * 4 + 4] + 2) >> 2; } levels.push({ data: o, width: W, height: H }); }
  return levels;
}
export function pixels(img: HTMLImageElement): ImageData { const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const x = c.getContext("2d", { willReadFrequently: true })!; x.drawImage(img, 0, 0); return x.getImageData(0, 0, img.width, img.height); }
const tex = new Map<string, THREE.DataTexture>();
export function textureOf(m: Model): THREE.DataTexture { let t = tex.get(m.name); if (!t) tex.set(m.name, (t = crispTexture(m.img.width, m.img.height, () => pixels(m.img).data))); return t; }
export async function readPixels(url: string): Promise<ImageData> { const i = new Image(); await new Promise<void>((ok, no) => { i.onload = () => ok(); i.onerror = no; i.src = url; }); return pixels(i); }
/** 다시 쓰지 않을 것들의 도형, 재질, 그림을 그래픽 메모리에서 지운다. 모델의 그림(textureOf)은 다음에도 쓰므로 남긴다. */
export function discard(...roots: (THREE.Object3D | null | undefined)[]): void {
  const keep = new Set<unknown>(tex.values()), drop = (v: unknown) => { if (v instanceof THREE.Texture && !keep.has(v)) v.dispose(); };
  for (const r of roots) r?.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.material) return; if (!(o instanceof THREE.Sprite)) m.geometry?.dispose();
    for (const q of Array.isArray(m.material) ? m.material : [m.material]) { if (o instanceof THREE.Sprite) { q.dispose(); continue; } const u = (q as THREE.ShaderMaterial).uniforms; if (u) for (const [k, x] of Object.entries(u)) if (k !== "tVol") drop(x.value); q.dispose(); }
  });
  for (const r of roots) r?.removeFromParent();
}
