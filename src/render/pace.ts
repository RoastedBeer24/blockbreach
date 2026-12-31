// 자동 화질: 느리면 한 단계 낮추고, 여유가 이어지면 되돌린다. 반 초마다 한 번 부른다. 단계는 grade.ts의 RUNGS.
import { RUNGS } from "./grade";

const LAST = RUNGS.length - 1;
export class Pace {
  /** 지금의 단계 (0이 가장 좋다) */ rung = 0; private slow = 0; private good = 0; /** 이만큼 (반 초씩) 이어서 좋으면 올린다 */ private wait = 20; private up = 999; private first = 0; private from = 0; private off = false;
  constructor(rung = 0) { this.rung = Math.max(0, Math.min(LAST, rung)); }
  /** 새 곳으로 갈 때. 배운 것(기다리는 시간)과 화질은 이어 간다. */
  fresh(): void { this.slow = this.good = 0; this.off = false; this.up = 999; this.first = 0; }
  tick(fps: number): number {
    if (this.off) return this.rung; this.up++;
    if (fps < 50) { this.good = 0; this.slow++; } else if (fps > 57) { this.good++; this.slow = Math.max(0, this.slow - 1); } else this.good = 0;
    if (this.slow >= 4) {
      this.slow = 0; if (!this.first) (this.first = fps), (this.from = this.rung);
      if (this.rung < LAST) { if (this.up < 20) this.wait = Math.min(240, this.wait * 2); this.rung++; } // 올리자마자 다시 느려지면 다음에는 더 오래 지켜본다
      else if (this.from < LAST && fps < this.first * 1.1) { this.rung = this.from; this.off = true; } // 줄여도 빨라지지 않는다. 화면이 30번만 바뀌거나 다른 데가 느린 것이니 흐리게 둘 까닭이 없다
    } else if (this.good >= this.wait && this.rung > 0) { this.good = 0; this.up = 0; this.first = 0; this.rung--; }
    return this.rung;
  }
}
