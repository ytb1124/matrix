"use client";

import {
  contactTemplate, emptyPreproduction, materialHref, materialKinds, materialStatuses,
  materialTemplate, performerTemplate, preproductionLimits, rehearsalTemplate,
  monitorEquipmentLimit, monitorEquipmentName, performerMonitorEquipment, type Performer, type RiderPreproduction,
} from "@/lib/rider-preproduction";
import "./team-preproduction.css";

type Props = {
  value?: RiderPreproduction;
  disabled: boolean;
  update: (fn: (value: RiderPreproduction) => RiderPreproduction) => void;
};
type Field = { name: string; label: string; type?: string; options?: string[]; max?: number; suggestions?: string[]; placeholder?: string };
const schedule: Field[] = [
  { name: "label", label: "일정 이름", placeholder: "예: 반입, 사운드체크" },
  { name: "date", label: "날짜", type: "date" },
  { name: "start", label: "시작", type: "time" },
  { name: "end", label: "종료", type: "time" },
];
const crew: Field[] = [
  { name: "role", label: "담당" }, { name: "name", label: "이름" }, { name: "contact", label: "연락처" },
];
const suppliedFields = [
  ["request", "공연장 요청", "공연장 요청"], ["mic", "MIC / DI", "마이크 또는 DI"],
  ["monitorEquipment", "모니터 장비", "모니터 장비"],
  ["backline", "백라인", "요청 악기·백라인"], ["accessories", "스탠드·부속", "스탠드·액세서리"],
  ["power", "전원", "전원"],
] as const;
const materials: Field[] = [
  { name: "kind", label: "자료 이름", suggestions: materialKinds },
  { name: "status", label: "상태", options: materialStatuses },
  { name: "url", label: "자료 URL", max: 512 },
];

function RowEditor({ fields, rows, limit, disabled, addLabel, onChange, onRemove, onAdd, links = false }: {
  fields: Field[]; rows: (Record<string, string> & {id: string})[]; limit: number; disabled: boolean;
  addLabel: string; onChange: (id: string, key: string, value: string) => void; onRemove: (id: string) => void;
  onAdd: () => void; links?: boolean;
}) {
  return <div className="prep-rows">
    {rows.map((row, index) => {
      const href = links ? materialHref(row.url) : null;
      return <fieldset key={row.id} disabled={disabled}>
        <legend>{index + 1}. {row.part || row.role || row.label || row.kind || addLabel.replace(" 추가", "")}</legend>
        <div className="prep-fields">
          {fields.map(field => <label key={field.name}>{field.label}
            {field.options ? <select value={row[field.name]} onChange={event => onChange(row.id, field.name, event.target.value)}>
              {field.options.map(option => <option key={option}>{option}</option>)}
            </select> : <input type={field.type ?? "text"} inputMode={field.name === "url" ? "url" : undefined}
              placeholder={field.placeholder} list={field.suggestions ? `material-suggestions-${row.id}` : undefined}
              maxLength={field.max ?? 200} value={row[field.name]} onChange={event => onChange(row.id, field.name, event.target.value)} />}
          {field.suggestions && <datalist id={`material-suggestions-${row.id}`}>
              {field.suggestions.map(option => <option key={option} value={option} />)}
            </datalist>}
          </label>)}
        </div>
        {href && <a href={href} target="_blank" rel="noreferrer noopener">자료 열기 ↗</a>}
        {links && row.url && !href && <p role="status">https://로 시작하는 주소를 입력하세요.</p>}
        {!disabled && <button type="button" onClick={() => onRemove(row.id)} aria-label={`${index + 1}번 ${addLabel.replace(" 추가", "")} 삭제`}>삭제</button>}
      </fieldset>;
    })}
    {!disabled && <button type="button" disabled={rows.length >= limit} onClick={onAdd}>+ {addLabel}</button>}
    {disabled && rows.length === 0 && <p>등록된 자료가 없습니다.</p>}
  </div>;
}

export function TeamPreproduction({ value = emptyPreproduction(), disabled, update, hideIdentity = false }: Props & { hideIdentity?: boolean }) {
  const groups = {
    rehearsals: { title: "준비 일정", add: "일정 추가", fields: schedule, template: rehearsalTemplate },
    contacts: { title: "담당 엔지니어", add: "담당자 추가", fields: crew, template: contactTemplate },
    materials: { title: "참고 자료", add: "자료 추가", fields: materials, template: materialTemplate },
  };
  const headerFields = [
    { key: "productionName", label: "공연명" }, { key: "order", label: "공연 순번" },
    { key: "artist", label: "아티스트·팀" }, { key: "song", label: "곡명·세트 메모" },
    { key: "showStart", label: "공연 시작", type: "time" }, { key: "showEnd", label: "공연 종료", type: "time" },
  ] as const;

  return <section className="prep-editor rider-no-print">
    <details className="prep-main">
      <summary>공연 시간 · 준비 일정 · 담당자</summary>
      <fieldset disabled={disabled} className="prep-fields">
        {headerFields.filter(field => !hideIdentity || "type" in field).map(field => <label key={field.key}>{field.label}<input
          type={"type" in field ? field.type : "text"} maxLength={field.key === "order" ? 6 : 200}
          inputMode={field.key === "order" ? "numeric" : undefined}
          value={value[field.key]} onChange={event => {
            const text = event.target.value;
            update(current => ({ ...current, [field.key]: text }));
          }} /></label>)}
      </fieldset>
      {(Object.keys(groups) as (keyof typeof groups)[]).map(key => {
        const group = groups[key];
        return <details key={key}>
          <summary>{group.title} <small>{value[key].length}개</small></summary>
          {key === "contacts" && <p>필요한 현장 담당자의 역할과 연락처를 기록하세요.</p>}
          {key === "materials" && <p>링크는 초대된 회원에게만 보입니다. 연결된 파일의 접근 권한은 원본 서비스에서 관리하세요.</p>}
          <RowEditor fields={group.fields} rows={value[key]} limit={preproductionLimits[key]} links={key === "materials"} disabled={disabled}
            addLabel={group.add}
            onAdd={() => {
              const row = { id: crypto.randomUUID(), ...group.template };
              update(current => current[key].length < preproductionLimits[key] ? { ...current, [key]: [...current[key], row] } : current);
            }}
            onChange={(id, field, text) => update(current => ({ ...current, [key]: current[key].map(row => row.id === id ? { ...row, [field]: text } : row) }))}
            onRemove={id => update(current => ({ ...current, [key]: current[key].filter(row => row.id !== id) }))}
          />
        </details>;
      })}
      <label className="prep-note">셋업 변경·특이사항<textarea disabled={disabled} maxLength={1200} rows={3} value={value.setupNote}
        onChange={event => {
          const setupNote = event.target.value;
          update(current => ({ ...current, setupNote }));
        }} /></label>
    </details>
  </section>;
}

export function PerformerSetup({ value = emptyPreproduction(), disabled, update }: Props) {
  function change(id: string, key: keyof Performer, text: string) {
    update(current => ({
      ...current,
      performers: current.performers.map(row => row.id === id ? { ...row, [key]: text } : row),
    }));
  }

  const performers = value.performers;
  const printGroups = Array.from({ length: Math.ceil(performers.length / 6) }, (_, index) =>
    performers.slice(index * 6, index * 6 + 6));
  type Person = (typeof performers)[number];

  function table(people: Person[], printable: boolean, offset = 0) {
    function cells(key: keyof Performer, label: string) {
      return people.map((person, index) => {
        const isMonitor = key === "monitorEquipment";
        const text = isMonitor ? (person.monitorEquipment ?? performerMonitorEquipment(person)) : person[key] ?? "";
        const normalized = isMonitor ? monitorEquipmentName(text) : text;
        return <td key={person.id}>{printable ? normalized : <textarea
          rows={1} disabled={disabled} maxLength={isMonitor ? monitorEquipmentLimit : 200} value={text}
          placeholder={isMonitor && !disabled ? "모니터 스피커, 무선 인이어, P16 등" : undefined}
          onBlur={() => { if (normalized !== text && normalized.length <= monitorEquipmentLimit) change(person.id, key, normalized); }}
          aria-label={`${offset + index + 1}번 ${person.name || person.part || "연주자"} ${label}`}
          onChange={event => change(person.id, key, event.target.value)} />}</td>;
      });
    }

    return <table className="prep-gear-grid" style={printable ? undefined : { minWidth: `max(100%, ${78 + 134 * people.length}px)` }}>
      <colgroup><col className="prep-gear-group" /><col className="prep-gear-label" />{people.map(person => <col key={person.id} />)}</colgroup>
      <thead><tr>
        <th colSpan={2} className="prep-pinned" scope="col">구분</th>
        {people.map((person, index) => <th key={person.id} scope="col">
          {printable ? <><strong>{person.part}</strong> {person.name}</> : <div className="prep-person-heading">
            <input className="prep-part-name" aria-label={`${index + 1}번 파트`} placeholder="파트" disabled={disabled}
              maxLength={200} value={person.part} onChange={event => change(person.id, "part", event.target.value)} />
            <input aria-label={`${index + 1}번 연주자 이름`} placeholder="이름" disabled={disabled} maxLength={200}
              value={person.name} onChange={event => change(person.id, "name", event.target.value)} />
            {!disabled && <button type="button" aria-label={`${index + 1}번 ${person.name || person.part || "파트"} 삭제`}
              onClick={() => update(current => ({ ...current, performers: current.performers.filter(row => row.id !== person.id) }))}>×</button>}
          </div>}
        </th>)}
      </tr></thead>
      <tbody>
        <tr><th className="prep-pinned" colSpan={2} scope="row">지참</th>{cells("brings", "지참 장비")}</tr>
        {suppliedFields.map(([key, label, accessible], index) => <tr key={key}>
          {index === 0 && <th className="prep-pinned prep-provided" rowSpan={suppliedFields.length} scope="rowgroup">제공</th>}
          <th className="prep-pinned prep-supplied-label" scope="row" title={accessible}>{label}</th>{cells(key, accessible)}
        </tr>)}
        <tr><th className="prep-pinned" colSpan={2} scope="row" title="재생·클릭 출력">재생·클릭</th>{cells("mtr", "재생·클릭 출력")}</tr>
        <tr><th className="prep-pinned" colSpan={2} scope="row" title="특이사항">특이사항</th>{cells("note", "특이사항")}</tr>
      </tbody>
    </table>;
  }

  return <section id="rider-performers" className="prep-performers">
    <div className="prep-grid-heading"><h2>파트별 장비·요청사항</h2>
      {!disabled && <button type="button" className="rider-no-print" disabled={performers.length >= preproductionLimits.performers}
        onClick={() => {
          const row = { ...performerTemplate, id: crypto.randomUUID() };
          update(current => current.performers.length >= preproductionLimits.performers ? current :
            { ...current, performers: [...current.performers, row] });
        }}>+ 사람·파트 추가</button>}
    </div>
    {!performers.length && <p className="rider-no-print">사람이나 파트를 추가하면 장비와 요청사항을 표에 입력할 수 있습니다.</p>}
    {!!performers.length && <div className="prep-grid-scroll rider-no-print" tabIndex={0} role="region" aria-label="파트별 장비·요청사항 편집 표">
      {table(performers, false)}
    </div>}
    {printGroups.map((group, index) => <div className="prep-print" key={group[0].id}>{table(group, true, index * 6)}</div>)}
  </section>;
}
