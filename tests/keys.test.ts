import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("../src/ui/screen", () => ({ keysHeld: false }));
const { ACTIONS, assign, bound, caps, home, label, resetKeys } = await import("../src/ui/keys");
describe("조작 키", () => {
  afterEach(() => resetKeys());
  it("처음 배정이 서로 겹치지 않는다", () => expect(new Set(ACTIONS.map((a) => a[1])).size).toBe(ACTIONS.length));
  it("특수 장비는 Y와 휠 단추", () => { expect(home("KeyY")).toBe("KeyY"); expect(home("Mouse1")).toBe("KeyY"); expect(label("Mouse1")).toBe("휠 단추"); });
  it("휠 단추를 다른 일에 주면 그 일을 하고, 안내의 글자도 바뀐다", () => { assign("KeyT", "Mouse1"); expect(home("Mouse1")).toBe("KeyT"); expect(home("KeyY")).toBe("KeyY"); expect(assign("KeyY", "KeyK")).toBeNull(); expect(bound("KeyY")).toBe("KeyK"); expect(caps("<kbd>Y</kbd>")).toBe("<kbd>K</kbd>"); });
});
