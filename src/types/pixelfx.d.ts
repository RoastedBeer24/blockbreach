// pixelfx는 타입 선언이 없는 순수 JS 라이브러리라서, 이 프로젝트가 쓰는 부분만 적어 둔다.

declare module "pixelfx" {
  export interface Frame {
    w: number;
    h: number;
    ox: number;
    oy: number;
    /** 색 버퍼. 메모리 배치는 R, G, B, A 바이트 순서다. */
    color: Uint32Array;
    /** 더해지는 빛 버퍼. */
    light: Uint32Array;
  }
  export interface FxMeta {
    name?: string;
    desc?: string;
    size: [number, number];
    origin: [number, number];
    duration: number;
    loop: boolean;
    fps: number;
    actor?: number;
    options?: Record<string, unknown>;
  }
  export interface FxModule {
    meta: FxMeta;
    create?: (o: unknown) => unknown;
    draw?: unknown;
    drawBack?: unknown;
    act?: unknown;
  }
  export interface FxInstance {
    meta: FxMeta;
    options: Record<string, unknown>;
    readonly t: number;
    update(dt: number): void;
    draw(frame: Frame, layer?: "back" | "front"): void;
    stop(): void;
    done(): boolean;
  }
  export type Col = number;
  type Fn<T> = T | ((...a: number[]) => T);
  export class Painter {
    constructor(frame: Frame);
    w: number;
    h: number;
    reset(): this;
    place(x: number, y: number, flip?: boolean, angle?: number): this;
    px(x: number, y: number, c: Col): void;
    dot(x: number, y: number, c: Col, a?: number): void;
    blend(x: number, y: number, c: Col, a: number): void;
    disc(x: number, y: number, r: number, c: Fn<Col>, a: Fn<number>): void;
    get(x: number, y: number): number;
    light(x: number, y: number, c: Col, k?: number): void;
    shade(x0: number, y0: number, x1: number, y1: number, fn: (x: number, y: number, out: { c: number; a: number; l: number; k: number }) => number | void): void;
    line(x0: number, y0: number, x1: number, y1: number, c: Fn<Col>, a?: Fn<number>): void;
    polyline(pts: number[][], c: Fn<Col>, a?: Fn<number>): void;
    beam(x0: number, y0: number, x1: number, y1: number, w: number, c: Fn<Col>, a?: Fn<number>): void;
    circle(x: number, y: number, r: number, c: Fn<Col>, a?: Fn<number>): void;
    ellipse(x: number, y: number, rx: number, ry: number, c: Fn<Col>, a?: Fn<number>): void;
    ring(x: number, y: number, r: number, w: number, c: Fn<Col>, a?: Fn<number>): void;
    rect(x: number, y: number, w: number, h: number, c: Fn<Col>, a?: Fn<number>): void;
    poly(pts: number[][], c: Fn<Col>, a?: Fn<number>): void;
    tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: Fn<Col>, a?: Fn<number>): void;
    glow(x: number, y: number, r: number, c: Col, k?: number): void;
    sprite(rows: string[], pal: Record<string, string | number>, x: number, y: number, opts?: Record<string, unknown>): void;
    text(str: string, x: number, y: number, c: Fn<Col>, opts?: Record<string, unknown>): void;
  }
  export function createFrame(w: number, h: number, ox?: number, oy?: number): Frame;
  export function clearFrame(f: Frame): Frame;
  export function painterFor(f: Frame): Painter;
  export function createFx(mod: FxModule, o?: Record<string, unknown>): FxInstance;
  export function composite(f: Frame, out: Uint8ClampedArray | Uint8Array, bg?: number | Uint32Array | null, lightK?: number): Uint8ClampedArray | Uint8Array;

  export const PAL: Record<string, string[]>;
  export const RAMP: Record<string, number[]>;
  export const WHITE: number;
  export function hex(h: string | number): number;
  export function rgb(r: number, g: number, b: number): number;
  export function mix(a: number, b: number, t: number): number;
  export function scale(c: number, k: number): number;
  export function luma(c: number): number;
  export function fit(r: (string | number)[], n: number): number[];
  export function at(r: number[], t: number): number;
  export function ramp(list: string[]): number[];

  export const TAU: number;
  export function clamp(x: number, a?: number, b?: number): number;
  export function lerp(a: number, b: number, t: number): number;
  export function smooth(e0: number, e1: number, x: number): number;
  export function hash(...ns: number[]): number;
  export function rand(...ns: number[]): number;
  export function noise2(x: number, y: number, seed?: number): number;
  export function tileNoise(x: number, y: number, px?: number, py?: number, seed?: number): number;
  export function tileFbm(x: number, y: number, px?: number, py?: number, seed?: number, octaves?: number): number;
  export const P: Record<string, number>;
  export const PF: Record<string, number>;
  export class Particles { constructor(o: { rng: Rng; ground?: (x: number) => number; sparks?: number[]; haze?: number }); spawn(kind: number, x: number, y: number, vx: number, vy: number, life: number, color?: number, size?: number, delay?: number, flags?: number): void; update(dt: number): void; draw(p: Painter, layer?: string): void }
  export class Lights { add(x: number, y: number, r: number, c: number, k: number, life: number): void; update(dt: number): void; draw(p: Painter): void }
  export function sparkle(p: Painter, x: number, y: number, arm: number, c: number, tip?: number, k?: number): void;
  export function flare(p: Painter, x: number, y: number, L: number, k: number, ramp: number[]): void;
  export function fbm(x: number, y: number, seed?: number, octaves?: number): number;
  export class Rng {
    constructor(seed?: number);
    next(): number;
    range(a: number, b: number): number;
    int(a: number, b: number): number;
    chance(p: number): boolean;
    sign(): number;
    pick<T>(list: T[]): T;
    gauss(): number;
  }

  export interface Posed {
    n: number;
    xs: ArrayLike<number>;
    ys: ArrayLike<number>;
    color: ArrayLike<number>;
    src: ArrayLike<number>;
    ink: ArrayLike<number>;
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  }
  export type Pose = Record<string, number | string | boolean | undefined>;
  export function posed(pose: Pose): Posed;
  export const STAND: Pose;
  export const READY: Pose;
}

declare module "pixelfx/fx/*" {
  import type { FxMeta } from "pixelfx";
  export const meta: FxMeta;
  export const create: ((o: unknown) => unknown) | undefined;
  export const draw: unknown;
  export const drawBack: unknown;
  export const act: unknown;
}

