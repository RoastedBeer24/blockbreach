// 거칠게 다뤄 본다: 아무 키나 누르기와 깜박이는 면 찾기. npm run e2e가 부르고, 따로도 돌린다.
//   npm run stress           두 가지를 두 맵에서 (1분쯤)
import { createRequire } from "node:module";
const open = async (b, map, seed, size) => { const p = await b.newPage({ viewport: size }); p.errs = []; p.on("pageerror", (e) => p.errs.push(String(e.stack).slice(0, 300))); await p.goto(`file://${process.cwd()}/dist/index.html?test&map=${map}&seed=${seed}`); await p.waitForFunction(() => window.bb && !window.bb.busy, null, { timeout: 90000 }); return p; };
/** 씨앗에 따라 정해진 차례로 아무 키나 누른다. 오류와 말이 안 되는 상태를 돌려준다. */
export async function mash(b, map, seed, ticks) {
  const p = await open(b, map, seed, { width: 160, height: 100 }), r = await p.evaluate(({ map, seed, ticks }) => {
    let s = seed * 9301 + 7, i = 0, stuck = 0; const R = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, bad = {}, add = (k) => (bad[k] = (bad[k] ?? 0) + 1), held = new Set(), K = "KeyW KeyA KeyS KeyD ShiftLeft Space KeyC KeyQ KeyE KeyR KeyB Digit1 Digit2 Digit3 Digit4 Digit5 KeyG KeyF KeyF KeyF KeyF KeyZ F5 KeyV KeyT Tab KeyX KeyL KeyJ KeyN KeyO KeyH KeyM KeyI Enter".split(" "); bb.w.god = true;
    for (; i < ticks; i++) try {
      if (R() < 0.12) { const k = K[(R() * K.length) | 0]; if (held.has(k)) { held.delete(k); bb.keys.delete(k); bb.up(k); } else if (!bb.screens.open) { held.add(k); bb.keys.add(k); bb.down(k); } }
      if (R() < 0.03) window.dispatchEvent(new MouseEvent(R() < 0.5 ? "mousedown" : "mouseup", { button: (R() * 3) | 0 })); if (R() < 0.02) window.dispatchEvent(new WheelEvent("wheel", { deltaY: R() < 0.5 ? 100 : -100 })); if (R() < 0.5) { bb.inp.yaw += (R() - 0.5) * 0.5; bb.inp.pitch = Math.max(-1.4, Math.min(1.4, bb.inp.pitch + (R() - 0.5) * 0.3)); }
      if (i % 420 === 0 && !bb.w.haul) { const T = ["shield", "halligan", "charge", "slugs", "robot", "picks"][(i / 420) % 6]; bb.w.equip({ ...bb.w.kit, tool: T, ...(T === "slugs" ? { main: "r870", ammo: "buck" } : [{ main: "hk416", ammo: "556jhp" }, { main: "mp7", ammo: "46sx" }, { main: "rattler", ammo: "300sub" }, { main: "benelli", ammo: "buck" }, { main: "r870bb", ammo: "bag" }][(i / 420) % 5]), side: ["glock17", "p320", "usp45"][(i / 420) % 3], sideAmmo: (i / 420) % 3 === 2 ? "45jhp" : "9jhp", stun: ["bola", "spray", "taser7"][(i / 420) % 3], aux: (i / 420) % 2 ? "flir" : "nvg", face: (i / 420) % 2 === 1, mask: (i / 420) % 4 === 2 }); } if (bb.hud.wheel && R() < 0.3) bb.hud.wheel.pick = (R() * bb.hud.wheel.items.length) | 0; // 진입 도구를 돌려 가며 쥐여 주고, 창에서 아무것이나 고른다
      const w = bb.w, a = w.me, N = w.nav, D = w.sp.doors; if (i % 700 === 699 && w.anchors.length && !a.seat && !w.haul && !a.climb && !a.rope) { const q = w.anchors[(R() * w.anchors.length) | 0]; Object.assign(a, { x: q.x, y: q.top, z: q.wall - q.out }); w.hold = { k: "", id: -1, t: 0, need: 1 }; bb.hook(q); } else if (i % 300 === 299 && !a.seat && !w.haul && !a.climb && !a.rope) { const q = D[(R() * D.length) | 0].def, n = R() < 0.6 ? N.near(q.x + (R() - 0.5) * 2, q.y, q.z + (R() - 0.5) * 2, 2) : (R() * N.x.length) | 0; if (n >= 0) Object.assign(a, { x: N.x[n], y: N.y[n], z: N.z[n] }); } // 문 앞에 자주 세운다
      if (bb.screens.open && R() < 0.05) bb.screens.close(); bb.tick(); if (i % 60 === 0) bb.draw(1 / 60);
      if (!Number.isFinite(a.x + a.y + a.z)) add("좌표가 깨짐"); if (a.y < -0.6) add("바닥 밑"); stuck = w.sp.blocked(a.x, a.y, a.z, 0.12, 1.2) && !a.climb && !a.seat && !a.rope ? stuck + 1 : 0; if (stuck > 20) add("벽 속"); // 옮겨 놓은 직후에 비켜나는 몇 틱은 뺀다
      if (w.haul && bb.carry) add("메고 마심"); if (a.reload > 0 && w.hold.k) add("손이 바쁜데 장전"); const g = a.guns[a.slot]; if (g && (g.load < 0 || g.mags.some((m) => m < 0))) add("탄이 음수");
    } catch (e) { add(String(e.stack).split("\n").slice(0, 2).join(" ").slice(0, 160)); }
    return bad;
  }, { map, seed, ticks }); const o = [...Object.entries(r).map(([k, n]) => `${k} ×${n}`), ...p.errs]; await p.close(); return o;
}
/** 문 앞에서 F를 누른 채 다른 데를 본다. 처음 문의 창이 떠야 하고, 멀어지면 뜨지 않아야 한다. */
export async function wheel(b) {
  const p = await open(b, "house", 3, { width: 160, height: 100 }), r = await p.evaluate(() => {
    const w = bb.w, a = w.me, go = (s) => { for (let i = 0; i < s * 60; i++) bb.tick(); }; w.god = true; w.actors.forEach((q) => { if (q !== a) { q.x = 30; q.z = 26; q.order = { k: "idle", yaw: 0 }; } });
    return [8.6, 14].map((x) => { bb.hud.wheel = null; Object.assign(a, { x: 8.3, y: 0, z: 3.2 }); bb.inp.yaw = -Math.PI / 2; bb.inp.pitch = 0; go(0.1); const at = w.focus().k; bb.keys.add("KeyF"); bb.down("KeyF"); go(0.1); bb.inp.yaw = Math.PI / 2; a.x = x; let e = ""; try { go(0.5); } catch (q) { e = String(q).slice(0, 80); } const t = e || (bb.hud.wheel?.title ?? "없음"); bb.hud.wheel = null; bb.keys.delete("KeyF"); bb.up("KeyF"); return `${at}:${t}`; });
  }); await p.close(); return r;
}
/** 진입 도구를 하나씩 끝까지 써 본다: 방패, 할리건, 따개, 산탄, 폭약, 로봇. 안 된 것의 이름을 돌려준다. */
export async function entry(b) {
  const p = await open(b, "house", 4, { width: 160, height: 100 }), r = await p.evaluate(() => {
    const w = bb.w, a = w.me, bad = [], D = w.sp.doors.find((d) => d.def.name === "부엌문"), go = (n, f) => { for (let i = 0; i < n; i++) { f?.(); bb.tick(); if (i % 20 === 0) bb.draw(1e-6); } }, ok = (n, v) => v || bad.push(n), kit = (k) => { w.equip({ ...w.kit, main: "mp5a5", ammo: "9jhp", ...k }); bb.set({ slot: 0 }); go(50); }; w.god = true; w.actors.forEach((q) => { if (q !== a) { q.x = 30; q.z = 26; q.order = { k: "idle", yaw: 0 }; if (q.side !== "cop") { q.hp = 0; q.pose = "dead"; } } });
    const at = (x = 0.2, z = 0.75) => { Object.assign(a, { x: D.def.x - z, y: 0, z: D.def.z + x }); }, shut = () => { D.locked = true; D.tried = D.broken = D.fallen = D.wedged = false; D.to = D.open = 0; D.cells.fill(26); D.lock = 60; at(); bb.inp.yaw = -Math.PI / 2; bb.inp.pitch = -0.2; go(5, at); }, use = (label, n) => { const it = bb.doorWheel(D.i).items.find((i) => i.label.startsWith(label)); if (!it) return bad.push(`${label} 없음`); it.run(); go(n, at); };
    kit({ tool: "shield" }); at(0.2, 1.5); bb.set({ slot: 1 }); go(60); ok("방패를 듦", a.guard === 1); bb.set({ slot: 0 }); go(60); ok("방패를 멤", a.guard === 0);
    kit({ tool: "halligan" }); shut(); use("할리건", 210); ok("할리건", Math.abs(D.to) === 1); kit({ tool: "picks" }); shut(); use("자물쇠", 360); ok("따개", !D.locked && !D.to); shut(); use("자물쇠", 60); bb.keys.add("KeyS"); go(10); bb.keys.delete("KeyS"); go(360, at); ok("움직이면 그만둠", D.locked);
    kit({ tool: "slugs", main: "r870", ammo: "buck" }); shut(); use("문 파괴탄", 90); ok("산탄", Math.abs(D.to) === 1 && a.gearN === 5);
    kit({ tool: "charge" }); shut(); use("폭약", 160); ok("폭약 붙임", w.charges.length === 1 && bb.gadget === "clicker"); go(5, () => at(1.4, 1.2)); bb.detonate(); go(40, () => at(1.4, 1.2)); ok("폭파", D.broken && !w.charges.length && a.hp === 100);
    kit({ tool: "robot" }); Object.assign(a, { x: 11.4, y: 0, z: 11 }); bb.inp.yaw = 0; bb.inp.pitch = 0; bb.take3("robot"); go(10); window.dispatchEvent(new MouseEvent("mousedown", { button: 0 })); go(260); ok("로봇 조종", bb.driving && w.bot && !w.bot.fly); const z = w.bot?.x + w.bot?.z; bb.inp.fire = false; bb.keys.add("KeyS"); go(60); bb.keys.delete("KeyS"); ok("로봇이 감", w.bot && Math.abs(w.bot.x + w.bot.z - z) > 0.2); bb.down("KeyF"); bb.up("KeyF"); ok("화면 끔", !bb.driving); Object.assign(a, { x: w.bot.x, y: 0, z: w.bot.z + 0.9 }); bb.inp.pitch = -0.8; go(3); bb.down("KeyF"); bb.up("KeyF"); go(3); ok("로봇 줍기", !w.bot && a.gearN === 1); return bad;
  }); const o = [...r, ...p.errs]; await p.close(); return o;
}
/** 장비 창에서 아무 단추나 누르고, 얹어 보고, 돌린다. 끼우는 도중에도 마구 바꾼다. */
export async function rummage(b, seed, n) {
  const p = await open(b, "hq", seed, { width: 640, height: 360 }), r = await p.evaluate(({ seed, n }) => {
    let s = seed * 7919 + 3; const R = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, bad = {}, add = (k) => (bad[k] = (bad[k] ?? 0) + 1), gear = () => bb.screens.gear(() => bb.screens.close()); gear(); const seen = new Set();
    for (let i = 0; i < n; i++) try {
      if (bb.screens.open !== "gear") gear(); const l = [...document.querySelectorAll(".arm button")], q = l[(R() * l.length) | 0], o = l[(R() * l.length) | 0]; for (const k of Object.keys(q.dataset)) seen.add(k); if (R() < 0.4) o.dispatchEvent(new PointerEvent("pointerover", { bubbles: true })); if (R() < 0.03) bb.screens.escape(); else q.click(); if (R() < 0.3) bb.bench.drag((R() - 0.5) * 400, (R() - 0.5) * 300); if (R() < 0.2) bb.bench.wheel((R() - 0.5) * 900);
      for (let k = (R() * 4) | 0; k >= 0; k--) bb.draw(1 / 60); const t = document.querySelector(".arm")?.textContent ?? ""; if (/undefined|NaN|null|\[object/.test(t)) add(`이상한 글: ${/.{12}(undefined|NaN|null|\[object).{6}/.exec(t)?.[0]}`); if (bb.bench.marks().some((m) => !Number.isFinite(m.x + m.y))) add("이름표가 사라짐"); const z = bb.bench.cam.position.z; if (bb.screens.open === "gear" && !(z > 0 && z < 50)) add("카메라가 달아남");
    } catch (e) { add(String(e.stack).split("\n").slice(0, 2).join(" ").slice(0, 200)); }
    if (bb.screens.open === "gear") document.querySelector("[data-ok]").click(); bb.screens.close(); for (let i = 0; i < 30; i++) (bb.tick(), bb.draw(1 / 60)); if (seen.size < 14) add(`눌러 본 단추가 적음 ${[...seen]}`); return bad;
  }, { seed, n }); const o = [...Object.entries(r).map(([k, n]) => `${k} ×${n}`), ...p.errs]; await p.close(); return o;
}
/** 카메라를 0.1밀리미터씩 옮기며, 8×8점 칸의 5분의 2 넘게 크게 바뀌는 자리를 찾는다. 두 면이 겹치면 이렇게 보인다. */
export async function flicker(b, map, views, part = null) {
  const p = await open(b, map, 3, { width: 640, height: 400 }), r = await p.evaluate(({ map, views, part }) => {
    const st = bb.stage, w = bb.w, a = w.me, gl = st.gl.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, out = [], C = Math.ceil(W / 8); w.god = true; bb.hud.el.style.display = "none"; if (map !== "hq") w.actors.forEach((q) => { if (q !== a) { q.x = map === "house" ? 30 : -6; q.z = map === "house" ? 26 : 23; q.y = 0; q.order = { k: "idle", yaw: 0 }; } }); st.view.scene.visible = false; a.torch = false;
    const look = (name, X, Y, Z, yaw, pitch) => { const put = (k, dt) => { Object.assign(a, { x: X + k * 1e-4, z: Z + k * 7e-5, y: Y, px: X + k * 1e-4, pz: Z + k * 7e-5, py: Y, vx: 0, vz: 0, yaw, pitch }); st.frame(w, 1, dt, { x: 0, y: 0 }, bb.shown(), 5); }; st.eyeSet = false; for (let i = 0; i < 4; i++) put(0, 0.001); let lo, hi; const px = new Uint8Array(W * H * 4); for (let k = 0; k < 6; k++) { put(k, 0); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); if (!lo) (lo = px.slice()), (hi = px.slice()); else for (let i = 0; i < px.length; i++) { if (px[i] < lo[i]) lo[i] = px[i]; if (px[i] > hi[i]) hi[i] = px[i]; } }
      const cell = new Uint8Array(C * Math.ceil(H / 8)); for (let i = 0; i < W * H; i++) { const o = i * 4; if (Math.max(hi[o] - lo[o], hi[o + 1] - lo[o + 1], hi[o + 2] - lo[o + 2]) > 34) cell[((i / W / 8) | 0) * C + ((i % W) >> 3)]++; } const n = cell.filter((v) => v >= 26).length; return n; };
    // 화면 없는 렌더러는 길고 얇은 면을 어느 한 자리에서만 통째로 빠뜨릴 때가 있다 (201호의 텔레비전 장). 겹친 면은 몇 밀리미터 옮겨도 깜박이므로 세 자리에서 다 그래야 센다.
    const see = (name, X, Y, Z, yaw, pitch) => { const n = [[0, 0], [0.003, 0.002], [-0.004, 0.003]].reduce((m, [x, z]) => (m ? Math.min(m, look(name, X + x, Y, Z + z, yaw, pitch)) : 0), 1e9); if (n) out.push(`${name} (${X.toFixed(1)}, ${Z.toFixed(1)}) 방향 ${yaw.toFixed(1)}: ${n}칸`); };
    w.map.def.rooms.forEach((q, r) => { const l = w.nav.inRoom(r); if (part && r % part[1] !== part[0]) return; if (l.length) for (let v = 0; v < views; v++) { const n = l[((l.length * (v + 0.5)) / views) | 0]; see(q.name, w.nav.x[n], w.nav.y[n], w.nav.z[n], v * (6.283 / views) + r * 0.3, -0.2); } }); if (map === "house") see("차고", 0.9, 0, 9.1, 0, -0.2); if (map === "motel" && !(part && part[0])) { for (const [x, z, y, r] of [[4.4, 8, 9, 1], [16, 2, 9, 2.6], [20, 9, 9, 0.8]]) see("옥상", x, y, z, r, -0.15); for (const [x, z, r] of [[8, 23, 0], [25, 22, 0.7], [4, -4, 3.6], [-4, 6, 4.7]]) see("바깥", x, 0, z, r, 0.2); } return out;
  }, { map, views, part }); await p.close(); return r;
}
if (process.argv[1]?.endsWith("stress.mjs")) {
  const { chromium } = createRequire(import.meta.url)("playwright"), b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), n = +(process.argv[2] ?? 6000);
  if (process.argv[3] === "motel") { const [a, ...l] = await Promise.all([mash(b, "motel", 17, n), ...[0, 1, 2].map((i) => flicker(b, "motel", 2, [i, 3]))]); console.log("아무 키, 모텔:", a.join(" | ") || "이상 없음"); console.log("깜박임, 모텔:", l.flat().join(" | ") || "없음"); await b.close(); process.exit(0); }
  const [a, c, d, e] = await Promise.all([mash(b, "house", 11, n), mash(b, "hq", 13, n), flicker(b, "house", 4), flicker(b, "hq", 4)]); console.log("장비 창:", (await rummage(b, 5, 500)).join(" | ") || "이상 없음"); console.log("문 창:", (await wheel(b)).join(" | ")); console.log("진입 도구:", (await entry(b)).join(" | ") || "이상 없음"); console.log("아무 키, 주택:", a.join(" | ") || "이상 없음"); console.log("아무 키, 본부:", c.join(" | ") || "이상 없음"); console.log("깜박임, 주택:", d.join(" | ") || "없음"); console.log("깜박임, 본부:", e.join(" | ") || "없음"); await b.close();
}
