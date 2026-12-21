import test from "node:test";
import assert from "node:assert/strict";
import { tables } from "./fixtures.js";
import { generateKeyPairSync, randomBytes, verify } from "node:crypto";
import handler from "./api/data.js";
test("Sesi, JWT service account, 17 unit, input, duplikasi, dan pengaturan lintas sesi", async () => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
  });
  const password = randomBytes(20).toString("hex");
  process.env.APP_PASSWORD = password;
  process.env.SPREADSHEET_ID = "test_spreadsheet_id_12345";
  process.env.GOOGLE_SERVICE_ACCOUNT_JSON = JSON.stringify({
    private_key: privateKey.export({ type: "pkcs8", format: "pem" }),
    client_email: "fake@example.invalid",
  });
  const data = tables();
  const old = global.fetch;
  let calls = 0;
  global.fetch = async (url, opts) => {
    calls++;
    if (url === "https://oauth2.googleapis.com/token") {
      const [h, p, s] = opts.body.get("assertion").split(".");
      assert.ok(
        verify(
          "RSA-SHA256",
          Buffer.from(h + "." + p),
          publicKey,
          Buffer.from(s, "base64url"),
        ),
      );
      return Response.json({ access_token: "test-token" });
    }
    assert.equal(opts.headers.Authorization, "Bearer test-token");
    if (url.includes(":batchGet"))
      return Response.json({ valueRanges: data.map((values) => ({ values })) });
    const i = url.includes("/ASUMSI!") ? 4 : 0;
    data[i].push(...JSON.parse(opts.body).values);
    return Response.json({});
  };
  let cookie = "";
  async function call(body, origin = "https://test.invalid") {
    const res = {
      setHeader(k, v) {
        if (k === "Set-Cookie") cookie = v.split(";")[0];
      },
      end(v) {
        this.data = JSON.parse(v);
      },
    };
    await handler(
      {
        body,
        method: body ? "POST" : "GET",
        headers: {
          origin,
          host: "test.invalid",
          cookie,
          "content-type": "application/json",
        },
      },
      res,
    );
    return res;
  }
  try {
    assert.equal((await call()).statusCode, 401);
    assert.equal(
      (await call({ kind: "login", password: "wrong" })).statusCode,
      401,
    );
    assert.equal(
      (await call({ kind: "login", password }, "https://untrusted.invalid"))
        .statusCode,
      403,
    );
    assert.equal(calls, 0);
    assert.equal((await call({ kind: "login", password })).statusCode, 200);
    const r = await call();
    assert.equal(r.data.units.length, 17);
    assert.equal(r.data.ready, true);
    assert.ok(!JSON.stringify(r.data).includes("test-token"));
    const item = { id: "GT31", date: "2025-01-01", n: 550, e: 15500 };
    assert.equal((await call(item)).statusCode, 200);
    assert.equal((await call(item)).statusCode, 409);
    assert.deepEqual((await call()).data.logs[0], item);
    const plan = {
      kind: "plan",
      id: "GT31",
      options: { phases: { 1: { starts: 0.2, duration: 5 } } },
    };
    assert.equal((await call(plan)).statusCode, 200);
    await call({ kind: "logout" });
    assert.equal((await call()).statusCode, 401);
    await call({ kind: "login", password });
    assert.deepEqual((await call()).data.prefs.GT31, plan.options);
  } finally {
    global.fetch = old;
  }
});
