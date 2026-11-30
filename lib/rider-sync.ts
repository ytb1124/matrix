import { mergeRider, riderValuesEqual } from "./rider-merge.ts";
import type { RiderDocument } from "./technical-rider";

export type PlotMetadata = { hasPlot: boolean; plotRevision: number };
export type RiderSnapshot = PlotMetadata & {
  id: string;
  document: RiderDocument;
  role: "owner" | "editor" | "viewer";
  revision: number;
};
export type RiderEditorState = {
  base: RiderSnapshot;
  draft: RiderDocument;
  conflict?: RiderSnapshot;
};

export function withDraft(base: RiderSnapshot, draft = base.document): RiderEditorState {
  return { base, draft: riderValuesEqual(base.document, draft) ? base.document : draft };
}

export function reconcileRider(previous: RiderEditorState | null, received: RiderSnapshot): RiderEditorState {
  if (!previous) return withDraft(received);

  const base = previous.base;
  // An attachment update can finish while this request is in flight.
  const incoming = base.plotRevision > received.plotRevision
    ? { ...received, plotRevision: base.plotRevision, hasPlot: base.hasPlot }
    : received;
  const observed = previous.conflict ?? base;
  if (incoming.revision === observed.revision && incoming.role === observed.role
    && incoming.plotRevision === observed.plotRevision && incoming.hasPlot === observed.hasPlot) return previous;
  if (incoming.role === "viewer" || previous.draft === base.document) return withDraft(incoming);

  if (incoming.revision === base.revision && !previous.conflict) {
    return { ...previous, base: { ...incoming, document: base.document } };
  }

  const merged = mergeRider(base.document, previous.draft, incoming.document);
  return merged.conflicts ? { ...previous, conflict: incoming } : withDraft(incoming, merged.document);
}
