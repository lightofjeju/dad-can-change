import test from "node:test";
import assert from "node:assert/strict";
import { useState } from "react";
import { JSDOM } from "jsdom";
import { Door } from "../app/Doors";

const { window: w } = new JSDOM("<body></body>", {
  url: "https://localhost/",
  pretendToBeVisual: true,
});
Object.assign(globalThis, {
  window: w,
  document: w.document,
  HTMLElement: w.HTMLElement,
});
Object.defineProperty(globalThis, "localStorage", { value: w.localStorage });
const vibrations: number[][] = [];
Object.defineProperty(navigator, "vibrate", {
  value: (pattern: number[]) => vibrations.push(pattern),
});
const { render, fireEvent, cleanup, act } =
  await import("@testing-library/react");
test.afterEach(() => {
  cleanup();
  vibrations.length = 0;
  w.localStorage.clear();
});

function Fixture({ men }: { men: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <Door
      kind={men ? "men" : "women"}
      name="시험"
      open={open}
      toggle={() => setOpen((value) => !value)}
    />
  );
}
for (const men of [true, false]) {
  test(men ? "두 번 대답하고 열림" : "조용히 기다리다 열림", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const ui = render(<Fixture men={men} />);
    const door = ui.getByRole("button", { name: /밀어서/ });
    fireEvent.click(door);
    assert.equal(ui.getByText("똑똑").className, "knocking knock");
    act(() => t.mock.timers.tick(560));
    assert.equal(door.getAttribute("aria-expanded"), "false");
    assert.equal(
      ui.getByText(men ? "똑똑" : "대답이 없어요").className,
      men ? "knocking reply" : "knocking silence",
    );
    act(() => t.mock.timers.tick(540));
    assert.equal(door.getAttribute("aria-expanded"), "true");
    assert.deepEqual(vibrations, [men ? [40, 90, 40] : [220]]);
  });
}

test("한 번 더 누르면 즉시 열리고 예약된 대답과 진동은 취소", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const ui = render(<Fixture men />);
  const door = ui.getByRole("button", { name: /밀어서/ });
  fireEvent.click(door);
  fireEvent.click(door);
  assert.equal(door.getAttribute("aria-expanded"), "true");
  act(() => t.mock.timers.tick(1500));
  assert.equal(door.getAttribute("aria-expanded"), "true");
  assert.deepEqual(vibrations, [[40, 90, 40]]);
});

test("노크 소리는 기본으로 꺼져 있고 다시 열어도 선택을 기억", () => {
  const ui = render(<Fixture men />);
  const sound = ui.getByRole("button", { name: "노크 소리" });
  assert.equal(sound.getAttribute("aria-pressed"), "false");
  fireEvent.click(sound);
  ui.unmount();
  const next = render(<Fixture men />);
  assert.equal(
    next
      .getByRole("button", { name: "노크 소리" })
      .getAttribute("aria-pressed"),
    "true",
  );
});

test("소리를 켜면 노크가 두 번씩 들리고, 끄면 대답은 소리 없이 표시", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const buffers: Float32Array[] = [];
  class Audio {
    state = "running";
    sampleRate = 44100;
    async resume() {}
    async close() {}
    createBuffer(_: number, length: number) {
      const samples = new Float32Array(length);
      return { getChannelData: () => samples };
    }
    createBufferSource() {
      return {
        buffer: { getChannelData: () => new Float32Array(0) },
        connect() {},
        disconnect() {},
        start() {
          buffers.push(this.buffer.getChannelData());
        },
      };
    }
  }
  Object.assign(globalThis, { AudioContext: Audio });
  t.after(() => {
    Reflect.deleteProperty(globalThis, "AudioContext");
  });
  const ui = render(<Fixture men />);
  const sound = ui.getByRole("button", { name: "노크 소리" });
  const door = ui.getByRole("button", { name: /밀어서/ });
  fireEvent.click(sound);
  fireEvent.click(door);
  act(() => t.mock.timers.tick(1000));
  assert.equal(buffers.length, 2);
  for (const data of buffers) {
    assert.ok(data.subarray(0, 900).some((x) => Math.abs(x) > 0.1));
    assert.ok(data.subarray(5400, 6400).every((x) => Math.abs(x) < 0.01));
    assert.ok(data.subarray(6615, 7515).some((x) => Math.abs(x) > 0.1));
  }
  fireEvent.click(door);
  fireEvent.click(door);
  fireEvent.click(sound);
  act(() => t.mock.timers.tick(1000));
  assert.equal(buffers.length, 3);
  assert.equal(door.getAttribute("aria-expanded"), "true");
});

function touchDevice(t: test.TestContext) {
  let observer: ((entries: { isIntersecting: boolean }[]) => void) | undefined;
  Object.defineProperties(navigator, {
    maxTouchPoints: { configurable: true, value: 5 },
    userAgent: { configurable: true, value: "Android" },
  });
  Object.assign(w, {
    IntersectionObserver: class {
      constructor(callback: typeof observer) {
        observer = callback;
      }
      observe() {}
      disconnect() {
        observer = undefined;
      }
    },
  });
  t.after(() => {
    Reflect.deleteProperty(navigator, "maxTouchPoints");
    Reflect.deleteProperty(navigator, "userAgent");
    Reflect.deleteProperty(w, "DeviceMotionEvent");
    Reflect.deleteProperty(w, "IntersectionObserver");
    Reflect.deleteProperty(document, "hidden");
  });
  return (isIntersecting: boolean) =>
    act(() => observer?.([{ isIntersecting }]));
}

test("화면에 보일 때 센서 값이 들어와야 안내하며 숨은 탭에서는 중단", (t) => {
  const visibility = touchDevice(t);
  const ui = render(<Fixture men />);
  const door = ui.getByRole("button", { name: /밀어서/ });
  const hint = "휴대폰을 똑똑 두드려도 열려요";
  let time = 0;
  function send(z: number | null) {
    const event = new w.Event("devicemotion");
    Object.defineProperties(event, {
      accelerationIncludingGravity: { value: { x: null, y: null, z } },
      timeStamp: { value: (time += 33) },
    });
    fireEvent(window, event);
  }
  function tap() {
    for (const z of [9, 9, 9, 9, 25, 9, 9, 9, 9]) send(z);
  }
  tap();
  assert.equal(ui.queryByText(hint), null);
  visibility(true);
  send(null);
  assert.equal(ui.queryByText(hint), null);
  tap();
  assert.ok(ui.getByText(hint));
  for (const hidden of [true, false]) {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: hidden,
    });
    fireEvent(document, new w.Event("visibilitychange"));
    assert.equal(ui.queryByText(hint), null);
    tap();
    assert.equal(ui.queryByText("똑똑"), null);
  }
  visibility(false);
  tap();
  assert.equal(ui.queryByText(hint), null);
  visibility(true);
  tap();
  tap();
  assert.ok(ui.getByText("똑똑"));
  fireEvent.click(door);
  assert.equal(door.getAttribute("aria-expanded"), "true");
  tap();
  tap();
  assert.equal(ui.queryByText("똑똑"), null);
  assert.equal(ui.queryByText(hint), null);
  assert.equal(door.getAttribute("aria-expanded"), "true");
});

test("동작 권한은 켜기 단추를 누를 때만 요청하고 거절하면 숨김", async (t) => {
  const visibility = touchDevice(t);
  let count = 0;
  Object.assign(w, {
    DeviceMotionEvent: {
      requestPermission: async () => {
        count++;
        return "denied";
      },
    },
  });
  const ui = render(<Fixture men />);
  const name = "휴대폰을 쳐서 열기 켜기";
  // 값이 저절로 들어오는 휴대폰이 있어 먼저 1.2초 들어 본다.
  visibility(true);
  assert.equal(ui.queryByText(name), null);
  await ui.findByRole("button", { name }, { timeout: 2500 });
  assert.equal(count, 0);
  await act(async () => {
    fireEvent.click(ui.getByRole("button", { name }));
  });
  assert.equal(count, 1);
  assert.equal(ui.queryByText(name), null);
  assert.equal(ui.queryByText("휴대폰을 똑똑 두드려도 열려요"), null);
});

test("터치가 되는 데스크톱에서도 동작 권한을 묻지 않음", (t) => {
  touchDevice(t);
  Object.defineProperty(navigator, "userAgent", {
    configurable: true,
    value: "Windows NT",
  });
  Object.assign(w, {
    DeviceMotionEvent: { requestPermission: async () => "granted" },
    matchMedia: (query: string) => ({ matches: query.includes("fine") }),
  });
  t.after(() => {
    Reflect.deleteProperty(w, "matchMedia");
  });
  const ui = render(<Fixture men />);
  assert.equal(ui.queryByText("휴대폰을 쳐서 열기 켜기"), null);
  assert.equal(ui.queryByText("휴대폰을 똑똑 두드려도 열려요"), null);
});
