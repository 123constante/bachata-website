// Home feed stamp column: "updated" view vs "distance" view, remembered on this device.
// One shared store so every (memoised) row swaps together. Storage failures are non-fatal.
import { useSyncExternalStore } from "react";

const KEY = "home_stamp_distance";
const listeners = new Set<() => void>();
let current: boolean | null = null;

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

function snapshot(): boolean {
  if (current === null) current = read();
  return current;
}

function emit() {
  listeners.forEach((l) => l());
}

export function toggleStampDistance(): void {
  const next = !snapshot();
  current = next;
  try {
    localStorage.setItem(KEY, next ? "1" : "0");
  } catch {
    /* private mode / blocked: the choice still holds until reload */
  }
  emit();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function useStampDistance(): boolean {
  return useSyncExternalStore(subscribe, snapshot, () => false);
}

export function resetStampModeForTest(): void {
  current = null;
  emit();
}
