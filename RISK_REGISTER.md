# AdmitIQ — Risk Register

| ID | Risk | Likelihood | Impact | Mitigation | Owner / status |
|---|---|---|---|---|---|
| R1 | Students act on inaccurate fees, eligibility or dates | High | High | Provenance + verification badges, academic year on time-sensitive data, "verify on official site" links, eligibility never "satisfied" on unverified rules | Engineering — mitigated in v2 |
| R2 | Production data loss during schema migration | Medium | Critical | Migrations reviewed, JSON backup script run first, migration preserves user tables and college IDs, tested on a local copy; applied only with owner approval | Owner approval required |
| R3 | Running the seed against production wipes users | High (legacy) | Critical | New seed refuses to delete users, refuses to run against a non-local DB without `ALLOW_REMOTE_SEED=1`, upserts instead of truncating | Mitigated |
| R4 | Dependency vulnerabilities (Next, next-auth) | Confirmed | High | Upgrade to patched versions; `npm audit` in CI | Mitigated |
| R5 | LLM fabricates colleges/facts | Medium | High | LLM never sees anything except retrieved records; cards rendered from DB not LLM text; answer validator rejects unknown college names and falls back to deterministic summary | Mitigated |
| R6 | LLM cost overrun / abuse | Medium | Medium | Off unless `ANTHROPIC_API_KEY` set; per-IP and per-user rate limits; short context; deterministic path for most intents | Mitigated; owner decides whether to enable |
| R7 | Student personal data exposure | Low | High | Minimal profile fields (no caste/category, no phone), server-side ownership checks on every user resource, account deletion, AI receives only the query + criteria (no identity) | Mitigated |
| R8 | Admin tooling reachable by students | Low | High | Role stored server-side, checked in middleware-free server guards on every admin route/API, audit log | Mitigated |
| R9 | Thin dataset (20 institutions) limits usefulness | Confirmed | High | Import pipeline + admin tools to grow data; honest empty states; documented data roadmap | Open — needs data work |
| R10 | Serverless + Neon connection limits | Medium | Medium | Use Neon pooled URL (`-pooler`) and `directUrl` for migrations | Mitigated in config |
| R11 | Rate limiting is approximate (fixed window in Postgres) | Low | Low | Acceptable at current scale; swap for Redis/Upstash if traffic grows | Accepted |
| R12 | Verified data goes stale | High over time | Medium | `verifiedAt` stored; records older than 12 months flagged "may be outdated" automatically; admin queue of stale records | Mitigated |
