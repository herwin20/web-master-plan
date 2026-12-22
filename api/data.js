import {
  createHmac,
  randomBytes,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { google } from "../server/google.js";
const digest = (x) => createHash("sha256").update(String(x)).digest();
const equal = (a, b) => timingSafeEqual(digest(a), digest(b));
export default async function handler(req, res) {
  const {
    APP_PASSWORD: password,
    GOOGLE_SERVICE_ACCOUNT_JSON: key,
    SPREADSHEET_ID: id,
  } = process.env;
  res.setHeader("Cache-Control", "private,no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const send = (status, data) => {
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify(data));
  };
  const fail = (status, message) => send(status, { error: "EOH: " + message });
  if (!password || password.length < 8)
    return fail(503, "Isi APP_PASSWORD minimal 8 karakter di server.");
  const sign = (value) =>
    createHmac("sha256", password)
      .update("eoh:" + value)
      .digest("hex");
  const cookie = (value, age) =>
    res.setHeader(
      "Set-Cookie",
      "eohSession=" +
        value +
        "; HttpOnly; SameSite=Strict; Path=/; Max-Age=" +
        age +
        (process.env.VERCEL || process.env.NODE_ENV === "production"
          ? "; Secure"
          : ""),
    );
  if (!["GET", "POST"].includes(req.method))
    return fail(405, "Metode tidak tersedia.");
  const post = req.method === "POST";
  const origin = req.headers.origin;
  const trusted =
    origin === "https://" + req.headers.host ||
    (!process.env.VERCEL &&
      origin === "http://" + req.headers.host &&
      /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host));
  if (
    post &&
    (!trusted || !req.headers["content-type"]?.startsWith("application/json"))
  )
    return fail(403, "Origin tidak valid.");
  let body = null;
  if (post) {
    try {
      body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
      const maxBody = ["monitoring_save", "meeting_export"].includes(body?.kind)
        ? 262144
        : 16384;
      if (!body || JSON.stringify(body).length > maxBody) throw Error();
    } catch {
      return fail(400, "Permintaan tidak valid.");
    }
    if (body.kind === "logout") {
      cookie("", 0);
      return send(200, { ok: true });
    }
    if (body.kind === "login") {
      if (typeof body.password !== "string" || !equal(body.password, password))
        return fail(401, "Kata sandi salah.");
      const value =
        String(Date.now() + 8 * 3600000) +
        "." +
        randomBytes(16).toString("hex");
      cookie(value + "." + sign(value), 28800);
      return send(200, { ok: true });
    }
  }
  const [exp, nonce, sig] = (
    req.headers.cookie?.match(/(?:^|;\s*)eohSession=([^;]+)/)?.[1] || ""
  ).split(".");
  if (
    !(+exp > Date.now()) ||
    !nonce ||
    !sig ||
    !equal(sign(exp + "." + nonce), sig)
  )
    return fail(401, "Silakan masuk.");
  if (!id || !key)
    return fail(503, "Isi SPREADSHEET_ID dan service account di server.");
  try {
    const { status, data } = await google(process.env, body);
    return send(status, data);
  } catch (err) {
    const allowed =
      err.status ||
      /^(Cek header|Autentikasi Google|Periksa unit)/.test(err.message);
    return fail(
      502,
      allowed
        ? err.message
        : "Periksa konfigurasi Google, data master, dan format tanggal.",
    );
  }
}
