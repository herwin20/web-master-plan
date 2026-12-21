import { unit, num, day } from "./model.js";
export function parseDate(v) {
  let d = String(v).trim();
  if (typeof v === "number")
    d = new Date((v - 25569) * day).toISOString().slice(0, 10);
  const m = d.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (m) d = m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0");
  if (
    !/^\d{4}-\d\d-\d\d$/.test(d) ||
    !isFinite(Date.parse(d)) ||
    new Date(d).toISOString().slice(0, 10) !== d
  )
    throw Error("Tanggal tidak valid: " + v);
  return d;
}
export function parse(tables, date) {
  const units = [],
    logs = [];
  for (const [i, table] of tables.entries()) {
    const [headers = [], ...rows] = table;
    const fields = (
      i === 0
        ? "NO TANGGAL TAHUN EOH UNIT"
        : i === 2
          ? "NO UNIT EOH_NOW NOS_NOW EOH_LIMIT_C NOS_LIMIT EOH_SEQ NOS_SEQ"
          : "NO UNIT EOH_NOW EOH_LIMIT_C EOH_SEQ"
    ).split(" ");
    if (fields.some((f, k) => String(headers[k]).trim().toUpperCase() !== f))
      throw Error("Cek header tab " + ["EOH", "BLOK12", "BLOK34", "BLOK5"][i]);
    for (const r of rows) {
      if (!r.slice(1).some((x) => x != null && x !== "")) continue;
      const id = String(r[i ? 1 : 4])
        .trim()
        .toUpperCase();
      if (!i) {
        logs.push({
          id,
          date: parseDate(r[1]),
          e: num(r[3]),
          n:
            String(headers[5]).trim().toUpperCase() !== "NOS" ||
            r[5] == null ||
            r[5] === ""
              ? null
              : num(r[5]),
        });
        continue;
      }
      if (units.some((u) => u.id === id)) throw Error("Unit ganda " + id);
      units.push(
        i === 2
          ? unit(id, r[2], r[4], r[6], r[3], r[5], r[7])
          : unit(id, r[2], r[3], r[4]),
      );
    }
  }
  if (!units.length || logs.some((r) => !units.some((u) => u.id === r.id)))
    throw Error("Periksa unit pada master dan riwayat");
  return { units, logs, date };
}
