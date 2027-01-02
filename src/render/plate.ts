// 방패의 유리창과 맞은 자국. 방패의 몸은 다른 장비처럼 뼈로 그리고, 비치는 것만 여기서 얹는다.
import * as THREE from "three";
import { SHIELD } from "../art/model/entry";
import { PLATE } from "../sim/tools";

const crack = (() => {
  const n = 32, px = new Uint8Array(n * n * 4), put = (x: number, y: number, v: number, a: number) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= n || y >= n) return; const o = (y * n + x) * 4; if (px[o + 3] < a) px.set([v, v, v, a], o); };
  for (let k = 0; k < 9; k++) { let a = (k / 9) * 6.283 + (k % 3) * 0.2, x = 15.5, y = 15.5; for (let i = 0; i < 8 + ((k * 5) % 8); i++) { x += Math.cos(a); y += Math.sin(a); a += Math.sin(k * 7 + i * 1.7) * 0.3; put(x, y, 236, 210 - i * 11); } }
  for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (Math.hypot(x, y) < 3.3) put(15.5 + x, 15.5 + y, Math.hypot(x, y) < 1.7 ? 24 : 225, 235); const t = new THREE.DataTexture(px, n, n, THREE.RGBAFormat); t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
})();
const dent = (() => { const n = 12, px = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = Math.hypot(x - 5.5, y - 5.5), o = (y * n + x) * 4; if (d < 1.7) px.set([10, 11, 13, 255], o); else if (d < 3.3) px.set([150, 154, 160, 235], o); else if (d < 4.8 && (x * 7 + y * 3) % 3) px.set([74, 78, 84, 150], o); } const t = new THREE.DataTexture(px, n, n, THREE.RGBAFormat); t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const [X0, Y0, X1, Y1] = SHIELD.win, W = (X1 - X0) / 100, H = (Y1 - Y0) / 100;
export class Pane {
  readonly root = new THREE.Group(); private marks: THREE.Mesh[] = []; private glass: THREE.Mesh;
  constructor(private view: boolean) {
    this.root.matrixAutoUpdate = false; this.root.visible = false;
    this.glass = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: "varying vec2 q; void main(){ q = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "varying vec2 q; void main(){ float e = max(abs(q.x), abs(q.y)), s = smoothstep(0.12, 0.0, abs(q.x + q.y * 0.45 + 0.5) - 0.1) + 0.6 * smoothstep(0.05, 0.0, abs(q.x + q.y * 0.45 + 0.12) - 0.03); gl_FragColor = vec4(mix(vec3(0.34, 0.46, 0.5), vec3(0.18, 0.26, 0.28), smoothstep(0.6, 1.0, e)) + s * 0.25, 0.10 + 0.22 * smoothstep(0.72, 1.0, e) + s * 0.07); }" }));
    this.glass.position.set((X0 + X1) / 200, (Y0 + Y1) / 200, SHIELD.z / 100); this.glass.renderOrder = view ? 16 : 5; this.root.add(this.glass);
  }
  /** M은 방패의 행렬. dents는 가운데 아래에서 잰 미터. */
  set(M: THREE.Matrix4, dents: { u: number; v: number }[], on: boolean): void {
    this.root.visible = on; if (!on) return; this.root.matrix.copy(M); this.root.matrixWorldNeedsUpdate = true;
    dents.forEach((d, i) => { let m = this.marks[i]; if (!m) { m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.renderOrder = this.view ? 17 : 6; this.marks.push(m); this.root.add(m); }
      const y = d.v - 0.48, g = d.u * 100 > X0 && d.u * 100 < X1 && y * 100 > Y0 && y * 100 < Y1, t = m.material as THREE.MeshBasicMaterial; if (t.map !== (g ? crack : dent)) { t.map = g ? crack : dent; t.needsUpdate = true; } m.scale.setScalar(g ? 0.105 : 0.034); const side = Math.max(0, Math.abs(d.u) - 0.14); m.position.set(d.u, y, g ? SHIELD.z / 100 - 0.004 : -0.0855 + side * 0.27); m.rotation.set(0, g ? 0 : -Math.sign(d.u) * (side ? 0.26 : 0), ((i * 37) % 7) * 0.4); m.visible = !this.view || g; });
    for (let i = dents.length; i < this.marks.length; i++) this.marks[i].visible = false;
  }
  dispose(): void { this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); }
}
/** 든 방패의 자리: 규칙이 막는 네모와 같은 곳. */
export function held(x: number, y: number, z: number, yaw: number, eyeH: number, guard: number, lean: number): THREE.Matrix4 {
  const top = eyeH + PLATE.top - (1 - guard) * 0.5; return new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeTranslation(PLATE.x + lean * 0.34, Math.max(top, 0.03 + PLATE.tall) - SHIELD.top / 100, PLATE.z - SHIELD.z / 100));
}
/** 등에 멘 자리 (가슴 뼈의 행렬에 곱한다). */
export const BACK: Record<string, THREE.Matrix4> = {
  shield: new THREE.Matrix4().makeTranslation(0, 1.18, 0.285).multiply(new THREE.Matrix4().makeRotationY(Math.PI)),
  bunker: new THREE.Matrix4().makeTranslation(0, 1.18, 0.3).multiply(new THREE.Matrix4().makeRotationY(Math.PI)),
  halligan: new THREE.Matrix4().makeTranslation(0.02, 1.2, 0.27).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.PI / 2, 0, 0.5, "ZXY"))),
  ram: new THREE.Matrix4().makeTranslation(0, 1.27, 0.41).multiply(new THREE.Matrix4().makeRotationY(Math.PI)).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)),
  charge: new THREE.Matrix4().makeTranslation(-0.13, 1.18, 0.25),
  ladder: new THREE.Matrix4().makeTranslation(0, 1.06, 0.235),
  camera: new THREE.Matrix4().makeTranslation(-0.01, 1.05, 0.245),
  medkit: new THREE.Matrix4().makeTranslation(0, 1.0, 0.245),
  drone: new THREE.Matrix4().makeTranslation(0, 1.12, 0.27).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)),
  robot: new THREE.Matrix4().makeTranslation(0, 0.99, 0.25).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)),
};
