# ComPrice Scraping Policy

ComPrice ingests data from public Indian government commodity-price portals to surface market intelligence to traders, procurement teams, and processors. We treat this scraping as a privilege, not a right. The rules below apply to **every** ingest job in this repo.

## Sources we scrape

| Source     | URL                                              | Method                                  | Schedule              |
|------------|--------------------------------------------------|-----------------------------------------|-----------------------|
| Agmarknet  | `data.gov.in` resource `9ef84268-…`              | Authenticated public API                | (TBD: cron)           |
| eNAM       | `enam.gov.in/web/dashboard/trade-data`           | Headless browser (Playwright)           | Once / day, 20:00 IST |
| KMV / ReMS | `krama.karnataka.gov.in/Reports/Main_rep`        | HTML POST + cheerio (State Level, cereals only — see lib/sources/kmv.ts) | Once / day, 19:00 IST |

## Hard rules

1. **No scraping in user request paths.** All scraping happens in cron-triggered ingest endpoints. The user-facing API only reads from Firestore. This is a non-negotiable architectural constraint, not just a politeness rule — partial failures must never block the UI.
2. **No more than once per day** per source for non-real-time data. Tighter cadence requires explicit approval and probably a partnership conversation.
3. **2-second minimum delay** between successive requests inside a single ingest run. eNAM scraping fans out one state per Cloud Run invocation to keep individual runs short and gentle.
4. **Always identify ourselves.** Set `User-Agent: ComPrice/1.0 (market-intelligence; ops@hoovu.com)` on every outbound request. Do not pretend to be a browser.
5. **Never bypass auth.** Every source above is publicly accessible. If any source adds a login wall, paywall, captcha, or `robots.txt` disallow, ingestion **stops** until we get explicit written permission. No workarounds.
6. **No proxy rotation to evade rate limits.** A residential proxy is allowed for *reliability* (some Indian gov portals block GCP egress IPs); it is not allowed to *circumvent* a rate limit the source has signalled. If we get a 429, we back off — we don't switch IPs and retry immediately.
7. **Comply with takedown requests immediately.** If the operator of any source asks us to stop, we stop the same business day, switch the source's gate to `false`, and follow up to discuss. We do not negotiate by continuing to scrape.

## Operational guardrails

- Each ingest job writes a `/ingest_runs/{runId}` doc with `started_at`, `completed_at`, `status`, `records_ingested`, `errors`, and `scope`. This is our audit trail.
- All ingest endpoints are gated by an `X-Ingest-Token` header matching `INGEST_SECRET_TOKEN`. Cloud Scheduler is the only allowed caller.
- All ingest scripts honour `ENAM_SCRAPING_ENABLED` / `KMV_SCRAPING_ENABLED` env flags. Set to `false` to kill ingestion without redeploying.
- Retries use exponential backoff (1s → 2s → 4s → give up). Never tight-loop on errors.
- We do not scrape anything outside of price + arrival + variety + market metadata. No personal data, no trader IDs, no internal session tokens. If a portal accidentally exposes such data, we filter it out at parse time and report the leak privately to the operator.

## Data attribution

Every record stored in `/prices` carries a `source` field. Any UI surface showing a price MUST credit the originating source visibly (badge or footer). The home page footer already says: *"Data sourced from Agmarknet (Govt. of India)"* — this expands as we add sources.

## Compliance contacts

If you are a portal operator and want us to stop or change behaviour, email **ops@hoovu.com**. Expect a response same business day.
