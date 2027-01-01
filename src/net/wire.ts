// 통로: 두 컴퓨터가 글을 주고받는 줄. 차례대로, 빠짐없이 간다. 서버 없이 초대 코드로 잇는다 (WebRTC).
declare const __BUILD__: string;
/** 이 판의 이름. 판이 다르면 세계가 어긋나므로 잇지 않는다. */
export const BUILD = typeof __BUILD__ === "string" ? __BUILD__ : "시험";
export interface Wire { send(text: string): void; /** 밀려 있는 글의 크기 */ readonly behind: number; hear: ((text: string) => void) | null; gone: (() => void) | null; close(): void }

/** 한 번에 보내는 크기. 넘으면 나누어 보낸다. */
const PIECE = 48_000;
export function split(text: string): string[] { if (text.length <= PIECE) return [text]; const n = Math.ceil(text.length / PIECE); return Array.from({ length: n }, (_, i) => `~${i === n - 1 ? 1 : 0}${text.slice(i * PIECE, (i + 1) * PIECE)}`); }
/** 나뉜 글을 모은다. */
export function joiner(done: (t: string) => void): (t: string) => void { let heap = ""; return (t) => { if (t[0] !== "~") return done(t); heap += t.slice(2); if (t[1] === "1") { const s = heap; heap = ""; done(s); } }; }

/** 같은 창 안의 줄 (시험용). ms만큼 늦게 닿는다. */
export function pipe(ms = 0): [Wire, Wire] {
  const mk = (): Wire & { other?: Wire } => ({ behind: 0, hear: null, gone: null, send(t) { const o = this.other!; for (const s of split(t)) if (ms) setTimeout(() => o.hear?.(s), ms); else o.hear?.(s); }, close() { this.other?.gone?.(); } }); const a = mk(), b = mk(); a.other = b; b.other = a; return [a, b];
}

// ---- 초대 코드: 이어지는 데 꼭 필요한 것만 남겨 짧게 줄인다
const b64 = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), un64 = (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/"))));
export function pack(d: { type: string; sdp: string }): string {
  const pick = (r: RegExp) => r.exec(d.sdp)?.[1] ?? "", c = [...d.sdp.matchAll(/^a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ (host|srflx)/gim)].map((m) => `${m[1]} ${m[2]} ${m[3][0]}`);
  return `BB${d.type === "offer" ? 1 : 2}${b64([pick(/^a=ice-ufrag:(\S+)/m), pick(/^a=ice-pwd:(\S+)/m), pick(/^a=fingerprint:sha-256 (\S+)/m).replace(/:/g, ""), ...c].join("\n"))}`;
}
export function unpack(code: string): { type: "offer" | "answer"; sdp: string } | null {
  const m = /BB([12])([\w-]{40,})/.exec(code.replace(/\s+/g, "")); if (!m) return null;
  try {
    const [u, p, f, ...c] = un64(m[2]).split("\n"); if (!/^[\w+/-]{4,}$/.test(u) || !/^[\w+/-]{20,}$/.test(p) || !/^[0-9A-F]{64}$/i.test(f)) return null; const offer = m[1] === "1", ok = c.map((q) => q.split(" ")).filter((q) => q.length === 3 && /^[\w.:-]+$/.test(q[0]) && /^\d+$/.test(q[1]));
    return { type: offer ? "offer" : "answer", sdp: ["v=0", "o=- 1 2 IN IP4 127.0.0.1", "s=-", "t=0 0", "a=group:BUNDLE 0", "m=application 9 UDP/DTLS/SCTP webrtc-datachannel", "c=IN IP4 0.0.0.0", `a=ice-ufrag:${u}`, `a=ice-pwd:${p}`, `a=fingerprint:sha-256 ${f.match(/../g)!.join(":")}`, `a=setup:${offer ? "actpass" : "active"}`, "a=mid:0", "a=sctp-port:5000", "a=max-message-size:262144", ...ok.map(([ip, port, t], i) => `a=candidate:${i + 1} 1 udp ${t === "h" ? 2113937151 - i : 1677729535 - i} ${ip} ${port} typ ${t === "h" ? "host" : "srflx raddr 0.0.0.0 rport 0"}`), "a=end-of-candidates", ""].join("\r\n") };
  } catch { return null; }
}
const ICE: RTCConfiguration = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };
const gathered = (pc: RTCPeerConnection): Promise<void> => new Promise((ok) => { if (pc.iceGatheringState === "complete") return ok(); pc.addEventListener("icegatheringstatechange", () => pc.iceGatheringState === "complete" && ok()); setTimeout(ok, 2500); });
function wrap(pc: RTCPeerConnection, ch: RTCDataChannel): Wire {
  let over = false; const end = () => { if (over) return; over = true; w.gone?.(); pc.close(); }, w: Wire = { hear: null, gone: null, get behind() { return ch.bufferedAmount; }, send: (t) => { if (ch.readyState === "open") for (const s of split(t)) ch.send(s); }, close: () => { over = true; pc.close(); } };
  ch.onmessage = (e) => { if (typeof e.data === "string") w.hear?.(e.data); }; ch.onclose = end; pc.addEventListener("connectionstatechange", () => { if (pc.connectionState === "failed" || pc.connectionState === "closed") end(); }); addEventListener("pagehide", () => pc.close()); return w;
}
export const able = (): boolean => typeof RTCPeerConnection === "function";
export interface Call { /** 건넬 코드 */ code: string; /** 방장: 받은 답장을 넣는다 */ answer(code: string): Promise<boolean>; cancel(): void }
/** 방장: 한 사람을 위한 초대 코드를 만든다. 이어지면 open을 부른다. */
export async function invite(open: (w: Wire) => void): Promise<Call> {
  const pc = new RTCPeerConnection(ICE), ch = pc.createDataChannel("bb", { ordered: true }); ch.onopen = () => open(wrap(pc, ch)); await pc.setLocalDescription(await pc.createOffer()); await gathered(pc);
  return { code: pack(pc.localDescription!), answer: async (c) => { const d = unpack(c); if (d?.type !== "answer" || pc.signalingState !== "have-local-offer") return false; try { await pc.setRemoteDescription(d); return true; } catch { return false; } }, cancel: () => pc.close() };
}
/** 손님: 초대 코드를 받아 답장을 만든다. 코드가 틀리면 null. */
export async function accept(code: string, open: (w: Wire) => void): Promise<Call | null> {
  const d = unpack(code); if (d?.type !== "offer") return null; const pc = new RTCPeerConnection(ICE); pc.ondatachannel = (e) => { const ch = e.channel, go = () => open(wrap(pc, ch)); if (ch.readyState === "open") go(); else ch.onopen = go; };
  try { await pc.setRemoteDescription(d); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc); return { code: pack(pc.localDescription!), answer: async () => false, cancel: () => pc.close() }; } catch { pc.close(); return null; }
}
