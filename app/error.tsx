"use client";
import { FindPlace } from "./Shell";
export default function ErrorPage({
  reset,
  retry,
}: {
  reset?: () => void;
  retry?: () => void;
}) {
  return (
    <main className="wrap directory">
      <h1>화면을 불러오지 못했어요</h1>
      <p>잠시 후 다시 열거나 다른 장소를 찾아보세요.</p>
      <button className="next" onClick={retry ?? reset}>
        다시 시도
      </button>{" "}
      <FindPlace />
    </main>
  );
}
