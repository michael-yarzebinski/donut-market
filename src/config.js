import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const defaults = {
  pollMinutes: 5,
  cooldownMinutes: 60,
  discordWebhookUrl: "",
};

const itemDefaults = {
  itemQuery: "bone block",
  itemName: "bone_block",
  supply: [{ enabled: true, severity: "high", unitsListedBelow: 4000 }],
  volume: [{ enabled: true, severity: "high", volumePerDayAbove: 400000000 }],
  basePrice: [
    { enabled: true, severity: "high", stackPriceAbove: 150000 },
    { enabled: true, severity: "critical", stackPriceAbove: 500000 },
  ],
  averagePrice: [{ enabled: true, severity: "high", period: "7d", aboveAveragePercent: 20 }],
};

export function loadConfig(root) {
  const file = readJson(resolve(root, "config.json"));
  const alertFile = readJson(resolve(root, "alerts.json"));
  const envWebhook = process.env.DISCORD_WEBHOOK_URL ?? "";
  const items = Array.isArray(alertFile.items) && alertFile.items.length > 0
    ? alertFile.items.map(normalizeItem)
    : [normalizeItem(itemDefaults)];
  return {
    ...defaults,
    ...file,
    items,
    discordWebhookUrl: envWebhook || file.discordWebhookUrl || "",
  };
}

function normalizeItem(item) {
  return {
    itemQuery: item.itemQuery ?? itemDefaults.itemQuery,
    itemName: item.itemName ?? itemDefaults.itemName,
    alerts: {
      supply: normalizeRules(item.supply, itemDefaults.supply),
      volume: normalizeRules(item.volume, itemDefaults.volume),
      basePrice: normalizeRules(item.basePrice, itemDefaults.basePrice),
      averagePrice: normalizeRules(item.averagePrice, itemDefaults.averagePrice),
    },
  };
}

function normalizeRules(value, fallback) {
  const list = Array.isArray(value) ? value : value ? [value] : fallback;
  return list.map((rule, index) => ({
    enabled: true,
    severity: "high",
    ...(fallback[index] ?? fallback[0] ?? {}),
    ...rule,
  }));
}

function readJson(path) {
  if (!existsSync(path)) return {};
  return JSON.parse(readFileSync(path, "utf8"));
}
