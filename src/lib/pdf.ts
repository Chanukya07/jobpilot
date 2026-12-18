import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { ResumeSection, TailoredResume } from "./types";

// Standard PDF fonts only cover Latin-1 plus a few symbols; swap or drop anything else.
const SWAP: Record<string, string> = {
  "\u2010": "-", "\u2011": "-", "\u2012": "-", "\u2212": "-", "\u00a0": " ", "\u2009": " ", "\u200b": "",
  "\u2192": "->", "\u2190": "<-", "\u2713": "", "\u2714": "", "\u25cf": "\u2022", "\u25aa": "\u2022", "\u2023": "\u2022",
  "\u20b9": "Rs ", "\u2265": ">=", "\u2264": "<=", "\u00d7": "x",
};
const WINANSI_EXTRA = "\u20ac\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\u017d\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\u017e\u0178";
function clean(s: string) {
  return Array.from(s ?? "")
    .map((ch) => SWAP[ch] ?? ch)
    .join("")
    .split("")
    .filter((ch) => {
      const c = ch.charCodeAt(0);
      return (c >= 32 && c <= 126) || (c >= 160 && c <= 255) || WINANSI_EXTRA.includes(ch);
    })
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

const A4 = { w: 595.28, h: 841.89 };
const M = 44;
const INK = rgb(0.09, 0.1, 0.12);
const MUTED = rgb(0.38, 0.4, 0.44);
const ACCENT = rgb(0.11, 0.36, 0.28);

export async function resumePdf(r: TailoredResume) {
  const doc = await PDFDocument.create();
  doc.setTitle(clean(`${r.name} - Resume`));
  doc.setAuthor(clean(r.name));
  doc.setCreator("JobPilot");
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const maxW = A4.w - 2 * M;

  let page: PDFPage = doc.addPage([A4.w, A4.h]);
  let y = A4.h - M;
  const need = (h: number) => {
    if (y - h < M) {
      page = doc.addPage([A4.w, A4.h]);
      y = A4.h - M;
    }
  };

  function wrap(text: string, font: PDFFont, size: number, width: number) {
    const out: string[] = [];
    let line = "";
    const words: string[] = [];
    for (const w of clean(text).split(" ")) {
      // split anything wider than the line (long links, run-on strings) into pieces
      let rest = w;
      while (rest && font.widthOfTextAtSize(rest, size) > width) {
        let n = rest.length - 1;
        while (n > 1 && font.widthOfTextAtSize(rest.slice(0, n), size) > width) n--;
        words.push(rest.slice(0, n));
        rest = rest.slice(n);
      }
      if (rest) words.push(rest);
    }
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= width || !line) line = next;
      else {
        out.push(line);
        line = word;
      }
    }
    if (line) out.push(line);
    return out;
  }

  function text(s: string, o: { font?: PDFFont; size?: number; color?: typeof INK; indent?: number; gap?: number; bullet?: boolean } = {}) {
    const font = o.font ?? regular;
    const size = o.size ?? 9.6;
    const indent = o.indent ?? 0;
    const lh = size * 1.32;
    const lines = wrap(s, font, size, maxW - indent - (o.bullet ? 9 : 0));
    lines.forEach((l, i) => {
      need(lh);
      if (o.bullet && i === 0) page.drawText("\u2022", { x: M + indent, y: y - size, size, font: regular, color: MUTED });
      page.drawText(l, { x: M + indent + (o.bullet ? 9 : 0), y: y - size, size, font, color: o.color ?? INK });
      y -= lh;
    });
    y -= o.gap ?? 0;
  }

  function rowWithRight(left: string, right: string, font: PDFFont, size: number) {
    const r = clean(right);
    const rw = r ? regular.widthOfTextAtSize(r, size - 0.6) : 0;
    const lines = wrap(left, font, size, maxW - rw - 12);
    const lh = size * 1.32;
    need(lh * lines.length);
    lines.forEach((l, i) => {
      page.drawText(l, { x: M, y: y - size, size, font, color: INK });
      if (i === 0 && r) page.drawText(r, { x: A4.w - M - rw, y: y - size, size: size - 0.6, font: regular, color: MUTED });
      y -= lh;
    });
  }

  function heading(s: string) {
    need(30);
    y -= 7;
    page.drawText(clean(s).toUpperCase(), { x: M, y: y - 9, size: 9, font: bold, color: ACCENT });
    y -= 13;
    page.drawLine({ start: { x: M, y }, end: { x: A4.w - M, y }, thickness: 0.6, color: rgb(0.85, 0.83, 0.79) });
    y -= 5;
  }

  function sections(title: string, items: ResumeSection[]) {
    const list = items.filter((s) => s.title || s.bullets.length);
    if (!list.length) return;
    heading(title);
    for (const s of list) {
      rowWithRight([s.title, s.org].filter(Boolean).join(" | "), [s.location, s.dates].filter(Boolean).join("  "), bold, 10);
      if (s.meta) text(s.meta, { size: 8.8, color: MUTED });
      for (const b of s.bullets) text(b, { bullet: true, indent: 4 });
      y -= 4;
    }
  }

  // Header
  text(r.name, { font: bold, size: 19, gap: 1 });
  if (r.headline) text(r.headline, { size: 10.5, color: ACCENT, gap: 1 });
  if (r.contact) text(r.contact, { size: 8.8, color: MUTED, gap: 2 });

  if (r.summary) {
    heading("Summary");
    text(r.summary);
  }
  const skills = r.skills.filter((g) => g.items.length);
  if (skills.length) {
    heading("Skills");
    for (const g of skills) text(`${g.group ? `${g.group}: ` : ""}${g.items.join(", ")}`, { gap: 1 });
  }
  sections("Experience", r.experience);
  sections("Projects", r.projects);
  sections("Education", r.education);
  if (r.extras.length) {
    heading("More");
    for (const e of r.extras) text(e, { bullet: true, indent: 4 });
  }
  return doc.save();
}
