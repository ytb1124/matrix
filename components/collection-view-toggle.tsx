"use client";

import { useSyncExternalStore } from "react";
import { Grid2X2, List } from "lucide-react";
import { createBrowserPreference } from "@/lib/browser-preference";

export type CollectionLayout = "list" | "grid";

const layoutPreference = createBrowserPreference<CollectionLayout>("matrix:collection-layout", "grid", ["list", "grid"]);

export function CollectionViewToggle({ layout, onChange }: {
  layout?: CollectionLayout;
  onChange?: (layout: CollectionLayout) => void;
}) {
  const savedLayout = useSyncExternalStore(layoutPreference.subscribe, layoutPreference.getSnapshot, layoutPreference.getServerSnapshot);
  const selected = layout ?? savedLayout;

  function changeLayout(nextLayout: CollectionLayout) {
    layoutPreference.set(nextLayout);
    onChange?.(nextLayout);
  }

  return (
    <div className="collection-view-toggle" role="group" aria-label="보기 방식" data-layout={selected}>
      <button type="button" aria-pressed={selected === "list"} onClick={() => changeLayout("list")}>
        <List aria-hidden="true" />목록보기
      </button>
      <button type="button" aria-pressed={selected === "grid"} onClick={() => changeLayout("grid")}>
        <Grid2X2 aria-hidden="true" />모아보기
      </button>
    </div>
  );
}
