import { day, num, validateLogBatch } from "../model.js";
import { validReference } from "../model.js";
import { parse, parseDate } from "../sheets.js";
import { today } from "../model.js";
const answer = (data, status = 200) => ({ status, data });
const error = (message, status = 400) =>
  answer({ error: "EOH: " + message }, status);
const monitoringKinds = [
  "monitoring_save",
  "monitoring_update",
  "monitoring_add",
];
const monitoringHeader = [
  "ID",
  "Unit",
  "Jenis",
  "Pekerjaan",
  "Tanggal",
  "EOH",
  "NOS",
  "Durasi OH",
  "Operasi Kembali",
  "Status",
  "Keterangan",
  "Diperbarui UTC",
];
const validDate = (v) =>
  typeof v === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;
const monitoringStatuses = ["Rencana", "Proses", "Selesai", "Batal"];
function validOptions(o) {
  const valid = (v, max) =>
    v == null || (Number.isFinite(v) && v >= 0 && v <= max);
  const validPlanDate = (v) =>
    typeof v === "string" &&
    /^20\d{2}-\d{2}-\d{2}$/.test(v) &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString().slice(0, 10) === v &&
    v >= today();
  const validOverdueOH = (v) =>
    v == null ||
    (!!v &&
      typeof v === "object" &&
      !Array.isArray(v) &&
      Object.keys(v).every((k) => ["status", "date", "cycle"].includes(k)) &&
      ["yes", "no"].includes(v.status) &&
      (v.status === "no" ? validPlanDate(v.date) : v.date == null) &&
      typeof v.cycle === "string" &&
      v.cycle.length > 0 &&
      v.cycle.length <= 120);
  if (
    !o ||
    typeof o !== "object" ||
    Array.isArray(o) ||
    Object.keys(o).some(
      (k) =>
        !["rate", "starts", "stage", "all", "phases", "overdueOH"].includes(k),
    ) ||
    !valid(o.rate, 240) ||
    !valid(o.starts, 100) ||
    (o.stage != null && (!Number.isInteger(o.stage) || !valid(o.stage, 99))) ||
    (o.all != null && typeof o.all !== "boolean") ||
    Object.entries(o.phases || {}).some(
      ([k, v]) =>
        !/^(major|[0-9]{1,2})$/.test(k) ||
        !v ||
        Object.keys(v).some(
          (x) => !["rate", "starts", "duration"].includes(x),
        ) ||
        !valid(v.rate, 240) ||
        !valid(v.starts, 100) ||
        !valid(v.duration, 3650),
    ) ||
    !validOverdueOH(o.overdueOH)
  )
    return false;
  return true;
}
let token,
  expires = 0;
export async function google(env, input) {
  const isMonitoringAction = monitoringKinds.includes(input?.kind);
  const isMeetingExport = input?.kind === "meeting_export";
  const action = ["monitor", "read"].includes(input?.kind) ? input : null;
  input = action
    ? null
    : isMonitoringAction || isMeetingExport
      ? input
      : normalizeInput(input);
  const entry =
    input?.kind === "plan" || isMonitoringAction ? null : input;
  const prefs = {};
  const key = JSON.parse(env.GOOGLE_SERVICE_ACCOUNT_JSON),
    id = env.SPREADSHEET_ID;
  if (!/^[\w-]{20,}$/.test(id || "")) throw Error("Config");
  const iat = Math.floor(Date.now() / 1000);
  if (!token || iat >= expires) {
    const base = (bytes) =>
      btoa(String.fromCharCode(...bytes))
        .replaceAll("+", "-")
        .replaceAll("/", "_")
        .replace(/=+$/, "");
    const utf = (s) => new TextEncoder().encode(s);
    const pack = (obj) => base(utf(JSON.stringify(obj)));
    const aud = "https://oauth2.googleapis.com/token";
    const msg =
      pack({ alg: "RS256", typ: "JWT" }) +
      "." +
      pack({
        iss: key.client_email,
        scope: "https://www.googleapis.com/auth/spreadsheets",
        aud,
        iat,
        exp: iat + 3600,
      });
    const privateKey = await crypto.subtle.importKey(
      "pkcs8",
      Uint8Array.from(
        atob(key.private_key.replace(/-----[^-]+-----|\s/g, "")),
        (c) => c.charCodeAt(0),
      ),
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const assertion =
      msg +
      "." +
      base(
        new Uint8Array(
          await crypto.subtle.sign("RSASSA-PKCS1-v1_5", privateKey, utf(msg)),
        ),
      );
    const r = await fetch(aud, {
      method: "POST",
      body: new URLSearchParams({
        assertion,
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      }),
    });
    if (!r.ok)
      throw Error(
        "Autentikasi Google gagal. Periksa email dan kunci service account.",
      );
    token = (await r.json()).access_token;
    expires = iat + 3300;
  }
  async function api(path, body, spreadsheet = false) {
    const res = await fetch(
      "https://sheets.googleapis.com/v4/spreadsheets/" +
        id +
        (spreadsheet ? "" : "/values") +
        path,
      {
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        method: body ? "POST" : "GET",
        body: body ? JSON.stringify(body) : undefined,
      },
    );
    if (!res.ok) {
      if (res.status === 401) expires = 0;
      const message =
        {
          400: "Periksa nama tab dan format spreadsheet.",
          403: "Aktifkan Google Sheets API dan beri akses Editor kepada service account.",
          404: "Spreadsheet tidak ditemukan. Periksa SPREADSHEET_ID dan izin.",
          429: "Kuota Sheets tercapai. Coba lagi dalam satu menit.",
        }[res.status] || "Layanan Google Sheets tidak merespons.";
      throw Object.assign(Error(message), { status: res.status });
    }
    return res.json();
  }
  if (isMeetingExport) return exportMeetingSheet(api, input);
  const q = new URLSearchParams({ valueRenderOption: "UNFORMATTED_VALUE" });
  for (const range of ["EOH!A:I", "BLOK12!A:E", "BLOK34!A:H", "BLOK5!A:E"])
    q.append("ranges", range);
  q.append("ranges", "ASUMSI!A:C");
  let result;
  try {
    result = await api(":batchGet?" + q);
  } catch (err) {
    if (err.status !== 400) throw err;
    q.delete("ranges", "ASUMSI!A:C");
    result = await api(":batchGet?" + q);
  }
  const tables = result.valueRanges.map((x) => x.values || []);
  const assumptions = tables[4] || [];
  normalizeTables(tables);
  const db = parse(
    tables.slice(0, 4),
    env.MASTER_DATE ? parseDate(env.MASTER_DATE) : today(),
  );
  extendLogs(tables[0], db);
  const before = new Map(db.units.map((u) => [u.id, { ...u }]));
  const special =
    input?.kind === "plan" && /^TANGGAL_UPDATE(?:_BLOK[1-5])?$/.test(input.id);
  if (
    input &&
    input.kind !== "batch" &&
    !special &&
    !isMonitoringAction &&
    !db.units.some((x) => x.id === input.id)
  )
    return error("Unit tidak ada di master.");
  const ready =
    assumptions[0]?.slice(0, 3).join(",").toUpperCase() ===
    "UNIT,KONFIGURASI,WAKTU";
  if (ready)
    for (const [id, raw] of assumptions.slice(1)) {
      if (!id || !raw) continue;
      const o = JSON.parse(raw);
      if (/^TANGGAL_UPDATE(?:_BLOK[1-5])?$/.test(id) && validReference(o?.date))
        prefs[id] = { date: o.date };
      if (db.units.some((x) => x.id === id) && validOptions(o)) prefs[id] = o;
    }
  if (input?.kind === "plan") {
    if (!ready)
      return error(
        "Tambahkan tab ASUMSI dengan header Unit, Konfigurasi, Waktu.",
      );
    if (
      special &&
      !checkBlockDate(input.id, input.options?.date, db.logs, db.date)
    )
      return error("Tanggal Update tidak valid.");
    if (special) input.options = { date: input.options.date };
    if (!special && !validOptions(input.options))
      return error("Periksa laju dan durasi OH.");
    await api(
      "/ASUMSI!A:C:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS",
      {
        values: [
          [input.id, JSON.stringify(input.options), new Date().toISOString()],
        ],
      },
    );
    prefs[input.id] = input.options;
  }
  if (entry) {
    const failure = await appendLogs(api, tables, db, entry);
    if (failure) return failure;
  }
  const monitoring = await sheetMonitoring(
    api,
    db.units,
    isMonitoringAction ? input : null,
  );
  await syncHistory(api, tables, db, before, action || input);
  const info =
    action || (input && !isMonitoringAction)
      ? await sheetAlerts(api, db.units, action)
      : {};
  return answer({
    ...db,
    ...info,
    monitoring,
    prefs,
    mode: "Google Sheets",
    ready,
  });
}
const extraNames = ["NOS", "EOH_Kumulatif", "NOS_Kumulatif", "Dicatat_UTC"];
function extendLogs(table, db) {
  const [headers, ...rows] = table;
  const raw = rows.filter((r) =>
    r.slice(1).some((x) => x != null && String(x).trim() !== ""),
  );
  const available = extraNames.map(
    (name, i) =>
      String(headers[i + 5] || "")
        .trim()
        .toUpperCase() === name.toUpperCase(),
  );
  const extras = (r, i) =>
    available[i] && String(r[i + 5] ?? "").trim() ? num(r[i + 5]) : null;
  db.logs.forEach((x, i) => {
    const r = raw[i];
    if (extras(r, 1) != null) x.ec = extras(r, 1);
    if (extras(r, 2) != null) x.nc = extras(r, 2);
    if (
      available[3] &&
      typeof r[8] === "string" &&
      /^20\d\d-\d\d-\d\dT/.test(r[8])
    )
      x.saved = r[8];
  });
}
async function appendLogs(api, tables, db, input) {
  const table = tables[0];
  const items = input.kind === "batch" ? input.rows : [input];
  const issue = validateLogBatch(items, db.units, db.logs);
  if (issue) return error(issue, issue.startsWith("Catatan sudah") ? 409 : 400);
  const [headers, ...rows] = table;
  const updates = [];
  for (const [i, name] of extraNames.entries()) {
    const idx = 5 + i,
      cell = "FGHI"[i] + "1";
    const existing = String(headers[idx] ?? "").trim();
    if (existing.toUpperCase() === name.toUpperCase()) continue;
    if (existing || rows.some((r) => String(r[idx] ?? "").trim()))
      return error(
        "Kolom " +
          cell +
          " pada EOH sudah dipakai. Periksa sebelum memakai header " +
          name +
          ".",
      );
    updates.push({ col: idx, name });
  }
  let no = rows.reduce((m, r) => Math.max(m, +r[0] || 0), 0);
  const saved = new Date().toISOString();
  const values = items.map((r) => [
    ++no,
    r.date,
    +r.date.slice(0, 4),
    r.e,
    r.id,
    r.n ?? "",
    r.ec ?? "",
    r.nc ?? "",
    saved,
  ]);
  const failure = await writeTogether(api, tables, db, items, updates, values);
  if (failure) return failure;
  for (const r of items)
    db.logs.push({
      id: r.id,
      date: r.date,
      e: r.e,
      n: r.n ?? null,
      ec: r.ec ?? null,
      nc: r.nc ?? null,
      saved,
    });
}
const tabs = ["EOH", "BLOK12", "BLOK34", "BLOK5"];
function canonical(raw) {
  const s = String(raw ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
  return s.replace(/^([GS]T)([1-5])[.-](\d)$/, "$1$2$3");
}
function normalizeTables(tables) {
  for (let i = 0; i < tabs.length; i++) {
    const col = i === 0 ? 4 : 1;
    for (const row of tables[i].slice(1)) {
      if (row[col] == null || row[col] === "") continue;
      row[col] = canonical(row[col]);
      if (i > 0 && /^[GS]T[1-5]\d$/.test(row[col])) {
        if (row[2] == null || row[2] === "") row[2] = 0;
        if (i === 2 && (row[3] == null || row[3] === "")) row[3] = 0;
      }
    }
  }
}
function normalizeInput(input) {
  if (!input || input.kind === "plan") return input;
  if (input.kind === "batch")
    return {
      ...input,
      rows: Array.isArray(input.rows)
        ? input.rows.map((x) => ({ ...x, id: canonical(x?.id) }))
        : null,
    };
  return { ...input, id: canonical(input.id) };
}
// Use the record date, not insertion order or the largest counter after a reset.
function latestCounters(logs) {
  const byId = new Map();
  for (const x of logs) {
    const id = canonical(x.id);
    const row = byId.get(id) || {};
    if (!row.date || x.date >= row.date) {
      row.e = x.e;
      row.date = x.date;
    }
    if (x.n != null && (!row.nDate || x.date >= row.nDate)) {
      row.n = x.n;
      row.nDate = x.date;
    }
    byId.set(id, row);
  }
  return byId;
}
function cells(values) {
  return {
    values: values.map((x) => ({
      userEnteredValue:
        typeof x === "number" ? { numberValue: x } : { stringValue: String(x) },
    })),
  };
}
async function writeTogether(api, tables, db, items, headers, values) {
  const targets = new Map();
  for (let i = 1; i <= 3; i++) {
    tables[i].forEach((row, index) => {
      if (index > 0 && row[1]) targets.set(row[1], { tab: tabs[i], index });
    });
  }
  const latest = latestCounters([...db.logs, ...items]);
  const changed = [...new Set(items.map((x) => x.id))];
  const meta = await api(
    "?fields=sheets(properties(sheetId,title))",
    null,
    true,
  );
  const ids = new Map(
    meta.sheets.map(({ properties: p }) => [p.title, p.sheetId]),
  );
  const req = [];
  function update(tab, rowIndex, columnIndex, values) {
    req.push({
      updateCells: {
        start: { sheetId: ids.get(tab), rowIndex, columnIndex },
        rows: [cells(values)],
        fields: "userEnteredValue",
      },
    });
  }
  if (!Number.isInteger(ids.get("EOH")))
    return error("Tab EOH tidak ditemukan.");
  for (const h of headers) update("EOH", 0, h.col, [h.name]);
  req.push({
    appendCells: {
      sheetId: ids.get("EOH"),
      rows: values.map(cells),
      fields: "userEnteredValue",
    },
  });
  for (const id of changed) {
    const target = targets.get(id);
    const expected = ["", "BLOK12", "BLOK12", "BLOK34", "BLOK34", "BLOK5"][
      +id[2]
    ];
    if (
      !target ||
      target.tab !== expected ||
      !Number.isInteger(ids.get(expected))
    )
      return error("Periksa baris " + id + " di " + expected + ".");
    const value = latest.get(id);
    const u = db.units.find((x) => x.id === id);
    if (!items.some((x) => x.id === id && x.date === value.date)) continue;
    u.e = value.e;
    if (u.dual && value.n != null) u.n = value.n;
    update(
      expected,
      target.index,
      2,
      u.dual && value.n != null ? [value.e, value.n] : [value.e],
    );
  }
  // One Sheets transaction: a protected master cell also cancels the history append.
  await api(":batchUpdate", { requests: req }, true);
}

// A saved snapshot distinguishes a deleted EOH row from a manual block edit.
// Only the current counters are mirrored. The EOH log is never rewritten.
async function syncHistory(api, tables, db, before, write) {
  const cutoff = today();
  const remaining = db.logs.filter((r) => r.date <= cutoff);
  db.date =
    remaining.reduce((last, r) => (r.date > last ? r.date : last), "") ||
    db.date;
  const log = latestCounters(remaining);
  const config = tables[4] || [];
  const ready =
    config[0]?.slice(0, 3).join(",").toUpperCase() === "UNIT,KONFIGURASI,WAKTU";
  const marker = "SYNC_EOH";
  const raw = ready && config.findLast((r) => r[0] === marker)?.[1];
  const previous = raw ? JSON.parse(raw) : {};
  const next = {};
  const updates = [];
  const positions = new Map();
  for (let t = 1; t <= 3; t++) {
    tables[t].forEach((r, i) => {
      if (i && r[1]) positions.set(r[1], tabs[t] + "!C" + (i + 1));
    });
  }
  for (const u of db.units) {
    const last = log.get(u.id) || {};
    const old = previous[u.id] || {};
    const base = before.get(u.id);
    const state = {};
    for (const k of u.dual ? ["e", "n"] : ["e"]) {
      const dt = k === "e" ? last.date : last.nDate;
      const prev = old[k];
      const initial = prev?.initial ?? base[k];
      const value = last[k] ?? initial;
      const unchanged = prev && prev.date === dt && prev.value === value;
      state[k] = { date: dt, value, initial };
      if (!dt && !prev?.date) {
        state[k] = { value: u[k], initial: u[k] };
        continue;
      }
      if (u[k] === value) continue;
      if (unchanged) {
        if (dt) u[k + "Conflict"] = true;
        continue;
      }
      u[k] = value;
      const cell = positions.get(u.id);
      if (cell)
        updates.push({
          range: k === "e" ? cell : cell.replace("!C", "!D"),
          values: [[value]],
        });
    }
    next[u.id] = state;
  }
  if (!write) return;
  const snapshot = JSON.stringify(next);
  try {
    if (updates.length)
      await api(":batchUpdate", { valueInputOption: "RAW", data: updates });
    if (ready && snapshot !== raw) {
      await api(
        "/ASUMSI!A:C:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS",
        {
          values: [[marker, snapshot, new Date().toISOString()]],
        },
      );
    }
  } catch {
    db.syncError =
      "Data dashboard sudah mengikuti riwayat. Sinkronisasi sheet blok belum berhasil. Periksa izin Editor.";
  }
}
const alertHeader = [
  "ID",
  "Unit",
  "Pemicu",
  "EOH_Now",
  "Limit_EOH",
  "NOS_Now",
  "Limit_NOS",
  "Mulai_UTC",
  "Dibaca_UTC",
  "Selesai_UTC",
  "Status",
];
function processLimits(units, rows, action) {
  const at = new Date().toISOString(),
    alerts = [],
    changes = [];
  const ids =
    action?.kind === "read" && Array.isArray(action.ids)
      ? new Set(action.ids)
      : new Set();
  const active = new Map();
  for (const u of units) {
    const trigger = [
      u.e >= u.limit ? "EOH" : "",
      u.dual && u.n >= u.nlimit ? "NOS" : "",
    ]
      .filter(Boolean)
      .join(" + ");
    if (trigger) active.set(u.id, { u, trigger });
  }
  rows.forEach((r, i) => {
    if (!r[0] || r[9]) return;
    const match = active.get(r[1]);
    if (!match || match.trigger !== r[2]) {
      changes.push([i + 2, [...r.slice(0, 9), at, "Selesai"]]);
      return;
    }
    const read = r[8] || (ids.has(r[0]) ? at : "");
    if (read && !r[8])
      changes.push([i + 2, [...r.slice(0, 8), read, "", "Dibaca"]]);
    alerts.push({ key: r[0], id: r[1], trigger: r[2], started: r[7], read });
    active.delete(r[1]);
  });
  let i = rows.length + 2;
  for (const { u, trigger } of active.values()) {
    const key = crypto.randomUUID();
    alerts.push({ key, id: u.id, trigger, started: at, read: "" });
    changes.push([
      i++,
      [
        key,
        u.id,
        trigger,
        u.e,
        u.limit,
        u.n ?? "",
        u.nlimit ?? "",
        at,
        "",
        "",
        "Baru",
      ],
    ]);
  }
  return { alerts, changes };
}
async function exportMeetingSheet(api, input) {
  const rawTitle = typeof input?.title === "string" ? input.title.trim() : "";
  const title = rawTitle.replace(/[\\/?*[\]:]/g, "-").slice(0, 60);
  if (!title) return error("Isi nama tab Google Sheets.");
  if (
    !Array.isArray(input.rows) ||
    input.rows.length < 2 ||
    input.rows.length > 2000 ||
    input.rows.some(
      (r) =>
        !Array.isArray(r) ||
        r.length === 0 ||
        r.length > 30 ||
        r.some(
          (v) => v != null && typeof v !== "string" && typeof v !== "number",
        ),
    )
  )
    return error("Periksa data jadwal rapat yang akan disimpan.");
  try {
    await api(
      ":batchUpdate",
      { requests: [{ addSheet: { properties: { title } } }] },
      true,
    );
  } catch (err) {
    if (err.status !== 400) throw err;
    await api("/" + encodeURIComponent(title) + "!A:Z:clear", {}, true);
  }
  await api(":batchUpdate", {
    valueInputOption: "RAW",
    data: [
      {
        range: "'" + title.replaceAll("'", "''") + "'!A1",
        values: input.rows,
      },
    ],
  });
  return answer({ ok: true, title, count: input.rows.length - 1 });
}
function parseMonitoringRows(values) {
  const asNumber = (value) =>
    value == null || value === "" || !Number.isFinite(+value) ? null : +value;
  return values.slice(1).map((row, i) => ({
    id: String(row[0] ?? ""),
    unit: String(row[1] ?? ""),
    kind: String(row[2] ?? ""),
    label: String(row[3] ?? ""),
    date: String(row[4] ?? ""),
    e: asNumber(row[5]),
    n: asNumber(row[6]),
    duration: asNumber(row[7]) ?? 0,
    resumeDate: row[8] ? String(row[8]) : null,
    status: String(row[9] || "Rencana"),
    note: String(row[10] ?? ""),
    updated: String(row[11] ?? ""),
    rowIndex: i + 2,
  })).filter((row) => row.id);
}
function monitoringRow(entry) {
  return [
    entry.id,
    entry.unit,
    entry.kind,
    entry.label,
    entry.date,
    entry.e ?? "",
    entry.n ?? "",
    entry.duration ?? 0,
    entry.resumeDate ?? "",
    entry.status,
    entry.note,
    new Date().toISOString(),
  ];
}
function shiftDate(value, days) {
  if (!value) return null;
  const shifted = new Date(Date.parse(value) + days * day)
    .toISOString()
    .slice(0, 10);
  return validDate(shifted) ? shifted : null;
}
function validMonitoringProjection(item, units) {
  const counter = (value) =>
    value == null || (Number.isFinite(value) && value >= 0);
  return (
    !!item &&
    typeof item === "object" &&
    units.some((unit) => unit.id === item.unit) &&
    typeof item.label === "string" &&
    item.label.length > 0 &&
    item.label.length <= 100 &&
    validDate(item.date) &&
    (item.resumeDate == null || validDate(item.resumeDate)) &&
    counter(item.e) &&
    counter(item.n) &&
    Number.isFinite(item.duration) &&
    item.duration >= 0 &&
    item.duration <= 3650
  );
}
async function sheetMonitoring(api, units, input) {
  const read = () =>
    api("/MONITORING_OH!A:L?valueRenderOption=UNFORMATTED_VALUE");
  let result;
  try {
    result = await read();
  } catch (err) {
    if (err.status !== 400) throw err;
    try {
      await api(
        ":batchUpdate",
        { requests: [{ addSheet: { properties: { title: "MONITORING_OH" } } }] },
        true,
      );
    } catch (createError) {
      if (createError.status !== 400) throw createError;
    }
    result = await read();
  }
  let values = result.values || [];
  const header = values[0] || [];
  if (!header.length) {
    await api(":batchUpdate", {
      valueInputOption: "RAW",
      data: [
        {
          range: "MONITORING_OH!A1:L1",
          values: [monitoringHeader],
        },
      ],
    });
    values = [monitoringHeader];
  } else if (
    header.slice(0, monitoringHeader.length).join("|") !==
    monitoringHeader.join("|")
  ) {
    throw Object.assign(
      Error("Periksa header tab MONITORING_OH."),
      { status: 400 },
    );
  }
  const rows = parseMonitoringRows(values);
  const updates = [];
  const appended = [];
  const invalid = (message) => {
    throw Object.assign(Error(message), { status: 400 });
  };
  if (input?.kind === "monitoring_save") {
    if (
      !Array.isArray(input.projections) ||
      input.projections.length > 1000 ||
      input.projections.some((item) => !validMonitoringProjection(item, units))
    )
      invalid("Periksa data proyeksi OH.");
    const used = new Set();
    for (const item of input.projections) {
      const candidates = rows
        .filter(
          (row) =>
            row.kind === "Proyeksi" &&
            row.unit === item.unit &&
            row.label === item.label &&
            row.e === (item.e ?? null) &&
            row.n === (item.n ?? null) &&
            !["Selesai", "Batal"].includes(row.status) &&
            !used.has(row.id),
        )
        .sort(
          (a, b) =>
            Math.abs(Date.parse(a.date) - Date.parse(item.date)) -
            Math.abs(Date.parse(b.date) - Date.parse(item.date)),
        );
      const existing = candidates[0];
      if (existing) {
        used.add(existing.id);
        const next = {
          ...existing,
          date: item.date,
          duration: item.duration,
          resumeDate: item.resumeDate ?? null,
        };
        updates.push({ rowIndex: existing.rowIndex, row: monitoringRow(next) });
        Object.assign(existing, next);
      } else {
        const next = {
          id: crypto.randomUUID(),
          unit: item.unit,
          kind: "Proyeksi",
          label: item.label,
          date: item.date,
          e: item.e ?? null,
          n: item.n ?? null,
          duration: item.duration,
          resumeDate: item.resumeDate ?? null,
          status: "Rencana",
          note: "",
        };
        used.add(next.id);
        appended.push(monitoringRow(next));
        rows.push({ ...next, rowIndex: values.length + appended.length });
      }
    }
  } else if (input?.kind === "monitoring_update") {
    const existing = rows.find((row) => row.id === input.id);
    if (!existing) invalid("Catatan monitoring tidak ditemukan.");
    if (
      (input.status != null && !monitoringStatuses.includes(input.status)) ||
      (input.date != null &&
        (!validDate(input.date) || input.date < today())) ||
      (input.duration != null &&
        (existing.kind !== "Susulan" ||
          !Number.isFinite(input.duration) ||
          input.duration < 0 ||
          input.duration > 3650)) ||
      (input.note != null &&
        (typeof input.note !== "string" || input.note.length > 2000))
    )
      invalid("Periksa status, durasi, atau keterangan monitoring.");
    const previousDate = existing.date;
    const nextDate = input.date ?? existing.date;
    const nextDuration =
      existing.kind === "Susulan" && input.duration != null
        ? input.duration
        : existing.duration;
    const nextResumeDate =
      existing.kind === "Susulan"
        ? nextDuration > 0
          ? shiftDate(nextDate, nextDuration)
          : null
        : existing.resumeDate;
    if (existing.kind === "Susulan" && nextDuration > 0 && !nextResumeDate)
      invalid("Tanggal susulan di luar rentang.");
    const next = {
      ...existing,
      date: nextDate,
      duration: nextDuration,
      resumeDate: nextResumeDate,
      status: input.status ?? existing.status,
      note: input.note ?? existing.note,
    };
    updates.push({ rowIndex: existing.rowIndex, row: monitoringRow(next) });
    Object.assign(existing, next);
    const offset = Math.round(
      (Date.parse(next.date) - Date.parse(previousDate)) / day,
    );
    if (existing.kind === "Proyeksi" && input.date != null) {
      if (offset) {
        for (const row of rows) {
          if (
            row.id === existing.id ||
            row.kind !== "Proyeksi" ||
            row.unit !== existing.unit ||
            row.date < previousDate ||
            ["Selesai", "Batal"].includes(row.status)
          )
            continue;
          const shiftedDate = shiftDate(row.date, offset),
            shiftedResumeDate = row.resumeDate
              ? shiftDate(row.resumeDate, offset)
              : null;
          if (!shiftedDate || (row.resumeDate && !shiftedResumeDate))
            invalid("Tanggal proyeksi di luar rentang.");
          const shifted = {
            ...row,
            date: shiftedDate,
            resumeDate: shiftedResumeDate,
          };
          updates.push({
            rowIndex: row.rowIndex,
            row: monitoringRow(shifted),
          });
          Object.assign(row, shifted);
        }
      }
    }
  } else if (input?.kind === "monitoring_add") {
    const duration = input.duration == null ? 0 : input.duration;
    if (
      !units.some((unit) => unit.id === input.unit) ||
      typeof input.label !== "string" ||
      !input.label.trim() ||
      input.label.length > 100 ||
      !validDate(input.date) ||
      !Number.isFinite(duration) ||
      duration < 0 ||
      duration > 3650 ||
      (input.note != null &&
        (typeof input.note !== "string" || input.note.length > 2000))
    )
      invalid("Periksa unit, tanggal, durasi, dan keterangan pekerjaan susulan.");
    const resumeDate = duration > 0 ? shiftDate(input.date, duration) : null;
    if (duration > 0 && !resumeDate)
      invalid("Tanggal susulan di luar rentang.");
    const next = {
      id: crypto.randomUUID(),
      unit: input.unit,
      kind: "Susulan",
      label: input.label.trim(),
      date: input.date,
      e: null,
      n: null,
      duration,
      resumeDate,
      status: "Rencana",
      note: input.note || "",
    };
    appended.push(monitoringRow(next));
    rows.push({ ...next, rowIndex: values.length + appended.length });
  }
  if (updates.length)
    await api(":batchUpdate", {
      valueInputOption: "RAW",
      data: updates.map(({ rowIndex, row }) => ({
        range: "MONITORING_OH!A" + rowIndex + ":L" + rowIndex,
        values: [row],
      })),
    });
  if (appended.length)
    await api(
      "/MONITORING_OH!A:L:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS",
      { values: appended },
    );
  if (updates.length || appended.length) {
    result = await read();
    values = result.values || [];
  }
  return parseMonitoringRows(values);
}
async function sheetAlerts(api, units, action) {
  try {
    const read = () =>
      api("/NOTIFIKASI!A:K?valueRenderOption=UNFORMATTED_VALUE");
    let result;
    try {
      result = await read();
    } catch (err) {
      if (err.status !== 400) throw err;
      try {
        await api(
          ":batchUpdate",
          { requests: [{ addSheet: { properties: { title: "NOTIFIKASI" } } }] },
          true,
        );
      } catch {
        /* Another dashboard may already have created it. */
      }
      result = await read();
    }
    const [header, ...rows] = result.values || [];
    if (header && header.join("|") !== alertHeader.join("|"))
      throw Error("header");
    const { alerts, changes } = processLimits(units, rows, action);
    if (!header) changes.unshift([1, alertHeader]);
    if (changes.length)
      await api(":batchUpdate", {
        valueInputOption: "RAW",
        data: changes.map(([i, row]) => ({
          range: "NOTIFIKASI!A" + i + ":K" + i,
          values: [row],
        })),
      });
    return { alerts };
  } catch {
    return {
      alerts: processLimits(units, [], null).alerts,
      alertError:
        "Status notifikasi belum tersimpan. Periksa izin Editor, kuota, dan header tab NOTIFIKASI.",
    };
  }
}

function checkBlockDate(id, date, logs, fallback) {
  if (!validReference(date)) return false;
  if (!date || id === "TANGGAL_UPDATE") return true;
  const cutoff = today();
  const latest = logs.reduce(
    (v, r) =>
      r.id[2] === id.at(-1) && r.date <= cutoff && r.date > v ? r.date : v,
    "",
  );
  const global = logs.reduce(
    (v, r) => (r.date <= cutoff && r.date > v ? r.date : v),
    "",
  );
  return date <= (latest || global || fallback);
}
