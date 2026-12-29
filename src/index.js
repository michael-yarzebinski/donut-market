import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { loadConfig } from "./config.js";
import { fetchQuote, fetchStackAverage } from "./api.js";
import { openState } from "./state.js";
import { crossingsToSend, evaluate, itemUrl, severityColor } from "./alerts.js";
import { postDiscord } from "./discord.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = new Set(process.argv.slice(2));
const config = loadConfig(root);

if (args.has("--test-discord")) {
  await postDiscord(config.discordWebhookUrl, {
    title: "Donut market watcher is connected",
    description: "Test message. Stack alerts will land in this channel.",
    url: "https://donut.auction",
  });
  console.log("Sent a test message to Discord.");
  process.exit(0);
}

const store = openState(root);
let stopped = false;
process.on("SIGINT", () => {
  stopped = true;
});

await tick();
if (!args.has("--once")) {
  const waitMs = Math.max(1, config.pollMinutes) * 60_000;
  while (!stopped) {
    await sleep(waitMs);
    if (stopped) break;
    await tick();
  }
}

async function tick() {
  console.log(`\n${new Date().toISOString()}`);
  for (const item of config.items) {
    await checkItem(item);
  }
}

async function checkItem(item) {
  const quote = await fetchQuote(item);
  const averages = await fetchAverages(quote.id, item);
  const { states, summary } = evaluate(quote, averages, item);
  console.log(summary);

  const toSend = crossingsToSend(states, store);
  const sendKeys = new Set(toSend.map((rule) => rule.key));

  for (const rule of toSend) {
    if (store.recentlySent(rule.key, config.cooldownMinutes)) {
      console.log(`Crossover held by cooldown: ${rule.key}`);
      continue;
    }
    const description = `${rule.detail}\n\n${summary}`;
    if (!config.discordWebhookUrl) {
      console.log(`Alert ready, no webhook configured: ${rule.title}`);
      continue;
    }
    await postDiscord(config.discordWebhookUrl, {
      title: rule.title,
      description,
      url: rule.url ?? itemUrl(quote.id),
      color: severityColor(rule.severity),
    });
    store.markSent(rule.key, new Date().toISOString());
    console.log(`Sent Discord alert: ${rule.title}`);
  }

  for (const rule of states) {
    if (sendKeys.has(rule.key) && rule.active && !store.wasActive(rule.key)) {
      if (!config.discordWebhookUrl) {
        store.setActive(rule.key, true);
      }
      continue;
    }
    store.setActive(rule.key, rule.active);
    if (rule.active) {
      console.log(`Already over the line: ${rule.key}`);
    }
  }
}

async function fetchAverages(itemId, item) {
  const periods = [...new Set(
    item.alerts.averagePrice.filter((rule) => rule.enabled).map((rule) => rule.period),
  )];
  const averages = {};
  for (const period of periods) {
    averages[period] = await fetchStackAverage(itemId, period);
  }
  return averages;
}

function sleep(ms) {
  return new Promise((resolveSleep) => {
    const timer = setTimeout(resolveSleep, ms);
    const stop = () => {
      clearTimeout(timer);
      resolveSleep();
    };
    process.once("SIGINT", stop);
  });
}
