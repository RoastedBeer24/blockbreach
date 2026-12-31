// 화질의 항목과 단계. 자동은 처음 켤 때 이 컴퓨터를 재어 단계를 고르고, 놀면서 다시 맞춘다 (pace.ts).
export interface Look { /** 그리는 점 (1이 원래 크기) */ scale: number; /** 그림자: 0 끔, 1 내 손전등, 2 모두 */ shadow: number; /** 함께 비추는 손전등의 수 */ lights: number; /** 연기와 파편 (0~1) */ fx: number; /** 방 안의 소품까지 그리는 거리 (m) */ far: number }
export const RUNGS: readonly Look[] = [
  { scale: 1, shadow: 2, lights: 6, fx: 1, far: 99 },
  { scale: 1, shadow: 1, lights: 6, fx: 1, far: 99 },
  { scale: 1, shadow: 0, lights: 4, fx: 0.7, far: 99 },
  { scale: 0.85, shadow: 0, lights: 4, fx: 0.7, far: 26 },
  { scale: 0.7, shadow: 0, lights: 3, fx: 0.3, far: 26 },
  { scale: 0.55, shadow: 0, lights: 2, fx: 0.3, far: 14 },
];
export const NAMES = ["최고", "높음", "보통", "낮음", "더 낮음", "가장 낮음"];
/** 직접 고르는 항목과 고를 수 있는 값. */
export const PARTS: { k: keyof Look; name: string; note: string; l: [number, string][] }[] = [
  { k: "scale", name: "해상도", note: "가장 크게 빨라진다", l: [[1, "100%"], [0.85, "85%"], [0.7, "70%"], [0.55, "55%"]] },
  { k: "shadow", name: "그림자", note: "손전등이 드리우는 그림자", l: [[0, "끔"], [1, "내 손전등"], [2, "팀 전체"]] },
  { k: "lights", name: "손전등 수", note: "한꺼번에 비추는 불빛", l: [[2, "2"], [3, "3"], [4, "4"], [6, "6"]] },
  { k: "fx", name: "연기와 파편", note: "총구 연기, 먼지, 탄피", l: [[0.3, "적게"], [0.7, "보통"], [1, "많이"]] },
  { k: "far", name: "시야 거리", note: "멀리 있는 방 안의 소품", l: [[14, "가까이"], [26, "보통"], [99, "끝까지"]] },
];
/** 한 장을 그리는 데 걸린 시간(ms, 가장 좋은 화질로)으로 처음 단계를 고른다. 60장에 16.7ms이므로 여유를 둔다. */
export const rate = (ms: number): number => { const l = [8, 11, 15, 20, 28]; const i = l.findIndex((m) => ms <= m); return i < 0 ? 5 : i; };
/** 저장된 값이 이상하면 가장 가까운 값으로. */
export const tidy = (o: Partial<Look> | undefined): Look => { const r = { ...RUNGS[1] }; for (const p of PARTS) { const v = o?.[p.k]; if (typeof v === "number" && Number.isFinite(v)) r[p.k] = p.l.reduce((a, b) => (Math.abs(b[0] - v) < Math.abs(a[0] - v) ? b : a))[0]; } return r; };
