// 임무마다의 이름과 브리핑 글, 고를 수 있는 시작 자리.
export interface Mission { id: string; title: string; level: string; lead: string; body: string; ways: string; goal: string; floors: string[]; /** 시작 자리. 첫째가 처음 고른 것이다 */ starts?: { k: "front" | "roof"; name: string; note: string }[] }
export const MISSIONS: Mission[] = [
  {
    id: "house", title: "주택가 인질 사건", level: "첫 임무",
    lead: "무장 강도들이 2층 주택에 침입해 집에 있던 사람들을 붙잡고 있습니다. 용의자는 <b>3명에서 5명</b>, 갇힌 사람은 <b>2명에서 3명</b>으로 추정됩니다. 소총을 든 용의자가 섞여 있을 수 있습니다.",
    body: "용의자를 모두 제압하거나 체포하고, 갇힌 사람을 전부 안전하게 확보합니다. 먼저 투항을 외치고, 위협이 될 때만 쏘세요. 살려서 잡을수록 평가가 높습니다.",
    ways: "현관(잠김), 뒷문(잠김), 차고 옆문(열림)입니다. 1층 차고의 차단기를 내리면 집 안의 불이 꺼집니다.", goal: "용의자를 모두 제압하고 민간인을 구한다", floors: ["1층", "2층"],
  },
  {
    id: "motel", title: "모텔 총기 거래", level: "어려움",
    lead: "불법 총기를 파는 일당이 길가의 3층 모텔에 방을 여럿 빌렸습니다. 용의자는 <b>6명에서 8명</b>, 방탄복을 입은 자가 있습니다. 아무것도 모르는 투숙객과 야간 직원 <b>4명에서 6명</b>이 함께 있습니다.",
    body: "어느 방에 누가 있는지 모릅니다. <b>1층 사무실의 숙박부</b>를 보면 방이 평면도에 표시되고 객실 열쇠도 얻습니다. 용의자를 제압하고, 투숙객을 지키고, <b>총기 상자 2개와 거래 장부</b>를 확보하세요. 큰 소리가 나면 다른 방의 일당이 깨어나 장부를 없애거나 달아납니다.",
    ways: "정문은 열려 있고 옆문과 뒷문은 잠겨 있습니다. 옥상에서 시작하면 고리에 줄을 걸고 창으로 들어갈 수 있습니다.", goal: "숙박부로 방을 찾고, 일당과 증거를 확보한다", floors: ["1층", "2층", "3층", "옥상"],
    starts: [{ k: "front", name: "정문", note: "숙박부가 가깝다" }, { k: "roof", name: "옥상", note: "창으로 덮친다" }],
  },
];
export const missionOf = (id: string): Mission => MISSIONS.find((m) => m.id === id) ?? MISSIONS[0];
