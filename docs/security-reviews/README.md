# Security reviews

The technical record of the security review made for every release of the ICJIA File Accessibility Audit, since v1.18.0. Each entry says what the review of that release looked at, what it found beside the fix that closed it, the result of the dependency scan run for that release, and the test count.

- **In plain language, on the site:** [audit.icjia.app/security](https://audit.icjia.app/security), where the security reviews and fixes are listed first.
- **The security reviews and fixes only, with links into these files:** [README § Security](../../README.md#security-reviews-and-fixes).

## Files

One file for every 20 minor versions, newest first. Inside a file the newest entry is first.

<!-- security-files:start -->
- [v1.200 to v1.219](v1.200-v1.219.md) — 13 entries, v1.209.1 down to v1.200.0
- [v1.180 to v1.199](v1.180-v1.199.md) — 47 entries, v1.199.4 down to v1.180.0
- [v1.160 to v1.179](v1.160-v1.179.md) — 47 entries, v1.179.0 down to v1.160.0
- [v1.140 to v1.159](v1.140-v1.159.md) — 37 entries, v1.159.0 down to v1.140.0
- [v1.120 to v1.139](v1.120-v1.139.md) — 23 entries, v1.139.2 down to v1.120.0
- [v1.100 to v1.119](v1.100-v1.119.md) — 21 entries, v1.119.0 down to v1.100.0
- [v1.80 to v1.99](v1.80-v1.99.md) — 31 entries, v1.99.1 down to v1.80.0
- [v1.60 to v1.79](v1.60-v1.79.md) — 37 entries, v1.79.0 down to v1.60.0
- [v1.40 to v1.59](v1.40-v1.59.md) — 35 entries, v1.59.2 down to v1.40.0
- [v1.20 to v1.39](v1.20-v1.39.md) — 47 entries, v1.39.3 down to v1.20.0
- [v1.0 to v1.19](v1.0-v1.19.md) — 4 entries, v1.19.0 down to v1.17.0
<!-- security-files:end -->

## Why these are not in the README

They were, until 2026-12-18. The README had reached 945 KB, and GitHub shows only about the first 512 KB of a README: 268 of the 325 entries could not be read there. The entries were moved here unchanged. `pnpm release` adds each new entry to the file for its version and starts a new file when a release begins a new span of 20 (`scripts/releaseLib.ts`).

## Entries written after the fact

Entries marked **(entry recorded 2026-08-08)** were reconstructed from that release's own changelog rather than written on the day. 29 releases — overwhelmingly small follow-up corrections — had been left out of this list while the change log and § 10 carried them; the backfill closed the gap and the test above prevents it reopening. The marker stays because a compliance record that quietly backdates itself is worth less than one that says which of its entries were written after the fact.
