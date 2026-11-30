"use client";

import { useSyncExternalStore } from "react";
import { resourceCategories } from "@/lib/resource-sites";
import styles from "./resource-directory.module.css";

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function getDefaultCategory() {
  return resourceCategories[0].id;
}

function getCategory() {
  const id = window.location.hash.slice(1);
  return resourceCategories.find((category) => category.id === id)?.id ?? getDefaultCategory();
}

export function ResourceCategoryNav() {
  const selected = useSyncExternalStore(subscribe, getCategory, getDefaultCategory);

  return (
    <div className={`market-filter-bar ${styles.categoryBar}`}>
      <nav className={`market-filter-scroll ${styles.categoryNav}`} aria-label="추천 사이트 분류">
        {resourceCategories.map((category) => (
          <a href={`#${category.id}`} key={category.id} className="market-filter-more" aria-current={category.id === selected ? "location" : undefined}>
            <span>{category.title}</span>
            <small>{category.sites.length}</small>
          </a>
        ))}
      </nav>
    </div>
  );
}
