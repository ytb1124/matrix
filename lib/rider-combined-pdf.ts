import { performerMonitorEquipment } from "./rider-preproduction.ts";
import { PDFDocument, PDFName, rgb, type PDFFont } from "pdf-lib";
import { drawSetupSheet } from "./rider-setup-sheet.ts";
import fontkit from "@pdf-lib/fontkit";
import type { Locale } from "./i18n";
import type { RiderDocument, RiderVenue } from "./technical-rider";

const margin = 42;
const ink = rgb(0.1, 0.1, 0.1);
const muted = rgb(0.32, 0.32, 0.32);
const lineColor = rgb(0.81, 0.81, 0.81);

function wrappedLines(text: string, font: PDFFont, fontSize: number, width: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.replaceAll("\r\n", "\n").replaceAll("\r", "\n").split("\n")) {
    let line = "";
    for (const token of paragraph.match(/\S+\s*|\s+/gu) ?? []) {
      if (line && font.widthOfTextAtSize((line + token).trimEnd(), fontSize) > width) {
        lines.push(line.trimEnd());
        line = "";
      }
      for (const character of token) {
        if (line && font.widthOfTextAtSize((line + character).trimEnd(), fontSize) > width) {
          lines.push(line.trimEnd());
          line = "";
        }
        line += character;
      }
    }
    lines.push(line.trimEnd());
  }
  return lines;
}

/** MATRIX's cue sheet and input list are followed by original Ridermaker pages. */
export async function createCombinedRiderPdf(
  document: RiderDocument,
  venue: RiderVenue | undefined,
  fontBytes: Uint8Array,
  plotBytes?: Uint8Array,
  locale: Locale = "ko",
) {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const font = await pdf.embedFont(fontBytes, { subset: false });
  pdf.setTitle(document.title.trim() || (locale === "en" ? "MATRIX Technical Rider" : "MATRIX 테크니컬 라이더"));
  pdf.setCreator("MATRIX");
  await addTeamPages(pdf, font, locale, document, venue, plotBytes);
  return pdf.save();
}

export async function createShowPacketPdf(
  teams: { document: RiderDocument; venue?: RiderVenue; plotBytes?: Uint8Array }[],
  fontBytes: Uint8Array,
  locale: Locale = "ko",
) {
  if (!teams.length) throw new Error("공연 자료가 없습니다.");
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const font = await pdf.embedFont(fontBytes, { subset: false });
  pdf.setTitle(teams[0].document.preproduction?.productionName || (locale === "en" ? "MATRIX Show Packet" : "MATRIX 공연 자료"));
  pdf.setCreator("MATRIX");
  for (const team of teams) await addTeamPages(pdf, font, locale, team.document, team.venue, team.plotBytes);
  return pdf.save();
}

async function addTeamPages(pdf: PDFDocument, font: PDFFont, locale: Locale, document: RiderDocument, venue?: RiderVenue, plotBytes?: Uint8Array) {
  const label = (ko: string, en: string) => locale === "en" ? en : ko;
  const prep = document.preproduction;
  const schedule = prep?.rehearsals.filter(row => [row.label, row.date, row.start, row.end].some(value => value.trim())) ?? [];
  const crew = prep?.contacts.filter(row => row.name.trim() || row.contact.trim()) ?? [];
  const performers = prep?.performers.filter(row => Object.entries(row).some(([key, value]) => key !== "id" && value?.trim())) ?? [];
  const hasOptionalDetails = !!prep && (
    [prep.productionName, prep.order, prep.artist, prep.song, prep.showStart, prep.showEnd, prep.setupNote].some(value => value.trim())
    || schedule.length > 0 || crew.length > 0 || performers.length > 0
  );
  const landscape = hasOptionalDetails;
  const pageWidth = landscape ? 841.89 : 595.28;
  const pageHeight = landscape ? 595.28 : 841.89;
  const usableWidth = pageWidth - margin * 2;
  const plot = plotBytes ? await PDFDocument.load(plotBytes, { updateMetadata: false }) : undefined;
  if (plot && !plot.getPageCount()) throw new Error("스테이지 플롯에 페이지가 없습니다.");
  const glyphs = new Set(font.getCharacterSet());
  const safe = (value: string) => [...value.normalize("NFC").replaceAll("\t", "  ")]
    .map(character => character === "\r" || character === "\n" || glyphs.has(character.codePointAt(0)!)
      ? character : "□").join("");
  const hasOverflow = await drawSetupSheet(pdf, font, document, venue, plot?.getPage(0), safe, locale);
  const hasDetails = hasOverflow || document.inputs.length > 0;
  if (hasDetails) {
    let page = pdf.addPage([pageWidth, pageHeight]);
    let y = pageHeight - margin;
    let pageNumber = 2;

    function draw(text: string, size: number, x = margin, color = ink) {
      if (text) page.drawText(text, { x, y: y - size, size, font, color });
    }

    function footer() {
      page.drawText(`MATRIX  /  ${pageNumber}`, { x: margin, y: 25, font, size: 9, color: muted });
    }

    function newPage() {
      footer();
      pageNumber++;
      page = pdf.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
      draw(label("MATRIX  /  테크니컬 라이더", "MATRIX  /  Technical Rider"), 10, margin, muted);
      y -= 26;
    }

    function rule() {
      page.drawLine({ start: { x: margin, y }, end: { x: pageWidth - margin, y }, thickness: 0.7, color: lineColor });
    }

    function paragraph(text: string, size = 11, color = ink) {
      const spacing = size * 1.5;
      for (const line of wrappedLines(safe(text), font, size, usableWidth)) {
        if (y - spacing < margin) newPage();
        draw(line, size, margin, color);
        y -= spacing;
      }
    }

    function heading(title: string) {
      if (y - 66 < margin) newPage();
      y -= 16;
      paragraph(title, 16);
    }

    paragraph(label("MATRIX  /  테크니컬 라이더", "MATRIX  /  Technical Rider"), 11, muted);
    y -= 6;
    paragraph(document.title.trim() || label("제목 없는 공연", "Untitled show"), 20);
    if (hasOverflow) {
      const info = [document.date, venue?.name, venue?.stageSize].filter(Boolean).join("  ·  ");
      if (info) paragraph(info, 10, muted);
    }

    function table(title: string, labels: string[], columns: number[], data: string[][]) {
      if (!data.length) return;
      const fontSize = 10;
      const spacing = landscape ? 12 : 15;
      const wrapHeader = (label: string, index: number) => wrappedLines(safe(label), font, fontSize, columns[index] - 8);
      const fullLabels = labels.map(wrapHeader);
      const fallbackLabels = labels.map((label, index) => fullLabels[index].length > 3 ? label : "");
      const lines = fullLabels.map((column, index) => column.length > 3 ? wrapHeader(`${label("연주자", "Performer")} ${index}`, index) : column);
      const headerHeight = 9 + Math.max(...lines.map(column => column.length)) * spacing;
      if (y - (40 + headerHeight + spacing + 10) < margin) newPage();
      heading(title);
      function header() {
        rule();
        const start = y - 5;
        let x = margin;
        lines.forEach((column, index) => {
          y = start;
          for (const line of column) {
            draw(line, fontSize, x + 4);
            y -= spacing;
          }
          x += columns[index];
        });
        y = start + 5 - headerHeight;
        rule();
      }

      header();
      const rows = fallbackLabels.some(Boolean) ? [[label("파트 · 이름", "Part · Name"), ...fallbackLabels.slice(1)], ...data] : data;
      for (const row of rows) {
        const lines = row.map((value, i) => wrappedLines(safe(value || "—"), font, fontSize, columns[i] - 8));
        const lineCount = Math.max(...lines.map(column => column.length));
        if (y - spacing - 10 < margin || (lineCount <= 3 && y - (lineCount * spacing + 10) < margin)) {
          newPage();
          header();
        }
        for (let offset = 0; offset < lineCount;) {
          const count = Math.min(lineCount - offset, Math.floor((y - margin - 10) / spacing));
          const start = y;
          let x = margin;
          lines.forEach((column, i) => {
            y = start - 5;
            for (const line of column.slice(offset, offset + count)) {
              draw(line, fontSize, x + 4);
              y -= spacing;
            }
            x += columns[i];
          });
          y = start - count * spacing - 10;
          rule();
          offset += count;
          if (offset < lineCount) {
            newPage();
            header();
          }
        }
      }
    }

    if (hasOverflow && prep) {
      const identity = [prep.productionName, prep.order && `${label("공연 순서", "Show order")} ${prep.order}`].filter(Boolean);
      const piece = [prep.artist && `${label("아티스트", "Artist")} ${prep.artist}`, prep.song && `${label("곡명", "Song")} ${prep.song}`].filter(Boolean);
      if (identity.length) paragraph(identity.join("  ·  "));
      if (piece.length) paragraph(piece.join("  ·  "));
      if (prep.showStart || prep.showEnd) paragraph(`${label("공연 시간", "Show time")}  ${prep.showStart || label("미정", "TBD")} ~ ${prep.showEnd || label("미정", "TBD")}`);

      if (schedule.length) {
        y -= 6;
        paragraph(label("일정", "Schedule"), 11);
        for (const row of schedule) {
          paragraph([row.label, row.date, [row.start, row.end].filter(Boolean).join(" ~ ")].filter(Boolean).join("  ·  "), 10);
        }
      }

      const crewDetails = crew.map(row => [row.role, row.name, row.contact].filter(Boolean).join(" "));
      if (crewDetails.length) {
        y -= 6;
        paragraph(`${label("담당자", "Contacts")}  ${crewDetails.join("   /   ")}`, 10);
      }

      for (let offset = 0; offset < performers.length; offset += 5) {
        const group = performers.slice(offset, offset + 5);
        const attributes = [
          [label("지참 장비", "Brought by artist"), "brings"], [label("공연장 요청", "Venue requests"), "request"], ["MIC / DI", "mic"],
          [label("모니터 장비", "Monitor equipment"), "monitorEquipment"],
          [label("백라인", "Backline"), "backline"], [label("부속", "Accessories"), "accessories"], [label("전원", "Power"), "power"], ["MTR", "mtr"], [label("특이사항", "Notes"), "note"],
        ] as const;
        const attributeRows = attributes.map(([label, key]) => ({ label, values: group.map(row => key === "monitorEquipment" ? performerMonitorEquipment(row) : row[key] ?? "") }));
        const labels = group.map(row => [row.part, row.name].filter(Boolean).join(" · ") || label("연주자", "Performer"));
        const columns = [100, ...group.map(() => (usableWidth - 100) / group.length)];
        const rows = attributeRows.filter(({ values }) => values.some(value => value.trim()))
          .map(({ label, values }) => [label, ...values]);
        table(offset ? label("연주자별 셋업 · 계속", "Performer setup (continued)") : label("연주자별 셋업", "Performer setup"), [label("항목", "Item"), ...labels], columns,
          rows.length ? rows : [[label("장비 요청", "Equipment requests"), ...group.map(() => "")]]);
      }
      if (prep.setupNote.trim()) {
        heading(label("셋업 메모", "Setup notes"));
        paragraph(prep.setupNote);
      }
    }

    if (document.inputs.length) {
      if (hasOverflow && prep) newPage();
      table(locale === "en" ? `Input list  /  ${document.inputs.length} channels` : `인풋 리스트  /  ${document.inputs.length}채널`, ["CH", label("소스", "Source"), label("연결", "Connection"), label("마이크 · 비고", "Microphone / notes")],
        [28, 132, 76, usableWidth - 236],
        document.inputs.map((input, index) => [String(index + 1), input.source, input.connection, input.note]));

    }

    if (hasOverflow && document.notes.trim()) {
      heading(label("공연 공통 메모", "Show notes"));
      paragraph(document.notes);
    }
    // Supporting materials are managed in the private workspace, never exported as links.

    footer();
  }

  if (plot) {
    for (const plotPage of plot.getPages()) {
      // Keep page drawing streams, rotation and size. Exclude clickable
      // annotations and additional actions from the team-supplied PDF.
      plotPage.node.delete(PDFName.of("Annots"));
      plotPage.node.delete(PDFName.of("AA"));
    }
    for (const attachment of await pdf.copyPages(plot, plot.getPageIndices())) {
      pdf.addPage(attachment);
    }
  }

}
