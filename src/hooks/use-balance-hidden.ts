import Storage from "expo-sqlite/kv-store";
import { useSyncExternalStore } from "react";

const KEY = "vouccom.balance-hidden";

/** Hidden unless the user chose to show it. */
function read(): boolean {
  try {
    return Storage.getItemSync(KEY) !== "false";
  } catch {
    return true;
  }
}

let hidden = read();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function setBalanceHidden(next: boolean) {
  hidden = next;
  try {
    Storage.setItemSync(KEY, String(next));
  } catch {
    // Still applies until the app restarts.
  }
  listeners.forEach((listener) => listener());
}

/** Whether the wallet balance is hidden, shared by every screen and remembered. */
export function useBalanceHidden() {
  const value = useSyncExternalStore(subscribe, () => hidden);
  return [value, setBalanceHidden] as const;
}
