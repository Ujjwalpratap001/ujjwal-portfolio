# Monkeytype Live Dashboard setup

The portfolio is a static Vite site hosted on GitHub Pages. A private Monkeytype ApeKey must not be put in the browser bundle, so live API requests go through a Cloudflare Worker and D1 database.

The frontend is prepared to use the Worker URL from the public build variable VITE_MONKEYTYPE_API_URL. The Worker keeps the ApeKey and the companion-ingest token as server secrets.

## What is tracked

- Words typed: words completed by entering a space, plus the final in-progress word when the test ends. If a word is erased across a space and typed again, that completed entry is counted again.
- Letters typed: each A–Z key entry, including letters later removed with Backspace.
- Key presses: printable character keys, Space and Backspace. Modifier-only keys and navigation shortcuts are excluded.
- Only aggregate counters, a random test ID and a timestamp are sent. The script never reads, stores or uploads the text entered into Monkeytype.
- These three metrics start from the companion's first successfully synced test. They are not lifetime totals and are labelled with their tracking start date.

Monkeytype's official API provides completed tests, typing time, activity by day and the latest saved result. It does not provide a reliable lifetime ledger of all physical keydown events, so older letters and key presses are not reconstructed.

## 1. Create the Cloudflare D1 database

Install Node.js, then from the repository root:

    npx wrangler login
    npx wrangler d1 create monkeytype-live

Cloudflare prints a database ID. Copy it into cloudflare/monkeytype-worker/wrangler.toml, replacing PASTE_YOUR_D1_DATABASE_ID_HERE.

Create the tables:

    npx wrangler d1 execute monkeytype-live --remote --file=cloudflare/monkeytype-worker/schema.sql --config=cloudflare/monkeytype-worker/wrangler.toml

## 2. Create the Worker and add secrets

Create an ApeKey from your Monkeytype account settings. Give it the API permissions needed for user stats, your profile/activity and your latest result.

Create a long random ingest token. It is separate from the ApeKey and is used only by your personal browser companion.

From the Worker directory:

    cd cloudflare/monkeytype-worker
    npx wrangler secret put MONKEYTYPE_APEKEY
    npx wrangler secret put INGEST_TOKEN
    npx wrangler deploy

Paste each secret only into the Wrangler prompt. Do not put either value in src/, .env, GitHub variables, or a committed file.

The deployed Worker URL will look like https://monkeytype-live-sync.<your-account>.workers.dev.

## 3. Connect GitHub Pages to the Worker

In the GitHub repository, open Settings → Secrets and variables → Actions → Variables and create:

- Name: MONKEYTYPE_API_URL
- Value: the base Worker URL, for example https://monkeytype-live-sync.example.workers.dev

This is a public endpoint URL, not a secret. The GitHub Pages workflow injects it as VITE_MONKEYTYPE_API_URL at build time. Re-run the workflow or push a new commit after adding the variable.

Open the portfolio once after deployment. The Worker stores a daily activity baseline before the companion starts adding local counts, which helps reconcile the heatmap without double-counting results already reflected by Monkeytype.

## 4. Install the Monkeytype companion

1. Install the Tampermonkey browser extension.
2. Open public/userscripts/monkeytype-live-sync.user.js from this repository.
3. Create a new Tampermonkey script and paste the file contents.
4. In the local Tampermonkey copy only, replace:
   - https://YOUR-WORKER.workers.dev with your Worker URL.
   - PASTE_YOUR_INGEST_TOKEN_HERE with the exact INGEST_TOKEN value you entered into Wrangler.
5. Save the script and reload Monkeytype.

Do not paste your configured token into GitHub or commit the modified Tampermonkey script. The committed repository file intentionally contains placeholders.

When a test result screen appears, the companion sends one aggregate record. The D1 primary key makes duplicate submissions idempotent. The portfolio polls the Worker for its stored counters every 15 seconds; Monkeytype's API-backed stats and latest result are cached at the Worker for 120 seconds to stay below API limits.

## 5. Test the integration

- Open the portfolio and verify the status changes from SNAPSHOT to CONNECTED.
- Complete one Monkeytype test and wait for its result screen.
- Within the next portfolio refresh, Words typed, Letters typed, Key presses and the day's heatmap count should increase.
- Refreshing the portfolio repeatedly must not change the totals.
- Check the Worker's health route at /health.

## Troubleshooting

- MONKEYTYPE_APEKEY is not configured: add the ApeKey using npx wrangler secret put MONKEYTYPE_APEKEY.
- Profile unavailable: the API profile operation can be disabled by Monkeytype configuration. The Worker falls back to /users/currentTestActivity for the heatmap and still uses the stats/latest-result endpoints where allowed.
- Companion token error: make sure the local Tampermonkey token matches INGEST_TOKEN exactly.
- No test submitted: confirm Tampermonkey is enabled on monkeytype.com and the script is configured with the deployed Worker URL.
- A result is missing from the API: Monkeytype's result endpoint reports the latest saved result; the companion counters still reflect the actual key events it observed.

## Data and privacy notes

The Worker accepts ingestion only from https://monkeytype.com and https://www.monkeytype.com, requires the private ingest token, validates count ranges and deduplicates by test ID. D1 stores only per-test aggregate values and dates; it does not store typed text.

The public dashboard endpoint exposes only the profile summary, latest test fields, activity counts and aggregate tracked totals. Do not expose your ApeKey or ingest token in the frontend.
