// 손전등의 그림자: 불빛의 자리에서 깊이만 먼저 그려 두고, 비출 때 가려졌는지 견준다. 여러 불빛이 그림 한 장을 나누어 쓴다.
import * as THREE from "three";
import { shared, SPOTS } from "./material";

const COLS = 3, NEAR = 0.16;
export class Shade {
  private rt: THREE.WebGLRenderTarget | null = null; private size = 0; private many = 0; private cam = new THREE.PerspectiveCamera(60, 1, NEAR, 30); private list: { m: THREE.Mesh; mat: THREE.Material }[] = []; private bias = new THREE.Matrix4();
  /** 그림자가 없을 때 꽂아 두는 빈 그림. 비워 두면 셰이더가 통째로 멈춘다 */ private none: THREE.DepthTexture;
  constructor(private gl: THREE.WebGLRenderer) { this.none = this.empty(); }
  /** 그래픽 연결이 끊겼다 이어진 뒤 다시 만든다. */ renew(): void { const m = this.mode; this.many = -1; this.none = this.empty(); this.set(m); }
  private empty(): THREE.DepthTexture { const gl = this.gl, d = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; const rt = new THREE.WebGLRenderTarget(4, 4, { depthTexture: d }); gl.setRenderTarget(rt); gl.clear(true, true, false); gl.setRenderTarget(null); shared.tShade.value = d; return d; }
  private mode = 0;
  /** 0이면 모두 치운다. */
  set(mode: number): void {
    this.mode = mode;
    const many = mode === 0 ? 0 : mode === 1 ? 1 : SPOTS, size = mode === 1 ? 1024 : 768; if (many === this.many) return; this.many = many; this.size = size; this.rt?.depthTexture?.dispose(); this.rt?.dispose(); this.rt = null; shared.tShade.value = this.none; shared.uShN.value = 0; if (!many) return;
    const W = size * Math.min(many, COLS), H = size * Math.ceil(many / COLS), d = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
    this.rt = new THREE.WebGLRenderTarget(W, H, { depthTexture: d, format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); /* 불이 모두 꺼진 채로 시작해도 쓸 수 있게 한 번 비워 둔다. 한 번도 그리지 않은 그림을 꽂으면 화면이 통째로 비어 버린다 */ const was = this.gl.getRenderTarget(); this.gl.setRenderTarget(this.rt); this.gl.clear(true, true, false); this.gl.setRenderTarget(was); this.rt.scissorTest = true; shared.tShade.value = d; shared.uShS.value.set(1 / W, 1 / H);
  }
  /** 앞에서부터 켜진 불빛마다 깊이를 그린다. own은 첫 불빛(내 것)이 비추지 않는 것: 나의 몸. */
  render(gl: THREE.WebGLRenderer, scene: THREE.Scene, mine: boolean): void {
    const rt = this.rt, n = Math.min(this.many, shared.uSpotN.value); shared.uShN.value = 0; if (!rt || !n) return;
    const l = this.list; l.length = 0; scene.updateMatrixWorld(); scene.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const s = (m.material as THREE.Material).userData.shade as THREE.Material | undefined; if (!s) return; if (m.userData.cast) { m.visible = true; } if (!m.visible) return; if (m.userData.own) { m.layers.enable(2); m.layers.disable(1); } else m.layers.enable(1); l.push({ m, mat: m.material as THREE.Material }); m.material = s; });
    const was = gl.getRenderTarget(), auto = scene.matrixWorldAutoUpdate; scene.matrixWorldAutoUpdate = false; shared.tShade.value = this.none;
    for (let i = 0; i < n; i++) {
      const P = shared.uSpotP.value[i], D = shared.uSpotD.value[i], c = this.cam, s = this.size, x = (i % COLS) * s, y = Math.floor(i / COLS) * s; c.fov = (Math.acos(Math.min(0.999, D.w)) * 360) / Math.PI + 3; c.far = P.w; c.updateProjectionMatrix(); c.position.set(P.x, P.y, P.z); c.up.set(Math.abs(D.y) > 0.95 ? 1 : 0, Math.abs(D.y) > 0.95 ? 0 : 1, 0); c.lookAt(P.x + D.x, P.y + D.y, P.z + D.z); c.updateMatrixWorld(true); c.layers.set(1); if (!(mine && i === 0)) c.layers.enable(2);
      rt.viewport.set(x, y, s, s); rt.scissor.set(x, y, s, s); gl.setRenderTarget(rt); gl.clear(true, true, false); gl.render(scene, c);
      const kx = s / rt.width, ky = s / rt.height; this.bias.set(kx / 2, 0, 0, x / rt.width + kx / 2, 0, ky / 2, 0, y / rt.height + ky / 2, 0, 0, 0.5, 0.5, 0, 0, 0, 1); shared.uShM.value[i].multiplyMatrices(this.bias, c.projectionMatrix).multiply(c.matrixWorldInverse);
    }
    for (const q of l) { q.m.material = q.mat; if (q.m.userData.cast) q.m.visible = false; } scene.matrixWorldAutoUpdate = auto; gl.setRenderTarget(was); shared.tShade.value = rt.depthTexture; shared.uShN.value = n;
  }
}
