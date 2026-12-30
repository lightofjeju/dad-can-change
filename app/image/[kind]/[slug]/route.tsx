import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { info, type Params } from "@/lib/meta";
export async function GET(_: Request, { params }: Params) {
  const { kind, slug } = await params;
  const { title, description } = info(kind, slug);
  const data = await readFile(
    process.cwd() +
      "/node_modules/pretendard/dist/web/static/woff/Pretendard-Bold.woff",
  );
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        background: "#fffcf5",
        color: "#142f47",
        padding: 75,
        fontFamily: "Pretendard",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", width: 720 }}>
        <div style={{ fontSize: 38, color: "#00665f" }}>아빠가 갈 곳</div>
        <div
          style={{ fontSize: title.length > 16 ? 62 : 82, margin: "45px 0" }}
        >
          {kind === "home" ? "아빠도 기저귀를 갈 수 있을까?" : title}
        </div>
        <div style={{ fontSize: 34, lineHeight: 1.5 }}>{description}</div>
      </div>
      <div
        style={{
          display: "flex",
          background: "#258b82",
          width: 260,
          height: 436,
          border: "12px solid #15534f",
          justifyContent: "center",
          paddingTop: 80,
        }}
      >
        <div
          style={{
            display: "flex",
            background: "#fff",
            height: 85,
            padding: "22px",
            fontSize: 30,
            borderRadius: 15,
          }}
        >
          남자화장실
        </div>
        <div
          style={{
            display: "flex",
            position: "absolute",
            width: 76,
            height: 18,
            right: 18,
            bottom: 174,
            background: "#ffcf54",
            borderRadius: 9,
          }}
        />
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      fonts: [{ name: "Pretendard", data, weight: 700 }],
    },
  );
}
