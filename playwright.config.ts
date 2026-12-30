import { defineConfig } from "@playwright/test";
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
const root = join(homedir(), "Library/Caches/ms-playwright");
const installed = existsSync(root)
  ? readdirSync(root)
      .filter((d) => d.startsWith("chromium_headless_shell-"))
      .sort()
      .reverse()
      .map((d) =>
        join(
          root,
          d,
          "chrome-headless-shell-mac-" + process.arch,
          "chrome-headless-shell",
        ),
      )
      .find((p) => existsSync(p))
  : undefined;
const baseURL = "http://127.0.0.1:3417";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  fullyParallel: true,
  workers: 5,
  timeout: 15000,
  globalTimeout: 55000,
  use: {
    baseURL,
    launchOptions: { executablePath: installed },
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: "ko-KR",
    serviceWorkers: "block",
  },
  webServer: {
    command: "npm start -- -H 127.0.0.1",
    url: baseURL,
    env: {
      GENRANK_API_KEY: "",
      DATA_GO_KR_KEY: "",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
