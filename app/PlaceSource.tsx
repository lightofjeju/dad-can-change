import { source } from "@/lib/core";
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
      GenRank에서 장소 보기
    </a>
  ) : null;
}

export function SourceLine({
  name,
  slug,
  week,
}: {
  name: string;
  slug: string;
  week: string;
}) {
  return (
    <div className="sourceLine">
      <PlaceSource name={name} />
      {slug && (
        <>
          <QuestionSource slug={slug} />
          <small>
            <time>{week}</time> 측정 주
          </small>
        </>
      )}
    </div>
  );
}

export function QuestionSource({
  slug,
  text,
}: {
  slug: string;
  text?: string;
}) {
  return (
    <a
      className="source"
      href={source(slug)}
      title={text}
      target="_blank"
      rel="noreferrer"
    >
      GenRank에서 질문 보기
    </a>
  );
}
