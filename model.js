export const today = () =>
  new Date(Date.now() + 25200000).toISOString().slice(0, 10);
export const day = 86400000;
export function num(v) {
  const n =
    typeof v === "string"
      ? Number(
          v
            .trim()
            .replace(/^(\d{1,3}(?:\.\d{3})+)(?=,\d+$|$)/, (x) =>
              x.replaceAll(".", ""),
            )
            .replace(",", "."),
        )
      : v;
  if (v == null || String(v).trim() === "" || !Number.isFinite(n) || n < 0)
    throw Error("Angka tidak valid: " + v);
  return n;
}
export function unit(id, e, limit, seq, n = null, nlimit = null, nseq = null) {
  const dual = /^[GS]T[34]/.test(id);
  const u = { id, e: num(e), limit: num(limit), seq: num(seq), dual };
  if (dual)
    Object.assign(u, { n: num(n), nlimit: num(nlimit), nseq: num(nseq) });
  if (
    !/^[GS]T[1-5]\d$/.test(id) ||
    !u.seq ||
    !u.limit ||
    (dual && (!u.nseq || !u.nlimit))
  )
    throw Error("Master tidak valid: " + id);
  return u;
}
const durations = { A1: 3, B: 3, A2: 3, C: 45 };
export function stages(u, all = false) {
  const st = u.id.startsWith("ST"),
    count = Math.ceil(u.limit / u.seq) - 1;
  const len = all
    ? Math.max(count, u.dual ? Math.ceil(u.nlimit / u.nseq) - 1 : 0)
    : Math.min(count, 3);
  if (len > 100) throw Error("Periksa interval " + u.id);
  const list = [];
  for (let i = 1; i <= len; i++) {
    const label = st
      ? u.id === "ST20"
        ? "RM"
        : "Minor"
      : u.dual
        ? "Minor " + (12 + i)
        : ["A1", "B", "A2"][i - 1] || "OH " + i;
    list.push({
      label,
      e: i * u.seq < u.limit ? i * u.seq : null,
      n: u.dual && i * u.nseq < u.nlimit ? i * u.nseq : null,
    });
  }
  return [
    ...list,
    {
      label: st
        ? u.id === "ST20"
          ? "OM"
          : "Major"
        : u.dual
          ? "Major/HGPI"
          : "C",
      e: u.limit,
      n: u.nlimit ?? null,
      major: true,
    },
  ].map((s) => ({ ...s, defaultDays: durations[s.label] ?? 0 }));
}
export function plan(u, until = null) {
  const list = stages(u, u.all),
    last = list.length - 1;
  const hit = (s) => (s.e != null && u.e >= s.e) || (s.n != null && u.n >= s.n);
  let i = hit(list[last])
    ? last
    : u.stage != null
      ? Math.min(u.stage, last)
      : list.reduce(
          (a, s, j) =>
            (s.e != null && u.e > s.e) || (s.n != null && u.n > s.n)
              ? j + 1
              : a,
          0,
        );
  // Keep separate Excel timelines. Each one resumes after its own OH.
  const result = [];
  let te = 0,
    tn = 0,
    e = u.e,
    n = u.n || 0;
  const wait = (v, target, rate) =>
    v >= target ? 0 : rate > 0 ? (target - v) / rate : Infinity;
  const stamp = (t) => {
    const d = new Date(
      Date.parse(u.date) + Math.max(0, Math.floor(t + 1e-9)) * day,
    );
    return isFinite(d.getTime()) && d.getUTCFullYear() <= 9999
      ? d.toISOString().slice(0, 10)
      : null;
  };
  for (let j = 0; j < (until ? 1000 : 3); j++) {
    const s = list[i],
      key = s.major ? "major" : String(i),
      cfg = u.phases?.[key] || {};
    const rate = cfg.rate ?? u.rate,
      starts = cfg.starts ?? u.starts,
      duration = cfg.duration ?? s.defaultDays;
    const a = s.e == null ? Infinity : te + wait(e, s.e, rate);
    const b = s.n == null ? Infinity : tn + wait(n, s.n, starts);
    const overdueOH = u.overdueOH;
    const shifted =
      j === 0 &&
      s.major &&
      overdueOH?.status === "no" &&
      (u.e > u.limit || (u.dual && u.n > u.nlimit)) &&
      typeof overdueOH.date === "string"
        ? Math.max(
            0,
            Math.ceil((Date.parse(overdueOH.date) - Date.parse(u.date)) / day),
          )
        : 0;
    const t = Math.max(Math.min(a, b), shifted),
      date = stamp(t);
    result.push({
      ...s,
      i,
      key,
      rate,
      starts,
      duration,
      resumeDate: stamp(t + duration),
      date,
      eDate: stamp(a),
      nDate: stamp(b),
      days: t,
      driver: !isFinite(t)
        ? "—"
        : a === b
          ? "EOH + NOS"
          : a < b
            ? "EOH"
            : "NOS",
    });
    if (s.e != null) {
      te = a + duration;
      e = Math.max(e, s.e);
    }
    if (s.n != null) {
      tn = b + duration;
      n = Math.max(n, s.n);
    }
    if (s.major) {
      // Both counters restart at the earliest major inspection.
      te = tn = t + duration;
      e = n = i = 0;
    } else i++;
    if (until && j >= 2 && s.major && (!date || date >= until)) break;
  }
  return result;
}
export function history(u, logs, base) {
  const rows = logs
    .filter((r) => r.id === u.id)
    .sort((a, b) => a.date.localeCompare(b.date));
  const latest = rows.at(-1);
  let first = latest;
  for (let i = rows.length - 2; i >= 0; i--) {
    if (
      rows[i].e > first.e ||
      Date.parse(latest.date) - Date.parse(rows[i].date) > 90 * day
    )
      break;
    first = rows[i];
  }
  const span =
    latest && (Date.parse(latest.date) - Date.parse(first.date)) / day;
  const delta =
    latest?.ec != null && first?.ec != null
      ? latest.ec - first.ec
      : latest?.e - first?.e;
  return {
    e: latest?.e ?? u.e,
    n: rows.findLast((r) => r.n != null)?.n ?? u.n,
    date: latest?.date ?? base,
    avg: span > 0 && delta >= 0 ? delta / span : null,
  };
}

export function validReference(v) {
  return (
    v === null ||
    (typeof v === "string" &&
      /^20\d{2}-\d{2}-\d{2}$/.test(v) &&
      Number.isFinite(Date.parse(v)) &&
      new Date(v).toISOString().slice(0, 10) === v &&
      v <= today())
  );
}
export function snapshot(unit, logs, base, ref) {
  const relevant = logs.filter((x) => x.id === unit.id && x.date <= ref);
  const h = history(unit, relevant, base);
  return {
    ...h,
    sourceDate: relevant.length ? h.date : null,
    nosDate: relevant.findLast((r) => r.n != null)?.date ?? null,
    date: ref,
  };
}

export function validateLogBatch(items, units, logs) {
  if (!Array.isArray(items) || !items.length || items.length > 100)
    return "Pilih 1–100 catatan.";
  const keys = new Set(logs.map((x) => x.id + "|" + x.date));
  for (const r of items) {
    const unit = units.find((x) => x.id === r?.id);
    if (!unit || typeof r.date !== "string" || !validReference(r.date))
      return "Periksa tanggal dan unit.";
    const ok = (x) => Number.isFinite(x) && x >= 0 && x <= 1e9;
    if (!ok(r.e) || (r.ec != null && (!ok(r.ec) || r.ec < r.e)))
      return (
        r.id +
        " • Periksa EOH. Kumulatif harus minimal sebesar EOH setelah Major."
      );
    if (
      unit.dual
        ? !Number.isSafeInteger(r.n) ||
          !ok(r.n) ||
          (r.nc != null &&
            (!Number.isSafeInteger(r.nc) || !ok(r.nc) || r.nc < r.n))
        : r.n != null || r.nc != null
    )
      return r.id + " • Periksa NOS setelah Major dan kumulatif.";
    const key = r.id + "|" + r.date;
    if (keys.has(key))
      return "Catatan sudah ada untuk " + r.id + " tanggal " + r.date + ".";
    keys.add(key);
  }
  return "";
}
export function logChanges(logs) {
  const prior = new Map();
  return logs
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    .map((r) => {
      const prev = prior.get(r.id);
      prior.set(r.id, r);
      const days = prev
        ? (Date.parse(r.date) - Date.parse(prev.date)) / day
        : 0;
      const difference = (a, b) => {
        const k = r[b] != null && prev?.[b] != null ? b : a;
        return days > 0 && r[k] != null && prev?.[k] != null && r[k] >= prev[k]
          ? +(r[k] - prev[k]).toFixed(8)
          : null;
      };
      const de = difference("e", "ec"),
        dn = difference("n", "nc");
      return {
        ...r,
        prev,
        days,
        de,
        dn,
        epd: de == null ? null : de / days,
        npd: dn == null ? null : dn / days,
      };
    })
    .reverse();
}
export function readHistoryFile(text) {
  const lines = text
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/)
    .filter((x) => x.trim());
  const delimiter = lines[0]?.includes("\t") ? "\t" : ";";
  const [header, ...rows] = lines.map((l) =>
    l.split(delimiter).map((x) => x.trim().replace(/^"|"$/g, "")),
  );
  if (
    !header ||
    header.slice(0, 8).join(";").toUpperCase() !==
      "NO;TANGGAL;TAHUN;EOH;UNIT;NOS;EOH_KUMULATIF;NOS_KUMULATIF"
  )
    throw Error("Gunakan file riwayat CSV dengan pemisah titik koma.");
  const value = (x) => (x ? num(x) : null);
  return rows.map(([, date, , e, id, n, ec, nc]) => ({
    id: id?.replace(/\s/g, "").toUpperCase(),
    date,
    e: num(e),
    n: value(n),
    ec: value(ec),
    nc: value(nc),
  }));
}
