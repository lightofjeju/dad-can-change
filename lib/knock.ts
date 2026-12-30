// 시간은 ms, 가속도는 m/s². 기준 벡터를 빼므로 중력이 포함된 값도 쓸 수 있다.
export type Sample = { t: number; x: number; y: number; z: number };
type Impact = { t: number; peak: number };
type KnockState = {
  last?: Sample;
  quiet: number;
  pulse?: Impact;
  first?: Impact;
  pair?: boolean;
  knocked: boolean;
};
// 손가락 마디로 뒷면을 가볍게 친 정도. 걸을 때의 흔들림은 표본 사이 변화가 1 안팎이다.
const HIT = 4;
const CALM = 1.8;
export const initialKnock: KnockState = { quiet: 0, knocked: false };

export function detectKnock(state: KnockState, sample: Sample): KnockState {
  const { t, x, y, z } = sample;
  if (![t, x, y, z].every(Number.isFinite)) return initialKnock;
  const { last, pulse, quiet, pair } = state;
  const reset = { ...initialKnock, last: sample, quiet: 1 };
  if (!last || t <= last.t || t - last.t > 90 || state.knocked) return reset;
  const delta = Math.hypot(x - last.x, y - last.y, z - last.z);
  const first =
    state.first && t - state.first.t <= 700 ? state.first : undefined;

  if (pulse) {
    // 충격 직전의 자세로 빠르게 돌아와야 한다. 손을 돌리거나 내려놓으면 취소한다.
    if (t - pulse.t > 75) return reset;
    if (delta > CALM)
      return {
        ...state,
        last: { ...last, t },
        pulse: { ...pulse, peak: Math.max(pulse.peak, delta) },
      };
    if (!state.first) return { ...reset, first: pulse };
    const ratio = pulse.peak / state.first.peak;
    // 처음보다 훨씬 작게 튀는 충격은 노크로 세지 않는다.
    return ratio >= 0.33 && ratio <= 3 ? { ...reset, pair: true } : reset;
  }

  if (delta <= CALM) {
    // 두 번째 충격 뒤에도 잦아드는지 확인해 연달아 흔드는 동작을 걸러 낸다.
    if (pair && quiet >= 2) return { ...initialKnock, knocked: true };
    return { ...reset, first, pair, quiet: quiet + 1 };
  }
  // 33ms 표본에서 2칸짜리 충격이 132ms 간격으로 오면 사이에 두 칸만 남는다.
  if (
    pair ||
    quiet < (first ? 2 : 3) ||
    delta < HIT ||
    (first && t - first.t < 100)
  )
    return reset;
  return { ...initialKnock, last, first, pulse: { t, peak: delta } };
}
