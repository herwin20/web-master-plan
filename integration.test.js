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
  const sheetTitles = ["EOH", "BLOK12", "BLOK34", "BLOK5", "ASUMSI"];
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
      return Response.json({
        valueRanges: data.slice(0, 5).map((values) => ({ values })),
      });
    if (url.includes("?fields=sheets"))
      return Response.json({
        sheets: sheetTitles.map(
          (title, sheetId) => ({ properties: { title, sheetId } }),
        ),
      });
    if (url.includes("/MONITORING_OH!")) {
      if (!sheetTitles.includes("MONITORING_OH"))
        return Response.json({ error: "Missing sheet" }, { status: 400 });
      if (url.includes(":append")) {
        data[5].push(...JSON.parse(opts.body).values);
        return Response.json({});
      }
      return Response.json({ values: data[5] || [] });
    }
    if (url.includes(":batchUpdate")) {
      const { requests, data: updates } = JSON.parse(opts.body);
      for (const { addSheet, appendCells } of requests || []) {
        if (addSheet && !sheetTitles.includes(addSheet.properties.title)) {
          sheetTitles.push(addSheet.properties.title);
          data.push([]);
        }
        if (appendCells?.sheetId === 0)
          for (const row of appendCells.rows)
            data[0].push(
              row.values.map(
                (cell) =>
                  cell.userEnteredValue?.numberValue ??
                  cell.userEnteredValue?.stringValue ??
                  "",
              ),
            );
      }
      for (const update of updates || []) {
        if (update.range.startsWith("'JADWAL_RAPAT_2027'!")) {
          const idx = sheetTitles.indexOf("JADWAL_RAPAT_2027");
          if (idx >= 0) data[idx] = update.values;
          continue;
        }
        if (!update.range.startsWith("MONITORING_OH!")) continue;
        const row = +update.range.match(/A(\d+):L/)[1];
        data[5][row - 1] = update.values[0];
      }
      return Response.json({});
    }
    if (url.includes("/ASUMSI!A:C:append")) {
      data[4].push(...JSON.parse(opts.body).values);
      return Response.json({});
    }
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
    const savedItem = await call(item);
    assert.equal(savedItem.statusCode, 200, JSON.stringify(savedItem.data));
    assert.equal((await call(item)).statusCode, 409);
    assert.deepEqual((await call()).data.logs[0], item);
    const plan = {
      kind: "plan",
      id: "GT31",
      options: {
        phases: { 1: { starts: 0.2, duration: 5 } },
        overdueOH: {
          status: "no",
          date: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
          cycle: "2025-01-01:15000:550",
        },
      },
    };
    const savedPlan = await call(plan);
    assert.equal(savedPlan.statusCode, 200, JSON.stringify(savedPlan.data));
    const projectionDate = new Date(Date.now() + 7 * 86400000)
      .toISOString()
      .slice(0, 10);
    const savedProjections = await call({
      kind: "monitoring_save",
      projections: [
        {
          unit: "GT31",
          label: "Major/HGPI",
          date: projectionDate,
          e: 33000,
          n: 1250,
          duration: 3,
          resumeDate: new Date(Date.parse(projectionDate) + 3 * 86400000)
            .toISOString()
            .slice(0, 10),
        },
        {
          unit: "GT31",
          label: "Minor 13",
          date: new Date(Date.parse(projectionDate) + 30 * 86400000)
            .toISOString()
            .slice(0, 10),
          e: 8000,
          n: 250,
          duration: 3,
          resumeDate: new Date(Date.parse(projectionDate) + 33 * 86400000)
            .toISOString()
            .slice(0, 10),
        },
      ],
    });
    assert.equal(
      savedProjections.statusCode,
      200,
      JSON.stringify(savedProjections.data),
    );
    const projection = savedProjections.data.monitoring[0];
    assert.equal(projection.kind, "Proyeksi");
    assert.equal(projection.status, "Rencana");
    const updatedProjection = await call({
      kind: "monitoring_update",
      id: projection.id,
      status: "Proses",
      note: "Inspeksi awal",
      date: new Date(Date.parse(projectionDate) + 2 * 86400000)
        .toISOString()
        .slice(0, 10),
    });
    assert.equal(updatedProjection.statusCode, 200);
    assert.equal(updatedProjection.data.monitoring[0].status, "Proses");
    assert.equal(updatedProjection.data.monitoring[0].note, "Inspeksi awal");
    assert.equal(
      updatedProjection.data.monitoring[0].date,
      new Date(Date.parse(projectionDate) + 2 * 86400000)
        .toISOString()
        .slice(0, 10),
    );
    assert.equal(
      updatedProjection.data.monitoring[1].date,
      new Date(Date.parse(projectionDate) + 32 * 86400000)
        .toISOString()
        .slice(0, 10),
    );
    const revisedProjection = await call({
      kind: "monitoring_save",
      projections: [
        {
          unit: projection.unit,
          label: projection.label,
          date: new Date(Date.parse(projectionDate) + 2 * 86400000)
            .toISOString()
            .slice(0, 10),
          e: projection.e,
          n: projection.n,
          duration: projection.duration,
          resumeDate: new Date(Date.parse(projectionDate) + 5 * 86400000)
            .toISOString()
            .slice(0, 10),
        },
      ],
    });
    assert.equal(revisedProjection.statusCode, 200);
    assert.equal(
      revisedProjection.data.monitoring.filter((row) => row.kind === "Proyeksi")
        .length,
      2,
    );
    assert.equal(revisedProjection.data.monitoring[0].status, "Proses");
    assert.equal(revisedProjection.data.monitoring[0].note, "Inspeksi awal");
    const followup = await call({
      kind: "monitoring_add",
      unit: "GT31",
      date: projectionDate,
      duration: 4,
      label: "Pekerjaan susulan",
      note: "Cek material",
    });
    assert.equal(followup.statusCode, 200);
    const followupRow = followup.data.monitoring.find(
      (row) =>
        row.kind === "Susulan" &&
        row.label === "Pekerjaan susulan" &&
        row.note === "Cek material",
    );
    assert.ok(followupRow);
    assert.equal(followupRow.duration, 4);
    assert.equal(
      followupRow.resumeDate,
      new Date(Date.parse(projectionDate) + 4 * 86400000)
        .toISOString()
        .slice(0, 10),
    );
    const updatedFollowup = await call({
      kind: "monitoring_update",
      id: followupRow.id,
      duration: 6,
    });
    assert.equal(updatedFollowup.statusCode, 200);
    const updatedFollowupRow = updatedFollowup.data.monitoring.find(
      (row) => row.id === followupRow.id,
    );
    assert.equal(updatedFollowupRow.duration, 6);
    assert.equal(
      updatedFollowupRow.resumeDate,
      new Date(Date.parse(projectionDate) + 6 * 86400000)
        .toISOString()
        .slice(0, 10),
    );
    const meetingExport = await call({
      kind: "meeting_export",
      title: "JADWAL_RAPAT_2027",
      rows: [
        ["Unit", "Tipe OH", "Mulai OH", "R1"],
        ["GT31", "Minor 13", "2027-06-15", "2025-12-15"],
      ],
    });
    assert.equal(meetingExport.statusCode, 200);
    assert.equal(meetingExport.data.ok, true);
    assert.equal(meetingExport.data.title, "JADWAL_RAPAT_2027");
    assert.equal(meetingExport.data.count, 1);
    assert.ok(sheetTitles.includes("JADWAL_RAPAT_2027"));
    await call({ kind: "logout" });
    assert.equal((await call()).statusCode, 401);
    await call({ kind: "login", password });
    assert.deepEqual((await call()).data.prefs.GT31, plan.options);
  } finally {
    global.fetch = old;
  }
});
