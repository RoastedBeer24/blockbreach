// 만나는 자리: 네 자리 코드로 서로를 찾는다. 처음 만날 때만 공개 중계 서버(PeerJS)가 쪽지를 건네고, 이어진 뒤에는 두 컴퓨터가 바로 주고받는다.
// 중계 서버는 정식 라이브러리의 쪽지만 받는다. 손으로 짠 글을 보내면 줄을 끊는다.
import { Peer, type DataConnection } from "peerjs";
import { BUILD, split, type Wire } from "./wire";

const roomId = (code: string): string => `blockbreach-${code}`;
/** 이어진 줄. 두드리고 답하는 동안은 talk가 듣고, 들어온 뒤에는 세계의 글이 오간다. */
function wired(c: DataConnection): Wire {
  let over = false; const w: Wire = { hear: null, gone: null, get behind() { return c.dataChannel?.bufferedAmount ?? 0; }, send: (t) => { if (c.open) for (const q of split(t)) void c.send(q); }, close: () => { over = true; c.close(); } }, end = () => { if (over) return; over = true; w.gone?.(); c.close(); };
  c.removeAllListeners("data"); c.on("data", (d) => { if (typeof d === "string") w.hear?.(d); }); c.on("close", end); c.on("error", end); c.on("iceStateChanged", (q) => { if (q === "failed") end(); }); addEventListener("pagehide", () => { c.dataChannel?.close(); c.peerConnection?.close(); }); return w; // 창을 그냥 닫아도 곧바로 나간 것이 된다
}
const talk = (d: unknown): Record<string, unknown> => { try { return (JSON.parse(String(d)) as Record<string, unknown>) ?? {}; } catch { return {}; } };

const word = (v: unknown): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, 10) : "") || "손님";
export interface Knock { src: string; name: string; c: DataConnection }
/** 방장의 방: 네 자리 코드를 걸어 두고, 두드리는 사람을 알린다. 들일지는 방장이 정한다. */
export class Room {
  code = ""; state: "opening" | "open" | "lost" = "opening"; knocks: Knock[] = []; private peer: Peer | null = null; private over = false; private tries = 0;
  constructor(private on: { change(): void; knock(name: string): void; /** 지금 받을 수 없으면 그 까닭 */ shut(): string; join(w: Wire): void }) { this.dial(); }
  private dial(code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, "0")): void {
    if (this.over) return; const peer = (this.peer = new Peer(roomId(code), { debug: 0 })), lost = () => { if (!this.over && peer === this.peer && this.state !== "lost") { this.state = "lost"; this.on.change(); } };
    const again = () => { if (this.over || peer !== this.peer) return; lost(); setTimeout(() => { if (this.over || peer !== this.peer) return; if (peer.destroyed) this.dial(this.code || undefined); else if (peer.disconnected) peer.reconnect(); }, Math.min(15000, 1000 * 2 ** this.tries++)); };
    peer.on("open", () => { this.code = code; this.state = "open"; this.tries = 0; this.on.change(); }); peer.on("connection", (c) => this.hear(c)); peer.on("disconnected", again);
    peer.on("error", (e) => { if (peer !== this.peer) return; if (e.type === "unavailable-id") { if (this.code === code) return again(); this.peer = null; peer.destroy(); this.dial(); } else if (peer.destroyed) again(); });
  }
  private hear(c: DataConnection): void {
    if (this.over) return c.close(); const tell = (p: object) => { if (c.open) void c.send(JSON.stringify(p)); }, no = (why: string) => { tell({ no: why }); setTimeout(() => c.close(), 800); }; let met = false; setTimeout(() => { if (!met) c.close(); }, 20000);
    c.on("data", (d) => {
      if (met) return; met = true; const m = talk(d); if (m.v !== BUILD) return no("old"); const why = this.on.shut(); if (why) return no(why); if (this.knocks.length >= 6) return no("full");
      const k: Knock = { src: c.connectionId, name: word(m.name), c }; this.knocks.push(k); tell({ wait: 1 }); c.on("close", () => this.drop(k)); this.on.knock(k.name); this.on.change();
    });
  }
  let(src: string): void { const k = this.knocks.find((q) => q.src === src); if (!k) return; const why = this.on.shut(); if (why) return this.refuse(src, why); this.knocks = this.knocks.filter((q) => q !== k); void k.c.send(JSON.stringify({ yes: 1 })); this.on.join(wired(k.c)); this.on.change(); }
  refuse(src: string, why = "refused"): void { const k = this.knocks.find((q) => q.src === src); if (!k) return; void k.c.send(JSON.stringify({ no: why })); setTimeout(() => k.c.close(), 800); this.drop(k); }
  private drop(k: Knock): void { if (!this.knocks.includes(k)) return; this.knocks = this.knocks.filter((q) => q !== k); this.on.change(); }
  /** 방을 닫는다. 이미 이어진 줄은 Host가 따로 닫는다. */
  close(): void { this.over = true; for (const k of [...this.knocks]) void k.c.send(JSON.stringify({ no: "gone" })); this.knocks = []; const p = this.peer; this.peer = null; setTimeout(() => p?.destroy(), 300); }
}

export type Reply = "asking" | "waiting" | "none" | "refused" | "old" | "full" | "busy" | "gone" | "fail" | "relay";
/** 손님: 코드의 방을 두드린다. 일이 나아갈 때마다 say를 부르고, 이어지면 join을 부른다. 돌려주는 것을 부르면 그만둔다. */
export function knock(code: string, name: string, say: (r: Reply) => void, join: (w: Wire) => void): () => void {
  const peer = new Peer(`blockbreach-g-${Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => (b % 36).toString(36)).join("")}`, { debug: 0 }); let over = false, timer = 0, heard = false;
  const stop = () => { over = true; clearTimeout(timer); peer.destroy(); }, end = (r: Reply) => { if (over) return; stop(); say(r); }, within = (ms: number, r: Reply) => { clearTimeout(timer); timer = window.setTimeout(() => end(r), ms); };
  say("asking"); within(15000, "relay"); peer.on("error", (e) => end(e.type === "peer-unavailable" ? "none" : e.type === "webrtc" ? "fail" : "relay"));
  peer.on("open", () => {
    if (over || heard) return; within(25000, "fail"); const c = peer.connect(roomId(code), { reliable: true, serialization: "raw" }); c.on("open", () => void c.send(JSON.stringify({ v: BUILD, name }))); c.on("close", () => end(heard ? "gone" : "fail"));
    c.on("data", (d) => { if (over) return; heard = true; const m = talk(d); if (m.wait) { within(120000, "gone"); say("waiting"); } else if (m.yes) { over = true; clearTimeout(timer); const w = wired(c); join({ ...w, get behind() { return w.behind; }, get hear() { return w.hear; }, set hear(f) { w.hear = f; }, get gone() { return w.gone; }, set gone(f) { w.gone = f; }, close: () => { w.close(); peer.destroy(); } }); } else if (m.no) end((["refused", "old", "full", "busy", "gone"] as const).find((q) => q === m.no) ?? "fail"); });
  });
  return stop;
}
