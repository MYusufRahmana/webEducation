import type { FigureStageProps } from "../types";
import {
  andiServer,
  BITRATES,
  capacityOf,
  chooseBitrate,
  demandMbps,
  deviceStalled,
  fmtTime,
  loadOf,
  MAX_BUF,
  play,
  restart,
  scenario,
  SEG,
  segmentMegabit,
  segmentMegabyte,
  setViewers,
  shareOf,
  throughput,
  viewersOn,
  type Level,
  type ServerId,
  type StreamSim,
} from "./model";
import { esc, floor, makeFrame, partAttrs, type Visual } from "../../figure/system/iso";
import { SystemStage, type SystemSpec } from "../../figure/system/SystemStage";

/*
 * Three areas left to right (top to bottom on a phone): the origin storage, the delivery network (one
 * central server, or CDN A, B and C with their groups of viewers), and Andi's device with its player,
 * buffer rack and indicators. The steps about the player widen the device and shrink the network to
 * context; the steps about many viewers do the opposite. Only the line being explained is lit.
 */
const F = makeFrame([[0, 0, 0], [30, 0, 0], [0, 30, 0], [30, 30, 0]], 21);
const [OX, OY] = (() => {
  const [vx, vy, vw, vh] = F.viewBox;
  return [vx + (vw - 950) / 2, vy + (vh - 420) / 2];
})();
const r1 = (n: number) => Math.round(n * 10) / 10;
const X = (x: number) => r1(OX + x);
const Y = (y: number) => r1(OY + y);
const narrowNow = () => typeof window !== "undefined" && window.matchMedia("(max-width: 760px)").matches;
const nf = (n: number, d = 0) => n.toLocaleString("id-ID", { maximumFractionDigits: d, minimumFractionDigits: d });

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
type Focus = "net" | "device";
interface Layout {
  narrow: boolean;
  focus: Focus;
  W: number;
  origin: Box;
  net: Box;
  device: Box;
  extraY: number;
}
function layout(narrow: boolean, focus: Focus, top: number): Layout {
  if (narrow) {
    const origin = { x: 0, y: top, w: 360, h: 96 };
    const net = { x: 0, y: top + 110, w: 360, h: focus === "net" ? 250 : 190 };
    const device = { x: 0, y: net.y + net.h + 14, w: 360, h: 300 };
    return { narrow, focus, W: 360, origin, net, device, extraY: device.y + device.h + 14 };
  }
  if (focus === "net") {
    const origin = { x: 0, y: top, w: 176, h: 246 };
    const net = { x: 214, y: top, w: 420, h: 246 };
    const device = { x: 672, y: top, w: 278, h: 246 };
    return { narrow, focus, W: 950, origin, net, device, extraY: top + 262 };
  }
  const origin = { x: 0, y: top, w: 150, h: 246 };
  const net = { x: 176, y: top, w: 250, h: 246 };
  const device = { x: 456, y: top, w: 494, h: 246 };
  return { narrow, focus, W: 950, origin, net, device, extraY: top + 262 };
}

/* ---------------------------------------------------------------- helpers */
const t = (x: number, y: number, text: string, cls = "cd-t") => `<text class="sys-card-text ${cls}" x="${r1(x)}" y="${r1(y)}">${esc(text)}</text>`;
function card(key: string, part: string, b: Box, h: number, body: string, v: Visual, cls = "", extra = "") {
  return `<g class="sys-pill sys-card st-card ${cls}" data-key="${key}"${partAttrs(part, v)}${extra} transform="translate(${X(b.x)} ${Y(b.y)})"><rect class="sys-pill-drop" x="2" y="3" width="${b.w}" height="${h}" rx="12"/><rect class="sys-card-bg" width="${b.w}" height="${h}" rx="12"/>${body}</g>`;
}
function bar(x: number, y: number, w: number, frac: number, over: boolean, cls = "st-bar") {
  const f = Math.max(0, Math.min(1, frac));
  return `<g class="${cls}"${over ? " data-over" : ""}><rect class="st-bar-bg" x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="10" rx="5"/><rect class="st-bar-fill" x="${r1(x)}" y="${r1(y)}" width="${r1(Math.max(4, w * f))}" height="10" rx="5"/></g>`;
}
function chip(x: number, y: number, label: string, action: string, on: boolean) {
  const w = label.length * 6.9 + 24;
  return { w, svg: `<g class="st-chip"${on ? " data-on" : ""} data-action="${action}" role="button" tabindex="0" aria-pressed="${on}" aria-label="${esc(label)}" transform="translate(${r1(x)} ${r1(y)})"><rect width="${r1(w)}" height="26" rx="8"/><text x="${r1(w / 2)}" y="17.5">${esc(label)}</text></g>` };
}
function chipRow(x: number, y: number, maxW: number, label: string, items: [string, string, boolean][]) {
  let s = label ? t(x, y + 17, label, "cd-s strong") : "";
  let cx = x + (label ? 108 : 0);
  let cy = y;
  for (const [l, a, on] of items) {
    const c = chip(cx, cy, l, a, on);
    if (cx + c.w > x + maxW && cx > x + (label ? 108 : 0)) {
      cx = x + (label ? 108 : 0);
      cy += 32;
    }
    s += chip(cx, cy, l, a, on).svg;
    cx += c.w + 8;
  }
  return { svg: s, h: cy - y + 32 };
}
const STATE_TEXT = { idle: "Belum diputar", menyiapkan: "Menyiapkan", memutar: "Memutar", mengisi: "Mengisi ulang buffer" } as const;
const STATE_ICON = { idle: "○", menyiapkan: "◐", memutar: "▶", mengisi: "⏸" } as const;
const PERSON = '<circle cx="0" cy="-6" r="4"/><path d="M-7 8c0-6 3-9 7-9s7 3 7 9z"/>';

/* ---------------------------------------------------------------- areas */
function originCard(sim: StreamSim, L: Layout, v: Visual) {
  const A = v.analogy;
  const b = L.origin;
  const copying = sim.servers.some((s) => s.copy === "copying");
  let s = t(14, 26, A ? "Gudang pusat" : "Penyimpanan asal", "cd-h");
  if (L.narrow) {
    s += t(14, 50, "“Senja di Seoul” · Episode 8", "cd-t strong");
    s += t(14, 74, A ? "Paket: kecil · sedang · besar" : "Versi: 1 · 3 · 5 Mbps", "cd-s");
    s += t(b.w - 14, 26, copying ? "◐ Menyalin ke CDN" : "", "cd-s cd-right");
    return card("origin", "origin", b, b.h, s, v);
  }
  // a fictional poster: no real artwork
  const pw = b.w - 28;
  s += `<g class="st-poster" transform="translate(14 40)"><rect width="${r1(pw)}" height="104" rx="8"/><circle class="st-sun" cx="${r1(pw * 0.7)}" cy="42" r="16"/><path class="st-hill" d="M0 80Q${r1(pw * 0.3)} 52 ${r1(pw * 0.55)} 72T${r1(pw)} 64V104H0z"/>${t(10, 22, "Senja di Seoul", "cd-t strong st-poster-text")}${t(10, 96, "Episode 8 · Layar", "cd-s st-poster-text")}</g>`;
  s += t(14, 168, A ? "Paket tersedia:" : "Versi bitrate:", "cd-s strong");
  BITRATES.forEach((br, i) => {
    const w = (b.w - 28 - 12) / 3;
    s += `<g class="st-ver" data-b="${br}"><rect x="${r1(14 + i * (w + 6))}" y="178" width="${r1(w)}" height="26" rx="6"/>${t(14 + i * (w + 6) + w / 2, 196, A ? ["kecil", "sedang", "besar"][i] : `${br} Mbps`, "cd-s strong cd-mid")}</g>`;
  });
  s += t(14, 230, copying ? (A ? "◐ Mengirim salinan ke cabang" : "◐ Menyalin ke CDN") : A ? "Satu sumber, banyak salinan" : "Sumber konten", "cd-s");
  return card("origin", "origin", b, b.h, s, v);
}

function serverRow(sim: StreamSim, id: ServerId | "O", x: number, y: number, w: number, h: number, A: boolean, isAndi: boolean, compact: boolean) {
  const n = viewersOn(sim, id);
  const load = loadOf(sim, id);
  const share = id === andiServer(sim) ? shareOf(sim) : (id === "O" ? capacityOf(sim) : capacityOf(sim)) / n;
  const name = id === "O" ? (A ? "Gudang melayani langsung" : "Satu server pusat") : `${A ? "Cabang" : "CDN"} ${id}`;
  const copy = id === "O" ? "ready" : sim.servers.find((s) => s.id === id)!.copy;
  const fault = isAndi && sim.fault === "cdn";
  let s = `<g class="st-server" data-andi="${isAndi}"${fault ? " data-fault" : ""}><rect x="${x}" y="${y}" width="${r1(w)}" height="${h}" rx="10"/>`;
  s += t(x + 14, y + 22, isAndi ? (compact ? `${name} (Andi)${fault ? " ✗" : ""}` : `${name} · ${fault ? "✗ kapasitas penuh" : "melayani Andi"}`) : name, `cd-t strong${fault ? " bad" : ""}`);
  s += `<g class="st-person" transform="translate(${r1(x + w - 100)} ${r1(y + 16)})">${PERSON}</g>` + t(x + w - 88, y + 22, `${nf(n)} penonton`, "cd-s");
  if (copy !== "ready") {
    s += t(x + 14, y + 44, copy === "copying" ? (A ? "◐ Menerima salinan dari gudang…" : "◐ Menyalin episode dari penyimpanan asal…") : A ? "○ Belum punya salinan" : "○ Belum ada salinan", "cd-s");
  } else {
    const over = load > 1;
    s += bar(x + 14, y + 34, w - 28, Math.min(1, load), over);
    const shareText = `≈ ${nf(share, share < 10 ? 1 : 0)} Mbps per penonton`;
    if (!compact || h > 60) s += t(x + 14, y + 62, w < 380 ? `${over ? "✗" : "✓"} ${nf(load * 100)}% kapasitas · ${shareText}` : `${over ? "✗" : "✓"} Kebutuhan ${nf(load * 100)}% dari kapasitas · ${shareText}`, `cd-s${over ? " bad" : ""}`);
  }
  return s + `</g>`;
}

function networkCard(sim: StreamSim, L: Layout, v: Visual, scene: number) {
  const A = v.analogy;
  const b = L.net;
  let s = t(14, 26, A ? "Jaringan pengiriman" : sim.mode === "tunggal" ? "Satu server pengirim" : "Jaringan CDN", "cd-h");
  if (scene === 0) {
    s += t(14, 70, "Kalau 10.000 orang menekan Play,", "cd-t strong");
    s += t(14, 92, "apakah satu server harus mengirim semuanya?", "cd-t strong");
    s += `<g class="st-counter"><rect x="14" y="116" width="${r1(b.w - 28)}" height="74" rx="10"/>${t(30, 146, "Penonton menekan Play", "cd-s")}${t(30, 178, nf(sim.viewers), "st-big")}</g>`;
    s += t(14, 220, "Film yang diminta tetap sama: “Senja di Seoul” episode 8.", "cd-s");
    return card("net", "viewers", b, b.h, s, v);
  }
  const compact = L.focus === "device" && !L.narrow;
  const rowH = compact ? 58 : L.narrow ? 56 : 66;
  const gap = compact ? 10 : 8;
  if (sim.mode === "tunggal") {
    s += serverRow(sim, "O", 14, 40, b.w - 28, 80, A, true, false);
    const tp = throughput(sim);
    s += t(14, 146, `Kapasitas simulasi: ${nf(capacityOf(sim) / 1000)} Gbps untuk ${nf(sim.viewers)} penonton`, "cd-s");
    s += t(14, 166, `Kebutuhan: ${nf(sim.viewers)} × 5 Mbps = ${nf(demandMbps(sim.viewers, 5) / 1000, 1)} Gbps`, "cd-s");
    s += t(14, 192, tp.limit === "server" ? "Bagian per penonton lebih kecil dari bitrate yang diminta." : "Kapasitas masih cukup untuk jumlah penonton ini.", `cd-t strong${tp.limit === "server" ? " bad" : ""}`);
    s += t(14, 214, "Angka ilustrasi, bukan batas server sungguhan.", "cd-s muted");
    return card("net", "single", b, b.h, s, v);
  }
  (["A", "B", "C"] as ServerId[]).forEach((id, i) => {
    s += serverRow(sim, id, 14, 40 + i * (rowH + gap), b.w - 28, rowH, A, id === "A", compact);
  });
  const y = 40 + 3 * (rowH + gap);
  s += t(14, y + 12, A ? "Kota tidak selalu punya cabang sendiri." : "Tidak setiap kota pasti punya server CDN sendiri.", "cd-s muted");
  return card("net", "cdn", b, Math.max(b.h, y + 26), s, v);
}

function deviceCard(sim: StreamSim, L: Layout, v: Visual, scene: number) {
  const A = v.analogy;
  const b = L.device;
  const p = sim.player;
  const big = L.focus === "device" || L.narrow;
  const stalled = deviceStalled(sim) && p.state === "memutar";
  let s = t(14, 26, A ? "Rumah Andi · Jakarta" : "Perangkat Andi · Jakarta", "cd-h");
  // the player screen
  const sw = big ? (L.narrow ? b.w - 28 : 250) : b.w - 28;
  const sh = big ? 120 : 80;
  const playFrac = p.playhead / (45 * 60);
  const icon = p.state === "idle" ? "▶" : p.state === "memutar" ? (stalled ? "⏸" : "") : p.state === "mengisi" ? "◌" : "◌";
  s += `<g class="st-screen" data-state="${p.state}"${stalled ? " data-stall" : ""} transform="translate(14 38)"><rect width="${r1(sw)}" height="${sh}" rx="8"/><rect class="st-scene" x="6" y="6" width="${r1(sw - 12)}" height="${sh - 30}" rx="5"/><circle class="st-sun" cx="${r1(sw * 0.66 + (p.playhead % 40) * 0.8)}" cy="${r1((sh - 30) * 0.5)}" r="${big ? 12 : 8}"/>${icon ? `<text class="st-screen-icon" x="${r1(sw / 2)}" y="${r1((sh - 24) / 2 + 8)}">${icon}</text>` : ""}${bar(8, sh - 18, sw - 16, playFrac, false, "st-progress")}</g>`;
  s += t(14, 38 + sh + 18, `${fmtTime(p.playhead)} / 45:00`, "cd-s cd-mono");
  const stText = stalled ? "Tersendat di perangkat" : STATE_TEXT[p.state];
  const stW = stText.length * 7.2 + 34;
  s += `<g class="st-state" data-state="${stalled ? "stall" : p.state}" transform="translate(${r1(14 + sw - stW)} ${r1(38 + sh + 4)})"><rect width="${r1(stW)}" height="22" rx="11"/><text x="12" y="15.5">${esc(`${stalled ? "⏸" : STATE_ICON[p.state]} ${stText}`)}</text></g>`;
  // indicators
  const tp = throughput(sim);
  const lines: [string, string][] = [
    [`Cadangan video: ${nf(p.buffer, 1)} dtk`, p.buffer < 4 && p.state !== "idle" ? "bad" : "strong"],
    [`Bitrate terpilih: ${p.last ?? chooseBitrate(sim)} Mbps · ${sim.abr === "otomatis" ? "otomatis" : "tetap tinggi"}`, ""],
    [`Unduhan Andi: ${nf(tp.rate, 1)} Mbps · dibatasi ${tp.limit === "koneksi" ? (A ? "jalur ke rumah" : "koneksi Andi") : A ? "cabang" : "server"}`, ""],
  ];
  let ix = big && !L.narrow ? 286 : 14;
  let iy = big && !L.narrow ? 54 : 38 + sh + 44;
  if (scene === 0) lines.length = 0;
  for (const [l, c] of lines) {
    for (const part of big && !L.narrow ? wrapText(l, 28) : [l]) (s += t(ix, iy, part, `cd-t ${c}`)), (iy += 19);
    iy += 4;
  }
  if (big && scene !== 0) {
    const m = `Mulai: ${p.startup === null ? "—" : `${nf(p.startup, 1)} dtk`} · Buffering: ${p.rebuffers}× (${nf(p.rebufferTime, 1)} dtk)`;
    for (const part of !L.narrow ? wrapText(m, 30) : [m]) (s += t(ix, iy, part, "cd-s")), (iy += 17);
  }
  // the buffer rack: one slot per segment the limit allows
  const rackY = big && !L.narrow ? 38 + sh + 52 : iy + 10;
  ix = 14;
  const slots = MAX_BUF / SEG;
  const rw = (big ? (L.narrow ? b.w - 28 : b.w - 28) : b.w - 28) / slots;
  s += t(14, rackY - 6, A ? "Rak cadangan" : "Buffer (segmen diterima, belum diputar)", "cd-s strong");
  for (let i = 0; i < slots; i++) {
    const x = ix + i * rw;
    const seg = p.queue[i];
    if (seg) {
      const used = i === 0 ? Math.min(1, p.playedInFirst / SEG) : 0;
      s += `<g class="st-seg" data-b="${seg.bitrate}"${i === 0 && p.state === "memutar" ? " data-playing" : ""}><rect x="${r1(x + 2)}" y="${rackY}" width="${r1(rw - 4)}" height="36" rx="6"/>${used > 0 ? `<rect class="st-used" x="${r1(x + 2)}" y="${rackY}" width="${r1((rw - 4) * used)}" height="36" rx="6"/>` : ""}${rw > 44 ? t(x + rw / 2, rackY + 15, `${A ? "Paket" : "Seg"} ${seg.index}`, "cd-s strong cd-mid") + t(x + rw / 2, rackY + 30, `${seg.bitrate} Mbps`, "cd-s cd-mid") : t(x + rw / 2, rackY + 22, String(seg.index), "cd-s strong cd-mid")}</g>`;
    } else if (i === p.queue.length && p.downloading) {
      const f = p.downloading.got / p.downloading.size;
      s += `<g class="st-seg" data-b="${p.downloading.bitrate}" data-loading><rect class="st-slot" x="${r1(x + 2)}" y="${rackY}" width="${r1(rw - 4)}" height="36" rx="6"/><rect x="${r1(x + 2)}" y="${r1(rackY + 36 * (1 - f))}" width="${r1(rw - 4)}" height="${r1(36 * f)}" rx="4"/>${t(x + rw / 2, rackY + 22, `${Math.round(f * 100)}%`, "cd-s cd-mid")}</g>`;
    } else s += `<rect class="st-slot" x="${r1(x + 2)}" y="${rackY}" width="${r1(rw - 4)}" height="36" rx="6"/>`;
  }
  if (p.queue.length && p.state === "memutar") s += `<path class="st-playmark" d="M${r1(ix + 2 + (rw - 4) * (p.playedInFirst / SEG))} ${rackY - 4}v44"/>`;
  const h = Math.max(b.h, rackY + 50);
  return card("device", "device", { ...b }, h, s, v);
}
function wrapText(text: string, n: number) {
  const out: string[] = [];
  let cur = "";
  for (const w of text.split(" ")) {
    if ((cur + " " + w).trim().length > n) (out.push(cur.trim()), (cur = ""));
    cur += " " + w;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/* ---------------------------------------------------------------- lines between the areas */
function lines(sim: StreamSim, L: Layout, scene: number): [string, string] {
  if (scene === 0) return ["", ""];
  const out: string[] = [];
  const top: string[] = [];
  const o = L.origin;
  const n = L.net;
  const d = L.device;
  const copying = sim.servers.some((s) => s.copy === "copying");
  const p = sim.player;
  const recent = sim.log.some((e) => e.kind === "request" && sim.t - e.at < 0.8);
  const line = (key: string, x1: number, y1: number, x2: number, y2: number, on: boolean, kind: string) => `<path class="st-line" data-kind="${kind}"${on ? " data-on" : ""} data-key="ln-${key}" d="M${X(x1)} ${Y(y1)}L${X(x2)} ${Y(y2)}"/>`;
  if (L.narrow) {
    out.push(line("dist", 40, o.y + o.h, 40, n.y, copying, "dist"));
    out.push(line("req", 300, d.y, 300, n.y + n.h, recent, "req"));
    out.push(line("seg", 330, n.y + n.h, 330, d.y, !!p.downloading, "seg"));
  } else {
    out.push(line("dist", o.x + o.w, o.y + 70, n.x, n.y + 70, copying, "dist"));
    out.push(line("req", d.x, d.y + 54, n.x + n.w, n.y + 54, recent, "req"));
    out.push(line("seg", n.x + n.w, n.y + 96, d.x, d.y + 96, !!p.downloading, "seg"));
  }
  // the segment on its way
  if (p.downloading) {
    const f = Math.min(1, p.downloading.got / p.downloading.size);
    const [x1, y1, x2, y2] = L.narrow ? [330, n.y + n.h, 330, d.y] : [n.x + n.w, n.y + 96, d.x, d.y + 96];
    const x = x1 + (x2 - x1) * f;
    const y = y1 + (y2 - y1) * f;
    const label = `${p.downloading.index} · ${p.downloading.bitrate} Mb/s`;
    const w = label.length * 7 + 18;
    top.push(`<g class="st-token" data-b="${p.downloading.bitrate}" data-key="tok-seg" transform="translate(${X(x - w / 2)} ${Y(y - 12)})"><rect width="${r1(w)}" height="24" rx="6"/><text x="${r1(w / 2)}" y="16.5">${esc(label)}</text></g>`);
  }
  // labels on the lines, only for the lit one
  const lab = (text: string, x: number, y: number) => `<g class="st-line-label" data-key="lb-${text.slice(0, 6)}" transform="translate(${X(x)} ${Y(y)})"><rect x="${r1(-(text.length * 6.4 + 16) / 2)}" y="-11" width="${r1(text.length * 6.4 + 16)}" height="20" rx="10"/><text y="3.5">${esc(text)}</text></g>`;
  if (!L.narrow) {
    if (copying) top.push(lab("distribusi salinan", (o.x + o.w + n.x) / 2, o.y + 54));
    if (recent && sim.player.downloading) top.push(lab(`minta segmen ${sim.player.downloading.index}`, (n.x + n.w + d.x) / 2, n.y + 34));
  }
  return [out.join(""), top.join("")];
}

/* ---------------------------------------------------------------- extra panel per step */
const LEVEL_LABEL: Record<Level, string> = { rendah: "Rendah", sedang: "Sedang", tinggi: "Tinggi" };
function extraPanel(sim: StreamSim, scene: number, L: Layout, v: Visual): { svg: string; h: number } | null {
  const A = v.analogy;
  const W = L.W;
  const b = { x: 0, y: L.extraY, w: W, h: 0 };
  if (scene === 6) {
    let s = t(14, 26, A ? "Paket yang sama, tiga ukuran" : "Satu segmen 4 detik, tiga bitrate", "cd-h");
    const cur = sim.player.downloading?.bitrate ?? sim.player.last;
    BITRATES.forEach((br, i) => {
      const y = 46 + i * 30;
      const len = (segmentMegabit(br) / 20) * (W - 380);
      s += `<g class="st-ladder" data-b="${br}"${cur === br ? " data-on" : ""}>${t(14, y + 15, `${["Ringan", "Sedang", "Tinggi"][i]} · ${br} Mbps`, "cd-t strong")}<rect x="180" y="${y}" width="${r1(len)}" height="20" rx="5"/>${t(190 + len, y + 15, `${segmentMegabit(br)} megabit ≈ ${nf(segmentMegabyte(br), 1)} MB`, "cd-s")}</g>`;
    });
    const row = chipRow(14, 142, W - 28, "Mode:", [["Otomatis", "abr:otomatis", sim.abr === "otomatis"], ["Tetap tinggi", "abr:tinggi", sim.abr === "tinggi"], ["Perlambat koneksi", "slow:on", sim.slow], ["Pulihkan koneksi", "slow:off", !sim.slow]]);
    s += row.svg;
    const y = 142 + row.h + 14;
    s += t(14, y, "Bitrate baru berlaku untuk segmen berikutnya. Bitrate dan resolusi berkaitan, tetapi tidak identik.", "cd-s");
    s += t(14, y + 18, "Aturan otomatis di sini adalah penyederhanaan pembelajaran, bukan algoritma Netflix.", "cd-s muted");
    return { svg: card("extra", "bitrate", b, y + 30, s, v), h: y + 30 };
  }
  if (scene === 7) {
    let s = t(14, 26, A ? "Setiap rumah tetap perlu kirimannya sendiri" : "Kebutuhan pengiriman rata-rata", "cd-h");
    const row = chipRow(14, 40, W - 28, "Penonton:", [100, 1000, 10000].map((n) => [nf(n), `viewers:${n}`, sim.viewers === n] as [string, string, boolean]));
    s += row.svg;
    const y = 40 + row.h + 12;
    const d = demandMbps(sim.viewers, 5);
    s += t(14, y + 6, `${nf(sim.viewers)} penonton × 5 Mbps = ${nf(d)} Mbps = ${nf(d / 1000, d < 1000 ? 1 : 0)} Gbps`, "st-big2");
    s += t(14, y + 30, "Ilustrasi kebutuhan rata-rata, belum termasuk overhead. Pengiriman segmen dapat terjadi secara burst.", "cd-s");
    s += t(14, y + 48, `Dibagi ke tiga server: A ${nf(viewersOn(sim, "A"))}, B ${nf(viewersOn(sim, "B"))}, C ${nf(viewersOn(sim, "C"))} penonton — bukan satu kiriman bersama, dan bukan kebutuhan pasti satu server.`, "cd-s");
    return { svg: card("extra", "demand", b, y + 62, s, v), h: y + 62 };
  }
  if (scene === 8) {
    let s = t(14, 26, "Bandingkan sendiri", "cd-h") + t(W - 14, 26, "Semua angka dari model simulasi yang sama", "cd-s cd-right muted");
    const rows: [string, [string, string, boolean][]][] = [
      ["Skenario:", [["1 · Satu server", "sc:1", sim.mode === "tunggal"], ["2 · Beberapa CDN", "sc:2", sim.mode === "cdn" && sim.abr === "tinggi"], ["3 · CDN + buffer + otomatis", "sc:3", sim.mode === "cdn" && sim.abr === "otomatis"]]],
      ["Penonton:", [100, 1000, 10000].map((n) => [nf(n), `viewers:${n}`, sim.viewers === n] as [string, string, boolean])],
      ["Kapasitas:", (["rendah", "sedang", "tinggi"] as Level[]).map((l) => [LEVEL_LABEL[l], `cap:${l}`, sim.capacity === l] as [string, string, boolean])],
      ["Koneksi Andi:", [3, 7, 20].map((n) => [`${n} Mbps`, `link:${n}`, sim.andiLink === n] as [string, string, boolean])],
      ["Gangguan:", [["Perlambat", "slow:on", sim.slow], ["Normal", "slow:off", !sim.slow]]],
      ["Bitrate:", [["Otomatis", "abr:otomatis", sim.abr === "otomatis"], ["Tetap tinggi", "abr:tinggi", sim.abr === "tinggi"], ["↺ Mulai ulang tontonan", "restart", false]]],
    ];
    let y = 40;
    const colW = L.narrow ? W - 28 : (W - 40) / 2;
    let pairH = 0;
    rows.forEach(([label, items], i) => {
      const x = L.narrow ? 14 : 14 + (i % 2) * (colW + 12);
      const r = chipRow(x, y, colW, label, items);
      s += r.svg;
      pairH = Math.max(pairH, r.h);
      if (L.narrow || i % 2 === 1) (y += Math.max(pairH, 34) + 4), (pairH = 0);
    });
    s += t(14, y + 12, "Skenario 2 menambah sekaligus menyebarkan kapasitas: nama “CDN” saja tidak menambah bandwidth.", "cd-s");
    return { svg: card("extra", "cdn", b, y + 26, s, v), h: y + 26 };
  }
  if (scene === 9) {
    const spots: [string | null, string, string][] = [
      ["cdn", "Server CDN", "Kapasitas penuh"],
      ["isp", "Jaringan penyedia internet", "Koneksi melemah"],
      ["wifi", "Wi-Fi rumah", "Sinyal terganggu"],
      ["perangkat", "Perangkat", "Pemutaran tersendat"],
    ];
    let s = t(14, 26, "Di mana gangguannya?", "cd-h");
    const w = L.narrow ? W - 28 : (W - 28 - 36) / 4;
    spots.forEach(([k, name, issue], i) => {
      const on = sim.fault === k;
      const x = L.narrow ? 14 : 14 + i * (w + 12);
      const y = L.narrow ? 40 + i * 58 : 40;
      s += `<g class="st-spot"${on ? " data-on" : ""}><rect x="${r1(x)}" y="${y}" width="${r1(w)}" height="50" rx="9"/>${t(x + 12, y + 21, `${on ? "✗ " : ""}${name}`, "cd-t strong")}${t(x + 12, y + 40, on ? issue : "normal", "cd-s")}</g>`;
      if (!L.narrow && i < 3) s += `<path class="st-arrow-s" d="M${r1(x + w + 2)} 65h8"/>`;
    });
    const y = L.narrow ? 40 + 4 * 58 + 6 : 108;
    s += t(14, y, "Jangan menyimpulkan penyebab pasti dari satu indikator saja.", "cd-s");
    return { svg: card("extra", "path", b, y + 14, s, v), h: y + 14 };
  }
  if (scene === 5) {
    let s = t(14, 26, "Coba sendiri", "cd-h");
    const r = chipRow(14, 38, W - 28, "", [["Perlambat koneksi", "slow:on", sim.slow], ["Pulihkan koneksi", "slow:off", !sim.slow], ["↺ Mulai ulang tontonan", "restart", false]]);
    s += r.svg + t(14, 38 + r.h + 14, "Bitrate tetap tinggi di tahap ini, supaya pengaruh cadangan terlihat jelas.", "cd-s");
    return { svg: card("extra", "path", b, 38 + r.h + 26, s, v), h: 38 + r.h + 26 };
  }
  return null;
}

/* ---------------------------------------------------------------- render */
const FOCUS: Focus[] = ["net", "net", "net", "device", "device", "device", "device", "net", "net", "net"];

function render(sim: StreamSim, v: Visual) {
  const scene = v.step ?? 99;
  const narrow = narrowNow();
  const focus = FOCUS[Math.min(scene, FOCUS.length - 1)] ?? "net";
  const L = layout(narrow, focus, 10);
  const out: string[] = [];
  let ln = lines(sim, L, scene);
  out.push(ln[0]);
  const cards = [originCard(sim, L, v), networkCard(sim, L, v, scene), deviceCard(sim, L, v, scene)];
  out.push(...cards);
  const heightOf = (svg: string) => Number(/height="([\d.]+)" rx="12"/.exec(svg)?.[1] ?? 0);
  if (narrow) {
    // phones: stack the cards with their real heights
    let y = L.origin.y;
    const boxes = [L.origin, L.net, L.device];
    out.length = 1;
    cards.forEach((c, i) => {
      const dy = y - boxes[i].y;
      out.push(dy ? `<g transform="translate(0 ${dy})">${c}</g>` : c);
      boxes[i].y = y;
      boxes[i].h = heightOf(c);
      y += heightOf(c) + 14;
    });
    // the lines follow the cards to where they now stand
    ln = lines(sim, L, scene);
    out[0] = ln[0];
    L.extraY = y;
  } else L.extraY = L.origin.y + Math.max(...cards.map(heightOf)) + 16;
  if (scene === 0) {
    const d = L.device;
    out.push(`<g class="fig-button primary sys-pill" data-key="b-play" data-action="play" role="button" tabindex="0" aria-label="Putar episode" transform="translate(${X(d.x + 14)} ${Y(d.y + 38 + 80 + 36)})"><rect class="sys-pill-drop" x="1.5" y="2.5" width="150" height="30" rx="15"/><rect class="fig-button-bg" width="150" height="30" rx="15"/><text x="75" y="20">▶ Putar episode</text></g>`);
  }
  // moving segment and line labels sit on top of the cards
  out.push(ln[1]);
  const extra = extraPanel(sim, scene, L, v);
  if (extra) out.push(extra.svg);
  const bottom = Math.max(L.extraY + (extra?.h ?? 0), L.extraY + (narrow ? 0 : 150));
  out.unshift(`<g class="sys-zone sys-anchor" data-key="anchor-${narrow ? "n" : "w"}-${focus}" aria-hidden="true"><polygon points="${X(-8)},${Y(-2)} ${X(L.W + 8)},${Y(-2)} ${X(L.W + 8)},${Y(bottom)} ${X(-8)},${Y(bottom)}"/></g>`);
  return out.join("");
}

const SPEC: SystemSpec<StreamSim> = {
  frame: F,
  floor: floor(F, [-6, -6, 36, 36]),
  render,
  cameraPad: [16, 12],
  onAction: (action, runtime) => {
    const [name, arg] = action.split(":");
    const act = (fn: (s: StreamSim) => unknown) => runtime.act(fn);
    if (name === "play") act((s) => play(s));
    else if (name === "slow") act((s) => void (s.slow = arg === "on"));
    else if (name === "abr") act((s) => void (s.abr = arg as StreamSim["abr"]));
    else if (name === "viewers") act((s) => setViewers(s, Number(arg)));
    else if (name === "cap") act((s) => void (s.capacity = arg as Level));
    else if (name === "link") act((s) => void (s.andiLink = Number(arg)));
    else if (name === "sc") act((s) => scenario(s, Number(arg) as 1 | 2 | 3));
    else if (name === "restart") act((s) => restart(s));
  },
  analogyLabel: "Analogi distribusi: gudang pusat mengirim salinan episode ke cabang-cabang; setiap cabang mengirim paket bagian episode sedikit demi sedikit ke rumah penonton, yang menyimpan cadangan di rak sebelum memakainya. Jika pengiriman melambat, aplikasi meminta paket yang lebih ringan.",
  label: "Cara kerja streaming: penyimpanan asal menyalin episode ke server CDN; pemutar Andi meminta segmen 4 detik dari CDN A, menyimpannya di buffer, dan memutarnya berurutan. Laju unduhan dibatasi koneksi Andi atau bagian kapasitas server, dan mode otomatis memilih bitrate segmen berikutnya.",
};

export default function StreamSystem(props: FigureStageProps) {
  return <SystemStage {...props} spec={SPEC} />;
}
