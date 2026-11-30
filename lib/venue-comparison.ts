export function readComparisonSelection(value: string | undefined, availableSlugs: readonly string[]): string[] {
  if (!value || value.length > 4000) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    const available = new Set(availableSlugs);
    return [...new Set(parsed.filter((slug): slug is string => typeof slug === "string" && available.has(slug)))].slice(0, 4);
  } catch {
    return [];
  }
}

export function comparisonSearchParams(filters: string, slugs: readonly string[], open: boolean): URLSearchParams {
  const params = new URLSearchParams(filters);
  params.delete("compare");
  params.delete("comparison");
  if (slugs.length) params.set("compare", JSON.stringify(slugs.slice(0, 4)));
  if (open && slugs.length >= 2) params.set("comparison", "true");
  return params;
}
