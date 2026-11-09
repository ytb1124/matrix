import { eventTypes, formatServicePrice, serviceCategoryLabel, serviceModes, serviceSummary, taxTypes, type EngineerService } from "@/lib/engineer-services";

export function EngineerServiceCards({ services }: { services: EngineerService[] }) {
  const groups = new Map<string, EngineerService[]>();
  services.forEach((service) => {
    const label = serviceCategoryLabel(service);
    groups.set(label, [...(groups.get(label) ?? []), service]);
  });
  return <div className="es-groups">{[...groups].map(([label, items], index) => <section className="es-group" key={label} aria-labelledby={`es-group-${index}`}>
    <h3 id={`es-group-${index}`} className={items.length === 1 && items[0].title.trim() === label ? "sr-only" : undefined}>{label}</h3>
    <div className="es-cards">{items.map((service) => <article className="es-card" key={service.id}>
      <div className="es-card-meta"><span>{serviceModes[service.mode]}</span></div>
      <header><h4>{service.title}</h4><strong className="es-price">{formatServicePrice(service)}</strong></header>
      {service.eventTypes.length > 0 && <div className="es-events">{service.eventTypes.map((key) => <span key={key}>{eventTypes[key]}</span>)}</div>}
      {serviceSummary(service) && <p className="es-included">{serviceSummary(service)}</p>}
      {service.scope && <p className="es-scope">{service.scope}</p>}
      <div className="es-additional"><h5>추가 비용 · 포함 조건</h5>
        {service.addons.length > 0 ? <dl className="es-rates">{service.addons.map((addon) => <div key={addon.id}><dt>{addon.label}{addon.note && <small>{addon.note}</small>}</dt><dd>{formatServicePrice(addon)}</dd></div>)}</dl> : <p className="es-no-addons">추가 비용 조건 미등록 · 의뢰 전 확인해 주세요.</p>}
      </div>
      <footer><span>{taxTypes[service.tax]}</span>{service.requirements && <details><summary>의뢰 전 확인 사항</summary><p>{service.requirements}</p></details>}</footer>
    </article>)}</div>
  </section>)}</div>;
}
