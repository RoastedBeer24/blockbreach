// 임무마다의 이름과 브리핑 글, 고를 수 있는 시작 자리.
/** 브리핑의 사진과 사람. 그림은 tools/photos.mjs가 찍는다. */
export interface Photo { img: string; text: string }
export interface Face { img: string; name: string; text: string; foe: boolean }
export interface Mission { /** 현장 사진 */ photos: Photo[]; /** 알려진 사람 */ people: Face[]; /** 신고나 첩보의 기록 */ log: { head: string; lines: [string, string][]; tail: string }; id: string; title: string; level: string; lead: string; body: string; ways: string; goal: string; floors: string[]; /** 시작 자리. 첫째가 처음 고른 것이다 */ starts?: { k: "front" | "roof"; name: string; note: string }[] }
export const MISSIONS: Mission[] = [
  {
    id: "house", title: "주택가 인질 사건", level: "첫 임무",
    lead: "무장 강도들이 2층 주택에 침입해 집에 있던 사람들을 붙잡고 있습니다. 용의자는 <b>3명에서 5명</b>, 갇힌 사람은 <b>2명에서 3명</b>으로 추정됩니다. 소총을 든 용의자가 섞여 있을 수 있습니다.",
    body: "용의자를 모두 제압하거나 체포하고, 갇힌 사람을 전부 안전하게 확보합니다. 먼저 투항을 외치고, 위협이 될 때만 쏘세요. 살려서 잡을수록 평가가 높습니다.",
    ways: "현관(잠김), 뒷문(잠김), 차고 옆문(열림)입니다. 1층 차고의 차단기를 내리면 집 안의 불이 꺼집니다.", goal: "용의자를 모두 제압하고 민간인을 구한다", floors: ["1층", "2층"],
    photos: [{ img: "house_front", text: "앞. 붉은 현관문은 잠겨 있고, 왼쪽이 차고다." }, { img: "house_back", text: "뒤. 부엌으로 이어지는 흰 뒷문. 2층에도 불이 켜져 있다." }, { img: "house_yard", text: "옆. 차고 옆문은 잠겨 있지 않다." }],
    people: [
      { img: "civ_woman", name: "마라 헤일", text: "집주인. 보석 감정사로, 맡은 물건을 서재 금고에 두는 일이 있다.", foe: false }, { img: "civ_man", name: "오언 헤일", text: "마라의 배우자. 저녁에는 대개 집에 있다.", foe: false }, { img: "civ_elder", name: "로절린드 헤일", text: "오언의 어머니. 걸음이 느리다.", foe: false },
      { img: "sus_hood", name: "신원 미상", text: "두건과 복면. 이웃이 본 사람은 셋이지만 더 있을 수 있다.", foe: true }, { img: "sus_heavy", name: "신원 미상", text: "조끼를 입고 긴 총을 든 자를 보았다는 말이 있다.", foe: true },
    ],
    log: { head: "신고 전화 · 20시 47분", lines: [["신고자", "옆집인데요, 헤일 씨네 집에 사람들이 들어갔어요. 문을 부수는 소리가 났어요."], ["상황실", "몇 명인지 보셨습니까?"], ["신고자", "셋… 아니, 더 있어요. 하나는 긴 총을 들었어요."], ["상황실", "집 안에 누가 있는지 아십니까?"], ["신고자", "차가 그대로 있으니까 누군가는 있을 거예요. 방금 위층 커튼이 움직였어요."]], tail: "20시 53분, 순찰차가 집을 에워쌌다. 안에서는 대답이 없다." },
  },
  {
    id: "motel", title: "모텔 총기 거래", level: "어려움",
    lead: "불법 총기를 파는 일당이 길가의 3층 모텔에 방을 여럿 빌렸습니다. 용의자는 <b>6명에서 8명</b>, 방탄복을 입은 자가 있습니다. 아무것도 모르는 투숙객과 야간 직원 <b>4명에서 6명</b>이 함께 있습니다.",
    body: "어느 방에 누가 있는지 모릅니다. <b>1층 사무실의 숙박부</b>를 보면 방이 평면도에 표시되고 객실 열쇠도 얻습니다. 용의자를 제압하고, 투숙객을 지키고, <b>총기 상자 2개와 거래 장부</b>를 확보하세요. 큰 소리가 나면 다른 방의 일당이 깨어나 모이거나 장부를 없애려 합니다.",
    ways: "정문은 열려 있고 옆문과 뒷문은 잠겨 있습니다. 옥상에서 시작하면 고리에 줄을 걸고 창으로 들어갈 수 있습니다.", goal: "숙박부로 방을 찾고, 일당과 증거를 확보한다", floors: ["1층", "2층", "3층", "옥상"],
    photos: [{ img: "motel_front", text: "앞. 주차장에서 본 모텔. 정문은 가운데 있다." }, { img: "motel_lobby", text: "로비. 접수대 뒤의 나무 문이 숙박부가 있는 사무실이다." }, { img: "motel_roof", text: "옥상. 노란 줄무늬 기둥이 줄을 거는 고리다." }],
    people: [
      { img: "sus_dealer", name: "빅터 솔", text: "총을 파는 사람. 오늘 밤의 거래를 꾸몄다. 권총이나 산탄총을 지닌다.", foe: true }, { img: "sus_tank", name: "솔의 경호", text: "연발총과 방탄복. 한두 명이 늘 곁을 지킨다.", foe: true }, { img: "sus_track", name: "운반책", text: "상자를 나르는 자들. 몇 명인지는 모른다.", foe: true },
      { img: "civ_man_b", name: "야간 직원", text: "1층 로비나 사무실에 있다. 일당이 아니다.", foe: false }, { img: "civ_woman", name: "투숙객", text: "세 방에 나누어 묵는다. 일당이 손님인 척할 수도 있다.", foe: false },
    ],
    log: { head: "잠복 기록 · 6일째", lines: [["18시 20분", "솔이 도착. 긴 상자 여럿을 2층과 3층으로 나누어 옮긴다."], ["19시 05분", "방마다 한 사람씩 문을 열어 보고 무언가를 문틀에 붙인다. 함정으로 보인다."], ["20시 40분", "사 갈 쪽에서 전화. “자정에 간다. 장부를 준비해 둬.”"], ["21시 10분", "망보는 자 하나가 방을 나와 돌아다닌다."]], tail: "사 갈 사람이 오기 전에 들어간다. 장부가 남아 있어야 산 사람들까지 잡을 수 있다." },
    starts: [{ k: "front", name: "정문", note: "숙박부가 가깝다" }, { k: "roof", name: "옥상", note: "창으로 덮친다" }],
  },
  {
    id: "cold", title: "냉동 창고 점거", level: "아주 어려움",
    lead: "화물을 빼돌리던 일당이 들통나자 냉동 물류창고를 점거했습니다. 용의자는 <b>7명에서 9명</b>, 연발총을 든 자가 있습니다. 퇴근하지 못한 야간 직원 <b>5명이나 6명</b>이 흩어져 숨었거나 붙들려 있습니다.",
    body: "일당의 일부가 <b>직원의 작업 조끼</b>를 입었습니다. 옷이 아니라 <b>손</b>을 보고 판단하세요. 선반 사이는 멀리까지 트여 있고, 위쪽 철제 통로에서도 내려다봅니다. 냉동실은 찬 김 때문에 몇 걸음 앞만 보입니다. 열화상이면 김 속의 사람이 보입니다.",
    ways: "하역장의 가운데 문은 열려 있고, 서쪽의 옆문은 잠겨 있지 않습니다. 북쪽과 동쪽 문은 잠겨 있습니다. 옥상에서 시작하면 2층 창으로 레펠해 들어가거나 계단실로 내려갑니다.", goal: "일당을 제압하고 야간 직원을 모두 구한다", floors: ["1층", "2층", "옥상"],
    photos: [{ img: "cold_front", text: "앞마당. 하역장의 문 셋 가운데 중간 것만 열려 있다." }, { img: "cold_hall", text: "선반 창고. 벽을 따라 철제 통로가 돈다." }, { img: "cold_freeze", text: "냉동실. 문을 닫아 두면 김이 가득 찬다." }],
    people: [
      { img: "sus_heavy", name: "신원 미상", text: "방탄조끼와 긴 총. 점거를 이끄는 것으로 보인다.", foe: true }, { img: "sus_jacket", name: "빼돌린 쪽의 운전사", text: "석 달 동안 밤마다 같은 트럭을 몰았다.", foe: true }, { img: "worker_c", name: "조끼를 입은 일당", text: "사물함에서 조끼를 훔쳐 입었다. 몇 명인지는 모른다.", foe: true },
      { img: "worker_b", name: "야간 직원", text: "주황이나 노란 작업 조끼. 겁에 질려 숨어 있다.", foe: false }, { img: "worker_a", name: "지게차 기사", text: "처음 신고한 사람. 전화가 끊겼다.", foe: false },
    ],
    log: { head: "신고 전화 · 01시 12분", lines: [["신고자", "노스웰 냉동 창고예요. 사장 몰래 짐을 빼돌리던 놈들이 총을 꺼냈어요."], ["상황실", "지금 어디 계십니까?"], ["신고자", "선반 뒤요. 다들 흩어졌어요. 저놈들이 우리 조끼를 뺏어 입었어요."], ["상황실", "조끼를요?"], ["신고자", "멀리서 보면 누가 누군지 몰라요. 위쪽 통로에도 하나 올라갔……"]], tail: "01시 13분, 전화가 끊겼다. 트럭 한 대가 시동을 켠 채 서 있다." },
    starts: [{ k: "front", name: "앞마당", note: "하역장으로 들어간다" }, { k: "roof", name: "옥상", note: "2층 창으로 덮친다" }],
  },
];
export const missionOf = (id: string): Mission => MISSIONS.find((m) => m.id === id) ?? MISSIONS[0];
