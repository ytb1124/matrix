import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { degrees, PDFDocument, PDFName } from "pdf-lib";
import { createCombinedRiderPdf, createShowPacketPdf } from "../lib/rider-combined-pdf.ts";
import { emptyRider, inputsForPart } from "../lib/technical-rider.ts";

test("64 Korean rider rows precede original plot pages at their original sizes and rotation", async () => {
  const font = await readFile(new URL("../public/fonts/MatrixRiderPDF-Regular.ttf", import.meta.url));
  const plot = await PDFDocument.create();
  const first = plot.addPage([400, 300]);
  first.drawText("Synthetic plot source");
  first.node.set(PDFName.of("AA"), plot.context.obj({ O: { S: "JavaScript", JS: "ignored" } }));
  plot.addPage([420, 320]).setRotation(degrees(90));

  const inputs = Array.from({ length: 64 }, (_, index) => ({
    ...inputsForPart("보컬")[0], source: `보컬 채널 ${index + 1}`, monitor: "모니터 1",
  }));
  const rider = { ...emptyRider(), title: "매트릭스 합본", inputs, notes: "요청사항\n두 번째 줄" };
  const bytes = await createCombinedRiderPdf(rider, undefined, font, await plot.save());
  const combined = await PDFDocument.load(bytes);
  assert.equal(combined.getTitle(), "매트릭스 합본");
  assert.ok(combined.getPageCount() >= 5);
  const pages = combined.getPages().slice(-2);
  assert.deepEqual(pages.map(page => [page.getWidth(), page.getHeight(), page.getRotation().angle]), [
    [400, 300, 0], [420, 320, 90],
  ]);
  assert.equal(pages[0].node.has(PDFName.of("AA")), false);
});

test("a show packet keeps each team beside its original attachment in caller order", async () => {
  const font = await readFile(new URL("../public/fonts/MatrixRiderPDF-Regular.ttf", import.meta.url));
  const teams = await Promise.all([["첫 팀", 400], ["둘째 팀", 420]].map(async ([title, width]) => {
    const plot = await PDFDocument.create();
    const page = plot.addPage([width, 300]);
    page.drawText(String(title === "첫 팀" ? 1 : 2));
    return { document: { ...emptyRider(), title }, plotBytes: await plot.save() };
  }));
  const packet = await PDFDocument.load(await createShowPacketPdf(teams, font));
  assert.deepEqual(packet.getPages().map(page => page.getWidth()), [1024, 400, 1024, 420]);
});

test("clearing optional sections produces the same setup-sheet layout as a basic rider", async () => {
  const font = await readFile(new URL("../public/fonts/MatrixRiderPDF-Regular.ttf", import.meta.url));
  const preproduction = {
    productionName: "", order: "", artist: "", song: "", setupNote: "", showStart: "", showEnd: "",
    rehearsals: [], contacts: [], performers: [],
    materials: [{ id: "private", kind: "리드싯", status: "준비 중", url: "https://example.invalid/secret" }],
  };
  const result = await PDFDocument.load(await createCombinedRiderPdf({ ...emptyRider(), preproduction }, undefined, font));
  assert.deepEqual(result.getPages().map(page => page.getSize()), [{ width: 1024, height: 768 }]);
  assert.equal(result.getPage(0).node.Annots()?.size() ?? 0, 0);
});

test("separate musicians carry their setup requests on the first sheet and only patch fields appear on the input sheet", async () => {
  const { emptyPreproduction, performerTemplate } = await import("../lib/rider-preproduction.ts");
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const font = await readFile(new URL("../public/fonts/MatrixRiderPDF-Regular.ttf", import.meta.url));
  const rider = {
    ...emptyRider(),
    inputs: [{ ...inputsForPart("기타")[0], position: "뒤 중앙", note: "SM57" }],
    preproduction: {
      ...emptyPreproduction(),
      performers: [
        { ...performerTemplate, id: "a", part: "기타", name: "소라", request: "Twin Reverb", wedge: "A", monitor: "보컬 우선", note: "클린 채널" },
        { ...performerTemplate, id: "b", part: "기타", name: "도윤", request: "AC30", monitorEquipment: "무선 인이어 / P16", note: "짧은 스탠드" },
      ],
    },
  };
  const loading = getDocument({ data: await createCombinedRiderPdf(rider, undefined, font), useSystemFonts: false });
  try {
    const pdf = await loading.promise;
    assert.equal(pdf.numPages, 2);
    const [setup, patch] = await Promise.all([1, 2].map(async number => {
      const page = await pdf.getPage(number);
      const text = await page.getTextContent();
      return text.items.map(item => item.str).join(" ");
    }));
    for (const field of ["기타 소라", "기타 도윤", "Twin Reverb", "AC30", "모니터 스피커 A", "무선 인이어 / P16", "클린 채널", "짧은 스탠드"]) {
      assert.ok(setup.includes(field), field);
    }
    assert.doesNotMatch(setup, /인풋 리스트|보컬 우선|WED|개인 믹서/);
    assert.match(patch, /CH\s+소스\s+연결\s+마이크 · 비고/);
    assert.match(patch, /SM57/);
    assert.doesNotMatch(patch, /위치|뒤 중앙|웨지|모니터/);
  } finally {
    await loading.destroy();
  }
});

test("multiline performer names continue across pages instead of consuming repeated headers", async () => {
  const { emptyPreproduction, performerTemplate } = await import("../lib/rider-preproduction.ts");
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const font = await readFile(new URL("../public/fonts/MatrixRiderPDF-Regular.ttf", import.meta.url));
  const rider = {
    ...emptyRider(),
    preproduction: { ...emptyPreproduction(), performers: [{
      ...performerTemplate, id: "long", part: "기타\n".repeat(60), name: "이름\n".repeat(60) + "마지막 이름", note: "클린 채널",
    }] },
  };
  const loading = getDocument({ data: await createCombinedRiderPdf(rider, undefined, font), useSystemFonts: false });
  try {
    const pdf = await loading.promise;
    assert.ok(pdf.numPages > 1 && pdf.numPages < 8);
    const last = await (await pdf.getPage(pdf.numPages)).getTextContent();
    const text = last.items.map(item => item.str).join(" ");
    assert.match(text, /마지막 이름/);
    assert.match(text, /클린 채널/);
  } finally {
    await loading.destroy();
  }
});

test("reference sheet labels custom call sections and retains performer overflow", async () => {
  const {emptyPreproduction, performerTemplate} = await import("../lib/rider-preproduction.ts");
  const {getDocument} = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const font = await readFile(new URL("../public/fonts/MatrixRiderPDF-Regular.ttf", import.meta.url));
  const rider = {
    ...emptyRider(), title: "겨울 공연", date: "2026-12-05",
    preproduction: {
      ...emptyPreproduction(), productionName: "토요 라이브",
      rehearsals: [{id:"check", label:"사운드체크", date:"2026-12-05", start:"15:00", end:"15:20"}],
      contacts: [{id:"lights", role:"조명", name:"테스트 조명", contact:""}],
      performers: Array.from({length:7}, (_, i) => ({...performerTemplate, id:`p${i}`, part:"기타", name:`연주자 ${i+1}`, mic:"SM57"})),
    },
  };
  const task = getDocument({data:await createCombinedRiderPdf(rider, {name:"샘플 공연장"}, font), useSystemFonts:false});
  try {
    const pdf = await task.promise;
    const read = async page => (await (await pdf.getPage(page)).getTextContent()).items.map(item => item.str).join(" ");
    const first = await read(1);
    assert.deepEqual((await pdf.getPage(1)).view, [0, 0, 1024, 768]);
    for (const content of ["사운드체크", "조명", "샘플 공연장", "연주자 6"]) assert.ok(first.includes(content), content);
    const later = await Promise.all(Array.from({length:pdf.numPages-1}, (_, index)=>read(index+2)));
    assert.match(later.join(" "), /연주자 7/);
  } finally {
    await task.destroy();
  }
});

test("English riders use English sheet headings and keep performer-entered notes", async () => {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const font = await readFile(new URL("../public/fonts/MatrixRiderPDF-Regular.ttf", import.meta.url));
  const rider = { ...emptyRider(), inputs: [{ ...inputsForPart("기타")[0], note: "소라 / SM57" }] };
  const task = getDocument({ data: await createCombinedRiderPdf(rider, undefined, font, undefined, "en") });
  try {
    const page = await (await task.promise).getPage(2);
    const text = (await page.getTextContent()).items.map(item => item.str).join(" ");
    assert.match(text, /Input list/);
    assert.match(text, /Source\s+Connection\s+Microphone \/ notes/);
    assert.match(text, /소라 \/ SM57/);
  } finally { await task.destroy(); }
});
