import { FindPlace } from "./Shell";
export default function Missing() {
  return (
    <main className="wrap directory">
      <h1>페이지를 찾을 수 없어요</h1>
      <p>주소를 확인하거나 장소 이름으로 찾아보세요.</p>
      <FindPlace />
    </main>
  );
}
