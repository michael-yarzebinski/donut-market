const SEVERITY_RANK = {
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

export function evaluate(quote, averages, item) {
  const rules = item.alerts;
  const label = quote.name ?? item.itemName;
  const states = [];

  for (const rule of rules.supply) {
    if (!rule.enabled) continue;
    states.push(ruleState({
      item,
      category: "supply",
      rule,
      threshold: rule.unitsListedBelow,
      active: below(quote.unitsListed, rule.unitsListedBelow),
      title: `${label} stack supply is thin`,
      detail: `${formatCount(quote.unitsListed)} ${label.toLowerCase()}s are listed, at or under ${formatCount(rule.unitsListedBelow)}.`,
      quote,
    }));
  }

  for (const rule of rules.volume) {
    if (!rule.enabled) continue;
    states.push(ruleState({
      item,
      category: "volume",
      rule,
      threshold: rule.volumePerDayAbove,
      active: above(quote.volumePerDay, rule.volumePerDayAbove),
      title: `${label} stack volume is high`,
      detail: `Estimated auction volume is ${money(quote.volumePerDay)} per day, at or over ${money(rule.volumePerDayAbove)}.`,
      quote,
    }));
  }

  for (const rule of rules.basePrice) {
    if (!rule.enabled) continue;
    const critical = rule.severity === "critical";
    states.push(ruleState({
      item,
      category: "basePrice",
      rule,
      threshold: rule.stackPriceAbove,
      active: above(quote.stackPrice, rule.stackPriceAbove),
      title: critical
        ? `${label} stack price is at the offload line`
        : `${label} stack price is high`,
      detail: critical
        ? `A stack of 64 is ${money(quote.stackPrice)}, at or over ${money(rule.stackPriceAbove)}. Offload immediately.`
        : `A stack of 64 is ${money(quote.stackPrice)}, at or over ${money(rule.stackPriceAbove)}.`,
      quote,
    }));
  }

  for (const rule of rules.averagePrice) {
    if (!rule.enabled) continue;
    const average = averages[rule.period];
    const premium = quote.stackPrice != null && average?.average > 0
      ? ((quote.stackPrice - average.average) / average.average) * 100
      : null;
    states.push(ruleState({
      item,
      category: "averagePrice",
      rule,
      threshold: `${rule.period}:${rule.aboveAveragePercent}`,
      active: premium != null && premium >= rule.aboveAveragePercent,
      title: `${label} stack price is above the ${rule.period} average`,
      detail: premium == null
        ? `The ${rule.period} average is unavailable.`
        : `A stack of 64 is ${money(quote.stackPrice)}, ${premium.toFixed(1)}% above the ${rule.period} average of ${money(average.average)}. Alert line is ${rule.aboveAveragePercent}%.`,
      quote,
    }));
  }

  return { states, summary: summarize(quote, averages, item) };
}

export function crossingsToSend(states, store) {
  const crossed = states.filter((rule) => rule.active && !store.wasActive(rule.key));
  const byCategory = new Map();
  for (const rule of crossed) {
    const current = byCategory.get(rule.category);
    if (!current || severityRank(rule.severity) > severityRank(current.severity)) {
      byCategory.set(rule.category, rule);
    }
  }
  return [...byCategory.values()];
}

function ruleState({ item, category, rule, threshold, active, title, detail, quote }) {
  const severity = rule.severity ?? "high";
  return {
    key: `${item.itemName}:${category}:${severity}:${threshold}`,
    category,
    severity,
    active,
    title: `[${severity.toUpperCase()}] ${title}`,
    detail,
    url: itemUrl(quote.id),
  };
}

export function summarize(quote, averages, item) {
  const label = quote.name ?? item.itemName;
  const lines = [
    `${label} stacks: ${money(quote.stackPrice)} for 64, ${signed(quote.change24h)} in 24h.`,
    `Stack listings: ${formatCount(quote.listings)}. Units listed: ${formatCount(quote.unitsListed)}.`,
    `Est. stack sales: ${formatCount(quote.salesPerDay)} / day. Est. volume: ${money(quote.volumePerDay)} / day.`,
  ];
  const periods = [...new Set(
    item.alerts.averagePrice.filter((rule) => rule.enabled).map((rule) => rule.period),
  )];
  for (const period of periods) {
    const average = averages[period];
    if (average?.average == null) continue;
    const premium = quote.stackPrice == null
      ? null
      : ((quote.stackPrice - average.average) / average.average) * 100;
    lines.push(
      `${period} stack average: ${money(average.average)} from ${average.samples} samples` +
        (premium == null ? "." : ` (${signed(premium)} vs average).`),
    );
  }
  lines.push(`Prices from donut.auction: ${itemUrl(quote.id)}`);
  return lines.join("\n");
}

export function itemUrl(id) {
  return `https://donut.auction/item/${id}`;
}

export function severityColor(severity) {
  switch (severity) {
    case "low":
      return 0x95a5a6;
    case "medium":
      return 0xf1c40f;
    case "critical":
      return 0xe74c3c;
    default:
      return 0xe67e22;
  }
}

function severityRank(severity) {
  return SEVERITY_RANK[severity] ?? SEVERITY_RANK.high;
}

function above(value, threshold) {
  return value != null && threshold != null && value >= threshold;
}

function below(value, threshold) {
  return value != null && threshold != null && value <= threshold;
}

function money(value) {
  if (value == null || !Number.isFinite(value)) return "n/a";
  const abs = Math.abs(value);
  const digits = abs >= 1000 ? 0 : abs >= 100 ? 0 : 2;
  return `$${value.toLocaleString("en-US", { maximumFractionDigits: digits })}`;
}

function formatCount(value) {
  if (value == null || !Number.isFinite(value)) return "n/a";
  return Math.round(value).toLocaleString("en-US");
}

function signed(value) {
  if (value == null || !Number.isFinite(value)) return "n/a";
  const rounded = value.toFixed(1);
  return `${value >= 0 ? "+" : ""}${rounded}%`;
}
