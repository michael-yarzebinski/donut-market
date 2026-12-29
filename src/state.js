import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

export function openState(root) {
  const path = resolve(root, "data", "alert-state.json");
  mkdirSync(dirname(path), { recursive: true });

  function read() {
    if (!existsSync(path)) return {};
    return JSON.parse(readFileSync(path, "utf8"));
  }

  function write(state) {
    writeFileSync(path, `${JSON.stringify(state, null, 2)}\n`, "utf8");
  }

  return {
    wasActive(alertKey) {
      return read()[alertKey]?.active === true;
    },
    recentlySent(alertKey, cooldownMinutes) {
      const sentAt = read()[alertKey]?.sentAt;
      if (!sentAt) return false;
      return Date.now() - Date.parse(sentAt) < cooldownMinutes * 60_000;
    },
    setActive(alertKey, active) {
      const state = read();
      state[alertKey] = { ...(state[alertKey] ?? {}), active };
      write(state);
    },
    markSent(alertKey, sentAt) {
      const state = read();
      state[alertKey] = { ...(state[alertKey] ?? {}), active: true, sentAt };
      write(state);
    },
  };
}
