export function createBrowserPreference<Value extends string>(
  key: string,
  defaultValue: Value,
  values: readonly Value[],
) {
  const changeEvent = `${key}-changed`;
  let temporaryValue: Value | undefined;

  function getSnapshot(): Value {
    if (temporaryValue !== undefined) return temporaryValue;
    try {
      const stored = window.localStorage.getItem(key);
      return values.find((value) => value === stored) ?? defaultValue;
    } catch {
      return defaultValue;
    }
  }

  function subscribe(onChange: () => void) {
    const onStorage = (event: StorageEvent) => {
      if (event.key === key || event.key === null) onChange();
    };
    window.addEventListener(changeEvent, onChange);
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", onChange);
    return () => {
      window.removeEventListener(changeEvent, onChange);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", onChange);
    };
  }

  function set(value: Value) {
    try {
      window.localStorage.setItem(key, value);
      temporaryValue = undefined;
    } catch {
      temporaryValue = value;
    }
    window.dispatchEvent(new Event(changeEvent));
  }

  return { getSnapshot, getServerSnapshot: () => defaultValue, subscribe, set };
}
