// 덩어리에서 방을 파낸 뒤, 드러난 면과 막히는 상자를 함께 뽑는다.
// 드러난 면은 빈 칸과 찬 칸의 사이에서만 나오므로 겹친 면이 생길 수 없고, 그림과 충돌이 어긋날 수 없다.
import { box, type Box } from "../sim/math";
import type { MapDef, Stuff } from "./types";

/** 면 하나. axis 0/1/2 = x/y/z, sign은 면이 보는 쪽. a와 b는 나머지 두 축의 범위. */
export interface Quad { axis: number; sign: number; d: number; a0: number; a1: number; b0: number; b1: number; mat: string; base: number; room: number; cutsA: number[]; cutsB: number[] }
export interface Solid extends Box { stuff: Stuff; walk: boolean; prop?: number }
export interface Shell { quads: Quad[]; solids: Solid[]; roomAt: (x: number, y: number, z: number) => number }

const uniq = (l: number[]) => { const s = [...l].sort((a, b) => a - b), o: number[] = []; for (const v of s) if (!o.length || v - o[o.length - 1] > 1e-5) o.push(v); return o; };
export const DOOR_W = 0.96, DOOR_H = 2.08, WALL = 0.2;

export function carveDoor(d: { x: number; z: number; y: number; axis: "x" | "z"; w?: number; h?: number }, reach = 0.17): Box {
  const w = (d.w ?? DOOR_W) / 2, h = d.h ?? DOOR_H;
  return d.axis === "x" ? box(d.x - w, d.y, d.z - reach, d.x + w, d.y + h, d.z + reach) : box(d.x - reach, d.y, d.z - w, d.x + reach, d.y + h, d.z + w);
}

export function buildShell(map: MapDef): Shell {
  // 칸: 0보다 크면 찬 칸(재질 번호+1), 0 이하면 빈 칸(방 번호의 음수, 0은 바깥)
  const boxes: Box[] = [...map.mass.map((m) => m.b), ...map.carve.map((c) => c.b), ...map.extras.map((e) => e.b), ...map.ground.map((g) => g.b), map.bounds];
  const rooms = map.rooms.flatMap((r, i) => r.rects.map((q) => ({ i, b: box(q[0], r.y, q[1], q[2], r.y + r.h, q[3]) })));
  const doors = map.doors.map((d) => carveDoor(d));
  const wins = map.windows.map((w) => { const c = carveDoor({ ...w, h: w.h }); c.y0 += w.sill; c.y1 += w.sill; return c; });
  for (const l of [rooms.map((r) => r.b), doors, wins]) boxes.push(...l);
  const X = uniq(boxes.flatMap((b) => [b.x0, b.x1])), Y = uniq(boxes.flatMap((b) => [b.y0, b.y1])), Z = uniq(boxes.flatMap((b) => [b.z0, b.z1]));
  const nx = X.length - 1, ny = Y.length - 1, nz = Z.length - 1, at = (i: number, j: number, k: number) => (j * nz + k) * nx + i;
  const cell = new Int16Array(nx * ny * nz), tint = new Int16Array(nx * ny * nz);
  const mats: { mat: string | null; stuff: Stuff; walk: boolean; /** 문턱: 밟는 바닥만 다른 재질 */ sill?: string }[] = [];
  const idx = (l: number[], v: number) => { let a = 0, b = l.length - 1; while (a < b) { const m = (a + b) >> 1; if (l[m] < v - 1e-5) a = m + 1; else b = m; } return a; };
  const fill = (b: Box, v: number, t = 0) => {
    const i0 = idx(X, b.x0), i1 = idx(X, b.x1), j0 = idx(Y, b.y0), j1 = idx(Y, b.y1), k0 = idx(Z, b.z0), k1 = idx(Z, b.z1);
    for (let j = j0; j < j1; j++) for (let k = k0; k < k1; k++) for (let i = i0; i < i1; i++) { cell[at(i, j, k)] = v; tint[at(i, j, k)] = t; }
  };
  const mat = (m: string | null, stuff: Stuff, walk: boolean) => (mats.push({ mat: m, stuff, walk }), mats.length);
  for (const g of map.ground) fill(g.b, mat(g.mat, "soil", true));
  for (const m of map.mass) fill(m.b, mat(m.mat, m.stuff, true));
  // 안쪽 벽(바깥 덩어리의 속)은 석고, 바깥 껍데기는 덩어리의 재질. 벽의 두께로 가린다
  rooms.forEach((r) => fill(r.b, -(r.i + 1)));
  map.carve.forEach((c) => { const m = mat(c.mat, "wood", true); mats[m - 1].sill = c.sill; fill(c.b, -200, m); });
  doors.forEach((b) => { const t = mat("trim", "wood", true); mats[t - 1].sill = map.id === "hq" ? "concrete" : "stair"; fill(b, -200, t); });
  wins.forEach((b) => fill(b, -200, mat("trim", "wood", true)));
  for (const e of map.extras) if (!e.ghost) fill(e.b, mat(e.mat, e.stuff, e.walk ?? false));
  const isExtra = new Set<number>();
  let q0 = map.ground.length + map.mass.length + map.carve.length + doors.length + wins.length;
  map.extras.forEach((e) => { if (!e.ghost) isExtra.add(++q0); });
  const isGround = (v: number) => v <= map.ground.length;

  const quads: Quad[] = [];
  const dims = [nx, ny, nz], L = [X, Y, Z];
  const get = (p: number[]) => (p[0] < 0 || p[1] < 0 || p[2] < 0 || p[0] >= nx || p[1] >= ny || p[2] >= nz ? 0 : cell[at(p[0], p[1], p[2])]);
  const tintAt = (p: number[]) => (p[0] < 0 || p[1] < 0 || p[2] < 0 || p[0] >= nx || p[1] >= ny || p[2] >= nz ? 0 : tint[at(p[0], p[1], p[2])]);
  for (let axis = 0; axis < 3; axis++) {
    // 가로 a, 세로 b: 벽은 (수평, y), 바닥은 (x, z)
    const ax = axis === 0 ? 2 : 0, bx = axis === 1 ? 2 : 1, na = dims[ax], nb = dims[bx];
    for (const sign of [1, -1])
      for (let s = 0; s < dims[axis]; s++) {
        const key = new Array<string>(na * nb).fill("");
        for (let b = 0; b < nb; b++)
          for (let a = 0; a < na; a++) {
            const p = [0, 0, 0]; p[axis] = s; p[ax] = a; p[bx] = b;
            const v = get(p); if (v <= 0) continue;
            const q = p.slice(); q[axis] += sign;
            if (q[axis] < 0 || (q[1] < 0)) continue;
            const o = get(q); if (o > 0) continue;
            // 맵의 옆 끝과 맨 밑은 보이지 않는다
            if (axis !== 1 && (q[axis] >= dims[axis])) continue;
            const m = mats[v - 1], room = o === -200 || o === 0 ? -1 : -o - 1;
            let name = m.mat ?? "", base = 0;
            if (isExtra.has(v) || isGround(v)) base = isExtra.has(v) ? 0 : 0;
            else if (o === -200) { const t = mats[tintAt(q) - 1]; name = axis === 1 && sign > 0 && t.sill ? t.sill : t.mat!; }
            else if (room >= 0) {
              const r = map.rooms[room];
              name = axis === 1 ? (sign > 0 ? r.floor : r.ceil) : r.wall; base = r.y;
            }
            if (!name) continue;
            key[b * na + a] = `${name}|${base}|${room}`;
          }
        // 같은 것끼리 큰 네모로 묶는다
        for (let b = 0; b < nb; b++)
          for (let a = 0; a < na; a++) {
            const k = key[b * na + a]; if (!k) continue;
            let w = 1; while (a + w < na && key[b * na + a + w] === k) w++;
            let h = 1;
            grow: while (b + h < nb) { for (let i = 0; i < w; i++) if (key[(b + h) * na + a + i] !== k) break grow; h++; }
            for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) key[(b + j) * na + a + i] = "";
            const [name, base, room] = k.split("|");
            quads.push({ axis, sign, d: L[axis][sign > 0 ? s + 1 : s], a0: L[ax][a], a1: L[ax][a + w], b0: L[bx][b], b1: L[bx][b + h], mat: name, base: +base, room: +room, cutsA: L[ax].slice(a, a + w + 1), cutsB: L[bx].slice(b, b + h + 1) });
          }
      }
  }

  // 막히는 상자: 찬 칸을 재질끼리 묶는다
  const solids: Solid[] = [], done = new Uint8Array(cell.length);
  const same = (v: number, u: number) => u > 0 && mats[v - 1].stuff === mats[u - 1].stuff && mats[v - 1].walk === mats[u - 1].walk;
  for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    const v = cell[at(i, j, k)]; if (v <= 0 || done[at(i, j, k)]) continue;
    const ok = (a: number, b: number, c: number) => !done[at(a, b, c)] && same(v, cell[at(a, b, c)]);
    let w = 1; while (i + w < nx && ok(i + w, j, k)) w++;
    let d = 1; gd: while (k + d < nz) { for (let a = 0; a < w; a++) if (!ok(i + a, j, k + d)) break gd; d++; }
    let h = 1; gh: while (j + h < ny) { for (let c = 0; c < d; c++) for (let a = 0; a < w; a++) if (!ok(i + a, j + h, k + c)) break gh; h++; }
    for (let b = 0; b < h; b++) for (let c = 0; c < d; c++) for (let a = 0; a < w; a++) done[at(i + a, j + b, k + c)] = 1;
    solids.push({ ...box(X[i], Y[j], Z[k], X[i + w], Y[j + h], Z[k + d]), stuff: mats[v - 1].stuff, walk: mats[v - 1].walk });
  }
  const find = (l: number[], v: number) => { if (v < l[0] || v >= l[l.length - 1]) return -1; let a = 0, b = l.length - 2; while (a < b) { const m = (a + b + 1) >> 1; if (l[m] <= v) a = m; else b = m - 1; } return a; };
  const roomAt = (x: number, y: number, z: number) => {
    const i = find(X, x), j = find(Y, y), k = find(Z, z);
    if (i < 0 || j < 0 || k < 0) return -1;
    const v = cell[at(i, j, k)];
    return v < 0 && v > -200 ? -v - 1 : -1;
  };
  return { quads, solids, roomAt };
}
