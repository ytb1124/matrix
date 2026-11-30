import { performerMonitorEquipment } from "./rider-preproduction.ts";
import { degrees, rgb, StandardFonts, type PDFDocument, type PDFFont, type PDFPage } from "pdf-lib";
import type { Locale } from "./i18n";
import type { RiderDocument, RiderVenue } from "./technical-rider";

const dark = rgb(0, 0, 0);
const white = rgb(1, 1, 1);
const yellow = rgb(1, .94, .22);

export async function drawSetupSheet(
  pdf: PDFDocument, font: PDFFont, document: RiderDocument, venue: RiderVenue | undefined,
  plot: PDFPage | undefined, safe: (value: string) => string, locale: Locale = "ko",
) {
  const page = pdf.addPage([1024, 768]);
  const prep = document.preproduction;
  const latin = await pdf.embedFont(StandardFonts.Helvetica);
  const day = document.date ? new Date(document.date + "T00:00:00Z").getUTCDay() : undefined;
  const dateText = day === undefined || Number.isNaN(day) ? document.date
    : locale === "en" ? new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(document.date + "T00:00:00Z"))
    : document.date.replaceAll("-", ".") + "(" + "일월화수목금토"[day] + ")";
  let hasOverflow = false;
  const box = (x: number, top: number, width: number, height: number, fill = white) => page.drawRectangle({
    x, y: 768 - top - height, width, height, borderColor: dark, borderWidth: .65, color: fill,
  });
  const writeLine = (line: string, x: number, top: number, width: number, size = 9, color = dark) => {
    if (!line) return;
    const face = /^[\x20-\x7E–]+$/.test(line) ? latin : font;
    page.drawText(line, { x: x + (width - face.widthOfTextAtSize(line, size)) / 2, y: 768 - top - size, size, font: face, color });
  };
  function write(value: string, x: number, top: number, width: number, height: number, size = 9, color = dark) {
    const maxWidth = width - 8;
    const lines = safe(value).split(/\r?\n/).flatMap(paragraph => {
      const found: string[] = [];
      let line = "";
      for (const character of paragraph) {
        if (line && font.widthOfTextAtSize(line + character, size) > maxWidth) {
          found.push(line);
          line = "";
        }
        line += character;
      }
      return [...found, line];
    });
    const spacing = size + 2;
    const maxLines = Math.max(1, Math.floor((height - 3) / spacing));
    if (lines.length > maxLines) {
      hasOverflow = true;
      lines.splice(maxLines);
      let last = lines[maxLines - 1];
      while (last && font.widthOfTextAtSize(last + "…", size) > maxWidth) last = last.slice(0, -1);
      lines[maxLines - 1] = last + "…";
    }
    const start = top + Math.max(0, (height - lines.length * spacing) / 2);
    lines.forEach((line, index) => writeLine(line, x, start + index * spacing, width, size, color));
  }

  const fixed = [95, 45, 106, 92, 87, 139];
  const labels = ["DAY", "NO.", "Artist", "Rehearsal 1", "Rehearsal 2", "Show"];
  const callSheetLeft = 14;
  const top = 11;
  const topBody = 50;
  const topHeader = 18;
  const rehearsals = prep?.rehearsals.filter(row => row.label || row.date || row.start || row.end) ?? [];
  const contacts = prep?.contacts.filter(row => row.name || row.contact) ?? [];
  const artistContact = contacts.find(row => /^(artist|아티스트)$/i.test(row.role.trim()));
  const crewContacts = contacts.filter(row => row !== artistContact);
  const setline = (rehearsal?: typeof rehearsals[number]) => rehearsal
    ? [rehearsal.label, rehearsal.date.replaceAll("-", "."), [rehearsal.start, rehearsal.end].filter(Boolean).join(" – ")].filter(Boolean).join("\n") : "";
  hasOverflow = rehearsals.length > 2 || crewContacts.length > 3;
  const values = [
    dateText, prep?.order ?? "", prep?.artist || artistContact?.name || document.title,
    setline(rehearsals[0]), setline(rehearsals[1]),
    [...new Set([prep?.productionName, document.title, prep?.song, venue?.name, [prep?.showStart, prep?.showEnd].filter(Boolean).join(" – ")].filter(Boolean))].join("\n"),
  ];
  let x = callSheetLeft;
  fixed.forEach((width, index) => {
    box(x, top, width, topHeader, dark);
    write(labels[index], x, top, width, topHeader, 9, white);
    box(x, top + topHeader, width, topBody);
    if (index === 2) {
      page.drawRectangle({ x: x + 7, y: 768 - top - topHeader - 17, width: width - 14, height: 14, color: yellow });
      write(values[index], x + 7, top + topHeader + 3, width - 14, 14);
      const divider = 768 - top - topHeader - 18;
      page.drawLine({ start: { x, y: divider }, end: { x: x + width, y: divider }, color: dark, thickness: .65 });
      write(artistContact?.contact ?? "", x, top + topHeader + 18, width, topBody - 18, 8);
    } else {
      write(values[index], x, top + topHeader, width, topBody, 9);
    }
    x += width;
  });
  const contactWidth = (1004 - x) / 3;
  box(x, top, contactWidth * 3, topHeader, dark);
  write("Contact", x, top, contactWidth * 3, topHeader, 9, white);
  for (let index = 0; index < 3; index++) {
    const column = x + index * contactWidth;
    box(column, top + topHeader, contactWidth, topBody);
    page.drawRectangle({ x: column + 8, y: 768 - top - topHeader - 17, width: contactWidth - 16, height: 14, color: yellow });
    const row = crewContacts[index];
    write(row?.role ?? "", column, top + topHeader + 3, contactWidth, 14);
    const divider = 768 - top - topHeader - 18;
    page.drawLine({ start: { x: column, y: divider }, end: { x: column + contactWidth, y: divider }, color: dark, thickness: .65 });
    write(row ? [row.name, row.contact].filter(Boolean).join(" / ") : "", column, top + topHeader + 18, contactWidth, topBody - 18, 8);
  }

  if (plot?.node.Contents()) {
    const crop = plot.getCropBox();
    const image = await pdf.embedPage(plot, { left: crop.x, bottom: crop.y, right: crop.x + crop.width, top: crop.y + crop.height });
    const angle = ((plot.getRotation().angle % 360) + 360) % 360;
    const turned = angle === 90 || angle === 270;
    const displayWidth = turned ? image.height : image.width;
    const displayHeight = turned ? image.width : image.height;
    const scale = Math.min(1008 / displayWidth, 361 / displayHeight);
    const positionX = (1024 - displayWidth * scale) / 2;
    const positionY = 322 + (361 - displayHeight * scale) / 2;
    page.drawPage(image, {
      x: positionX + (angle === 180 ? displayWidth * scale : angle === 270 ? displayWidth * scale : 0),
      y: positionY + (angle === 90 || angle === 180 ? displayHeight * scale : 0),
      rotate: degrees(-angle), xScale: scale, yScale: scale,
    });
  }

  const people = prep?.performers.filter(row => Object.entries(row).some(([key, value]) => key !== "id" && value?.trim())) ?? [];
  if (people.length > 6) hasOverflow = true;
  const visible = people.slice(0, 6);
  const fieldLabelWidth = 66;
  const left = 8;
  const tableWidth = 1008;
  const width = (tableWidth - fieldLabelWidth) / Math.max(1, visible.length);
  const traits = [
    [locale === "en" ? "Artist brings" : "지참", 32, (row: typeof visible[number]) => row.brings],
    ["MIC / DI", 27, (row: typeof visible[number]) => row.mic],
    [locale === "en" ? "Monitors" : "모니터 장비", 48, performerMonitorEquipment],
    [locale === "en" ? "Backline" : "요청악기", 36, (row: typeof visible[number]) => [row.backline, row.request].filter(Boolean).join("\n")],
    ["Acc", 36, (row: typeof visible[number]) => [row.accessories, row.power].filter(Boolean).join("\n")],
    ["MTR", 28, (row: typeof visible[number]) => row.mtr],
    ["Note.", 38, (row: typeof visible[number]) => row.note ?? ""],
  ] as const;
  box(left, 447, tableWidth, 20, dark);
  visible.forEach((row, index) => {
    const column = left + fieldLabelWidth + index * width;
    const part = safe(row.part);
    const name = safe(row.name);
    if (/[\r\n]/.test(part + name) || font.widthOfTextAtSize(part + " " + name, 13) > width - 8) {
      write([part, name].filter(Boolean).join(" "), column, 447, width, 20, 11, yellow);
    } else {
      const partWidth = font.widthOfTextAtSize(part, 13);
      const nameWidth = font.widthOfTextAtSize(name, 13);
      const textX = column + (width - partWidth - nameWidth - 5) / 2;
      if (part) page.drawText(part, { x: textX, y: 307, size: 13, font, color: yellow });
      if (name) page.drawText(name, { x: textX + partWidth + 5, y: 307, size: 13, font, color: white });
    }
  });
  let body = 467;
  const groupWidth = 13;
  const providedHeight = traits.slice(1, -2).reduce((sum, row) => sum + row[1], 0);
  box(left, body + traits[0][1], groupWidth, providedHeight);
  write(locale === "en" ? "H\nO\nU\nS\nE" : "제\n공", left - 1, body + traits[0][1], groupWidth + 2, providedHeight, 8);
  traits.forEach(([label, height, value], index) => {
    const provided = index > 0 && index < traits.length - 2;
    const offset = provided ? groupWidth : 0;
    box(left + offset, body, fieldLabelWidth - offset, height);
    write(label, left + offset, body, fieldLabelWidth - offset, height);
    if (!visible.length || (label === "Note." && !visible.some(row => row.note))) {
      box(left + fieldLabelWidth, body, tableWidth - fieldLabelWidth, height);
      if (label === "Note.") write([prep?.setupNote, document.notes].filter(Boolean).join("\n"), left + fieldLabelWidth, body, tableWidth - fieldLabelWidth, height);
    } else {
      visible.forEach((row, position) => {
        const column = left + fieldLabelWidth + position * width;
        box(column, body, width, height);
        write(value(row), column, body, width, height);
      });
      if (label === "Note." && (prep?.setupNote || document.notes)) hasOverflow = true;
    }
    body += height;
  });
  return hasOverflow;
}
