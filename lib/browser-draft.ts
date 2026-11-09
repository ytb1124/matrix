/** Browser-only backups. Never publish these values to the database. */
const prefix = "matrix:draft:v1:";

export function draftKey(project: string, owner: string, kind: string, id: string) {
  return prefix + [project, owner, kind, id].map(encodeURIComponent).join(":");
}

function matchesShape(value: unknown, fallback: unknown): boolean {
  if (fallback === null) return value === null || typeof value === "string" || typeof value === "number";
  if (Array.isArray(fallback)) return Array.isArray(value);
  if (typeof fallback === "object") {
    return value !== null && typeof value === "object" && !Array.isArray(value)
      && Object.entries(fallback as Record<string, unknown>).every(([key, item]) =>
        Object.hasOwn(value, key) && matchesShape((value as Record<string, unknown>)[key], item));
  }
  return typeof value === typeof fallback;
}

export function readDraft<T>(storage: Pick<Storage, "getItem">, key: string, fallback: T): { value: T; restored: boolean } {
  const raw = storage.getItem(key);
  if (!raw) return { value: fallback, restored: false };
  try {
    const parsed = JSON.parse(raw);
    if (parsed.version === 1 && matchesShape(parsed.value, fallback)) return { value: parsed.value as T, restored: true };
  } catch { /* An invalid backup must not prevent the form from opening. */ }
  return { value: fallback, restored: false };
}

export function writeDraft(storage: Pick<Storage, "setItem">, key: string, value: unknown) {
  storage.setItem(key, JSON.stringify({ version: 1, value }));
}

/** Warn before a full navigation/close; never initiate a refresh ourselves. */
export function protectUnsavedDraft(
  target: Pick<Window, "addEventListener" | "removeEventListener">,
  isDirty: () => boolean,
) {
  const beforeUnload = (event: BeforeUnloadEvent) => {
    if (!isDirty()) return;
    event.preventDefault();
    event.returnValue = "";
  };
  target.addEventListener("beforeunload", beforeUnload);
  return () => target.removeEventListener("beforeunload", beforeUnload);
}
