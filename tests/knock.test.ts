import assert from "node:assert/strict";
import test from "node:test";
import { initialKnock, detectKnock, type Sample } from "../lib/knock";

for (const dt of [16, 33]) {
  function run(acceleration: (i: number, t: number) => number, gravity = 0) {
    let state = initialKnock;
    const hits: number[] = [];
    for (let i = 0; i < 300; i++) {
      const t = dt * i;
      const a = acceleration(i, t);
      const sample: Sample = {
        t,
        x: Math.cos(i) / 6,
        y: a * 0.6,
        z: gravity + a * 0.8 + Math.sin(i) / 5,
      };
      state = detectKnock(state, sample);
      if (state.knocked) hits.push(t);
    }
    return hits.length;
  }

  test(`${dt}ms · 짧고 강한 충격 두 번, 중력과 작은 진동 포함`, () => {
    for (const gravity of [0, 9.81]) {
      const gap = Math.round(320 / dt);
      assert.equal(
        run((i) => {
          if (i === 10 || i === 10 + gap) return 13;
          if (i === 11 || i === 11 + gap) return -4;
          return 0;
        }, gravity),
        1,
      );
    }
  });
  test(`${dt}ms · 100~700ms 사이에서만 열림`, () => {
    const pair = (gap: number) =>
      run((i) => (i === 10 || i === 10 + gap ? 12 : 0));
    assert.equal(pair(Math.floor(99 / dt)), 0);
    assert.equal(pair(Math.ceil(100 / dt)), 1);
    const gap = Math.ceil(100 / dt);
    assert.equal(
      run((i) => {
        if (i === 10 || i === 10 + gap) return 14;
        if (i === 11 || i === 11 + gap) return -6;
        return 0;
      }),
      1,
    );
    assert.equal(pair(Math.floor(700 / dt)), 1);
    assert.equal(pair(Math.ceil(701 / dt)), 0);
  });
  test(`${dt}ms · 걸을 때의 완만한 흔들림`, () => {
    for (const hz of [1.7, 2, 2.3])
      assert.equal(
        run((_, t) => 9 * Math.sin((t * Math.PI * hz) / 500), 9.81),
        0,
      );
  });
  test(`${dt}ms · 계속 흔들기`, () => {
    for (const hz of [3, 5, 7, 9])
      assert.equal(
        run((i, t) => (i < 10 ? 0 : 17 * Math.sin((t * Math.PI * hz) / 500))),
        0,
      );
    assert.equal(
      run((i) => (i < 10 ? 0 : i % 2 ? 16 : -16)),
      0,
    );
  });
  test(`${dt}ms · 한 번 부딪히고 잔진동이 남을 때`, () => {
    assert.equal(
      run((i) => [23, -13, 8, -4, 1][i - 10] ?? 0),
      0,
    );
  });
  test(`${dt}ms · 내려놓으며 자세가 바뀌거나 작게 튈 때`, () => {
    assert.equal(
      run((i) => [2, 5, 7, 10, 16, 30, -9, 4][i - 10] ?? (i < 10 ? 0 : 9.81)),
      0,
    );
    const bounce = 10 + Math.round(150 / dt);
    assert.equal(
      run((i) => (i === 10 ? 32 : i === bounce ? -8 : 0)),
      0,
    );
  });
}
