import { source } from "@/lib/core";
import slugs from "../data/genrank-slugs.json";

// 추천 자료 옆에서 GenRank의 그 장소 페이지로도 갈 수 있게 한다.
export function PlaceSource({
  name,
  short = false,
}: {
  name: string;
  short?: boolean;
}) {
  const slug = (slugs as Record<string, string>)[name];
  return slug ? (
    <a
      className="source"
      href={"https://www.genrank.com/ko-kr/e/" + encodeURIComponent(slug)}
      aria-label={"GenRank에서 " + name + " 장소 보기"}
      target="_blank"
      rel="noreferrer"
    >
      {short ? "GenRank 장소" : "GenRank에서 장소 보기"}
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
      <PlaceSource name={name} short />
      {slug && (
        <>
          <QuestionSource slug={slug} label={name + " 추천 질문"} short />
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
  label = text,
  short = false,
}: {
  slug: string;
  text?: string;
  label?: string;
  short?: boolean;
}) {
  return (
    <a
      className="source"
      href={source(slug)}
      title={text}
      aria-label={label && "GenRank에서 " + label + " 보기"}
      target="_blank"
      rel="noreferrer"
    >
      {short ? "GenRank 질문" : "GenRank에서 질문 보기"}
    </a>
  );
}
