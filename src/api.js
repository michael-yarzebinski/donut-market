const API = "https://api.donut.auction";

export async function fetchQuote(item) {
  const url = `${API}/v2/items/search?q=${encodeURIComponent(item.itemQuery)}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`donut.auction search failed: ${response.status}`);
  }
  const body = await response.json();
  const match = body.items?.find((row) => row.item?.itemName === item.itemName);
  if (!match) {
    throw new Error(`donut.auction did not return ${item.itemName}`);
  }
  return normalize(match);
}

export async function fetchStackAverage(itemId, period = "7d") {
  const url = `${API}/v2/items/${itemId}/history?period=${encodeURIComponent(period)}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`donut.auction history failed: ${response.status}`);
  }
  const body = await response.json();
  const prices = (body.stack ?? []).filter(
    (value) => typeof value === "number" && Number.isFinite(value),
  );
  if (prices.length === 0) {
    return { period, average: null, samples: 0, interval: body.interval ?? null };
  }
  const average = prices.reduce((sum, value) => sum + value, 0) / prices.length;
  return {
    period,
    average,
    samples: prices.length,
    interval: body.interval ?? null,
  };
}

function normalize(row) {
  const price = row.price ?? {};
  const stack = price.stack ?? {};
  return {
    id: row.item.id,
    itemName: row.item.itemName,
    name: row.item.name,
    observedAt: price.observedAt ?? new Date().toISOString(),
    stackPrice: numberOrNull(stack.price),
    listings: numberOrNull(stack.listings ?? price.listings),
    unitsListed: numberOrNull(price.unitsListed),
    salesPerDay: numberOrNull(stack.salesPerDay ?? price.salesPerDay),
    volumePerDay: numberOrNull(price.volumePerDay),
    change24h: numberOrNull(price.change24h),
  };
}

function numberOrNull(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
