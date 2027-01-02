// 맵을 적는 형식. 건물은 꽉 찬 덩어리에서 방과 문과 창을 파내어 만든다 (solid.ts).
import type { Box } from "../sim/math";

export type Stuff = "brick" | "plaster" | "wood" | "metal" | "glass" | "cloth" | "stone" | "soil" | "ceramic";
export interface RoomDef { id: string; name: string; rects: [number, number, number, number][]; y: number; h: number; wall: string; floor: string; ceil: string; /** 찬 김: 1미터마다 가려지는 정도 */ fog?: number; /** 불이 붙는 증기가 차 있다 (fumes.ts) */ fumes?: boolean }
/** axis: 문이 놓인 벽이 뻗은 쪽. "x"면 벽이 x로 뻗고 문은 z로 지난다. */
export interface DoorDef { x: number; z: number; y: number; axis: "x" | "z"; w?: number; h?: number; model: string; locked?: boolean; name?: string; shut?: boolean }
export interface WindowDef { x: number; z: number; y: number; axis: "x" | "z"; w: number; h: number; sill: number; bare?: boolean }
export interface PropDef { m: string; x: number; z: number; y?: number; turn?: number; /** 꺼진 등 */ off?: boolean }
/** ch 0: 따뜻한 등, 1: 차가운 등. */
export interface Lamp { x: number; y: number; z: number; power: number; ch: 0 | 1; r?: number }
export interface Extra { b: Box; mat: string; stuff: Stuff; ghost?: boolean; walk?: boolean }
export interface Spot { x: number; z: number; y: number; yaw?: number; room: string }
export interface MapDef {
  id: string;
  /** 임무의 이름 */
  name?: string;
  /** 층마다의 바닥 높이. 없으면 [0, 3] */
  floors?: number[];
  mass: { b: Box; mat: string; stuff: Stuff }[];
  rooms: RoomDef[];
  carve: { b: Box; mat: string; /** 바닥만 다른 재질 */ sill?: string }[];
  extras: Extra[];
  doors: DoorDef[];
  windows: WindowDef[];
  props: PropDef[];
  lamps: Lamp[];
  ground: { b: Box; mat: string }[];
  bounds: Box;
  spawn: { x: number; y: number; z: number; yaw: number }[];
  /** 옥상에서 시작할 때의 자리 */
  roof?: MapDef["spawn"];
  /** 더 고를 수 있는 시작 자리 */
  starts?: Record<string, MapDef["spawn"]>;
  sus: Spot[];
  civ: Spot[];
  sky: number;
  /** 한낮: 해가 창으로 들고, 비가 오지 않으며, 땅 위에서는 불이 꺼져도 밝다 */
  day?: boolean;
  /** 비 갠 새벽: 동쪽 하늘이 밝아 오고 비가 오지 않는다 */
  dawn?: boolean;
  /** 등의 세기와 벽에서 되튀는 빛 (unlit.ts). 없으면 그대로 */
  mood?: { lamp: number; bounce: number };
  /** 임무의 세기: 용의자 수, 소총수가 나올 확률, 그가 방탄조끼를 입을 확률, 인질극 확률, 쉬움 0..1 */
  tune?: { sus: [number, number]; heavy: number; vest: number; hostage: number; ease: number };
  /** 걸거나 눕혀 둔 총과 장비. rot은 도 (YXZ). */
  show?: { m: string; x: number; y: number; z: number; rot: [number, number, number] }[];
  /** 다가가서 쓰는 자리. */
  uses: { k: string; label: string; x: number; y: number; z: number; r: number; /** 앉아서 바라보는 쪽 */ yaw?: number; /** 고르는 자리의 번호 */ n?: number }[];
}
