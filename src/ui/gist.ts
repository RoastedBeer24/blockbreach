/** 탄창을 뽑아 본 만큼의 짐작. */
export const gist = (n: number, mag: number): string => { const k = n / mag; return n <= 0 ? "비었다" : k >= 0.97 ? "가득" : k > 0.78 ? "거의 가득" : k > 0.57 ? "절반 넘게" : k > 0.42 ? "절반쯤" : k > 0.22 ? "절반이 안 된다" : "조금"; };
