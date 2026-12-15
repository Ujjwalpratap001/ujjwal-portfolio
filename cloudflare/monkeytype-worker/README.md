# Monkeytype Live Sync Worker

Cloudflare Worker source for the Monkeytype portfolio dashboard.

- Entry point: `src/index.js`
- Wrangler config: `wrangler.toml`
- D1 schema: `schema.sql`
- D1 binding: `DB` → `monkeytype-live`

Secrets are managed in the Cloudflare Worker settings and must never be committed:
- `MONKEYTYPE_APEKEY`
- `INGEST_TOKEN`

After Git integration is connected, changes under this folder deploy to the production Worker.
