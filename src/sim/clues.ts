// 현장의 단서: 살펴보면 무슨 일이 있었는지와, 그 판의 진짜 상황(몇 명이, 어디에, 무엇을 들고)을 알게 된다. 적힌 것은 모두 사실이다.
import { GUESTS } from "../maps/motel";
import { GUNS } from "./arms";
import { inVest } from "./cold";
import { spot } from "./duty";
import { dist2, dist3, fwd, Rng, v3 } from "./math";
import type { World } from "./world";

export interface Clue { m: "clue_photo" | "clue_note" | "clue_phone" | "clue_case" | "clue_cash" | "clue_kit" | "clue_mess" | "clue_radio"; title: string; body: string; /** 평면도에 적어 둘 한 줄 */ fact: string; x: number; y: number; z: number; turn: number; room: number; read: boolean; /** 드러나는 방의 번호 */ no?: string; /** 함정이 드러난다 */ traps?: boolean }
const F2 = 3;
const long = (w: World) => w.actors.filter((a) => a.side === "sus" && a.guns[0] && !GUNS[a.guns[0].id].pistol && GUNS[a.guns[0].id].auto);

export function castClues(w: World): void {
  const R = new Rng(w.seed ^ 0x51ed), S = w.map.def, l: Clue[] = (w.clues = []), put = (m: Clue["m"], x: number, y: number, z: number, turn: number, title: string, body: string, fact = "", more: Partial<Clue> = {}) => { const g = w.sp.ground(x, y, z, 0.03), Y = (g > -5 ? g : y) + (m === "clue_cash" ? (S.id === "dye" ? 0.082 : 0.032) : m === "clue_kit" ? 0.025 : 0); /* 세면대의 테두리나 수레의 돈다발 위에 얹힌다 */ l.push({ m, title, body, fact, x, y: Y, z, turn, room: w.sp.room(x, Y + 0.2, z), read: false, ...more }); };
  const sus = w.actors.filter((a) => a.side === "sus"), civ = w.actors.filter((a) => a.side === "civ"), arms = long(w);
  if (S.id === "house") {
    const up = sus.filter((a) => a.y > 1.5).length, hid = R.pick(civ), n = civ.length;
    put("clue_photo", 6.5, 1.3, 9.32, 1, "가족사진", `${n === 1 ? "한 사람이 현관 앞에서" : `${n === 2 ? "두" : "세"} 사람이 나란히`} 웃고 있다. 뒷면에 “이 집에서 맞는 첫 여름”이라고 적혀 있다.`, `이 집에 있을 사람은 ${n}명`);
    put("clue_note", 14.15, 1.2, 3.75, 0, "구겨진 쪽지", `“여덟 시 반. 아래 ${sus.length - up}, 위 ${up}. 금고는 서재. 십오 분이면 나온다.” 끝의 십오 분에 줄이 두 번 그어져 있다.`, `처음 계획: 1층에 ${sus.length - up}명, 2층에 ${up}명`);
    if (hid) put("clue_phone", 13.85, 0.9, 8.45, 1, "켜진 전화기", `보내지 못한 글이 화면에 남아 있다. “${w.roomName(w.roomOf(hid), hid.y)}에 있어요. 소리 내면 안 돼요. 불은 켜 두고 나왔어요.”`, `${w.roomName(w.roomOf(hid), hid.y)}에 사람이 있다`);
    put("clue_mess", 4.35, 0.4, 2.5, 0, "뒤집힌 서랍", "서랍을 통째로 뽑아 쏟았다. 통장과 시계는 그대로 있다. 돈이 아니라 정해 둔 무언가를 찾고 있었다.");
    if (arms.length) put("clue_case", 4.75, 0.4, 10.75, 2, "빈 총 가방", "스펀지의 홈이 소총 모양이다. 탄창 자리 셋도 비어 있다.", `소총을 든 자가 ${arms.length}명`);
    return;
  }
  if (S.id === "bank") {
    const low = sus.filter((a) => a.y < -1).length, hid = R.pick(civ.filter((a) => !a.kept)) ?? civ[0], T = w.sp.doors.filter((d) => d.trap), names = T.map((d) => (d.def.name ?? "").replace(/문$/, "").trim()).join(", "), at = (a: (typeof civ)[0]) => w.roomName(w.roomOf(a), a.y);
    put("clue_note", 36.2, 0.9, 17.0, 3, "반쯤 적은 쪽지", w.crush ? "지점장의 글씨다. “다른 사람들은 내보냈습니다. 저만 남으라고 합니다.”" : `지점장의 글씨다. “${low}명이 지하로 내려갔습니다. 나머지는 위에 있습니다. 금고 번호를 말했습니다. 죄송합니다.”`, w.crush ? "남은 인질은 1명" : `지하에 있는 일당: ${low}명`);
    put("clue_photo", 16.5, 1.0, 0.75, 0, "경비원의 순찰표", "세 시 순찰까지 표시가 있다. 그 아래에 급히 적었다. “손님인 줄 알았다. 다섯이 한꺼번에 가방을 열었다.”");
    if (hid) put("clue_phone", 31, 0.8, 3.2, 1, "울리는 전화기", `문자가 떠 있다. “${at(hid)}에 있어. 아직 못 봤어. 전화하지 마.”`, `${at(hid)}에 사람이 있다`);
    if (!w.crush) put("clue_cash", 22.1, 3.8, 11.1, 2, "떨어진 시간표", "손으로 그린 표다. “0분 정문. 5분 금고. 마치면 모두 객장에 모인다.” 마지막 줄에 동그라미가 쳐 있다.", "금고의 일당은 일을 마치면 객장으로 올라온다");
    if (T.length) put("clue_kit", 11.6, 0.9, 0.9, 0, "함정을 만들고 남은 것", `경보기 상자와 낚싯줄. 상자에 ${names}라고 갈겨써 놓았다.`, `함정이 걸린 문: ${names}`, { traps: true });
    if (arms.length) put("clue_case", 8.9, 0, 7.5, 1, "빈 총 가방", "복도에 던져 둔 가방. 홈이 연발총 모양이다.", `연발총을 든 자가 ${arms.length}명`);
    return;
  }
  if (S.id === "dye") {
    const B = -3, deep = sus.filter((a) => a.y < -1).length, hid = R.pick(civ.filter((a) => !a.kept)) ?? civ[0], vest = sus.filter((a) => inVest(a) && !a.guise).length, T = w.sp.doors.filter((d) => d.trap), names = T.map((d) => (d.def.name ?? "").replace(/ ?문$/, "")).join(", ");
    put("clue_note", 46, 1.2, 9.05, 0, "경비실의 근무표", `“지하 ${deep}, 나머지는 위. 지하에서는 불도 총도 안 된다.” 마지막 줄은 붉은 글씨다.`, `지하에 있는 일당: ${deep}명`);
    put("clue_radio", 41.55, 0.9, 28.9, 1, "부르는 소리가 나는 무전기", "“시끄러우면 다리로 건너와. 마당은 밝아.” 같은 말이 두 번 되풀이된다.", "소란이 나면 다른 건물에서 건너온다");
    if (civ.length > 1) put("clue_photo", 46.4, F2 + 1.5, 2.7, 0, "압수한 신분증 묶음", `고무줄로 묶은 신분증 ${civ.length}장. 사진 속의 얼굴은 모두 웃고 있다.`, `붙들린 사람은 ${civ.length}명`);
    if (hid && !w.crush) put("clue_phone", 48.35, 1.2, 10.9, 3, "켜진 전화기", `보내지 못한 글이 남아 있다. “${w.roomName(w.roomOf(hid), hid.y)}에 숨어 있어요. 저희는 여기 갇혀 일했어요.”`, `${w.roomName(w.roomOf(hid), hid.y)}에 일꾼이 있다`);
    if (vest) put("clue_mess", 43, 0.45, 15.1, 0, "벗어 던진 윗옷", `작업 조끼 ${vest === 1 ? "한" : "두"} 벌이 없어졌다. 옷걸이 밑에 비싼 가죽 윗옷이 떨어져 있다.`, `작업 조끼를 입은 일당: ${vest}명`);
    if (T.length) put("clue_kit", 41.6, 1.1, 2.75, 0, "함정을 만들고 남은 것", `경보기 상자와 낚싯줄. 상자에 ${names}라고 갈겨써 놓았다.`, `함정이 걸린 문: ${names}`, { traps: true });
    if (arms.length) put("clue_case", 11.4, 0, 38.9, 1, "빈 총 가방", "팰릿 옆에 던져 둔 가방. 홈이 연발총 모양이다.", `연발총을 든 자가 ${arms.length}명`);
    put("clue_cash", 32.2, B + 0.8, 17.6, 1, "현금 묶음과 송장", "송장에는 ‘염료’라고 적혀 있다. 지난 석 달 동안 이 공장은 천을 한 필도 물들이지 않았다.");
    return;
  }
  if (S.id === "cold") {
    const n = civ.length, vest = sus.filter((a) => inVest(a)).length, hid = R.pick(civ), T = w.sp.doors.filter((d) => d.trap), names = T.map((d) => (d.def.name ?? "").replace(" 문", "")).join(", ");
    if (w.crush) put("clue_note", 22.6, 1.3, 19.2, 0, "오늘 밤의 근무표", "이름 여섯 개 가운데 다섯은 퇴근 칸에 줄이 그어져 있다. 지게차 기사의 칸만 비었다.", "안에 남은 직원은 1명"); else put("clue_note", 22.6, 1.3, 19.2, 0, "오늘 밤의 근무표", `이름 ${n === 5 ? "다섯" : "여섯"} 개가 적혀 있다. 퇴근 칸은 모두 비었다. 아무도 나가지 못했다.`, `안에 남은 직원은 ${n}명`);
    if (vest) put("clue_mess", 26.9, 0.95, 12.9, 1, "뒤진 사물함", `자물쇠를 뜯었다. 지갑은 그대로 두고 작업 조끼 ${vest === 1 ? "한" : vest === 2 ? "두" : "세"} 벌만 가져갔다.`, `직원의 조끼를 입은 일당: ${vest}명`);
    if (hid) put("clue_phone", 22.0, 1.1, 12.0, 1, "울리다 만 전화기", `마지막 글이 화면에 떠 있다. “${w.roomName(w.roomOf(hid), hid.y)}에 숨어 있어요. 너무 오래는 못 있어요.”`, `${w.roomName(w.roomOf(hid), hid.y)}에 직원이 있다`);
    put("clue_cash", 23.1, 4.1, 17.3, 2, "소장의 장부", "석 달 치 화물이 실제보다 적게 적혀 있다. 모자란 몫은 늘 같은 트럭이 실어 갔다. 오늘 밤이 마지막 짐이었다.");
    if (T.length) put("clue_kit", 29.3, 4.1, 7.55, 0, "함정을 만들고 남은 것", `경보기 상자와 낚싯줄. 상자에 ${names}라고 갈겨써 놓았다.`, `함정이 걸린 문: ${names}`, { traps: true });
    if (arms.length) put("clue_case", 13.1, 1.3, 18.3, 2, "빈 총 가방", "짐 사이에 밀어 넣은 가방. 홈이 연발총 모양이다.", `연발총을 든 자가 ${arms.length}명`);
    return;
  }
  const D = w.deal; if (!D) return; const gang = D.stays.filter((s) => s.who === "gang").map((s) => s.g), guests = D.stays.filter((s) => s.who === "guest").map((s) => s.g), G = R.shuffle([...gang]), on = (g: (typeof GUESTS)[0], u: number, v: number, m: Clue["m"], title: string, body: string, fact = "", more: Partial<Clue> = {}) => { const [x, z] = g.at(u, v); put(m, x, g.y + 1.25, z, 1, title, body, fact, more); };
  put("clue_note", 8.25, 0.9, 9.72, 1, "야간 직원의 쪽지", `“${G[0].no}호 손님이 밤마다 긴 상자를 나른다. 청소도 못 하게 한다. 사장님께 말할 것.” 날짜는 어제다.`, `${G[0].no}호가 수상하다`, { no: G[0].no });
  const at = w.actors.find((a) => a.brain?.rover); if (at) put("clue_radio", 11.56, 1.5, 9.3, 1, "주파수가 맞춰진 무전기", `지직거리는 소리 사이로 “${w.roomName(w.roomOf(at), at.y)} 이상 없음”이라는 말이 되풀이된다.`, `망보는 자: ${w.roomName(w.roomOf(at), at.y)}에서 시작`);
  const far = G.find((g) => g !== G[0] && guests.some((q) => q.y === g.y)) ?? G[1], g0 = guests.find((q) => q.y === far.y) ?? guests[0]; if (g0) on(g0, 4.55, 1.4, "clue_note", "투숙객의 불평", `“${far.no}호가 너무 시끄러워요. 쇠가 부딪치는 소리가 나고, 문을 두드려도 대답이 없어요.” 접수대에 내지 못한 쪽지다.`, `${far.no}호가 수상하다`, { no: far.no });
  const T = w.sp.doors.filter((d) => d.trap), names = T.map((d) => (d.def.name ?? "").replace(" 문", "")).join(", "); if (T.length) on(G[0], 0.62, 2.5, "clue_kit", "함정을 만들고 남은 것", `경보기 상자, 낚싯줄, 가위. 상자에 ${names}라고 갈겨써 놓았다.`, `함정이 걸린 문: ${names}`, { traps: true });
  on(G[1], 0.62, 2.5, "clue_cash", "고무줄로 묶은 돈", "같은 액수로 일곱 묶음. 사 갈 사람이 먼저 보낸 선금이다. 거래는 오늘 밤에 끝날 예정이었다.");
  if (arms.length && G[2]) { const g = G[2], q = [[2.1, 3.0], [1.9, 3.5], [3.6, 3.9], [2.9, 1.0], [3.9, 2.6]].map(([u, v]) => g.at(u, v)).find(([x, z]) => !w.sp.blocked(x, g.y, z, 0.3, 0.6)); if (q) put("clue_case", q[0], g.y + 0.3, q[1], g.out > 0 ? 2 : 0, "빈 총 가방", "소총 모양의 홈이 비어 있다. 팔 물건을 꺼내 들었다.", `연발총을 든 자가 ${arms.length}명`); }
}
/** 눈앞의 읽지 않은 단서. */
export function clueNear(w: World): number { const m = w.me, e = w.eye(m), f = fwd(m.yaw, m.pitch); let best = -1, top = 0.86; w.clues.forEach((c, i) => { if (c.read) return; const p = v3(c.x, c.y + 0.12, c.z), d = dist3(e, p); if (d > 2.4 || dist2(m, p) > 1.9) return; const q = ((p.x - e.x) * f.x + (p.y - e.y) * f.y + (p.z - e.z) * f.z) / d; if (q > top && w.sp.clear(e, v3(p.x, p.y + 0.1, p.z))) (top = q), (best = i); }); return best; }
export function readClue(w: World, i: number): void {
  if (w.link) { w.link("clue", [i]); return; }
  const c = w.clues[i]; if (!c || c.read) return; c.read = true; if (c.no && w.deal) w.deal.hint.add(c.no); if (c.traps) for (const d of w.sp.doors) if (d.trap) spot(w, d, true); w.ev.push({ t: "ui", k: "clue", id: i });
}
export const facts = (w: World): string[] => w.clues.filter((c) => c.read && c.fact).map((c) => c.fact);
