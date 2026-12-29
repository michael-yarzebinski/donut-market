export async function postDiscord(webhookUrl, { title, description, url, color }) {
  if (!webhookUrl) {
    throw new Error("Set discordWebhookUrl in config.json or DISCORD_WEBHOOK_URL.");
  }
  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      username: "Donut market",
      embeds: [
        {
          title,
          description,
          url,
          color: color ?? 0x3d7eff,
          footer: { text: "Prices from donut.auction" },
        },
      ],
    }),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Discord webhook failed: ${response.status} ${text}`);
  }
}
