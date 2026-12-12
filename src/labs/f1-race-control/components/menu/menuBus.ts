/** One open menu at a time. A newly opened menu asks the previous one to close. */
const listeners = new Set<(id: string | null) => void>();
let openId: string | null = null;

export function announceOpen(id: string) {
  openId = id;
  for (const listener of listeners) listener(id);
}

export function announceClose(id: string) {
  if (openId !== id) return;
  openId = null;
  for (const listener of listeners) listener(null);
}

export function subscribeOpen(listener: (id: string | null) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
