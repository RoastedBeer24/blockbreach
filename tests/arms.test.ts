// 1인칭의 팔: 늘어나지 않고, 손목이 사람보다 더 꺾이지 않고, 손이 지나가는 자리에서 멈칫하지 않는다
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { HAND_BONES } from "../src/art/model/gear";
import { CURL, layHand } from "../src/render/hands";
import { glide, pass } from "../src/render/view";
const ix = (n: string) => HAND_BONES.findIndex((b) => b.name === n), col = (m: THREE.Matrix4, i: number) => new THREE.Vector3().setFromMatrixColumn(m, i);
describe("1인칭 팔", () => {
  it("손이 어디에 있고 어디를 보든 길이가 같고, 팔은 아래에서 올라오고, 손목은 되도록 62도 안쪽이다", () => {
    const out = HAND_BONES.map(() => new THREE.Matrix4()); let r = 7, ok = 0; const R = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 400; i++) for (const s of ["R", "L"] as const) {
      const m = new THREE.Matrix4().compose(new THREE.Vector3((R() - 0.5) * 0.8, -0.5 + R() * 0.7, -0.2 - R() * 0.9), new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6)), new THREE.Vector3(1, 1, 1)); layHand(out, s, m, CURL.flat, new THREE.Vector3(s === "R" ? 0.27 : -0.3, -0.42, 0.1));
      const F = out[ix(`fore${s}`)], U = out[ix(`upper${s}`)], w = col(m, 3); expect(col(F, 2).length()).toBeCloseTo(1, 4); expect(col(U, 2).length()).toBeCloseTo(1, 4); expect(col(U, 3).distanceTo(w)).toBeCloseTo(0.28, 4); const Z = col(F, 2), a = (col(m, 2).angleTo(Z) * 180) / Math.PI; expect(Z.y).toBeLessThan(0.16); if (a < 62) ok++;
    }
    expect(ok).toBeGreaterThan(400); // 아래에서 올라올 수 없는 자리만 예외다
  });
  it("지나치는 자리에서는 멈추지 않고, 머무는 자리에서는 멈춘다", () => {
    const K = [[0, "a"], [0.3, "b"], [0.6, "c"], [0.8, "c"], [1, "a"]] as const, v = (i: number, t: number) => (pass(K, i, t + 1e-4) - pass(K, i, t - 1e-4)) / 2e-4; expect(v(0, 0.299)).toBeGreaterThan(1.5); expect(Math.abs(v(1, 0.599))).toBeLessThan(0.2); for (let i = 0; i < 4; i++) { expect(pass(K, i, K[i][0])).toBeCloseTo(0); expect(pass(K, i, K[i + 1][0])).toBeCloseTo(1); }
    const G = [[0, 0], [0.3, 4], [0.5, 5], [1, 0]]; for (let i = 0; i < 3; i++) for (let t = G[i][0]; t <= G[i + 1][0]; t += 0.01) { const q = glide(G, i, 1, t); expect(q).toBeGreaterThan(-1e-6); expect(q).toBeLessThan(5 + 1e-6); }
  });
});
