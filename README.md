# donut-market

Watches Donut SMP stack prices from [donut.auction](https://donut.auction) and posts a Discord message when a configured sell signal hits.

The watcher checks every few minutes and alerts on stack data only:

- **Supply**: units listed at or under your line
- **Volume**: estimated daily auction volume at or over your line
- **Base price**: stack price at or over your line
- **Average price**: current stack price is at least your chosen percent above the 7-day stack average from donut.auction

Each category can have more than one rule, and each rule has a `severity`: `low`, `medium`, `high`, or `critical`. Discord titles include the severity, and critical base-price alerts say to offload immediately.

Alerts use crossover behavior. Discord is notified when a rule first goes over its line. While the price stays over that line, the same rule stays quiet. After the value falls back under the line, the next crossover can alert again. If several severities in the same category cross in one check, only the highest severity is sent.

Prices are in-game money. Auction prices already include the 2% listing tax. Sales and volume are estimates from donut.auction. History comes from the donut.auction history endpoint, not a local file.

## Setup

1. In Discord, open the channel, then **Integrations → Webhooks → New Webhook**, and copy the webhook URL.
2. Copy `config.example.json` to `config.json`.
3. Paste the webhook URL into `discordWebhookUrl`, or set `DISCORD_WEBHOOK_URL` in the environment.
4. Adjust `alerts.json`. Each entry in `items` is one watched item. Each category is a list of rules. Set `"enabled": false` to turn one rule off.
   - `itemQuery`: `bone block`
   - `itemName`: `bone_block`
   - `supply[].unitsListedBelow`: 4000
   - `volume[].volumePerDayAbove`: 400000000
   - `basePrice[].stackPriceAbove`: 150000 (`high`) and 500000 (`critical`)
   - `averagePrice[].period`: `7d`
   - `averagePrice[].aboveAveragePercent`: 20

`config.json` stays local because it holds the webhook. `alerts.json` can be committed.

## Run

```powershell
copy config.example.json config.json
npm run test-discord
npm run once
npm start
```

`npm run once` fetches one stack snapshot, prints the current market, and sends any alerts that just crossed a line. `npm start` keeps polling. `cooldownMinutes` only blocks a recross of the same rule during that window.

Leave the window open, or run `npm start` from a terminal that stays up. This does not install itself as a Windows service.

## GitHub Actions

The public repo can run the same one-shot check every 5 minutes, and also when `master` is pushed.

1. Push this project to `https://github.com/michael-yarzebinski/donut-market`.
2. In the repo, open **Settings → Secrets and variables → Actions** and add `DISCORD_WEBHOOK_URL`.
3. Open **Actions**, enable workflows if asked, and run **Watch Donut market** once by hand.

The workflow reads `alerts.json`, uses the webhook secret, and stores which rules are currently over their line in the Actions cache. Scheduled runs can start a few minutes late. GitHub turns the schedule off after 60 days with no repo activity.
