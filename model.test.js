import test from "node:test";
import assert from "node:assert/strict";
import { tables } from "./fixtures.js";
import { plan, stages, history, num } from "./model.js";
import { parse, parseDate } from "./sheets.js";
const demo = parse(tables().slice(0, 4), "2026-12-15").units;
const get = (id, opts = {}) => ({
  ...demo.find((u) => u.id === id),
  date: "2026-12-15",
  rate: 16,
  starts: 0.5,
  ...opts,
});
test("17 unit dan angka Indonesia", () => {
  assert.equal(demo.length, 17);
  assert.equal(num("38.693"), 38693);
  assert.equal(num("0,45"), 0.45);
});
test("siklus GT13", () =>
  assert.deepEqual(
    plan(get("GT13")).map((s) => s.label),
    ["B", "A2", "C"],
  ));
test("tepat target belum diabaikan", () =>
  assert.equal(plan(get("GT21", { e: 8000 }))[0].days, 0));
test("C memaksa reset dalam proyeksi", () =>
  assert.deepEqual(
    plan(get("GT11", { stage: 0 })).map((s) => s.days),
    [0, 563, 1125],
  ));
test("tanggal OH tertunda menggeser seluruh tahap berikutnya", () => {
  const base = get("GT11", { e: 40000 });
  const shiftedDate = new Date(Date.parse(base.date) + 10 * 86400000)
    .toISOString()
    .slice(0, 10);
  const normal = plan(base);
  const shifted = plan({
    ...base,
    overdueOH: { status: "no", date: shiftedDate },
  });
  assert.deepEqual(
    shifted.map((s) => s.days),
    normal.map((s) => s.days + 10),
  );
  assert.deepEqual(
    shifted.map((s) => s.date),
    normal.map((s) =>
      new Date(Date.parse(s.date) + 10 * 86400000).toISOString().slice(0, 10),
    ),
  );
});
test("NOS lebih cepat", () => assert.equal(plan(get("GT41"))[0].days, 16));
test("EOH lebih cepat", () =>
  assert.equal(plan(get("GT33", { starts: 0.001 }))[0].driver, "EOH"));
test("NOS sendiri memicu Major", () =>
  assert.ok(plan(get("GT31", { n: 1250 }))[0].major));
test("semua kelipatan", () =>
  assert.deepEqual(
    stages(get("GT31"), true).map((s) => s.n),
    [250, 500, 750, 1000, 1250],
  ));
test("tanpa laju", () =>
  assert.equal(plan(get("GT12", { rate: 0 }))[0].date, null));
test("manual untuk minor yang tertunda", () =>
  assert.equal(plan(get("GT31", { stage: 1 }))[0].days, 0));
test("abaikan riwayat sebelum reset", () =>
  assert.equal(
    history(
      get("GT11"),
      [35000, 100, 115].map((e, i) => ({
        id: "GT11",
        date: "2026-12-1" + i,
        e,
      })),
    ).avg,
    15,
  ));
test("format tab dan tanggal", () => {
  const head = ["No", "Unit", "EOH_Now", "EOH_Limit_C", "EOH_Seq"];
  const tables = [
    [
      ["No", "Tanggal", "Tahun", "EOH", "Unit"],
      [1, "15/12/2026", 2026, 300, "GT11"],
    ],
    [head, [1, "GT11", 200, 36000, 9000]],
    [
      [
        "No",
        "Unit",
        "EOH_Now",
        "NOS_Now",
        "EOH_Limit_C",
        "NOS_Limit",
        "EOH_Seq",
        "NOS_Seq",
      ],
      [1, "GT31", 200, 50, 33000, 1250, 8000, 250],
    ],
    [head],
  ];
  assert.equal(parse(tables, "2026-12-15").logs[0].date, "2026-12-15");
  assert.equal(parseDate(25569), "1970-01-01");
});
test("Excel NOS 250 ke 500 ditambah durasi 5 hari", () => {
  const list = plan(
    get("GT33", {
      e: 0,
      n: 250,
      stage: 0,
      date: "2027-01-14",
      rate: 1,
      phases: { 0: { duration: 5 }, 1: { starts: 0.2 } },
    }),
  );
  assert.equal(list[1].days, 1255);
  assert.equal(list[1].driver, "NOS");
  assert.equal(list[1].nDate, list[1].date);
});
test("laju berbeda dan 3 hari setelah C", () => {
  const p = plan(
    get("GT11", {
      phases: {
        major: { duration: 3 },
        0: { rate: 20, duration: 5 },
        1: { rate: 10 },
      },
    }),
  );
  assert.deepEqual(
    p.map((x) => x.days),
    [0, 453, 1358],
  );
});
test("lima tahun tidak dipotong menjadi tiga inspeksi", () => {
  const p = plan(get("GT21", { rate: 48 }), "2032-01-01");
  const events = p.filter(
    (x) => x.date >= "2027-01-01" && x.date < "2032-01-01",
  );
  assert.ok(events.length > 8);
  assert.ok(events.some((x) => x.date.startsWith("2031")));
  assert.ok(events.filter((x) => x.date.startsWith("2027")).length > 1);
});
test("proyeksi normal berhenti dan terurut", () => {
  for (const unit of demo) {
    const p = plan(get(unit.id), "2032-01-01");
    assert.ok(p.length < 100);
    assert.ok(p.every((x, i) => !i || x.date >= p[i - 1].date));
  }
});
