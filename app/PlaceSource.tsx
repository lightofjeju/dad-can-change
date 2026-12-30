import slugs from "../data/genrank-slugs.json";

// 추천 자료 옆에서 GenRank의 그 장소 페이지로도 갈 수 있게 한다.
export function PlaceSource({ name }: { name: string }) {
  const slug = (slugs as Record<string, string>)[name];
  return slug ? (
    <a
      className="source"
      href={"https://www.genrank.com/ko-kr/e/" + encodeURIComponent(slug)}
      target="_blank"
      rel="noreferrer"
    >
      GenRank에서 {name} 보기
    </a>
  ) : null;
}
