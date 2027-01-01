// 밤의 밝기: 맵마다 등의 세기와 벽에서 되튀는 빛을 정하고, 불을 꺼 둔 방의 천장 등을 뺀다. 머리맡 등처럼 낮은 등은 남는다.
import type { MapDef } from "./types";

export function unlit(D: MapDef, mood: { lamp: number; bounce: number }, off: string[] = []): MapDef {
  const at = (x: number, y: number, z: number) => D.rooms.find((r) => off.includes(r.id) && y > r.y + 1.9 && y < r.y + r.h + 0.2 && r.rects.some((q) => x > q[0] && x < q[2] && z > q[1] && z < q[3]));
  for (const id of off) if (!D.rooms.some((r) => r.id === id)) throw new Error(`${D.id}: 그런 방이 없다: ${id}`);
  return { ...D, mood, lamps: D.lamps.filter((l) => !at(l.x, l.y, l.z)), props: D.props.map((p) => (/_lamp$/.test(p.m) && at(p.x, p.y ?? 0, p.z) ? { ...p, off: true } : p)) };
}
