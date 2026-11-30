"use client";

import { useState, type SetStateAction } from "react";
import {
  appendRiderInputs, inputsForPart, MAX_RIDER_CHANNELS,
  riderParts, riderRequirements,
  type RiderDocument, type RiderInput, type RiderPart, type RiderVenue,
} from "@/lib/technical-rider";
import { PerformerSetup, TeamPreproduction } from "./team-preproduction";
import { emptyPreproduction, type RiderPreproduction } from "@/lib/rider-preproduction";
import { RiderPlotAttachment, type RiderPlotConnection } from "./rider-plot-attachment";

export function TechnicalRider({ venues, document, ready, printReady, updateDocument, plot }: {
  venues: RiderVenue[];
  document: RiderDocument;
  ready: boolean;
  printReady: boolean;
  plot?: RiderPlotConnection;
  updateDocument: (next: SetStateAction<RiderDocument>) => void;
}) {
  const [message, setMessage] = useState("");
  const venue = venues.find(item => item.slug === document.venue);
  const requirements = riderRequirements(document.inputs);
  const preproduction = document.preproduction;
  const rehearsals = preproduction?.rehearsals.filter(slot => slot.label || slot.date || slot.start || slot.end) ?? [];
  const contacts = preproduction?.contacts.filter(person => person.role || person.name || person.contact) ?? [];

  function changeInput(input: RiderInput, key: "source" | "connection" | "note", value: string) {
    updateDocument(current => ({
      ...current,
      inputs: current.inputs.map(row => (input.id ? row.id === input.id : row === input) ? { ...row, [key]: value } : row),
    }));
  }

  function updatePreparation(update: (current: RiderPreproduction) => RiderPreproduction) {
    updateDocument(current => ({ ...current, preproduction: update(current.preproduction ?? emptyPreproduction()) }));
  }

  function addInputs(inputs: RiderInput[]) {
    if (document.inputs.length + inputs.length > MAX_RIDER_CHANNELS) {
      setMessage(`인풋은 최대 ${MAX_RIDER_CHANNELS}채널까지 작성할 수 있습니다.`);
      return;
    }
    const rows = inputs.map(row => ({ ...row, id: crypto.randomUUID() }));
    updateDocument(current => appendRiderInputs(current, rows) ?? current);
  }

  function addPart(part: RiderPart) {
    addInputs(inputsForPart(part));
  }

  const equipment = venue ? [
    ["콘솔", venue.audio.console], ["모니터", venue.audio.monitor], ["유선 마이크", venue.audio.wiredMic],
    ["무선 마이크", venue.audio.wirelessMic], ["DI", venue.audio.diBox], ["드럼", venue.backline.drums],
    ["기타 앰프", venue.backline.guitarAmp], ["베이스 앰프", venue.backline.bassAmp], ["건반", venue.backline.keyboard],
  ] : [];

  return <main className="rider-shell">
    <header className="rider-sheet-title">
      <h1>테크니컬 라이더</h1>
      <label><span className="rider-no-print">라이더 제목</span>
        <input disabled={!ready} maxLength={120} value={document.title}
          onChange={event => updateDocument(current => ({ ...current, title: event.target.value }))} placeholder="라이더 제목" />
        <span className="rider-print-value">{document.title || "제목 없음"}</span>
      </label>
      <button className="rider-no-print" disabled={!printReady} onClick={() => window.print()}>셋업 · 인풋 인쇄</button>
    </header>
    <nav className="rider-jumps rider-no-print" aria-label="라이더 항목 바로가기">
      <a href="#rider-show">공연 정보</a><a href="#rider-plot">무대 배치도</a>
      <a href="#rider-performers">파트별 장비</a><a href="#rider-inputs">인풋 리스트</a>
      {venue && <a href="#rider-venue">공연장 장비</a>}
    </nav>
    <section id="rider-show" className="rider-show-info">
      <h2>공연 정보</h2>
      <div className="rider-show-strip">
        <label>공연명<input disabled={!ready} value={preproduction?.productionName ?? ""} maxLength={200}
          onChange={event => updatePreparation(current => ({ ...current, productionName: event.target.value }))} />
          <span className="rider-print-value">{preproduction?.productionName || "—"}</span></label>
        <label>아티스트<input disabled={!ready} value={preproduction?.artist ?? ""} maxLength={200}
          onChange={event => updatePreparation(current => ({ ...current, artist: event.target.value }))} />
          <span className="rider-print-value">{preproduction?.artist || "—"}</span></label>
        <label>공연장<select disabled={!ready} value={document.venue}
          onChange={event => updateDocument(current => ({ ...current, venue: event.target.value }))}>
          <option value="">공연장 선택</option>
          {document.venue && !venue && <option value={document.venue}>이전 공연장 정보 확인 필요</option>}
          {venues.map(item => <option key={item.slug} value={item.slug}>{item.name}</option>)}
        </select><span className="rider-print-value">{venue?.name || "—"}</span></label>
        <label>공연 날짜<input disabled={!ready} type="date" min="0001-01-01" max="9999-12-31" value={document.date}
          onChange={event => updateDocument(current => ({ ...current, date: event.target.value }))} />
          <span className="rider-print-value">{document.date || "미정"}</span></label>
        <label>공연 순번<input disabled={!ready} inputMode="numeric" maxLength={6} value={preproduction?.order ?? ""}
          onChange={event => updatePreparation(current => ({ ...current, order: event.target.value }))} />
          <span className="rider-print-value">{preproduction?.order || "—"}</span></label>
        <label>곡명<input disabled={!ready} value={preproduction?.song ?? ""} maxLength={200}
          onChange={event => updatePreparation(current => ({ ...current, song: event.target.value }))} />
          <span className="rider-print-value">{preproduction?.song || "—"}</span></label>
      </div>
      {(preproduction?.showStart || preproduction?.showEnd || rehearsals.length > 0 || contacts.length > 0) && <dl className="rider-show-summary">
        {(preproduction?.showStart || preproduction?.showEnd) && <div><dt>공연 시간</dt><dd>{[preproduction.showStart, preproduction.showEnd].filter(Boolean).join("–")}</dd></div>}
        {rehearsals.length > 0 && <div><dt>준비 일정</dt><dd>{rehearsals.map(slot => <div key={slot.id}>{[slot.label, slot.date, [slot.start, slot.end].filter(Boolean).join("–")].filter(Boolean).join(" · ")}</div>)}</dd></div>}
        {contacts.length > 0 && <div><dt>담당자</dt><dd>{contacts.map(person => <div key={person.id}>{[person.role, person.name, person.contact].filter(Boolean).join(" · ")}</div>)}</dd></div>}
      </dl>}
    </section>
    <TeamPreproduction value={document.preproduction} disabled={!ready} update={updatePreparation} hideIdentity />
    <RiderPlotAttachment key={plot ? `${plot.documentId}:${plot.revision}` : "unsaved"} plot={plot} editable={ready} />
    <PerformerSetup value={document.preproduction} disabled={!ready} update={updatePreparation} />
    <section id="rider-inputs" className="rider-parts">
      <h2>인풋 리스트 <small>{document.inputs.length}채널</small></h2>
      {ready && <div className="rider-no-print">
        <p>파트를 선택하면 기본 인풋이 추가됩니다. 원하는 소스는 직접 입력할 수 있습니다.</p>
        <div className="rider-actions">
          {riderParts.map(part => <button key={part} onClick={() => addPart(part)}>+ {part}</button>)}
          <button disabled={document.inputs.length >= MAX_RIDER_CHANNELS} onClick={() => addInputs([{ source: "추가 입력", connection: "마이크", position: "", monitor: "", note: "" }])}>+ 직접 입력</button>
        </div>
      </div>}
      {message && <p role="status" className="rider-no-print">{message}</p>}
      <p>마이크 연결 {requirements.microphones}채널 · DI 연결 {requirements.di}채널 · 기타 연결 {requirements.other}채널</p>
      {!document.inputs.length ? <p>등록된 인풋 채널이 없습니다.</p> :
        <div className="rider-table-wrap"><table>
          <thead><tr><th scope="col">CH</th><th scope="col">소스</th><th scope="col">연결</th><th scope="col">마이크 · 비고</th><th scope="col" className="rider-no-print">편집</th></tr></thead>
          <tbody>{document.inputs.map((row, index) => <tr key={row.id ?? index}>
            <td>{index + 1}</td>
            <td><input disabled={!ready} aria-label={`${index + 1}번 소스`} maxLength={120} value={row.source} onChange={event => changeInput(row, "source", event.target.value)} /><span className="rider-print-value">{row.source}</span></td>
            <td><input disabled={!ready} aria-label={`${index + 1}번 연결`} maxLength={80} value={row.connection} onChange={event => changeInput(row, "connection", event.target.value)} /><span className="rider-print-value">{row.connection}</span></td>
            <td><input disabled={!ready} aria-label={`${index + 1}번 비고`} maxLength={300} value={row.note} onChange={event => changeInput(row, "note", event.target.value)} /><span className="rider-print-value">{row.note || "—"}</span></td>
            <td className="rider-no-print"><button disabled={!ready} aria-label={`${index + 1}번 삭제`} onClick={() => updateDocument(current => ({ ...current, inputs: current.inputs.filter(item => row.id ? item.id !== row.id : item !== row) }))}>삭제</button></td>
          </tr>)}</tbody>
        </table></div>}
    </section>
    {venue && <section id="rider-venue">
      <h2>{venue.name} 등록 장비</h2>
      <p>요청한 마이크 {requirements.microphones}채널·DI {requirements.di}채널과 아래 등록 장비를 비교해 추가 반입 장비를 정하세요. 모델별 수량과 사용 가능 여부는 공연장과 협의해 주세요.</p>
      {venue.stageSize && <p>무대 크기 {venue.stageSize}</p>}
      <dl className="rider-equipment">{equipment.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value || "정보 없음 · 확인 필요"}</dd></div>)}</dl>
      <a href={`/venues/${encodeURIComponent(venue.slug)}`}>공연장 상세와 정보 출처 보기</a>
    </section>}
    {document.notes && <><details className="rider-legacy rider-no-print">
      <summary>기존 공연 공통 메모</summary>
      <label>공통 메모<textarea disabled={!ready} maxLength={3000} rows={3} value={document.notes}
        onChange={event => updateDocument({ ...document, notes: event.target.value })} /></label>
    </details><p className="rider-print-value">공연 공통 메모　{document.notes}</p></>}
    <footer>공연 자료 작성 · MATRIX · stagematrix.site</footer>
  </main>;
}
