import { readFileSync } from "node:fs";
import { loadEnv } from "vite";
import { google } from "./google.js";
try {
  const env = loadEnv("development", process.cwd(), "");
  env.GOOGLE_SERVICE_ACCOUNT_JSON ||= readFileSync(
    "secrets/service-account.json",
    "utf8",
  );
  const result = await google(env, null);
  console.log(
    result.data.units.length,
    "unit,",
    result.data.logs.length,
    "catatan EOH.",
    result.data.ready ? "ASUMSI siap." : "Periksa tab ASUMSI.",
  );
} catch (e) {
  console.error(
    "Gagal membaca Sheets.",
    e.status ||
      e.message.startsWith("Autentikasi") ||
      e.message.startsWith("Cek header")
      ? e.message
      : "Periksa .env.local, JSON, nama tab, dan data master.",
  );
  process.exitCode = 1;
}
