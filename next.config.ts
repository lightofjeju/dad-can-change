import type { NextConfig } from "next";
const config: NextConfig = {
  devIndicators: false,
  htmlLimitedBots: /.*/,
  outputFileTracingIncludes: {
    "/image/*/*": [
      "./node_modules/pretendard/dist/web/static/woff/Pretendard-Bold.woff",
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};
export default config;
