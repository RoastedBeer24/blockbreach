// 등불을 미리 비춰 본다: 벽과 바닥의 빛(라이트맵)과, 움직이는 것들이 읽을 공간의 빛(볼륨).
//   npm run bake          맵이나 등, 가구를 고친 뒤에 돌린다 → src/assets/<맵>-light.png, <맵>-vol.png
// 빛은 세 갈래다: 빨강 = 집의 등, 초록 = 차가운 등, 파랑 = 하늘. 게임이 갈래마다 색을 입히고 켜고 끈다.
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { builtMap, MAPS, propSolids } from "../src/maps";
import { Rng } from "../src/sim/math";
import { charts, pack, VOLS } from "../src/render/lightmap";

const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
function png(w: number, h: number, rgb: Uint8Array): Buffer {
  const chunk = (type: string, d: Buffer) => { const b = Buffer.concat([Buffer.from(type, "ascii"), d]), l = Buffer.alloc(4), e = Buffer.alloc(4); let c = -1; for (const v of b) c = CRC[(c ^ v) & 255] ^ (c >>> 8); l.writeUInt32BE(d.length); e.writeUInt32BE((c ^ -1) >>> 0); return Buffer.concat([l, b, e]); };
  // 줄마다 이웃과의 차이가 가장 작은 거르개를 골라 크기를 절반으로 줄인다
  const L = w * 3, raw = Buffer.alloc((L + 1) * h), out = [0, 1, 2, 3, 4].map(() => new Uint8Array(L));
  for (let y = 0; y < h; y++) {
    const sum = [0, 0, 0, 0, 0];
    for (let i = 0; i < L; i++) { const v = rgb[y * L + i], a = i > 2 ? rgb[y * L + i - 3] : 0, b = y ? rgb[(y - 1) * L + i] : 0, c = y && i > 2 ? rgb[(y - 1) * L + i - 3] : 0, p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c].forEach((q, k) => { const d = (v - q) & 255; out[k][i] = d; sum[k] += d < 128 ? d : 256 - d; }); }
    const k = sum.indexOf(Math.min(...sum)); raw[y * (L + 1)] = k; raw.set(out[k], y * (L + 1) + 1);
  }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ih), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}
/** 해가 있는 쪽: 남쪽 하늘, 조금 동쪽. 낮인 맵(MapDef.day)에서만 쓴다 */ const SUN = ((v: number[]) => v.map((q) => q / Math.hypot(...v)))([0.34, 0.66, 0.67]);
const only = process.argv.slice(2);
for (const id of Object.keys(MAPS)) {
  if (only.length && !only.includes(id)) continue;
  const t0 = Date.now(), m = builtMap(id), V = VOLS[id], R = new Rng(7), D = m.def, S = 0.1, LAMP = 4.4 * (D.mood?.lamp ?? 1), BOUNCE = D.mood?.bounce ?? 0.62, /* 하늘이 보인다고 치는 거리 */ FAR = D.day ? 46 : 14;
  // 막힌 칸
  const gx = Math.ceil((V.nx * V.s) / S) + 4, gy = Math.ceil((V.ny * V.s) / S) + 14, gz = Math.ceil((V.nz * V.s) / S) + 4, ox = V.x - 0.2, oy = Math.min(-0.4, V.y - 0.45), oz = V.z - 0.2, grid = new Uint8Array(gx * gy * gz);
  const mark = (b: { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number }) => {
    const r = (lo: number, hi: number, o: number, n: number): [number, number] => { const f = (v: number) => (v - o) / S, c = Math.min(1, (hi - lo) / S) * 0.45; return [Math.max(0, Math.ceil(f(lo) + c - 1)), Math.min(n - 1, Math.floor(f(hi) - c))]; };
    const [x0, x1] = r(b.x0, b.x1, ox, gx), [y0, y1] = r(b.y0, b.y1, oy, gy), [z0, z1] = r(b.z0, b.z1, oz, gz);
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) grid.fill(1, (y * gz + z) * gx + x0, (y * gz + z) * gx + x1 + 1);
  };
  for (const s of m.shell.solids) mark(s);
  for (const p of D.props) if (!/lamp|rug|curtain|picture/.test(p.m)) for (const s of propSolids(p)) mark(s);
  const solid = (x: number, y: number, z: number) => { const i = Math.floor((x - ox) / S), j = Math.floor((y - oy) / S), k = Math.floor((z - oz) / S); return i >= 0 && j >= 0 && k >= 0 && i < gx && j < gy && k < gz && grid[(j * gz + k) * gx + i] === 1; };
  /** 막히는 데까지의 거리. 트였으면 max. */
  const cast = (x: number, y: number, z: number, dx: number, dy: number, dz: number, max: number): number => {
    let i = Math.floor((x - ox) / S), j = Math.floor((y - oy) / S), k = Math.floor((z - oz) / S), t = 0;
    const si = dx > 0 ? 1 : -1, sj = dy > 0 ? 1 : -1, sk = dz > 0 ? 1 : -1, ex = Math.abs(S / dx), ey = Math.abs(S / dy), ez = Math.abs(S / dz);
    let tx = ((i + (dx > 0 ? 1 : 0)) * S + ox - x) / dx, ty = ((j + (dy > 0 ? 1 : 0)) * S + oy - y) / dy, tz = ((k + (dz > 0 ? 1 : 0)) * S + oz - z) / dz;
    for (;;) {
      if (tx < ty && tx < tz) { t = tx; tx += ex; i += si; } else if (ty < tz) { t = ty; ty += ey; j += sj; } else { t = tz; tz += ez; k += sk; }
      if (t >= max || i < 0 || j < 0 || k < 0 || i >= gx || j >= gy || k >= gz) return max;
      if (grid[(j * gz + k) * gx + i]) return t;
    }
  };
  const N = V.nx * V.ny * V.nz, vol = new Float32Array(N * 3), next = new Float32Array(N * 3), inside = new Uint8Array(N);
  const sample = (v: Float32Array, x: number, y: number, z: number, o: number[]) => { const i = Math.max(0, Math.min(V.nx - 1, Math.round((x - V.x) / V.s))), j = Math.max(0, Math.min(V.ny - 1, Math.round((y - V.y) / V.s))), k = Math.max(0, Math.min(V.nz - 1, Math.round((z - V.z) / V.s))), q = ((j * V.nz + k) * V.nx + i) * 3; o[0] = v[q]; o[1] = v[q + 1]; o[2] = v[q + 2]; };
  /** 등에서 바로 오는 빛. n이 없으면 사방에서 받는다. */
  const direct = (x: number, y: number, z: number, n: number[] | null, o: number[], rays: number) => {
    o[0] = o[1] = o[2] = 0;
    if (D.day) { const c = n ? SUN[0] * n[0] + SUN[1] * n[1] + SUN[2] * n[2] : 0.55; if (c > 0) { let v = 0; for (let r = 0; r < rays; r++) { const a = SUN[0] + R.range(-0.012, 0.012), b = SUN[1], e = SUN[2] + R.range(-0.012, 0.012), L = Math.hypot(a, b, e); if (cast(x, y, z, a / L, b / L, e / L, 70) >= 70) v++; } o[2] += (v / rays) * c * 1.25; } }
    for (const l of D.lamps) {
      const X = l.x - x, Y = l.y - y, Z = l.z - z, d2 = X * X + Y * Y + Z * Z; if (d2 > 260) continue;
      const d = Math.sqrt(d2), c = n ? (X * n[0] + Y * n[1] + Z * n[2]) / d : 0.55; if (c <= 0) continue;
      let v = 0; for (let r = 0; r < rays; r++) { const a = X + R.range(-0.22, 0.22), b = Y - R.range(0, 0.06), e = Z + R.range(-0.22, 0.22), L = Math.hypot(a, b, e); if (cast(x, y, z, a / L, b / L, e / L, L - 0.12) >= L - 0.13) v++; }
      o[l.ch] += ((v / rays) * c * l.power * LAMP) / (d2 + 1.1);
    }
  };
  const tmp = [0, 0, 0], DIR: number[][] = []; for (let i = 0; i < 48; i++) { const y = 1 - ((i + 0.5) / 48) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; DIR.push([Math.cos(a) * r + 1e-6, y + 1e-6, Math.sin(a) * r + 1e-6]); }
  /** 둘레의 벽에서 되튄 빛과 하늘빛. */
  const gather = (v: Float32Array, x: number, y: number, z: number, n: number[] | null, o: number[], every: number) => {
    let W = 0; const s = [0, 0, 0];
    for (let i = R.int(0, every - 1); i < DIR.length; i += every) {
      const q = DIR[i], c = n ? q[0] * n[0] + q[1] * n[1] + q[2] * n[2] : 0.5; if (c <= 0.02) continue;
      W += c; const t = cast(x, y, z, q[0], q[1], q[2], FAR);
      if (t >= FAR) { s[2] += c * (q[1] > 0 ? 0.75 : 0.12) * D.sky; continue; }
      sample(v, x + q[0] * Math.max(0, t - 0.2), y + q[1] * Math.max(0, t - 0.2), z + q[2] * Math.max(0, t - 0.2), tmp); const k = BOUNCE * c * Math.min(1, 0.25 + t / 0.8); s[0] += tmp[0] * k; s[1] += tmp[1] * k; s[2] += tmp[2] * k;
    }
    if (W) for (let k = 0; k < 3; k++) o[k] = s[k] / W;
  };
  const o = [0, 0, 0], g = [0, 0, 0], dirv = new Float32Array(N * 3);
  const each = (f: (x: number, y: number, z: number, q: number) => void) => { for (let j = 0; j < V.ny; j++) for (let k = 0; k < V.nz; k++) for (let i = 0; i < V.nx; i++) f(V.x + i * V.s, V.y + j * V.s, V.z + k * V.s, (j * V.nz + k) * V.nx + i); };
  each((x, y, z, q) => { if (solid(x, y, z)) { inside[q] = 1; return; } direct(x, y, z, null, o, 6); dirv.set(o, q * 3); });
  vol.set(dirv);
  for (let b = 0; b < 2; b++) { each((x, y, z, q) => { if (inside[q]) return; gather(vol, x, y, z, null, g, b ? 1 : 2); for (let k = 0; k < 3; k++) next[q * 3 + k] = dirv[q * 3 + k] + g[k]; }); vol.set(next); }
  // 막힌 칸은 이웃한 빈 칸의 빛으로 채운다
  for (let r = 0; r < 2; r++) { const was = inside.slice(); each((_x, _y, _z, q) => { if (!was[q]) return; let n = 0; const s = [0, 0, 0]; for (const [p, lim] of [[1, V.nx], [V.nx, V.nz], [V.nx * V.nz, V.ny]]) for (const e of [q - p, q + p]) { void lim; if (e >= 0 && e < N && !was[e]) { n++; for (let k = 0; k < 3; k++) s[k] += vol[e * 3 + k]; } } if (n) { inside[q] = 0; for (let k = 0; k < 3; k++) vol[q * 3 + k] = s[k] / n; } }); }
  const out = new Uint8Array(N * 3).map((_, i) => pack(vol[i])); writeFileSync(`src/assets/${id}-vol.png`, png(V.nx, V.ny * V.nz, out));
  // ---- 라이트맵
  const Q = m.shell.quads, C = charts(Q), [W, H] = C.size, F = new Float32Array(W * H * 3), have = new Uint8Array(W * H);
  Q.forEach((q, i) => {
    const c = C.list[i], n = [0, 0, 0]; n[q.axis] = q.sign; const ax = q.axis === 0 ? 2 : 0, bx = q.axis === 1 ? 2 : 1, far = q.room < 0 && (q.a1 - q.a0) * (q.b1 - q.b0) > 40;
    for (let b = 0; b < c.h; b++) for (let a = 0; a < c.w; a++) {
      const p = [0, 0, 0], ia = Math.min(0.06, (q.a1 - q.a0) / 3), ib = Math.min(0.06, (q.b1 - q.b0) / 3); p[q.axis] = q.d + q.sign * 0.105; p[ax] = q.a0 + ia + ((q.a1 - q.a0 - 2 * ia) * a) / (c.w - 1); p[bx] = q.b0 + ib + ((q.b1 - q.b0 - 2 * ib) * b) / (c.h - 1);
      if (q.axis !== 1 && q.room < 0 && p[1] < -0.02) continue;
      // 가구에 가려 파묻힌 자리는 이웃의 빛으로 채운다
      if (solid(p[0], p[1], p[2])) continue;
      direct(p[0], p[1], p[2], n, o, far ? 2 : 7); gather(vol, p[0], p[1], p[2], n, g, far ? 3 : 1);
      const z = ((c.y + b) * W + c.x + a); have[z] = 1; for (let k = 0; k < 3; k++) F[z * 3 + k] = o[k] + g[k];
    }
  });
  for (let r = 0; r < 5; r++) { const was = have.slice(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const z = y * W + x; if (was[z]) continue; let n = 0; const s = [0, 0, 0]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H || !was[Y * W + X]) continue; n++; for (let k = 0; k < 3; k++) s[k] += F[(Y * W + X) * 3 + k]; } if (n) { have[z] = 1; for (let k = 0; k < 3; k++) F[z * 3 + k] = (s[k] / n) * (r > 1 ? 0.8 : 0.95); } } }
  const px = new Uint8Array(W * H * 3).map((_, i) => pack(F[i])); writeFileSync(`src/assets/${id}-light.png`, png(W, H, px));
  console.log(`${id}: 면 ${Q.length}, 막히는 상자 ${m.solids.length}, 라이트맵 ${W}x${H}, 볼륨 ${N}, ${((Date.now() - t0) / 1000).toFixed(1)}초`);
}
