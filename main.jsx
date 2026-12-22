import { logChanges, readHistoryFile, validateLogBatch } from "./model.js";
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Bell,
  Gauge,
  CalendarDays,
  Timer,
  TriangleAlert,
  Plus,
  Download,
  ChevronRight,
  Activity,
  Search,
  X,
  History,
  Settings2,
  FileSpreadsheet,
  Moon,
  Sun,
  LockKeyhole,
  Eye,
  EyeOff,
  CircleAlert,
  LoaderCircle,
  ArrowRight,
  ShieldCheck,
  BookOpen,
} from "lucide-react";
import { today, plan, snapshot, validReference, stages, day } from "./model";
import { driver } from "driver.js";
import "driver.js/dist/driver.css";
import "@fontsource-variable/plus-jakarta-sans";
import "./style.css";
import "./login.css";
const weekday = (d) =>
  new Date(d).toLocaleDateString("id-ID", { weekday: "long", timeZone: "UTC" });
const fmt = (x) =>
  x == null ? "—" : x.toLocaleString("id-ID", { maximumFractionDigits: 3 });
const date = (d) =>
  d
    ? new Date(d).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
    : "Belum tersedia";
function ohEnd(s) {
  if (!s.date || !(s.duration > 0) || !s.resumeDate) return s.date;
  return new Date(
    Math.max(Date.parse(s.date), Date.parse(s.resumeDate) - 86400000),
  )
    .toISOString()
    .slice(0, 10);
}
function ohRange(s, short = false) {
  if (!s.date) return "Belum tersedia";
  const end = ohEnd(s);
  const fmtPart = (v, month, year) =>
    new Date(v).toLocaleDateString("id-ID", {
      timeZone: "UTC",
      day: "numeric",
      month: month ? (short ? "short" : "long") : undefined,
      year: year ? "numeric" : undefined,
    });
  const crossYear = s.date.slice(0, 4) !== end.slice(0, 4);
  const crossMonth = s.date.slice(0, 7) !== end.slice(0, 7);
  const right = fmtPart(end, true, !short || crossYear);
  if (s.date === end) return right;
  return fmtPart(s.date, crossMonth, crossYear) + " – " + right;
}
function save(name, data) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([data], { type: "text/plain;charset=utf-8" }),
  );
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 500);
}
const MEETING_STAGES = [
  { key: "R1", label: "R1", defaultValue: 18, unit: "months", unitLabel: "bln" },
  { key: "R2", label: "R2", defaultValue: 12, unit: "months", unitLabel: "bln" },
  { key: "R3", label: "R3", defaultValue: 6, unit: "months", unitLabel: "bln" },
  { key: "P1", label: "P1", defaultValue: 3, unit: "months", unitLabel: "bln" },
  { key: "P2", label: "P2", defaultValue: 1, unit: "months", unitLabel: "bln" },
  { key: "P3", label: "P3", defaultValue: 1, unit: "weeks", unitLabel: "mgg" },
];
function shiftMonths(isoDate, months) {
  if (!isoDate) return null;
  const d = new Date(isoDate + "T00:00:00Z");
  const dayOfMonth = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const maxDay = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0),
  ).getUTCDate();
  d.setUTCDate(Math.min(dayOfMonth, maxDay));
  return d.toISOString().slice(0, 10);
}
function meetingDate(ohDate, value, unit) {
  if (!ohDate || value == null || !Number.isFinite(value) || value < 0)
    return null;
  if (unit === "weeks") {
    return new Date(Date.parse(ohDate) - value * 7 * day)
      .toISOString()
      .slice(0, 10);
  }
  return shiftMonths(ohDate, -value);
}
function googleCalendarUrl({ title, dateStr, details }) {
  if (!dateStr) return "#";
  const start = dateStr.replaceAll("-", "");
  const end = new Date(Date.parse(dateStr) + day)
    .toISOString()
    .slice(0, 10)
    .replaceAll("-", "");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: start + "/" + end,
    details: details || "",
  });
  return "https://calendar.google.com/calendar/render?" + params.toString();
}
function downloadMeetingsIcs(rows, filename) {
  if (!rows.length) return;
  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d+Z$/, "Z");
  const esc = (s) =>
    String(s || "")
      .replace(/\\/g, "\\\\")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,")
      .replace(/\n/g, "\\n");
  const events = [];
  rows.forEach(({ unit: x, step: s, cfg }) => {
    MEETING_STAGES.forEach((m) => {
      const d = meetingDate(s.date, cfg[m.key], m.unit);
      if (!d) return;
      const start = d.replaceAll("-", "");
      const end = new Date(Date.parse(d) + day)
        .toISOString()
        .slice(0, 10)
        .replaceAll("-", "");
      events.push(
        [
          "BEGIN:VEVENT",
          "UID:" + x.id + "-" + s.label + "-" + s.date + "-" + m.key + "@eoh-planner",
          "DTSTAMP:" + stamp,
          "DTSTART;VALUE=DATE:" + start,
          "DTEND;VALUE=DATE:" + end,
          "SUMMARY:" + esc("Rapat " + m.label + " " + x.id + " (" + s.label + ")"),
          "DESCRIPTION:" +
            esc(
              "Persiapan Overhaul " +
                x.id +
                " (" +
                s.label +
                ")\nJadwal OH: " +
                ohRange(s) +
                "\nTahap rapat: " +
                m.label +
                " (H-" +
                cfg[m.key] +
                " " +
                m.unitLabel +
                ")",
            ),
          "END:VEVENT",
        ].join("\r\n"),
      );
    });
  });
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//EOH Planner//Jadwal Rapat//ID",
    "CALSCALE:GREGORIAN",
    ...events,
    "END:VCALENDAR",
  ].join("\r\n");
  save(filename, ics);
}
function normalizeWaPhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  const normalized = digits.startsWith("0")
    ? "62" + digits.slice(1)
    : digits.startsWith("8")
      ? "62" + digits
      : digits;
  return normalized.length >= 9 && normalized.length <= 15 ? normalized : "";
}
function buildWaBroadcast(items) {
  if (!items.length) return "";
  const lines = [
    "*PENGINGAT JADWAL RAPAT OVERHAUL (H-7)*",
    "Per tanggal: " + date(today()),
    "",
    ...items.map(
      (item, i) =>
        `${i + 1}. *${item.unit}* (${item.ohLabel}) — Rapat *${item.stage}*\n` +
        `   • Tanggal rapat: ${weekday(item.date)}, ${date(item.date)} (${item.daysLeft === 0 ? "Hari ini" : "H-" + item.daysLeft})\n` +
        `   • Jadwal OH: ${item.ohRange}`,
    ),
    "",
    "Mohon koordinasi dan persiapan tim terkait. Terima kasih.",
  ];
  return lines.join("\n");
}
function Rate({ value, onChange }) {
  const [raw, set] = useState(String(+value.toFixed(4)));
  React.useEffect(() => {
    if (+raw !== value) set(String(+value.toFixed(4)));
  }, [value]);
  return (
    <input
      type="number"
      min="0"
      step="any"
      value={raw}
      onChange={(e) => {
        const v = e.target.value;
        set(v);
        if (v !== "" && +v >= 0) onChange(+v);
      }}
      onBlur={() => set(String(+value.toFixed(4)))}
    />
  );
}
function OverdueOHPrompt({ unit, busy, onSave }) {
  const [choice, setChoice] = useState("");
  const [date, setDate] = useState("");
  return (
    <div
      className="note warn"
      role="group"
      aria-label={"Konfirmasi OH " + unit.id}
    >
      <strong>Counter melewati limit Major</strong>
      <p>
        {fmt(unit.e)} EOH{unit.dual ? " / " + fmt(unit.n) + " NOS" : ""}. Apakah
        OH sudah terlaksana?
      </p>
      <div className="line">
        <button
          className="primary"
          disabled={busy}
          onClick={() => onSave("yes")}
        >
          Ya, sudah
        </button>
        <button disabled={busy} onClick={() => setChoice("no")}>
          Belum
        </button>
      </div>
      {choice === "no" && (
        <label>
          Tanggal OH yang dijadwalkan ulang
          <input
            type="date"
            min={today()}
            value={date}
            disabled={busy}
            onChange={(event) => setDate(event.target.value)}
          />
          {busy && <small>Memproses jadwal…</small>}
          {date && (
            <button
              className="primary"
              disabled={busy || date < today()}
              onClick={() => onSave("no", date)}
            >
              {busy ? "Menyimpan…" : "Simpan dan perbarui proyeksi"}
            </button>
          )}
          <button disabled={busy} onClick={() => setChoice("")}>
            Kembali
          </button>
        </label>
      )}
    </div>
  );
}
function MonitoringFields({ record, busy, onUpdate }) {
  const [note, setNote] = useState(record.note || "");
  const [date, setDate] = useState(record.date);
  const [duration, setDuration] = useState(String(record.duration ?? 0));
  React.useEffect(() => setNote(record.note || ""), [record.id, record.note]);
  React.useEffect(() => setDate(record.date), [record.id, record.date]);
  React.useEffect(
    () => setDuration(String(record.duration ?? 0)),
    [record.id, record.duration],
  );
  const isFollowup = record.kind === "Susulan";
  const durationValue = duration === "" ? 0 : +duration;
  const validDuration =
    !isFollowup ||
    (Number.isFinite(durationValue) &&
      durationValue >= 0 &&
      durationValue <= 3650);
  const scheduleChanged =
    date !== record.date ||
    (isFollowup && durationValue !== (record.duration ?? 0));
  return (
    <div className="fields monitoring-fields">
      <label>
        Tanggal
        <input
          type="date"
          min={today()}
          value={date}
          disabled={busy || ["Selesai", "Batal"].includes(record.status)}
          onChange={(event) => setDate(event.target.value)}
        />
      </label>
      {isFollowup && (
        <label>
          Durasi (hari)
          <input
            type="number"
            min={0}
            max={3650}
            step={1}
            value={duration}
            disabled={busy || ["Selesai", "Batal"].includes(record.status)}
            onChange={(event) => setDuration(event.target.value)}
          />
        </label>
      )}
      <label>
        Status pekerjaan
        <select
          value={record.status}
          disabled={busy}
          onChange={(event) =>
            onUpdate(record.id, { status: event.target.value })
          }
        >
          {["Rencana", "Proses", "Selesai", "Batal"].map((status) => (
            <option key={status}>{status}</option>
          ))}
        </select>
      </label>
      <label>
        Keterangan
        <input
          value={note}
          maxLength={2000}
          disabled={busy}
          placeholder="Catatan pekerjaan"
          onChange={(event) => setNote(event.target.value)}
          onBlur={() => {
            if (note !== (record.note || "")) onUpdate(record.id, { note });
          }}
        />
      </label>
      {scheduleChanged && (
        <button
          className="primary"
          disabled={
            busy ||
            date < today() ||
            !validDuration ||
            ["Selesai", "Batal"].includes(record.status)
          }
          onClick={() =>
            onUpdate(record.id, {
              date,
              ...(isFollowup ? { duration: durationValue } : {}),
            })
          }
        >
          {record.kind === "Proyeksi"
            ? "Simpan tanggal & geser proyeksi berikutnya"
            : "Simpan perubahan"}
        </button>
      )}
    </div>
  );
}
function FollowupForm({ unit, busy, onSave }) {
  const [date, setDate] = useState("");
  const [duration, setDuration] = useState("");
  const [label, setLabel] = useState("");
  const [note, setNote] = useState("");
  const durationValue = duration === "" ? 0 : +duration;
  const validDuration =
    Number.isFinite(durationValue) &&
    durationValue >= 0 &&
    durationValue <= 3650;
  async function submit() {
    if (!date || date < today() || !label.trim() || !validDuration) return;
    if (
      await onSave({
        unit: unit.id,
        date,
        duration: durationValue,
        label: label.trim(),
        note,
      })
    ) {
      setDate("");
      setDuration("");
      setLabel("");
      setNote("");
    }
  }
  return (
    <div className="followup-form">
      <div className="fields">
        <label>
          Pekerjaan susulan
          <input
            value={label}
            maxLength={100}
            disabled={busy}
            onChange={(event) => setLabel(event.target.value)}
            placeholder="Nama pekerjaan"
          />
        </label>
        <label>
          Tanggal proyeksi
          <input
            type="date"
            min={today()}
            value={date}
            disabled={busy}
            onChange={(event) => setDate(event.target.value)}
          />
        </label>
        <label>
          Durasi (hari)
          <input
            type="number"
            min={0}
            max={3650}
            step={1}
            value={duration}
            disabled={busy}
            onChange={(event) => setDuration(event.target.value)}
            placeholder="0"
          />
        </label>
        <label>
          Keterangan
          <input
            value={note}
            maxLength={2000}
            disabled={busy}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Catatan tambahan"
          />
        </label>
      </div>
      <button
        className="primary"
        style={{ marginTop: 8, marginBottom: 8 }}
        disabled={
          busy || !date || date < today() || !label.trim() || !validDuration
        }
        onClick={submit}
      >
        {busy ? "Menyimpan…" : "Simpan pekerjaan susulan"}
      </button>
    </div>
  );
}
const key = "mt-online-v1";
function useLocal(id, init) {
  const [v, set] = useState(
    () => JSON.parse(localStorage.getItem(key + id) || "null") ?? init,
  );
  return [
    v,
    (x) => {
      localStorage.setItem(key + id, JSON.stringify(x));
      set(x);
    },
  ];
}
// Selisih harian tetap dihitung dari pembacaan aktual, terpisah dari jumlah dua nilai.
function actualChanges(records) {
  const readings = records.map((raw) => ({
    id: raw.id,
    date: raw.date,
    e: raw.e,
    n: raw.n,
    raw,
  }));
  return logChanges(readings).map((x) => ({
    ...x.raw,
    prev: x.prev?.raw,
    days: x.days,
    de: x.de,
    dn: x.dn,
    epd: x.epd,
    npd: x.npd,
  }));
}
function HistoryView({ db, saveBatch, busy }) {
  const [unit, filter] = useState(""),
    [at, chooseDate] = useState(""),
    [pending, stage] = useState([]),
    [msg, report] = useState("");
  const list = actualChanges(db.logs).filter(
    (r) => (!unit || r.id === unit) && (!at || r.date === at),
  );
  const skip = pending.filter((r) =>
    db.logs.some((x) => r.id === x.id && r.date === x.date),
  );
  const fresh = pending.filter((r) => !skip.includes(r));
  const error = fresh.length ? validateLogBatch(fresh, db.units, db.logs) : "";
  const precise = (v) =>
    v == null ? "—" : v.toLocaleString("id-ID", { maximumFractionDigits: 5 });
  const headers = [
    "Unit",
    "Tanggal",
    "EOH Now",
    "EOH kumulatif",
    "NOS Now",
    "NOS kumulatif",
    "Sebelumnya",
    "EOH sebelumnya",
    "Kum. EOH sebelumnya",
    "NOS sebelumnya",
    "Kum. NOS sebelumnya",
    "Hari",
    "Δ EOH",
    "EOH/hari",
    "Δ NOS",
    "NOS/hari",
    "Waktu simpan (WIB)",
  ];
  const localTime = (x) =>
    x && Number.isFinite(Date.parse(x))
      ? new Date(x).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })
      : "—";
  function download() {
    const lines = list.map((r) =>
      [
        r.id,
        r.date,
        r.e,
        r.ec,
        r.n,
        r.nc,
        r.prev?.date,
        r.prev?.e,
        r.prev?.ec,
        r.prev?.n,
        r.prev?.nc,
        r.days || null,
        r.de,
        r.epd,
        r.dn,
        r.npd,
        localTime(r.saved),
      ]
        .map((v) =>
          typeof v === "number" ? String(+v.toFixed(6)).replace(".", ",") : v,
        )
        .join(";"),
    );
    save(
      "Perbandingan-EOH.csv",
      "\ufeff" + [headers.join(";"), ...lines].join("\r\n"),
    );
  }
  async function read(e) {
    const f = e.target.files[0];
    e.target.value = "";
    stage([]);
    report("");
    if (!f) return;
    try {
      if (f.size > 100000) throw Error("Batas file 100 KB.");
      const items = readHistoryFile(await f.text());
      if (!items.length || items.length > 100)
        throw Error("Pilih 1–100 baris.");
      stage(items);
    } catch (ex) {
      report(ex.message);
    }
  }
  return (
    <>
      <p>
        {list.length} dari {db.logs.length} catatan · {db.mode}. Kumulatif input
        baru menjumlahkan dua pembacaan terakhir. Laju harian memakai selisih
        EOH Now atau NOS Now. Periksa angka yang turun.
      </p>
      <div className="line" style={{ flexWrap: "wrap", marginBottom: 12 }}>
        <select
          style={{ width: "auto" }}
          aria-label="Filter unit"
          value={unit}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">Semua unit</option>
          {db.units.map((x) => (
            <option key={x.id}>{x.id}</option>
          ))}
        </select>
        <select
          style={{ width: "auto" }}
          aria-label="Filter tanggal"
          value={at}
          onChange={(e) => chooseDate(e.target.value)}
        >
          <option value="">Semua tanggal</option>
          {[...new Set(db.logs.map((r) => r.date))]
            .sort()
            .reverse()
            .map((d) => (
              <option key={d} value={d}>
                {date(d)}
              </option>
            ))}
        </select>
        <button disabled={!list.length} onClick={download}>
          <FileSpreadsheet /> Ekspor perbandingan
        </button>
        <label
          className="chip"
          style={{ cursor: "pointer", padding: 11, margin: 0 }}
        >
          Impor riwayat CSV
          <input
            hidden
            type="file"
            accept=".csv,.txt,.tsv"
            onChange={read}
            disabled={busy}
          />
        </label>
      </div>
      {msg && <p role="status">{msg}</p>}
      {pending.length > 0 && (
        <div className="note">
          <strong>
            {fresh.length} baris baru · {skip.length} dilewati karena unit dan
            tanggal sudah ada
          </strong>
          {skip.length > 0 && (
            <p>{skip.map((x) => x.id + " " + x.date).join(", ")}</p>
          )}
          {error && <p className="warn">{error}</p>}
          <div className="scroll" style={{ maxHeight: 200 }}>
            <table>
              <thead>
                <tr>
                  {headers.slice(0, 6).map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {fresh.map((r, i) => (
                  <tr key={i}>
                    <td>{r.id}</td>
                    <td>{r.date}</td>
                    <td>{fmt(r.e)}</td>
                    <td>{fmt(r.ec)}</td>
                    <td>{fmt(r.n)}</td>
                    <td>{fmt(r.nc)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="actions">
            <button
              disabled={busy || !fresh.length || !!error}
              className="primary"
              onClick={async () => {
                if (await saveBatch(fresh)) {
                  report(fresh.length + " catatan tersimpan di " + db.mode);
                  stage([]);
                  filter("");
                  chooseDate("");
                }
              }}
            >
              {busy ? "Menyimpan…" : "Simpan " + fresh.length + " baris"}
            </button>
            <button disabled={busy} onClick={() => stage([])}>
              Batal
            </button>
          </div>
        </div>
      )}
      <div className="scroll" style={{ maxHeight: "52vh" }}>
        <table>
          <thead>
            <tr>
              {[0, 1, 6, 11, 2, 7, 3, 8, 12, 13, 4, 9, 5, 10, 14, 15, 16].map(
                (i) => (
                  <th style={{ position: "sticky", top: 0, zIndex: 2 }} key={i}>
                    {headers[i]}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {list.map((r, i) => (
              <tr key={i}>
                <td
                  className="sticky-unit"
                  style={{ position: "sticky", left: 0 }}
                >
                  {r.id}
                </td>
                <td>{date(r.date)}</td>
                <td>{date(r.prev?.date)}</td>
                <td>{r.days || "—"}</td>
                <td>{fmt(r.e)}</td>
                <td>{fmt(r.prev?.e)}</td>
                <td>{fmt(r.ec)}</td>
                <td>{fmt(r.prev?.ec)}</td>
                <td>{fmt(r.de)}</td>
                <td className="rate-cell">{precise(r.epd)}</td>
                <td>{fmt(r.n)}</td>
                <td>{fmt(r.prev?.n)}</td>
                <td>{fmt(r.nc)}</td>
                <td>{fmt(r.prev?.nc)}</td>
                <td>{fmt(r.dn)}</td>
                <td className="rate-cell">{precise(r.npd)}</td>
                <td>{localTime(r.saved)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!list.length && (
        <p>
          Belum ada catatan pada pilihan ini. Gunakan Input EOH atau impor
          riwayat.
        </p>
      )}
    </>
  );
}

// Kumulatif untuk input baru = dua pembacaan aktual berurutan.
function counterState(history, at, field, value, master) {
  const previous =
    history.findLast((x) => x.date < at && x[field] != null) ??
    (!history.length && master?.date < at && master[field] != null
      ? master
      : null);
  const base = previous?.[field] ?? 0;
  const cumulative = value == null ? null : Number((base + value).toFixed(8));
  return { previous, base, cumulative, reset: value != null && value < base };
}
function CounterForm({ db, current, choose, submit, busy, initial }) {
  const [at, setAt] = useState(initial);
  const [form, update] = useState({});
  const rows = db.logs
    .filter((x) => x.id === current.id)
    .sort((a, b) => a.date.localeCompare(b.date));
  const duplicate = rows.some((x) => x.date === at);
  const values = { id: current.id, date: at, n: null, nc: null };
  const fields = current.dual ? ["e", "n"] : ["e"];
  const number = (k) =>
    form[k] == null || form[k] === "" ? null : Number(form[k]);
  const stats = fields.map((k) => {
    const v = number(k);
    const state = counterState(rows, at, k, v, {
      ...db.units.find((x) => x.id === current.id),
      date: db.date,
      master: true,
    });
    values[k] = v;
    values[k + "c"] = state.cumulative;
    return { ...state, k, label: k === "e" ? "EOH" : "NOS" };
  });
  const change = (k, v) => update((old) => ({ ...old, [k]: v }));
  const invalid =
    duplicate ||
    !at ||
    stats.some((s) => values[s.k] == null || s.cumulative == null);
  return (
    <form
      onSubmit={(ev) => {
        ev.preventDefault();
        if (!invalid && !busy) submit(values);
      }}
    >
      <div className="fields">
        <label>
          Unit
          <select
            value={current.id}
            disabled={busy}
            onChange={(e) => {
              choose(e.target.value);
              update({});
            }}
          >
            {db.units.map((x) => (
              <option key={x.id}>{x.id}</option>
            ))}
          </select>
        </label>
        <label>
          Tanggal
          <input
            type="date"
            value={at}
            max={today()}
            min="2000-01-01"
            required
            disabled={busy}
            onChange={(e) => {
              setAt(e.target.value);
              update({});
            }}
          />
        </label>
      </div>
      <div className="note reference-note" style={{ marginTop: 14 }}>
        <strong>Pembacaan sebelumnya · {current.id}</strong>
        {stats.map(({ k, label, previous }) => (
          <div key={k} style={{ marginTop: 5, fontSize: 14 }}>
            {previous ? (
              <>
                <strong>
                  {label} {fmt(previous[k])}
                </strong>{" "}
                · {date(previous.date)}
                {previous.master ? " (master)" : ""}
              </>
            ) : (
              "Belum ada " + label + " sebelumnya. Nilai awal 0."
            )}
          </div>
        ))}
      </div>
      {duplicate && (
        <p className="warn" role="alert">
          Catatan pada tanggal ini sudah ada. Pilih tanggal baru.
        </p>
      )}
      {rows.some((x) => x.date > at) && (
        <p>
          Ini input untuk periode sebelumnya. Kumulatif dihitung dari riwayat
          sebelum tanggal pilihan.
        </p>
      )}
      {stats.map(({ k, label, base, cumulative, reset }) => (
        <React.Fragment key={k}>
          <div className="fields">
            <label>
              {label} Now
              <input
                name={k}
                type="number"
                step={k === "n" ? 1 : "any"}
                min="0"
                required
                value={form[k] ?? ""}
                placeholder="Angka aktual"
                disabled={busy}
                onChange={(ev) => change(k, ev.target.value)}
              />
            </label>
            <label>
              {label} kumulatif · otomatis
              <input
                name={k + "c"}
                readOnly
                value={cumulative == null ? "" : fmt(cumulative)}
                placeholder="Otomatis"
                className="calculated-input"
              />
            </label>
          </div>
          <div className="sub" aria-live="polite">
            {fmt(base)} +{" "}
            {cumulative == null
              ? label + " Now"
              : fmt(values[k]) + " = " + fmt(cumulative)}
          </div>
          {reset && (
            <div className="sub warn">
              {label} Now lebih rendah dari sebelumnya. Periksa apakah terjadi
              reset sebelum menyimpan.
            </div>
          )}
        </React.Fragment>
      ))}
      <p>
        Satu catatan per unit per tanggal di {db.mode}. Ketik angka tanpa
        pemisah ribuan.
      </p>
      <button disabled={busy || invalid} className="primary">
        {busy ? "Menyimpan…" : "Simpan online"}
      </button>
    </form>
  );
}

function ThemeToggle({ dark, onToggle }) {
  const Icon = dark ? Sun : Moon;
  const label = dark ? "Mode terang" : "Mode gelap";
  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={"Beralih ke " + label.toLowerCase()}
      title={label}
      onClick={onToggle}
    >
      <Icon aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}

function LoginScreen({ dark, onToggle, onLogin }) {
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [issue, setIssue] = useState(null);
  const submitting = React.useRef(false);
  const passwordRef = React.useRef(null);
  const invalid = issue?.kind === "password";

  async function submit(event) {
    event.preventDefault();
    if (submitting.current) return;
    if (!password.length) {
      setIssue({
        kind: "password",
        message: "Masukkan kata sandi aplikasi terlebih dahulu.",
      });
      passwordRef.current?.focus();
      return;
    }
    submitting.current = true;
    setPending(true);
    setIssue(null);
    try {
      const result = await onLogin(password);
      if (result) {
        setIssue(result);
        if (result.kind === "password") {
          setVisible(false);
          passwordRef.current?.focus();
        }
      }
    } catch {
      setIssue({
        kind: "connection",
        message:
          "Tidak dapat terhubung ke server. Periksa koneksi dan coba lagi.",
      });
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <main className="mt-login">
      <aside
        className="mt-login__visual"
        aria-label="Ilustrasi teknisi pemeliharaan pembangkit saat overhaul"
      >
        <div className="mt-login__visual-content">
          <div className="mt-login__photo-brand">
            <img
              src="images/logo-overhaul.png"
              className="mt-login__mark"
              alt="Logo Jadwal Overhaul"
            />
            <span>
              Muara Tawar<small>Perencanaan Pemeliharaan</small>
            </span>
          </div>
          <div className="mt-login__visual-copy">
            <h2>
              Rencana pemeliharaan
              <br />
              Overhaul
            </h2>
            <p>
              Pantau EOH, NOS, dan proyeksi jadwal overhaul unit pembangkit.
            </p>
          </div>
        </div>
      </aside>
      <section className="mt-login__panel" aria-labelledby="mt-login-title">
        <div className="mt-login__top">
          <button
            type="button"
            className="mt-login__theme"
            onClick={onToggle}
            title={dark ? "Mode terang" : "Mode gelap"}
            aria-label={
              dark ? "Beralih ke mode terang" : "Beralih ke mode gelap"
            }
          >
            {dark ? (
              <Sun size={19} aria-hidden="true" />
            ) : (
              <Moon size={19} aria-hidden="true" />
            )}
          </button>
        </div>
        <div className="mt-login__body">
          <div className="mt-login__heading">
            <h1 id="mt-login-title">Jadwal Overhaul</h1>
            <p>
              Masuk menggunakan kata sandi aplikasi untuk mengakses dashboard
              pemeliharaan.
            </p>
          </div>
          <form
            className="mt-login__form"
            onSubmit={submit}
            noValidate
            aria-busy={pending}
          >
            <label htmlFor="mt-login-password">Kata sandi aplikasi</label>
            <div className={"mt-login__field" + (invalid ? " is-invalid" : "")}>
              <LockKeyhole size={19} aria-hidden="true" />
              <input
                id="mt-login-password"
                ref={passwordRef}
                name="password"
                type={visible ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Masukkan kata sandi"
                value={password}
                required
                readOnly={pending}
                aria-invalid={invalid}
                aria-describedby={issue ? "mt-login-error" : undefined}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setIssue(null);
                }}
              />
              <button
                type="button"
                className="mt-login__reveal"
                disabled={pending}
                aria-label={
                  visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
                }
                aria-pressed={visible}
                onClick={() => setVisible((v) => !v)}
              >
                {visible ? (
                  <EyeOff size={20} aria-hidden="true" />
                ) : (
                  <Eye size={20} aria-hidden="true" />
                )}
              </button>
            </div>
            {issue && (
              <div id="mt-login-error" className="mt-login__error" role="alert">
                <CircleAlert size={19} aria-hidden="true" />
                <span>
                  <strong>
                    {invalid
                      ? "Kata sandi belum sesuai"
                      : "Login belum berhasil"}
                  </strong>
                  {issue.message}
                </span>
              </div>
            )}
            <button
              type="submit"
              className="mt-login__submit"
              disabled={pending}
            >
              {pending ? (
                <>
                  <LoaderCircle
                    className="mt-login__spinner"
                    size={19}
                    aria-hidden="true"
                  />{" "}
                  Memeriksa akses…
                </>
              ) : (
                <>
                  Masuk <ArrowRight size={19} aria-hidden="true" />
                </>
              )}
            </button>
          </form>
          <div className="mt-login__help">
            <ShieldCheck size={19} aria-hidden="true" />
            <span>
              Akses internal. Hubungi administrator jika membutuhkan kata sandi
              atau bantuan.
            </span>
          </div>
        </div>
        <footer className="mt-login__footer">
          UP Muara Tawar · Perencanaan Pemeliharaan
        </footer>
      </section>
    </main>
  );
}

function App() {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem("mt-theme");
      if (saved === "light" || saved === "dark") return saved;
    } catch {}
    return "system";
  });
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false,
  );
  const dark = theme === "dark" || (theme === "system" && systemDark);
  React.useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = (event) => setSystemDark(event.matches);
    setSystemDark(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  React.useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
  }, [dark]);
  function toggleTheme() {
    const next = dark ? "light" : "dark";
    setTheme(next);
    try {
      localStorage.setItem("mt-theme", next);
    } catch {}
  }
  const [login, ask] = useState(false);
  async function auth(password) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const r = await fetch("/api/data", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "login", password }),
        signal: controller.signal,
      });
      if (!r.ok) {
        if (r.status === 401 || r.status === 403)
          return {
            kind: "password",
            message:
              "Kata sandi salah atau akses ditolak. Periksa kembali kata sandi Anda.",
          };
        if (r.status === 429)
          return {
            kind: "rate",
            message:
              "Terlalu banyak percobaan. Tunggu beberapa saat sebelum mencoba lagi.",
          };
        if (r.status >= 500)
          return {
            kind: "server",
            message:
              "Server sedang mengalami gangguan. Silakan coba lagi nanti.",
          };
        return {
          kind: "server",
          message:
            "Permintaan login tidak dapat diproses. Coba lagi atau hubungi administrator.",
        };
      }
      fail("");
      ask(false);
      // useEffect akan memuat data sekali setelah login berhasil.
      return null;
    } catch (e) {
      return {
        kind: "connection",
        message:
          e.name === "AbortError"
            ? "Server tidak merespons dalam 15 detik. Silakan coba lagi."
            : "Tidak dapat terhubung ke server. Periksa koneksi internet dan coba lagi.",
      };
    } finally {
      clearTimeout(timeout);
    }
  }
  async function logout() {
    try {
      const r = await fetch("/api/data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "logout" }),
      });
      if (!r.ok) throw Error();
      location.reload();
    } catch {
      alert("Gagal keluar. Periksa jaringan.");
    }
  }
  const [draft, write] = useLocal("draft5", {});
  const [meetingCfg, setMeetingCfg] = useLocal("meeting-cfg", {});
  const [waContacts, setWaContacts] = useLocal("wa-contacts", []);
  const [waName, setWaName] = useState("");
  const [waPhone, setWaPhone] = useState("");
  const [tab, setTab] = useState("matrix"),
    [offset, shift] = useState(1);
  const matrix = tab === "matrix";
  const [meetingType, setMeetingType] = useState("Semua");
  const [meetingYear, setMeetingYear] = useState("Semua");
  const [sheetTitle, setSheetTitle] = useState("JADWAL_RAPAT");
  const [showMeetingCfg, setShowMeetingCfg] = useState(false);
  const [proposed, propose] = useState({});
  const [detail, inspect] = useState(false);
  const [notice, notify] = useState("");
  const [db, setDB] = useState(null),
    [error, fail] = useState(""),
    [saved, stamp] = useState(""),
    [busy, saving] = useState(false);
  const ticket = React.useRef(0);
  async function sync(input) {
    const seq = ++ticket.current;
    try {
      const res = await fetch("/api/data", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input || { kind: "monitor" }),
        signal: AbortSignal.timeout(15000),
      });
      if (seq !== ticket.current) return false;
      if (res.status === 401) {
        setDB(null);
        ask(true);
        fail("");
        return false;
      }
      const data = await res.json();
      if (!res.ok) throw Error(data.error || "Gagal memuat data");
      if (seq === ticket.current) {
        setDB(data);
        fail("");
        stamp(
          new Date().toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta" }),
        );
      }
      return true;
    } catch (e) {
      const msg = e.message?.startsWith("EOH:")
        ? e.message.slice(4)
        : "Koneksi terganggu. Periksa riwayat sebelum mengulang.";
      if (seq === ticket.current) fail(msg);
      if (input) alert(msg);
      return false;
    }
  }
  const lock = React.useRef(false);
  React.useEffect(() => {
    if (login) return;
    const poll = () => {
      if (!document.hidden && !lock.current) sync();
    };
    poll();
    const t = setInterval(poll, 10000);
    document.addEventListener("visibilitychange", poll);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [login]);
  const [block, filter] = useState("Semua"),
    [query, search] = useState(""),
    [selected, select] = useState(""),
    [modal, open] = useState(""),
    [entry, choose] = useState(""),
    [status, show] = useState(0);
  if (login)
    return <LoginScreen dark={dark} onToggle={toggleTheme} onLogin={auth} />;
  if (!db)
    return (
      <main className="wrap intro">
        <div className="loading-screen">
          <div className="loading-spinner" aria-hidden="true" />
          <h2>Jadwal Overhaul</h2>
          <p>{error || "Memuat data Muara Tawar…"}</p>
          {error && (
            <button className="primary" onClick={() => sync()}>
              Coba lagi
            </button>
          )}
        </div>
        <style>{`
          .intro {
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
          }
          .loading-screen {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            text-align: center;
            gap: 14px;
            animation: loadingFadeIn 0.4s ease both;
          }
          .loading-spinner {
            width: 48px;
            height: 48px;
            border-radius: 50%;
            border: 4px solid var(--soft, rgba(127, 127, 127, 0.25));
            border-top-color: var(--blue, #079386);
            animation: loadingSpin 0.8s linear infinite;
          }
          .loading-screen h2 {
            margin: 0;
          }
          .loading-screen p {
            margin: 0;
            color: var(--muted, #6b7280);
          }
          @keyframes loadingSpin {
            to {
              transform: rotate(360deg);
            }
          }
          @keyframes loadingFadeIn {
            from {
              opacity: 0;
              transform: translateY(8px);
            }
            to {
              opacity: 1;
              transform: translateY(0);
            }
          }
          @media (prefers-reduced-motion: reduce) {
            .loading-spinner {
              animation: none;
              border-top-color: var(--blue, #079386);
            }
            .loading-screen {
              animation: none;
            }
          }
        `}</style>
      </main>
    );
  const logs = db.logs;
  const comparisons = actualChanges(logs);
  const actualReadings = [...logs].sort((a, b) => a.date.localeCompare(b.date));
  const cutoff = today();
  const periods = {};
  for (const b of [1, 2, 3, 4, 5]) {
    const id = "TANGGAL_UPDATE_BLOK" + b;
    const latest = logs.reduce(
      (v, x) => (+x.id[2] === b && x.date <= cutoff && x.date > v ? x.date : v),
      "",
    );
    const max = latest || (db.date < cutoff ? db.date : cutoff);
    const stored = db.prefs?.[id]?.date;
    const saved = stored && stored <= max ? stored : null;
    const draftDate = proposed[b] === undefined ? saved : proposed[b];
    const selected = draftDate && draftDate <= max ? draftDate : null;
    periods[b] = {
      b,
      id,
      max,
      at: selected || max,
      saved,
      selected,
      hasLogs: !!latest,
    };
  }
  const ref = Object.values(periods)
    .filter((p) => block === "Semua" || block.includes(String(p.b)))
    .map((p) => p.at)
    .sort()
    .at(-1);
  const missing = [];
  const alerts = db.alerts || [];
  const unread = alerts.filter((a) => !a.read);
  async function markRead(list) {
    if (lock.current) return;
    lock.current = true;
    saving(true);
    try {
      await sync({ kind: "read", ids: list.map((a) => a.key) });
    } finally {
      lock.current = false;
      saving(false);
    }
  }
  function flag(x) {
    const alert = alerts.find((a) => a.id === x.id);
    return (
      <>
        {alert && (
          <small
            className="alert-flag"
            style={{ fontWeight: 700, whiteSpace: "normal" }}
          >
            ⚠ Limit aktual {alert.trigger} · {alert.read ? "Dibaca" : "Baru"}
          </small>
        )}
        {(x.eConflict || x.nConflict) && (
          <small className="warning-flag" style={{ whiteSpace: "normal" }}>
            Cek riwayat · memakai nilai blok
          </small>
        )}
      </>
    );
  }
  const first = +ref.slice(0, 4) + offset;
  const years = Array.from({ length: 10 }, (_, i) => first + i);
  const followupEvents = (unitId, year) =>
    (db?.monitoring || [])
      .filter(
        (record) =>
          record.unit === unitId &&
          record.kind === "Susulan" &&
          record.date?.startsWith(String(year)),
      )
      .sort((a, b) => a.date.localeCompare(b.date));
  async function saveDate(b) {
    const { id, selected, max } = periods[b];
    if (lock.current || !validReference(selected) || selected > max) return;
    lock.current = true;
    saving(true);
    try {
      if (await sync({ kind: "plan", id, options: { date: selected } })) {
        propose((old) => ({ ...old, [b]: undefined }));
      }
    } finally {
      lock.current = false;
      saving(false);
    }
  }

  const settings = Object.fromEntries(
    [...new Set([...Object.keys(db.prefs || {}), ...Object.keys(draft)])].map(
      (id) => [id, { ...(db.prefs?.[id] || {}), ...(draft[id] || {}) }],
    ),
  );
  async function persist() {
    if (lock.current) return;
    lock.current = true;
    saving(true);
    const id = u.id;
    const ok = await sync({ kind: "plan", id, options: settings[id] || {} });
    if (ok) {
      const rest = { ...draft };
      delete rest[id];
      write(rest);
      notify(id + " tersimpan online");
    }
    lock.current = false;
    saving(false);
  }
  async function saveOverdueOH(unit, status, shiftedDate) {
    if (
      lock.current ||
      (status === "no" &&
        (!/^\d{4}-\d{2}-\d{2}$/.test(shiftedDate || "") ||
          !Number.isFinite(Date.parse(shiftedDate)) ||
          new Date(shiftedDate).toISOString().slice(0, 10) !== shiftedDate ||
          shiftedDate < today()))
    )
      return false;
    lock.current = true;
    saving(true);
    try {
      const options = {
        ...(db.prefs?.[unit.id] || {}),
        overdueOH: {
          status,
          date: status === "no" ? shiftedDate : null,
          cycle: unit.overdueCycle,
        },
      };
      const ok = await sync({ kind: "plan", id: unit.id, options });
      if (ok) {
        if (draft[unit.id])
          write({
            ...draft,
            [unit.id]: {
              ...draft[unit.id],
              overdueOH: options.overdueOH,
            },
          });
        notify(
          unit.id +
            (status === "yes" ? " dikonfirmasi OH" : " dijadwalkan ulang"),
        );
      }
      return ok;
    } finally {
      lock.current = false;
      saving(false);
    }
  }
  const rows = db.units
    .map((unit) => {
      const { at, selected, max } = periods[unit.id[2]];
      const historical = at < max;
      const h = snapshot(unit, actualReadings, db.date, at),
        opt = settings[unit.id] || {};
      const reset = actualReadings.findLast(
        (r) =>
          r.id === unit.id &&
          r.date <= at &&
          r.e < unit.limit &&
          (!unit.dual || (r.n != null && r.n < unit.nlimit)),
      );
      const overdueCycle = reset
        ? `${reset.date}:${reset.e}:${reset.n ?? ""}`
        : "master";
      const records = actualReadings.filter(
        (x) => x.id === unit.id && x.date <= cutoff,
      );
      if (
        historical &&
        records.length &&
        (!h.sourceDate ||
          (unit.dual && !h.nosDate && records.some((r) => r.n != null)))
      ) {
        missing.push(unit.id);
        return null;
      }
      const u = {
        ...h,
        ...opt,
        ...unit,
        ...(historical
          ? { e: h.e, n: h.n, eConflict: false, nConflict: false }
          : {}),
        date: selected || h.sourceDate || at,
        sourceDate: !historical && unit.eConflict ? null : h.sourceDate,
        nosDate: !historical && unit.nConflict ? null : h.nosDate,
        rate: opt.rate ?? h.avg ?? 16,
        starts: opt.starts ?? 0.5,
        overdueOH: opt.overdueOH?.cycle === overdueCycle ? opt.overdueOH : null,
        overdueCycle,
      };
      if (
        u.stage === stages(u, u.all).length - 1 &&
        u.e < u.seq &&
        (!u.dual || u.n < u.nseq)
      ) {
        u.stage = null;
        u.resetStage = true;
      }
      const tracked = new Set();
      const list = plan(u, first + 10 + "-01-01").map((s) => {
        const record = trackedProjection(u, s, tracked, false);
        if (!record) return s;
        return {
          ...s,
          date: record.date,
          resumeDate: record.resumeDate || s.resumeDate,
          days: Math.round(
            (Date.parse(record.date) - Date.parse(u.date)) / day,
          ),
        };
      });
      const next = list[0],
        left = next.date
          ? Math.round((Date.parse(next.date) - Date.parse(u.date)) / day)
          : Infinity;
      const mismatch =
        u.dual &&
        u.stage == null &&
        next.days !== 0 &&
        stages(u, u.all).find(
          (s) => s.e != null && s.n != null && u.e > s.e !== u.n > s.n,
        );
      return { ...u, list, next, left, mismatch };
    })
    .filter(Boolean)
    .sort((a, b) => a.left - b.left || a.id.localeCompare(b.id));
  const pool = rows.filter(
    (u) =>
      (block === "Semua" || block.includes(u.id[2])) &&
      u.id.includes(query.toUpperCase()),
  );
  const checks = [
    () => true,
    (u) => u.left <= 0,
    (u) => u.left > 0 && u.left <= 90,
    (u) => u.next.driver.includes("NOS"),
  ];
  const visible = pool.filter(checks[status]);
  const u = visible.find((x) => x.id === selected) || visible[0];
  const overdue =
    selected &&
    u?.id === selected &&
    (!matrix || detail) &&
    u.id.startsWith("GT") &&
    u.next.major &&
    (u.e > u.limit || (u.dual && u.n > u.nlimit)) &&
    !u.overdueOH
      ? u
      : null;
  function edit(p) {
    notify("");
    write({ ...draft, [u.id]: { ...settings[u.id], ...p } });
  }
  const current = db.units.find((x) => x.id === entry) || db.units[0];
  async function saveBatch(rows) {
    if (lock.current) return false;
    lock.current = true;
    saving(true);
    try {
      return await sync({ kind: "batch", rows });
    } finally {
      lock.current = false;
      saving(false);
    }
  }
  async function add(r) {
    const issue = validateLogBatch([r], db.units, logs);
    if (issue) return alert(issue);

    if (lock.current) return;
    lock.current = true;
    saving(true);
    const ok = await sync(r);
    lock.current = false;
    saving(false);
    if (!ok) return;
    filter("Semua");
    show(0);
    search("");
    select(r.id);
    open("");
  }
  const inRange = (s) => s.date && years.includes(+s.date.slice(0, 4));
  async function saveProjections() {
    if (lock.current || !isSelectedGT || !projectionItems.length) return false;
    lock.current = true;
    saving(true);
    try {
      const ok = await sync({
        kind: "monitoring_save",
        projections: projectionItems,
      });
      if (ok) notify(u.id + " proyeksi tersimpan online");
      return ok;
    } finally {
      lock.current = false;
      saving(false);
    }
  }
  async function updateMonitoring(id, changes) {
    if (lock.current) return false;
    lock.current = true;
    saving(true);
    try {
      return await sync({ kind: "monitoring_update", id, ...changes });
    } finally {
      lock.current = false;
      saving(false);
    }
  }
  async function addFollowup(item) {
    if (lock.current) return false;
    lock.current = true;
    saving(true);
    try {
      const ok = await sync({ kind: "monitoring_add", ...item });
      if (ok) notify("Pekerjaan susulan tersimpan online");
      return ok;
    } finally {
      lock.current = false;
      saving(false);
    }
  }
  function trackedProjection(
    unit,
    step,
    used = new Set(),
    includeClosed = true,
  ) {
    if (!step.date) return null;
    const matches = (db.monitoring || []).filter(
      (row) =>
        row.kind === "Proyeksi" &&
        row.unit === unit.id &&
        row.label === step.label &&
        row.e === (step.e ?? null) &&
        row.n === (step.n ?? null) &&
        !used.has(row.id),
    );
    const active = matches.filter(
      (row) => row.status !== "Selesai" && row.status !== "Batal",
    );
    const record =
      active.findLast((row) => row.date === step.date) ||
      active.sort(
        (a, b) =>
          Math.abs(Date.parse(a.date) - Date.parse(step.date)) -
          Math.abs(Date.parse(b.date) - Date.parse(step.date)),
      )[0] ||
      (includeClosed
        ? matches.findLast((row) => row.date === step.date) || matches.at(-1)
        : null);
    if (record) used.add(record.id);
    return record || null;
  }
  const followups = (db.monitoring || [])
    .filter((record) => record.unit === u?.id && record.kind === "Susulan")
    .sort((a, b) => a.date.localeCompare(b.date));
  const projectionSteps = !u
    ? []
    : matrix
      ? u.list.filter(
          (s, i) => i === 0 || (s.date && +s.date.slice(0, 4) <= first + 9),
        )
      : u.list.slice(0, 3);
  const isSelectedGT =
    !!u && selected === u.id && u.id.startsWith("GT") && (tab === "monitor" || detail);
  const ohTypes = [
    ...new Set(
      rows.flatMap((x) => x.list.filter((s) => s.date).map((s) => s.label)),
    ),
  ];
  const meetingYears = [
    ...new Set(
      rows.flatMap((x) =>
        x.list.filter((s) => s.date).map((s) => s.date.slice(0, 4)),
      ),
    ),
  ].sort();
  const meetingConfigFor = (ohType) => {
    const savedCfg = meetingCfg[ohType] || {};
    return Object.fromEntries(
      MEETING_STAGES.map((m) => [
        m.key,
        savedCfg[m.key] != null && Number.isFinite(+savedCfg[m.key])
          ? Math.max(0, +savedCfg[m.key])
          : m.defaultValue,
      ]),
    );
  };
  const meetingRows = visible
    .flatMap((x) =>
      x.list
        .filter(
          (s) =>
            s.date &&
            (meetingType === "Semua" || s.label === meetingType) &&
            (meetingYear === "Semua" || s.date.startsWith(meetingYear)),
        )
        .map((s) => ({
          unit: x,
          step: s,
          cfg: meetingConfigFor(s.label),
        })),
    )
    .sort(
      (a, b) =>
        a.step.date.localeCompare(b.step.date) ||
        a.unit.id.localeCompare(b.unit.id),
    );
  const nowDate = today();
  const weekAhead = new Date(Date.parse(nowDate) + 7 * day)
    .toISOString()
    .slice(0, 10);
  const meetingAlerts = rows
    .flatMap((x) =>
      x.list
        .filter((s) => s.date)
        .flatMap((s) => {
          const cfg = meetingConfigFor(s.label);
          return MEETING_STAGES.map((m) => {
            const d = meetingDate(s.date, cfg[m.key], m.unit);
            if (!d || d < nowDate || d > weekAhead) return null;
            const daysLeft = Math.round(
              (Date.parse(d) - Date.parse(nowDate)) / day,
            );
            return {
              key: x.id + "-" + s.label + "-" + s.date + "-" + m.key,
              unit: x.id,
              ohLabel: s.label,
              ohDate: s.date,
              ohRange: ohRange(s, true),
              stage: m.label,
              date: d,
              daysLeft,
            };
          }).filter(Boolean);
        }),
    )
    .sort(
      (a, b) => a.date.localeCompare(b.date) || a.unit.localeCompare(b.unit),
    );
  function meetingSheetRows() {
    return [
      [
        "Unit",
        "Tipe OH",
        "Mulai OH",
        "Selesai OH",
        "Rentang OH",
        ...MEETING_STAGES.map((m) => m.label),
      ],
      ...meetingRows.map(({ unit: x, step: s, cfg }) => [
        x.id,
        s.label,
        s.date,
        ohEnd(s),
        ohRange(s),
        ...MEETING_STAGES.map(
          (m) => meetingDate(s.date, cfg[m.key], m.unit) || "",
        ),
      ]),
    ];
  }
  async function copyWaBroadcast() {
    const text = buildWaBroadcast(meetingAlerts);
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      notify("Teks broadcast WA disalin ke clipboard");
    } catch {
      alert("Gagal menyalin otomatis. Gunakan tombol Buka WhatsApp.");
    }
  }
  function addWaContact() {
    const phone = normalizeWaPhone(waPhone);
    if (!phone) {
      alert("Masukkan nomor WhatsApp yang valid (contoh: 081234567890).");
      return;
    }
    if (waContacts.some((c) => c.phone === phone)) {
      alert("Nomor WhatsApp sudah ada di daftar.");
      return;
    }
    setWaContacts([
      ...waContacts,
      {
        id: Date.now() + "-" + Math.random().toString(36).slice(2, 6),
        name: waName.trim() || "Kontak " + (waContacts.length + 1),
        phone,
      },
    ]);
    setWaName("");
    setWaPhone("");
  }
  function removeWaContact(id) {
    setWaContacts(waContacts.filter((c) => c.id !== id));
  }
  function startTour() {
    open("");
    inspect(false);
    setTab("matrix");
    setTimeout(() => {
      const tour = driver({
        showProgress: true,
        animate: true,
        allowClose: true,
        nextBtnText: "Lanjut",
        prevBtnText: "Kembali",
        doneBtnText: "Selesai",
        progressText: "{{current}} dari {{total}}",
        steps: [
          {
            popover: {
              title: "Panduan Jadwal Overhaul",
              description:
                "Tur singkat ini menjelaskan cara memantau proyeksi overhaul, menambah pekerjaan susulan, mengelola jadwal rapat R1–P3, dan mengirim pengingat WhatsApp.",
            },
          },
          {
            element: '[data-tour="period-tabs"]',
            popover: {
              title: "1. Tiga Tampilan Utama",
              description:
                "Pilih Rencana 10 tahun (matriks tahunan), Monitor unit (3 tahap terdekat + panel detail), atau Jadwal Rapat (perhitungan H-18 bln s/d H-1 mgg, filter tahun, & simpan ke Google Sheet).",
              side: "bottom",
              align: "start",
            },
          },
          {
            element: '[data-tour="datebar"]',
            popover: {
              title: "2. Tanggal Update per Blok",
              description:
                "Atur tanggal acuan proyeksi per blok. Klik Otomatis untuk mengikuti data terbaru, atau Simpan untuk menetapkan tanggal tetap.",
              side: "bottom",
              align: "start",
            },
          },
          {
            element: '[data-tour="stats"]',
            popover: {
              title: "3. Kartu Ringkasan Status",
              description:
                "Klik salah satu kartu untuk memfilter unit yang jatuh tempo / lewat, dalam 90 hari, atau dipicu NOS.",
              side: "bottom",
              align: "start",
            },
          },
          {
            element: '[data-tour="tools"]',
            popover: {
              title: "4. Filter Blok & Pencarian",
              description:
                "Saring unit berdasarkan Blok 1–2, 3–4, 5 atau ketik kode unit pada kolom pencarian.",
              side: "bottom",
              align: "start",
            },
          },
          {
            element: '[data-tour="table"]',
            popover: {
              title: "5. Tabel Jadwal & Rincian Unit",
              description:
                "Klik baris unit untuk mengatur laju & durasi OH, memperbarui status proyeksi, atau menambah Pekerjaan Susulan beserta durasi harinya.",
              side: "top",
              align: "start",
            },
          },
          {
            element: '[data-tour="input-eoh"]',
            popover: {
              title: "6. Input EOH & NOS",
              description:
                "Catat pembacaan EOH dan NOS terbaru unit agar jadwal proyeksi otomatis diperbarui.",
              side: "bottom",
              align: "end",
            },
          },
          {
            element: '[data-tour="export-csv"]',
            popover: {
              title: "7. Ekspor CSV",
              description:
                "Unduh data tabel yang sedang aktif (Rencana 10 tahun, Monitor unit, atau Jadwal Rapat) ke file CSV.",
              side: "bottom",
              align: "end",
            },
          },
          {
            element: '[data-tour="alerts"]',
            popover: {
              title: "8. Notifikasi Limit & Broadcast WA",
              description:
                "Lihat unit yang mencapai limit dan pengingat rapat ≤ 7 hari. Anda dapat menambah nomor tujuan WhatsApp lalu klik Kirim WA atau Salin teks WA.",
              side: "bottom",
              align: "end",
            },
          },
          {
            element: '[data-tour="history"]',
            popover: {
              title: "9. Riwayat EOH & NOS",
              description:
                "Buka log historis pembacaan EOH/NOS untuk audit atau koreksi data.",
              side: "bottom",
              align: "end",
            },
          },
        ],
      });
      tour.drive();
    }, 60);
  }
  async function exportMeetingSheet() {
    if (lock.current || !meetingRows.length || !sheetTitle.trim()) return;
    lock.current = true;
    saving(true);
    try {
      const res = await fetch("/api/data", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "meeting_export",
          title: sheetTitle.trim(),
          rows: meetingSheetRows(),
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (res.status === 401) {
        setDB(null);
        ask(true);
        fail("");
        return;
      }
      const data = await res.json();
      if (!res.ok) throw Error(data.error || "Gagal menyimpan ke Google Sheet");
      notify(
        "Tersimpan ke tab " + data.title + " (" + data.count + " jadwal)",
      );
    } catch (e) {
      alert(
        e.message?.startsWith("EOH:")
          ? e.message.slice(4)
          : e.message || "Gagal menyimpan ke Google Sheet.",
      );
    } finally {
      lock.current = false;
      saving(false);
    }
  }
  const projectionItems = isSelectedGT
    ? projectionSteps
        .filter((s) => s.date)
        .map((s) => ({
          unit: u.id,
          label: s.label,
          date: s.date,
          e: s.e,
          n: s.n,
          duration: s.duration,
          resumeDate: s.resumeDate,
        }))
    : [];
  function csv() {
    if (tab === "rapat") {
      const data = meetingSheetRows();
      save(
        (meetingYear === "Semua"
          ? "Jadwal-Rapat-OH"
          : "Jadwal-Rapat-OH-" + meetingYear) + ".csv",
        "\ufeff" + data.map((r) => r.join(";")).join("\r\n"),
      );
      return;
    }
    const data = [
      [
        "Unit",
        "Tanggal Update",
        "Tanggal input EOH",
        "Tanggal input NOS",
        "Hari menuju OH",
        "Hari pelaksanaan",
        "EOH",
        "NOS",
        "EOH/hari",
        "NOS/hari",
        "Urutan",
        "Inspeksi",
        "Target EOH",
        "Target NOS",
        "Durasi OH (hari)",
        "Operasi kembali",
        "Tanggal EOH",
        "Tanggal NOS",
        "Pemicu",
        "Mulai OH",
        "Selesai OH",
        "Rentang OH",
        "Status",
        "Keterangan",
      ],
    ];
    visible.forEach((x) =>
      (matrix ? x.list.filter(inRange) : x.list.slice(0, 3)).forEach((s, i) =>
        data.push([
          x.id,
          x.date,
          x.sourceDate || "Master",
          x.dual ? x.nosDate || "Master" : "",
          Number.isFinite(s.days) ? s.days.toFixed(3) : "",
          s.date ? weekday(s.date) : "",
          x.e,
          x.n,
          s.rate,
          x.dual ? s.starts : null,
          i + 1,
          s.label,
          s.e,
          s.n,
          s.duration,
          s.resumeDate,
          s.eDate,
          s.nDate,
          s.driver,
          s.date,
          ohEnd(s),
          ohRange(s),
        ]),
      ),
    );
    if (matrix)
      visible.forEach((x) =>
        (db?.monitoring || [])
          .filter(
            (record) =>
              record.unit === x.id &&
              record.kind === "Susulan" &&
              years.includes(+record.date.slice(0, 4)),
          )
          .sort((a, b) => a.date.localeCompare(b.date))
          .forEach((record) =>
            data.push([
              x.id,
              x.date,
              x.sourceDate || "Master",
              x.dual ? x.nosDate || "Master" : "",
              "",
              weekday(record.date),
              "",
              "",
              "",
              "",
              "",
              record.label,
              "",
              "",
              record.duration ?? 0,
              record.resumeDate || "",
              "",
              "",
              "Pekerjaan susulan",
              record.date,
              ohEnd(record),
              ohRange(record),
              record.status,
              record.note,
            ]),
          ),
      );
    save(
      matrix ? "OH-" + first + "-" + (first + 9) + ".csv" : "Jadwal-OH.csv",
      "\ufeff" + data.map((r) => r.join(";")).join("\r\n"),
    );
  }
  return (
    <>
      <style>{`
        .blockDates{display:grid;width:100%;grid-template-columns:repeat(auto-fit,minmax(min(100%,195px),1fr));gap:14px}
        .blockDates label{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}
        .blockDates small{font-size:12px;color:var(--muted);font-weight:400}
        .blockDates input{color:var(--blue);background:var(--soft);width:100%;font-size:14px;min-width:0;padding:7px;margin-bottom:4px}
        .blockDates .actions{gap:5px;margin-top:8px}
        .blockDates .actions button{font-size:12px;padding:6px 8px;flex:1}
        .step .line b{white-space:normal;text-align:right}
        .calendar table{table-layout:fixed;min-width:1050px}
        .rapat-tools{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:0 17px 14px}
        .rapat-cfg{background:var(--soft);border:1px solid var(--line);border-radius:10px;padding:14px;margin:0 17px 14px}
        .rapat-cfg-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}
        .rapat-cfg table{min-width:680px}
        .rapat-cfg input{width:68px;padding:5px 7px;text-align:right;font-size:13px}
        .rapat-table table{min-width:980px}
        .meeting-cell{display:flex;flex-direction:column;gap:2px}
        .meeting-cell small{color:var(--muted);font-size:11px}
        .meeting-past{opacity:0.55}
        .meeting-soon strong{color:var(--blue)}
        .rapat-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
        .rapat-actions select,.rapat-actions input{width:auto;margin-top:0;padding:8px 12px;font-size:13px;border-radius:8px;border:1px solid var(--line);background:var(--card);color:inherit}
        .rapat-actions input{min-width:170px}
        .rapat-alert{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;background:var(--soft);border:1px solid var(--blue);border-radius:10px;padding:12px 16px;margin:0 17px 14px}
        .wa-btn{display:inline-flex;align-items:center;gap:6px;padding:8px 12px;border-radius:8px;background:#16a34a;color:#fff;font-size:13px;font-weight:600;text-decoration:none}
        .wa-box{background:var(--soft);border:1px solid var(--line);border-radius:10px;padding:12px;margin:12px 0}
        .wa-form{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
        .wa-form input{flex:1;min-width:140px;margin-top:0;padding:7px 10px;font-size:13px}
        .wa-contacts{display:flex;flex-direction:column;gap:8px;margin-top:10px}
        .wa-contact-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--card)}
        .gcal-link{display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:600;color:var(--blue);text-decoration:none;margin-top:2px}
        .gcal-link:hover{text-decoration:underline}
        .calendar th,.calendar td{width:auto;min-width:0;padding:5px 4px;font-size:13px;text-align:center}
        .calendar th:first-child,.calendar td:first-child{width:154px;text-align:left;padding:6px 8px;white-space:normal}
        .calendar td{height:52px}
        .calendar th small,.calendar td:first-child small{font-size:11px;line-height:1.25}
        .calendar .event{align-items:center;justify-content:center;gap:1px;padding:5px 1px;font-size:12px;white-space:normal;line-height:1.25}
        .calendar .event span{font-size:10.5px;white-space:normal}
        .calendar td:first-child button{font-size:13px}
        @media(max-width:600px){.calendar th:first-child,.calendar td:first-child{width:120px}}
      `}</style>
      <style>{`header .wrap.line{height:auto;min-height:68px;flex-wrap:wrap;padding:10px 0;gap:8px}header .actions{flex-wrap:wrap;gap:6px}@media(max-width:560px){header button{padding:8px;font-size:13px}}`}</style>
      <header>
        <div className="wrap line">
          <div className="brand">
            <img
              src="images/logo-overhaul.png"
              alt="Logo Jadwal Overhaul"
              style={{
                width: 38,
                height: 38,
                objectFit: "contain",
                borderRadius: 10,
              }}
            />
            Muara Tawar <i /> <small>Perencanaan Pemeliharaan</small>
          </div>
          <div className="actions">
            <ThemeToggle dark={dark} onToggle={toggleTheme} />
            <button
              data-tour="alerts"
              aria-label={
                "Notifikasi, " +
                (unread.length + meetingAlerts.length) +
                " perhatian"
              }
              title="Notifikasi batas operasi & pengingat rapat"
              onClick={() => open("alerts")}
            >
              <Bell />
              {unread.length + meetingAlerts.length > 0 && (
                <b
                  style={{
                    background: "#bd3125",
                    color: "white",
                    borderRadius: 20,
                    padding: "2px 7px",
                  }}
                >
                  {unread.length + meetingAlerts.length}
                </b>
              )}
            </button>
            <button data-tour="tutor" onClick={startTour}>
              <BookOpen /> Tutor
            </button>
            <button data-tour="history" onClick={() => open("history")}>
              <History /> Riwayat ({logs.length})
            </button>
            <button onClick={logout}>Keluar</button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="line intro">
          <div>
            <div className="kicker">
              <b style={{ background: error ? "#ce472c" : undefined }} />{" "}
              {error || db.mode + " · " + saved + " WIB · setiap 10 detik"}
            </div>
            <h1>Jadwal Overhaul</h1>
          </div>
          <div className="actions">
            <button data-tour="export-csv" onClick={csv}>
              <Download /> Ekspor CSV
            </button>
            <button
              data-tour="input-eoh"
              className="primary"
              onClick={() => {
                choose(u?.id || db.units[0].id);
                open("input");
              }}
            >
              <Plus /> Input EOH
            </button>
          </div>
        </div>
        {!db.ready && (
          <p className="note">
            Tambahkan tab ASUMSI dengan header Unit, Konfigurasi, Waktu untuk
            menyimpan pengaturan antarperangkat.
          </p>
        )}
        <section className="box datebar" data-tour="datebar">
          <div
            className="line"
            style={{ width: "100%", flexWrap: "wrap", gap: 8 }}
          >
            <strong style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <CalendarDays /> Tanggal Update per blok
            </strong>
            <small>
              Otomatis mengikuti data terbaru · Simpan untuk menetapkan tanggal
            </small>
          </div>
          <div className="blockDates">
            {Object.values(periods).map(
              ({ b, max, at, selected, saved, hasLogs }) => (
                <div key={b}>
                  <label htmlFor={"asof" + b}>
                    Blok {b}{" "}
                    <small>
                      {selected !== saved
                        ? "Pratinjau"
                        : selected
                          ? "Tetap"
                          : "Otomatis"}
                    </small>
                  </label>
                  <input
                    id={"asof" + b}
                    type="date"
                    min="2000-01-01"
                    max={max}
                    value={at}
                    disabled={busy}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (!v || (validReference(v) && v <= max))
                        propose({ ...proposed, [b]: v || null });
                    }}
                  />
                  <small>
                    {hasLogs ? "Terbaru" : "Master"} · {date(max)}
                  </small>
                  <div className="actions">
                    <button
                      disabled={busy || !selected}
                      onClick={() => propose({ ...proposed, [b]: null })}
                    >
                      Otomatis
                    </button>
                    <button
                      className="primary"
                      disabled={busy || selected === saved}
                      onClick={() => saveDate(b)}
                    >
                      Simpan
                    </button>
                  </div>
                </div>
              ),
            )}
          </div>
          <div className="refnote">
            Proyeksi menggunakan catatan terakhir hingga tanggal pilihan.
            Lonceng dan peringatan limit tetap mengikuti kondisi terbaru.
            {missing.length > 0 && (
              <b>
                {" "}
                Belum ada data pada tanggal pilihan untuk {missing.join(", ")}.
                Proyeksi unit ini tidak ditampilkan.
              </b>
            )}
            {db.syncError && <b role="alert"> {db.syncError}</b>}
            {db.alertError && <b role="alert"> {db.alertError}</b>}
          </div>
        </section>
        <section className="stats" data-tour="stats">
          {[
            "Total unit",
            "Jatuh tempo / lewat",
            "Dalam 90 hari",
            "Dipicu NOS",
          ].map((label, i) => {
            const Icon = [Gauge, TriangleAlert, CalendarDays, Timer][i];
            return (
              <button
                key={i}
                className={"stat s" + i + (status === i ? " active" : "")}
                onClick={() => show(status === i ? 0 : i)}
              >
                <span>
                  <Icon />
                </span>
                <div>
                  {label}
                  <strong>{pool.filter(checks[i]).length}</strong>
                </div>
              </button>
            );
          })}
        </section>
        <nav className="line period">
          <div className="tabs" data-tour="period-tabs">
            <button
              className={tab === "matrix" ? "chosen" : ""}
              onClick={() => setTab("matrix")}
            >
              <CalendarDays /> Rencana 10 tahun
            </button>
            <button
              className={tab === "monitor" ? "chosen" : ""}
              onClick={() => {
                setTab("monitor");
                inspect(false);
              }}
            >
              Monitor unit
            </button>
            <button
              className={tab === "rapat" ? "chosen" : ""}
              onClick={() => {
                setTab("rapat");
                inspect(false);
              }}
            >
              Jadwal Rapat
            </button>
          </div>
          {matrix && (
            <div className="actions">
              <button
                aria-label="Mundur satu tahun"
                disabled={offset <= 0}
                onClick={() => shift(offset - 1)}
              >
                ‹
              </button>
              <strong>
                {first} – {first + 9}
              </strong>
              <button
                aria-label="Maju satu tahun"
                disabled={offset >= 10}
                onClick={() => shift(offset + 1)}
              >
                ›
              </button>
            </div>
          )}
        </nav>
        <div className={tab === "monitor" ? "layout" : "annual"}>
          <section className="box table" data-tour="table">
            <div className="line tools" data-tour="tools">
              <div className="tabs">
                {["Semua", "1–2", "3–4", "5"].map((b) => (
                  <button
                    key={b}
                    className={block === b ? "chosen" : ""}
                    onClick={() => {
                      filter(b);
                      show(0);
                    }}
                  >
                    {b === "Semua" ? b : "Blok " + b}
                  </button>
                ))}
              </div>
              <label className="search">
                <Search />
                <input
                  placeholder="Cari unit"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
            </div>
            {matrix ? (
              <>
                <div className="scroll calendar">
                  <table>
                    <thead>
                      <tr>
                        <th>Unit / OH terdekat</th>
                        {years.map((y) => (
                          <th key={y}>
                            {y}
                            <small>
                              {visible.reduce(
                                (n, x) =>
                                  n +
                                  x.list.filter((s) =>
                                    s.date?.startsWith(String(y)),
                                  ).length +
                                  followupEvents(x.id, y).length,
                                0,
                              )}{" "}
                              kegiatan
                            </small>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {visible
                        .slice()
                        .sort((a, b) => a.id.localeCompare(b.id))
                        .map((x) => {
                          const pick = () => {
                            select(x.id);
                            inspect(true);
                            notify("");
                          };
                          return (
                            <tr key={x.id} onClick={pick}>
                              <td>
                                <button>
                                  {x.id} <Settings2 />
                                </button>
                                {flag(x)}
                                <small className={x.left <= 0 ? "warn" : ""}>
                                  {x.next.label} · {ohRange(x.next)}
                                </small>
                                <small>
                                  {x.next.days === 0
                                    ? "Batas tercapai"
                                    : x.next.date
                                      ? weekday(x.next.date) +
                                        " · " +
                                        fmt(x.next.days) +
                                        " hari"
                                      : "Periksa laju"}
                                </small>
                                {draft[x.id] && (
                                  <small className="warn">Draf asumsi</small>
                                )}
                              </td>
                              {years.map((y) => {
                                const events = x.list.filter((s) =>
                                  s.date?.startsWith(String(y)),
                                );
                                const extra = followupEvents(x.id, y);
                                return (
                                  <td key={y}>
                                    {events.length
                                      ? events.map((s, i) => (
                                          <button
                                            key={i}
                                            className={
                                              "event " +
                                              (s.major
                                                ? "big"
                                                : s.label === "B"
                                                  ? "mid"
                                                  : "")
                                            }
                                          >
                                            <strong>{s.label}</strong>
                                            <span>
                                              {ohRange(s, true)} · {s.driver}
                                            </span>
                                          </button>
                                        ))
                                      : null}
                                    {extra.map((record) => (
                                      <button
                                        key={record.id}
                                        className="event followup"
                                      >
                                        <strong>{record.label}</strong>
                                        <span>
                                          {record.duration > 0
                                            ? ohRange(record, true) +
                                              " · " +
                                              record.duration +
                                              " hari"
                                            : weekday(record.date)}{" "}
                                          · {record.status}
                                        </span>
                                      </button>
                                    ))}
                                    {!events.length && !extra.length && (
                                      <span className="blank">—</span>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                  {!visible.length && <p>Tidak ada unit yang cocok.</p>}
                </div>
                <p>
                  Klik unit untuk mengatur tahapan. Tanda — berarti tidak ada
                  jadwal terhitung pada tahun itu. Proyeksi setelah batas
                  tercapai mengasumsikan OH pada tanggal acuan. Verifikasi
                  riwayat sebelum menetapkan jadwal.
                </p>
              </>
            ) : tab === "rapat" ? (
              <>
                <div className="rapat-tools">
                  <div className="tabs">
                    {["Semua", ...ohTypes].map((t) => (
                      <button
                        key={t}
                        className={meetingType === t ? "chosen" : ""}
                        onClick={() => setMeetingType(t)}
                      >
                        {t === "Semua" ? "Semua tipe OH" : t}
                      </button>
                    ))}
                  </div>
                  <div className="rapat-actions">
                    <select
                      aria-label="Filter tahun OH"
                      value={meetingYear}
                      onChange={(ev) => {
                        const y = ev.target.value;
                        setMeetingYear(y);
                        setSheetTitle(
                          y === "Semua" ? "JADWAL_RAPAT" : "JADWAL_RAPAT_" + y,
                        );
                      }}
                    >
                      <option value="Semua">Semua tahun</option>
                      {meetingYears.map((y) => (
                        <option key={y} value={y}>
                          Tahun {y}
                        </option>
                      ))}
                    </select>
                    <input
                      aria-label="Nama tab Google Sheet"
                      placeholder="Nama tab Google Sheet"
                      value={sheetTitle}
                      maxLength={60}
                      onChange={(ev) => setSheetTitle(ev.target.value)}
                    />
                    <button
                      className="primary"
                      disabled={
                        busy || !meetingRows.length || !sheetTitle.trim()
                      }
                      onClick={exportMeetingSheet}
                    >
                      <FileSpreadsheet />{" "}
                      {busy ? "Menyimpan…" : "Simpan ke Google Sheet"}
                    </button>
                    <button
                      disabled={!meetingRows.length}
                      onClick={() =>
                        downloadMeetingsIcs(
                          meetingRows,
                          (meetingYear === "Semua"
                            ? "Jadwal-Rapat-OH"
                            : "Jadwal-Rapat-OH-" + meetingYear) + ".ics",
                        )
                      }
                    >
                      <CalendarDays /> Unduh .ics
                    </button>
                    <button
                      onClick={() => setShowMeetingCfg((v) => !v)}
                      className={showMeetingCfg ? "primary" : ""}
                    >
                      <Settings2 />{" "}
                      {showMeetingCfg
                        ? "Tutup konfigurasi"
                        : "Konfigurasi rapat"}
                    </button>
                  </div>
                </div>
                {meetingAlerts.length > 0 && (
                  <div className="rapat-alert">
                    <div>
                      <strong>
                        Pengingat H-7 rapat: {meetingAlerts.length} jadwal rapat
                        dalam 7 hari ke depan
                      </strong>
                      <small style={{ display: "block", color: "var(--muted)" }}>
                        Terdekat: {meetingAlerts[0].unit} (
                        {meetingAlerts[0].ohLabel}) Rapat{" "}
                        {meetingAlerts[0].stage} pada{" "}
                        {date(meetingAlerts[0].date)} (
                        {meetingAlerts[0].daysLeft === 0
                          ? "Hari ini"
                          : "H-" + meetingAlerts[0].daysLeft}
                        )
                      </small>
                    </div>
                    <div className="rapat-actions">
                      <button onClick={copyWaBroadcast}>Salin teks WA</button>
                      <a
                        className="wa-btn"
                        href={
                          "https://wa.me/?text=" +
                          encodeURIComponent(buildWaBroadcast(meetingAlerts))
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Broadcast WhatsApp
                      </a>
                      <button onClick={() => open("alerts")}>
                        Lihat semua ({meetingAlerts.length})
                      </button>
                    </div>
                  </div>
                )}
                {showMeetingCfg && (
                  <div className="rapat-cfg">
                    <div className="rapat-cfg-head">
                      <div>
                        <strong>Konfigurasi waktu rapat sebelum jadwal OH</strong>
                        <small style={{ display: "block", color: "var(--muted)" }}>
                          Bawaan: R1 = 18 bln, R2 = 12 bln, R3 = 6 bln, P1 = 3
                          bln, P2 = 1 bln, P3 = 1 mgg sebelum tanggal mulai OH.
                        </small>
                      </div>
                      <button onClick={() => setMeetingCfg({})}>
                        Reset bawaan
                      </button>
                    </div>
                    <div className="scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>Tipe OH</th>
                            {MEETING_STAGES.map((m) => (
                              <th key={m.key}>
                                {m.label} ({m.unitLabel})
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {ohTypes.map((t) => {
                            const cfg = meetingConfigFor(t);
                            return (
                              <tr key={t}>
                                <td>
                                  <strong>{t}</strong>
                                </td>
                                {MEETING_STAGES.map((m) => (
                                  <td key={m.key}>
                                    <input
                                      type="number"
                                      min={0}
                                      max={120}
                                      step={1}
                                      aria-label={t + " " + m.label}
                                      value={cfg[m.key]}
                                      onChange={(ev) => {
                                        const val =
                                          ev.target.value === ""
                                            ? 0
                                            : Math.max(0, +ev.target.value);
                                        setMeetingCfg({
                                          ...meetingCfg,
                                          [t]: {
                                            ...cfg,
                                            [m.key]: val,
                                          },
                                        });
                                      }}
                                    />
                                  </td>
                                ))}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
                <div className="scroll rapat-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Unit</th>
                        <th>Tipe OH</th>
                        <th>Jadwal OH</th>
                        {MEETING_STAGES.map((m) => (
                          <th key={m.key}>
                            {m.label}
                            <small>
                              H-{m.defaultValue} {m.unitLabel}
                            </small>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {meetingRows.map(({ unit: x, step: s, cfg }, i) => {
                        const now = today();
                        const soonLimit = new Date(Date.parse(now) + 30 * day)
                          .toISOString()
                          .slice(0, 10);
                        return (
                          <tr
                            key={x.id + "-" + s.label + "-" + s.date + "-" + i}
                            onClick={() => {
                              select(x.id);
                              inspect(true);
                              notify("");
                            }}
                          >
                            <td>
                              <strong>{x.id}</strong>
                            </td>
                            <td>
                              <span
                                className={
                                  "tag " +
                                  (s.major
                                    ? "big"
                                    : s.label === "B"
                                      ? "mid"
                                      : "")
                                }
                              >
                                {s.label}
                              </span>
                            </td>
                            <td>
                              <div className="meeting-cell">
                                <strong>{ohRange(s, true)}</strong>
                                <small>{weekday(s.date)}</small>
                              </div>
                            </td>
                            {MEETING_STAGES.map((m) => {
                              const d = meetingDate(
                                s.date,
                                cfg[m.key],
                                m.unit,
                              );
                              const past = d && d < now;
                              const soon = d && d >= now && d <= soonLimit;
                              return (
                                <td
                                  key={m.key}
                                  className={
                                    past
                                      ? "meeting-past"
                                      : soon
                                        ? "meeting-soon"
                                        : ""
                                  }
                                >
                                  <div className="meeting-cell">
                                    <strong>{d ? date(d) : "—"}</strong>
                                    <small>
                                      H-{cfg[m.key]} {m.unitLabel}
                                      {past ? " · Lewat" : soon ? " · Dekat" : ""}
                                    </small>
                                    {d && (
                                      <a
                                        className="gcal-link"
                                        href={googleCalendarUrl({
                                          title:
                                            "Rapat " +
                                            m.label +
                                            " " +
                                            x.id +
                                            " (" +
                                            s.label +
                                            ")",
                                          dateStr: d,
                                          details:
                                            "Persiapan Overhaul " +
                                            x.id +
                                            " (" +
                                            s.label +
                                            ")\nJadwal OH: " +
                                            ohRange(s) +
                                            "\nTahap rapat: " +
                                            m.label +
                                            " (H-" +
                                            cfg[m.key] +
                                            " " +
                                            m.unitLabel +
                                            ")",
                                        })}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={(e) => e.stopPropagation()}
                                        title="Tambahkan rapat ini ke Google Calendar"
                                      >
                                        + Calendar
                                      </a>
                                    )}
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {!meetingRows.length && (
                    <p>Tidak ada jadwal rapat untuk filter yang dipilih.</p>
                  )}
                </div>
                <p>
                  Tanggal rapat dihitung mundur dari tanggal mulai OH masing-masing
                  unit sesuai konfigurasi tipe OH. Klik baris untuk membuka rincian
                  unit.
                </p>
              </>
            ) : (
              <>
                <div className="scroll">
                  <table>
                    <thead>
                      <tr>
                        {[
                          "Unit",
                          "EOH / NOS",
                          "Menuju batas C¹",
                          "OH berikut",
                          "Estimasi",
                          "",
                        ].map((t) => (
                          <th key={t}>{t}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {visible.map((x) => {
                        const p =
                          Math.max(x.e / x.limit, x.dual ? x.n / x.nlimit : 0) *
                          100;
                        return (
                          <tr
                            key={x.id}
                            className={x === u ? "focus" : ""}
                            onClick={() => select(x.id)}
                          >
                            <td>
                              <button>{x.id}</button>
                              {flag(x)}
                            </td>
                            <td>
                              {fmt(x.e)}
                              <small>
                                {x.sourceDate ? date(x.sourceDate) : "Blok"}
                              </small>
                              <small>{x.dual ? fmt(x.n) + " NOS" : "—"}</small>
                            </td>
                            <td>
                              <div className="progress">
                                <div>
                                  <i
                                    style={{
                                      width: Math.min(100, p) + "%",
                                      background:
                                        p >= 100
                                          ? "#d94a38"
                                          : p >= 80
                                            ? "#e4a122"
                                            : "#079386",
                                    }}
                                  />
                                </div>
                                {fmt(Math.floor(p * 100) / 100)}%
                              </div>
                            </td>
                            <td>
                              <em
                                className={
                                  alerts.some((a) => a.id === x.id)
                                    ? "red"
                                    : "green"
                                }
                              >
                                {x.next.label}
                              </em>
                              <small>
                                {x.next.driver}
                                {x.mismatch ? " · Cek tahap" : ""}
                              </small>
                            </td>
                            <td>
                              {x.next.days === 0 && (
                                <small className="warn">Batas tercapai</small>
                              )}
                              {ohRange(x.next)}
                              {x.next.date && x.next.days > 0 && (
                                <small>{weekday(x.next.date)}</small>
                              )}
                              <small className={x.left <= 0 ? "warn" : ""}>
                                {x.next.days === 0
                                  ? "Perlu ditinjau"
                                  : isFinite(x.left)
                                    ? fmt(x.next.days) + " hari dari acuan"
                                    : "Periksa laju"}
                              </small>
                            </td>
                            <td>
                              <ChevronRight />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {!visible.length && <p>Tidak ada unit yang cocok.</p>}
                </div>
                <p>
                  ¹ Persentase tertinggi terhadap limit EOH atau NOS. Klik unit
                  untuk menyesuaikan proyeksi.
                </p>
              </>
            )}
          </section>
          {u && (tab === "monitor" || detail) && (
            <div className={tab === "monitor" ? "panel" : "overlay phaseOverlay"}>
              <aside className="box">
                <div className="line">
                  <h2>{u.id}</h2>
                  {tab !== "monitor" && (
                    <button onClick={() => inspect(false)} aria-label="Tutup">
                      <X />
                    </button>
                  )}
                  <span className="chip">Blok {u.id[2]}</span>
                </div>
                <div className="sub">
                  Tanggal Update {date(u.date)} · {fmt(u.e)} EOH{" "}
                  {u.dual && " / " + fmt(u.n) + " NOS"}
                  <div>
                    {u.resetStage && (
                      <small>
                        Tahap manual terakhir diabaikan karena nilai masih di
                        bawah urutan pertama.
                      </small>
                    )}
                    EOH dari {u.sourceDate ? date(u.sourceDate) : "master"}
                    {u.dual &&
                      " · NOS dari " + (u.nosDate ? date(u.nosDate) : "master")}
                  </div>
                </div>
                <div className="calc">
                  <strong>
                    {u.next.label} ·{" "}
                    {u.next.days === 0
                      ? "Batas tercapai · " + ohRange(u.next)
                      : u.next.date
                        ? ohRange(u.next)
                        : "Periksa laju"}
                  </strong>
                  {[
                    [u.e, u.next.e, u.next.rate, "EOH"],
                    [u.n, u.next.n, u.next.starts, "NOS"],
                  ].map(([v, t, r, label]) =>
                    t == null ? null : (
                      <div key={label}>
                        {label} · {fmt(t)} − {fmt(v)} = {fmt(t - v)}
                        {t <= v
                          ? " (tercapai)"
                          : r > 0
                            ? " → " + fmt((t - v) / r) + " hari"
                            : " · laju nol"}
                      </div>
                    ),
                  )}
                </div>
                {(() => {
                  const x = comparisons.find(
                    (r) => r.id === u.id && r.date <= u.date,
                  );
                  if (!x) return null;
                  return (
                    <div className="note">
                      <strong>Riwayat {date(x.date)}</strong>
                      <div>
                        EOH kumulatif {fmt(x.ec)}
                        {u.dual && " · NOS kumulatif " + fmt(x.nc)}
                      </div>
                      {x.prev && (
                        <div>
                          Sejak {date(x.prev.date)} ({x.days} hari) ·{" "}
                          {fmt(x.epd)} EOH/hari{" "}
                          {u.dual && " · " + fmt(x.npd) + " NOS/hari"}
                        </div>
                      )}
                    </div>
                  );
                })()}
                <h3>
                  <Settings2 /> Asumsi dasar
                </h3>
                {overdue && (
                  <OverdueOHPrompt
                    key={overdue.id + overdue.overdueCycle}
                    unit={overdue}
                    busy={busy}
                    onSave={(status, shiftedDate) =>
                      saveOverdueOH(overdue, status, shiftedDate)
                    }
                  />
                )}
                <div className="fields">
                  <label>
                    EOH / hari
                    <Rate
                      key={u.id + u.date}
                      value={u.rate}
                      onChange={(rate) => edit({ rate })}
                    />
                  </label>
                  {u.dual && (
                    <label>
                      NOS / hari
                      <Rate
                        key={u.id + u.date}
                        value={u.starts}
                        onChange={(starts) => edit({ starts })}
                      />
                    </label>
                  )}
                </div>
                <div className="sub">
                  {settings[u.id]?.rate != null
                    ? "EOH manual"
                    : u.avg != null
                      ? "Rerata EOH riwayat ≤ 90 hari"
                      : "Asumsi awal 16 EOH/hari"}
                  {u.dual && settings[u.id]?.starts == null
                    ? " · 0,5 NOS/hari"
                    : ""}
                </div>
                {u.mismatch && (
                  <div className="note warn">
                    Periksa tahap {fmt(u.mismatch.e)} EOH / {fmt(u.mismatch.n)}{" "}
                    NOS. Salah satu counter sudah melewatinya. Jika OH belum
                    dikerjakan, pilih tahap itu di bawah.
                  </div>
                )}
                <label>
                  Tahap berikutnya
                  <select
                    value={u.stage ?? ""}
                    onChange={(e) =>
                      edit({
                        stage: e.target.value === "" ? null : +e.target.value,
                      })
                    }
                  >
                    <option value="">Otomatis dari counter</option>
                    {stages(u, u.all).map((s, i) => (
                      <option value={i} key={i}>
                        {s.label} · {fmt(s.e)} EOH
                        {u.dual ? " / " + fmt(s.n) + " NOS" : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={!!u.all}
                    onChange={(e) =>
                      edit({ all: e.target.checked, stage: null })
                    }
                  />{" "}
                  Semua kelipatan sebelum limit
                </label>
                <h3>
                  <Settings2 /> Laju dan durasi per tahap
                </h3>
                <p>
                  Durasi OH menggeser jadwal tahap berikutnya. Kosongkan Hari OH
                  untuk memakai durasi bawaan atau isi 0 untuk tanpa jeda. Nilai
                  berlaku lagi pada siklus berikutnya.
                </p>
                {!u.dual && u.id.startsWith("GT") && (
                  <p className="note">
                    Durasi bawaan A1, B dan A2 masing-masing 3 hari. Tipe C 45
                    hari.
                  </p>
                )}
                <div className="phasegrid">
                  <b>Tahap</b>
                  <b>EOH/hari</b>
                  <b>NOS/hari</b>
                  <b>Hari OH</b>
                  {stages(u, u.all).map((s, i) => {
                    const k = s.major ? "major" : String(i),
                      cfg = u.phases?.[k] || {};
                    return (
                      <React.Fragment key={k}>
                        <strong>
                          {s.label}
                          <small>
                            {fmt(s.e)}
                            {u.dual ? " / " + fmt(s.n) : ""}
                          </small>
                        </strong>
                        {["rate", "starts", "duration"].map((f) =>
                          (f === "starts" && s.n == null) ||
                          (f === "rate" && s.e == null) ? (
                            <span key={f}>—</span>
                          ) : (
                            <input
                              key={f}
                              type="number"
                              step="any"
                              min="0"
                              aria-label={s.label + " " + f}
                              placeholder={
                                f === "duration"
                                  ? String(s.defaultDays)
                                  : String(
                                      +(
                                        f === "rate" ? u.rate : u.starts
                                      ).toFixed(3),
                                    )
                              }
                              value={cfg[f] ?? ""}
                              title={
                                f === "duration"
                                  ? "Bawaan " + s.defaultDays + " hari"
                                  : undefined
                              }
                              onChange={(ev) =>
                                edit({
                                  phases: {
                                    ...u.phases,
                                    [k]: {
                                      ...cfg,
                                      [f]:
                                        ev.target.value === ""
                                          ? null
                                          : Math.max(0, +ev.target.value),
                                    },
                                  },
                                })
                              }
                            />
                          ),
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
                <button
                  className="primary commit"
                  disabled={busy || !draft[u.id]}
                  onClick={persist}
                >
                  {busy
                    ? "Menyimpan…"
                    : draft[u.id]
                      ? "Simpan asumsi online"
                      : notice.startsWith(u.id)
                        ? notice
                        : "Asumsi tersinkron"}
                </button>
                <h3>
                  <CalendarDays />{" "}
                  {matrix
                    ? "Rincian proyeksi hingga " + (first + 9)
                    : "Tiga inspeksi berikutnya"}
                </h3>
                {isSelectedGT && (
                  <button
                    className="primary commit"
                    disabled={busy || !projectionItems.length}
                    onClick={saveProjections}
                  >
                    {busy
                      ? "Menyimpan…"
                      : notice.startsWith(u.id + " proyeksi")
                        ? "Proyeksi tersimpan"
                        : "Simpan proyeksi " + u.id}
                  </button>
                )}
                {projectionSteps.map((s, i) =>
                  (() => {
                    const record = trackedProjection(u, s);
                    return (
                      <div key={record?.id || i} className="step">
                        <div className="line">
                          <strong>{s.label}</strong>
                          <b>
                            {s.days === 0 && "Batas tercapai · "}
                            {ohRange(s)}
                          </b>
                        </div>
                        <div className="sub">
                          {fmt(s.e)} EOH {u.dual && " / " + fmt(s.n) + " NOS"} ·{" "}
                          {s.driver} · Durasi OH {s.duration} hari
                          {s.duration > 0 && s.resumeDate && (
                            <div>
                              Operasi kembali {weekday(s.resumeDate)},{" "}
                              {date(s.resumeDate)}
                            </div>
                          )}
                          {Number.isFinite(s.days) && (
                            <div>{fmt(s.days)} hari dari Tanggal Update</div>
                          )}
                          {u.dual && (
                            <div>
                              EOH {s.eDate ? date(s.eDate) : "—"} · NOS{" "}
                              {s.nDate ? date(s.nDate) : "—"}
                            </div>
                          )}
                        </div>
                        {record && (
                          <MonitoringFields
                            record={record}
                            busy={busy}
                            onUpdate={updateMonitoring}
                          />
                        )}
                      </div>
                    );
                  })(),
                )}
                {followups.length > 0 && (
                  <>
                    <h3>Pekerjaan susulan</h3>
                    {followups.map((record) => (
                      <div key={record.id} className="step">
                        <div className="line">
                          <strong>{record.label}</strong>
                          <b>{ohRange(record)}</b>
                        </div>
                        {record.duration > 0 && (
                          <div className="sub">
                            Durasi {record.duration} hari
                            {record.resumeDate && (
                              <div>
                                Operasi kembali {weekday(record.resumeDate)},{" "}
                                {date(record.resumeDate)}
                              </div>
                            )}
                          </div>
                        )}
                        <MonitoringFields
                          record={record}
                          busy={busy}
                          onUpdate={updateMonitoring}
                        />
                      </div>
                    ))}
                  </>
                )}
                <h3>Tambah pekerjaan susulan</h3>
                <p>
                  Tanggal susulan dicatat terpisah dan tidak menggeser proyeksi
                  otomatis.
                </p>
                <FollowupForm unit={u} busy={busy} onSave={addFollowup} />
                <div className="note">
                  {u.overdueOH?.status === "no"
                    ? "OH dijadwalkan ulang ke " +
                      date(u.overdueOH.date) +
                      "; tahap berikutnya mengikuti durasi OH. "
                    : u.next.days === 0
                      ? "Verifikasi inspeksi dan reset counter. Jadwal lanjutan mengasumsikan OH pada tanggal acuan. "
                      : " "}
                  Mode otomatis menganggap tahap yang terlewati sudah selesai,
                  kecuali C/Major/OM.{" "}
                  {u.dual &&
                    "EOH atau NOS yang lebih dulu tercapai menentukan jadwal. "}
                </div>
                <button
                  className="link"
                  onClick={() => write({ ...draft, [u.id]: {} })}
                >
                  Pulihkan asumsi unit
                </button>
              </aside>
            </div>
          )}
        </div>
      </main>
      {modal === "alerts" && (
        <div
          className="overlay"
          onKeyDown={(e) => {
            if (e.key === "Escape") open("");
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Notifikasi limit"
            className="box dialog"
            style={{ overflowY: "auto", maxHeight: "85vh" }}
          >
            <div className="line">
              <h2>Notifikasi limit</h2>
              <button autoFocus aria-label="Tutup" onClick={() => open("")}>
                <X />
              </button>
            </div>
            <p>
              {alerts.length} unit mencapai limit · {unread.length} belum dibaca
            </p>
            {db.alertError ? (
              <p role="alert">{db.alertError}</p>
            ) : (
              unread.length > 0 && (
                <button disabled={busy} onClick={() => markRead(unread)}>
                  Tandai semua dibaca
                </button>
              )
            )}
            {!alerts.length && (
              <p>Semua unit masih di bawah limit EOH dan NOS.</p>
            )}
            {alerts.map((a) => {
              const x = db.units.find((x) => x.id === a.id);
              return (
                <article key={a.key} className="alert-item">
                  <div className="line">
                    <strong className="alert-title">
                      {a.id} · Limit {a.trigger}
                    </strong>
                    <b>{a.read ? "Sudah dibaca" : "Baru"}</b>
                  </div>
                  <p>
                    EOH {fmt(x.e)} / {fmt(x.limit)}{" "}
                    {x.dual && " · NOS " + fmt(x.n) + " / " + fmt(x.nlimit)}
                  </p>
                  <small>
                    {new Date(a.started).toLocaleString("id-ID", {
                      timeZone: "Asia/Jakarta",
                    })}{" "}
                    WIB
                  </small>
                  <div className="actions" style={{ marginTop: 10 }}>
                    {!a.read && (
                      <button
                        disabled={busy || !!db.alertError}
                        onClick={() => markRead([a])}
                      >
                        Tandai dibaca
                      </button>
                    )}
                    <button
                      onClick={() => {
                        if (missing.includes(x.id))
                          propose({ ...proposed, [x.id[2]]: null });
                        filter("Semua");
                        search("");
                        show(0);
                        select(x.id);
                        inspect(true);
                        open("");
                      }}
                    >
                      Lihat unit
                    </button>
                  </div>
                </article>
              );
            })}
            <p>
              Status baca berlaku untuk seluruh tim. Peringatan hilang saat
              nilai kembali di bawah limit.
            </p>
            <hr
              style={{
                border: 0,
                borderTop: "1px solid var(--line)",
                margin: "18px 0",
              }}
            />
            <div className="line">
              <h3>Pengingat Rapat (≤ 7 hari)</h3>
              {meetingAlerts.length > 0 && (
                <div className="rapat-actions">
                  <button onClick={copyWaBroadcast}>Salin teks WA</button>
                  <a
                    className="wa-btn"
                    href={
                      "https://wa.me/?text=" +
                      encodeURIComponent(buildWaBroadcast(meetingAlerts))
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Broadcast WhatsApp
                  </a>
                </div>
              )}
            </div>
            <div className="wa-box">
              <strong>Daftar Nomor Tujuan WhatsApp</strong>
              <small style={{ display: "block", color: "var(--muted)" }}>
                Tambahkan nomor tujuan (format 08… atau 628…) untuk mengirim
                pengingat rapat langsung ke kontak tertentu.
              </small>
              <div className="wa-form">
                <input
                  placeholder="Nama / PIC (opsional)"
                  value={waName}
                  maxLength={50}
                  onChange={(e) => setWaName(e.target.value)}
                />
                <input
                  placeholder="Nomor WA (contoh: 081234567890)"
                  value={waPhone}
                  maxLength={20}
                  onChange={(e) => setWaPhone(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") addWaContact();
                  }}
                />
                <button className="primary" onClick={addWaContact}>
                  <Plus /> Tambah nomor
                </button>
              </div>
              {waContacts.length > 0 && (
                <div className="wa-contacts">
                  {waContacts.map((c) => (
                    <div key={c.id} className="wa-contact-row">
                      <div>
                        <strong>{c.name}</strong>{" "}
                        <small style={{ color: "var(--muted)" }}>
                          +{c.phone}
                        </small>
                      </div>
                      <div className="rapat-actions">
                        {meetingAlerts.length > 0 && (
                          <a
                            className="wa-btn"
                            href={
                              "https://wa.me/" +
                              c.phone +
                              "?text=" +
                              encodeURIComponent(buildWaBroadcast(meetingAlerts))
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Kirim WA
                          </a>
                        )}
                        <button
                          aria-label={"Hapus " + c.name}
                          onClick={() => removeWaContact(c.id)}
                        >
                          <X />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {!meetingAlerts.length ? (
              <p>Tidak ada jadwal rapat dalam 7 hari ke depan.</p>
            ) : (
              meetingAlerts.map((item) => (
                <article key={item.key} className="alert-item">
                  <div className="line">
                    <strong className="alert-title">
                      {item.unit} ({item.ohLabel}) · Rapat {item.stage}
                    </strong>
                    <b>
                      {item.daysLeft === 0
                        ? "Hari ini"
                        : "H-" + item.daysLeft}
                    </b>
                  </div>
                  <p>
                    Tanggal rapat: {weekday(item.date)}, {date(item.date)} ·
                    Jadwal OH: {item.ohRange}
                  </p>
                  <div className="actions" style={{ marginTop: 10 }}>
                    <a
                      className="gcal-link"
                      style={{ fontSize: 13, marginTop: 0, padding: "6px 10px", border: "1px solid var(--line)", borderRadius: 8 }}
                      href={googleCalendarUrl({
                        title:
                          "Rapat " +
                          item.stage +
                          " " +
                          item.unit +
                          " (" +
                          item.ohLabel +
                          ")",
                        dateStr: item.date,
                        details:
                          "Persiapan Overhaul " +
                          item.unit +
                          " (" +
                          item.ohLabel +
                          ")\nJadwal OH: " +
                          item.ohRange,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <CalendarDays style={{ width: 14, height: 14 }} /> + Google Calendar
                    </a>
                    <button
                      onClick={() => {
                        filter("Semua");
                        search("");
                        show(0);
                        select(item.unit);
                        inspect(true);
                        open("");
                      }}
                    >
                      Lihat unit
                    </button>
                  </div>
                </article>
              ))
            )}
          </section>
        </div>
      )}
      {modal && modal !== "alerts" && (
        <div className="overlay">
          <section
            className="box dialog"
            style={
              modal === "history" ? { width: "min(1480px,96vw)" } : undefined
            }
          >
            <div className="line">
              <h2>{modal === "input" ? "Input EOH" : "Riwayat EOH dan NOS"}</h2>
              <button aria-label="Tutup" onClick={() => open("")}>
                <X />
              </button>
            </div>
            {modal === "input" ? (
              <CounterForm
                db={db}
                current={current}
                choose={choose}
                submit={add}
                busy={busy}
                initial={
                  !logs.some(
                    (x) =>
                      x.id === current.id &&
                      x.date === periods[current.id[2]].max,
                  )
                    ? periods[current.id[2]].max
                    : today()
                }
              />
            ) : (
              <HistoryView db={db} busy={busy} saveBatch={saveBatch} />
            )}
          </section>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
