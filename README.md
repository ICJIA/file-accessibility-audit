![ICJIA File Accessibility Audit](apps/web/public/og-image.png)

# ICJIA File Accessibility Audit

[![Version](https://img.shields.io/badge/version-1.207.0-blue)](https://github.com/ICJIA/file-accessibility-audit/releases) [![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE) ![Tests](https://img.shields.io/badge/tests-7038%20passing-brightgreen) ![Node](https://img.shields.io/badge/node-%E2%89%A522-339933?logo=node.js&logoColor=white) ![Nuxt 4](https://img.shields.io/badge/Nuxt-4-00DC82?logo=nuxt&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white) ![Audits: WCAG 2.1 AA](https://img.shields.io/badge/audits-WCAG%202.1%20AA-blueviolet)

**Production URL:** https://audit.icjia.app | **Source:** https://github.com/ICJIA/file-accessibility-audit

A web tool that **audits** PDF, Word (.docx), PowerPoint (.pptx), and Excel (.xlsx) accessibility against [WCAG 2.1 AA](https://www.w3.org/WAI/WCAG21/quickref/) (the legal minimum under [IITAA 2.1 §E205.4](https://dhs.illinois.gov/accessibility/iitaa/iitaa-standards.html) and [ADA Title II](https://www.ada.gov/resources/2024-03-08-web-rule/)), and [Illinois IITAA 2.1](https://doit.illinois.gov/initiatives/accessibility.html) — all on infrastructure you control, with no AI and no per-document fees. WCAG 2.1 is the displayed standard; to display WCAG 2.2 instead set `WCAG_VERSION=2.2` and redeploy (API reverts on restart; web UI on rebuild).

## Contents

The live tool is at **[audit.icjia.app](https://audit.icjia.app)**; this README is the technical companion. Each line below jumps to a section.

**Overview**

- [What it does](#what-it-does)
- [Scoring rubric](#scoring-rubric)
  - [One score, and a separate conformance verdict](#one-score-and-a-separate-conformance-verdict)
  - [Categories & weights](#categories--weights) · [Grade scale](#grade-scale) · [Severity levels](#severity-levels) · [Reference standards](#reference-standards)
- [Best practices are extra credit only](#best-practices-are-extra-credit-only)
- [No accounts, no sign-in](#no-accounts-no-sign-in)

**Run it**

- [Quick Start](#quick-start) — [Prerequisites](#prerequisites) · [Install & run](#install--run) · [Utility scripts](#utility-scripts)
- [First-time install (Linux server)](#first-time-install-linux-server)
  - [What you need](#what-you-need) · steps [1](#step-1--system-packages) · [2](#step-2--nodejs-pnpm-and-pm2) · [3](#step-3--verapdf) · [4](#step-4--libraries-chromium-needs) · [5](#step-5--the-apps-user-and-its-settings) · [6](#step-6--download-the-app-and-make-it-yours) · [7](#step-7--install-the-libraries) · [8](#step-8--build) · [9](#step-9--start-it-and-keep-it-running) · [10](#step-10--nginx) · [11](#step-11--firewall-and-https) · [12](#step-12--nightly-backup) · [13](#step-13--check-that-everything-works)
  - [Updating later](#updating-later) · [If something is wrong](#if-something-is-wrong)
- [Configuration](#configuration)
- [Deployment](#deployment) — [Status & uptime monitoring](#status--uptime-monitoring)
- [If the maintainer is unavailable](docs/if-the-maintainer-is-unavailable.md) (one page, for someone who does not know the code)

**Using the site**

- [About menu and feedback](#about-menu-and-feedback)
- [Batch upload](#batch-upload)
- [Leaving the page mid-audit](#leaving-the-page-mid-audit)
- [Report views](#report-views) · [Before and after](#before-and-after) · [Sample report](#sample-report) · [Sharing a report](#sharing-a-report) · [Report exports](#report-exports)
- [Document metadata](#document-metadata) — [PDF](#pdf) · [Word](#word-docx) · [PowerPoint](#powerpoint-pptx) · [Excel](#excel-xlsx)

**APIs and automation**

- [Analyze from URL](#analyze-from-url) — [Using the API](#using-the-api) · [URL allowlist](#url-allowlist) · [SSRF protection](#ssrf-protection)
- [Fleet document auditing](#fleet-document-auditing) — [Request](#request) · [Response](#response-200-ok) · [Hash dedup](#hash-dedup-policy-a) · [Page audits](#companion-page-audits)
- [Bulk inventory scoring](#bulk-inventory-scoring)
- [API access & the fleet service token](#api-access--the-fleet-service-token) — [Machine-readable description](#machine-readable-description) · [Error responses](#error-responses) · [Request ids](#request-ids)
- [Activity export](#activity-export)
- [CLI tool](#cli-tool) — [The `audit` command](#the-audit-command) · [Batch publication audit](#batch-publication-audit-publist)
- [SEO](#seo) · [AI readiness](#ai-readiness)

**Project**

- [Project structure](#project-structure) · [Tech stack](#tech-stack)
- [Branding and white-labeling](#branding-and-white-labeling)
- [Design documents](#design-documents)
- [Tests](#tests) — [Accuracy gates](#accuracy-gates) · [Accessibility compliance](#accessibility-compliance-wcag-21-aa)

**Security and history**

- [Security](#security) — [Batch upload security](#batch-upload-security) · [Review history](#review-history) · [Security reviews and fixes](#security-reviews-and-fixes) · [Every entry, by version](docs/security-reviews/README.md)
- [Changelog](#changelog) · [License](#license)

![The home page in dark mode. A top bar carries a small blue globe and the site name, ICJIA ACCESSIBILITY AUDIT, with links to "Can I trust this?", What's New, Technical, Data policy and FAQs, an About menu, a theme switch and a green "audit server online" light. Below, a large blue block holds the labels "Document accessibility check" and "WCAG 2.1 A/AA", the headline "Check your PDF, Word, PowerPoint, and Excel files for accessibility" in very large white type, a short paragraph naming WCAG 2.1, ADA Title II and IITAA 2.1 as links, and links to a sample report and to "What about WCAG 2.2?". To its right is the upload box, outlined with a thick dashed white line, reading "Drop PDF, Word, PowerPoint, or Excel files here — or click to browse — up to 25 files, max 25 MB each".](docs/images/home.png)

![The "What This Tool Does" tiles lower on the home page (captured from production 2026-12-19, v1.199.3): nine tiles in three rows of three, each a heavy white rule, a very large figure or word, a short heading and a paragraph. First row: "9", Areas checked in each document; "Battle-tested", Thousands of real documents, built in many different ways, whose paragraph says ICJIA and other agencies have run the checker thousands of times on documents made in Word, PowerPoint, Excel, Acrobat, InDesign and Canva, and ends with the link "Why you can rely on it"; and "WCAG AA 2.1", The standard the law names. Second row: "0", Files kept; "$0", No AI, no outside services, no fees; and "100%", Open source. Third row: "13,205", Documents checked, a live count; "6,794", Self-checks before every release; and "325/325", Trap documents judged correctly.](docs/images/home-tiles.png)

![The top of the "Can I trust this?" page in the same look. Under the line "audit.icjia.app · built for Title II ADA · WCAG · Illinois IITAA", the headline reads "Built to be checked." in white and "See for yourself." in green, followed by "Every claim on this page can be verified without taking anyone's word for it — including ours." An amber-bordered stamp says every number below was counted on Dec 17, 2026. Four figures stand on heavy white rules: 13,184 documents checked for internal and external agencies (the same document checked again counts again), 334 of them in the last 30 days; 6,766 self-checks the software runs on itself before anything goes live, with a link "How it's tested"; 325 / 325 trap documents built to fool it, every one judged correctly, with a link "See all 325"; and 1,171 saved, dated, public changes over 41 weeks.](docs/images/trust-page.png)

## What it does

| | Feature | Detail |
|---|---------|--------|
| **9** | WCAG categories audited | Each document (PDF, Word, PowerPoint, or Excel) scored across the WCAG-aligned categories that apply to its format (up to 9) — a weighted 0–100 score (A–F grade) plus a separate, binary pass/fail **WCAG 2.1 conformance verdict**. |
| **PDF/UA** | Standards aligned | WCAG 2.1 AA — the version ADA Title II and IITAA name, and the only one the grade measures (WCAG 2.2's additions can be shown, never scored), ADA Title II (compliance due April 26, 2027 for entities of 50,000+; April 26, 2028 for smaller entities and special districts), Illinois IITAA 2.1, PDF/UA-1 via veraPDF — PDF/UA-2 validated when a document declares it (v1.94.0). |
| **31** | Matterhorn checkpoints disclosed | The landing page lists all 31 checkpoints of the [Matterhorn Protocol](https://pdfa.org/resource/the-matterhorn-protocol/) — the PDF Association's PDF/UA test model, the same one PAC implements — and which layer checks each: the audit engine, the [veraPDF](https://verapdf.org/) passes that run alongside every PDF audit (PDF/UA conformance, plus its machine-testable WCAG 2.2 profile since v1.97.0), or human review (47 of its 136 failure conditions are machine-uncheckable by any tool). When veraPDF cannot run, PDF reports say **"Did not run"** instead of hiding the panel (v1.91.0). The checklist opens with a scope note (v1.101.0): Matterhorn applies to PDFs only — Word/PowerPoint/Excel files are still fully checked, under their own per-format audits. |
| **0** | Files retained | Audit: nothing is kept. A PDF's working copy is in a private temporary folder for the seconds its tools run, then deleted; Word, PowerPoint and Excel files stay in memory. |
| **$0** | No AI, no third-party document APIs | Every step of a check runs on your own server. No data sent to vision models, hosted AI services, or commercial PDF/Office SDKs. |
| **100%** | Open source | Apache 2.0 / MIT / MPL toolchain. No per-document fees, no SDK licensing. Designed for state agencies that need control over their pipeline. |
| **25** | Files per batch | Upload up to 25 files (PDF, Word, PowerPoint, or Excel) at once, then download every report in one ZIP file, or a summary of the batch as a spreadsheet (CSV). Programs can audit a document on an approved government site by its address with `POST /api/analyze-url`; the site itself takes uploaded files only. |
| **Before / after** | Re-check comparison | Upload a fixed file again under the same name and the report shows what changed, check by check; under a new name, it offers to compare the two — or compare against an exported JSON report or an earlier share link. The comparison is made in the browser; nothing new is stored on the server. A [sample report](https://audit.icjia.app/sample-report) shows what a report looks like before anything is uploaded. |
| **43** | Best practices evaluated | A separate report section evaluates every non-scored best practice for the file's format — 21 for PDF, 22 across Word, PowerPoint and Excel — and lists only the ones **this** document meets or could act on, with the evidence found in the document itself, both fix routes, and a link to the rule. Nothing in it is scored, and the section says so. |
| **4** | Export formats | Text / HTML / Markdown / JSON report exports, with the download right beside the grade. 1-year shareable links — no account needed (the tool has none). |

**This tool scores files; it does not repair them.** An automatic PDF repair was offered until v1.202.1 and is switched off since v1.203.0: it often made no difference, and it drew attention from the report. Its code is still here behind one line, `REMEDIATION.ENABLED` in `audit.config.ts`; the design is in [docs/archive/pdf-remediation-integration-plan.md](docs/archive/pdf-remediation-integration-plan.md). The PDF/UA check on every PDF report does not depend on it.

The intended workflow is: **upload → review findings → fix at the source (Word, InDesign, etc.) and re-export → re-upload to verify.** Manual review remains essential for full IITAA compliance — the tool's job is to find issues, not replace human review.

## Quick Start

### Prerequisites

- **Node.js 22+** (see `.nvmrc`)
- **pnpm 12** — pinned in `package.json` (`"packageManager"`); any pnpm from 10 up, or corepack, fetches and runs the pinned version by itself. pnpm's settings (dependency overrides, the packages allowed to run build scripts) live in `pnpm-workspace.yaml`
- **QPDF 10+** (10 is the oldest version the PDF remediation step supports; 11 or newer is what CI and production run)

```bash
# macOS
brew install qpdf node pnpm

# Ubuntu/Debian
sudo apt install -y qpdf
npm install -g pnpm
```

### Install & Run

```bash
# Install dependencies
pnpm install

# Set up environment files
cp apps/api/.env.example.local apps/api/.env
cp apps/web/.env.example.local apps/web/.env

# Start both servers (kills stale ports automatically)
./start-dev-server.sh
```

**Always start it with `./start-dev-server.sh`, not `pnpm dev`.** The wrapper finds Java and veraPDF and then runs `pnpm dev`; plain `pnpm dev` starts, but without the veraPDF checks.

It auto-detects your Java install (brew openjdk on macOS, apt openjdk on Ubuntu), looks for an optional veraPDF install, and exports their paths before running `pnpm dev`. Safe to re-run; no sudo required. The web dev server is started with `--host localhost` on purpose (`apps/web/package.json`): without a host, the installed Nuxt CLI fails at start.

- **Frontend:** http://localhost:5102
- **API:** http://localhost:5103

That's it — the app works immediately. There are no accounts to create and no sign-in. Email is optional: it is used only by Report an issue and Request a feature (see [Configuration](#configuration)).

### Utility Scripts

```bash
pnpm clean      # Remove .nuxt, .output, Vite cache, and build artifacts
pnpm test       # Run all tests with summary
pnpm lint       # ESLint across the repo
pnpm typecheck  # Type-check API + packages/analyzer, Nuxt (vue-tsc via `nuxt typecheck`), the CLI, and scripts/
pnpm dev        # What ./start-dev-server.sh runs — use the wrapper (see above)
pnpm build      # Type-check API + packages/analyzer, build Nuxt frontend
pnpm start:all  # Start both production servers (kills stale ports, API :5103, Web :5102)
pnpm rebrand    # Regenerate static files after changing BRANDING in audit.config.ts
pnpm e2e        # Build first: headless-browser upload + axe check of the app's own pages (also a CI job)
pnpm release    # Prepare a release: versions, change log and security records, real test counts (docs/releasing.md)
./logs.sh       # The 500 most recent audits; ./logs.sh help for the rest — on the server, or from here over SSH
```

## First-Time Install (Linux server)

From an empty Linux machine to a working site over HTTPS, in order. For a copy on your own computer, [Quick Start](#quick-start) is enough.

Run on a fresh machine on 2026-11-30: Ubuntu 24.04, every command except step 11 (firewall and HTTPS, which need a real domain), including a reboot and an update. The system packages, Node and Chromium were also checked on Ubuntu 22.04, Debian 12 and Debian 13 (Intel/AMD). Other distributions need the same software under their own package names.

### What you need

- **A server:** Ubuntu 22.04 or 24.04, or Debian 12 or 13, 64-bit Intel/AMD or ARM. 2 CPUs, 4 GB of memory and 20 GB of disk are a sensible start (production runs on 2 vCPU / 4 GB).
- **A login that can use `sudo`.** The app itself runs as a separate user, `audit`, that cannot.
- **A domain name** whose DNS record points at the server. Every command below says `audit.example.org`; **replace it with yours.**
- **Outbound HTTPS,** for packages, the npm registry, Chromium, and Google Fonts (read once, during the build; visitors never contact it).

| Software | Version | What it does here | Without it | Installed in |
| --- | --- | --- | --- | --- |
| Node.js | 22 or newer | Runs the API and the web app | Nothing runs | Step 2 |
| pnpm | 12 (pinned in `package.json`) | Installs every library, and builds | Cannot install | Step 2 |
| PM2, pm2-logrotate | current | Keeps both processes running, restarts them after a reboot, limits their logs | `rebuild.sh` refuses to run | Steps 2, 9 |
| qpdf | 10 or newer (11+ advised) | Reads the structure of every PDF | PDF audits are limited; `/status` reports an outage | Step 1 |
| Java (OpenJDK) | 17 or newer | Runs OpenDataLoader and veraPDF | No PDF repair, no PDF/UA check | Step 1 |
| veraPDF | current (1.30.4 tested) | PDF/UA and WCAG machine checks | Reports say "Did not run" | Step 3 |
| Chromium and its system libraries | the build puppeteer selects | Audits web pages (`/api/audit-url-page`) | No page audits | Steps 4, 7 |
| nginx, certbot | distribution's | Public web server, HTTPS certificate | Not reachable from outside | Steps 1, 10, 11 |
| cron | distribution's | Nightly backup | `/status` goes `degraded` | Steps 1, 12 |
| git, curl, unzip, openssl | any | Download, unpack, make a token | | Step 1 |
| build-essential, python3 | any | Compile a native library when no prebuilt one fits | `pnpm install` may fail | Step 1 |

**Installed for you** by `pnpm install` (step 7): Nuxt 4, Nuxt UI 4, Vue 3, Tailwind CSS 4, Express, better-sqlite3, pdf.js, JSZip, axe-core, puppeteer with its Chromium, OpenDataLoader (its Java program is inside the npm package), TypeScript and tsx. **Not needed:** a database server (SQLite is a file), a mail server, Redis, Docker, or a separate copy of OpenDataLoader.

### Step 1 — System packages

Steps 1 to 5 run as your own `sudo` login.

```bash
sudo apt-get update
sudo apt-get install -y git curl ca-certificates unzip openssl build-essential python3 \
  qpdf nginx certbot python3-certbot-nginx cron
sudo apt-get install -y openjdk-17-jre-headless || sudo apt-get install -y openjdk-21-jre-headless

qpdf --version     # 10 or newer
java -version      # 17 or newer
```

Debian 13 has no Java 17, so the second command installs 21 there.

### Step 2 — Node.js, pnpm and PM2

Node comes from NodeSource, because the distribution's own version may be too old.

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x -o ~/nodesource_setup.sh
sudo -E bash ~/nodesource_setup.sh
sudo apt-get install -y nodejs
sudo npm install -g pnpm@12 pm2

node --version     # v22 or newer
pnpm --version     # 12.x
pm2 --version
```

### Step 3 — veraPDF

veraPDF ships as a graphical installer. The small answer file lets it run with no screen and no questions.

```bash
mkdir -p ~/verapdf-setup && cd ~/verapdf-setup
curl -fL -o verapdf-installer.zip https://software.verapdf.org/rel/verapdf-installer.zip
unzip -o verapdf-installer.zip

cat > auto-install.xml <<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<AutomatedInstallation langpack="eng">
  <com.izforge.izpack.panels.htmlhello.HTMLHelloPanel id="welcome"/>
  <com.izforge.izpack.panels.target.TargetPanel id="install_dir">
    <installpath>/opt/verapdf</installpath>
  </com.izforge.izpack.panels.target.TargetPanel>
  <com.izforge.izpack.panels.packs.PacksPanel id="sdk_pack_select">
    <pack index="0" name="veraPDF GUI" selected="true"/>
    <pack index="1" name="veraPDF Batch files" selected="true"/>
    <pack index="2" name="veraPDF Validation model" selected="false"/>
    <pack index="3" name="veraPDF Documentation" selected="false"/>
    <pack index="4" name="veraPDF Sample Plugins" selected="false"/>
  </com.izforge.izpack.panels.packs.PacksPanel>
  <com.izforge.izpack.panels.install.InstallPanel id="install"/>
  <com.izforge.izpack.panels.finish.FinishPanel id="finish"/>
</AutomatedInstallation>
XML

sudo java -jar verapdf-greenfield-*/verapdf-izpack-installer-*.jar auto-install.xml
/opt/verapdf/verapdf --version
```

### Step 4 — Libraries Chromium needs

Chromium itself arrives in step 7. A server image lacks the system libraries it loads, and some are named differently on newer releases (`t64`); this picks the right names.

```bash
. /etc/os-release
case "$VERSION_ID" in 24.04|13) S=t64 ;; *) S= ;; esac
sudo apt-get install -y fonts-liberation libasound2$S libatk-bridge2.0-0$S libatk1.0-0$S \
  libatspi2.0-0$S libcairo2 libcups2$S libdbus-1-3 libdrm2 libgbm1 libglib2.0-0$S libnspr4 \
  libnss3 libpango-1.0-0 libx11-6 libxcb1 libxcomposite1 libxdamage1 libxext6 libxfixes3 \
  libxkbcommon0 libxrandr2
```

### Step 5 — The app's user and its settings

```bash
sudo adduser --disabled-password --gecos "" audit

sudo tee -a /etc/environment >/dev/null <<EOF
REMEDIATION_VERAPDF_PATH=/opt/verapdf/verapdf
SMOKE_URL=https://audit.example.org
API_PRIVILEGED_TOKEN=$(openssl rand -hex 32)
EOF
```

- `REMEDIATION_VERAPDF_PATH` — where step 3 put veraPDF.
- `SMOKE_URL` — the address `rebuild.sh` checks after an update. **Without it, the script checks ICJIA's site instead of yours.**
- `API_PRIVILEGED_TOKEN` — **set it even if you will never use it.** Without one the app reports itself `degraded` on `/status` and in the page header. It is a secret: it gives its holder higher rate limits and audits of any public address. Every account on this machine can read `/etc/environment`, so use a server whose other users you trust.

The optional settings are listed in [docs/runbook.md § 3](docs/runbook.md#3-environment-variables). The app reads the process environment; **no `.env` file is needed on a server.**

On a machine with less than 4 GB of memory and no swap, add some: the web build is the step that needs it.

```bash
# optional
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

### Step 6 — Download the app and make it yours

Become the app's user. Steps 6 to 9 run as `audit`, except where they say otherwise; this also loads the settings from step 5.

```bash
sudo -iu audit
```

Then set your address and turn off ICJIA's analytics, **or your visitors' page views are sent to ICJIA's server.**

```bash
# as audit
mkdir -p ~/site && cd ~/site
git clone https://github.com/ICJIA/file-accessibility-audit.git
cd file-accessibility-audit

sed -i 's#PRODUCTION_URL: "https://audit.icjia.app"#PRODUCTION_URL: "https://audit.example.org"#' audit.config.ts
sed -i 's#PLAUSIBLE_HOST: "https://plausible.icjia.cloud"#PLAUSIBLE_HOST: ""#' audit.config.ts

git config user.name "Server"
git config user.email "server@audit.example.org"
git config pull.rebase true
git commit -am "Local settings"
git show --stat     # audit.config.ts, 2 lines changed
```

**Commit your settings; do not just save them.** `rebuild.sh` discards uncommitted edits to the app's files. `pull.rebase` keeps your commit on top of each update. To put your own name on the site, see [Branding and White-Labeling](#branding-and-white-labeling), and commit those changes too. The policy pages describe ICJIA's own service and need your review before the public relies on them.

### Step 7 — Install the libraries

```bash
# as audit
cd ~/site/file-accessibility-audit
pnpm install --frozen-lockfile

# Chromium: no output means every library it needs was found
find ~/.cache/puppeteer -type f -name 'chrome*' -perm -u+x -exec ldd {} \; 2>/dev/null | grep "not found" || true
```

**Do not use `--prod`, and do not set `NODE_ENV=production` for this step.** The running app needs `tsx` and OpenDataLoader, which are listed as development dependencies. If Chromium was not downloaded: `pnpm --filter api exec puppeteer browsers install chrome`.

### Step 8 — Build

```bash
# as audit
cd ~/site/file-accessibility-audit
pnpm build
```

### Step 9 — Start it, and keep it running

```bash
# as audit
cd ~/site/file-accessibility-audit
pm2 start ecosystem.config.cjs
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 14
pm2 save
sleep 10
curl -s http://127.0.0.1:5102/healthz     # {"status":"ok", ...}
```

The database is created on this first start, in `apps/api/data/`. Type `exit` to return to your own login, then start PM2 at every boot:

```bash
sudo env PATH="$PATH" pm2 startup systemd -u audit --hp /home/audit
```

Both processes listen on this machine only (API 5103, web 5102). **Do not open those ports**; nginx is the only way in.

### Step 10 — nginx

As your own login. The two sizes and times in `/api/` are minimums: smaller values break large uploads and long audits.

```bash
echo 'limit_conn_zone $binary_remote_addr zone=file_audit_conn:10m;' \
  | sudo tee /etc/nginx/conf.d/file-audit-limit.conf

sudo tee /etc/nginx/sites-available/file-audit >/dev/null <<'NGINX'
server {
    listen 80;
    listen [::]:80;
    server_name audit.example.org;
    server_tokens off;
    access_log off;

    add_header Strict-Transport-Security "max-age=31536000" always;

    # The API. X-Forwarded-For is required: without it every visitor
    # shares one rate limit.
    location /api/ {
        proxy_pass http://127.0.0.1:5103;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_hide_header Strict-Transport-Security;
        client_max_body_size 60M;
        client_body_timeout 30s;
        proxy_read_timeout 180s;
        proxy_request_buffering off;
        proxy_max_temp_file_size 0;
        limit_conn file_audit_conn 30;
        limit_conn_status 429;
    }

    # The website. Do not add robots.txt or favicon.ico blocks: the app
    # serves both.
    location / {
        proxy_pass http://127.0.0.1:5102;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 90s;
        proxy_max_temp_file_size 0;
    }
}
NGINX

sudo ln -sf /etc/nginx/sites-available/file-audit /etc/nginx/sites-enabled/file-audit
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

`proxy_max_temp_file_size 0` stops nginx writing a large response (a saved report can be several hundred kilobytes) to a temporary file of its own while it sends it.

Have the system start nginx again if a start ever fails. As packaged, nginx stays stopped after one failed start. On a machine that serves other sites too, a line in any of their configurations can cause one: nginx reads them all as one, and it looks up every host name a `proxy_pass` names when it starts.

```bash
sudo mkdir -p /etc/systemd/system/nginx.service.d
printf '[Service]\nRestart=on-failure\nRestartSec=5s\n' \
  | sudo tee /etc/systemd/system/nginx.service.d/restart.conf
sudo systemctl daemon-reload
systemctl show nginx -p Restart        # prints Restart=on-failure
```

The `rm` line above unlinks nginx's sample page; leave it out if this machine serves other sites. If the API runs behind a second proxy or a CDN, read the `trust proxy` note in [`ops/nginx/audit.icjia.app.conf.example`](ops/nginx/audit.icjia.app.conf.example).

### Step 11 — Firewall and HTTPS

Open SSH, HTTP and HTTPS in your hosting provider's firewall, and nothing else. If the machine uses `ufw`, allow SSH **before** enabling it (`sudo ufw allow OpenSSH`, `sudo ufw allow 'Nginx Full'`). Once DNS points here:

```bash
sudo certbot --nginx --redirect -d audit.example.org
```

certbot asks for an email address and agreement to its terms, edits the nginx file, and renews the certificate by itself.

### Step 12 — Nightly backup

```bash
(sudo crontab -u audit -l 2>/dev/null; \
 echo '0 0 * * * /home/audit/site/file-accessibility-audit/scripts/backup-db.sh >/dev/null 2>&1') \
  | sudo crontab -u audit -
sudo -iu audit /home/audit/site/file-accessibility-audit/scripts/backup-db.sh     # run it once now
```

Five snapshots are kept in `/home/audit/site/backups/`. They are on the same disk as the app: also turn on your provider's machine backups. **This step is not optional.** Once a backup has run, 30 hours without a new one makes the app report `degraded` on `/status`.

### Step 13 — Check that everything works

1. Open `https://audit.example.org/status`. The status should be `ok`, with qpdf, veraPDF and Chromium all working.
2. Upload a PDF on the home page. The report should show a grade, and a PDF/UA section that does not say "Did not run".
3. Upload a Word file.
4. `sudo reboot`, wait a minute, and open the site again.

Then run the preflight, and one full update, so the update path is known to work:

```bash
# as audit
cd ~/site/file-accessibility-audit
./rebuild.sh --check
./rebuild.sh
```

### Updating later

Become `audit` (`sudo -iu audit`) and run `./rebuild.sh` in the checkout: it snapshots the database, pulls `main`, installs, builds, restarts, and puts the previous version back if the new one is not healthy. See [docs/deploys.md](docs/deploys.md). Update the rest with `sudo apt-get upgrade`. For veraPDF, follow [docs/runbook.md § 2.1](docs/runbook.md#21-verapdf), which installs the new version beside the old one and swaps them; do not run step 3 again, because the installer empties the live folder first.

### If something is wrong

| What you see | Cause and fix |
| --- | --- |
| `/healthz` says `"api":"down"` but the API answers on port 5103 | The database or qpdf is not working. `curl -s http://127.0.0.1:5103/api/health` names which |
| `/status` or the page header says `degraded` | Audits work, but something beside them does not: `/status` names it. Usually no token (step 5), an overdue backup (step 12) or a disk almost full |
| A setting in `/etc/environment` has no effect | It is read at login. `exit`, `sudo -iu audit`, then `pm2 restart ecosystem.config.cjs --update-env && pm2 save` in the checkout |
| "PDF/UA … Did not run" | Java or veraPDF is missing, or the path is wrong (steps 1, 3, 5) |
| Page audits fail with "error while loading shared libraries" | Step 4 |
| `Cannot find package 'tsx'` or `'@opendataloader/pdf'` | Installed with `--prod` or `NODE_ENV=production`. Repeat step 7 |
| Upload fails with 413, or long audits with 504 | The nginx sizes and times (step 10) |
| 502 Bad Gateway | `pm2 status` and `pm2 logs --lines 80`, as `audit` |
| The browser waits and gives up, but `pm2 status` shows both processes online | nginx is stopped. `systemctl is-active nginx`, then `sudo nginx -t` and `sudo systemctl start nginx`. If it will not start, `sudo tail -n 20 /var/log/nginx/error.log` names the file and line; on a machine with other sites it may be one of theirs. [docs/runbook.md](docs/runbook.md) § 10 |
| The build stops with "Killed" | Out of memory: add swap (step 5) |

More: [docs/runbook.md § 10](docs/runbook.md#10-what-to-check-when).

**Keeping the site running while its maintainer is away:** [docs/if-the-maintainer-is-unavailable.md](docs/if-the-maintainer-is-unavailable.md) is one page for someone who has never seen the code: what to check, the four faults that have happened or are likely, and what to leave alone.

## No Accounts, No Sign-In

Since **v1.68.0** the tool has no authentication system at all — removed deliberately, because keeping the tool free of stored identifiers matters more than gating a free service:

- **No accounts, no sign-in.** No OTP codes, no JWT sessions, no personal access tokens (`fap_`), no admin role, and no login / My History / Admin Logs pages. Every endpoint is public and **rate-limited per IP**, except the web-page audit used by the fleet tools, which needs the service token (since v1.202.1).
- **No sign-in email.** The mailer was removed with the OTP flow. The only email the service can send is an issue report or feature request a visitor writes (`services/feedback.ts`, through Resend, to addresses fixed on the server). A reply address is optional, used only as Reply-To, and neither stored nor logged here; it is off unless configured.
- **No identifier storage, at the schema level.** Migration 11 dropped the `email`, `ip_address`, and `user_agent` columns — and their data — from every table, and deleted the `otp_codes`, `revoked_jtis`, and `access_tokens` tables outright. An `audit_log` row is now: event type, file name (sanitized), score, grade, content hash, timestamp — **metadata about the audit, never the file, never the caller**.
- **What the usage record holds, and where you can read it.** Every audit, URL audit, page audit, refused upload and — since v1.88.0 — **failed audit** is one `audit_log` row: event type, file name or URL (a file name is sanitized inside the one function that writes the row; a URL is stored without any sign-in details or fragment it carried), score, grade, content hash, request tier, timestamp, and for a failure a one-word reason (`unreadable`, `timeout`, `fetch-failed`, `navigation-failed`, `internal` — never the error text). Rows are purged after 365 days; a trigger in the database adds each to `audit_totals` (event, file type, grade, request tier and a number: no name, hash or date), so the all-time count of documents checked still covers it. The same rows are written out as one CSV per day on the server — see [Activity Export](#activity-export) — and the file name is the one field that can carry personal information, if a person put it there; the [data-retention policy](https://audit.icjia.app/data-retention) says so rather than claiming otherwise.
- **Env vars no longer read:** `JWT_SECRET`, `SMTP_*`, `MAILGUN_*`, `ADMIN_EMAILS`, `ALLOWED_DOMAINS`. The child-process env DENY-list in `packages/analyzer` still strips those names before spawning qpdf / the OOXML worker / veraPDF — defense in depth kept even though nothing sets them anymore.
- **Remediation controls were rekeyed for an identity-free world.** The audit-before-remediate gate binds to the **content hash** alone; the daily remediation cap lives in **process memory keyed by address (an IPv6 caller by its /56)** (used transiently, never written to disk, a row, or a log; resets on restart); `/api/remediate/:jobId/{status,download,receipt}` authorize by the job's own **download token** only.
- **All other protections remain active** — rate limiting, file validation, size caps, SSRF blocks, CORS.

One credential still exists and is unchanged: the optional **`API_PRIVILEGED_TOKEN`** fleet service token — a rate-tier/allowlist bypass for server-to-server fleet automation, **a service credential, not a user account**. See [API Access & the Fleet Service Token](#api-access--the-fleet-service-token).

The plain-language version of all of this lives on the in-app [data-retention policy](https://audit.icjia.app/data-retention) (v1.40; its last full review against the code was 2026-11-30, on 2026-12-04 a privacy review that planted marker text in test documents led to the corrections in v1.30, v1.31 of 2026-12-07 corrects what § 8 said about a closed tab, and v1.32 of the same day lists the cell addresses an Excel report now gives for faint text, and v1.33 of 2026-12-17 adds the count of started guided tours (v1.34 of the same day: on any report)); precise wording matters there — the schema has no email, IP-address, or browser column, but the tool deliberately never claims "no personal data" (a file name as uploaded can itself name a person, and shared reports quote short labels from documents).

## Scoring Rubric

Each document is assessed across named accessibility categories based on [WCAG 2.1](https://www.w3.org/WAI/WCAG21/quickref/) — the standard [ADA Title II](https://www.ada.gov/resources/2024-03-08-web-rule/) names — with the [WCAG 2.2](https://www.w3.org/WAI/WCAG22/quickref/) superset (a strict superset of 2.1) covered in the disclosure checklist. A category that doesn't apply (tables in a document with no tables) counts as **passing**; one the tool could not evaluate is excluded from the denominator. See [How a category that doesn't apply is counted](#how-a-category-that-doesnt-apply-is-counted).

### One score, and a separate conformance verdict

Every audit produces **two distinct things**, and the distinction is deliberate:

**A 0–100 score (A–F grade).** A weighted, partial-credit *remediation-tracking* metric across the WCAG-aligned categories scored for the file's format — 9 for PDF and PowerPoint, 8 for Word, 6 for Excel, plus always-"Not Assessed" rows for checks the tool doesn't yet automate — it shows how close a document is and what to fix first. The score counts only **WCAG 2.1 Level A/AA** criteria — the legal standard under **Illinois IITAA 2.1 §E205.4** and **ADA Title II** (enforced mechanically by the `wcag21Purity` tests and the `legal-basis` CI gate). The audit's disclosure checklist additionally covers **WCAG 2.2 AA** (a strict superset); the criteria 2.2 added are interactive/manual and are shown separately as "not assessed — manual review", never counted.

**A WCAG 2.1 conformance verdict.** A separate, binary pass/fail. WCAG conformance is all-or-nothing per success criterion — one image without alt text fails 1.1.1 (Level A) outright — so a weighted score with partial credit *cannot* be a conformance claim. A document can score 90+ and still fail WCAG. The verdict reports confirmed, machine-checkable failures, each linked to its W3C "Understanding" page; when it finds none it says exactly that — **not** "conformant", because color contrast and the *correctness* of alt text, headings, reading order, and tags require manual review. When an analyzer cannot process a file (encrypted or damaged), the verdict honestly reports that no verdict could be determined rather than guessing.

#### The score is capped by the worst finding (v1.58.0, corrected in v1.58.2)

**A document's score may never outrank its worst unresolved finding.** The letter is then derived from that score through the one published scale (90 = A, 80 = B, 70 = C, 60 = D, below that F), exactly as it always was — so the number and the letter can never disagree:

| Worst finding | Score ceiling | Best possible grade |
| --- | :--: | :--: |
| none | 100 | **A** |
| Minor | 89 | **B** |
| Moderate | 79 | **C** |
| Critical | 69 | **D** |

The ceilings are *derived* from `GRADE_THRESHOLDS` (`maxScoreForGrade`), so moving a band boundary moves the caps with it and the two cannot drift.

Renormalizing away N/A categories has two consequences that made the tool contradict itself in front of the people it exists to help — both confirmed against a 31-document corpus:

1. **A single failure dominates a sparse document and is diluted in a rich one.** Two Word files with the *identical* defect — no document title, language present, so Title & Language scored 50/Moderate in both — graded **B (87)** and **C (71)**, because the first had 7 of 10 applicable categories to average against and the second only 3. Same fault, different letter, no way for a reader to tell why.
2. **Four perfect categories outvoted one catastrophic one.** Two PDFs missing *both* title and language (0/Critical, two WCAG failures each) graded **B** — better than the Word file above, which had strictly the milder defect. Corpus-wide, 4 documents held an **A** while carrying an unresolved Moderate and 2 held a **B** while carrying a Critical.

An averaged score cannot express "one thing here is disqualifying", but accessibility conformance is pass/fail per criterion, not a mean. The cap restores that, and gives the letters a rule that fits in one sentence for the agency staff deciding whether to publish: **A = nothing found · B = only minor items · C = a real problem to fix · D/F = do not publish.** It also makes the grade and the publication verdict structurally incapable of disagreeing, which was the reported symptom — a reader ranking documents by letter got the opposite of the truth.

#### How a report is presented

Every report opens in the **Simple view**: the grade, an **"About this document" card** showing everything the file records about itself — source application, author, created and modified dates, page count and the rest, with an honest "Not set" where the file is silent, and a closing line naming which app the fix steps below are written for and why — then a numbered action plan that walks through one fix at a time in plain language, with instructions for both the source document and Adobe Acrobat. Each step carries an **honest hands-on time estimate** when the document's own counts support one ("~3 min" for nine typed bullets), and the plan header totals them ("typically under 15 minutes") only when every step is estimable — count-driven, format-aware, and never a number on judgment work like writing alt text, because the myth this corrects ("accessibility takes forever") dies fastest when the numbers can be trusted. When a PDF's own stored metadata says it was laid out in **Adobe InDesign** — as most designed annual reports are — the source-document route swaps its Word menu paths for the real InDesign workflow (Create Tagged PDF on export, Export Tagging for headings, Object Export Options alt text, the Articles panel for reading order); anything else, including old reports, keeps the Word-centric copy unchanged. Fix steps are written for the current app versions (Microsoft 365 Word, PowerPoint and Excel, Acrobat Pro's "All tools" interface, and InDesign 2026–2027 for InDesign-made PDFs, verified November 2026 — the exact versions are in `apps/web/app/utils/fixStepVersions.ts`), give the older classic-Acrobat path in parentheses where it differs, and every fix card says so — including how to tell which Acrobat you're on and who to contact (IDS at ICJIA) if the menus don't match. The **Technical view** holds the complete technical report — every finding, the WCAG criteria it maps to, the evidence, PDF/UA signals, methodology.

The chooser sits above every report and the choice is **not remembered between reports**. It used to persist per device, which meant anyone who opened the Technical view once got it for every report afterwards — and since the action plan exists only in the Simple view, the plan appeared to have been deleted (reported exactly that way). The cost of being wrong here is asymmetric: showing the stepper to someone who wanted detail costs one click; hiding it from someone who needed it costs them the guidance.

Both views end with **"Still worth checking by hand"**, on every report at every score, including a perfect one. These checks confirm accessibility structure is *present*; almost none can judge whether it is *correct* — alt text reading "a chart" passes, a heading describing the wrong section passes. Each check a document passed cleanly — with no open advisory — contributes the one judgment the tool could not make, and the WCAG criteria the tool does not evaluate at all are listed by name with links.

The score itself carries the same warning visually, not just in prose further down the page. An amber **automation-limit band** — led by a solid amber header bar reading **"This tool checks a subset — a human has to check the rest"** — sits directly under the verdict line in both views, *above* the fix-progress meter, so the reassuring parts cannot be reached without passing it, and travels with the score into the remediation before/after cards, the printable plan, the downloaded HTML report, and the share email. Since v1.102.0 it is **ungated: one form, every grade, every report**. It used to show its full form only over a 79 (A and B, the grades that look done) with a compact one-liner everywhere else; the rule is now that nobody sees a score from this tool without seeing what the tool cannot check. The old `shouldShowAutomationLimit` predicate is deleted outright, and a test pins that it stays deleted.

The band draws the split and states it in words: a proportion bar, then *Machine-checkable · roughly 30–40%* — **Checked, this score** (tags exist, images carry alt text, a title and language are set, contrast clears the minimums, form fields are labelled) — beside *Human judgment · roughly 60–70%* — **Still open, needs a person**, drawn with an open dashed border because it is work that never closes automatically (does the alt text actually describe the image, does the reading order make sense in a screen reader, do complex tables navigate sensibly, is the writing clear). It names the peer tools by name — this site, Adobe Acrobat's checker, PAC, Word's — so the limit reads as a property of automated checking rather than a hedge about this particular tool, reports the real count of WCAG criteria the audit never machine-checked at all, and points further questions at the reader's agency accessibility coordinator. The percentages are **sourced, not folklore**, and the band links all three: the [UK government's ten-tool study](https://accessibility.blog.gov.uk/2017/02/24/what-we-found-when-we-tested-tools-on-the-worlds-least-accessible-webpage/) (143 planted barriers — best tool 41%, worst 17%), [Deque's own coverage report](https://www.deque.com/automated-accessibility-coverage-report/) (57% of issue volume, named in place as the most optimistic figure on record so the vendor's higher number isn't hidden), and [Adobe's checker documentation](https://helpx.adobe.com/acrobat/using/create-verify-pdf-accessibility.html) (reading order and contrast are manual checks) — plus Matterhorn's own 47-of-136 human-judgment split, read live from `MATTERHORN_FACTS` so protocol-data changes carry into the copy. This **amends** v1.58.1's no-figures rule rather than repealing it: any bare figure out of 100 beside a letter grade still gets read as the grade, so the band may carry only the paired coverage ranges and attributed study figures, each with a `%` attached. The test enforces it as a whitelist — strip those five figures and nothing percent-like may remain.

**Printer-friendly action steps** opens the plan in a new tab as a self-contained page — every fix expanded, both routes shown, human checks included, nothing loaded from the network — to print or save as PDF and work from beside the document. Every WCAG criterion on it links to its W3C "Understanding" page, and because links aren't clickable on paper, printing writes each address out in full so the rule can be typed out; the footer carries the WCAG quick-reference address for the same reason. The same button appears on the auto-remediation result, printing what the automatic fixes could *not* repair.

**Where to fix it.** A finding that says *what* is wrong now also says *where*, wherever the file records it, so an author does not have to open every tag to find the one meant. Each place shows above the fix steps, without opening anything, and is repeated in the Acrobat steps, the printout and the HTML export:

- **Table header cells without a Scope** (v1.188.0): page, table *k of n* in reading order, row and column (and the row on that page, for a table that runs over several), the cell's words, a small map of the table, and the Scope to set when the cell's position settles it.
- **Images that need a description** (v1.189.0): page, the picture's place among those on the page counting from the top, where on the page it sits and how wide it is, and a small drawing of the page with the spot marked. Pictures outside the tags and pictures tagged as part of the text are placed the same way; drawn shapes, which paint no picture, are named by page.
- **Whole tables** (v1.190.0): a table with no header cells, or with rows that span different numbers of columns — page, table *k of n*, its size, and for uneven rows each row that differs from the rest, with its page.

- **Word, PowerPoint and Excel** (v1.191.0): each image without a description, each data table without a header row and each link without text, placed the way the program shows it — the slide, or the sheet and cell (a table by its name and range); in Word, the heading it sits under, or "in the header"; and the picture's or shape's name in the Selection Pane ("Slide 4 · Picture 3", "Sheet “Budget” · cell E2 · Image 1"). The first 25 of each kind are named and the rest counted.

Nothing here moves a score. PDF places are numbers; the only document words they carry are a header cell's (and its table's caption). Office places carry heading text, sheet and table names, link destinations and object names. The data-retention policy lists all of them.

**Personal checklist** (v1.189.0; called "Checklist for a person" until 2026-12-04) sits beside the printable steps: the same checks only a person can make, as a page to work through and keep — a box to tick for each (real checkboxes, so it can be ticked on screen before printing), a notes line under each, and a sign-off block (checked by, date, signature). Checks that passed come first; checks the tool skipped and the WCAG criteria it does not test come after.

**One publish verdict, everywhere.** The audit report and the remediation result both call `publicationVerdict`. They used to differ (`publicationVerdict` vs `grade === "A"`), and on a file graded B with only Minor findings the two said "ready to publish" and "Not ready to publish yet" about the same PDF. Since v1.198.0 neither says "ready to publish": a report with nothing blocking reads "Passed the automated checks" (or "Only minor issues found"), and that a person still needs to check the document. Readiness now **fails closed** when the audit cannot be read, rather than reporting a file publishable because it could not be assessed.

**Remediation results match the findings.** Every category the audit flagged appears in the remediation results with an explicit disposition — *fixed*, *improved — not fully fixed*, ***no change***, *got worse*, or *newly flagged after tagging* — with its before → after score, so what the automatic pass did (or could not do) to each finding is stated rather than left to be inferred. Still-flagged rows carry the same plain-language step copy as the audit report's action plan, chosen by the failure mode the analyzer actually found: a fully tagged, fully extractable PDF whose only text-layer flag is non-embedded fonts gets a font-embedding step, never the scanned-document "picture of text" copy (one category id covers scanned, security-locked, untagged, and fonts-only text problems, and the step now names the right one).

#### How a category that doesn't apply is counted

A category that **doesn't apply** counts as **passing** and stays in the denominator. A document with no tables does not have a table-markup problem — it has no tables. A category the tool **could not evaluate** (`notAssessed`, e.g. "contrast could not be resolved in this version") is excluded from the denominator instead: scoring it as a pass would be an unverified claim.

Through v1.58.2 both were dropped and the remaining weights renormalized, which **penalized simple documents**. Reported on two Word files, both missing a document title and nothing else in common: a one-page public notice scored **71** and a longer meeting agenda **79** — the notice *worse*, despite having strictly **fewer** findings. Only 3 of the notice's 10 categories could be checked at all, so its single fault was **58% of its whole score**, while the agenda's were spread across 7 checks and diluted to 20%. Both now score **79 / C**.

Two cases must not be flattered by this, and both are pinned by test:

- **Scanned documents still score 0.** Their categories come back null because there is no extractable content to check — the opposite of "nothing wrong". Without the `isScanned` guard in `aggregateScore` the scanned fixture scored **55**.
- **Unevaluable categories stay out.** See above.

Corpus impact: 2 of 31 grades moved (both F → D, on documents where fewer than half the checks applied). Both still carry Critical findings and stay capped at 69.

**Why the score and not the letter.** v1.58.0 capped the *letter* instead. That fixed both problems above and broke something more basic: it severed the letter from the number, so a report headline read `D` above `80/100`. Reported twice, in those words — *"80 and above is a B. Not a C, and certainly not a D."* On the published scale the report was simply wrong on its face, and no amount of relabelling the number fixed it (v1.58.1 tried, and a reader immediately read "81 of 100" as a percentage grade too). Any figure out of 100 beside a letter grade is read **as** the grade. Capping the score instead keeps one consistent scale and one derivation. `scorer.test.ts`'s **THE INVARIANT** test walks real scoring paths asserting `grade === gradeForScore(overallScore)` for the document *and* both score profiles — it fails on a re-introduction of the v1.58.0 bug (verified by sabotage: "score 92: expected 'C' to be 'A'"), which nothing in the suite caught the first time.

The cap **only ever lowers** a score, never raises one, so a poor average keeps its own worse number. Rule and helpers live in `packages/shared/src/scoring.ts` (`SEVERITY_GRADE_CAPS`, `maxScoreForGrade`, `capScoreBySeverity`, `scoreCapReason`) so the analyzer, web, API, and CLI share one definition.

**What the report shows.** Score and letter sit together as a matched pair again, and the "Fix progress" panel beneath them carries a plain **count** — "5 of 6 scored checks passed" — rather than a second figure out of 100, which would be one more thing to mistake for the grade. The count covers only the checks that got a number (the bars in "Where the score comes from"); a second line names the rest — "3 other checks did not apply to this document; 1 could not be assessed" — so a check that did not apply is never folded into "passed" (`utils/fixProgress.ts`). When the score is sitting at its ceiling the panel says which finding is holding it there ("The one check that didn't pass is critical, which holds the score at 69 — a critical issue caps a document at D until it is fixed"), because a reader watching a number stall needs to know one finding is responsible, not that the checks stopped improving. Both report views render this identically.

**Already-shared report links self-correct.** Stored reports carry every input the calculation needs (per-category `score`, `weight`, `notAssessed`, plus `isScanned`), so the API re-derives the score from them under current rules when *serving* a stored audit — recomputing, applying the ceiling, and re-deriving the letter, — shared reports and both remediation audits — rather than migrating the database. Stored rows stay byte-identical (they are an agency's evidence of what was computed on the day; deriving the display value beats rewriting the record), and a link shared before the change no longer disagrees with the same document re-audited today. The stored executive summary is *regenerated* rather than string-patched, because it branches on the grade — swapping the letter inside stale prose would leave the sentence arguing against its own grade.

> Cite the **score** for tracking remediation progress; cite the **conformance verdict** for the pass/fail compliance question. Neither replaces review by a human accessibility specialist — pair the audit with PAC 2024 and an Adobe Acrobat Accessibility Full Check for a definitive determination.

> **Note —** prior to v1.21.0 the tool surfaced a second "Practical" (PDF/UA-flavoured) score profile alongside Strict. It was retired because auditors found two profiles confusing; PDF/UA conformance is now verified authoritatively by [veraPDF](https://verapdf.org/) on every PDF audit — PDF/UA-1, or PDF/UA-2 when the document declares it (v1.94.0) — surfaced in the PDF/UA verdict panel (since v1.37.0) and again on the remediation result page. The score described here is the single canonical score.

### Categories & Weights

Nine categories, weighted by WCAG conformance level and user impact. A category that doesn't apply (no tables, no forms) counts as passing; one that could not be evaluated is excluded. Each category is mapped to the exact WCAG success criteria it evaluates — all carried forward unchanged from WCAG 2.1 into 2.2.

| Category | Weight | WCAG 2.1/2.2 SC | Why it matters |
| --- | :--: | --- | --- |
| Text Extractability | 20% | 1.1.1, 1.3.1 (A) | The most fundamental requirement — a scanned image with no real text gives a screen reader nothing to read. Fonts that display visible text but are not embedded are REPORTED, NEVER SCORED — no WCAG 2.1 criterion requires embedding, so it cannot move this category; PDF/UA (ISO 14289 clause 7.21) does require it, so it appears as a PDF/UA-only item (fonts that never display visible text — remediation leftovers, whitespace-only runs — are exempt, matching Adobe Preflight). A document made of pictures of its pages scores 0 whatever descriptions the pictures carry: PDF since v1.192.0, Word and PowerPoint since v1.202.0. Text that no tag leads to is not counted as tagged, even when it is marked: from 20% of the text and 200 characters it fails 1.3.1, and a PDF whose tag list is empty is scored like an untagged one (since v1.204.0). Whole pages marked as decoration fail 1.3.1 too, even when the rest of the document is readable: the report names the pages (since v1.207.0). |
| Title & Language | 15% | 2.4.2, 3.1.1 (A) | The document title is the first thing a screen reader announces; the language tag controls pronunciation. The declared language is compared with the words of the document; in Word and PowerPoint, text marked with another language is left out of that comparison (since v1.204.0). Text in another alphabet than the declared language, such as Chinese or Russian declared as English, fails 3.1.1 in PDF, Word and PowerPoint (since v1.207.0). |
| Heading Structure | 15% | 1.3.1 (A) | Headings (H1–H6) are how screen reader users navigate and skim. Whether a heading *describes* its section (2.4.6, AA) is a human judgment, listed as not assessed on every report. |
| Alt Text on Images | 15% | 1.1.1 (A) | Every informative image needs a text alternative. In Word, PowerPoint and Excel, hidden content is left out of every check and the report says so (v1.201.0). |
| Table Markup | 10% | 1.3.1 (A) | Without header cells (TH), screen readers read table data as a flat, context-free stream. Each data table counts: the header points are shared out by how many tables have header cells (v1.200.0). While any data table fails, this area never scores 100, in any format (v1.201.1). |
| Reading Order | 10% | 1.3.2 (A) | The tag tree must define a logical reading sequence — out-of-order content makes a document unusable, so this Level-A category is weighted accordingly. |
| Bookmarks | 5% | — (best practice) | For documents over 10 pages, bookmarks provide a navigable table of contents. No WCAG criterion requires them in a single document (2.4.5 Multiple Ways is scoped to sets of pages; W3C's PDF2 technique relates bookmarks to it), but Acrobat's own checker flags long documents without them. No bookmark finding of any kind is scored — a missing outline and an entry-less outline dictionary are both clearly labelled advisories — so the category always contributes its 5% at 100 (under 10 pages the row is Not Applicable). |
| Link Quality | 5% | 1.3.1, 4.1.2 (A); 2.4.4 reported, not scored | Raw URLs and vague phrases ("click here", "read more") are meaningless read aloud. Link text is read from each `<Link>` tag (not from whatever text happens to sit under the link's rectangle), and a link annotation no tag claims is reported as **untagged** — a screen reader following the tags never meets it — counted against the score and asserted as a 1.3.1 failure. |
| Form Accessibility | 5% | 1.3.1, 3.3.2, 4.1.2 (A) | Unlabeled form fields are unusable with assistive technology. |
| Color Contrast | not scored | 1.4.3 (AA) | Rendered-PDF contrast analysis is not yet implemented, so this row applies to PDF only — surfaced as **"Not assessed"** — never as a pass — so a PDF report never implies contrast was checked. Word, PowerPoint, and Excel documents store explicit and theme-based colors (plus Excel's legacy indexed palette), so contrast *is* computed and scored directly for those formats (theme resolution since v1.95.0; a color set by a Word text style since v1.200.0; words colored inside an Excel cell since v1.204.0; an Excel cell whose failing colors a conditional formatting rule could repair is reported as not checked, since v1.207.0; PowerPoint text that sets no colour of its own is followed through the slide's layout and master text styles since v1.166.0). |
| **Total** | **100%** | | |

**Reading order is not scored on forms.** The metric compares the tag sequence against the *draw* sequence, which works for flowing prose but is structurally meaningless in a form: field captions and widgets are painted in a later pass, so a **correctly** tagged form — one whose tags sit in logical reading position rather than paint position — scored worst. A DoIT Accessibility XFA example took a 35-point deduction whose entire cause was four `/Caption` elements reading "Order Date:", "City:", "State:", "ZIP:", tagged exactly where a reader meets them and painted last; its author disputed the grade and was right. The card had also been contradicting itself, printing *"divergence is not automatically wrong"* directly above the deduction for that divergence. Where the measurement cannot support a verdict it is now reported and not scored, with a check a person can actually run (tab through the form, then read it with a screen reader). Non-form documents are untouched — the calibration corpus keeps byte-identical scores.

**Table headers get told which way they point.** A header cell can be marked correctly and still not say whether it labels the column beneath it or the row beside it — `/Scope`. A DoIT Accessibility example was a clean two-way table (labels across the top *and* down the left) with all seven header cells tagged and not one carrying a Scope; its author believed the file was fully compliant. The report now states which value goes where — top cells are Column, left-hand cells are Row, the corner cell needs nothing — instead of the generic "mark a header row", which teaches nothing to someone whose header row is already marked. It also explains the standards split, because authors keep meeting it: **PDF/UA treats a header with no direction as a defect outright, while WCAG only asks that the relationship be determinable somehow and does not name Scope as the only way.** Both experts can be right, they are reading different rulebooks, and setting Scope satisfies both. A single-edge header table without Scope is reported as a PDF/UA-only gap; a table with headers along more than one edge (or spanned cells) and neither `/Scope` nor `/Headers` is a confirmed 1.3.1 failure, because which header governs which cell cannot be determined.

**Neutral findings no longer wear a failure mark.** The card picked one icon from the *category* score and stamped it on every line, so a card scoring 65 put a red ✗ beside plain measurements ("Structure tree depth: 7 level(s)"), the methodology paragraph, and its own "not necessarily wrong" caveat. `isNeutralFinding` now classifies per line, and its load-bearing test is the negative one: a real fault must never be softened into a bullet.

The published category → success-criteria map also appears on the in-app Technical Details page.

**Text turned into pictures** (v1.105.0). Word's PDF export rasterizes text that carries an effect it cannot express in PDF — a shadow, outline, glow, reflection, or a gradient or partly transparent fill — and it does so **one image per line**. A real board agenda is what found this: its letterhead read "ILLINOIS / CRIMINAL JUSTICE / INFORMATION AUTHORITY" and all three lines were pixels. The string "ILLINOIS" appeared nowhere in the PDF's text layer, so the agency's own name could not be read aloud, searched for, or reflowed on zoom — while the report said only "3 images missing alt text" and sent the author to Acrobat to write descriptions of their own letterhead. **The remedy is the opposite one**: alt text stands in for the words instead of restoring them, and the fix belongs in Word rather than Acrobat. The finding says so, explains it without jargon (no "rasterized", no "artifact"), and gives the reader a ten-second way to confirm it themselves — try to select the words; if they will not highlight, they are a picture. It is also the class of defect **no source-side checker can catch**: in the `.docx` it is still text, so Word's own Accessibility Checker reports nothing and nothing looks wrong on screen. It becomes an image only at export, which makes the PDF the first place it can be found.

Since v1.106.0 the **Simple view carries it too** — most authors never open the Technical view, so the action plan gains its own step answering the question the report otherwise provokes ("what images? I never added one") before it asks for anything. That step also has to override a rule: a report's own per-document Acrobat block normally beats the dictionary copy, and here that block opens with *"Add alternate text — Acrobat detects all figures and walks through them"*, the exact move the step exists to prevent. A variant lead-in now sits ahead of it (`acrobatLead`), keeping the block's still-valid advice for real photos underneath.

The detector reads image dimensions from qpdf's object graph rather than pdf.js — pdf.js resolves image objects lazily while *rendering*, so an operator-list walk never learns their size (measured: the counter read 0 on a file with three such images). It recognises the shape of a line of type: wider than 4:1, between 8 and 120 pixels tall, at least 40 wide. Every bound excludes something real — near-square logos and photographs, hairline rules, wide decorative colour bands, and spacer slivers — and a width-grouping rule drops pictures that were sliced into identical horizontal bands, after a control file's state seal came out as six 392-pixel strips that all matched the shape test. Across the 27 control PDFs this fires on four. Hand-inspection found **three true positives and one false positive**: a fact sheet's section title and a form's header really are lettering-as-artwork, while a chart's solid callout-box background is not (its text extracts fine). The finding is therefore worded as something to check, never as a failure it declares. It is **evidence, not proof**, so the finding asks the reader to confirm, never asserts a WCAG failure, and never moves the score — the calibration suite passes unchanged.

### Empty headings: scored for Word, reported for PDF

A Heading style applied to a **blank line** — used to make space — puts a section in the outline with no content in it. Someone moving through the document by heading lands on silence. In a **Word** document that is a scored [WCAG 1.3.1](https://www.w3.org/WAI/WCAG21/Understanding/info-and-relationships.html) (Level A) failure: 10 points each, capped at 30, so it can never take Heading Structure past Minor. In a **PDF** the identical defect is reported and **not** scored, because there the evidence is an estimate (pdf.js text attribution) rather than a certainty (a heading style with no text, read straight from the XML). The PDF row says plainly that checkers disagree about it. A heading whose content is a **described picture** — an agency masthead — counts as a heading, using its alt text; an undescribed one is left to the alt-text check rather than charged twice.

### Grade Scale

| Grade | Score Range | Label             |
| :---: | :---------: | ----------------- |
| **A** |   90–100    | Excellent         |
| **B** |    80–89    | Almost there      |
| **C** |    70–79    | Needs Improvement |
| **D** |    60–69    | Poor              |
| **F** |    0–59     | Failing           |

### Severity Levels

Each category receives a severity based on its individual score:

| Severity | Score | Meaning |
| --- | :--: | --- |
| No issues found | 100 | The automated checks for this category found nothing at all. Reserved for a perfect 100 with nothing else to report — a category scoring 90–99 still has at least one finding. |
| No scored issues | 100 | Nothing counted against the score, but the category still carries something worth reading — an unscored advisory (a best-practice note or a hand-check flag). Since v1.149.x a 100 with an open advisory always reads this way, never "No issues found". |
| Minor | 70–99 | Small improvements recommended. |
| Moderate | 40–69 | Should be addressed before publishing. |
| Critical | 0–39 | A significant barrier to access — must be fixed. |

### Reference Standards

- [WCAG 2.1 Quick Reference](https://www.w3.org/WAI/WCAG21/quickref/) — the version the reports name
- [WCAG 2.2 Quick Reference](https://www.w3.org/WAI/WCAG22/quickref/)
- [What's New in WCAG 2.2 (W3C)](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/)
- [ADA Title II Final Rule (2024)](https://www.ada.gov/resources/2024-03-08-web-rule/)
- [Illinois IITAA 2.1 Standards](https://doit.illinois.gov/initiatives/accessibility/iitaa/iitaa-2-1-standards.html)
- [Section 508 Standards](https://www.section508.gov/manage/laws-and-policies/)
- [PDF/UA (ISO 14289-1)](https://pdfa.org/resource/pdfua-in-a-nutshell/)
- [Matterhorn Protocol 1.1 (PDF Association)](https://pdfa.org/resource/the-matterhorn-protocol/) — 31 checkpoints / 136 failure conditions; the landing page's checkpoint-by-checkpoint coverage disclosure is measured against it

Scoring counts only WCAG 2.1 Level A/AA success criteria — the standard ADA Title II and the Illinois IITAA 2.1 require. The audit also checks documents against WCAG 2.2 AA (a strict superset) for the manual-review disclosure list; nothing 2.2 added is ever counted in a score. ADA Title II digital accessibility compliance is due April 26, 2027 for public entities serving 50,000 or more people, and April 26, 2028 for smaller entities and special district governments (DOJ interim final rule, April 20, 2026). All scoring constants live in `audit.config.ts`. WCAG 2.1 is the displayed standard. To display 2.2 instead, set `WCAG_VERSION=2.2` and redeploy (API reverts on restart; the web UI reverts on rebuild).

## Best Practices Are Extra Credit Only

The **Best practices** section lists a practice only when the reader can act on it or take credit for it — **worth doing** or **met**. Nothing else appears.

Everything the grade already handled is excluded, in both of the ways that happens: a row whose own defect is a scored WCAG failure (a two-axis table with no `/Scope`, an empty bookmark outline) belongs in the action plan, and a practice the checker could not judge *because* a scored failure blocked it (heading level order, on a document with no heading tags at all) is not extra credit anyone could attempt. `evaluateBestPractices` filters to `met`/`not-met`; `detect()` still evaluates every practice, and still reports what it found.

This replaced three labels tried in a single afternoon, each wrong in a different direction: **NOT APPLICABLE** on a defect that had just cost points; **COUNTED IN YOUR SCORE** beside practice names that are never scored (skipping heading levels is Matterhorn 14, and the analyzer's own finding says "not a WCAG 2.1 failure, so your grade is not affected"); **NOT CHECKED** beside a category the same page had scored 0 and named 1.3.1 against. All three were attempts to *describe* rows that belonged elsewhere. Not listing them needs no label and cannot mislead.

Consequences worth knowing:

- **The section shrinks, sometimes a lot.** A 57/F annual report went from 19 rows to 6.
- **A clean document can still show rows** — `met` rows are credit for things done right that the grade never asked for.
- **The ⓘ "why wasn't this checked" control is gone**, along with the not-checked and not-applicable rows it explained.
- **A stale witness never claims credit**: the era gate turns an out-of-date MET into `not-checked`, which the filter then drops entirely.
- **"Also noted in this report" works per line, not per category** (2026-09-02): an advisory no row reads is listed even when some other row covers its category — the unattributable-link advisory, whose own text names a possible 4.1.2/1.1.1 failure, used to vanish that way.
- **Two rows joined the PDF catalog on 2026-09-02** — "Descriptive document title" (a title that names the document inside file-name machinery is no longer a scored F25 failure; whether it describes the document well is a person's call) and "Outline starts at H1" (PDF/UA 7.4.2, which the step-by-step level check cannot see). "Document title shown in viewers" no longer renders as extra credit on a report where the flag earned title points. One defect reads WORTH DOING once, not twice (mixed heading conventions; a workbook with no defined table). 43 practices: PDF 21 · Word 9 · PowerPoint 5 · Excel 8 (PowerPoint's descriptive-link row, 2026-09-01, and bare-layout-grid row, 2026-10-06, joined after this line was first written).

## About Menu and Feedback

Since v1.185.0 the header's last item is an **About** menu: a button that shows a list of ordinary links, so Tab, Enter and Escape work as expected. On a narrow screen it opens inside the site menu.

| Entry | What it does |
| --- | --- |
| **About this tool** (`/about`) | What the tool does, who runs it, its version, and where to read more. A button checks for the latest update: if there is one the page reloads onto it (asking first when an audit or a report is open), and if not it says "You have the latest update" |
| **Report an issue** (`/report-issue`) | Emails a problem to the people who run the tool |
| **Request a feature** (`/request-feature`) | Emails a suggestion |
| **Update available** | Shown only when the server is running a newer version than the open page (`version` in `/api/health`). It never reloads by itself, it is not offered while leaving would cancel an audit, and it asks first when the tab holds an audit, a report, a batch or a comparison, because a new version cannot reopen them |
| **Status** (`/status`) | The service status page (moved here from the top row) |

The two forms ask for **no name**. An **email address is optional**, only for someone who wants a response: it becomes the message's Reply-To, the email says that nobody has checked it, and it is neither stored nor logged here nor saved in the browser with the draft. Technical details (versions, engine status, browser, system, screen, theme, language, time zone, and the kind of page the visitor came from, with report identifiers removed) are shown before sending and can be switched off. The text is kept in the visitor's browser until it is sent or cleared. The server stores only the times of recent messages, and logs nothing the visitor wrote. The email begins by saying that an unidentified visitor wrote it, and every line of theirs is wrapped and quoted, so it cannot pass for the app's own text. Setting it up: [Configuration](#configuration). What is kept, and where: § 7 of the [data-retention policy](https://audit.icjia.app/data-retention#retention-table).

## Leaving the Page Mid-Audit

A single-file audit runs as a **server-side job**, not as work owned by the browser tab: `POST /api/analyze-job` returns a job id and a one-time key, the pipeline runs to completion on the server whether or not anyone is watching, and the finished report waits in memory until a page collects it, for at most `ANALYZE_JOB.TTL_MS` (10 minutes) — a timer removes an uncollected report at that limit or up to a minute before it, whether or not anyone else is using the site. A collected report stays for `ANALYZE_JOB.COLLECT_GRACE_MS` (one minute) more, so the page can ask again when the response that carried it was lost.

Since **v1.147.0** the page keeps that id and key in the browser's per-tab `sessionStorage`, so a real page load no longer discards the work. Following the header's **status light** to the status page (a Nitro server route, so a genuine document navigation), reloading, or clicking any in-app link and coming back all rejoin the same job — and a report that had already arrived is re-rendered from the copy the browser kept, with nothing uploaded twice. What the browser holds is named in full on `/data-retention` § 8: while running, the job id, its key, and the file's *name*; once finished, the report JSON (75–100 KB on real agency documents). Never the file itself.

Three consequences worth knowing:

- **The "you will lose this audit" warning got narrower, not louder.** It now appears only when leaving would genuinely destroy something: a **batch still running** (a client-side queue holding the files themselves), a **finished batch too large for the tab's storage** (a finished batch is otherwise kept and restored — see [Batch Upload](#batch-upload) — and the page says in words why it is asking), the **synchronous fallback** used by an older API with no job endpoints, or a tab where `sessionStorage` could not be written (blocked site data, full quota — the page checks the write's return value rather than assuming it worked). Warning about a recoverable audit would describe a loss that does not happen, and a dialog that cries wolf gets clicked through.
- **The status light's link opens in a new tab only in those same cases.** It opened one unconditionally once and was changed back because it left a stray tab behind on every visit; the cost is now paid only when it buys something.
- **A stored session is discarded if the app version changed**, so a deploy landing mid-session can never render a report shaped for an older build.

**A long PDF shows which page is being read (v1.189.0).** pdf.js reads every page twice — its text, then what it paints — and the child process that runs it reports the page it is on, at most every 250 ms. The job keeps only the latest numbers (`pages: { pass, page, of }` on the poll response, in the OpenAPI description), and the progress overlay shows them under the running step: "Reading the text: page 74 of 246", then "Checking images and layout: page 129 of 246". Numbers only: nothing from the document travels this way, and the API process checks each message (a pass of 1 or 2, whole numbers, the page within the count) before it is kept.

## Batch Upload

Upload up to **25 files** (PDF, Word, PowerPoint, or Excel) at once. The page sends two files at a time; since v1.192.0 the server checks one document per address at a time (the other waits its turn), so a batch is analyzed one file after another and results appear in a **file scoreboard** — a row of report cards, one per file, each showing a grade ring in the grade's color, the score out of 100, and the filename — above a **batch summary table** that puts every file side by side. Select any card, or a filename in the table, to read that file's full report, export, or share.

### How it works

- **Drop or select multiple files** — the drop zone accepts multiple PDF, Word, PowerPoint, or Excel files. Files are staged with a preview list before analysis begins. In a mixed selection, a file of an unsupported type is named in a "left out" notice with the reason, and the supported files carry on. A file over 25 MB, or a selection that would pass the 25-file cap, is refused with a message that says which.
- **Browser-run queue, server-side jobs** — there is no batch endpoint and no server-side batch queue. The browser sends each file through the same job endpoints a single upload uses (`POST /api/analyze-job`, then `GET /api/analyze-job/:id` to collect the answer), at most 2 files in flight; the server runs one per address at a time (`ANALYSIS.MAX_RUNNING_PER_CALLER`) and holds the other in line. If a deployment has no job endpoints, the whole batch falls back to the synchronous `POST /api/analyze` — found out once, on the first file.
- **Busy is not failed** — a `429` (rate limit) or `503` (both analysis slots taken) is a request to wait, not a verdict on the file. The page waits for the server's `Retry-After` (or 4 s, 8 s, 16 s, 32 s, 64 s without one; never more than 90 s per wait), says so beside the file, and tries it again — up to 6 attempts in total before the file is marked failed. Cancelling ends the wait at once (`utils/batchRun.ts`).
- **Per-file progress** — a progress view shows each file's status (queued, processing, done, error) with grade badges as they complete.
- **Scoreboard results** (`BatchFileSwitcher.vue`, since v1.80.0) — after processing, a row of per-file report cards switches between reports; every card, active or not, carries full card chrome (the previous thin tab strip styled inactive tabs as near-invisible muted text, and users reported not seeing the second file at all). The cards are a labelled group of ordinary buttons, the current one marked with `aria-current` — not ARIA tabs, which promise arrow-key movement and tab panels the scoreboard never had. The completion message is the scoreboard's own header, not a separate banner. Export and share work on the active file's result.
- **Batch summary table** (`BatchSummaryTable.vue`, `utils/batchSummary.ts`) — one row per file: filename, format, the document's overall grade and score, its Critical / Moderate / Minor counts, the top issue, and a status in words (Done, Failed, Cancelled). The score column sorts. **Download summary (CSV)** saves the same rows as `accessibility-batch-summary-YYYY-MM-DD.csv` — UTF-8 with a byte order mark so Excel opens it cleanly, and any cell a spreadsheet would run as a formula is prefixed with `'`.
- **A finished batch survives a reload** — the finished reports' JSON and each file's name and size are kept in the tab's `sessionStorage` (`utils/batchSession.ts`), never the files themselves, and restored on the next page load. A batch whose JSON is larger than 3,000,000 characters is not stored; the page warns before the tab is closed or reloaded instead. A stored batch is discarded after 12 hours or when the app version has changed.
- **Single file unchanged** — dropping a single file works exactly as before (no scoreboard, no staging step).

### Limits

| Constraint          | Value            | Enforced by                           |
| ------------------- | ---------------- | ------------------------------------- |
| Max files per batch | 25               | Frontend (`DropZone.vue`, from `BATCH.MAX_FILES`) |
| Max file size       | 25 MB each       | Frontend + multer + nginx             |
| Concurrent uploads  | 2                | Frontend queue + server semaphore     |
| Rate limit          | 500/hour per IP (5000/hour with a privileged token; privileged answers served from a stored report are not counted, since v1.167.0) | Server (`analyzeLimiter`) |

**Note:** the cap is one number — `BATCH.MAX_FILES` in `audit.config.ts` (25). The drop zone and the copy beneath it both read it through `runtimeConfig.public.batchMaxFiles`, with the constant itself as the fallback; `dropZoneLimits.test.ts` pins the behaviour. A full batch is 25 of the 500 analyses an address may request in an hour.

## Analyze from URL

`POST /api/analyze-url` — audits a document (PDF, Word, PowerPoint, or Excel) by URL instead of upload. Two surfaces (a third, the link form on the home page, was **removed in v1.182.0**: it existed from v1.176.0, was opened to any public website in v1.180.0, and the owner withdrew it the same day — the site takes uploaded files only):

1. **API** — `POST /api/analyze-url` with body `{ "url": "..." }` returns the same `AnalysisResult` shape as `POST /api/analyze`.
2. **A prefilled link** — visiting `https://audit.icjia.app/?prefill=<url>` runs the same audit on page load. The `prefill` parameter is removed from the address as soon as it is read (no new history entry), so a reload or the Back button does not run the audit a second time or take the page back from a newer report. It runs **only when the address is on the approved list below**; for any other address the page sends nothing to the server and says to upload the file. This is how ICJIA's own tools (`filecap-cli`) hand a document over.

The prefilled link runs under the same ownership model as an upload: each request has its own abort signal, so Start over or a new upload cancels it and a late answer never lands on a page that has moved on.

The prefilled link is the server-side complement to the "Audit Link" column that [filecap-cli](https://github.com/ICJIA/filecap-cli) generates in its HTML/CSV reports. Each report row produces a link like `https://audit.icjia.app/?prefill=https%3A%2F%2Fexample.com%2Freport.pdf`; clicking it runs the audit automatically.

### Using the API

```bash
curl -X POST https://audit.icjia.app/api/analyze-url \
  -H "Content-Type: application/json" \
  -d '{"url": "https://icjia.illinois.gov/documents/2024/annual-report.pdf"}'
```

No credential is required — the endpoint is public and rate-limited per IP (same limiter as `/api/analyze`). Anonymous callers are restricted to the URL allowlist below; a request presenting the deployment's fleet service token (`Authorization: Bearer <API_PRIVILEGED_TOKEN>`) bypasses the allowlist and gets the generous rate tier.

Failures use the same error mapping as an upload, and every error body carries a stable `code` — `URL_NOT_ALLOWED` for an address outside the allowlist or on a private network, `FETCH_FAILED` when the document could not be fetched, `FILE_TOO_LARGE`, `FILE_EMPTY` (the document has nothing in it to check), `UNSUPPORTED_TYPE`, `FILE_ENCRYPTED` for a password-protected PDF, `FILE_UNREADABLE`, `TIMEOUT`. The full list is under [Error responses](#error-responses).

### URL allowlist

Only ICJIA-affiliated and Illinois state government URLs are accepted by default. Each entry matches the host exactly **or** any subdomain of it.

| Allowed host | Coverage |
| --- | --- |
| `illinois.gov` | every Illinois state agency subdomain (e.g., `icjia.illinois.gov`, `idph.illinois.gov`, `doit.illinois.gov`) |
| `icjia.cloud` | `*.icjia.cloud` (ICJIA-owned services) |
| `icjia.app` | `*.icjia.app` (production `audit.icjia.app` and siblings) |
| `icjia-api.cloud` | `*.icjia-api.cloud` (`agency`, `dvfr`, `i2i`, `vpp`, `infonet`, etc.) |
| `ilheals.com` | `*.ilheals.com` (program partner) |

Look-alike domains are rejected — `illinois.gov.evil.com` does *not* match `illinois.gov` (no dot before the allowed host) and `fakeillinois.gov` does not match either (no subdomain separator).

Operators can extend the list without a code change via the `ANALYZE_URL_ALLOWED_HOSTS` environment variable (comma-separated hostnames).

A request carrying a valid `API_PRIVILEGED_TOKEN` (`Authorization: Bearer <token>`) **bypasses the allowlist entirely** and may audit any _public_ URL — the private/reserved-IP SSRF block (below) still applies to it. See [§ Security](#security).

### SSRF protection

Even if a hostname passes the allowlist (or the service token is presented), the endpoint hard-rejects:

- `localhost`, `127.0.0.1`, `0.0.0.0`, `::1`
- `*.local`, `*.internal`
- RFC1918 private ranges (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`)
- Link-local (`169.254.0.0/16`)

### Limits

| Constraint | Value | Note |
| --- | --- | --- |
| Max file size | 25 MB | Fetched content (matches the direct-upload cap as of v1.27.0) |
| Fetch timeout | 30 s idle, 60 s overall | Same as bulk-from-inventory |
| Rate limit | shared with `/api/analyze` (`analyzeLimiter`) | |

## Fleet Document Auditing

`POST /api/audit-url` — combined "audit a document by URL **and** persist a shareable report" endpoint — designed for fleet-audit automation that emits one row per document (PDF, Word, PowerPoint, or Excel) into an HTML/CSV inventory and needs both the scores and a stable link to the full report.

The difference from `/api/analyze-url`:

| Endpoint | Returns | Persisted? | Best for |
| --- | --- | --- | --- |
| `POST /api/analyze-url` | full `AnalysisResult` (every category + finding) | no | one-off programmatic auditing, the `?prefill=` hand-off, deep inspection |
| `POST /api/audit-url` | trimmed scalar payload + `reportUrl` | yes (365 days; a document's reports are kept only from the two newest engine versions that checked it — v1.192.1) | fleet inventory enrichment — CSV cells + click-through links |
| `POST /api/bulk-from-inventory` | per-file scores in a manifest | yes | when you already have a filecap NDJSON inventory |

### Request

```bash
curl -X POST https://audit.icjia.app/api/audit-url \
  -H "Authorization: Bearer $API_PRIVILEGED_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"url": "https://icjia.illinois.gov/documents/2024/annual-report.pdf"}'
```

The `Authorization` header is optional: the endpoint is public and rate-limited per IP, but fleet automation typically presents the deployment's [fleet service token](#api-access--the-fleet-service-token) for the generous rate tier and the URL-allowlist bypass. Pass `"force": true` (body field) or `?force=true` (query) to bypass the hash dedup and force a fresh audit even if an unexpired cached report exists for the same content.

### Response (`200 OK`)

Every top-level field is a scalar or a `{ score, grade }` pair — ready to flatten into CSV without nested parsing.

```json
{
  "filename":        "annual-report.pdf",
  "pageCount":       42,
  "audited":         "2026-05-18T15:32:11.000Z",
  "strict":    { "score": 67, "grade": "D" },
  "practical": { "score": 67, "grade": "D" },
  "reportId":        "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6",
  "reportUrl":       "https://audit.icjia.app/report/a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6",
  "reportExpiresAt": "2027-05-18T15:32:11.000Z",
  "cached":          false
}
```

`practical` is an **alias of `strict`** since v1.21 — the two objects always carry identical values; the field is kept so older fleet CSV headers keep working.

`cached: true` indicates a hash-dedup hit — the same file content was previously audited by the engine version now running, the existing `reportUrl` is being returned, and no new audit ran. The scores in a cached answer are regraded to the **current** scoring model before they're returned (v1.78.1), exactly as `/report/:id` regrades on read — a cached row and the report page it links to always state the same number. `false` indicates a fresh audit + persist.

### Hash dedup (Policy A)

After fetching the file the server computes `sha256(bytes)` and looks for an unexpired `shared_reports` row matching the same content hash (since v1.68.0 the dedup keys on the hash alone — there is no caller identity to key on). On a hit, the cached `reportId` / `reportUrl` are returned and no new audit runs — runs on the same engine version return the same URL for unchanged files (clean CSV diffs); after a release the document is audited again and gets a new report and link — while the score/grade pair is re-derived under the current scoring model at answer time (v1.78.1), so re-runs pick up scoring refinements without losing the stable link.

When the file content has changed (different hash) a fresh audit runs and produces a new `reportId`. A document's reports are kept from the two newest engine versions that checked it, for up to 365 days; a link to a report from an older version answers "report not found" (v1.192.1).

### Flatten to CSV with `jq`

```bash
curl -sS https://audit.icjia.app/api/audit-url \
  -H "Authorization: Bearer $API_PRIVILEGED_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"url": "https://icjia.illinois.gov/documents/2024/annual-report.pdf"}' \
  | jq -r '[.filename, .pageCount, .strict.score, .strict.grade, .practical.score, .practical.grade, .reportUrl, .reportExpiresAt] | @csv'
```

Header row to put at the top of your inventory CSV:

```csv
url,filename,pageCount,strictScore,strictGrade,practicalScore,practicalGrade,reportUrl,reportExpiresAt
```

### Limits

Same as `/api/analyze-url` (25 MB file cap, 30-second fetch timeout, `analyzeLimiter` rate limit). Same SSRF allowlist applies — extend via `ANALYZE_URL_ALLOWED_HOSTS` env var when adding sites to the fleet inventory.

### Companion: page audits

`POST /api/audit-url-page` (JSON body: `{ "url": "...", "force": false }`) is the same idea for **HTML pages** instead of documents: it renders the URL in headless Chromium, runs axe-core against the rendered DOM, persists a shareable report, and returns the same `{ score, grade, reportUrl }` shape plus an axe summary. The fleet pipeline uses it to answer "is the page that links to this file accessible too?". Same hash-dedup (keyed on the normalised URL). It needs the service token (`Authorization: Bearer <API_PRIVILEGED_TOKEN>`) and answers `403` without it: it opens a live page in a browser on the server, and nothing on the site uses it.

## Bulk Inventory Scoring

`POST /api/bulk-from-inventory` — accepts a [filecap](https://github.com/ICJIA/filecap-cli) NDJSON inventory and scores every file in it server-side in one request. The server fetches each file by its public URL, runs the existing `analyzeDocument` pipeline (PDF, Word, PowerPoint, or Excel — dispatched by detected content type), saves a shareable report, and returns a manifest with per-file scores, grades, and report links.

**No credential required.** The endpoint is public and rate-limited per IP; presenting the deployment's fleet service token (`Authorization: Bearer <API_PRIVILEGED_TOKEN>`) unlocks the generous rate tier.

### How it works

1. Generate an inventory with filecap: `filecap scan ... --public-url-base https://yoursite.com/uploads -o inventory.ndjson`
2. POST the inventory:

```bash
# Option A — raw NDJSON (Content-Type: text/plain, max 5 MB)
curl -X POST \
  -H "Content-Type: text/plain" \
  --data-binary @inventory.ndjson \
  https://audit.icjia.app/api/bulk-from-inventory \
  > scores.json

# Option B — JSON body (max 1 MB; use Option A for a larger inventory)
curl -X POST \
  -H "Content-Type: application/json" \
  -d '{ "inventory": "<NDJSON string>" }' \
  https://audit.icjia.app/api/bulk-from-inventory \
  > scores.json
```

3. The response is a `{ summary, results }` manifest where each entry maps a file path to its score, grade, `reportId`, and a `reportUrl` — the absolute address of the shareable report page (`https://audit.icjia.app/report/<id>`), the same link shape `/api/audit-url` returns. An entry that failed carries `error` (a sentence) and `errorCode` (one of the codes under [Error responses](#error-responses), for example `FILE_ENCRYPTED`, `URL_NOT_ALLOWED` or `TIMEOUT`) in place of the score fields.

### Limits

| Constraint              | Value    | Note                                                     |
| ----------------------- | -------- | -------------------------------------------------------- |
| Max inventory size      | 5 MB     | As `text/plain`; an inventory inside a JSON body stops at the 1 MB JSON limit, and the `413` says so |
| Max files per request   | 100      | Entries beyond 100 are not audited; `summary.skipped` counts them |
| Max file size           | 25 MB    | Per file — the upload cap, `ANALYSIS.MAX_FILE_SIZE_MB`   |
| Fetch timeout           | 30 s     | Per file; timed-out entries are recorded as errors       |
| Rate limit              | 3 requests/hour per IP | Its own budget (`RATE_LIMITS.bulk`), because one request fans out into up to 100 fetches and audits |

The first four live in `BULK_INVENTORY` (and `ANALYSIS`) in `audit.config.ts`.

### Considerations

- **Serial processing.** Files are scored one at a time to respect the 2-at-a-time semaphore in `pdfAnalyzer.ts` (shared across all four formats). Large inventories (50+ files) can take several minutes inside a single HTTP request.
- **Access model.** The endpoint is public and rate-limited per IP; there are no user credentials (see [API Access & the Fleet Service Token](#api-access--the-fleet-service-token) for the one service token that exists).
- **Same URL policy as the other URL endpoints.** Every entry is fetched through the SSRF-hardened fetcher with the same host allowlist as `/api/analyze-url` and `/api/audit-url`, checked on every redirect hop; an entry outside it is recorded as an error with `errorCode: "URL_NOT_ALLOWED"`.

## API Access & the Fleet Service Token

**Every API endpoint but one is public.** The exception is `/api/audit-url-page`, which needs the service token since v1.202.1. There are no user credentials — no session cookies, no personal access tokens (the `fap_` PAT system was removed in v1.68.0 along with the rest of the auth stack, and the `access_tokens` table no longer exists). Abuse is bounded by per-IP rate limits, the 2-slot analysis semaphore, size caps, and the SSRF controls, exactly as before.

One service credential remains, unchanged: **`API_PRIVILEGED_TOKEN`**.

| Property | Detail |
| --- | --- |
| What it is | A single static bearer token set in the server environment (`API_PRIVILEGED_TOKEN` in PM2 env / `/etc/environment`) — a **service credential for fleet automation, not a user account** |
| How it's sent | `Authorization: Bearer <token>` on the audit endpoints |
| What it grants | (1) the generous rate tier (5000/hr analyze, 1000/min global, vs. 500/hr / 100/min per anonymous IP); (2) a bypass of the ICJIA / illinois.gov URL allowlist on the URL-audit endpoints |
| What it never bypasses | The private/reserved-IP SSRF block, the size caps, and the concurrency semaphores — a leaked token cannot reach internal services |
| Comparison | Constant-time; the token is read from the environment, never logged or persisted |
| Unset | Feature off — every caller gets the strict anonymous tier (fail-safe) |

Headless workflows (e.g. the [@icjia/filecap](https://github.com/ICJIA/filecap-cli) `audit-enrich` command, or the fleet-audit pipeline) call the same endpoints, presenting the service token when a deployment has issued them one. Web-page audits (`/api/audit-url-page`) always need it.

### Machine-readable description

**`GET /api/openapi.json`** returns an OpenAPI 3.1 description of the public API: paths, methods, parameters, status codes, and the one error shape. It is hand-written (`apps/api/src/services/openapi.ts`) and pinned so it cannot go stale — `openapi.test.ts` walks the routes the app really mounts and fails when one is missing from the document or the document describes one that does not exist. The audit result itself is described by its load-bearing fields and left open; its full type lives in `packages/shared`.

### Error responses

Every JSON error has one shape:

```json
{ "error": "A sentence for a person.", "details": "An optional second sentence.", "code": "FILE_ENCRYPTED" }
```

`error` and `details` are written for people and may be reworded; **`code` is the part to branch on**. A route names the code when it knows more than the status says; any error body that reaches the client without one is given the status's default code, so no route can send a code-less error (`services/apiError.ts`, pinned by `errorCodes.test.ts`). The 22 codes:

| Code | Typical status | Meaning |
| --- | --- | --- |
| `INVALID_REQUEST` | 400 | The request is missing something or is malformed |
| `URL_NOT_ALLOWED` | 400 | The address is outside the allowlist, on a non-standard port, or points at a private network |
| `UNSUPPORTED_TYPE` | 400 / 422 | Not a PDF, Word, PowerPoint or Excel file (422 when a fetched URL turns out not to be one) |
| `FORMAT_DISABLED` | 415 | The format is switched off on this deployment |
| `AUDIT_REQUIRED` | 403 | Remediation was asked for a file that has not been audited recently |
| `FORBIDDEN` | 401 / 403 | Refused |
| `NOT_FOUND` | 404 | No such route, report or job — or the job's token was missing or wrong |
| `METHOD_NOT_ALLOWED` | 405 | Wrong HTTP method |
| `NOT_READY` | 409 | The job has not finished |
| `DOWNLOAD_IN_PROGRESS` | 409 | The remediated file is already being sent to another request |
| `GONE` | 410 | The report or output has expired and been deleted |
| `FILE_TOO_LARGE` | 413 | Over the size cap |
| `FILE_ENCRYPTED` | 422 | A password-protected PDF |
| `FILE_UNREADABLE` | 422 | Corrupt, or not parseable |
| `FILE_EMPTY` | 422 | The document has nothing in it to check: no pages, blank pages, no slides, an empty workbook or an empty Word body (v1.192.0) |
| `RATE_LIMITED` | 429 | Too many requests from this address; `Retry-After` says how long to wait |
| `CLIENT_CLOSED` | 499 | The caller went away before the answer |
| `FETCH_FAILED` | 502 | A document or page could not be fetched by URL |
| `SERVER_BUSY` | 503 | Both analysis slots (or the remediation queue) are taken; `Retry-After` is set |
| `SHUTTING_DOWN` | 503 | The API is restarting; `Retry-After` is set |
| `TIMEOUT` | 504 | The analysis or fetch ran out of time |
| `INTERNAL` | 500 | A fault on the server |

Uploads and URL audits share one error mapping, so the same failure reads the same on every path: a password-protected PDF is `422` / `FILE_ENCRYPTED` on `/api/analyze`, `/api/analyze-url`, `/api/audit-url`, in a bulk-inventory entry, and in the remediation preflight (which used to answer a plain 500). `429` and `503` are the same on every route: the error shape plus a `Retry-After` header.

### Request ids

Every response carries an **`X-Request-Id`** header — a random UUID with nothing about the caller in it. While the request is handled, every line the error log writes is tagged `[req <id>]`, so a person reporting a failure can quote the header and an operator can find the lines. It is not an access log: nothing is written for a request that logs no warning or error, and an `X-Request-Id` the caller sends is ignored.

### Remediation download

`GET /api/remediate/:jobId/download?token=…` is **single-use, and the use is a completed download**:

- **`HEAD`** returns the headers a `GET` would and changes nothing — link scanners in mail and chat tools send one before a person ever clicks.
- **`GET`** marks the job used and deletes its files only once the whole file has been sent. A download that is cut off part-way can be tried again until the output's normal expiry (`REMEDIATION.OUTPUT_TTL_MS`, 30 minutes). The file is deleted at that limit, never after it — a separate check runs every 30 seconds (`REMEDIATION.EXPIRY_CHECK_INTERVAL_MS`) and deletes each file at its limit or up to 30 seconds before — and a request after the limit gets `410`.
- **Two `GET`s at once** — the second gets `409` / `DOWNLOAD_IN_PROGRESS` while the first is being sent; after it completes, `410`.
- **A missing or wrong token** gets the same `404` as an unknown job, in every job state — as `/status` and `/receipt` do — so nothing about a job is told to a caller who does not hold its token. With the token: `409` when the job has not finished, `410` when the output is gone.

### Restarts

On `SIGTERM` or `SIGINT` the API stops gracefully (`services/shutdown.ts`): new requests are answered `503` / `SHUTTING_DOWN` with `Retry-After: 15`, the retention sweep's timer stops, and work already in flight — open requests and audits still running after their `202` — is given up to 30 seconds (`SHUTDOWN.DRAIN_DEADLINE_MS`) to finish. Page-audit browsers and the database are then closed and the process exits. A second signal exits at once, and a backstop ends the process 5 seconds after the deadline whatever happens. PM2's `kill_timeout` for the API (40 seconds) is set above that total in `ecosystem.config.cjs`, and `ecosystemConfig.test.ts` fails if the two disagree. The web page's batch queue treats the `503` as "wait and try again", so a deploy in the middle of a batch does not fail its files.

## Activity Export

Since v1.88.0 the retention sweep writes **one CSV per calendar day** (America/Chicago) of the `audit_log` table into **`logs/activity-YYYY-MM-DD.csv` at the repository root** on the server — one `ls` from the application root for an operator with `less`, and a file a manager can open in Excel (`ACTIVITY_LOG_DIR` overrides the location; `logs/` is git-ignored and survives deploys). It is **derived** from the database (never a second source of truth), kept for the usage log's own **365 days** (`SHARED_REPORTS.AUDIT_LOG_RETENTION_DAYS` — there is no separate setting), pruned by file-name date, **not** included in the nightly backup, and **not served** by any route.

Columns: `id, timestamp_utc, timestamp_chicago, event, filename, score, grade, content_hash, tier, reason` — the pinned allow-list in `apps/api/src/services/activityCsv.ts`. `tier` is `trusted-tool` / `public` / `unknown`; `reason` is set only on `*-failed` rows. RFC 4180 quoting, a formula-injection guard, a UTF-8 BOM, LF line endings.

The first sweep after deploy materialises the whole window from the rows still in the database; a missed midnight heals itself; a complete day's file is never rewritten (delete it to regenerate).

**`./logs.sh` — the quick way.** A script at the repo root reads both kinds of file with one set of commands, **from your laptop** (no local `logs/`, so it runs the command on the server over SSH and streams the result back — `--copy` fills *your* clipboard, `pull` downloads a CSV) **or on the server**. A bare `./logs.sh` shows the **500 most recent audits, newest first, across as many days' files as it takes** (`recent N` or just `./logs.sh 200` for a different count); then `activity [DATE]`, `failed [DATE]`, `docs [N|DATE]`, `doc PATTERN`, `errors [DATE]`, `grep PATTERN [DATE]`, `tail`, `list [N]` (the files), `pull DATE`, and `help` (the script's own header: every command, the DATE shape with accepted and rejected examples, every format, worked examples for the loop commands). **`docs` makes the remediation loop visible**: it groups the same rows by document and prints one line per file audited 2 or more times — runs, distinct versions (content hashes), first and last score, and the change between them, newest activity first (documents audited once are left out and counted in the caption; failed audits are not counted). **`doc PATTERN`** is the drill-down: every audit of one document, oldest first, across every day on file — failed attempts included — matched by file-name fragment (case-insensitive) or content-hash prefix (6+ hex characters). `tail` started before the day's first error now says so and waits for the file instead of surfacing tail's `cannot open` warning. DATE is `YYYY-MM-DD` in America/Chicago, or the words `today` / `yesterday`; a bare date is a shortcut for `activity DATE`. Formats `--table` (terminal default, the CSV parsed properly), `--csv`, `--tsv`, `--md`, `--copy`. Because a day's file is written just after midnight, the newest audits on file are yesterday's — the table says so. `logsSh.test.ts` runs the real script against a fixture directory. Since v1.88.1 the sweep also logs one `[sweep] …` summary line at every startup (and whenever an interval sweep did anything), so `pm2 logs` answers "did it run?".

**Error log.** The same directory holds `errors-YYYY-MM-DD.log` — a tee of everything the API process writes to stderr (`console.error`/`console.warn`, formatted as the terminal shows it, stacks included), installed at startup so a fault can be diagnosed without PM2: kept **30 days** (`ACTIVITY_EXPORT.ERROR_LOG_RETENTION_DAYS`), capped at 50 MB per day (a crash loop cannot fill the disk), not backed up, never served. The activity CSV gives the one-word `reason`; the error log gives the message and stack. Runbook: [`docs/activity-export.md`](docs/activity-export.md). Design: [`docs/superpowers/specs/2026-08-22-activity-export-design.md`](docs/superpowers/specs/2026-08-22-activity-export-design.md).

## Report Views

Since v1.54.0 every report — the live result and shared report pages alike — renders in one of two views, switched by a **Simple / Technical** control (called "Visual / Detailed" until v1.198.0) (in the report's hero in the Simple view; a full-width chooser above the report in the Technical view). Every report opens on the Simple view for everyone, every time (v1.61.1) — the choice deliberately does not persist, because the action plan lives in the Simple view and a sticky technical choice once hid it from the person who needed it.

- **Simple view (default)** — a poster-style layout written for non-technical document authors: a grade block (the letter at poster scale on the brand colour, the score at its foot) beside a plain-English verdict that leads with the blocker when there is one ("Not ready to publish — 2 critical issues") and otherwise says what the tool can vouch for ("Passed the automated checks", with "A person still needs to check it before it is published" under it; never "ready to publish"), color-coded severity count tiles, a two-standards strip naming the WCAG 2.1 verdict, an **About this document** card (the stored document metadata — source application, dates, author — with a line naming which app the fix steps target and why; the Technical view's Document Metadata panel carries the same line), and a numbered **action plan** ordered by severity, with a per-step fix-time chip and a plan-wide "typically under N minutes" total when every step is estimable (fix-time estimates derive from the report's own counts; judgment work is never timed). One step is open at a time; each carries big severity-colored step numbers, a plain-language "why it matters," fix routes for the source document (Word / PowerPoint / Excel — or InDesign, when the PDF's stored Creator metadata says InDesign made it) and — for PDFs — an Acrobat route that prefers the report's own document-specific steps, and WCAG criterion chips linking into the evidence, plus a version note naming the exact Word/Acrobat/InDesign versions the steps were verified against (with an IDS contact line for mismatched menus). "Where the score comes from" bars carry the score table's full data (score and severity per category, not-scored reasons — no per-category letter: since 2026-09-01 the only grade letter anywhere is the document's own, because a letter beside a category score gets read as the document's grade), and a single **Full technical report** expander holds the WCAG criteria detail, executive summary, audit-scope caveat, detailed findings with evidence, PDF/UA checks, methodology, and document metadata.
- **Layout of the Simple view (v1.178.0, "verdict first")** — the page answers a first-time reader's questions in order. **(1) Can I publish this?** The verdict is the largest text in the hero ("Not ready to publish"), followed by one plain sentence counted in *fixes* — "4 fixes needed to meet WCAG 2.1 A/AA." — the same unit the plan and the "See the 4 fixes" button use. A fix is "needed" only when its category produced a failing WCAG 2.1 criterion; any other step is counted as "more recommended". **(2) What counts, and what cannot be checked:** the two-standards strip beside a short amber "What it cannot check" block. The strip counts fixes too ("4 fixes needed to meet WCAG 2.1"); how many criteria and categories they cover is in the technical report. **(3) The work:** "What to fix, in order" in the wide column, every step closed until "Show how" is pressed, with the line "“Minor” means smaller, not optional." when a required fix is Minor, with **"Where the points went"** beside it — the category bars, the ones with something to fix first, each linked to its step (a category with nothing to fix is drawn in green; grey is kept for the categories that are not scored), and the fix-progress meter under them. **(4) What a person still has to do:** one amber section holding "Still worth checking by hand" and the full "checks a subset" explanation. **(5) "More in this report":** About this document, the source-document advice, and best practices with veraPDF's verdict, each folded behind a one-line row (native `<details>`), then the Matterhorn panel and the technical report. Every element the report had before is still present with the same data; only its position changed. Exports, the printed plan and the Technical view keep the original verdict sentence.
- **Technical view** — the classic report, byte-identical to v1.53.0: score card with the conformance panel, issues summary, PDF/UA panels, methodology, and the full category detail.

Since v1.91.0 the **PDF/UA-1 machine-check panel (veraPDF) renders for every PDF report** — the live result, both report views, and stored shared reports. When veraPDF did not run (binary not configured, or its bounded JVM queue was saturated) the panel says **"PDF/UA-1 machine checks (veraPDF): Did not run"** with a plain statement that not run means not checked, never passed — previously the panel silently disappeared, so a PDF report looked complete while the machine-checkable Matterhorn conditions went unexamined. A stored PDF report from before the field existed shows the same disclosure. The API attaches `pdfUaVerdict` with `available: false` in that case (previously the field was omitted), and `rebuild.sh`'s post-deploy smoke checks now probe the veraPDF engine via `/status?format=json` so a deploy that lost the binary is loud at deploy time rather than discovered one report at a time.

Since v1.93.0 every PDF report also carries **"Your document against the Matterhorn checklist"** — a collapsed panel (all four surfaces: Simple + Technical, live and shared) that regroups the report's existing findings under the 31 Matterhorn Protocol checkpoints: engine findings map to their checkpoints, veraPDF failures group by their PDF/UA clause (shown verbatim), unmappable rules land in a visible "Other PDF/UA rules" block, and the four statuses are words — *Issues found*, *No machine-detected issues*, *Needs human review*, *Not machine-checked* — **never an aggregate count or a "Pass"** (pin-tested; a "24 of 31" beside a letter grade would read as a second grade). Purely a re-presentation computed at render time from the stored payload, so existing shared reports gained it retroactively.

Data parity between the views is a tested invariant: every fact visible in one view is visible in the other (possibly behind the technical expander). URL page audits stored in the same table render the grade hero only — the guards that prevent a category-less report from showing a false "nothing to fix" card are pinned by tests on all three surfaces (view, hero, HTML export).

![The top of the Simple report view for the sample report, a 51-page PDF graded D. On the left, a solid blue block carries the small labels "Grade" and "WCAG 2.1 A/AA", a very large white letter D, and the score "69/100" at its foot. Beside it, under the label "Accessibility report for" and the filename sample-evaluation-report.pdf, the verdict is the largest text on the page: "Not ready to publish" in red, then "4 fixes needed to meet WCAG 2.1 A/AA." in white. Three severity counts follow, each standing on a rule of its own line style — 1 Critical (red, solid), 2 Moderate (yellow, dashed), 1 Minor (pale yellow, dotted) — above a blue button reading "See the 4 fixes".](docs/images/report-visual-view-1.png)

![The middle of the same report in two columns. On the left, "What to fix, in order", with the lines "4 fixes, the most serious first. Start with fix 1, which is critical, then re-upload to verify." and, in bold, "“Minor” means smaller, not optional." Four numbered steps stand on ruled lines, each with a large numeral in its severity colour, a small-capitals label line (for example "Critical · Required by WCAG 2.1 · ~4 min"), the step's title in bold, a sentence on why it matters, and a bordered "Show how" button; all four are closed. The first, in red, is "Describe images with alt text". Under it, without the step being opened, a box with a red rule down its left edge headed "Where to find each image" lists two pictures, each beside a small drawing of its page filled red and marked "Here": "Page 1 · The only picture on the page", "Covering the whole page", "Describe it, or mark it as decoration if it carries no meaning.", and the same for page 51. Steps two and three, in yellow, are "Give the document a title" and "Use real heading styles so readers can navigate". Step four, in pale yellow, is "Say which way your table headers point"; under it a box headed "Where to fix it" names the header cells to change one at a time — the first reads "Page 17 · Table 1 of 4 · Row 1 · Column 1", then "The cell that says "Data Source". Set its Scope to Column if it labels what is beneath it, Row if it labels what is across from it, or Both." — each with a small drawing of the table's first four rows and three columns in which that one cell is filled red and marked "Here". Five cells are shown, above a link "Show all 25 cells". A second box, "Where to find each table", reads "Page 27 · Table 3 of 4 · 12 rows × 3 columns", says most rows span 3 columns while row 1 spans 2 and row 12 spans 1, and says to add the missing cells or correct the span of a cell that should cover more than one column or row. Under the steps are two bordered cards: "Printer-friendly action steps", and "Personal checklist", which opens the 7 checks only a person can make on this document with a box to tick for each, room for notes and a place to sign. On the right, "Where the points went": each scored category with its status, its score out of 100 and a bar beneath, the four with something to fix first — Alt Text on Images 0 (Critical, in red, an empty bar), Document Title & Language 50 and Heading Structure 60 (yellow bars, Moderate) and Table Markup 75 (pale yellow bar, Minor), each followed by a "fix N" link to its step — then four categories at 100 with "No scored issues", their bars and status in green. Below are the two categories that are not scored, Color Contrast (not assessed) and Form Accessibility (not applicable), each with its reason, and a note that the grade does not include color contrast for PDFs, and a "Fix progress" panel reading "4 of 8 scored checks passed", with the note that the most serious of the four is critical, which holds the score at 69: a critical issue caps a document at D until it is fixed.](docs/images/report-visual-view-2.png)

![The "check by hand" section of the same report, set apart by an amber rule down its left edge. On the left, the panel "Still worth checking by hand" opens with the statement that no automated audit — this one included — can tell you a document is accessible, only where it definitely is not, then explains that fixing everything in the action plan will not on its own make the document accessible. Under "Not checked by this tool at all" it lists the seven WCAG 2.1 criteria that were not machine-checked on this document, each a link with its level and a sentence on why: 1.4.3 Contrast (Minimum), 3.1.2 Language of Parts, 1.4.1 Use of Color, 1.4.5 Images of Text, 1.4.11 Non-text Contrast, 1.3.3 Sensory Characteristics and 2.4.6 Headings and Labels. On the right, an amber-headed panel, "This tool checks a subset — a human has to check the rest", says independent tests put the machine-checkable share at roughly 30–40% of issues, shows that split as a short solid bar beside a longer dashed one, describes the two halves ("Machine-checkable · roughly 30–40% — Checked, this score" and "Human judgment · roughly 60–70% — Still open, needs a person"), and names its sources.](docs/images/report-visual-view-3.png)

While a document is being analysed, the waiting screen names **the file it is working on**, above the spinner and first in reading order — "Analyzing your document" is true of any document, and a person who switched tabs had no way to tell which one this was. Multi-file uploads name every file in the batch queue.

In **Where the score comes from**, every bar is drawn as a percentage of an identical track: the score and severity columns beside it are fixed-width, including an always-present severity slot. Before that, a narrow severity chip ("Minor") left a wider track than a long one ("No issues found"), so a category scoring 94 could draw a **longer** bar than one scoring 100.

## Before and After

A person fixes a document and uploads it again; the report says what changed (`ReportComparison.vue`, `utils/compareResults.ts`). Four ways to get a comparison:

- **Automatically** — upload a file again under the same filename in the same tab (Start over, then upload the fixed file, is the ordinary way) and the new report opens with "This is a re-check of …". The earlier report is kept in the tab's `sessionStorage` (`utils/comparePrevious.ts`) so a reload keeps the comparison.
- **When the fixed file has a new name** (since v1.206.0) — the new report offers the one made just before it: "Before this you checked report.pdf. Is this a newer version of it?" Nothing is compared until the person says yes. When the two names look like versions of one document (`utils/versionName.ts`), the offer is at the top of the report. It is not kept across a reload.
- **From an exported report** — choose a JSON report downloaded earlier.
- **From a share link** — paste an earlier `/report/<id>` link; the page reads that report from this site's own API.

What is compared: the overall score and grade, each check's score (a check present on only one side is reported as such, never as a change from or to zero), and the issues each check reported — fixed, new, and still there. Issues are matched by their stable finding code when both reports carry structured findings, and by exact text otherwise; the comparison says when text matching applied, because a finding whose numbers changed ("5 images…" becoming "3 images…") then reads as one fixed and one new. Different filenames or formats are noted, not refused.

Nothing new is stored on the server: both reports are already in the browser, and the comparison is made there. Since v1.205.0 a report carries its file's fingerprint, so the comparison says when both reports are for the same file, the usual sign that the fixed version was not the one uploaded; if the scores differ all the same, it says that the difference comes from the check. With an older report on either side, "nothing changed" is decided from what the reports say. In a batch the automatic comparison is off; the manual control remains.

## Sample Report

[`/sample-report`](https://audit.icjia.app/sample-report) shows what a report looks like before anything is uploaded — linked from the landing page ("See a sample report") and from the What's New banner. It renders one bundled, real engine result (`apps/web/app/data/sampleReport.json`: the engine's output for a public ICJIA research report, with the filename replaced by a neutral one and the author field and author finding removed) through the same components a live report uses. The page makes no API call and creates no database row, opens with a banner saying the report is an example and not the visitor's document, and has no repair or share controls, because there is no file to repair and no stored report to share.

**Guided tour.** "Take a tour of this report" near the top of every report (Simple view), and "Show me around" on the sample, walk through the report on the page in up to six stops: the answer, what the grade counts, the fixes in order, where to find each one, where the points went, and what a person still has to check. A stop whose section the report does not have is left out. It never starts by itself; only the sample can be opened with it running (`/sample-report?tour=start`, the What's New link). It is keyboard-operable, holds still under reduced motion, and keeps its card at the bottom of the window on narrow screens and wherever there is no room beside the section. `pnpm e2e` takes the whole tour by keyboard, on an uploaded report and on the sample, with axe at every stop. Steps: `apps/web/app/utils/reportTour.ts`; component: `ReportTour.vue`, on Nuxt UI's own `useTour` (no new dependency). Starting it sends one named event to ICJIA's Plausible, `Guided tour started` (`utils/analyticsEvent.ts`; data policy v1.34): no steps, no finish, never which report. Plausible shows it once a goal with that exact name exists in the site's settings.

## Sharing a Report

A report has a link only when somebody asks for one. "Copy link to this report", near the top of every result, saves the report and copies its `/report/<id>` address in one press; the Share block at the foot of the page does the same and adds email. The sentence beside the button says, before the press, that the report is saved and who can read it. Links are not made automatically (owner's decision, 2026-12-17): every check would then be stored for a year, with its file name and the short quotes a report holds, readable by anyone with the link.

## Report Exports

**Where it is.** "Download your report" is right under the verdict, beside the grade, in both views and on shared reports (since v1.204.0, `ReportDownloadTop.vue`). It offers **Text** and **HTML**, and "Other formats" goes to the Download Report section at the foot of the page, which has all of them. It is there because people may be asked for two things when they submit a file for publishing: the file, and its accessibility report. Any format is fine for that. The [sample report](https://audit.icjia.app/sample-report) has no download.

**Match a report to its file** (since v1.206.0, [`/match-report`](https://audit.icjia.app/match-report), `utils/matchReport.ts`). For the person who receives a submission: choose the document and its Text, HTML, Markdown or JSON report, and the page says "Same file" or "Different file". Both are read in the browser and nothing is sent to the server. A report saved as PDF, or made before v1.205.0, cannot be matched, and the page says so. It is in the About menu. It shows which file was checked, not whether the report was edited afterwards; to be sure of a grade, check the file.

**All reports of a batch** (since v1.206.0, `utils/batchReports.ts`). "Download all reports" above the batch summary makes one ZIP file, in HTML or Text, with a report for each finished file and the summary (CSV). It is built in the browser; `jszip` is loaded only when the button is pressed.

**File fingerprint** (since v1.205.0, `utils/fileFingerprint.ts`, `contentHash` in the API result). Every report shows which exact file it is about: the first 16 characters of the file's SHA-256 under the file name, and the whole value under "About this document", in every export and on shared reports. To see whether a report belongs to a file, use [Match a report to its file](https://audit.icjia.app/match-report) (below), check the file here again and compare the two fingerprints, or compute the file's own SHA-256:

```bash
shasum -a 256 report.pdf        # macOS, Linux
certutil -hashfile report.pdf SHA256   # Windows
```

- **Renaming or emailing** a file does not change its fingerprint. **Saving it again does**, even with no edits, because Word, Excel and Acrobat rewrite the file. Download the report after the last save.
- **It does not prove that a report is unedited.** A downloaded report is an ordinary file that anyone can change. The checks that do not depend on trust are to check the file again, or to ask for the report's share link, which is served from this site and accepts only results the server itself computed.

Reports can be downloaded in four formats, all with links back to [audit.icjia.app](https://audit.icjia.app):

| Format             | Contents                                                                                       |
| ------------------ | ---------------------------------------------------------------------------------------------- |
| **Text (.txt)**    | Plain-text report with score, conformance verdict, category scores, and detailed findings — opens in any editor, no dependencies |
| **HTML (.html)**   | Standalone dark-themed page mirroring the Simple view — severity tiles, verdict phrase, and the ordered action plan up top, every classic section retained, all accordion content forced visible — works offline, printable |
| **Markdown (.md)** | Plain-text report with tables and findings — works in any text editor or docs platform         |
| **JSON (.json)**   | Machine-readable v2.2 schema with WCAG mappings, remediation plan, and LLM context (see below) |

Reports can also be shared via **shareable links** that expire after 1 year. In Technical view, shared report pages also include:

- **Export buttons** — download the report as Text, HTML, Markdown, or JSON directly from the shared link
- **CTA to audit tool** — "Audit Your Document" button linking back to the live tool
- **Methodology card** — "How Scores Are Derived" section with links to QPDF and PDF.js (Mozilla) docs, WCAG references for the displayed standard (2.1 by default), ADA Title II references, and a link to the full scoring rubric
- **Per-category WCAG references** — every scored category card shows a dedicated "WCAG 2.1 References" panel listing the exact success criteria the score is tied to (id, name, Level A/AA), with each row linking to the official W3C Understanding document so reviewers can verify the grade against the standard
- **Severity highlighting** — critical issue counts in red, moderate in yellow within the executive summary
- **Caveat notice** — for PDFs, a recommendation to verify with Adobe Acrobat and make the source document accessible before export; for Word, PowerPoint, and Excel files, a pointer to run the file's own built-in Microsoft Accessibility Checker directly on the source document

Shared reports display "Shared on [date]" and nothing about who shared them — the `shared_reports` schema has no email column, so no sharer identity exists to show.

## Document Metadata

Every report includes a **Document Metadata** section that surfaces embedded document properties. This metadata is **informational only** — it is not scored or factored into the accessibility grade. Fields that are missing from the document display as "Not set," which itself is useful for identifying incomplete metadata. The fields shown depend on the file type being audited — `AnalysisResult` (`apps/api/src/services/pdfAnalyzer.ts`) carries a separate `pdfMetadata` / `docxMetadata` / `pptxMetadata` / `xlsxMetadata` object per format.

### PDF

| Field              | Source             | What it tells you                                                      |
| ------------------ | ------------------ | ---------------------------------------------------------------------- |
| Source Application | `Creator`          | The authoring tool (e.g., Microsoft Word, Adobe InDesign, LibreOffice) |
| PDF Producer       | `Producer`         | The PDF generation engine (e.g., macOS Quartz, Adobe PDF Library)      |
| PDF Version        | `PDFFormatVersion` | PDF spec version (e.g., 1.4, 1.7, 2.0) — tagged PDF requires 1.4+      |
| Page Count         | Document           | Total number of pages                                                  |
| Author             | `Author`           | Document author metadata                                               |
| Subject            | `Subject`          | Document subject/description                                           |
| Keywords           | `Keywords`         | Embedded keywords for search and classification                        |
| Created            | `CreationDate`     | When the PDF was originally generated                                  |
| Last Modified      | `ModDate`          | When the PDF was last modified                                         |
| Encrypted          | `IsEncrypted`      | Whether the PDF has password protection or permission restrictions     |

> **Note —** the Word/PowerPoint/Excel metadata below is computed by the analyzer, included in every JSON export, **and rendered by the live report's Document Metadata panel** (`ReportContent.vue`) — the panel shows whichever of `pdfMetadata` / `docxMetadata` / `pptxMetadata` / `xlsxMetadata` is present on the report, using each format's own field set below.

### Word (.docx)

| Field      | Source      | What it tells you                                                                                                       |
| ---------- | ----------- | ------------------------------------------------------------------------------------------------------------------------- |
| Title      | `title`     | Document title from Word's core properties                                                                              |
| Creator    | `creator`   | The document's author/creator metadata                                                                                  |
| Language   | `language`  | Resolved default document language (paragraph styles' `docDefaults`, else `dc:language`) — controls screen-reader pronunciation |
| Page Count | `pageCount` | Total pages, from Word's stored page-count property when present                                                        |
| Word Count | `wordCount` | Total word count from document statistics                                                                               |

### PowerPoint (.pptx)

| Field       | Source       | What it tells you                                                             |
| ----------- | ------------ | -------------------------------------------------------------------------------- |
| Title       | `title`      | Presentation title from core properties                                       |
| Creator     | `creator`    | The presentation's author/creator metadata                                    |
| Language    | `language`   | Default run language from the presentation part, else the first slide master  |
| Slide Count | `slideCount` | Total number of slides                                                        |

### Excel (.xlsx)

| Field       | Source       | What it tells you                      |
| ----------- | ------------ | ------------------------------------------ |
| Title       | `title`      | Workbook title from core properties     |
| Creator     | `creator`    | The workbook's author/creator metadata  |
| Sheet Count | `sheetCount` | Total number of worksheets              |

## SEO

SEO is hand-configured — head tags and JSON-LD in `apps/web/nuxt.config.ts`, plus two static files in `apps/web/public/` (no SEO module is installed):

| Feature           | Implementation                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------ |
| **Sitemap**       | Static `apps/web/public/sitemap.xml`, rewritten by `pnpm build-brief` — the seven public information pages |
| **Robots**        | `/robots.txt` — blocks `/api/`, `/status`, `/healthz`, `/publist`                          |
| **Schema.org**    | `WebApplication` JSON-LD in the page head, with ICJIA as its `author` (`Organization`)     |
| **Open Graph**    | Full OG tags with 1200x630 image, alt text, site name, locale                              |
| **Twitter Cards** | `summary_large_image` with title, description, image, and alt text                         |
| **Favicons**      | `favicon.ico`, `favicon.png` (32px), `apple-touch-icon.png` (180px), PWA icons (192/512px) |
| **Web Manifest**  | `site.webmanifest` for PWA install and app metadata                                        |
| **Canonical URL** | `https://audit.icjia.app`                                                                  |
| **Meta**          | `description`, `keywords`, `author`, `theme-color`, `lang="en"`                            |

## AI Readiness

The app is structured for discovery and consumption by LLMs, AI agents, and automated tools:

### LLM Discovery Files

| File                                                      | Purpose                                                                               |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| [`/llms.txt`](https://audit.icjia.app/llms.txt)           | Concise summary: what the app does, scoring categories, grade scale, API endpoints    |
| [`/llms-full.txt`](https://audit.icjia.app/llms-full.txt) | Full documentation: per-category scoring logic, remediation steps, JSON export schema |

These follow the emerging [`llms.txt` convention](https://llmstxt.org/) — a plain-text file at the site root that tells AI crawlers what the site does and how to use it.

### JSON Export (Schema v2.2)

The JSON export is designed for machine consumption. Beyond the basic report data, it includes:

| Section                   | What it provides                                                                                |
| ------------------------- | ----------------------------------------------------------------------------------------------- |
| `categories[].status`     | Machine-readable `"pass"`, `"minor"`, `"moderate"`, `"fail"`, or `"not-applicable"`             |
| `categories[].wcag`       | WCAG 2.1 success criteria IDs, principle name, and tool-specific remediation steps              |
| `remediationPlan`         | Prioritized fix steps sorted by severity — each with category, score, WCAG criteria, and action |
| `llmContext.prompt`       | Pre-built prompt summarizing the audit, ready to paste into any LLM                             |
| `llmContext.standards`    | Array of applicable standards (WCAG 2.1 AA, ADA Title II, Section 508, PDF/UA)                  |
| `llmContext.scoringScale` | Score range definitions for pass/minor/moderate/fail                                            |

The export is its own wrapped shape (`reportMeta.schemaVersion` is `"2.2"`) and is not the raw API result. The export's `file.sha256` is the API result's `contentHash`. Three machine-readable fields exist on the **API result** only (`POST /api/analyze` and the other audit endpoints, and the CLI's `analysis` object) and are not copied into the JSON export:

| Field | What it provides |
| --- | --- |
| `categories[].findingDetails` | The structured twin of `findings`, index-aligned one to one (`findingDetails[i].text === findings[i]`). Each entry carries a stable dotted `code` — `<format>.<category>.<what>`, for example `docx.title_language.title_missing` — its kind, and counts or WCAG criteria where the engine has them. |
| `schemaVersion` | Version of the result's shape (integer; `1` is the release that added `findingDetails`). |
| `engineVersion` | Version of the audit engine that computed the result. |

The codes are registered in `packages/shared/src/findingCodes.ts` — 617 in all: 411 for PDF, 81 for Word, 68 for PowerPoint, 57 for Excel. A code never changes meaning once shipped; a frozen list in the API tests fails the suite if one disappears. Adding the codes changed no score and no finding's wording. Reports stored before these fields existed do not carry them.

The report itself acts on the codes. Fix-time estimates, action-plan steps and best-practice rows decide by code (`apps/web/app/utils/findingMatch.ts`: 128 rules, each pairing its codes with the older wording test), so rewording a finding in the engine no longer changes what the report does with it. The wording test is used only for a report with no codes, which is how one saved before v1.176.0 still renders exactly as it did. `findingCodeParity.test.ts` holds the two paths to the same answer and fails when the engine's wording for a code stops matching the table.

### Structured Data

- **WebApplication JSON-LD** in `<head>` — identifies the app type, features, author, and pricing (free) for search engines and AI agents
- **Schema.org Organization** — ICJIA is named as the `author` of the `WebApplication` JSON-LD

## CLI Tool

The monorepo includes `a11y-audit` (`apps/cli`), a command-line PDF, Word, PowerPoint, and Excel accessibility analyzer that depends directly on `@file-audit/analyzer` — the same audit engine package the API consumes — so CLI and web results come from identical scoring logic.

### The `audit` command

Audits files on your own machine — nothing is uploaded — and ends with an exit status a build can act on. The CLI runs TypeScript directly through `tsx`; there is no build step or `dist/` output. `apps/cli/bin/a11y-audit.js` is a small launcher, so the command behaves the same from any directory. The package is not on npm; it runs from a checkout of this repository.

```bash
# from anywhere (an alias makes it short)
alias a11y-audit='node /path/to/file-accessibility-audit/apps/cli/bin/a11y-audit.js'

a11y-audit report.pdf                        # one file, readable report
a11y-audit docs/                             # every document in a folder, at any depth
a11y-audit "docs/**/*.pdf" --fail-under 80   # a glob, as a CI gate
a11y-audit docs/ --format csv --output audit.csv
```

Paths can be files, folders (searched recursively) or quoted globs. With no gate the command reports and exits 0 whatever the scores are.

| Flag | Description |
| --- | --- |
| `-f`, `--format <name>` | `text` (default), `json`, `ndjson`, `csv`, `junit`, `sarif` |
| `-o`, `--output <file>` | Write the report to a file instead of standard output |
| `--json` | Same as `--format json` — always one object of the same shape, for one file or many |
| `-c`, `--concurrency <n>` | Files audited at once (default 2; lowered to what the engine admits) |
| `--fail-under <n>` | Fail a file whose score is below `n` (0–100). `--threshold <n>` still works as the older name |
| `--fail-on <level>` | Fail a file with any category at `critical`, `moderate` or `minor` severity or worse |
| `--fail-on-conformance` | Fail a file with a confirmed WCAG failure |
| `--baseline <file>` / `--update-baseline` | Compare with scores saved earlier, so a gate asks "did a document get worse?" rather than "is every document good enough?" |
| `--exclude <glob>` · `--allow-empty` · `-q`, `--quiet` | Leave paths out · treat "nothing to audit" as a pass · print nothing extra |
| `--config <file>` / `--no-config` | Defaults come from `.a11y-audit.json` (or `a11y-audit.config.json`) in the working directory; flags win |
| `-h`, `--help` / `-v`, `--version` | Help and version |

| Exit status | Meaning |
| --- | --- |
| `0` | Every file was audited and every gate passed |
| `1` | A gate failed |
| `2` | The command could not start (bad flag, config or baseline; a missing path; nothing to audit; `qpdf` missing when a PDF is in the run) |
| `3` | One or more files could not be audited, and no gate failed |

Two changes from earlier versions: `--json` used to print the engine result itself for one file and a bare array for several (`jq '.overallScore'` becomes `jq '.results[0].score'`), and an unreadable file or a missing `qpdf` used to exit 1. The SARIF output uses the engine's stable finding codes as rule ids.

**Full reference:** [`apps/cli/README.md`](apps/cli/README.md) — every option, the baseline file, the config file, each output format's fields, and a GitHub Actions workflow that uploads SARIF.

### Batch publication audit (`publist`)

Audits all ICJIA publications in bulk, generating CSV and HTML reports with grade distribution, category breakdowns, and remediation guidance.

```bash
# Audit all ICJIA publications (uses cache — fast on re-runs)
pnpm a11y-audit

# Force full re-scan (clears cache)
pnpm a11y-audit -- --force

# Clear cache only (e.g., after remediation)
pnpm a11y-audit -- --clear

# One analysis at a time (the default and the most is 2 — see the table)
pnpm a11y-audit -- --concurrency 1
```

| Flag                    | Description                                                     |
| ----------------------- | --------------------------------------------------------------- |
| `--from <file>`         | Local JSON file with publication list (default: fetch from API) |
| `--output, -o <path>`   | CSV output path (default: `./publist-audit.csv`)                |
| `--force`               | Clear cache and re-audit all publications                       |
| `--clear`               | Clear cache only (no scan)                                      |
| `--concurrency, -c <n>` | Concurrent analyses (default: 2). The engine runs at most 2 at once; a larger number is lowered to that, with a note |

**How it works:**

1. Fetches all publications from ICJIA's GraphQL API (with pagination)
2. Filters to supported document types (PDF, Word, PowerPoint, Excel), skips already-cached results
3. Downloads and audits each file with configurable concurrency
4. Caches results in `~/.a11y-audit/cache.db` (SQLite)
5. Generates CSV + HTML reports with grade distribution and assessment
6. Copies HTML report to `apps/web/public/publist.html` → accessible at `/publist`

**HTML report features:**

- Grade distribution bar chart
- Sortable columns (instant — sorts in-memory, renders 150 rows per page)
- Expandable detail rows with category breakdowns, severity badges, summary, and tags
- Embedded CSV download (no server round-trip)
- Assessment summary with remediation recommendations

**Manager access:** The report is served at `https://audit.icjia.app/publist` — a shareable URL for stakeholders. Not indexed by search engines.

## Project Structure

```
file-accessibility-audit/
├── apps/
│   ├── web/            # Nuxt 4 frontend
│   │   ├── public/     # Static assets (og-image, favicons, llms.txt, manifest)
│   │   └── app/        # Pages (incl. /sample-report), components (DropZone, BatchProgress, BatchSummaryTable, ReportComparison, ScoreCard), composables, utils, data/ (the bundled sample report), layouts
│   ├── api/            # Express API server
│   │   └── src/        # app.ts (createApp — the Express app, built the same way for the server and the tests), routes, services (incl. apiError, openapi, shutdown, requestContext), middleware, database (imports the audit engine from @file-audit/analyzer via thin re-export shims, so internal apps/api import paths are unchanged)
│   └── cli/            # a11y-audit CLI tool (runs via tsx — no build step); its own README.md is the full reference
│       ├── bin/        # a11y-audit.js — the launcher that makes the command work from any directory
│       └── src/        # Subcommand router, commands/, audit/ (inputs, options, gates, output formats), lib/ (cache, csv, html, graphql) — depends on @file-audit/analyzer directly, not on apps/api by relative path
├── packages/
│   ├── analyzer/       # @file-audit/analyzer — the audit engine (PDF/DOCX/PPTX/XLSX analyzers, qpdf integration, OOXML worker, scoring), extracted from apps/api; consumed by apps/api and apps/cli
│   └── shared/         # @file-audit/shared — scoring constants, report types and the finding-code registry (findingCodes.ts) shared by web/api/cli
├── scripts/
│   ├── test.ts                      # `pnpm test` — api/web/cli suites in parallel, one summary
│   ├── rebrand.ts                   # Regenerate static branding files (pnpm rebrand)
│   ├── synthetic-controls.ts        # 186-trap PDF battery + twin orderings (CI gate) → trap-manifest.json
│   ├── synthetic-office-controls.ts # 168-trap docx/pptx/xlsx battery + twins (CI gate) → trap-manifest-office.json
│   ├── score-ledger.ts              # Golden score ledger verify/--bless (CI gate) ↔ score-ledger.json
│   ├── characterize-finding-consumers.ts  # Report output by finding code vs by wording, on every control document; --write-fixture refreshes the parity fixture
│   ├── resave-invariance.ts         # qpdf re-save must grade identically + determinism (CI gate)
│   ├── encoding-invariance.ts       # One PDF in every legal encoding of the same meaning must grade identically (CI gate)
│   ├── office-encoding-invariance.ts # The same for Word, PowerPoint and Excel (CI gate)
│   ├── legal-basis.ts               # Deductions ↔ failing criteria, checked in both directions (CI gate)
│   ├── best-practice-basis.ts       # Its converse: nothing the law requires filed as "not scored" (CI gate) ↔ best-practice-basis.json
│   ├── prod-sentinels.ts            # Post-deploy: designed-answer uploads against the live site
│   ├── verify-controls.ts           # Rule check on one before-and-after PDF pair
│   ├── audit-corpus.ts              # `pnpm audit-corpus` — every document in a folder, each report checked against itself
│   ├── release.ts                   # `pnpm release` — versions, the three release records, real audit + test counts (docs/releasing.md)
│   ├── e2e-smoke.ts                 # `pnpm e2e` — headless-browser upload + axe check of the app's own pages (CI job)
│   └── build-brief.mjs              # Regenerates the /trust page + emailable brief with live numbers
├── docs/               # Operations documents (runbook, deploys, releasing, backups) + per-fix write-ups (see below)
├── ops/nginx/          # audit.icjia.app.conf.example — a copy of the live nginx configuration (taken 2026-11-24; brought up to date 2026-11-30 and 2026-12-04), test-pinned to the code
├── CONTRIBUTING.md     # Set-up, what to run before pushing, how changes are judged
├── rebuild.sh          # Deploy script: preflight (--check), build, restart, health gate, automatic rollback
├── audit.config.ts     # Single source of truth for all constants + branding
├── og-image.svg        # OG image source (regenerated by pnpm rebrand)
├── ecosystem.config.cjs # PM2 config (production)
├── logs.sh             # Read the activity CSVs / error log in a hurry (./logs.sh help; see Activity Export)
├── logs/               # Runtime, git-ignored: activity-YYYY-MM-DD.csv + errors-YYYY-MM-DD.log
├── pnpm-workspace.yaml
└── .nvmrc              # Node.js version
```

## Tech Stack

| Layer        | Technology                                                                         |
| ------------ | ---------------------------------------------------------------------------------- |
| Frontend     | Nuxt 4 / Nuxt UI 4 / Light & dark mode / WCAG 2.1 AA compliant                     |
| SEO          | Head tags + JSON-LD in `nuxt.config.ts`; static `sitemap.xml` and `robots.txt`     |
| API          | Express / TypeScript / tsx (no build step in dev)                                  |
| PDF Analysis | QPDF (structure tree, tags) + pdfjs-dist (text/metadata, image detection fallback) |
| Database     | SQLite via better-sqlite3 (audit metadata, shared reports — no identifier columns) |
| Access       | No accounts or sign-in — public endpoints, per-IP rate limits (+ optional `API_PRIVILEGED_TOKEN` fleet service token) |
| Analytics    | Self-hosted [Plausible](https://plausible.io/privacy-focused-web-analytics) on ICJIA's own DigitalOcean droplet (`plausible.icjia.cloud`) — cookie-free, no cross-site tracking, no commercial provider; page views, plus one event when a report's guided tour is started; the CSP's only allowed external origin (`ANALYTICS` in `audit.config.ts`) |
| CLI          | Runs via tsx (no build step) — depends on `@file-audit/analyzer` for QPDF + pdfjs-dist |
| Tooling      | ESLint + Prettier + editorconfig / GitHub Actions CI, in parallel jobs (lint, format, typecheck and build; tests; the eight corpus gates; a browser smoke + axe job), and `main` takes only a commit that passed all of them (`pnpm push-main`); `pnpm audit --prod` fails a run on a high or critical advisory; one run per branch at a time, each job with a time limit |
| Deployment   | DigitalOcean → Laravel Forge → PM2 → nginx                                         |

## Configuration

All magic numbers, thresholds, weights, and limits are in **`audit.config.ts`** at the project root. This is the single source of truth — the API imports it directly, and the docs reference it.

- **Scoring profiles & weights** → `SCORING_PROFILES` (`SCORING_WEIGHTS` remains the strict-profile alias)
- **Share link expiry** → `SHARED_REPORTS.EXPIRY_DAYS` (default: 365)
- **Rate limits** → `RATE_LIMITS`
- **Batch size** → `BATCH.MAX_FILES` (25) · **bulk-inventory limits** → `BULK_INVENTORY` · **shutdown timing** → `SHUTDOWN` · **temp-file sweep** → `TEMP_FILES`
- **Landing-page “What's New” entries** → `ANNOUNCEMENTS` (prepend to announce; index 0 is the one the banner shows), each with a short `summary` for the banner and a full `text` for the archive. The banner shows two sentences at most: `ANNOUNCEMENT_BANNER_SENTENCES` (2) and `ANNOUNCEMENT_BANNER_MAX_WORDS` (40) are enforced by `AnnouncementBanner.test.ts`, and `/announcements` always holds every entry in full
- **Dev/prod URLs** → automatic based on `NODE_ENV`

The secrets (`API_PRIVILEGED_TOKEN` and `RESEND_API_KEY`, both optional) stay in the environment — never in config.

**Report an issue / Request a feature** (the header's About menu) email the maintainers through [Resend](https://resend.com). Set three variables for the API, in `/etc/environment` on a server, then run `./rebuild.sh`. With any of them missing, the pages say email is not set up and offer Copy.

| Variable | Value |
| --- | --- |
| `RESEND_API_KEY` | A Resend key with sending access only (secret) |
| `REPORT_FROM` | The sender: an address on a domain verified in Resend |
| `REPORT_TO` | Who receives reports: one address, or up to five separated by commas, without spaces. Never put them in the repository |

Limits are `FEEDBACK` and `RATE_LIMITS.feedback` in `audit.config.ts`: 10 attempts an hour and 3 sent a day per address, 6 a day per IPv6 /48, and 8 an hour and 20 a day in all. The shared limits survive a restart: the times of the last 24 hours' messages, and nothing else, are kept in `apps/api/data/feedback-times.json`. Calls to Resend are limited separately (30 an hour, 60 a day) and pause for a minute after a 401, 403 or 429.

## Branding and White-Labeling

All organization-specific branding is centralized in the `BRANDING` section of **`audit.config.ts`**. Change these values to rebrand the tool for any organization:

```ts
export const BRANDING = {
  APP_NAME: "ICJIA File Accessibility Audit", // Header, page titles, SEO, exports
  APP_SHORT_NAME: "ICJIA Accessibility Audit", // PWA manifest
  ORG_NAME: "Illinois Criminal Justice ...", // Schema.org, meta author, JSON-LD
  ORG_URL: "https://icjia.illinois.gov", // Schema.org identity link
  FAQS_URL: "https://accessibility.icjia.app", // Navbar FAQs link ('' to hide)
  GITHUB_URL: "https://github.com/ICJIA/...", // Footer GitHub link ('' to hide)
  DEFAULT_COLOR_MODE: "dark", // 'light' or 'dark' — user can toggle
};
```

These values flow automatically into:

| Where                   | What changes                                                 |
| ----------------------- | ------------------------------------------------------------ |
| **Header**              | App name in the top-left                                     |
| **Page titles & SEO**   | `<title>`, Open Graph, Twitter Cards, Schema.org             |
| **Color mode**          | Default light or dark mode preference                        |
| **Shared report pages** | Report title, footer attribution, CTA link                   |
| **Report exports**      | Text footer, Markdown footer, JSON `reportMeta`, HTML footer |
| **Navbar**              | FAQs link (hidden when `FAQS_URL` is `''`)                   |
| **Footer**              | GitHub link (hidden when `GITHUB_URL` is `''`)               |
| **API CORS**            | Uses `DEPLOY.PRODUCTION_URL` (also in `audit.config.ts`)     |

### Also update when rebranding

These values are in `audit.config.ts` but separate from `BRANDING`:

| Config                     | Section  | What it controls                                               |
| -------------------------- | -------- | -------------------------------------------------------------- |
| `DEPLOY.PRODUCTION_URL`    | `DEPLOY` | Production domain for CORS, canonical URL, shared report links |

### Regenerating static files

After changing `BRANDING` or `DEPLOY.PRODUCTION_URL`, run the rebrand script to regenerate all static branding files:

```bash
pnpm rebrand
```

This regenerates:

- `apps/web/public/site.webmanifest` — app name, short name
- `apps/web/public/llms.txt` — title, org, URLs
- `apps/web/public/llms-full.txt` — title, org, URLs, JSON schema examples
- `og-image.svg` — org name in the bottom bar
- `apps/web/public/og-image.png` — converted from SVG via sharp

> **Warning:** the script's built-in `llms*.txt` templates lag the live files, which have been hand-corrected several times since (scoring-behavior wording, schema version, endpoint list — the script's own header comment says so). Running `pnpm rebrand` today would **clobber those corrections**. Until the templates are ported forward, treat the two `llms*.txt` files as hand-maintained: after a rebrand, restore them from git and re-apply only the branding strings.

The only file not covered by the script is `apps/cli/package.json` (package `name` field) — update manually if forking.

## Design Documents

The app's current behavior is defined by the code and [`audit.config.ts`](audit.config.ts). Current operations documents and the per-fix accuracy write-ups (about two dozen of them, one per diagnosis) live at the root of [`docs/`](docs/); the earlier design, deployment, integration, and roadmap documents have been moved to [`docs/archive/`](docs/archive/) for reference.

| Doc                                                                        | Description                                                                             |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| [00 — Master Design](docs/archive/00-master-design.md) | Architecture, scoring model, API, auth, security — original design reference |
| [01 — Phase 1: Core Grader](docs/archive/01-phase-1-core-grader.md) | Core grader deliverables and testing checklist |
| [04 — Deployment Guide](docs/archive/04-deployment-guide.md) | Infrastructure, env vars, nginx, firewall |
| [06 — SMTP2GO Integration](docs/archive/06-smtp2go-integration.md) | Email provider setup (historical — the mailer and OTP flow were removed in v1.68.0) |
| [07 — Mailgun Integration](docs/archive/07-mailgun-integration.md) | Mailgun setup (historical — the mailer and OTP flow were removed in v1.68.0) |
| [09 — Forge Deployment Cheatsheet](docs/archive/09-forge-deployment-cheatsheet.md) | Step-by-step Laravel Forge deploy: nginx proxies, PM2, deploy script |
| [10 — Scoring Reconciliation](docs/archive/10-scoring-reconciliation.md) | Strict vs Practical scoring, PDF/UA rationale, WCAG/ADA interpretation, Matterhorn note |
| [Fleet Inventory Reporting](docs/archive/fleet-inventory-reporting.md) | The `/api/audit-url` fleet endpoint: profile scores, report URLs, hash dedup |
| [PDF Remediation Integration Plan](docs/archive/pdf-remediation-integration-plan.md) | Auto-remediation architecture, privacy, threat model, audit trail |
| [PDF Remediation — Alt-Text Walkthrough Spec](docs/archive/pdf-remediation-alt-text-walkthrough-spec.md) | Spec for the in-progress interactive alt-text walkthrough |
| [Table & Heading Accuracy Fixes](docs/table-and-heading-accuracy-fixes.md) | v1.24.1 diagnosis & fixes: table over-count, scope-based table scoring, heading order |

Current operations documents, at the root of `docs/` and the repository:

| Doc | Description |
| --- | --- |
| [Server runbook](docs/runbook.md) | What runs where, software to install, environment variables, PM2, Forge, nginx, monitoring, building a server from nothing, and what to check when something is wrong |
| [Deploys](docs/deploys.md) | What `rebuild.sh` does step by step, its options, automatic rollback and its limits |
| [Releasing](docs/releasing.md) | `pnpm release`: what it writes, its placeholders, the dependency scan, and the steps it leaves to a person |
| [Database backups](docs/database-backups.md) | The two backup layers, what a snapshot contains, the report-seal key, and the restore steps |
| [Process supervision](docs/process-supervision.md) | PM2 restart policy, memory caps and log rotation |
| [nginx reference configuration](ops/nginx/audit.icjia.app.conf.example) | A copy of the live configuration, taken from `sudo nginx -T` on 2026-11-24 and brought up to date on 2026-11-30 and 2026-12-04 — `opsNginxTemplate.test.ts` checks that it agrees with the code (ports, body size, timeouts); nothing reads it, and the live file is edited in Forge |
| [Contributing](CONTRIBUTING.md) | Set-up, checks to run before pushing, how changes are judged, writing for readers |
| [CLI reference](apps/cli/README.md) | Every `a11y-audit` option, gate, exit status and output format |

In the first table, all but the last row live in [`docs/archive/`](docs/archive/) — see its [README](docs/archive/README.md) for what each document is and whether it's superseded or still-accurate reference.

## Tests

**7,038 tests** across 406 test files (API 3,931 · Web 2,903 · CLI 204) — plus the **accuracy gates**, eleven corpus-level checks that run beyond the unit suites (see [Accuracy gates](#accuracy-gates) below). Run all three suites with one summary:

```bash
pnpm test                 # API + Web + CLI, with a unified summary
pnpm test:api             # API tests only
pnpm test:web             # Web tests only
pnpm test:scoring         # Scoring model tests only
cd apps/cli && pnpm test  # CLI tests only, standalone
```

### Accuracy gates

Beyond the unit suites, eleven corpus-level gates verify the **auditing itself** — what a report says, not just that the code runs. Eight run in CI on every push; the corpus-coherence check, the corpus sweep, and the live-site sentinels are release/deploy practice (they need real documents or a live deployment, which CI has neither of):

| Gate | Command | What it guarantees |
| --- | --- | --- |
| Trap battery (PDF) | `pnpm synthetic-controls` | 195 hand-built adversarial PDFs, each with a designed truth (5 added 2026-12-23 for v1.207.0: a report with one whole page of three marked as decoration, beside its twin with that page tagged and a notice repeated on every page; a Russian notice declared as English, beside the same notice marked as Russian inside the page; and an English notice whose font names its letters wrongly, which must not be called Chinese; 4 added 2026-12-23: a page that lost the tags of sixteen of its twenty paragraphs while every mark on the page remained, and one whose tag list is empty, beside the page with every tag in place and one that lost only two; 2 added 2026-12-21: ten tables of which one has header cells, where the nine without them must set the score, and its twin with nine of ten, which must score above it; 39 added 2026-12-04 from an independent review that set out to make the checker give a wrong answer: a set of tags nothing points to any more, and the same after a later save removed the link to them; a body marked entirely as decoration beside a real running header and page number; one stored photo drawn three times with two copies outside the tags; a line drawing stored as a stencil and a picture written inline; a 600×45 banner and a 48-pixel logo drawn an inch wide, beside a bullet, a hairline and a stretched pixel that must stay skipped; a scan whose pages are wrapped in figures labelled "Scanned page N", beside a report with two cover pictures that must not be called a scan; one header cell in the last corner, a totals row marked as headers, and column headings that say they label rows, beside a title row over a header row and two legitimate columns of row labels; a described figure around an inner figure; a PDF with no pages, blank tagged pages, and one drawing with no words that must still be checked; descriptions that describe nothing beside fourteen short ones that do; form labels of "Text1" and "undefined"; a title of "Title"; language codes "zz" and "undetermined" beside a valid three-letter code; nine tenths of the text outside the tags; and a language declared on the top tag. Earlier: a 40-pixel icon drawn a third of the page wide, which is a picture and not a spacer, and its twin marked as decoration; a photograph tagged as part of a paragraph, which a screen reader reaches with nothing to read, and its fixed twin wrapped in a described figure; six on finding the exact table cell: tables stored backwards and their fixed twin, a three-page table with merged cells, a page the file does not record, a table inside the cell, and more cells than can be listed; two PowerPoint exports whose fix steps are checked end to end — a title set but not shown, and an undescribed picture that must get PowerPoint's steps, not Word's — a title wrapped over three lines, section titles bold at body size, and bold names and labels that are not headings, a cover's one heading over twelve unmarked section titles and its two-heading guard, modeled on Canva, InDesign, and Word exports), rebuilt from scratch and re-judged; **twin orderings** — for every matched good/bad pair, the flawed twin may never outscore the correct one. One violated truth fails the build. |
| Trap battery (Office) | `pnpm synthetic-office-controls` | 180 hand-built `.docx`/`.pptx`/`.xlsx` traps with designed truths (6 added 2026-12-23 for v1.207.0: a Chinese notice in Word declared as English, beside the same notice marked the way Word marks it and one notice in English and Russian, which must pass; a Russian deck marked as English; and white Excel headings on a fill a conditional formatting rule supplies, which must not be called unreadable, beside a rule that cannot help; 6 more added 2026-12-23: a Polish section marked as Polish in Word and in PowerPoint, which must not be read as Portuguese, beside Spanish text marked as English, which must still be caught; and pale words inside a cell of black text in Excel, beside the same words in dark red and pale words on a dark cell; 8 more added 2026-12-22: two scanned pages in Word under one typed line, beside the same letter typed out and a full-page map with its text; a deck saved as pictures of its slides, beside titled photographs; a table typed with the Tab key, which is reported and not scored, beside a real table and a form lined up with tabs; 2 added 2026-12-22: a Word file with one bad table among 120, which must not round up to 100, and its twin with none; 10 more added 2026-12-21 for hidden content and look-alike headings: a picture, a table and pale text hidden in Word, a picture and a table hidden on a slide, and a picture hidden on a sheet, each beside a twin where they show and must fail; bold list items, beside numbered section titles that are still typed headings; a large-print notice with bold sentences, beside one whose lines are larger than its text; 7 added 2026-12-21: Word lists typed with a bullet and a tab, and with a number and a tab, beside a table of contents that has the same shape and must not be called a list; a Word list and a PowerPoint list typed with other bullet characters; pale gray text whose color a Word style sets, and its twin in dark gray; 2 added 2026-12-08: a PowerPoint slide with an empty text box that has no fill and no outline, which draws nothing and must not be counted, and its twin with a fill and an outline, which must count and be called an empty text box; 7 added 2026-12-07 from a real budget form, with invented data: an Excel sheet with an empty text box people must type in, which the report must call a text box and not decoration, and its twin with a cell to type in; white text on a white fill, where the report must name the sheet and cells, its twin in near-black, and its twin with the columns hidden, which is shown to nobody and must pass; an empty text box that carries Excel's text-box mark and has a fill, which must count like the rectangle it looks like, and its twin that draws nothing, which must not; 18 added 2026-12-04: Word headings made with a paragraph style and with a character style, beside a real custom heading style; a merged title row marked as the header row; a text box holding words and a described picture, and one with an undescribed picture that must be counted once; a deleted picture and a heading whose text is a pending deletion; a deck with no slides, an empty workbook and an empty Word body, beside a workbook with one cell that must still be checked; descriptions Word wrote by itself; a language code that is no language; two undescribed pictures in one group, each to be named; a link with no text in a page header; and one letterhead line above the first real heading, which is not an unmarked heading, beside two such lines and one after the first heading, which are. Earlier: red text on a slide shaded "Darker 50%" that must fail beside white text on the same shade that must pass, a tinted colour that must stay unchecked, a PowerPoint flyer whose 28-point heading sits after a bullet with a bold start, two untitled slides and a Word memo whose sentences start in bold and must NOT be called headings, faint text on a see-through panel that must be measured and fail beside dark text on the same panel that must pass, the same panel lying on a picture that must stay unchecked, text on a gradient that must be counted as unchecked, a link drawn in one of two colours that are both too faint, one real heading over twelve look-alikes in Word and in PowerPoint, undescribed drawn shapes in all three formats and a decorative twin, fake bold headings, alt panels never opened, unmarked header rows, untitled slides, "Sheet1", heading styles on blank lines, a document that declares no language, yellow text on white, a hand-typed bullet list, a link with no link text and a page of "click here" links that must NOT be scored, an Excel table created with "my table has no headers" ticked, a workbook that passes WCAG 2.1 outright while still carrying best-practice work, a white-on-white slide whose text actually sits on a dark banner shape beneath it, a PowerPoint heading typed into a plain text box, a PowerPoint table with its Header Row box unticked, a meeting agenda's roll-call table marked three ways — Word's Table Design Header Row checkbox, Repeat Header Rows, or nothing at all — a borderless grid pasted from the web that must stay a layout grid, a memo whose only heading-like line is its bold title and must not be accused, two bold section lines that must be, a one-slide deck with a typed title, a memo whose only list is typed by hand, a deck still titled "PowerPoint Presentation", a memo titled with its own file name, a workbook whose file-name-shaped title still names it, an agenda slide lined up in a table stripped bare that must stay a layout grid, light-grey text typed onto Excel's plain grid, a Spanish notice declared English beside the same notice marked Spanish, a deck whose properties part is damaged that must not be accused of having no title, a letterhead logo in a page header with no alt text, a report with 16 of 23 images described that must score what its PDF does, a Word file whose language is marked only on its text, a deck whose only language mark is one French word, a Word grid whose borders are all switched off, one whose table style draws nothing, a data table drawn with borders on its cells instead of the table, header rows marked but empty in Word and PowerPoint, an Excel table still headed “Column1, Column2”, and seven files written in legal forms the checker once misread — a picture described only by line breaks, a memo saved as UTF-16, bold switched off in Word and in Excel, a hidden slide and a decorative picture marked “false” and “true”, slides stored out of order, and a workbook whose cells carry no written addresses, plus ten shaped like the programs that write Office files — bullets typed under a layout that switches bullets off, python-pptx's default template, Google Slides' file-name descriptions, openpyxl's “Picture”, grey text on a master's white, white text on a dark template, a title typed in its band's own colour, a docx.js report with no language, a table LibreOffice wrote back without its Header Row mark, and a python-docx report — and five whose text takes its colour from somewhere other than the text: grey body text set by the master's text style, white titles on a band shaded darker than the theme's blue, a link PowerPoint draws in the theme's link colour though its text says white, black text on a yellow highlight on a navy slide, and a Designer backdrop set to show the slide's background) plus done-right twins and the same twin-ordering rule. Every format's unheadered-table trap asserts the same score, severity and grade ceiling. |
| Golden score ledger | `pnpm score-ledger` | Every control document's exact score, grade, and per-category verdict is pinned in `scripts/score-ledger.json` (495 rows, error behavior included; a run that compares fewer than 200 files fails). Any drift fails until a human re-blesses **with a written reason**: `pnpm score-ledger --bless --reason "…"` (since 2026-12-04; plain `--bless` stops). The reason, the rows that changed and the ledger's fingerprint are appended to `scripts/score-ledger-log.json`, and a test fails if the ledger is not the one the newest entry recorded — so a score cannot be moved by editing the file or by blessing without saying why. |
| Corpus coherence | `pnpm audit-corpus [dir]` | Runs every document in a folder (default `controls/`) and checks each report **against itself**: a deduction with no failing criterion behind it, a category marked not-assessed while the verdict accuses it, a perfect score labelled "No issues found" over a finding it printed, a grade that disagrees with its own number, and a Best-practices section listing anything but met/not-met. Plus one **second opinion** rather than a consistency check: where the report claims "no heading tags", it re-reads the PDF's RoleMap and fails if any custom tag actually maps to `/H1`–`/H6` — the false accusation that took two hand inspections to find on 2026-08-31. A violation is a defect in the checker, never in the document; none of these checks cares what a document scores. Not in CI (it needs real documents, which CI has none of) — run it before a release and whenever new agency files arrive. |
| Legal basis | `pnpm legal-basis` | Only WCAG 2.1 A/AA may move a score. Every scored category sitting below 100 must have at least one failing WCAG criterion attributed to it in the conformance verdict — and, since 2026-09-01, the converse in the same gate: every failing criterion the verdict names must correspond to a deduction (its first run found 11 real divergences). A report that cannot tie its own numbers to the law, in either direction, fails the build. (In CI since 2026-08-29.) |
| Best-practice basis | `pnpm best-practice-basis` | The converse of the legal-basis gate (2026-08-31): nothing the law **requires** may be filed under "not scored". Where a best-practice row reads NOT MET on a document whose same category carries a failing WCAG criterion, a person must have recorded why the two are different defects (`scripts/best-practice-basis.json`); a new, unreviewed pairing fails the build. Under-scoring — telling an agency it is compliant when it is not — is the more damaging of the two errors. |
| Re-save invariance + determinism | `pnpm resave-invariance` | Every trap rewritten by qpdf must grade identically, digit for digit — byte layout can never change a grade — and sentinel documents audited five times (three concurrently) must return identical results. |
| Encoding invariance | `pnpm encoding-invariance` | One document re-emitted in **every legal encoding of the same meaning** — attributes inline / behind a reference / as an array / via a class map, values direct or indirect, role-mapped custom tags, single-kid shorthand — must return an identical verdict. Generalizes re-save invariance from *different bytes* to *different legal structure*; found unsupported class-map attributes on its first run. |
| Encoding invariance (Office) | `pnpm office-encoding-invariance` | The same idea for Word, PowerPoint and Excel: one document, one deck and one workbook, each re-emitted in **every legal encoding of the same meaning** (90 in all) — five heading encodings, list numbering on the style, three header-row marks, VML and field-code forms, theme colours, a slide's background and bullets declared on the slide, its layout or its master, text colour and size set on the run or inherited from the master's or the text box's own style, both spellings of shrink-to-fit, language placement, `true`/`false` and every spelling of bold, and, for all three, UTF-16, a byte order mark, numeric character references, renamed prefixes, Strict namespaces and absolute targets. Each must return an identical verdict **and** an identical reading — headings, slide order, alt text, link text, table headers, contrast pairs. Found seven defects on its first run (2026-10-06). |
| Before-and-after pair | `pnpm verify-controls` | Runs the engine on one real PDF and its repaired copy and checks nine rules (scores in range, weights as configured, the repair made nothing worse). Run by hand; the gates above cover the rest of the corpus. |
| Live-site sentinels | `pnpm prod-sentinels` | After a deploy, three designed-answer traps are uploaded to the running site: the disguised scan must still score exactly 0/F, the hollow-alt census must read 1 of 3, the perfect document must still score exactly 100/A. CI proves the code; this proves the deployment. GitHub also runs it every Monday (`.github/workflows/prod-sentinels.yml`), so a server that drifts between deploys is noticed. Since 2026-12-04 the same three uploads prove more: the third goes through `/api/analyze-job` and its poll (the route the website uses), its result is saved and read back, `/status` must name nothing degraded, and the site's certificate must have more than 14 days left. |

`pnpm test` (`scripts/test.ts`) runs all three workspaces — `apps/api`, `apps/web`, and `apps/cli` — in parallel and prints one combined summary once every suite completes:

```
════════════════════════════════════════════════════════════
  TEST SUMMARY
════════════════════════════════════════════════════════════
  ✔ API      3735 passed (216 files)
  ✔ Web      2766 passed (152 files)
  ✔ CLI      204 passed (13 files)
────────────────────────────────────────────────────────────
  ✔ 6705 tests passed across 381 files
════════════════════════════════════════════════════════════
```

### API Tests (3,797 tests)

<details>
<summary><strong>Per-file coverage</strong> — all 220 test files — click to expand</summary>

| File | Tests | What it covers |
| --- | ---: | --- |
| `pnpmPin.test.ts` | 5 | **pnpm is pinned in one place.** `package.json` names one exact pnpm 12 and carries no settings block; the overrides in `pnpm-workspace.yaml` are the ones the lockfile was resolved with; the build-script allowlist is there; CI takes the version from `package.json`; `rebuild.sh` stops before installing when the running pnpm is not the pinned major |
| `redBlue20261130.test.ts` | 17 | **Red/blue review, 2026-11-30 — the API surface.** The real app on an ephemeral port, raw sockets where the attack is a body that never finishes: the global limiter is mounted before the body parser and the 5 MB text parser is on the bulk route only; text sent to a path that does not exist is answered at once; an unfinished JSON body is cut off at the deadline; a bulk report is stored under the name in its address, never the caller's label; `force` needs the service token; a `HEAD` does not use up a job's result; a name cut through a surrogate pair still encodes; the error log writes control characters as `\xNN`; `Worker` is removed from an audited page; type detection reads 1 MB at most |
| `uploadGuard.test.ts` | 8 | **Limits while an upload is arriving** (`middleware/uploadGuard.ts`). A real server and the real chain (guard → capacity → multer): an ordinary upload arrives whole; an address's 5th upload still arriving is refused and takes no place; a stalled upload is cut off and its place freed; a trickle that is never silent is cut off for being too slow; the bytes arriving are capped across all callers; an IPv6 caller is counted by /56; a slow upload that keeps sending is not cut off |
| `resultLimits.test.ts` | 5 | **A document's own strings cannot inflate its report.** Real child processes on hostile files built in the test: a PDF whose six Info entries point at one 4 MB string, and a Word file with a 6 MB title, both give a normal-sized report with no string over 4,000 characters; the clip works at any depth and survives a cycle; many strings under the per-string limit are still caught by the whole-result limit |
| `limitedCommand.test.ts` | 8 | **qpdf under operating-system limits** (`packages/analyzer/src/limitedCommand.ts`). Arguments are positional parameters, never script text (an injection attempt is echoed back unchanged); the tool keeps its exit status; a file past the size limit is stopped by the kernel; on Linux a process asking for more memory than the limit fails; no source file starts qpdf any other way; a real packed PDF is stopped while normalizing past the limit |
| `execGroup.test.ts` | 7 | **A stopped command takes everything it started with it** (`services/execGroup.ts`, used for veraPDF). A real launcher script whose child is not `exec`ed: plain `execFile`'s timeout leaves the child running (the scan works); the group kill ends it on timeout and on abort; output, exit status, a missing binary and an output overflow come through in `execFile`'s shape |
| `outputExpiryLimit.test.ts` | 5 | **A repaired PDF never outlives 30 minutes.** `expireOutputs` deletes whatever would pass its limit before the next 30-second check: a check well before the limit leaves the file; the last check before the limit deletes it, marks the job expired and records `verified_absent`; the one before that does not; the full sweep still runs the same step |
| `secureDelete.test.ts` | 5 | **Deleted rows are gone from the database file** — read from the RAW file. Without the setting a deleted row is still there (the scan works); with `secure_delete` it is not; the application's own connection has it on; the one-time compaction removes rows deleted earlier, records itself in the file, and a failure is reported, does not throw, and is retried |
| `backupSetAsideAge.test.ts` | 3 | **Every whole copy of the database has a limit in time.** Runs the real `scripts/backup-db.sh` against a real database in a temp tree: pre-deploy snapshots and `*.pre-restore-*` / `*.bak-*` copies older than 5 days are deleted and nothing else is; `BACKUP_SET_ASIDE_MAX_AGE_DAYS` is honoured; nothing is pruned while `rebuild.sh` is writing a pre-deploy snapshot |
| `eventErrorText.test.ts` | 4 | **Error text stored in a remediation event carries no server path and is bounded.** A real failed command's message loses its absolute paths; home, temp and working-directory paths are stripped, with or without spaces; the text is one line and stops at 300 characters |
| `analyzeJobSweepTimer.test.ts` | 1 | **An uncollected report leaves memory at its limit with no traffic at all** — fake timers, no access to the store |
| `compressedBodyTrailingBytes.test.ts` | 2 | **A compressed body must not end the API process** (GHSA-27r3-jxmh-p828, 2026-10-26). Drives the API's own JSON and `text/plain` parsers (`middleware/bodyParsers.ts`) over a real socket with upstream's payload — a gzip body, one stray byte, then 100 KiB that arrives after the decoder has finished — and asserts a normal 200 with nothing thrown outside Express. RED on body-parser 1.20.6, which answered and then crashed on the late bytes. |
| `figureImageCensus.test.ts` | 7 | **Images judged by the run they are painted in** (2026-10-26). Full pipeline on hand-built PDFs: a described figure that paints a picture and its drop shadow is ONE described image (the phantom that took a real course catalog from C to D); an image painted outside every tag beside it is still counted; an image in a run the tag tree never claims is counted (proven by breaking reachability); an image in a figure's child element or in a `<Formula>` is covered; an image tagged inside a text element is left alone; vector-only figures no longer hide an untagged image. Since v1.189.0 a picture tagged as part of a paragraph is judged too (1 of 2 described, not 100). |
| `severityGradeCap.test.ts` | 33 | The rule that a document's **score** may never outrank its worst unresolved finding, and that the letter is then derived from that score through the one published scale. Leads with **THE INVARIANT** — an exhaustive sweep over all 101 scores × 4 severities asserting `gradeForScore(capped)` matches 90/80/70/60 — because v1.58.0 capped the letter independently and shipped "D" above "80/100"; this makes that unshippable. Then each rung's ceiling (Critical 69, Moderate 79, Minor 89), that those ceilings are *derived* from `GRADE_THRESHOLDS` rather than hardcoded, that the cap **only lowers**, that the worst severity wins, that a never-assessed category cannot cap anything ("no images were found" is not a finding), idempotency, and pass-through on a null score or a non-array. `scoreCapReason` works from the **already-capped** score — all any consumer has — reporting the ceiling when the score sits at it. Plus `regradeStoredReport`: the stored score lowered *and* the letter re-derived from it, each profile capped against its **own** categories, the summary regenerated rather than patched (a stale one would reintroduce the "D above 80/100" mismatch verbatim), idempotency, and — because this runs on public share links — no throw on a malformed, truncated or ancient row. Closes with the four real documents that caused the change, now permanent fixtures in `controls/` |
| `tableHeaderParity.test.ts` | 52 | **One defect, one severity, in every format** (2026-10-05). A data table whose header row is not marked fails WCAG 1.3.1 identically in a PDF, a Word document, a PowerPoint deck and an Excel workbook, so all four must score it the same: the PDF rubric — the reference — lands a lone TH-less table at 45 (Moderate), each Office format must score exactly that, every otherwise-clean document carrying one caps at 79/C, two unheadered tables score what one does (Excel used to subtract 30 per table), a non-data table beside it does not dilute it (Word and PowerPoint used to average layout grids in as passing 100s), one headed plus one unheadered table lands in the same band everywhere, and the verdict names 1.3.1 in all four. Until then the same table capped a Word or PowerPoint file at 69/D, a PDF at 79/C and an Excel workbook at 89/B. Since v1.160.0 it also pins the layout-grid rule in Word and PowerPoint: a table with no style, border, fill or header row is never scored or gated. Since v1.201.1 one bad table never rounds away: among 109, 110, 111 or 500 tables it scores 99 and the document is 89/B, in every format |
| `pdfTableDrawn.test.ts` | 16 | **A PDF table that draws nothing is a layout grid** (2026-10-06, user decision). `analyzeTable` records its cells’ marked-content ids in pdf.js form (page from the cell, an ancestor, or an MCR dict; non-zero generations); `paintedPathBoxes` finds what the page visibly paints (fills and strokes, white and transparent excluded, clip paths never painted, transforms and form XObjects applied); `tableRegionsForPage` marks each table’s area drawn or not (backgrounds excluded, no text = no evidence); `pdfTableDrawsNothing` needs no header cells, a matched region, and nothing drawn; the scorer leaves a bare table unscored with an advisory while a ruled one — or one with no evidence — is still accused |
| `tableHeaderLabels.test.ts` | 10 | **Headers that label nothing** (2026-10-06, user decision: report, don’t score) — Excel tables still carrying “Column1, Column2” (recorded, reported, score kept; silent for real names and for tables with no header row), Word and PowerPoint header rows marked but empty, and PDF `<TH>` cells with no text — each an advisory with the score unchanged |
| `headingTitleParity.test.ts` | 19 | **One is a title, in every format** (2026-10-05). With no heading markup, one heading-looking line is the document's title and two or more are sections — the threshold PDF has used since 2026-09-02, now shared (`VISUAL_HEADINGS_FOR_FAILURE`). Pins it in PDF, Word and PowerPoint: one line is not scored and names no criterion, two lines lose points and name 1.3.1, and one title line costs nothing against a document with none. Since v1.159.0 it also pins the band at two or more: Critical in every format (PowerPoint adopted Word's formula). Until then a memo with one bold title line graded D in Word, B in PowerPoint and A as a PDF. Since v1.161.0 it also pins heading-like lines BESIDE real headings: Word and PDF cost the same (70 for two, 60 for three or more, 1.3.1 named), the PDF finding names each line and its page, and a PDF with no heading tags is still judged by the zero-tags census alone |
| `titleParity.test.ts` | 32 | **One title, one verdict, in every format** (2026-10-05). The same title string scored as PDF, Word, PowerPoint and Excel must get the same title score and the same 2.4.2 verdict: a file name or a tool default ("PowerPoint Presentation", "Final_Report_v3.docx", "Untitled", "Document1") loses half the title credit with F25 named; a file-name-shaped title that still names the document ("Annual_Report_2024") keeps full credit with an advisory; a descriptive title gets full credit and silence. Until then only PDF checked titles at all, and no format knew PowerPoint's own default |
| `ratioParity.test.ts` | 13 | **One ratio, one score, in every format** (2026-10-05). `shareScore` floors the passing share (16 of 23 → 69, never rounded up to 70; 199 of 200 → 99, never 100), and the same share of described images scores the same as PDF, Word, PowerPoint and Excel. Until then Office rounded and capped any failing share at 85, so 16 of 23 described was a C ceiling as a PDF and a B ceiling as a Word file |
| `coreGuardParity.test.ts` | 6 | **"Could not be read" is not "missing", in every Office format** (2026-10-05), end to end through the real parsers: a corrupt core-properties part names no 2.4.2 and says the title could not be read in Word, PowerPoint and Excel, while a readable part with no title is still failed. PowerPoint and Excel used to turn a damaged part into a confirmed "no title" |
| `languageParity.test.ts` | 27 | **One declaration, one verdict** (2026-10-05). The same declared language over the same text in PDF, Word and PowerPoint: Spanish declared `en-US` loses half the language credit and names 3.1.1, a non-code (`english`) does too, too little text stays silent. Office's own guard both ways — Spanish runs marked `es-ES` under an `en-US` default are never accused, Spanish runs marked `en-US` are — and Word's default language is read from `docDefaults`, then the default paragraph style, never from an arbitrary style. Since v1.161.0: with no document default, the language declared on more than half of the text is the language in Word and PowerPoint alike — every run marked en-US (what Set Proofing Language writes) passes, one stray marked run does not, en-US with en-GB is English, and a paragraph-style language counts |
| `scorer.test.ts` | 211 | All scoring categories, the mixed generic-`/H`-plus-numbered-headings penalty (Matterhorn 14-002 — 60, with an all-numbered no-false-positive guard), grade/severity thresholds, N/A handling, weight renormalization, executive-summary generation, the WCAG conformance gate, table header-association credit via `/Scope` or `/Headers`, table caption credited as a non-blocking note, filename-like titles earning partial credit without a false 2.4.2 failure, help-link accuracy (version-matched W3C Understanding URLs, no broken WebAIM anchors), supplementary findings (list markup, marked content, font embedding, empty pages, role mapping, tab order, language spans, paragraph count, PDF/UA identifier, artifact tagging, ActualText & expansion text, the Acrobat fix guide), the usage-based font-embedding exemption (a non-embedded font absent from pdfjs's visible-text census is exempt with honest wording and no 85-cap; present → flagged; census absent (legacy stored reports) → flagged; subset prefixes correlated across differing tags; exempt-path findings pinned never to match the action plan's `/non-embedded font/i` trigger; Adobe-parity encoding rule passes when all non-embedded fonts are exempt), the Heading Outline signals group (emitted with each heading's text when pdfjs resolved it, omitted when it couldn't, capped at 40 lines with a visible remainder note), and the reading-order figure exclusion (a figure tagged first but painted last — the Excel logo case — scores 100; the legacy deduction stands for stored payloads without the figure census; displaced TEXT still deducts with the census present) |
| `matterhornCompleteness.test.ts` | 44 | The v1.92.0/v1.94.0 Matterhorn completeness passes end to end — plus the red/blue proofs (a 10,000-entry single-chain RoleMap parses under a wall-clock bound; megabyte /Note IDs dedup by bounded prefix; OBJRs collected in EVERY serialization — indirect OBJR objects, /K → indirect kids arrays, inline struct-element kids — so a correctly tagged form can never read as all-untagged; print-production annotations never censused; /EF-less Filespecs never counted; widgets without /AcroForm never gate) — atop: `<Note>` /ID presence + uniqueness census (19-003/19-004, empty IDs count as missing), `<Formula>` alt census incl. role-mapped chains (17), TRANSITIVE RoleMap resolution (a `Custom → MyHead → H1` chain is a heading — the single-hop walk missed it), circular-map and standard-type-remap diagnostics (02-003/02-004), the unmapped-custom-tag census that ignores ACTION dictionaries, JavaScript action + name-tree censuses, multimedia-annotation counts that never count Sound OBJECTS, OCG config /Name + /AS checks (20-001/20-002), the `/Lang` shape check (half credit for "english", full for "en-US", never a 3.1.1 gate assertion), formulas pooling into alt_text coverage + the confirmed 1.1.1 formula failure, the notes/RoleMap/behaviors advisories with their absent-means-silent guarantee, 1.2.2 joining notAssessed only when media exists, and the three Adobe-parity rows (scripts/multimedia/flicker) passing as MEASURED when the censuses report nothing, not_computed when something is present, legacy-vacuous when a fixture omits the censuses |
| `pdfjsTextCensus.test.ts` | 9 | The pure text-census helpers (v1.94.0): `censusTextItems` classifying tagged vs untagged visible characters by MCID-bearing frames, artifact runs ignored entirely, Span-inside-P inheritance, whitespace never visible, PUA/replacement counting across all three planes; and `detectPdfUaFlavour` (attribute- and element-form part-2 declarations → ua2; part 1 / absent / namespace-only mentions stay ua1; later declarations found past earlier occurrences) |
| `integrationTextCensus.test.ts` | 8 | Full-pipeline integration over the two hand-authored synthetic fixtures: `partial-tagging.pdf` (one tagged sentence + three loose ones — Text Extractability capped ≤50 with the Matterhorn 01 block naming page 1, content-free check must NOT fire, document ≤79) and `unmapped-glyphs.pdf` (ToUnicode→PUA — capped ≤50 with the Matterhorn 10 block, no untagged-census false positive, document ≤79) |
| `qpdfParser.test.ts` | 149 | QPDF JSON parsing: StructTreeRoot/Lang/Outlines/AcroForm detection, heading tags (H1-H6 + generic /H) collected in document/reading order, table analysis (TH/scope/rows/nesting/caption/columns/headers) with nested tables excluded from the top-level count and ColSpan/RowSpan-aware column consistency, list analysis (LI/Lbl/LBody — LBody required, Lbl advisory), multi-widget form fields (radio groups collapse to one field with /TU from the parent), MarkInfo, RoleMap, tab order, font embedding, paragraph/language spans, figure alt text, orphaned-phantom pruning (container tags — `<Figure>`, `<L>`, `<Table>` — that carry `/S` but have no `/P` parent and are named by no `/K` are excluded when a StructTreeRoot exists, but never pruned in a treeless document), MCID content ordering, outline counting, tree depth, PDF/UA identifier, artifact tagging, ActualText & expansion text, malformed JSON, qpdf exit-code-3 recovery (warnings with valid stdout JSON), real qpdf-v2 `obj:`-key fixtures, the figure MCID census (direct /Figure MCIDs per page, role-mapped figures included, nested captions excluded — the reading-order fidelity metric's image exclusion), and the font rendering-reachability census (descriptors count only when a `/Font` resource dict — page, Type0 `/DescendantFonts` chain, AcroForm `/DR`, indirect dicts — can reach them; struct-tree `/ADBE_FT-Style` leftovers and fully orphaned descriptors are excluded; each live entry records its font's `/BaseFont` names for usage correlation) |
| `veraPdfBuffer.test.ts` | 7 | The audit-time veraPDF wrapper `runVeraPdfOnBuffer`: returns `available:false` without writing a temp file when `VERAPDF_PATH` is unset; otherwise writes a short-lived temp PDF, runs veraPDF against that path with the 30 s audit timeout, and unlinks it in `finally` (including when veraPDF rejects); never throws |
| `analyzeVeraPdf.test.ts` | 6 | The `/analyze` route attaching `pdfUaVerdict`: attached for a PDF when veraPDF ran, attached with `available:false` when it did not run (v1.91.0 — the report renders a "Did not run" disclosure from it instead of a silently hidden panel), and veraPDF not invoked for a non-PDF upload |
| `bulk-from-inventory.test.ts` | 42 | Bulk inventory scoring across all four formats: input validation, NDJSON parsing, `filterCategory` generalized beyond pdf-only (docx/pptx/xlsx), per-file content-type detection (real format sniffing, not the old blanket %PDF- gate), per-file `*_DISABLED`/`*_PARSE_FAILED`/timeout error-code mapping, and result-structure assertions (one bad entry never aborts the batch) |
| `analyze-url.test.ts` | 27 | Analyze-from-URL: SSRF prevention (private/local-address blocking), scheme validation, allowlist enforcement (against the real `services/urlPolicy.ts` exports, no longer a re-implemented copy), and route-level input/PDF validation and fetch-error handling |
| `xlsxService.test.ts` | 49 | Excel `.xlsx` parsing: workbook/sheet metadata, used-range and merged-cell counts, defined tables, picture/chart alt text and hyperlinks, cell-style contrast (large-text threshold; literal, theme-indexed + tint, and legacy indexed colors all resolved since v1.95.0; automatic colors unresolved; empty cells excluded), and DoS hardening — a real-cell-count `MAX_CELLS` cap (not the spoofable dimension ref), pre-counted drawing/hyperlink/table caps that reject before any read fan-out, a cumulative auxiliary-part byte budget that catches large object-sparse drawing parts fast, and aggregate zip-package limits (entry-count and total-uncompressed-size caps, even when no single part exceeds `XLSX.MAX_UNCOMPRESSED_BYTES`). Since v1.160.0: a cell with no fill is checked against the white grid (light text caught, a bare `<patternFill/>` treated as no fill), while non-solid patterns and sheets with a background picture stay unresolved |
| `pdfjsTitle.test.ts` | 72 | The filename-like-title classifier: flags real filename/tool-generated titles ("report_v3_final.pdf", "Microsoft Word - …", "scan_20240115") while preserving legitimate one-word titles ("Introduction", "Budget2024", "COVID-19", "Section-508") that the old heuristic erased, plus real-pdfjs wiring tests proving the /Info title is preserved with only the advisory flag set |
| `pdfjsHeadingOutline.test.ts` | 15 | PDF heading-TEXT extraction: the marked-content id → text map (innermost-run attribution, id-less BMC runs falling to the nearest enclosing id, unbalanced ends tolerated), the struct-tree walk (H/H1–H6 roles, Alt/ActualText preferred over content text, nested-span joining, blank headings skipped), and real-pdfjs wiring — a hand-built tagged PDF resolving to `[{level:"H1", text:"Hello Heading"}]`, the fully tagged fixture yielding a non-empty outline, an untagged PDF yielding an empty one |
| `pdfjsFontUsage.test.ts` | 5 | The content-stream font-usage census (`visibleTextFontNames`), real pdfjs on hand-built PDFs: a font painting visible text is reported (TJ arrays with kerning numbers included), a font painting only spaces is not, text in invisible render mode 3 (the OCR layer) doesn't count, returning to a visible mode does, and a page with no text yields an empty array (never `undefined` — absent means the census is unusable and the scorer must not exempt) |
| `pdfjsLinkText.test.ts` | 20 | PDF link text comes from the `<Link>` tag, not from geometry: the struct-tree walk pairs each Link node's content text with the annotation ids it references (pdf.js's bare `object` ids and prefixed `annotation` ids both normalized, nested spans joined, `/Alt` as the fallback for an image link, annotation-less Links reported with an empty id list), the text-bearing-figure census (page, alt status, length, 80-char preview; text-free figures skipped), `hasEOL` line breaks treated as word boundaries whether on an item or as pdf.js's separate empty item, and real-pdfjs wiring on a hand-built tagged PDF whose link rectangle also contains the origin of the following text run — the tagged link reads exactly `annual report` (the old geometric path read `annual report today. Visit www.example.org`), the annotation no tag claims is reported `tagged: false`, one entry per link, and the census counts 2 link annotations / 1 untagged |
| `linkTagging.test.ts` | 15 | Untagged links surfaced everywhere they belong: in a tagged document a `tagged: false` link counts as failing and is listed under `--- Links Not Tagged ---` with its page, is never judged on the text near its rectangle (no "vague phrase" from a fragment), and gets the Word text-box explanation plus Acrobat's Unmarked Links path in both the category and the per-document Acrobat block; an untagged document classifies every link on its text (no second penalty for the missing tree); legacy entries with no flag score exactly as before; 1–2-character text is labelled "too short", not "vague phrase", with page numbers; the conformance gate asserts 1.3.1 under `link_quality` only for a tagged document with untagged links; and Acrobat parity's Tagged annotations rule passes, fails `N of M`, passes vacuously with no link annotations, or stays `not_computed` when the census is absent |
| `readingOrderDriftPages.test.ts` | 4 | The reading-order card names its drift pages: `computeReadingOrderFidelity` returns `driftPages` (page + rounded match %) for every page under 80%, empty when none drift; the card line reads `page 2 (10%), page 4 (10%)` and caps at 12 pages with "and N more" |
| `textAsImageDetection.test.ts` | 15 | Text turned into pictures (v1.105.0): the shape test that separates a rasterized line of type from everything it could be confused with, every threshold pinned to a real file — the three ragged letterhead lines that motivated it (189/404/562 × 35) and a title stored as a picture at another resolution ("ADULT REDEPLOY ILLINOIS", 661×51) are accepted; seals, logos and photographs are rejected as near-square; hairline rules are rejected by the 8px floor; wide decorative colour bands (1274×194, 2390×199) are rejected by the 120px ceiling that replaced a too-loose 200; spacer slivers are rejected by the 40px width floor; plus the width-grouping rule that drops a picture sliced into identical horizontal bands — a control file's state seal came out as six 392px strips and every one matched the shape test, so three or more equal widths is read as a grid rather than prose (that file went from 7 flags to 1), while two equal widths stay a coincidence |
| `figureTextGuidance.test.ts` | 7 | "Add alt text" is the wrong fix for a `<Figure>` that is really a text box: text-bearing figures without alt are listed by page with their preview under `--- Figures That Contain Text ---`, with the instruction not to describe them (a Figure's alt replaces its contents) but to change the tag via Properties → Type; figures that already have alt are not listed; the block is absent when no figure carries text or the census is missing; the listing caps at 10; the retag path is appended to the per-document Acrobat block only when such figures exist; and the score is unchanged by the guidance |
| `ooxml.test.ts` | 34 | The shared OOXML core (`ooxml.ts`) used by the DOCX/PPTX/XLSX checkers: namespace-agnostic XML walking (`parseXml`/`rootElement`/`textOf`/`attrOf`/`childrenOf`/`rawText`), relationship-map parsing, core-property text extraction, drawing alt-text resolution (descr → title → decorative-at-any-depth), shared contrast math (`normalizeHex`/`contrastRatio` against known WCAG reference values), the manual-bullet regex, `readCapped`'s per-part byte cap, theme scheme-color resolution (`resolveSchemeColor`/`buildSchemeColorMap`), DOCTYPE rejection with entity-expansion hardening (a part carrying `<!DOCTYPE` is parsed as empty rather than handed to the XML parser, case-insensitively, while the five built-in XML entities still decode in ordinary text), and `assertZipWithinLimits` (the aggregate entry-count and total-uncompressed-size gate shared by every OOXML format, including exact-boundary and error-message cases) |
| `integration.test.ts` | 31 | End-to-end PDF analysis: accessible/inaccessible fixture scoring, category completeness, grade/severity validation, comparative scoring, malformed-PDF handling, and the Heading Outline signals surviving the full real pipeline (qpdf binary + pdfjs + scorer) with actual heading text |
| `docxService.test.ts` | 98 | Word `.docx` parsing: title/creator/language/page-count metadata (with `dc:language` core.xml fallback), heading extraction in document order with fake-heading (bold/large/styleless paragraph) detection, image alt text and decorative flags, table header/dimension/nesting detection (a header row is marked by Table Design → Header Row — `w:tblLook` firstRow, explicit or the legacy hex bit — or by Repeat Header Rows; the checkbox Word ticks by default never makes a bare grid a data table, and a pasted `w:shd w:fill="auto"` is no shading), link resolution via relationships, real-vs-manual-bullet list detection, run-level color contrast, format validation, `readCapped` zip-bomb resource limits, aggregate zip-package limits (entry-count and total-uncompressed-size caps even when no single part exceeds `DOCX.MAX_UNCOMPRESSED_BYTES`), and DOCTYPE/entity hardening (a DOCTYPE-bearing `document.xml` is neutralized rather than parsed, while `&amp;`/`&lt;`/`&gt;` in real heading and alt text still decode end-to-end). Since v1.160.0: header and footer images carry their location, the alt-text finding names them with the Mark-as-decorative route, and a decorative header logo stops counting. Since v1.162.0: layout vs data is decided by what a table DRAWS — borders switched off (`nil`/`none`) and a style that draws nothing leave a bare grid; the table's own cell borders, and a style that draws through `basedOn` or a conditional format, make it data; an undefined style counts as drawn |
| `audit-url.test.ts` | 5 | Fleet `audit-url` endpoint: profile-score extraction (strict/remediation, with pre-scoreProfiles fallback), report-URL building, SHA-256 Policy-A hash dedup, response shape, filename derivation (`remote.<type>` fallback, not hardcoded `.pdf`), the unsupported-type 422 gate, per-format error-code→HTTP-status mapping (`*_DISABLED`→415, `*_PARSE_FAILED`→422, timeout/killed→504, and a generic 500 that never echoes `err.message`), `sanitizeStoredReport` applied before the `shared_reports` insert, and the dedup branch regrading stored reports to the current scoring model before extracting the scalar pair — pinned against the real stored payload that exposed the fleet score mismatch (30/F stored → 47/F served) |
| `pptxService.test.ts` | 56 | PowerPoint `.pptx` parsing: package/slide metadata, title-first-shape detection, picture/table/hyperlink/list/media extraction, run-level contrast (shape fill → slide background → theme scheme colors, large-text threshold), and DoS hardening — shape and text-element caps that count at any nesting depth (not just top-level, not just shape count), a linear frame/pic walk that avoids double-counting nested graphicFrames, theme-color resolution bounded per analysis rather than per run, and aggregate zip-package limits (entry-count and total-uncompressed-size caps, even when no single part exceeds `PPTX.MAX_UNCOMPRESSED_BYTES`). Since v1.160.0: layout grids — a bare table (no style, or "No Style, No Grid") is `looksLikeLayout`, while a styled table or one with a visible border or fill is data |
| `safeFetch.test.ts` | 25 | SSRF private-IP classifier: IPv4 reserved ranges, IPv6 loopback/link-local/ULA, and the bracketed / IPv4-mapped IPv6 forms that previously failed open (`[::1]`, `[::ffff:127.0.0.1]`, hex-mapped) |
| `urlPolicy.test.ts` | 22 | The extracted URL/SSRF policy module: allowlist + subdomain matching, lookalike-suffix rejection, private/local-host blocking, `ANALYZE_URL_ALLOWED_HOSTS` env extension, the privileged public-URL validator, and `SafeFetchError`→HTTP status mapping |
| `redTeam20261125.test.ts` | 11 | 2026-11-25: the link option was opened to any public host for a day, red-teamed, and withdrawn. Pins the WITHDRAWAL (an anonymous caller is refused any host off the approved list; none of the any-host machinery remains in any route, the pipeline, the fetcher, the limiter or the config) and the hardening that was KEPT: the private-address refusal repeats neither name nor address; a name resolving to a private address is answered exactly like a missing name; local-only names are refused before any lookup; the 502 carries no remote status text; bracketed IPv6 literals are classified, and the SIIT and 6to4-relay ranges are private |
| `rateLimiter.test.ts` | 38 | The privileged bearer-token tier — constant-time `isPrivilegedRequest` (missing/wrong/empty/prefix/over-length tokens, feature-off when unset), tier selection (strict per-IP vs generous shared bucket), a live limiter test proving a token exceeds the anonymous cap on the same IP — plus both global-limiter carve-outs: `isRemediationStatusRequest` and `isStatusRequest` route matching (including lookalikes like `/api/statuses` and `POST /api/status`), `isGlobalLimitExempt` exempting exactly those two and nothing else, `tieredLimiter`/`globalLimiter` skip semantics that exempt them without draining the shared bucket, and `remediationStatusLimiter`'s own generous per-IP cap |
| `largeBody.test.ts` | 11 | Large JSON bodies over real sockets: read only on the two routes that carry one, after that route's own limiter, and only so many arriving at once, from one caller (an IPv6 block counts as one) and from everybody; places come back when a body finishes or the connection drops. |
| `feedback.test.ts` | 150 | Report an issue / Request a feature, through the real app with only the mail provider replaced: settings refused when malformed; text cleaned, quoted and cut; one fixed set of recipients; Origin and JSON checks; per-address, hourly and daily limits, under concurrency and as rolling windows; a place given back on a definite refusal; nothing about the caller added, and nothing quoted in an error or a log; PM2 and `rebuild.sh` wiring. |
| `status.test.ts` | 98 | The public `/api/status` payload, built against a real `:memory:` database provisioned by the actual migration runner (so the SQL meets production's real column types — `audit_log.created_at` is a UTC datetime *string* while `remediation_jobs.created_at` is an INTEGER ms epoch). Covers the document-event-type split (page audits and auth events excluded), extension-derived format buckets including `unknown_extension` for extension-less URL filenames, the 24h/30d windows, `last_audit_at` emitted as zone-marked ISO so it can't be parsed as local time, tiered failure semantics (qpdf/database → outage; veraPDF/Chromium → degraded), a corrupt database degrading to `database:"down"` rather than throwing, probe failures becoming data (`{ok:false, reason}`) instead of exceptions, a hung probe timing out under fake timers, and the two independent cache TTLs asserted by **probe invocation count** — the property that stops an uptime monitor spawning a veraPDF JVM on every poll. Also the letter-grade distribution: the A–F split, a NULL grade counted as `ungraded` rather than dropped, an unrecognized value bucketed there too without injecting a key onto the struct, a lower-case grade normalized into its letter, per-window filtering, zeroed buckets on the database-down path, and — the headline guarantee — **every window's buckets summing to that window's document total**, so the page can never print two figures that disagree. Plus refused uploads: the rejection event type asserted disjoint from the audited and page types, refusals counted without moving the audit total or the grade split, the extension buckets (`.csv`/`.tsv` sharing one, `.docx`/`.xlsx`/`.pptx` never falling into the legacy ones — a regression to an unanchored `LIKE` would reclassify every modern file), buckets summing to the refusal total, per-window filtering, zeroed shape on the database-down path, and the invariant that a refusal **cannot satisfy the remediation audit-gate** because its `content_hash` is NULL; failed-audit rows are invisible to every count; local time from `DEPLOY.LOCAL_TIME_ZONE`. Plus the v1.89.0 aggregates: `distinct_documents` counting distinct content hashes per window (the same bytes re-checked stay one document; NULL-hash rows and page audits uncounted), and `document_progress_30d` — the 30-day loop grouped by filename with runs/improvable/improved/reached-an-A folded from one-row-per-document SQL, a NULL-score row never counted as a run, the median lift suppressed to `null` below `STATUS.PROGRESS_MIN_DOCS`, and same-second ties broken by insertion order so first and last scores are stable. Since v1.90.0 the loop counts public uploads only: a fleet (privileged) row that leaked in would flip `improvable` — watched directly; unknown-tier (pre-migration) rows contribute nothing so the figures climb from tier recording; and `distinct_documents` is pinned to keep counting every tier Since v1.174.0, the re-audit summary counts a document as re-checked only when its content hash changed: re-uploading the identical file is not a re-check. |
| `auditLogTier.test.ts` | 3 | The write half of the privileged-tier metric: `recordAudit` must persist which rate-limit tier an audit came through. Runs the **real** writer against a real migrated in-memory SQLite database (the singleton is mocked to a `:memory:` instance), asserting a genuine round-trip — a trusted-tool audit stores `privileged = 1`, a public audit `0`, and a refused upload carries the tier too — not a spy on the insert |
| `statusPrivacy.test.ts` | 10 | Privacy guard for the public status document. Seeds `audit_log` and `remediation_jobs` with a distinctive filename and content hash, then asserts the counts prove the row was read while neither value — nor any `@`, nor any `/opt`-`/usr`-`/home`-`/Users`-style path — appears anywhere in the serialized JSON. Since v1.68.0 it also asserts the schema itself: the migrated database **physically has no** `email`, `ip_address`, or `user_agent` column anywhere, so identifying data cannot reach the payload because it cannot exist in the first place. Also pins probe failures to the closed reason enum (a thrown error carrying `/opt/verapdf/verapdf` must not reach the payload), engine versions to bare numbers rather than raw tool output, the disk section never naming a filesystem, and the top-level key set to an allow-list so a new field can't be added by accident. The seed now carries two versions of the same secret filename, so the v1.89.0 `distinct_documents` and `document_progress_30d` blocks are proven to consume the filename (as SQL partition key) and both hashes (in a DISTINCT count) while neither value ever appears in the JSON |
| `reportSanitize.test.ts` | 19 | `sanitizeStoredReport`, the store-boundary guard applied before every report insert: strips unsafe (`javascript:`/`data:`) help-link and conformance-finding URL schemes — including nested under `scoreProfiles.*.categories` — while preserving the finding text, rejects malformed (non-array `categories`, non-object) reports without mutating the caller's object, and tolerates malformed `conformance` shapes (string, null, missing `url`) without throwing |
| `migrations.test.ts` | 26 | The numbered SQLite migration runner (`PRAGMA user_version`-keyed): a fresh database lands at the latest version with the full schema and re-opening is a no-op; the version-selection algorithm applies exactly the `N+1..latest` migrations to a snapshotted database and bumps `user_version` after each one individually (not just at the end, so a crash mid-migration can resume); and the legacy fast-forward path — the core correctness requirement — lands an already-provisioned pre-migration-runner database at the latest version without re-running any `ALTER`, preserves its data, still runs later migrations after the fast-forward, and targets a FIXED baseline constant rather than the migration list's current length Migration 14's `idx_audit_created_at` turns the export's day-window query and the retention purge into index seeks (`EXPLAIN QUERY PLAN` pinned). Migration 15 rebuilds `remediation_events` without its foreign key: a fresh database has none, a populated v14 table is rebuilt in place with every row and id intact and the job becomes deletable, and re-running is a no-op. |
| `bindHost.test.ts` | 3 | The pure interface-selection helper behind the loopback bind: production returns the configured `DEPLOY.BIND_HOST` (`127.0.0.1`), development returns `undefined` (bind all interfaces, so the Nuxt dev proxy's `localhost`/`::1` target still resolves), and whatever loopback value is configured passes through — so a containerized deploy could set `0.0.0.0` without a code change |
| `bindLoopback.test.ts` | 3 | The wiring that keeps both app processes off `0.0.0.0` in production: `require`s `ecosystem.config.cjs` and asserts the web process's `HOST` equals `127.0.0.1` and agrees with `DEPLOY.BIND_HOST` (single source of truth), and source-inspects `index.ts` to confirm the API binds through `resolveBindHost(isProduction, DEPLOY.BIND_HOST)` rather than a bare port — so neither half can silently regress |
| `ooxmlWorker.test.ts` | 14 | The interruptible OOXML child-process worker (DOCX/PPTX/XLSX now analyze off the main event loop): results and `ParseError` codes survive the IPC round-trip, a timeout SIGKILLs the child rather than abandoning it and frees its concurrency slot, the promise only settles once the child's OS-confirmed `exit` fires (with a grace-timer fallback so it never hangs forever), and the spawn environment excludes API secrets while the child still boots and analyzes correctly |
| `uploadMiddleware.test.ts` | 44 | The multer upload filter: accepts PDF/Word/PowerPoint/Excel by MIME type or extension (case-insensitive, extension wins over a wrong mimetype), rejects unsupported files with a 400 (not the framework's default 500) whose message lists every currently-accepted format, and `acceptedFormatsMessage`'s one/two/many-way label joins (Oxford comma when all four formats are enabled) as formats are flag-disabled. Plus the recognized-but-unauditable formats: a `.doc`/`.xls`/`.ppt`/`.rtf` upload is told which modern format to produce and how, a `.csv` gets copy that never says "Save As" (converting a CSV to `.xlsx` to score better is bad advice), both still carry the 400, an unrelated type still falls back to the accepted-formats list, and none of the four modern formats is hijacked |
| `auditLogSanitize.test.ts` | 10 | The storage-hygiene guard for `audit_log`'s attacker-controlled text columns, added as the regression test for red/blue finding **R1**: markup stripped from a stored filename, an over-long name capped at `FILENAME.MAX_LENGTH` (the empirical repro was 4,040 characters), newlines removed so a filename cannot forge a second log line (**R2**, which this test is what found), a traversal attempt reduced to its basename, never an empty string, an ordinary filename left byte-identical, and idempotence — `routes/analyze.ts` sanitises before calling `recordRejectedUpload`, which sanitises again, and that must be a no-op rather than progressive mangling |
| `tableCells.test.ts` | 18 | The row, column and page of each header cell without Scope: merged cells, rows over several pages, pages the file does not record, tables in reading order; bounded work; a table inside a cell is never read. |
| `tableWhere.test.ts` | 6 | **Where to find each table** (v1.190.0): the rows that differ from what most rows span, measured against the majority rather than the first row, with each row's page; a table with no header cells placed by page, number in reading order and size; no score moves. |
| `imageWhere.test.ts` | 20 | **Where to find each image** (v1.189.0): the position words; `imageBoxOnPage` through the transform and the page's viewport; `imagePixelSize` from the paint arguments; pictures numbered top to bottom with a drop shadow counted once; drawn shapes gathered per page; the first 25 named and the rest counted by page; pictures in a document with no tags; pictures tagged as part of the text scored, not called too noisy; no score moves.; an icon under 50 pixels drawn large still counts, while a stretched one-colour pixel does not; a page's number reached only inside another stream (`/Stm`) does not hide a picture painted on the page itself. |
| `pdfPageProgress.test.ts` | 4 | **Page progress** (v1.189.0): pdf.js reports every page of both passes in order; a throwing listener is ignored; the worker's first page of each pass always reaches the API process; the job keeps the latest numbers and ignores news after it finishes. |
| `isolatedDb.test.ts` | 3 | Every API test file has a database of its own (v1.189.0): the setup file is registered, `DB_PATH` and the data directory are in a temporary folder, and the database opened is that one — never `apps/api/data/audit.db`. |
| `lifetimeTotals.test.ts` | 21 | The all-time counts keep counting deleted records: the real 365-day sweep and `clear-fleet-data.sh` statements, rollbacks, random inserts and deletes, `restore-db.sh` run for real; the totals cannot be lowered and hold nothing about a document; a lower count is reported. |
| `auditLogPending.test.ts` | 9 | A check the database refuses waits in memory and is written once, with its own time: locks waited for once, one bad record holds up no other, flushed before the database closes. |
| `largeBodyIdle.test.ts` | 4 | Large JSON bodies that stop or trickle are cut off and free their place; a slow honest one is read; report and bulk limits count IPv6 by its /56. |
| `detectLegacyFormat.test.ts` | 15 | Content-based recognition of the file types the tool can name but not audit, so a **renamed** file (a `.doc` saved as `.docx` sails past the extension filter) is not told to check whether it is a `.zip`. Covers each OLE2 directory stream — `WordDocument`, `Workbook` (BIFF8), `Book` (BIFF5), `PowerPoint Document` — the `ole-unknown` fallback for the rest of the family (`.msg`, `.vsd`), and RTF, which is text rather than an OLE2 binary. Also the bounds that keep it cheap and safe: the scan stops after 8 KB (a name past the bound degrades to `ole-unknown`, the intended trade) while one just inside is still found, the signature must sit at offset 0 so a PDF embedding those bytes stays a PDF, and empty/truncated buffers return null rather than throwing. Fixtures are synthesized in-test — the detector reads only the 8-byte signature and a UTF-16LE name, so committing real Office binaries would assert nothing extra |
| `remediateAuthz.test.ts` | 8 | Remediation job status/receipt authorization — since v1.68.0 the job's own download token is the **only** authorization there is (no owner identity exists): a request without the token gets a 404 (not a leak-revealing 401/403), the correct token gets 200, the wrong token gets the same 404 shape as missing, and an unknown job id 404s regardless of token |
| `contentHash.test.ts` | 3 | Every audit names the exact file it is about: the SHA-256 of a real PDF and a real Word file through the shared entry point, one changed byte gives another value, and the server's seal covers it. |
| `analyzer.test.ts` | 12 | The top-level `detectFileType`/`analyzeDocument` dispatcher: content-based format detection (PDF header, real Word/PowerPoint/Excel ZIP parts — never confused with each other or rejected as null for a non-document buffer) and routing to the correct pipeline, including that a `.docx` result omits PDF-only signals, an unsupported type is rejected cleanly, and a zip exceeding the aggregate `OOXML.MAX_ZIP_ENTRIES` cap is treated as unsupported/undetectable rather than crashing the dispatcher |
| `docxConformance.test.ts` | 14 | The Word WCAG 2.2 conformance gate: a clean document passes; confirmed failures fire for 1.1.1 (non-decorative image missing alt text, not decorative ones), 2.4.2 (no title), 3.1.1 (no declared language), 1.3.1 (a data table with no header row, but not a single-row layout-like table), and 1.4.3 (confirmed low-contrast text); 1.3.2 is always not-assessed and 1.4.3 is not-assessed only when no runs were checkable |
| `pageAuditor.test.ts` | 14 | `slimIssue`, the axe-core finding slimmer for page audits: maps id/impact/description/helpUrl/tags, caps returned nodes at 25 while `nodeCount` still reflects the true uncapped count, and tolerates missing/empty nodes, tags, or targets without throwing |
| `remediationJobs.test.ts` | 8 | Remediation job store: single-use download tokens stored hash-only and verified constant-time (tampered/empty/cross-job tokens rejected), status transitions (pending→running→stepped→complete/failed/expired), and audit-JSON round-trip — job rows carry no caller identity since v1.68.0 |
| `remediationCap.test.ts` | 4 | The in-memory per-IP daily remediation cap that replaced the old per-user SQL count (v1.68.0): admits up to the limit inside the window then refuses, keys callers independently, frees slots as reservations age out, and a refused attempt consumes no slot — the IP is used transiently in process RAM only, written nowhere, and the store resets on restart |
| `remediationLifecycle.test.ts` | 8 | Remediation lifecycle log + cleanup sweep against a real temp SQLite DB: append-only event ordering, path-hash privacy (no raw paths in the compliance log), delete-and-verify semantics (idempotent on already-absent files), TTL expiry deleting outputs and flipping status, stuck-job failure, sweep idempotency, and the start/stop of the cleanup interval being safe regardless of the feature flag |
| `docxScorer.test.ts` | 31 | `scoreDocx`: a clean document grades A with no failures, Text Extractability is an automatic pass (Word text is always extractable), Reading Order and Form Accessibility are marked not-assessed and excluded from the weighted average, the DOCX-specific `list_structure` category carries its own WCAG map, PDF-only signals (`pdfUa`, `adobeParity`) are omitted, the executive summary uses Word-appropriate wording, and the heading card's outline signals: every real heading listed as `H{level} "text"` (capped at 40 with a remainder note, long text truncated) plus fake-heading paragraphs listed verbatim so authors can find and restyle them |
| `pageAuditGuard.test.ts` | 8 | The headless-browser SSRF interceptor's decision logic: data:/blob:/about: allowed, non-http(s) blocked, document navigations allowlist-gated (open-redirect targets rejected), subresources IP-checked but not allowlist-gated, and the private-IP check still forced when a privileged token bypasses the allowlist |
| `adobeParity.test.ts` | 7 | The Adobe Acrobat parity report builder - the 32-rule mapping is still computed and persisted for backward compatibility, though no longer surfaced in the UI |
| `audit-url-page.test.ts` | 10 | The Chromium page-audit route's error handling: a busy-semaphore 503 keeps its existing safe message, timeout and non-timeout `auditPage` failures map to 504/502 without ever echoing the raw `err.message`, a post-audit failure (e.g. the `shared_reports` insert) falls through to a generic detail-free 500, and `sanitizeStoredReport` runs on the result before that insert; failed page audits recorded, expected failures log one line |
| `childSpawnEnv.test.ts` | 6 | `buildChildSpawnEnv`, the environment scrubber shared by every child-process spawn site: strips this app's known secret families plus any generic `*_SECRET`/`*_TOKEN`/`*_PASSWORD`/`*_KEY` name, preserves what the child needs to boot (including non-credential operational config like `DB_PATH` or an allowlist), never mutates the source object, and defaults to the real `process.env` |
| `conformance.test.ts` | 33 | WCAG conformance gate: version-flag switching between 2.1 and 2.2 criterion sets, form-field gating for 2.2-only criteria, and 1.3.2 Meaningful Sequence asserted only from the rigorous MCID order comparison (never from heuristic category scores) |
| `pptxScorer.test.ts` | 20 | PowerPoint scoring config and `scorePptx`: enabled by default with the spec's caps/weights, `slide_titles` registered in the WCAG category map and penalizing untitled or duplicate slide titles (naming the offending slide numbers), `reading_order` deducting for a title that isn't the first shape and advising on shape-heavy slides, and empty categories null-scored so they renormalize out of the weighted average |
| `xlsxScorer.test.ts` | 20 | Excel scoring config and `scoreXlsx`: enabled by default with the spec's caps/weights, `sheet_names` registered in the WCAG category map and penalizing only default-named *visible* sheets, `table_markup` scoring each multi-column defined table without a header row at the one value every format gives an unheadered data table (plain ranges and merged cells are notes, never deductions), and `title_language` scoring on title alone while explaining the language gap |
| `qpdfNormalize.test.ts` | 5 | Remediation normalize step: qpdf exit 3 (repaired recoverable damage, output written) counts as success, mirroring the audit's exit-3 recovery; hard failures still throw; a wall-clock timeout is passed to qpdf |
| `veraPdf.test.ts` | 9 | veraPDF JSON verdict extraction: rule identifiers built from clause + test number (never the "FAILED" status string), per-rule counts, and the authoritative failed-checks total |
| `pdfuaXmp.test.ts` | 3 | PDF/UA identifier detection from XMP through real pdfjs parsing — element form and RDF attribute form (`pdfuaid:part="1"`), which pdfjs's own parser misses |
| `pptxConformance.test.ts` | 5 | The PowerPoint WCAG 2.2 conformance gate: clean for a well-formed deck, fires 1.1.1/2.4.2/3.1.1/1.3.1/1.4.3 only on confirmed violations, and does not fire for untitled slides (a scoring-only deduction) or media (listed not-assessed) |
| `qpdfSpawnEnv.test.ts` | 3 | The qpdf subprocess spawn environment: both the sync (`execFileSync`) and async (`execFile`) qpdf call sites omit a planted secret (and other secret families like `JWT_SECRET`/`SMTP_PASS`) while keeping `PATH` |
| `xlsxConformance.test.ts` | 5 | The Excel WCAG 2.2 conformance gate: clean for a well-formed workbook (3.1.1 honestly not-assessed — Excel has no language property), fires 1.1.1/2.4.2/1.3.1/1.4.3 only on confirmed violations, and does not fire for merged cells or table-less data sheets (advisory-only deductions, not conformance failures) |
| `docxIntegration.test.ts` | 2 | End-to-end Word `.docx` analysis: a well-structured accessible document scores highly with no failures, and a poorly-authored one fails and cites the correct WCAG criteria |
| `pdfAnalyzerTimeout.test.ts` | 3 | The PDF pipeline's own (courtesy) pdfjs timeout: a pass that yields but never finishes is abandoned at `PDFJS_TIMEOUT_MS` and signalled to stop. Driven in process; the case it cannot handle — work that never yields — is `pdfWorkerIsolation.test.ts` |
| `pdfWorkerIsolation.test.ts` | 9 | PDF analysis runs in a process of its own and is killed when time or memory runs out (red-team review 2026-11-25). Nothing mocked: the child-process result equals the in-process pipeline's; a real 1.2 MB PDF whose page tree repeats one page 200,000 times is stopped at the limit while the calling process never stalls and the worker is gone afterwards; a worker over its memory limit is stopped by its own watchdog; the next PDF is still analysed; the watchdog kills a spinning process whose parent has gone or whose absolute deadline has passed; the memory limits fit two workers beside the API |
| `ooxmlMemoryLimit.test.ts` | 3 | The Word / PowerPoint / Excel analysis process is bounded in memory as well as time (red-team review 2026-11-25): an ordinary document is analysed as before; a document whose part inflates to the 30 MB cap is stopped by the worker's watchdog and reported like a timeout, not a crash; the heap and resident-memory limits are configured, passed to the child, and fit two workers beside the API |
| `pptxIntegration.test.ts` | 2 | End-to-end PowerPoint `.pptx` analysis: an accessible deck scores ≥ 90 with a clean conformance gate, and a hostile deck scores ≤ 45 citing the correct WCAG criteria |
| `xlsxIntegration.test.ts` | 2 | End-to-end Excel `.xlsx` analysis: an accessible workbook scores ≥ 90 with a clean conformance gate, and a hostile workbook scores ≤ 65 citing 1.1.1/2.4.2/1.3.1/1.4.3 |
| `remediate-spawn-env.test.ts` | 1 | The remediation worker's spawn environment excludes API secrets (`JWT_SECRET`/`API_PRIVILEGED_TOKEN`/`SMTP_PASS`) while preserving what the Java-based worker needs to run (`PATH`/`HOME`/`JAVA_HOME`/`NODE_ENV`) |
| `failureEventTypes.test.ts` | 5 | `STATUS.FAILURE_EVENT_TYPES` is exactly the `-failed` twin of every document/page event type and overlaps no other list; migration 13 adds a nullable `audit_log.reason` and lands a fresh database at `user_version` 13, safely re-runnable; the export config names a real IANA zone |
| `auditFailureClassifier.test.ts` | 8 | `classifyAuditFailure`: every rule of the spec's table — `SafeFetchError` → `fetch-failed` before anything else, 503 and refusal codes → `null`, parse codes / encrypted → `unreadable`, every timeout shape → `timeout`, `net::ERR_*` → `navigation-failed`, everything else (including non-Error throwables) → `internal`; never a substring of the message |
| `auditLogFailure.test.ts` | 7 | `recordAuditFailure` against a real migrated `:memory:` DB: `<base>-failed` event, NULL score/grade/hash, tier and reason stored, file names sanitised but URLs left intact (clamped at 512), an out-of-set reason degrades to `internal`, the other writers leave `reason` NULL, and an insert failure never throws |
| `auditFailureWiring.test.ts` | 10 | THE WIRING: `/analyze`, `/analyze-url`, `/audit-url`, `runUrlAudit` (fetch failures) and `/bulk-from-inventory` (per entry) each call `recordAuditFailure` with their own event type and the classified reason; 503 records nothing; bulk's upstream-HTTP-error branch records `fetch-failed`; 503 records nothing; every site records exactly once |
| `errorHandler.test.ts` | 10 | The extracted global error handler: a 4xx (incl. multer's 413) logs one line with status/code/method/path and nothing about the caller; a 5xx keeps the full error; responses are unchanged; body-parser's own 413 keeps its `request entity too large` body; `statusOf` normalises a falsy status to 500 |
| `dataDir.test.ts` | 6 | `defaultDataDir` derives from `DB_PATH` exactly as `db/sqlite.ts` does, and `status.ts` re-exports the same function |
| `activityDays.test.ts` | 11 | Local-day arithmetic for the export: days cut at Chicago midnight in CDT and CST, both 2026 DST transitions, calendar math across month/year/leap boundaries, the export window (grace + cutoff), and the `activity-YYYY-MM-DD.csv` name codec that recognises nothing else |
| `activityCsv.test.ts` | 9 | The CSV: the ten-column allow-list, RFC 4180 quoting, the formula-injection guard for every trigger character, BOM + LF, the policy's tier vocabulary, a hostile filename round-tripping through a parser with exactly ten fields |
| `activityExport.test.ts` | 8 | The runner against a real DB + temp dir: writes every complete day in the window and nothing outside it, header-only empty days, idempotent, never rewrites, prunes only matching names at/before the cutoff, atomic tmp+rename with 0600/0700, stale tmp overwritten, fails loudly on a blocked directory or unknown zone |
| `activityExportWiring.test.ts` | 4 | `runCleanup()` really runs step 8 against the real activity log directory (`logs/` at the repo root; `ACTIVITY_LOG_DIR` in tests), reports `activityFilesWritten`/`activityFilesPruned`, prunes old error-log files in the same step, and captures a failing export under step `activityExport` without blocking the other steps |
| `sweepStep8Isolation.test.ts` | 1 | The retention sweep's step 8 keeps its two halves independent: with the activity export mocked to throw, `runCleanup()` records exactly one `activityExport` error and still prunes an outdated `errors-*.log` (`errorLogFilesPruned` = 1). |
| `errorLog.test.ts` | 8 | The stderr tee behind `logs/errors-YYYY-MM-DD.log`: entries carry the UTC timestamp, level and the `util.format` text (stacks included); the original console call still runs; a new local day opens a new file; the per-day byte cap writes one notice and stops; an unwritable directory never throws and notifies stderr once; `uninstall()` restores the console; pruning deletes only `errors-*.log` at/before the cutoff |
| `activityLogsPolicyConformance.test.ts` | 5 | The data-retention page pinned to the code: § 7's windows equal `SHARED_REPORTS.AUDIT_LOG_RETENTION_DAYS` and `ACTIVITY_EXPORT.ERROR_LOG_RETENTION_DAYS`, § 7/§ 8 name `ACTIVITY_EXPORT.DIR_NAME`, § 8's reason list is exactly `AUDIT_FAILURE_REASONS` |
| `cleanupSummary.test.ts` | 8 | The retention sweep's one-line `[sweep] …` report (v1.88.1): every count on one line with failed steps named; silent for an idle interval sweep, always printed at startup; every captured step error goes to stderr; `runScheduledSweep` runs the real sweep and never rejects. |
| `logsSh.test.ts` | 36 | The real `logs.sh` run against a fixture `logs/` directory (`LOGS_DIR`, never SSH): a bare `./logs.sh` is the most recent audits newest first across days and caps at the 500-row default, `recent N` takes the last N overall and steps over an empty day, the bare-number and bare-date shortcuts, the table caption (count, day span, "today's audits are not on file yet") and its stderr placement for the paste formats, a quoted comma staying one cell in `--tsv`, `activity`/`failed`/`errors`/`grep`/`list` unchanged, `today`/`yesterday` accepted as DATE, every other date shape rejected with the accepted form and a live example — as exactly one message and exit 1 for every command that takes a DATE (bash drops errexit inside `$(…)`), today's activity explained, a missing day pointing at `list`, `help`/`-h`/`--help` being the script's own header and naming every command, format and date example (worked `docs`/`doc` examples included), and unknown commands/options failing loudly. The remediation loop: `docs` groups by filename with runs, distinct versions, first → last score and signed change, newest activity first, the failed attempt not counted and the singleton left out but counted in the caption; `docs DATE` narrows to one day and `docs N` to the N most recent audits; `doc` matches a name fragment case-insensitively or a content-hash prefix, prints the whole story oldest first with failed attempts included, says "no audits matching" cleanly, and demands a PATTERN with a worked example; `docs today` explains the midnight lag. `tail` without today's error file explains and waits — no `cannot open` warning — then follows the moment the first error lands; with the file present it announces the path and streams appended lines |
| `jobPurgeWithEvents.test.ts` | 2 | Step 4 of the retention sweep against a real file-backed database: a finished job past `JOB_ROW_RETENTION_DAYS` that still has events is purged, its events survive (the seven-year audit trail), no `purge_jobs` error is recorded and the `[sweep]` line reads `errors: 0`; the next sweep purges nothing new. |
| `backup.test.ts` | 9 | The nightly backup script (`apps/api/scripts/backup-db.mjs`): SQLite's online backup API rather than a file copy (a WAL-mode `cp` misses committed rows), snapshot verification (`PRAGMA integrity_check` + `audit_log` row count), rotation, `last-backup.json`. |
| `backupStatus.test.ts` | 13 | The `/status` payload's `backup` section from `last-backup.json`: never a filesystem path, the stale-after threshold, shape-complete when unavailable. |
| `qpdfCycleGuards.test.ts` | 5 | The structure-tree walkers in `qpdfService` / `qpdfStructTree` terminate on cyclic object graphs (a `/K` that names an ancestor). |
| `sharedReportsPurge.test.ts` | 3 | Physical retention of `shared_reports`: rows deleted only past expiry + grace (the 410 survives the grace window), idempotent, and the sweep runs on its interval even with remediation disabled. |
| `veraPdfHardening.test.ts` | 7 | veraPDF on the main analyze path: bounded concurrency, a spawn environment without API secrets, and error text that is safe to return to a client. |
| `analyzeJob.test.ts` | 9 | The async job model (v1.100.0): POST `/api/analyze-job` returns 202 `{jobId, token}`; the polling GET reports only REAL observed step transitions, then the result (or the synchronous endpoint's exact error body) exactly once. Wrong id and wrong token are indistinguishable (404, no existence oracle), and finished jobs expire. |
| `deployLimits.test.ts` | 12 | Upload caps must fit inside the proxy: every advertised body-size limit is asserted against the nginx `client_max_body_size` the deploy docs require — the one misconfiguration no route test can see, because nginx rejects the request before the app ever runs. |
| `gateLogic.test.ts` | 12 | Sabotage tests for the accuracy gates (v1.125.0): feeds the ledger/twin/template decision logic (`scripts/gateLogic.mjs`) exactly the failures each alarm exists to catch and asserts it RINGS — and stays silent when nothing is wrong. A gate that cannot fire is theater. |
| `headingContentQuality.test.ts` | 9 | Headings scored on what they SAY, not only their levels (2026-08-28): empty heading tags, whole paragraphs tagged as headings — plus the `markedContentAttributionReliable()` guard so pdf.js's own empty-pairs limit is never blamed on the document. |
| `humanBytes.test.ts` | 4 | `/status?format=json` byte counters carry a human-readable twin ("54.1 GB free of 76.4 GB") beside every raw value, formatted by the same helper the HTML page uses. |
| `languagePlausibility.test.ts` | 9 | The declared-language plausibility check (v1.128.0): `/Lang` FR over unmistakably English text is flagged from stopword evidence — with guards for short text, plausible declarations, and regional variants, so a correct tag is never accused. |
| `misspelledTagRoleMap.test.ts` | 4 | A tag differing from a standard one only in capitalization (`/Lbody`, no RoleMap entry) is reported as the misspelling it is — not as dozens of "missing `<LBody>`" accusations (the 246-page report's 43 list bodies, 2026-08-28). |
| `officePass.test.ts` | 28 | The v1.95.0 Office coverage pass end to end on REAL packages: DOCX theme-color contrast resolution, run-level language census, merged-cell and empty-row advisories, floating objects, forms honesty; XLSX theme (with tint) and legacy indexed palettes incl. the override, hidden sheets, form controls. |
| `pdfAnalyzerSequencing.test.ts` | 3 | qpdf runs to COMPLETION before the pdfjs pass starts (v1.109.0) — the pipe-starvation fix behind "too complex to analyze" on a document qpdf parses in 1.7 s; the sequencing is pinned so the passes can never share the pipe again. |
| `pdfjsBoundaries.test.ts` | 12 | The 8×8-fixture lesson (v1.125.0): tiny-image skip thresholds and census boundaries pinned at the unit level, so the properties the resave-invariance gate found stay held even when the corpus is rebuilt. Since v1.190.1 a 49-pixel image drawn 300 points wide counts, and the same image drawn small is still skipped. |
| `readingOrderForms.test.ts` | 5 | Reading order is NOT scored on forms: `/Caption` furniture ("Order Date:", "ZIP:") tagged where a reader meets it but painted last is how forms render — the DoIT XFA author dispute (2026-08-27) as a permanent fixture. |
| `reportsRoute.test.ts` | 2 | `GET /api/reports/:id` against a REAL migrated database — the v1.68.0 dropped-column 500 (a SELECT naming `email` after migration 11 removed it) that a green suite missed can never ship again. |
| `timeoutMessage.test.ts` | 7 | The timeout copy: an audit that runs out of time says the AUDIT ran out of time — it never accuses the file of being "too complex", the wording that misdiagnosed the qpdf pipe stall (2026-08-28). |
| `veraPdfJvmBudget.test.ts` | 3 | One veraPDF JVM at a time: the semaphore budget pinned against the measured cost (785 MB RSS, 191% CPU per pass on the 2-vCPU droplet) so the two WCAG/PDF-UA passes can never starve the box again. |
| `wcag21Purity.test.ts` | 2 | The grade is WCAG 2.1-pure — pinned, not promised (v1.135.0): the moment anyone maps a 2.2-only or PDF/UA-only rule into a scored deduction, the build fails; the strip's "Nothing beyond WCAG 2.1 A/AA is counted" is an invariant, not copy. |
| `visualHeadings.test.ts` | 46 | The visual-heading census behind the evidence-based "no heading tags" rule (2026-09-02): larger or bold short lines over body text count; a memo's bold label beside a plain value, a table header row (cells with wide gaps), a cover page with nothing beneath it, and a single title do not. Since v1.161.0 also `untaggedVisualHeadings` — heading-like lines tagged as ordinary paragraphs beside real heading tags — with one test per guard (attributable page, tagged text, not inside a heading even as a nested <P>, one block element tagged P or NonStruct, line ≥ 60% of the element, no trailing punctuation, no caption or source line, two or more pages); removing any guard fails its test |
| `ssrfResolver.test.ts` | 4 | `resolvePublicIp` judges EVERY address a name resolves to: a public first record paired with a private second (or a link-local IPv6) is rejected, and an empty answer is a DNS failure. |
| `logSanitize.test.ts` | 4 | `forLog` strips control characters and ANSI sequences from attacker-influenced strings before they reach the error log, and caps their length. |
| `parserHardening.test.ts` | 3 | Source-inspected guards: pdf.js runs with `isEvalSupported: false` and a bounded `maxImageSize`; every audit temp PDF is written owner-only (0600). |
| `remediateVeraPdfOutcome.test.ts` | 5 | veraPDF's three outcomes on a remediation job: passed, failed, and ERROR — an errored run records `verapdf_error` and stores a NULL verdict, never a failure. |
| `auditUrlEngineVersion.test.ts` | 8 | `/api/audit-url` de-duplication is engine-version aware: a report cached by an older engine is audited again, and a cache hit still satisfies the remediation audit gate. |
| `bulkInventoryRobustness.test.ts` | 20 | `/api/bulk-from-inventory` robustness: stored file names and failure records are total functions, inventory entries are validated up front, and one bad entry never costs the batch. |
| `clientKey.test.ts` | 11 | The shared per-caller key (`clientKeyFromIp`) and its wiring: every rate limiter and the remediation cap use the same key. |
| `docxBoldLeadIn.test.ts` | 5 | Word look-alike headings (v1.172.0): a sentence that only starts in bold is not a heading typed by hand; a line bold from end to end still is, and a space-only run between bold runs does not undo it. |
| `ecosystemConfig.test.ts` | 6 | `ecosystem.config.cjs` starts each server with `node` directly, so PM2 supervises (and caps the memory of) the process that is actually listening. And the API's `kill_timeout` is above `SHUTDOWN.DRAIN_DEADLINE_MS` + `FORCE_EXIT_GRACE_MS`, so PM2 never ends a graceful stop early. |
| `headingOverwhelmParity.test.ts` | 17 | The "a few real headings do not rescue an unmarked outline" rule (v1.169.0), identical in PDF, Word and PowerPoint: the threshold, the score and the finding. |
| `multipartFieldLimits.test.ts` | 9 | Multipart field-name limits on every upload route: a field name with an array index above the limit is refused, the GHSA-wc9g-mqfw-jrwm field pair gets a 400 instead of crashing the process, and the one-file upload every client sends is still accepted. |
| `officeEncodings.test.ts` | 21 | Legal encodings the Office checkers once misread: numeric character references, UTF-16 parts, bold written as off (`ST_OnOff`), `true`/`false` booleans, slides stored out of order, cells with no written address. |
| `officeReview.test.ts` | 84 | The whole-app review's Office findings (v1.168.0): shape-level links, hidden slides and sheets disclosed, highlighted text judged against its highlight, drawn shapes with no text, tables and text boxes counted for contrast. |
| `pdfAnalysisBounds.test.ts` | 8 | Bounds on PDF analysis: the wait line for a busy engine, pdf.js extraction honouring its abort signal, and scanned pages inside an otherwise-text document. |
| `pdfFigureKinds.test.ts` | 5 | PDF image findings tell pictures from drawn shapes, and an empty `/Alt` from an absent one (v1.170.0). |
| `placeholderAltText.test.ts` | 37 | Placeholder descriptions count as missing (WCAG F30): a file name, a single word such as "Picture", or a page label — in every Office format and in PDF figures. |
| `pptxBulletInheritance.test.ts` | 8 | PowerPoint list items: a placeholder's bullet is resolved through its layout, so a layout that switches bullets off is honoured and typed bullets are caught. |
| `pptxFlyerFindings.test.ts` | 14 | Three findings from one flyer (v1.171.0): a bold sentence start is not a typed heading and the largest text box is the one named; PowerPoint and Excel contrast disclose the runs they could not check; the file's title and a slide's title are told apart. |
| `pptxInheritedBackground.test.ts` | 16 | PowerPoint backgrounds followed slide → layout → master, the shapes layouts and masters paint beneath slide content, and a shape's own fill read as strictly as a background. |
| `pptxInheritedText.test.ts` | 28 | PowerPoint text colour, size and weight followed through layout and master text styles; sources that disagree leave the property unknown; shaded colours computed and every other modifier not guessed at. |
| `pptxSeeThroughFill.test.ts` | 15 | See-through fills (v1.172.0): a fill at partial opacity over one stated colour is blended and judged; over a picture, gradient or partial cover it stays unknown; a link drawn in one of two colours is judged when both give the same verdict. |
| `pptxShadedColours.test.ts` | 17 | Shaded colours (v1.173.0): `lumMod` / `lumOff` computed to within one step of PowerPoint's own palette for Accent 1, in fills and in text; a verdict that one step of rounding would flip is not given; tint, shade and the rest stay unknown. |
| `remediationQueue.test.ts` | 34 | The remediation queue (v1.168.0): the global worker cap, per-caller limits, spawn failures that do not take the API down, and the retention sweep that leaves no document bytes after a terminal state. Since v1.174.0: a malformed language is refused (400) before anything is written, and the typed title and language reach the job's working folder owner-only (0600). |
| `remediationWorkerCleanup.test.ts` | 4 | The remediation worker leaves nothing on disk after a failure and terminates children that will not exit. |
| `reportSeal.test.ts` | 84 | The report seal (v1.168.0): an HMAC over the whole result in canonical form, surviving the browser round trip; any change breaks it; a document seal never validates a page report. |
| `reviewFixes20261112.test.ts` | 29 | Fixes from the 2026-11-12 whole-app review: page-audit requests that bypass the interceptor are removed, job status polling is exempt from the global limiter, and job capacity is reserved before an upload is buffered. |
| `pageAuditAxeOwnPage.test.ts` | 5 | Regression for v1.175.1: with a REAL Chromium and the real `AxePuppeteer` (no network), a scan completes when the popup guard exempts axe's own blank page and fails without the exemption; unit tests pin that the exemption is by identity — the page our own `newPage` call created stays open, a blank no-opener page the site opens is closed even inside the window, and outside it every page is closed and `newPage` restored. Fails on v1.175.0 and v1.175.1. |
| `safeFetchDataRequests.test.ts` | 5 | v1.175.3, real sockets: `safeFetch` replays a page's data POST with its body and only content-type / accept / origin / CORS request headers (cookie, authorization and custom headers dropped; `set-cookie` never passed back), forwards the OPTIONS preflight, never redirects a POST or OPTIONS, and leaves a plain GET unchanged. Fails on v1.175.2. |
| `zipEntryPrecheck.test.ts` | 18 | Security review 2026-11-18 (High): a ZIP's central-directory records are counted from the raw bytes before JSZip parses anything — classic and zip64, a header that lies about its count (the walk follows record signatures, as JSZip does), JSZip's prepended-data shift, the stop at max + 1 — and `detectFileType` refuses a 20,000-entry zip64 package in under 500 ms without heap growth. All eight fail on v1.173.4. Since v1.173.6, a differential block checks eight archive shapes against JSZip itself (trailing junk after the end record, a moved or wrong zip64 locator, prepended data, truncation): the count must equal what JSZip parses, and a walk that gives up must be a file JSZip rejects — then refuses it (fail closed). Four fail on v1.173.5. |
| `analyzeJobEviction.test.ts` | 4 | Security review 2026-11-18 (Medium): a progress-job store full of finished, uncollected jobs still admits a new visitor and the pre-upload reservation; the oldest finished job goes first and newer results stay collectable; running jobs are never evicted (the unfinished cap still answers 503). Three fail on v1.173.4. |
| `securityReview20261118.test.ts` | 46 | Security review 2026-11-18 (Low/Info): Chromium launches with an explicit environment holding no privileged token or seal secret; URL fetches accept only ports 80/443 (allowlist and privileged paths); a network error never echoes raw socket text; `isPrivateIP` refuses CGNAT, documentation ranges, written-out and hex IPv4-mapped, IPv4-compatible, NAT64, 6to4-of-private, Teredo, site-local and zoned link-local addresses, and still allows public ones. Eighteen fail on v1.173.4. Since v1.174.0, the page audit's request routing: the pinned document host goes to Chromium; every other host is fetched by Node (`safeFetch`) and handed back with `respond()`, a refused fetch aborts, non-GET/HEAD to another host is refused, and `auditPage` is wired with the pinned host. Four fail on v1.173.6. Since v1.174.1, the per-audit download budget: never more than `maxInFlight` at once, bytes reserved before each download so concurrent ones cannot overshoot, the unused part refunded, and a stop after `maxRequests`. |
| `pdfDocMetadata.test.ts` | 8 | The remediation metadata step (v1.174.0): form values cleaned and validated (length, control characters, language-code shape); qpdf writes title, `/Lang` and `DisplayDocTitle` while keeping every other catalog key, and the output passes `qpdf --check`; on a tracked control the **real analyzer** then scores title/language 100 with no 2.4.2 or 3.1.1 failure and no score drop; an existing title still gets DisplayDocTitle. |
| `hidingNotRewarded.test.ts` | 2 | Decision 2026-11-18 ("the grade should not reward this"): on tracked controls, the content-free "remediated" ILHEALS copy (empty tag tree, every image an artifact) scores no higher than its untagged original; alt text and reading order are 0 with explanations, the artifact praise is gone, and the verdict names 1.3.2 (confirmed) and 1.1.1 (likely); a properly tagged copy keeps its reading-order judgement. Fails on v1.174.1. |
| `likelyFailures.test.ts` | 5 | The "likely — please verify" level (decision 2026-11-18): a heading look-alike is a likely failure and a missing title is not; the summary counts confirmed and likely criteria apart; only-likely failures make no "confirmed" claim; a criterion confirmed elsewhere stays confirmed. Plus decision 9: the Office missing-title finding explains why a title matters (NVDA/JAWS read the file name in Office; the Title becomes the PDF's title; the Access Board baseline requires it) without the old false claim. |
| `remediationGuard.test.ts` | 6 | The per-category remediation guard (v1.174.0): accepts an output that holds or improves everything; rejects a trade (one category up, another down, same total), a scored category that becomes not assessed (hiding), a new WCAG failure with every score held, and a drop in the total; a category not assessed before may become assessed. |
| `safeFetchDeadline.test.ts` | 8 | `safeFetch` has an overall deadline and aborts when the client has gone. |
| `urlAuditPipelineAbort.test.ts` | 2 | A URL audit stops when the client disconnects. |
| `workerGroup.test.ts` | 15 | The remediation worker's process group: `etime` parsing, real child processes, and the guards against signalling a process that is not ours. |
| `errorCodes.test.ts` | 40 | Every error body the API can send has `error` and a stable `code` (`services/apiError.ts`), walked route by route so a route added later cannot send a code-less error; 429 and 503 are one shape everywhere (error + code + `Retry-After`), including the 503 `SHUTTING_DOWN` every route answers while the process drains; the 413 for a JSON body states the real limits (1 MB JSON, 5 MB `text/plain` inventory); and `X-Request-Id` is on every response, different per request |
| `findingCodes.test.ts` | 19 | Structured findings: every result carries `schemaVersion` and `engineVersion`; `findingDetails` is index-aligned with `findings`, text identical; every emitted code is registered, starts with the document's format and sits under its own category; the registry (`packages/shared/src/findingCodes.ts`) is well-formed with no duplicate, unused or unregistered code; and a frozen snapshot fails the suite if a shipped code disappears |
| `openapi.test.ts` | 11 | `GET /api/openapi.json` pinned to the real router: the test walks the Express stack `createApp()` builds and fails when a mounted route is not described or a described route is not mounted; path parameters, unique `operationId`s and `$ref`s are checked; the shared error schema lists exactly the codes the API can send |
| `shutdown.test.ts` | 16 | Graceful shutdown (`services/shutdown.ts`): the order of the steps (stop accepting → stop the sweep → wait for work in flight, including an audit running after its 202 → browsers → database → exit), the deadline (exit 1), the backstop timer, an immediate exit on a second signal, and the in-flight tracker |
| `tempFiles.test.ts` | 18 | Temp copies live in one owner-only directory (`packages/analyzer/src/tempDir.ts`): `TMP_DIR` or `<os.tmpdir()>/file-audit-tmp`, created 0700, a symlinked default refused; the purge deletes only `<uuid>.pdf` files and `chromium-<uuid>` browser-profile folders, by age; the API purges at startup and in the retention sweep (`TEMP_FILES`) |
| `workerStderrCap.test.ts` | 8 | The repair worker's error output has a hard per-job byte limit (`jobs/stderrCap.ts`, 64 KB): output passes until the limit, then one notice line, then nothing; bytes not characters; a dropped write still calls back; a real process started as `jobs/remediate.ts` with its stderr on a file attempts 2.5 MB and writes at most the limit plus the notice, while any other process importing the module is untouched; the worker imports the limit before anything else |
| `remediateDownload.test.ts` | 15 | The remediation download is single-use, and the use is a completed transfer: HEAD changes nothing; a completed GET expires the job and deletes its files (next GET 410); an interrupted GET can be retried; of two GETs at once exactly one succeeds (the other 409); a wrong or missing token is the same 404 as an unknown job in every job state |
| `urlAnalyzeErrors.test.ts` | 11 | One error mapping for uploads and URLs: a password-protected PDF is 422 and named as such on `/api/analyze`, `/api/analyze-url` and `/api/audit-url`; a corrupt PDF likewise; a bulk-inventory entry's `errorCode` and the remediation preflight use the same mapping |
| `robustness20261124.test.ts` | 10 | The 2026-11-24 robustness fixes: a refused audit stops its veraPDF run and releases its slot and temp copy; a remediation worker's stderr reaches the error log; the first outcome of an analyze job is the only one; `/api/bulk-from-inventory` returns the report page link and takes its limits from `BULK_INVENTORY` |
| `qpdfOutputOverflow.test.ts` | 6 | qpdf output larger than `QPDF_MAX_BUFFER` gets its own error (not a timeout, sync or async); an encrypted file still wins over an overflow; a real timeout is still a timeout |
| `pdfjsPageRelease.test.ts` | 3 | `analyzeWithPdfjs` releases each page after use (`page.cleanup()` once per page per pass), does not hand back a detached buffer, and font names still resolve on later pages |
| `ooxmlRunnerOutsideRepo.test.ts` | 3 | An Office audit works when the working directory is outside the repository — the worker's `tsx` is never resolved relative to the working directory |
| `rebuildScript.test.ts` | 42 | `rebuild.sh` as a contract: passes `bash -n`; `--check` exits before anything is pulled, installed, built or restarted and writes no log; local edits are saved as a patch before being discarded; the previous web build is kept until the health gate passes; automatic rollback runs its steps in order, checks each one, can be switched off, and never touches the database; and when nothing answers at the public address the script names nginx, shows its last error and skips the probes (stopped nginx, running nginx, and a healthy deploy that prints none of it); and PM2's process list is saved after the health gate and never after a failed one, the script says so twice, says so when the save wrote nothing, and `--check` reports a saved list older than the last healthy deploy |
| `releaseScript.test.ts` | 32 | `pnpm release` (`scripts/releaseLib.ts`) against fixture files: version arithmetic, the six `package.json` writers, the README badge, the CHANGELOG / `docs/security-reviews` / security-log scaffolds with marked placeholders, refusal of a duplicate version, and the test counts written into the README badge and Tests line |
| `securityIndex.test.ts` | 9 | The README's index of security reviews and its contents list: the index is exactly what `pnpm security-index` writes and lists the same entries the site's Security reviews page lists first; every link goes to a file that exists and a heading in it; every review file is listed; the anchor rule matches ids read from GitHub's own rendering |
| `ciWorkflow.test.ts` | 3 | The CI workflow: "CI passed", the one check `main` requires, waits for every job; no check has been dropped; every action is pinned to a commit. |
| `versionSync.test.ts` | 11 | The release version is written the same everywhere: the six `package.json` files, the README version badge, the newest CHANGELOG heading, the newest security-log entry and the newest entry in the `docs/security-reviews` file for that version |
| `opsNginxTemplate.test.ts` | 11 | The nginx reference copy (`ops/nginx/audit.icjia.app.conf.example`) agrees with the code: ports, upload size and read timeout at least the documented proxy contract, forwarded address, HSTS at server level, no access log for the site with the error log kept, uploads passed straight through and each security header sent once — and it says at the top that it is a copy nothing reads |
| `redBlue20261221.test.ts` | 15 | The review of 2026-12-21: one caller cannot take every audit-job place, documents fetched by URL count in the memory budget, the hourly allowances count IPv6 by /56, a file's type is read once, and an empty file is called empty |
| `scoringGaps20261221.test.ts` | 13 | The three scoring gaps closed on 2026-12-21, at their edges: which color wins between the text, its styles and the document defaults, and what is never guessed at (automatic, hidden, looping, a table style's); the marks that make a typed list, tabs and tab stops, and text that looks like a number kept as written; and the arithmetic of PDF tables with and without header cells |
| `threeMoreScoringGaps.test.ts` | 31 | The three scoring gaps closed in v1.207.0, at their edges: six alphabets recognized, a broken letter map and a bilingual text left alone, and the languages Word keeps apart for right-to-left and East Asian text; whole pages marked as decoration beside repeated notices, described pictures and mostly hidden documents; and Excel conditional formatting: which cells a rule covers, when it could make text readable and when it cannot, and the rules newer Excel keeps in an extension |
| `threeScoringGaps.test.ts` | 17 | The three scoring gaps closed on 2026-12-23, at their edges: which runs the language check leaves out, and that a long passage in another language does not use up its sample; words colored inside an Excel cell against its fill, its styled table, its own color and large print; and PDF text no tag leads to: a tag tree of any depth or shape, loops, the 20% and 200-character lines, and no claim without the evidence |
| `pagePicturesAndTypedTables.test.ts` | 15 | Pictures of pages and tables typed with tabs (2026-12-22) at their edges: margins old and new, landscape sections, pictures turned on their side, old-style pictures, the 100-character allowance; slide footers against typed words, decorative backdrops, the deck's own slide size; and the typed lists, leader dots, fill-in lines and two-column blocks that are not tables. |
| `hiddenContentAndLookalikes.test.ts` | 20 | Hidden content and look-alike headings (2026-12-21) at their edges: hidden by the text, by a style, by both, and switched back on; hidden links, fields, headings, group members and old-style pictures; a document hidden from end to end; a hidden slide title that still counts; and which numbered or large lines are still typed headings. |
| `opsScripts20261221.test.ts` | 5 | Operations scripts run for real: the nginx check sends its FIXED message until it is accepted, the fleet clear-out backs up after the API stops, and the test summary reads counts through color codes |
| `analysisLineFairness.test.ts` | 12 | The analysis line is fair between callers: one running and six waiting each, the next slot to whoever has used least, the usage record bounded, and every route passing its caller |
| `artifactTextCensus.test.ts` | 8 | How much of a page's visible text sits inside artifact runs, counted from the page itself |
| `backupRestore20261204.test.ts` | 6 | `restore-db.sh` refuses while a process has the database open (and `--force` overrides); the backup compresses and verifies as a stream; `--verify` leaves no plain copy behind; the runbook restores before the first start |
| `categoryWeights.test.ts` | 12 | Every category weight for every format, as literals, with hand-computed totals for documents with two and three defects |
| `corpusUnreadable.test.ts` | 13 | The accuracy gates fail when a document cannot be read, unless it is one of the listed expected refusals |
| `dbRoleAndSchemaAhead.test.ts` | 7 | Only the API migrates: a worker opening an older database changes nothing and refuses to run; a database newer than the code is logged and reported as `schema_ahead` |
| `emptyDocument.test.ts` | 9 | A document with nothing in it is refused, not graded; one word, one cell or one drawing is a document |
| `heldDocuments.test.ts` | 9 | One memory budget for uploads held until their analysis ends (250 MB in all, 75 MB a caller), fitting under the process limit; a body the multipart parser refuses answers 400 |
| `javaTempDir.test.ts` | 8 | veraPDF and OpenDataLoader get a private scratch folder, named to the JVM, deleted after a normal run and after a run killed on its timeout; leftovers from earlier versions are purged without touching anything else |
| `languageSubtags.test.ts` | 10 | A declared language must be a real language code; the codes that mean no particular language are refused |
| `officeWhere.test.ts` | 7 | Where each Office item to fix is: slide, sheet and cell, the heading it sits under, and the object's name |
| `picturesOfPages.test.ts` | 4 | A page that is one page-sized picture with almost no text is a picture of a page; covers on a long report are not a scan |
| `placeholdersAccuracyReview.test.ts` | 113 | Descriptions, form labels and titles that say nothing are not accepted (and short real ones are); the checks run in linear time on 100,000-character hostile input |
| `rateTiers.test.ts` | 13 | The published rate limits are the ones enforced: constants, the real limiters' headers, and the numbers in the README and runbook agree |
| `requiredTools.test.ts` | 8 | A test that needs Chromium or qpdf fails, not skips, where `REQUIRE_TEST_TOOLS` names the tool; every tool-gated block goes through the one helper |
| `requiredToolsProbe.test.ts` | 2 | The probes behind that helper report what is really installed |
| `safeFetchRanges.test.ts` | 93 | Both edges of every private and reserved address range, judged on the resolved address; the redirect limit |
| `scoreLedgerLog.test.ts` | 27 | The score ledger cannot be re-blessed without a written reason: `--bless` needs `--reason`, the reason and the rows that moved are logged, and a ledger that is not the one the newest log entry recorded fails |
| `selfTest.test.ts` | 9 | The service's own test document: a valid one-page PDF that goes through the real analysis path; two failures in a row report `self_test`, one success clears it, a full line is not a failure |
| `severityBoundaries.test.ts` | 16 | The severity bands at exactly 39, 40, 69 and 70, through the real scorer |
| `storedReportGrowth.test.ts` | 9 | The same sealed result posted again returns the existing link; a web page has one identity however its address is typed; page audits have their own allowance |
| `pageAuditServiceToken.test.ts` | 5 | Over HTTP: `/api/audit-url-page` answers 403 without the service token, with a wrong one, or where none is set; the answer is the same for every address and no browser starts; with the token it works as before |
| `chromePin.test.ts` | 3 | The Chrome build named in `.puppeteerrc.cjs` is a full build number, is not older than the last security fix it was raised for, and is the one puppeteer starts |
| `supersededReports.test.ts` | 12 | A document's saved reports are kept only from its two newest engine versions; rows added for the same version cannot push a report out; hand-saved reports are never touched; the sweep chooses from the index alone |
| `sweepPrivacy20261204.test.ts` | 3 | The retention sweep removes a purged repair's file name from its event and folds the write-ahead log back, so a purged name is in neither database file |
| `tableHeaderPlacement.test.ts` | 11 | Header cells must be in the first row or start a row; a Scope pointing the wrong way loses the direction points; title rows and two-tier headers still pass |
| `uploadLimits.test.ts` | 8 | Upload size and file count through the real upload handler on both upload routes: an over-limit body and a second file are refused with the right status and code |
| `urlRoutesReal.test.ts` | 53 | The URL routes driven over HTTP with the real allow-list, fetcher, limiter and database: who may fetch what, what is stored, what each failure answers |
| `veraPdfTempFile.test.ts` | 3 | veraPDF's temp copy on disk: owner-only, the right contents, deleted afterwards |

</details>

### Web Tests (2,824 tests)

<details>
<summary><strong>Per-file coverage</strong> — all 152 test files — click to expand</summary>

| File | Tests | What it covers |
| --- | ---: | --- |
| `dataRetentionReview2026_11_30.test.ts` | 15 | **Policy v1.23, the 2026-11-30 full review.** Pins the page's WORDS to the code's facts: the header's last-reviewed date and § 8a's agree; the 30-minute, 10-minute, 20-minute and 5-day limits match the configuration and scripts that keep them; the sweep's task count matches the code's own list; the hosting provider's disk backups, the browser profile folder, local storage and the overwritten-row setting are all stated; § 6 and `/technical-details` list every event type the code can record; no page still says "at most one copy at any instant" or that the token is spent before streaming |
| `securityPage.test.ts` | 8 | The `/security` page: newest entry open; every earlier one folded, shown once, in two lists (security reviews and fixes first, every other release behind one fold); the rule that sorts them; drawn from the same entries as § 10 |
| `mobileNav.test.ts` | 6 | The header's navigation on a narrow screen |
| `tableCells.test.ts` | 12 | "Where in the table, specifically?": the place, words and steps for each header cell without Scope; the map; the to-do list, print and exports; a tampered stored report can neither throw nor invent a place. |
| `tablePlaces.test.ts` | 4 | The places of whole tables, read from stored JSON: uneven rows with their pages, a table with no headers, hostile values narrowed without throwing; the box, the Acrobat steps and the printout. |
| `imagePlaces.test.ts` | 12 | The places of images, read from stored JSON: page, picture *k of n*, position words, the action for a picture, a drawn shape, a picture outside the tags; impossible numbers and boxes refused; the box with its page drawings, five shown and the rest on request; the printout. |
| `handChecklist.test.ts` | 6 | **Personal checklist**: a labelled box for every check and a sign-off block; a skipped check filed with the unchecked items, never under passed; everything from the report escaped; the card beside the printable steps. |
| `schemaInPolicy.test.ts` | 5 | § 8a of the data-retention policy is held to the real database: the number of tables, a row for each, the newest migration, no binary column, the totals' columns. |
| `homeLiveNumbers.test.ts` | 17 | The count of documents checked on the home and trust pages is the one on `/status`: read on the server, every 15 seconds in the browser, dated; cleared when it cannot be read, never the figure recorded at a release; a slow earlier answer cannot replace a later one. |
| `metaDateHydration.test.ts` | 4 | Dates on server-rendered reports render the same on the server and in the browser |
| `tokenColorsHydration.test.ts` | 3 | Theme-bound colours are chosen consistently during hydration |
| `color-mode.test.ts` | 31 | Light-mode WCAG 2.1 contrast (all text/background combinations), dark-mode contrast validation, CSS variable definitions in both `:root` and `html.light`, color-mode toggle, no hardcoded dark-only colors in templates, branding-configuration checks |
| `colorTokens.test.ts` | 32 | The grade and severity palette, measured against the surfaces it is actually painted on. The dark colours run 5.3–10.3:1; the SAME colours on the light theme measured 1.9–3.8:1 — every one below the 4.5:1 WCAG AA floor, in a tool that exists to catch that. Both palettes are now asserted against all three surfaces of their own theme, which is what caught yellow-700 passing on white and the body surface but landing at 4.47:1 on `#f3f4f6`. Also pins that the two tables stay parallel (a grade in one and missing from the other would silently fall back to the dark hex), that `main.css` mirrors both for stylesheet use, and that the helpers return a plain hex rather than `var()`/`color-mix()` — load-bearing, because the test DOM drops inline styles containing either, which would blind every colour assertion in the suite. Closes with a deliberately non-vacuous check that the OLD single palette really did fail, so the file cannot quietly start passing if thresholds or surfaces drift. Plus `withAlpha`, which replaced 13 hand-written hex-alpha suffixes across 8 files |
| `serverStatusIndicator.test.ts` | 33 | The header's status light as a link with an accessible per-system tooltip. Pins the two traps: a plain `<a href="/status?html">`, never `NuxtLink` (a Nitro server route client-side-navigates into the SPA 404), and a real tooltip, never `title` (touch-invisible, screen-reader-silent). The accessibility contract each has a test: opens on keyboard focus not only hover, Escape dismisses in place and a fresh hover reopens (WCAG 1.4.13), `aria-describedby` wiring, the visible text as the link's name with no aria-label override (2.5.3), glyph **plus word** per system so state never rides on colour alone (1.4.1), `ok: null` rendered as "not yet checked" and never dressed up as up or down (including its glyph staying muted when the ✓/✕ marks gained their green/red — colour as a second channel beside the word, same measured tokens), and a dead API clearing the system list rather than asserting stale states. Then the contrast group, computed from `main.css` rather than asserted by eye: the tooltip's text tokens and the status text tokens must clear 4.5:1 on both the resting and the **hover** surface in both palettes — the hover surface is what caught green-700 at 4.46:1 and red-600 at 4.3:1 on light, and the raw `green-500`/`amber-500` this replaced measured ~2:1. Companion checks pin the component to the very tokens the arithmetic measures. Sabotage-verified: role removal, Escape un-wiring, surface-token swap, and a paled light token each fail Since 2026-11-24, probe outcomes: a 429, another 4xx, or a 200 that is not the health payload is "still checking", never offline — only a 5xx or no answer is; and polling is paced by state (20 s when healthy, quicker only while the service is not answering), stops in a hidden tab, and cleans up on unmount. |
| `securityAudits.test.ts` | 18 | § 10 of the data-retention page — the auditor-facing security history — after it went from 3,273 lines of hand-written markup (65 `<article>` blocks, ~46 lines and 8 duplicated class attributes each) to data plus one 161-line renderer. The migration was verified by rendering both versions and comparing the text of all 65 entries character for character; what remains here are the properties that must keep holding. The load-bearing group is the **safety argument for the renderer's `v-html`**: entries carry inline emphasis mid-sentence, so their text is markup and is rendered as markup, which is safe only because the strings are authored in this repository and compiled into the bundle. That is asserted rather than asserted-in-a-comment — only `<a>/<br>/<code>/<em>/<strong>` appear, no event handler, no `style`, no `src`, no `data:`/`javascript:` URI, no template interpolation, and every `href` is https or root-relative. Plus: every entry renders, every badge label has a colour (a typo would otherwise print a bare word mid-sentence), the notes render as markup rather than printing a literal `<strong>` (28 of them did, at first), the history stays newest-first and dated, and — the release-checklist gap that this found — **completeness**: every version in `CHANGELOG.md` at or above 1.18.0 appears in § 10 *and* in the README's Review history, with the "recorded after the fact" markers still in place. That started as a check on the shipping version alone (v1.63.1 had shipped without an entry), and was strengthened once the 27 § 10 and 29 README gaps behind it were backfilled — a per-release check cannot tell you the archive behind it is intact. Sabotage-verified by deleting a mid-history entry from each surface and by stripping the markers Since 2026-12-18 § 10 draws only the newest entry and links to `/security`, where every entry is drawn; the tests count them there and hold the two pages to the same totals |
| `clearerFixSteps.test.ts` | 11 | The report describes this document's own problem: a bad title is quoted and replaced, not called missing (all four formats); the required lettering step never says it can be skipped; the printed plan starts with the fixes and leaves out what is already done |
| `remediationOff.test.ts` | 3 | Automatic repair is off in the configuration, no script reads the old server variable, and no page describes it |
| `printablePlan.test.ts` | 43 | The printable action plan and its button. The load-bearing properties are that **both** fix routes survive into the printout — on screen they sit behind an accordion, on paper there is nothing to click and the reader may not be the person who chose the route — that document-derived strings are escaped (findings quote alt text, link labels and titles straight out of the uploaded file), and that the page is genuinely standalone: no scripts, no `<link href>`, no `src="http`, since it opens as a blob URL where a relative path resolves to nothing and a printout needing the network is useless on paper. Plus the page-break rules that keep a fix and its instructions together, the ink-friendly print styles, the human checks and unexamined criteria, the retitling the remediation page uses, and a source scan pinning the button onto **all four** surfaces that show a report — the same wiring gap that left the manual-review card missing from a whole view two releases earlier — plus a source scan that the button passes the stored Creator into the plan builder, so an InDesign annual report never prints Word-only steps |
| `manualReview.test.ts` | 34 | The checklist a report shows an author when there is nothing left to fix. A 100 used to yield an empty action plan and a line of bare criterion numbers, leaving the obvious question unanswered. Pins that the list is built from the checks that **passed** (failing ones are already the action plan), that unscored categories contribute nothing, that the scorer's own order is preserved so the heaviest checks read first, and that malformed input on a public shared report cannot throw. Two guards carry the weight: a **completeness** check that every scoring category able to pass has a prompt — so one added to the profile later cannot silently vanish from an author's checklist — and a copy check that each prompt names a concrete action rather than restating the check it came from. Then the card itself: six entries for a perfect document, the specific judgment automation cannot make ("'image', 'logo' and a filename all pass this check"), "Nothing below is a failure" stated outright, the unexamined WCAG criteria listed by name with working links, and a different framing on a report that still has fixes so it never reads as claiming a pass |
| `gradeCapNote.test.ts` | 10 | What the report shows now that score and letter are a matched pair again, on **both** views. The pair renders together; the "Fix progress" panel carries a plain **count** ("1 of 2 scored checks passed") rather than a second figure out of 100, which is precisely how the v1.58.1 layout failed — a reader read "81 of 100" as a percentage grade; unassessed categories are excluded from that count, and a check that did not apply is named as such rather than counted as passed; where the score sits at its ceiling the panel names the finding holding it there and the grade it caps to; and it stays silent when the score is below the ceiling or the document is clean. ScoreCard computes all of it from the **strict profile's own** categories, so it can never describe a document other than the one on screen |
| `backupsExplained.test.ts` | 13 | The answer to "why back up anything if nothing is stored?", pinned on **both** surfaces in one file — because the failure here is not a surface losing the explanation outright but the two drifting into different claims. On `/status`: the literal question is posed (not paraphrased), the ✓/✗ split names what a snapshot holds and what it cannot, the explanation survives all three backup states rather than only the healthy one, the collapsed peek says "records, not documents" so a reader who never expands it does not read "28.0 MB" as 28 MB of files, the policy link is same-origin with no script surface, the whole thing stays inside a collapsed `<details>` so the default page stays terse, and a payload with no `backup` field still renders nothing. On the retention page: § 7a exists, is anchored where `/status` links to it, is listed in the table of contents, draws both lanes to their own verdicts, and § 8 agrees. The load-bearing assertions are the **overclaim guards**, tightened for v1.68.0: both surfaces must still fail on "no personal data" / "no PII" / "anonymized" (a file name as uploaded can itself name a person), while now stating the affirmative absences — no accounts or sign-in, and no email, IP-address, or browser column in the schema — and describing what a snapshot holds as metadata about the audit. Reassurance by omission is the regression, and sabotage confirmed each guard bites |
| `actionPlan.test.ts` | 90 | The Simple view's action-plan mapper: a plain-language dictionary entry (jargon-free title AND why) for all 13 category ids, Critical→Moderate→Minor ordering with stable ties, PDF two-route vs OOXML one-route fix instructions, preference for the report's own Acrobat steps over dictionary defaults, unknown-id and missing-fileType fallbacks, forged-report input guards, and the `verdictPhrase` publication clause — plus the `text_extractability` failure-mode variants: non-embedded fonts on a tagged extractable PDF get a font-embedding step (never "picture of text"/OCR), untagged-or-empty-tree gets a tagging step, an AT-denying security setting gets a security step, and scanned/unrecognized findings keep the original OCR copy — plus InDesign creator detection: a PDF whose stored Creator matches InDesign (any era, any case) swaps the source route to verified InDesign steps under an InDesign-naming label, every entry with PDF source steps must carry InDesign steps (completeness, and none may mention Word menus), the variants are InDesign-aware too, and Word/unknown/missing creators keep today's routes byte-for-byte — plus two more findings-keyed variants: `alt_text` reports carrying `--- Figures That Contain Text ---` get "describe the pictures, retag the text boxes" (title, why, Word/InDesign source steps, and a dictionary Acrobat route with the Properties → Type path), `link_quality` reports carrying `--- Links Not Tagged ---` get "tag the links" with a real Acrobat route (Unmarked Links) instead of the source-only label while keeping the wording advice; both are InDesign-aware, obey the plain-language rule, and leave reports without those blocks on today's copy. Since v1.160.0 the title/language step routes Word's and PowerPoint's language problems (no language, an unusable code, a mismatch) to the language-only step under a title that is fine |
| `reportSectionOrder.test.ts` | 26 | Report layout invariants per view, source-inspected: both pages carry the exact `VISUAL VIEW`/`DETAILED VIEW` markers (visual first), the Detailed slice preserves every pre-redesign blocking-before-informational ordering unchanged, ReportVisualView's own source pins hero → tiles → verdict → plan → bars → technical report, and TechnicalReport keeps findings above the PDF/UA panels above methodology |
| `components.test.ts` | 47 | DropZone (drag/drop, all four format validations — PDF/docx/pptx/xlsx MIME + extension, size cap, per-format enable/disable flags dropping both the accept attr and the copy), ScoreCard (grade display, recommendation copy, all five grade colors, source-app-aware conformance-fix wording, and href-stripping for `javascript:` conformance-finding URLs while keeping the finding text), ProcessingOverlay (stage messaging), and the unsupported-format copy reaching the banner — legacy Office by behaviour rather than exact phrasing (the wording is owned by `@file-audit/shared`), and CSV asserted to never say "Save As" |
| `responsive.test.ts` | 34 | Responsive layout across mobile navigation, layout padding, ScoreCard, ReportContent, the index/report/history pages, CSS transitions, and the scoring modal |
| `accessibility.test.ts` | 51 | WCAG 2.1 color-contrast verification for dark and light modes (4.5:1 minimum across all text/background combinations), regression guards against low-contrast classes, semantic HTML landmarks, link accessibility, and component-level a11y — including, since v1.156.5, that the upload box works without a mouse: a native button and the only tab stop, pressing it opens the file picker exactly once, its name is its visible words plus a hidden "for files to audit", drag-over and drop still work, and its focus ring's `--link` clears 3:1 against `--surface-body` in both themes (read from `main.css`, with a control proving the check can fail) |
| `reportExportBanner.test.ts` | 34 | The exported report banners across all three export formats (Markdown/HTML/text): filename-first framing, format-aware labels (PowerPoint slides, Excel sheets, PDF pages), and stored-XSS hardening — `buildHtml`/`buildMarkdown` never emit a `javascript:` conformance-finding or help-link URL as a live link target (Markdown link or HTML `href`), while keeping the visible text |
| `report-content.test.ts` | 29 | The shared ReportContent component (score table, Document Metadata, Detailed Findings, Not Included in Scoring) rendered by both the live page and shared reports: grade/severity colors from the shared palette, the Category/Score/Severity column set with no per-category letter and a caption that promises exactly that (2026-09-01), score-table `scope="col"` headers and a visually-hidden `<caption>` (Task F6), N/A subsection + footnote gating, the aria-expanded export-snapshot contract, technical-signals panels open by default (the pill starts on Advanced/aria-expanded true and collapses on click — a reader in this view has already asked for depth), help-link href-stripping for `javascript:` URLs (stored XSS), a malformed-stored-report SSR crash guard (non-array `categories`/`findings`), and the Document Metadata panel rendering PDF/Word/PowerPoint/Excel metadata (discriminated by `fileType`, a real `0` count rendering as "0" rather than "Not set", the panel disappearing when no metadata object is present, and the panel's fix-step tie-in line naming the app the steps target from the recorded creator) |
| `documentMetadata.test.ts` | 14 | The shared metadata presentation both views draw from (`utils/documentMetadata.ts` + `DocumentMetadataCard.vue`): `metadataItemsFor` returns the same field inventory as the Detailed panel for all four file types (with the fileType discrimination and old-report fallback preserved, and a real `0` still the digit 0), `formatMetaDate` keeps the panel's long-standing format, `sourceTieInLine` names InDesign / Word / the honest fallback / the uploaded-Office-file-is-the-source per case and **can never disagree with `buildActionPlan`'s own InDesign detection** (both key on the exported `isInDesignCreator`), and the card itself renders every row with "Not set" for missing values, the tie-in line, a plain statement when the file records nothing at all, and survives a null result |
| `tableSemantics.test.ts` | 12 | Source-scans every page/component for table semantics (Task F6): every `<table>` has exactly one `<caption>`, and every `<th>` declares `scope="col"` |
| `ai-analysis.test.ts` | 31 | `buildAiAnalysis` — the AI-analysis export and prompt generation, remediation-focused output, and per-format framing (slide count and PowerPoint title for pptx, sheet count and Excel fix wording for xlsx, unchanged Pages/Acrobat wording for pdf) |
| `findings.test.ts` | 32 | Findings utilities: guidance-vs-actionable finding classification, per-card finding partitioning, and `findingMark` — the one rule for the mark beside each finding, shared by the live card and the HTML export |
| `scoring-display.test.ts` | 15 | ScoreCard grade color mapping (A-F), the conformance-verdict explanation, and the single-Strict-view guard |
| `modeDivergence.test.ts` | 21 | `naReason`, the Not-Applicable/Not-Assessed explanation text (a not-applicable Heading Structure now says why, in words that fit every format): format-scopes claims that used to read as universal — `color_contrast` and `reading_order`'s PDF/Acrobat-specific wording now says so explicitly (with a Word equivalent added for reading order), `alt_text` points to the right pane in Word/PowerPoint/Excel as well as Acrobat/PAC, `bookmarks` is stated as PDF-only rather than implying PowerPoint is scored by slide count, and unrelated categories (`table_markup`, `link_quality`, `form_accessibility`) are asserted unchanged; each reason is written for its own file type, and a Word or Excel file with form fields is never said to have none |
| `ReportActionBanner.test.ts` | 13 | The ReportActionBanner component — the report-page severity-count banner (singular/plural critical/moderate/minor combinations, the all-pass state) and format-neutral wording that never says "PDF" for a docx/pptx/xlsx result |
| `uploadFormats.test.ts` | 19 | The `uploadFormats` composable: builds the file-input `accept` attribute and format-list copy from the PDF/docx/pptx/xlsx enable flags (Oxford comma at four, comma-free "and" at two, exactly the disabled format dropped), and `unsupportedFormatHint` — pointing a user who picks a legacy `.doc`/`.xls`/`.ppt`/`.rtf` file at the modern format and the Save As fix, case-insensitively, while returning null for modern OOXML and unrelated file types. Each legacy message must also set the expectation that converting carries content but **not** accessibility structure. CSV is asserted as the deliberate opposite: it says there is nothing to audit, that this is not a defect, and points at the page linking the file — and is pinned never to contain "Save As", because telling a CSV author to convert produces a worse artifact and a meaningless grade. `.tsv` resolves to the same message |
| `useReportExport.test.ts` | 17 | `useReportExport`'s format-neutral fixes: `baseFilename` strips the source extension for every audited format (previously left `.docx` dangling), `buildJSON`'s `llmContext.standards` includes PDF/UA only for actual PDFs (not PowerPoint/Excel, and still included for legacy fileType-less PDF reports), the LLM prompt and remediation-plan fallback no longer hardcode Adobe Acrobat, and the scanned-document wording in `buildHtml` says "document" rather than "PDF", and the 2026-09-01 no-per-category-letter contract across text/markdown/HTML exports (JSON keeps `grade` as machine data) |
| `actionPlanComponent.test.ts` | 13 | The ActionPlan timeline rail: numbered steps with step 1 auto-open, exclusive-open accordion (opening a step closes the previous; clicking the open step closes all), both fix routes and WCAG chips in an expanded step, the `show-evidence` emit, blocking-steps subtitle math, the green pass card with the manual-review reminder, and re-seeding to the new first step when the steps prop changes (batch tabs). Visibility asserted via the style attribute — vue-test-utils `isVisible()` is structurally blind under happy-dom |
| `reportHeader.test.ts` | 9 | The Simple view's header pair: ReportGradeHero (grade + score + plain-language verdict; the blocker-leads rule — a Critical drops the grade adjective, counts itself, and colours by severity so a weighted-average "A" can never render "Excellent — not ready to publish" in green — plus singular/plural, the moderate-only and clean phrasings, and NO publication clause for category-less page-audit reports) and SeverityTiles (per-severity counts, icon + label + number pairing, muted zero tiles). The standards strip is `twoStandardsStrip.test.ts`'s subject — VerdictStrip was retired in v1.137.0. |
| `exportActionPlan.test.ts` | 9 | `buildHtml`'s Visual-view mirror: the action plan renders between hero and category table ordered Critical-first, severity tiles and the verdict phrase appear, every legacy section is retained, an InDesign Creator in the stored metadata swaps the exported source route to InDesign steps, page-audit-shaped results get no plan/pass-card/verdict and no crash, clean reports get the pass card — and the XSS case pushes `<script>` payloads through the plan block's real dynamic paths (Acrobat-marker steps and unknown-id fallbacks), asserting the escaped forms appear; and no green tick on a failing category's failure lines |
| `reportViewToggle.test.ts` | 12 | `useReportView` (visual default, stored preference applied on mount, garbage values ignored, persistence to `far:report-view`) and the ReportViewToggle control (`aria-pressed` states, `update:modelValue` emit, plain-word labels, `data-export-exclude`) |
| `reportVisualView.test.ts` | 12 | The assembled Simple view: zone DOM order (hero → tiles → verdict → about-this-document → plan → bars → technical report), plan steps built from the result, the failure-mode plan copy wired through (a fonts-only Text Extractability flag renders the font-embedding step, not the scanned-document copy), the stored Creator wired through (an InDesign-made PDF renders InDesign source steps), the About-this-document card rendering the stored metadata and fix-step tie-in above the plan, warnings + notice slot, evidence clicks opening the technical expander, the page-audit guard (hero only — never tiles/plan/bars/expander/pass-card), and legacy strict-profile derivation matching the Technical view |
| `technicalReport.test.ts` | 6 | The Full-technical-report expander: collapsed by default behind a real `aria-expanded` button, expanding to reveal the conformance detail (failing criteria, not-assessed list, standards basis), executive summary + audit-scope caveat, embedded ReportContent without its score table, and `v-model:open` for evidence links — plus ReportContent's `showScoreTable` prop defaulting to today's behavior |
| `categoryBars.test.ts` | 9 | CategoryBars score-table parity: one row per scored category with label, grade-colored bar, numeric score, and severity chip — and NO per-category letter (2026-09-01: a letter beside a category score was read as the document's grade, by the product's own author); full-sentence `aria-label` per row naming score and severity only; N/A rows distinguishing not-assessed from not-applicable with their `naReason`; malformed categories rendering empty rather than throwing |
| `remediateDownloadPlacement.test.ts` | 12 | The remediation results page, source-inspected: the remediated-file download controls (filename options + button) render inside the "After Remediation" card after the ScoreCard, the old standalone download section is gone, and the readiness banner is grade-gated — a fix-before-publishing warning for anything below an A (strict-profile grade, matching the card's own ScoreCard), a ready-to-publish note on exactly A |
| `analyticsUrl.test.ts` | 6 | `analyticsPagePath`, the URL that leaves the site for the analytics server: per-job `/remediate/<uuid>`, per-file `/report/<id>`, and per-audit `/page-report/<id>` collapse to their base routes (the dashboard was filling with single-visit rows per file hash), every other route passes through untouched, look-alike prefixes (`/remediation-guide`) are not collapsed, and a contract walks the real `pages/` directory so any dynamic `[param]` route the normalizer doesn't collapse fails the suite |
| `backNavSpacing.test.ts` | 6 | The "← Back" nav on /technical-details and /data-retention keeps an explicit positive gap (`mb-6`) and never a negative margin — the Tailwind v3 `-mb-4`-against-`space-y` idiom inverted under Tailwind v4 (space-y sets the element's own margin via zero-specificity `:where()`, so a real negative class replaces it) and drew the Back button over the page eyebrow |
| `remediationFailedCard.test.ts` | 9 | The failed-remediation card, source-inspected: the source-document route ("last resort" stated in words, fix → re-export → re-audit) renders before the Acrobat fallback, "Scanned / image-based content" is gone from the common-reasons list (0→0 passes the regression guard, so scanned files complete rather than fail), the fix-step version note is present, and `SourceDocumentNotice` renders on the failed state |
| `remediationOutcome.test.ts` | 9 | `buildRemediationOutcome`, the per-category dispositions behind the remediation results: a flagged category that comes out clean is fixed, every still-flagged one is exactly one of improved / unchanged / declined / new (numbers from the real ARI fact-sheet run), improved-but-still-flagged never doubles as fixed, never-flagged and not-applicable categories are excluded, Critical→Moderate→Minor ordering, a flagged category missing from the after-audit stays visible as unchanged, and forged-receipt input guards |
| `remediationResultsMatchFindings.test.ts` | 7 | The remediation results page matches the audit findings, source-inspected: dispositions come from `utils/remediationOutcome` (no inline score buckets), "No change" is stated in so many words, every disposition renders a distinct label, still-flagged rows show before → after scores and the action plan's own step copy via `buildActionPlan`, the fixed list derives from the outcome (no double-listing), and the outstanding count is wired to the same list the rows render from |
| `exportSnapshotAccordion.test.ts` | 18 | The snapshot HTML export vs the exclusive accordion: plan-step toggles are never clicked during export (live accordion state untouched) and the exported document force-shows every `.plan-step-body` and the technical-report body regardless of captured inline styles Since 2026-11-24 the exported HTML has no dead controls: script-dependent buttons become static text, nothing focusable is left that does nothing, export-excluded controls are dropped, the live page is untouched, and the page is restored (focus included) even when building the file fails. |
| `wcag.test.ts` | 12 | `WCAG_MAP`'s remediation guidance: every fix-it category gained a Word/PowerPoint/Excel equivalent alongside its existing Acrobat steps (Styles gallery for headings, the Alt Text pane, the Table Design Header Row checkbox with the older-Word Repeat Header Rows note, the Selection Pane and linear-flow guidance for reading order), `link_quality` no longer frames every fix as a pre-PDF-export step, `bookmarks` is clarified as PDF-specific, `color_contrast` states Office contrast is machine-checked (not a PDF-only manual step), and `pdf_ua_compliance` is confirmed untouched (it has no Office equivalent) |
| `useRemediationJob.test.ts` | 18 | `useRemediationJob`'s polling behavior: a 1-second base cadence, 429 responses treated as silent back-off feedback (not a job error) with exponential backoff capped at 8 seconds and reset on success, a previously shown error clearing once a later poll succeeds, polling stopping cleanly on a 404, a terminal status, or component unmount, and job-token passthrough (C5 anonymous-mode authorization) — `?token=` is appended (URL-encoded) to both the status and receipt requests when a token is provided, and omitted entirely when it isn't, matching the pre-C5 URL exactly Since 2026-11-24: polling stops after a bounded run of consecutive failures and reports lost contact, honours `Retry-After` (capped at 30 seconds), slows while the tab is hidden and asks at once when it is shown again. |
| `ReportFileBanner.test.ts` | 9 | The ReportFileBanner component — the prominent filename banner (eyebrow label, bold filename, page/type line, scanned chip, long-name wrapping) with slide counts for PowerPoint and sheet counts for Excel |
| `scoring-profiles.test.ts` | 10 | The `scoringProfiles` utility - scoring-profile selection and per-category resolution |
| `reportBanner.test.ts` | 9 | The `reportBanner` helper: the shared eyebrow label and singular/plural `N pages · PDF` line, extended to label Word/PowerPoint/Excel results by their own noun (pages/slides/sheets) and fall back to the PDF wording for an unknown stored `fileType` |
| `fileFingerprint.test.ts` | 8 | The file fingerprint (2026-12-23): its short form, and nothing shown for a missing or malformed value; the full value in the text, Markdown, HTML and JSON exports, on both report pages and in both views; the comparison says "same file" from it, and never "nothing changed" when one file has two different results. |
| `ReportDownloadTop.test.ts` | 3 | The download beside the grade (2026-12-23): one press gives the Text or the HTML report, "Other formats" goes to the full list, the block is left out of the downloaded report, and it sits right after the verdict in both views of both report pages. |
| `ReportDownloadBar.test.ts` | 8 | The ReportDownloadBar component in both its cards (index.vue) and compact (report/[id].vue) variants: renders the original 5 buttons in their original order and labels with a descriptive `aria-label` added to each, clicking each one calls the matching `useReportExport` function with the result prop, and each variant keeps its own original PDF print-dialog title text and classes |
| `announcementSummary.test.ts` | 20 | The `announcementSummary` utility that shortens a landing-page announcement to its opening sentences for the banner. Sentence splitting has to survive real announcement copy, so it is tested against it: version numbers (`WCAG 2.2`, `PDF/UA-1 (ISO 14289-1)`) are never boundaries, closing curly quotes and parentheses stay with the sentence they end, and a period followed by a lowercase word is an abbreviation rather than a break. Also covers the boundary case where the text has exactly the maximum sentences (nothing cut, no link), the documented consequence that one very long sentence is shown whole because there is nowhere earlier to stop, and that a zero or negative limit still yields one sentence rather than an empty banner. Finally it runs every shipped `ANNOUNCEMENTS` entry through the summarizer and asserts each summary is a non-empty prefix of its own text |
| `AnnouncementBanner.test.ts` | 32 | The AnnouncementBanner component - permanent dismissal per announcement id, localStorage key scoping, re-show after clear, WCAG-version gating, the standing "What's New" heading that marks the banner as recent changes, and the wiring that cuts a long entry to its opening sentences: only those sentences render, a "Read the full update" link to `/announcements` appears **only** when something was actually cut (so it never promises text that does not exist), a space separates the text both from that link and from an entry's own link (Vue's condense mode drops whitespace-only text between elements, so the two underlined links rendered touching), and the archive link survives either way. One case runs against the real newest `ANNOUNCEMENTS` entry, so an entry rewritten as one enormous sentence shows up here. And a data contract over the REAL `ANNOUNCEMENTS`: every entry whose `linkTo` targets `/status` (a Nitro server route) must set `linkExternal: true` — v1.89.0 shipped one without it and every banner click rendered the SPA 404 while the direct URL worked **The banner rule** (2026-11-24): `ANNOUNCEMENT_BANNER_SENTENCES` is 2 or fewer; the newest entry's banner text is at most two sentences and at most `ANNOUNCEMENT_BANNER_MAX_WORDS` (40) words, and date-neutral; a hand-written `summary` is shown instead of the opening of the full text, is still cut to two sentences if it breaks the rule, and the full `text` stays whole for `/announcements`. |
| `usePrefill.test.ts` | 6 | The `usePrefill` composable: URL `?prefill` handling, happy path, error handling, and URL-decoding edge cases The param is read once and removed from the address; the page runs the audit. |
| `shared-constants.test.ts` | 6 | The `@file-audit/shared` scoring constants the web UI derives from: strict weights sum to 1.0 (and bookmarks/reading_order carry the engine's real 5%/10%), grade thresholds/colors, severity thresholds/colors, and WCAG category-map completeness |
| `announcementsArchive.test.ts` | 12 | Reachability of the `/announcements` archive, whose whole purpose is defeated if the banner can hide it. Asserts the archive is linked from both the header and the footer (surfaces that render on every page regardless of banner state), that the page never reads the banner's dismissal store or `localStorage` at all, that it renders every entry rather than only the newest, and that it applies the same WCAG-version filter and honours `linkExternal`. The load-bearing one evolved with v1.68.0: it used to pin the header link **outside** the `v-if="user"` nav (a link inside would have been invisible to every anonymous visitor while looking correct in review); now that auth is gone it asserts the stronger invariant that **no conditional user nav exists in the header at all** for a link to hide inside. Also pins the invariant that makes the banner's click-through worth following: the archive renders `item.text` raw and never reaches for the summarizer, while the banner always does |
| `monitorRouteMethods.test.ts` | 12 | The uptime-monitor routes (`/status`, `/healthz`) must answer **HEAD** as well as GET — several monitors, UptimeRobot included, send HEAD by default, and as `*.get.ts` files Nitro 404'd them, which would report a healthy service as down. Asserts both halves of the fix: the filename carries no method suffix (and the `.get.ts` variant is gone), and an explicit guard narrows to GET/HEAD with a `405` + `Allow` header otherwise. Also pins that HEAD still runs the real probe rather than short-circuiting — a HEAD that always returned 200 would be worse than the 404 it replaced — that `X-Robots-Tag` is set before any work, and that `publist.get.ts` was not swept up by the rename. Also pins that in-site links use a plain `<a href="/status?html">` — never a `NuxtLink`, which renders the SPA 404 without contacting the server — and that it stays in the **same tab** (a test that fails if `target=` reappears) |
| `batchFileSwitcher.test.ts` | 12 | The multi-file report scoreboard (`BatchFileSwitcher.vue`): one button per file inside a labelled group — and no claim to be a tablist, which it never was (no panel, no `aria-controls`, no arrow keys), grade letter + score/100 on finished cards, `aria-current` on exactly the active card, grade and score named in words with the status glyphs hidden, the shared `batch-file-card` chrome on EVERY card (the regression this component exists to fix — the old inactive tab was near-invisible muted text and a user reported not seeing the second file), `switch` emitted with the card index, honest error ("Couldn't analyze") and cancelled labels, the completion message folded into the header, and the index-page wiring pin (page renders the component; the old inline tablist and dismissible banner are gone) |
| `websiteReview2026_12_21.test.ts` | 8 | The website review of 2026-12-21: tags first when a PDF has none, no ✗ on a line that says something is right, the coverage note on contrast, the way on from a missing report, and Start over |
| `dropZoneLimits.test.ts` | 13 | DropZone's file-count limit: five files and a full batch of `BATCH.MAX_FILES` (25) stage without a validation error, one more is rejected with the honest limit message, the limit comes from config (and follows `runtimeConfig` when a deployment sets another) rather than a number typed into the component, and the advertised copy matches the enforced limit. Files left out of a mixed selection are named with the reason in a polite live region that exists before anything is skipped, and every remove button names its file |
| `auditLeaveWarning.test.ts` | 17 | The guard that stops a stray click discarding a running audit. The half most easily broken is the negative one, asserted first: with no audit running the prompt function is **never called** — an unconditional caution would fire on nearly every click and become a notice people dismiss unread. Also pins that a running audit is asked about with wording naming what is lost, that answering no blocks the navigation, and that all three exits are covered, since the browser treats them as unrelated: `beforeunload` for document navigations (the Status link, reload, closing the tab), a router guard for in-app links that never unload the document, and `goAnalyze` asking for itself because the site-title reset navigates to the route it is already on. Plus the flag tracking both single and batch audits, and clearing on unmount — a stuck flag would prompt on every later click |
| `statusHtml.test.ts` | 127 | The human-readable `/status` view, whose defining property is that it is **additive** — `/status` is a monitored endpoint and a keyword alert reads the JSON body, so quietly serving HTML to a monitor would disable that alarm while looking healthy. Pins that a wildcard `Accept` (UptimeRobot, curl) and a missing `Accept` both still get JSON, that only an explicit `text/html` selects HTML, and that `?json` wins even from a browser (the monitor-proof URL). Also covers the renderer: no `<script>`, no inline handlers, no `javascript:`; native `<details>` for collapsing; type-coloured scalars; arrays including the `degraded` list; empty containers rendered inline; a regression guard against an expanded object rendering as an empty `{}`; and HTML-escaping of keys, values, both hrefs and the document title. Plus the back link to the audit tool, whose label is passed in rather than hardcoded so it follows a rebrand. Plus the grade distribution: three windows rendered, thousands separators, per-window share arithmetic, a singularized one-document window, the `ungraded` row shown only when non-zero, an empty window saying so instead of dividing by zero, a malformed bucket never reaching `NaN`, colours sourced from `GRADE_THRESHOLDS`, best-first ordering, the bars marked `aria-hidden` with the meaning in a `scope`d table under a real `<h1>`, and the self-selection caveat asserted both in the section and above the JSON tree on the assembled page — plus the backward-compatibility case that a payload predating `by_grade_*` renders nothing rather than breaking. Plus the refused-uploads section: both windows, plain-language format names rather than bucket keys, per-window shares, zero rows omitted, an empty window saying so without dividing by zero, a malformed bucket never reaching `NaN`, its own `aria-labelledby` distinct from the grade section's, ordering below the grade distribution and above the JSON tree, and the "attempts, not documents" caveat. Plus the audited-format section, whose whole job is disambiguation: the catch-all labelled **Unrecognized extension** and never "Other", explained in the caveat even in a window where its row is hidden for being zero, stated plainly as *not a refusal*, ordered between the grades and the refusals, and — the point of the section — both catch-alls remaining distinguishable on one page. Plus the v1.55.0 fold-up: every card collapsed by default with its headline fact as a summary peek, the always-visible status strip (pill class per status, version, humanized uptime, degraded list, hostile status string escaped), the stale-backup card pre-opening, the never-run backup peek, the raw-JSON card wrapping a still-fully-expanded tree, and the page still shipping zero JavaScript. Plus the v1.89.0 "Do documents improve?" card: absent block renders nothing (older API build), the headline figures with their derived shares and the signed median, the provenance sentence naming the fields the numbers come from, and the small-sample floor replacing every rate and the median with an em dash — with an explanation — while the raw counts stay; since v1.90.0 the caveat must say the figures come from public uploads only, with trusted-tool fleet runs excluded and counting climbing from when the tier was first recorded Landmarks (2026-11-24): exactly one `<main>`, the two links in a banner `<header>` as a labelled `<nav>`, no redundant roles, and no monitor keyword in the landmark markup of a healthy page. |
| `status.test.ts` | 13 | `resolveStatus`, the Nuxt-tier aggregation behind the public `/status` URL. The monitoring-critical case: a core failure must reach the caller as **503 with the payload intact** — Express answers 503 when qpdf or the database is broken, and discarding that body in favour of a bare `api:"down"` would throw away the exact diagnosis the endpoint exists to deliver. Also covers optional-engine failures staying 200, an unreachable API returning a deliberately *minimal* rather than partial body (no fabricated zeros), a rate-limit body reported as reachable-but-unknown without leaking the limiter's message, `isOutage` treating absent engine data as "not evidence of failure", and the API payload never being able to override `web`/`api` |
| `statusCache.test.ts` | 5 | Security review 2026-11-18 (Low): `/status` answers from one shared result for at most a second — 1,000 requests cost one API probe, concurrent callers ride one in-flight probe, a real change shows within the window, a failed probe is not cached — and the route is wired through the cache. |
| `formatScope.test.ts` | 9 | The note under the letter grade (v1.174.0): PDF says contrast is not in its grade; Word and PowerPoint say it is and a PDF differs; Excel adds the missing language half; old reports with no fileType are PDFs; web-page audits get no note — and the note renders in both the Visual-view hero and the Detailed-view score card. |
| `remediateForm.test.ts` | 6 | The remediation form's title and language fields (v1.174.0): read from the audit's findings, prefilled (or empty + English (US) for an untitled PDF), sent with the upload, and absent on a file that already scores an A. |
| `likelyLabels.test.ts` | 2 | The "Likely — please verify" label beside a likely failure in the score card (and not beside a confirmed one), and the two-standards strip's count of likely-only criteria. |
| `healthz.test.ts` | 23 | `resolveHealthz`, the aggregation behind the `/healthz` liveness-fallback URL served by the Nuxt tier (superseded as the monitoring target by `/status`, but retained because it runs no probes and so still answers when `/status` cannot): 200 with both tiers ok (and the API's uptime echoed) only when the loopback `/api/health` probe answers `status:"ok"`, or `degraded` naming only systems audits can run without (the core list is pinned to the API's own); 503 when the database or qpdf is named, or the list is unusable; 503 with `api:"down"` when the probe rejects (unreachable/timeout) or returns a non-ok, empty, or null body; a 429 from the API's own rate limiter counts as alive (flooding `/healthz` can't fabricate an outage) while any other HTTP error stays down; `apiUptime` omitted when down |
| `apiGuard.test.ts` | 3 | The web app's internal `/api` proxy: refused to anything the reverse proxy forwarded, kept for page rendering and development. |
| `feedback.test.ts` | 54 | The About menu and the two forms: labels, focus, errors and announcements; what is shown is what is sent; drafts kept and dropped; the opt-out never turns itself back on; report identifiers removed from the page name; the update notice compares versions, and asks before closing an open report. |
| `csp.test.ts` | 9 | `buildCspHeader`: the per-request nonce lands in `script-src` with `'unsafe-inline'` dropped there (while `style-src` keeps it), the tight high-value directives are preserved, and no nonce value can cause `'unsafe-inline'` to leak into `script-src`. Since the Plausible snippet: the self-hosted analytics origin from `ANALYTICS` appears in **both** `script-src` and `connect-src` (allowing only one breaks analytics silently — the script loads but every event is refused), and it is the policy's **only** external origin — strip it and no `scheme://host` source remains anywhere |
| `plausibleAnalytics.test.ts` | 4 | The Plausible wiring's silent failure modes: `nuxt.config.ts` builds the MANUAL script tag (`script.manual.js` — the stock auto-tracker would report per-file URLs and full query strings) from the `ANALYTICS` constants rather than a hardcoded copy that could drift from the CSP; the client plugin sends pageviews from normalized route paths via `analyticsPagePath` and never from `location.href` or the query; `data-domain` equals `DEPLOY.PRODUCTION_URL`'s hostname (the self-hosted instance discards events for any site it doesn't know); and the origin is https with no trailing slash, since it is used verbatim in both the CSP and the script URL |
| `download.test.ts` | 5 | The native `downloadBlob` helper that replaced `file-saver`: creates an object URL from the blob, clicks a detached anchor with the given filename and href, sets the `download` attribute before clicking, revokes the object URL afterward, and never leaves the anchor attached to the document |
| `escapeHtml.test.ts` | 5 | `escapeHtml`: escapes all five HTML-significant characters, neutralizes `<script>` and quote-breakout payloads, leaves benign text untouched, and escapes `&` first so entities aren't double-encoded |
| `IssuesSummary.test.ts` | 7 | The IssuesSummary component - issue-count summary, plus the fix-step version note (which app versions the Acrobat steps target + the IDS support line) rendering under expanded Acrobat steps and only there |
| `shared-urls.test.ts` | 5 | `isSafeHttpUrl`/`safeHttpUrl`, the shared URL-scheme guard used across report components: accepts absolute http/https, rejects `javascript:` and other script-bearing schemes plus relative/empty/non-string input, and `safeHttpUrl` returns `undefined` (not an empty string) for unsafe input so a template's `:href` binding omits the attribute entirely |
| `SourceDocumentNotice.test.ts` | 7 | The SourceDocumentNotice component: format-specific remediation framing — the PDF fallback text by default with its inherits-structure claim conditioned on tagged export and hedged ("in most cases"), no absolute/unverifiable claims in any variant (no "finds and fixes most issues", no "#1 cause"), Word-specific tips for docx, PowerPoint slide-title/checker steps for pptx, and Excel Format-as-Table/sheet-rename steps for xlsx (not one generic multi-app PDF list for every format) |
| `MethodologyCard.test.ts` | 4 | The MethodologyCard component: names the correct per-format toolchain description (PDF by default, Word for docx, PowerPoint for pptx, Excel for xlsx) |
| `indexA11y.test.ts` | 3 | index.vue's error and results a11y (Task F6): the analysis-failed banner carries `role="alert"`, and a successful single-file analysis produces a focusable results heading and moves DOM focus to it |
| `na-cell.test.ts` | 3 | The NaCell component - accessible "Not applicable" vs "Not assessed" rendering |
| `pdfUaSignalsCard.test.ts` | 9 | The PDF/UA-1 conformance-signals panel — signal rows, identifier presence, signals-vs-verdict framing, and the deterministic "N of 6 essentials met" readiness headline (counts the six boolean essentials only; structure depth and artifacts stay informational; count and label don't run together in text content) |
| `pdfUaFixHint.test.ts` | 19 | The `pdfUaFixHint` helper mapping each veraPDF failure to a short Acrobat-oriented fix — routed by RULE ID (`HINT_BY_RULE`/`ROUTE_BY_RULE` maps), never by description keywords, with a conservative clause-inclusive generic fallback for unmapped rules. |
| `severityTally.test.ts` | 3 | The `tallySeverity` utility - per-severity finding counts |
| `pdfUaVerdict.test.ts` | 35 | The shared `PdfUaVerdict.vue` component: the v1.91.0 **"Did not run" disclosure** for `available:false` AND for a `null` verdict (stored PDF report without the field) — stating that not run means not checked, never passed, and never rendering when veraPDF actually ran; a non-pass framed as "additional checks" (never a bare "Fail"/"Conformant") with the manual-review caveat; the failed-checkpoint list collapsed by default; delimiter-aware ruleId suppression; a Pass badge; the "Could not validate" state; the distinct-rule-count reframe with the gated Pareto callout; the grade-aware Don't Panic / reconciliation block; and the Pass-with-outstanding-Criticals caveat |
| `matterhornReportPanel.test.ts` | 41 | The per-report Matterhorn projection + panel (v1.93.0): gating (null for non-PDF and category-less page-audit rows), conformance-failure → checkpoint mapping (security→26, scanned→08, tagging→01, formulas→17, figures→13, language→11, title→06, tables→15, lists→16, links/forms→28), category-score signals with null/100 immunity, finding-text markers that match only the analyzer's NEGATIVE wording (the positive DisplayDocTitle and all-good Note/layer lines must not trip), the v1.92.0 advisory markers, gate-vs-category dedup, veraPDF clause mapping (7.3–7.21 one-to-one, 5→06, keyword-split 7.1/7.2, unknown → the visible unmapped bucket), the veraPDF tri-state (absent / available:false / could-not-validate all render checkpoint-level "Not machine-checked"), human rows pinned in every state, the REAL captured-payload marker-drift guard, and the honesty contract — collapsed by default, statuses in words, **never** an aggregate count, a percentage, or "Pass" — plus all-three-surface wiring |
| `matterhornChecklist.test.ts` | 29 | The landing page's Matterhorn Protocol coverage disclosure (v1.91.0; plain-language rewrite v1.92.0): exactly the protocol's 31 checkpoints in order with the 87+47+2=136 arithmetic; the three non-technical FAQ cards (why "Matterhorn" — the Alpine mountain and the PDF Association; what veraPDF is — an independent second opinion that runs automatically; and a plain "No" to "does this change my score?"); **overclaim guards** — the human-judgment checkpoints (03 Flicker, 04 Color and Contrast, 22 Article Threads) must never claim machine coverage, and the v1.92.0/v1.94.0 promotions are pinned exactly (17/19 engine-partial, 20 engine; 10/21/30 engine-partial since the v1.94.0 censuses); the flagship in-house checkpoints (26 Security, 31 Fonts) stay engine-attributed; the collapsible placement (v1.94.0 — native `<details>` with the section landmark and `<h2>` preserved, auto-opening on `/#matterhorn`); the law-linkage block (v1.97.0 — ADA Title II + IITAA → WCAG 2.1 AA → Matterhorn, with the "law requires WCAG, not a PDF/UA badge" precision line that must never invert); the PDF-only scope note (v1.101.0 — Matterhorn is PDF/UA's test model, Office files still fully checked under their own audits, both halves pinned, plus the new-tab spec link); component renders every checkpoint with its coverage chip, the four-mechanism legend, the "Did not run" cross-reference, and noopener external links; and index.vue wiring |
| `dataRetentionVersion.test.ts` | 4 | The data-retention page no longer hardcodes the stale `1.18.0` version literal — `TOOL_VERSION` now derives from `runtimeConfig.public.appVersion`, the same source the footer uses |
| `ProcessingOverlay.test.ts` | 19 | The ProcessingOverlay component's live region (Task F6): the stage text is wrapped in `role="status" aria-live="polite"`, and an updated stage is announced when the prop changes |
| `remediationGuard.test.ts` | 5 | index.vue's remediation-button guard: gates `RemediateButton` on `fileType === 'pdf'` (a positive allowlist), replacing the old negative `!== 'docx'` check that would have wrongly offered PDF-only remediation for pptx/xlsx |
| `pageReportWiring.test.ts` | 23 | The `/page-report/:id` share page behind every `reportUrl` that `POST /api/audit-url-page` hands out — built after the discovery that the API had emitted that link since v1.26 while the page never existed, so every fleet-audit click-through 404'd. A route **contract test** derives the path segment from the API route's own source and requires the matching page file to exist, so either side renaming without the other fails the suite instead of silently 404ing prod. Real-mount tests (Suspense host, like `reportPageWiring.test.ts`) pin the fetch URL, score/grade, page identity (title, linked URL, audit date), all four axe severity buckets pairing count with label, violation cards (description, element count, selectors, help link), the manual-review section open by default, the no-violations state, link-expiry copy, 404/410 error messages — and the stored-XSS discipline: a `javascript:` audited-page URL or helpUrl renders as inert text, never an href Since 2026-11-24 the page's head: a title naming the audited page, `noindex`, its own canonical, an `<h1>` and a truthful title in the error state, and the real HTTP status set on the server. |
| `activityExportPolicy.test.ts` | 7 | Policy v1.12: § 7's activity-files row (usage-log window, on-server, outside backups, one shared setting) and the sweep paragraph (nine tasks since policy v1.23; the words "eight tasks" survive in the correction note the test still finds); § 8's failed-audit bullet names the closed reason set and "never the error text"; § 8a shows the migration-13 schema with `reason TEXT`; § 14 keeps the v1.12 entry (append-only history — the header constant is held to the newest entry by `dataRetentionVersion.test.ts`); the new copy never overclaims |
| `statusProgressPolicy.test.ts` | 4 | Policy v1.13 + v1.14: § 14's entry for the v1.89.0 status-page aggregates — nothing new collected, distinct-document counts and the 30-day re-audit summary described, the grouped-by-file-name-inside-the-database promise, the no-file-name/fingerprint/individual-score promise, and the fewer-than-five withholding rule — and the v1.14 clarification: the summary counts public audits only, trusted-tool runs excluded, distinct-document counts unchanged; every entry and the status card's own caveat pass the overclaim guard (name the fields, never deny the data) |
| `analyzerContract.test.ts` | 11 | Contract test against a real captured analyzer payload, not a hand-typed literal: `categories[]`, `conformance`, and the fixture flowing through `ReportVisualView`. |
| `automationLimitBand.test.ts` | 35 | `AutomationLimitBand` — this tool checks a subset: the ungated one-form band on every grade (v1.102.0), the sourced coverage figures and their three outbound links, the whitelist guard that lets through only those five figures and nothing else percent-like, the Matterhorn human-judgment share read from `MATTERHORN_FACTS`, the deleted grade gate staying deleted, visibility that interrupts the celebration, and wiring on every score display including the printout, the HTML export, and the share email. |
| `publishReadiness.test.ts` | 18 | The remediation result page's "can I publish this?" answer: `publishVerdictFor` gives the same verdict as the audit report's `publicationVerdict`, and fails closed when the audit cannot be read. |
| `analyzeJobClient.test.ts` | 10 | The async-job web client (`analyzeWithProgress`/`resumeWithProgress`): step progress surfaced exactly as observed, resume after navigation, and a clean typed fallback (`AnalyzeJobUnsupportedError`) when the deployment lacks the job endpoint. |
| `auditSession.test.ts` | 7 | The audit-survives-leaving store: `saveRunningAudit`/`saveFinishedAudit`/`readAuditSession`/`clearAuditSession` round-trip through the `SessionStore` seam, corrupt or missing state is tolerated, and nothing resurrects after a clear. |
| `bestPracticesCore.test.ts` | 53 | The best-practices catalog's foundation: NOTHING throws on forged or stored payloads (/report/[id] renders stored JSON through SSR), every practice carries its basis fields, and naming a WCAG criterion REQUIRES linking it — the guard behind the standing rule. |
| `bestPracticesOffice.test.ts` | 134 | The Word/PowerPoint/Excel catalog, one describe per practice — every fixture string copied VERBATIM from the analyzer's own findings, so a wording change breaks the match here instead of silently in production. Since v1.161.0 it covers `pptx-layout-grids`, the PowerPoint twin of Word's bare-grid row, including its era gate |
| `bestPracticesPdf.test.ts` | 144 | The PDF catalog, one describe per practice, every emitted status exercised — including the divert-to-"Counted in your score" branches for practices promoted into the scored tier (DisplayDocTitle since 2026-09-01) and the era branches that still serve stored payloads. |
| `bestPracticesSection.test.ts` | 31 | The Best Practices scorecard: never reads as an obligation, renders each status distinctly, a MET row never appears without the analyzer having said so, and the section self-hides when there is nothing to show. |
| `bestPracticesVersionDrift.test.ts` | 21 | The catalog read against a YEAR-OLD payload: stored reports from older analyzers render safely through today's catalog — the drift that no verbatim-fixture test can catch, pinned deliberately. |
| `pdfUaCosign.test.ts` | 44 | The action plan's "independently confirmed" block (v1.127.0): a fix step cites veraPDF as co-signer only when the verdict actually contains the co-signing rule — never on our judgment alone. |
| `printablePlanBestPractices.test.ts` | 15 | The printout's best-practices section: fully expanded (it is read next to Word or Acrobat by whoever does the fixing), both fix routes present, and every document-derived string escaped. |
| `publicRoutes.test.ts` | 7 | Public-route render smoke (v1.125.0): every route the sitemap invites crawlers to must MOUNT — a broken import, renamed composable, or undefined auto-import fails here, not in a visitor's browser. |
| `reportPageWiring.test.ts` | 16 | `pages/report/[id].vue` real-mount prop wiring: the stored payload actually reaches the Simple view's components — closing the gap `reportSectionOrder.test.ts` left by pinning order alone. Since 2026-11-24 the page's head: titled with the report's filename (a hostile one passed as plain text), `noindex, nofollow` with its own canonical, an `<h1>` and truthful title in the error state, the real 404/410 status set on the server, and the theme button kept out of the HTML export. |
| `seo.test.ts` | 17 | Sitemap + robots.txt coherence: robots points at the sitemap, nothing robots disallows is listed in it, and `<lastmod>` stays honest because `pnpm build-brief` regenerates it. |
| `technicalDetailsSync.test.ts` | 6 | /technical-details and the audit page's Technical Details collapsible are the SAME `<TechnicalExplainer />` by construction (v1.98.0 user decision) — re-adding page-local copy fails here. The standalone page opens it expanded; the audit page's stays closed (2026-11-18). |
| `readingPageFontSize.test.ts` | 4 | Readers' feedback 2026-11-18: /data-retention and /technical-details wrap their content in `.reading-page`, which raises Tailwind's xs/sm/base text variables (14/16/18 px) for that page only; no fixed pixel text size, which would escape the wrapper, remains on either page or its components. |
| `trustPage.test.ts` | 14 | The /trust route: the GENERATED brief body renders inside the app shell, every template CSS class has its `.trust-page` twin, and the page's stats match the brief's. |
| `twoStandardsStrip.test.ts` | 20 | The two-standard strip (v1.131.0): the legal WCAG 2.1 verdict beside the reported-not-scored PDF/UA verdict — distinct-criteria counting, the error-state "Could not be checked on this document", overlap copy, and the era gate for stored reports. |
| `wcagMachineChecks.test.ts` | 12 | veraPDF's machine-testable WCAG second opinion (v1.97.0): an ABSENT verdict renders NOTHING (older stored reports, feature off), "Did not run" is disclosed rather than implied as a pass, and rule failures map to their criteria. |
| `docsCurrency.test.ts` | 13 | Documentation says what the gate does: the two category→criteria maps agree and neither cites 2.4.6; /technical-details, llms*.txt, the README, MethodologyCard, /wcag-2-2 and the rebrand templates no longer carry the sentences the 2026-09-02 audit found contradicting conformance.ts, and the thresholds list exists. |
| `remediationVeraBadge.test.ts` | 7 | The compact PDF/UA-1 badge on the remediation page: not-run, passed, failed with the real count, and ERROR ("could not be checked", never "0 rule failures"); the page wires it and names `verapdf_error`. |
| `fixTime.test.ts` | 19 | Fix-time estimates (v1.154.0): per-item rates times the document's own counts, rounded up to a floor; apply-only alt text never totals; PDF limited to its mechanical Acrobat steps; a reworded finding yields no estimate rather than a wrong one. |
| `actionPlanSourceApp.test.ts` | 25 | The to-do list for PDFs (v1.172.1): a title that is set but not displayed gets its own one-route step; `pdfSourceApp` reads PowerPoint, Excel or InDesign from the Creator; PowerPoint and Excel PDFs get that program's steps, and the metadata card names the same program. |
| `fixStepAccuracy2026_11.test.ts` | 10 | The November 2026 fix-step check (v1.173.3): every string found wrong against Microsoft's and Adobe's own help pages is pinned — no Excel step offers Set Proofing Language (Excel has none) and a PDF from Excel with only a language problem is sent to Acrobat alone; PowerPoint's Selection Pane is described as listing in reverse; slide titles name Outline View and Set as Slide Title; no PDF/UA hint gives a classic-only `File → Properties` or `Print Production` path; the fonts step names the installed-font condition; the version note covers PowerPoint and Excel and is dated November 2026. Each test fails on v1.173.2's strings. |
| `dataRetentionReverify2026_11.test.ts` | 7 | Policy v1.18, the 2026-11-18 re-check (v1.173.4): § 8 and § 8a name every kind of short string a saved report quotes (heading text, slide titles, worksheet and table names, heading-styled lines) and § 8a no longer says headings are stored as levels only; § 3 describes the remediation queue, and the queue wait + stuck-worker window + sweep interval stay inside the 30-minute limit (read from the config); every API/analyzer module that writes a file must be named in § 8a, so a new writer fails here until the policy accounts for it. Five of the seven fail on policy v1.17's text. |
| `analyzeJobRetry.test.ts` | 18 | Job polling tolerates transient failures, stops when the page abandons it, and never shows an empty error box. |
| `batchProgressA11y.test.ts` | 5 | Batch progress gives every state in words, and drop-zone validation errors announce themselves. |
| `batchRun.test.ts` | 3 | `runBatch`: every file runs, two at a time, with results and errors recorded; cancel stops new work and marks the rest cancelled; a stale run never touches a newer one. |
| `indexReview.test.ts` | 21 | The audit page under the 2026-11-12 review: a reset mid-batch, batch completion, and a failed audit that always says something.; the copy-link button near the top says what it does before the press, saves once, and is the only control to report its outcome |
| `publicationStatus.test.ts` | 22 | The publication verdict agrees on every surface — report, printable plan and JSON export. |
| `remediationDownload.test.ts` | 10 | Remediated-PDF download: availability, the file name from `Content-Disposition`, and the fetch itself. |
| `securityPolicy.test.ts` | 6 | `security.txt` (RFC 9116) exists with its required fields, has not expired and names no mailbox; `SECURITY.md` routes reports to private vulnerability reporting. |
| `shareReport.test.ts` | 9 | Sharing a report: the link belongs to the report it was made for, share errors are worded, and the seal survives session persistence. |
| `batchRetry.test.ts` | 14 | A busy answer is not a failed file (`utils/batchRun.ts`): only 429 and 503 are "busy"; `Retry-After` honoured in seconds or as a date, never an instant retry, a growing pause without one; the wait is shown on the item; a file that stays busy fails alone after a bounded number of tries; an ordinary failure is not retried |
| `batchSummary.test.ts` | 37 | The batch summary table and its CSV (`utils/batchSummary.ts`, `BatchSummaryTable.vue`): one row per file with the overall grade, score and severity counts; failed and cancelled files in words; the top issue; score sorting with unscored files last; RFC 4180 quoting and the formula-injection guard |
| `batchPage.test.ts` | 5 | `index.vue` with a finished batch: the summary table switches reports, the batch survives a reload and a reset forgets it, a batch too large to store warns before unload in words, and batch files go through `/api/analyze-job` |
| `findingCodeParity.test.ts` | 83 | The report decides by finding code (2026-11-24): on 66 real engine results and the bundled sample report, fix-time estimates, action-plan steps and best-practice rows are identical with `findingDetails` present and with it stripped; with every wording test switched off the coded output is unchanged; forged or misaligned details are ignored; and every rule-to-code pair is checked against the text the engine's source tags with that code, so a rewording fails here the day it happens |
| `findingMatch.test.ts` | 18 | `utils/findingMatch.ts`, the one table pairing codes with wording: a coded line is decided by its code alone, an uncoded line by wording, per line; counts come from the detail when present |
| `matchReport.test.ts` | 26 | Submissions (v1.206.0): the fingerprint read back out of all four real downloads and the page copy; a report with none, or two, is refused; hostile input takes time in proportion to its length; `/match-report` says Same file or Different file, explains a swapped pair and sends nothing; the batch ZIP holds one report for each finished file, with safe names and none twice; names that look like versions of one document |
| `compareResults.test.ts` | 41 | Before and after (`utils/compareResults.ts`, `ReportComparison.vue`): overall and per-check deltas, issues fixed / new / remaining, matching on the finding code when both reports carry structured findings and on text otherwise, "nothing changed" said plainly, different filenames or formats noted without refusing |
| `urlAudit.test.ts` | 13 | Links (`utils/urlAudit.ts`, `usePrefill`): the home page has no field for typing an address and no component for one; what counts as an approved host (https, standard port, no user-info, look-alikes refused); a `?prefill=` link for an approved host runs once under an abortable run and is removed from the address; for any other address — including `javascript:` and a private IP — nothing is sent to the server, the address is never put on the page, and the page says to upload the file |
| `remediateReselect.test.ts` | 16 | Automatic repair asks for the same file: `matchReselectedFile` accepts the same name and size (ignoring case and Unicode composition) and refuses a mismatch, naming both files; title and language are reseeded when the report underneath changes, and the page keys the button on the active report |
| `remediationA11y.test.ts` | 12 | The remediation page for assistive technology: one polite status region announcing a step when the step changes (not on every poll), a progress bar with a role, name and values, each step's state in words, focus moved to the outcome heading, and the polling error as an alert |
| `layoutLandmarks.test.ts` | 14 | The default layout: a skip link that is the first focusable element and targets `<main>`, exactly one `<main>` per page, no redundant landmark roles, every icon-only button named, and a print stylesheet that hides the site chrome the layout really renders |
| `sampleReport.test.ts` | 11 | `/sample-report` and its bundled result: a current-shape engine result with a mid-range grade, a neutral filename and no author; the page says first that it is a sample, renders grade, score and plan, makes no API call, and has no repair or share control |
| `linkPhrases.test.ts` | 3 | Links inside an announcement's text: the first appearance of a phrase only, no text lost, and every phrase an announcement links is really in its texts |
| `reportTour.test.ts` | 9 | The guided tour of a report: every stop has a section to point at, it never starts by itself, it goes forward, back and to the end, its dialog has a name, a link to the sample starts it once, a start is counted once with nothing about the steps or which report, and on a reader's own report it runs on that report and leaves out what it does not have |
| `notTrustedSection.test.ts` | 3 | "What This Service Does Not Trust" in Technical Details: it says the service is not a zero trust architecture, and the checks it names are still in the code |
| `fixProgress.test.ts` | 8 | The "Fix progress" count (`utils/fixProgress.ts`): "N of M scored checks passed", with checks that did not apply or could not be assessed named separately and never counted as passed |
| `sharedReportHead.test.ts` | 16 | Shared-report pages' head (`utils/sharedReportHead.ts`): 404 and 410 passed through as the real status, `noindex`, canonical and `og:url` pointing at the report itself, one title everywhere |
| `technicalHeadingOutline.test.ts` | 4 | `TechnicalExplainer`'s heading outline: opens with its own `<h2>`, never descends more than one level at a time, and is valid on `/technical-details` under the page's `<h1>` |
| `analyzerFixtureAge.test.ts` | 10 | The captured engine payload the UI contract test renders may not lag the engine by more than a stated number of versions |
| `auditTrailSection.test.ts` | 4 | The audit-trail schema shown in the data-retention policy is the one the migrations build |
| `beyondWcag21.test.ts` | 19 | WCAG 2.2-only notes are shown in a list of their own, linked, and never counted as WCAG 2.1, on every surface including the two printables; a stored report without them renders as before |
| `layoutBehaviour.test.ts` | 13 | The site layout, mounted: landmarks, the skip link, the header title as a link home, links that leave the site, the theme button |
| `officePlaces.test.ts` | 3 | The report shows where each Office item to fix is |
| `referrerLeak.test.ts` | 12 | No same-site link opens a new tab with the referrer; report and repair routes send no referrer; the repair token leaves the address bar and never reaches the analytics script |
| `reportA11yReview2026_12.test.ts` | 24 | The report fixes of the December 2026 review: light-theme colours through tokens, long strings wrap, scrolling regions are focusable and named |
| `siteChrome.test.ts` | 16 | The error page, page titles, one h1 per page, the no-JavaScript notice |
| `storedReportShape.test.ts` | 6 | A stored report whose shape is not a report shows "not available", not an exception |

</details>

### CLI Tests (204 tests)

`apps/cli` (`@icjia/a11y-audit`) has its own vitest suite. `pnpm test` at the repo root runs it too (alongside API and Web, with the unified summary above); `cd apps/cli && pnpm test` still works standalone.

<details>
<summary><strong>Per-file coverage</strong> — all 13 test files — click to expand</summary>

| File | Tests | What it covers |
| --- | ---: | --- |
| `graphql.test.ts` | 19 | The publications-source GraphQL/file loader: `SUPPORTED_EXTENSIONS`/`hasSupportedExtension` now matches all four audited formats (case-insensitively), and both `fetchPublications` (API) and `loadPublicationsFromFile` (local) keep all four formats and drop the rest while staying backward-compatible with PDF-only lists and the `{ publications: [...] }` wrapper shape |
| `csv.test.ts` | 12 | `escapeCsvField`'s CSV formula-injection guard: prefixes a leading `=`/`+`/`-`/`@`/tab/CR (the OWASP trigger set) with a single quote so spreadsheet apps treat it as text, composes correctly with the existing comma/quote/newline quoting, and leaves normal fields, numbers, and null/undefined untouched |
| `html.test.ts` | 12 | The `publist` HTML report's download-link scheme guard: `isSafeHttpUrl` rejects `javascript:`/`data:`/`vbscript:` and malformed URLs, the guard function is embedded verbatim into the generated page's client-side script, and the Download anchor is gated on it (not bare truthiness) while the already-safe "View Full Analysis" link is untouched, and the report's grade color palette is sourced from `@file-audit/shared`'s `GRADE_COLORS` (verified byte-identical in both the summary cards and legend) |
| `publist.test.ts` | 6 | `downloadFile`'s streaming download guard: reassembles chunked responses into a Buffer, rejects on a non-ok HTTP status, and enforces the size cap both from a `content-length` header and from cumulative streamed bytes — cancelling the reader (not draining an unbounded body) the moment either is exceeded |
| `version.test.ts` | 3 | The CLI's reported `--version` matches `apps/cli/package.json` (no longer the stale hardcoded `1.0.0`), and neither `index.ts` nor `commands/audit.ts` hardcodes its own `VERSION` literal |
| `auditPrint.test.ts` | 1 | The human-readable printout's category table is Category/Score/Severity with NO per-category letter (2026-09-01 — a letter beside a category score gets read as the document's grade); the overall "Grade: B" line keeps the document's letter |
| `cache.test.ts` | 1 | The result cache's round-trip: PowerPoint (`slide_titles`) and Excel (`sheet_names`) category scores/grades/severities survive `upsertResult` and render correctly in the CSV and HTML reports |
| `audit.test.ts` | 27 | `runAudit`: usage errors (no files, a missing file, a folder with no documents in it, an unsupported extension, an unknown option, a bad `--threshold`) exit 2 before any analysis; `--help` and `--version` exit 0; a PDF without qpdf exits 2 (could not start), and an Office-only run never asks for qpdf; `--json` prints the same report object for one file or several; a file that cannot be audited exits 3, and a failed gate outranks it with exit 1. |
| `cacheVersion.test.ts` | 7 | The publist cache is engine-version aware: a row from another engine version is a miss and is replaced, and permanent errors stay cached. |
| `publistRun.test.ts` | 14 | `runPublist`: concurrency is clamped to what the engine admits, a busy engine is retried, and failures set the exit code and are retried on the next run. |
| `auditGate.test.ts` | 74 | The `audit` command as a CI gate (2026-11-24): what can be passed as a path (files, folders searched at any depth, globs, `--exclude`), type read from a file's contents and not only its name, the gates and exit statuses 0/1/2/3 (`--fail-under`, `--fail-on`, `--fail-on-conformance`), `--concurrency`, every output format (`json`/`ndjson` in one stable shape, `csv` with fixed columns and a formula guard, `junit`, `sarif` keyed on finding codes), `--output`, the config file, the baseline (`--baseline` / `--update-baseline`), the help text, and the `bin/a11y-audit.js` launcher run from another directory |
| `categoriesMatchEngine.test.ts` | 13 | The command-line tool's category list is the engine's, for every format |
| `htmlEscape.test.ts` | 15 | The command-line tool's HTML report escapes text in element and attribute positions |

</details>

### Accessibility Compliance (WCAG 2.1 AA)

The web interface itself meets **WCAG 2.1 Level AA** — the version both applicable laws name, and the version this tool grades documents against.

Measured **2026-08-31** across all six pages, in **both themes**, with three independent tools (`lightcap`, `axecap`, `contrastcap`):

| Page | Lighthouse a11y | axe-core AA | Contrast (AA) |
| --- | :--: | :--: | :--: |
| `/` | **100** | 0 violations | 0 failures |
| `/trust` | **100** | 0 violations | 0 failures |
| `/data-retention` | **100** | 0 violations | 0 failures |
| `/technical-details` | **100** | 0 violations | 0 failures |
| `/wcag-2-2` | **100** | 0 violations | 0 failures |
| `/announcements` | **100** | 0 violations | 0 failures |

**Light mode had never been measured, and it was broken.** The table above is the state after v1.151.0; before it, a contrast sweep of light mode found **136 failures** — 135 on `/data-retention` alone, plus one on the landing page at **1.18:1** against a 4.5 requirement. The cause was systemic rather than incidental: the code-block colour legend (sky = structure and SQL, emerald = tools and success, amber = deletes and guards, purple = types and events) is written with Tailwind's `-200`/`-300`/`-400` shades, which are built for a dark ground and measure 1.19–1.86 on a light one. 243 uses across ~20 files. The dark *surfaces* under them were the other half: every one is a tint (`bg-emerald-950/40`, not `bg-emerald-950`), so in light mode each composites over a near-white page into something muddy — 40% emerald lands on `#96a8a4`, where even emerald-800 reaches only 3.90.

The fix is one override per shade under `html.light` rather than 243 edits, plus a remap of the tint backgrounds, so the legend stays a legend and no component needs to know which theme it is in. See `apps/web/app/assets/css/main.css`.

This is worth stating plainly: **the README claimed light-mode contrast compliance for months, and no one had run the measurement.** The claim below now describes what was actually measured, on the date it was measured.

Earlier measurements, kept for the record. The **2026-08-07** run (dark mode only, Lighthouse via `lightcap`) scored Accessibility, Best Practices and SEO at 100 and Performance at 97, and it surfaced one genuine failure, since fixed: the announcement banner's "See all updates" link carried the accessible name *"See all previous announcements"*, so the visible words appeared nowhere in the accessible name — a **WCAG 2.5.3 Label in Name** violation, which breaks speech input, on an accessibility tool. Before that, a "95+ on Lighthouse accessibility" claim predated the v1.54 report redesign and had never been re-run; it *understated* the real figure, which is the less common way for a number to be stale, but stale either way. Performance is not re-measured above — that table is accessibility-only — and the last known gap was a CLS of 0.104 from header and results-region layout shifts; tracked, not yet fixed.

**What's enforced:**

| Requirement                 | Implementation                                                                                                                                                                        |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Color contrast**          | Measured 2026-08-31 at 4.5:1 or better in both themes, on all six pages (see the table above — this was an unverified claim until then). Light mode overrides the fixed Tailwind shades under `html.light`. `text-neutral-500` and `text-neutral-600` are banned. |
| **Semantic landmarks**      | `<header>`, `<nav>`, `<main>`, `<footer>` in the default layout, with a skip link to `<main>`; `<main>` on standalone report pages; one `<main>`, a banner and a labelled `<nav>` on `/status`.                                                                                 |
| **Link distinguishability** | External links use `underline` or blue-400 color (7.5:1+ contrast). All include `rel="noopener noreferrer"`.                                                                          |
| **Keyboard accessibility**  | All interactive elements are native `<button>` or `<a>` elements — no div-based click handlers.                                                                                       |
| **Click targets**           | Expand/collapse buttons span full width (WCAG 2.5.8).                                                                                                                                 |
| **Heading order**           | Valid heading hierarchy on all pages. `/trust` skipped h2 → h4 in the tool-comparison block until v1.151.0; Lighthouse scored it 98 and axe stayed silent, because `heading-order` is an axe *best-practice* rule with no `wcag2a` tag. |

The `accessibility.test.ts` (51 tests) and `color-mode.test.ts` (31 tests) suites guard against regressions:

- **Contrast math** — verifies WCAG luminance ratios for every text color + background combination used in the UI
- **Source scanning** — reads `.vue` template sections and fails if `text-neutral-500` or `text-neutral-600` appear
- **Landmark verification** — confirms `<main>`, `<header>`, `<footer>`, `<nav>` exist in layouts and pages
- **Component-level checks** — keyboard-accessible controls, caveat text, link attributes, no low-opacity text

**Checked in CI since 2026-11-24.** `pnpm e2e` (`scripts/e2e-smoke.ts`) drives the already-built app in headless Chromium: it uploads a fixture PDF through the page's own file input, waits for the grade, downloads the JSON export, and runs axe-core (WCAG 2.0 and 2.1, levels A and AA) on `/`, on the result view, and on `/trust`, `/data-retention`, `/security`, `/technical-details`, `/announcements`, `/wcag-2-2`, `/sample-report` and `/status`. Any violation fails the run. It is a separate CI job after the unit suites, and uses the puppeteer and axe packages the API already depends on. It checks the default theme only, and axe does not measure everything — so the manual audits below still matter.

The same pass fixed what a review of the app's own pages found: a skip link as the first focusable element; a named close button on the scoring-rubric modal; live regions, focus management and a real progress bar on the remediation page; a print stylesheet that hides the site chrome; one global reduced-motion rule; landmarks and contrast on `/status`; a heading-order fix on `/technical-details`; shared-report pages that set their own title, `noindex` and a real 404/410 status; an HTML export with no dead buttons; and a batch scoreboard that is a labelled group of buttons instead of ARIA tabs it never implemented.

**Manual audits:** Full Lighthouse and contrast audits, and anything in light mode, are not part of the automated test suite — which is precisely how light mode stayed broken while every gate was green. Run them against a running build with `lightcap` (Lighthouse), `axecap` (axe-core) and `contrastcap`, **and run them in both themes**: flip `BRANDING.DEFAULT_COLOR_MODE` in `audit.config.ts` to `"light"`, re-check, and revert.

One caveat on reading contrast output: over a gradient, `contrastcap` falls back to pixel-sampling and can report a glyph's own antialiased edge as its background — the tell is a reported background that is a lighter blend of the foreground, or identical to it (a ratio of exactly 1.00 on text that plainly renders). Nine such artifacts remain on `/data-retention` and 28 on `/trust`; all were recomputed by hand against the real composited grounds and measure 5.21–13.54:1. They appear identically in both themes.

## Deployment

Setting up a new server? Start with [First-Time Install (Linux server)](#first-time-install-linux-server). This section describes the production server.

**Target:** DigitalOcean droplet (2 vCPU / 4GB RAM, ~$24/mo) → Laravel Forge → PM2 → nginx

The current operations documents are [docs/runbook.md](docs/runbook.md) (the server: software, environment, PM2, Forge, nginx, monitoring, and what to check when something is wrong) and [docs/deploys.md](docs/deploys.md) (the deploy, step by step). A copy of the live nginx configuration (taken 2026-11-24, brought up to date 2026-11-30 and 2026-12-04) is in [`ops/nginx/audit.icjia.app.conf.example`](ops/nginx/audit.icjia.app.conf.example) — nothing reads it; the live file is edited in Forge. The original setup guide is kept in [docs/archive/04-deployment-guide.md](docs/archive/04-deployment-guide.md).

A deploy is one script, run on the server in the live checkout:

```bash
./rebuild.sh --check     # optional: preflight only — tools and versions; changes nothing, writes no log
./rebuild.sh             # snapshot the database, pull, install, build, restart PM2, health gate, save PM2, smoke checks
pnpm prod-sentinels      # afterwards, from any checkout: three uploads with known answers against the live site
```

What the script does by hand, for reference:

```bash
pnpm install --frozen-lockfile
pnpm build                                    # Type-check API + analyzer, build Nuxt
pm2 restart ecosystem.config.cjs --update-env  # PM2 sets PORT and NODE_ENV
```

- **Preflight.** Node 22+, pnpm and pm2 are required and checked before anything is touched; qpdf, Java and veraPDF are reported.
- **Health gate.** After the restart, `http://127.0.0.1:5103/api/health` and `http://127.0.0.1:5102/healthz` must each answer 200 within 90 seconds. Then (since 2026-12-04) the script asks `/api/status` to run the engine checks and reads `/api/health`; a version that names `database` or `qpdf` as not working is rolled back like one that did not answer.
- **Automatic rollback.** If the new version does not pass the health gate, the script puts the previous version back by itself — the commit the run started from, the previous web build (kept until the gate passes, so no rebuild is needed), the old lockfile's install, a PM2 restart, and the same health gate again — and exits non-zero, so a rolled-back deploy still shows as failed. `ROLLBACK_ON_FAILURE=false` switches it off. It **does not roll back the database** (migrations only go forward; the banner names the pre-deploy snapshot and the restore command), it does not move `origin/main`, and it does not cover a failure before the restart. Details and limits: [docs/deploys.md](docs/deploys.md).
- **One deploy at a time (since 2026-12-04).** The script refuses to run as a user who does not own the checkout, and holds a lock so only one deploy runs at a time. It takes the database snapshot before the pull.
- **PM2 settings saved (since 2026-12-04).** After the health gate passes, the script runs `pm2 save`, checks that the file was really written, and prints `✓ PM2 settings saved: … written <time>` there and again in its last lines. What comes back after a reboot is that file, and `pm2 restart --update-env` alone does not write it. A version that failed the gate is never saved by this step. `./rebuild.sh --check` says when the saved list is older than the last healthy deploy.
- **Smoke checks.** With both processes healthy, the script asks the public address for `/healthz`, `/status`, `robots.txt` and `favicon.ico`, checks that veraPDF answers, and compares the version the live site reports with this checkout. These are warnings; the deploy has succeeded.
- **Nothing answers at the public address (since 2026-12-04).** If the site gives no response at all, the script prints one box headed "NO ANSWER FROM <address>". It starts from what curl reported and tells three causes apart: a refused certificate (nginx is running; it prints the command that shows the certificate's dates), a name this server could not look up (visitors may be unaffected), and nginx stopped or failing to start (its state, the `[emerg]`/`[alert]`/`[crit]` lines of its error log when this account may read them, and what to run). It skips the smoke checks, which cannot mean anything until the site answers. A rebuild does not start nginx. Why this exists and what to check: [docs/runbook.md](docs/runbook.md) § 6.1 and § 10.
- **Graceful stop.** The API finishes work in flight before it exits (see [Restarts](#restarts)); `kill_timeout` in `ecosystem.config.cjs` gives it 40 seconds. PM2 takes a changed restart option only when a process is registered, so `rebuild.sh` compares the registered `kill_timeout` and start command with `ecosystem.config.cjs` and re-registers the two processes itself when they differ.
- **Backups.** Two layers: nightly on-server SQLite snapshots (the five newest nightly; plus one before every deploy — the three newest of those, none older than 5 days), and daily DigitalOcean droplet backups of the whole machine. See [docs/database-backups.md](docs/database-backups.md).
- **Restore drill.** A step-by-step test that a backup can really be restored: about 10 minutes, on the server, without touching the live database or stopping the site. See [Restore drill](docs/database-backups.md#restore-drill--twice-a-year). Not yet run on the server.

For local production testing (without PM2):

```bash
pnpm build && pnpm start:all    # Clears ports, starts API :5103 + Web :5102
```

### Status & uptime monitoring

**`GET /status`** (Nuxt) is the monitoring and service-visibility URL. It returns a JSON document covering both tiers, the audit engines, and usage:

<details>
<summary><strong>Sample payload</strong> (an illustrative capture from an older release, v1.53.0 — field values, and some fields, differ today) — click to expand</summary>

```json
{
  "status": "ok",
  "version": "1.53.0",
  "uptime_seconds": 431520,
  "uptime": "4d 23h 52m 0s",
  "checked_at": "2026-08-05T16:47:03Z",
  "checked_at_chicago": "Aug 5, 2026, 11:47:03 AM CDT",
  "web": "ok",
  "api": "ok",
  "database": "ok",
  "engines": {
    "checked_at": "2026-08-05T16:46:14Z",
    "qpdf": { "ok": true, "version": "11.9.0" },
    "verapdf": { "ok": true, "version": "1.30.1" },
    "chromium": { "ok": true }
  },
  "documents_audited": {
    "last_24h": 37,
    "last_30d": 812,
    "total": 14203,
    "by_format_30d": { "pdf": 700, "docx": 84, "pptx": 18, "xlsx": 10, "unknown_extension": 0 },
    "by_format_total": { "pdf": 12010, "docx": 1600, "pptx": 380, "xlsx": 210, "unknown_extension": 3 },
    "by_grade_24h": { "A": 2, "B": 3, "C": 6, "D": 8, "F": 18, "ungraded": 0 },
    "by_grade_30d": { "A": 41, "B": 60, "C": 118, "D": 150, "F": 437, "ungraded": 6 },
    "by_grade_total": { "A": 610, "B": 840, "C": 1780, "D": 2100, "F": 8830, "ungraded": 43 }
  },
  "distinct_documents": { "last_24h": 21, "last_30d": 502, "last_365d": 9917 },
  "document_progress_30d": {
    "documents": 412,
    "reaudited": 96,
    "improvable": 71,
    "improved": 55,
    "reached_a": 34,
    "median_lift": 14
  },
  "privileged_audits": { "last_24h": 0, "last_30d": 310, "total": 2120 },
  "documents_rejected": {
    "last_24h": 3,
    "last_30d": 61,
    "total": 288,
    "by_format_30d": { "doc": 30, "xls": 10, "ppt": 2, "rtf": 1, "csv": 15, "other": 3 },
    "by_format_total": { "doc": 180, "xls": 44, "ppt": 9, "rtf": 2, "csv": 47, "other": 6 }
  },
  "disk": {
    "status": "ok",
    "free_bytes": 31085440000,
    "total_bytes": 51536416768,
    "free_human": "28.9 GB",
    "total_human": "48.0 GB",
    "free_pct": 60
  },
  "load": {
    "status": "ok",
    "cores": 2,
    "load_1m": 0.42,
    "load_5m": 0.51,
    "load_15m": 0.63,
    "load_1m_per_core": 0.21,
    "memory_used_pct": 41,
    "memory_available_bytes": 2438811648,
    "memory_total_bytes": 4101230592,
    "memory_available_human": "2.3 GB",
    "memory_total_human": "3.8 GB"
  },
  "last_audit_at": "2026-08-05T14:02:55Z",
  "last_audit_at_chicago": "Aug 5, 2026, 9:02:55 AM CDT",
  "remediation": { "enabled": true, "jobs_24h": { "complete": 4, "failed": 0 } },
  "backup": {
    "status": "ok",
    "finished_at": "2026-08-05T15:31:29.308Z",
    "finished_at_chicago": "Aug 5, 2026, 10:31:29 AM CDT",
    "age_hours": 1.3,
    "size_bytes": 29341552,
    "rows": 8052
  },
  "privileged_tier": "on"
}
```

</details>

**What the totals count (v1.187.0).** `documents_audited`, shown as "documents checked", counts every check: the same document checked again counts again. Its `total`, the all-time splits, `privileged_audits.total` and `documents_rejected.total` are the rows in `audit_log` plus those already deleted (`audit_totals`, `db/lifetimeTotals.ts`). The home page, `/status` and `/trust` all show this one figure, read live (`composables/useLiveCounts.ts`). `distinct_documents.last_365d` (named `total` before v1.187.0) is not all-time, because a hash is deleted with its row.

**Distinct documents and the re-audit loop (v1.89.0).** `distinct_documents` counts distinct uploaded *contents* (by hash, inside SQLite — no hash leaves the database): four audits of one unchanged file are four audits but one distinct document, and a re-export counts as a new one. It counts **every tier** — the fleet's documents are documents. `document_progress_30d` is the audit → fix → re-audit loop over the last 30 days, grouped by file name inside SQLite, **from public uploads only (v1.90.0)**: the trusted-tool fleet re-scans unchanged documents on a schedule and was drowning the signal, so `privileged = 1` rows are excluded — and so are unknown-tier rows from before migration 12, meaning the figures climb from when tier recording began, exactly as `privileged_audits` does. It reports how many documents were checked, how many were checked 2+ times, how many of the re-checked that started below an A improved or reached one, and the median score change among re-checked documents. The card on the live page, days after tier recording began, with the small-sample floor active:

![The "Do documents improve?" card expanded on the production status page (captured 2026-12-03, v1.189.0). Its peek line reads "12 of 56 documents re-checked in 30 days". The caption states that the loop counts public uploads only — audits made through the internal trusted-tool tier (the automated fleet, which re-scans unchanged documents on a schedule) are not counted, and counting began when the request tier was first recorded, so the figures climb from that date — that everything is computed from stored audit records (the file name, score, and time of audit) grouped by file name inside the database, with no file name, content hash, or individual score appearing, and that a document counts as re-checked only when the same file name was audited again after the file itself changed. The Last 30 days table reads: Different files checked 56; Re-checked after a change 12 (21%); Improved after a re-check "8 of 9 that started below an A — 5 reached an A" (89%); Median score change among re-checked +10.5 points.](docs/images/status-progress-card.png) `median_lift` is `null` below `STATUS.PROGRESS_MIN_DOCS` (5) re-checked documents — a median over one document would narrate a single visitor's activity, which the page must never do; raw counts are always published. The HTML view renders the block as the **"Do documents improve?"** card, with rates suppressed below the same floor. No file name, content hash, or individual score is published in either representation; the data-retention policy documents the addition in § 14 (policy v1.13).

**Tiered failure semantics.** Not every broken dependency is an outage:

| Tier | Components | Response |
| --- | --- | --- |
| Core | `api`, `database`, `qpdf` | `503`, `"status":"down"` |
| Optional | `verapdf`, `chromium` | `200`, `"status":"degraded"`, plus a `degraded: […]` array |
| Count | `audit_log` (checks waiting to be recorded), `check_count` (the all-time count is below one already shown) | `200` + its name in `degraded` |
| Self-check | `self_test` (the service's own test document failed twice in a row; checked every 15 minutes), `schema_ahead` (the database is newer than the running code, as after a rollback) | `200` + its name in `degraded` |
| Backup | nightly DB snapshot | `stale` → `200` + `"backup"` in `degraded`; `unavailable` → stays `ok` |
| Machine load | CPU, memory | **never** degrades — reported only |

veraPDF or Chromium being unavailable removes the PDF/UA verdict or page audits, but document auditing still works — returning 503 for either would page an operator over something that is not an outage. The backup row (since v1.52.0) follows the same logic one notch further: a **stale** backup — one that succeeded before but is now older than `STATUS.BACKUP_STALE_AFTER_HOURS` (30, nightly cadence plus slack) — joins `degraded`, so a silently dead backup cron pages through the same keyword alert; **unavailable** (no backup has ever completed — the expected state of a fresh deployment before its first scheduled run) deliberately does not, and the backup can never contribute to a 503. When the API is unreachable the response is deliberately minimal (`{"status":"down","web":"ok","api":"down"}`) rather than partial: without the API no count or engine result is knowable, and emitting zeros would be a false statement rather than a missing one.

**Machine load — reported, never scored** (v1.156.0). `load` publishes the droplet's CPU and memory beside the disk figure that was already there: `load_1m_per_core` (the one number worth reading — below 1.00 everything runnable fits the cores) and `memory_used_pct`, derived from `MemAvailable` rather than `MemFree` so a warm page cache is not counted against the machine. It is **absent from `degraded`, from the 503 rule, and from the header's health summary**, and `status.test.ts` pins that against a machine at 8× its core count. The reason is measured: one ordinary 246-page audit saturates the two-core production box for ~40 seconds, so alerting on load would page an operator during normal successful use — and an alert that cries wolf gets muted, at which point it stops catching the dead nightly backup it exists for. The card says *working hard*, never *failing*. Every field is nullable and independently so: a developer machine has `os.loadavg()` and no `/proc/meminfo`, and the unmeasured half reports `null` rather than a zero that would read as measured. The converse holds as well: a zero that *is* measured is published as `0`. An idle server's load average genuinely decays to `0.00 0.00 0.00` between audits, so the load fields are `null` only on a platform with no load average at all (Windows, where `os.loadavg()` is a constant `[0, 0, 0]`) — decided by platform, never by value. It carries **numbers only** — no CPU model (`os.cpus()[].model` names the hardware and the hypervisor) and no machine uptime (`os.uptime()` dates the last kernel patch); the process uptime already in the payload is a different and harmless figure.

Point an external monitor (e.g. UptimeRobot) at `https://audit.icjia.app/status`. A plain HTTP(S) monitor suffices for up/down; adding a **keyword alert on `degraded`** is what catches a silently broken engine — veraPDF can die and leave every other signal reporting a healthy 200.

**Caching.** Two TTLs, because the halves differ in cost by orders of magnitude: database aggregates refresh every **second** (pure SQL — the cache only coalesces bursts; 5 s until v1.187.0), engine probes every **10 minutes**. Probes spawn processes including a veraPDF JVM, so a single short TTL would mean a monitor polling at UptimeRobot's 5-minute default misses the cache on every check — roughly 288 JVM starts a day purely to answer monitoring. With the split, probe cost is bounded by the TTL rather than by poll frequency, and `engines.checked_at` shows how stale a passing result is.

**Two representations, one payload.** Browsers get a syntax-coloured, collapsible JSON tree; everything else gets the JSON. Only an explicit `text/html` in `Accept` selects HTML — a wildcard `Accept` (UptimeRobot, curl) still receives JSON, so a keyword alert on `degraded` keeps working. `/status?json` forces JSON regardless and is the recommended monitor URL, since it states its own contract; `?html` is its mirror and is what every in-site link uses, and `?format=json|html` is also accepted. The JSON body is unchanged — the HTML view is advertised via a `Link: </status?html>; rel="alternate"` header rather than a payload field, so the top-level key allow-list stays intact. The HTML page carries **no JavaScript**: collapsing is native `<details>`, the toggle is a link, and every key and value is escaped.

The HTML view's toolbar carries the JSON toggle on the right and a link **back to the audit tool** on the left. `/status` has none of the site's chrome, so without it anyone arriving from a monitor alert, a bookmark or a pasted link has no path into the app at all. The label comes from `BRANDING.APP_SHORT_NAME` through `runtimeConfig` rather than being hardcoded, so it survives a rebrand.

**Collapsible cards + an always-visible status strip** (v1.55.0). Every section — the engine checks, grade distribution, format split, the re-audit loop ("Do documents improve?"), privileged-tier counts, refusals, server load, the backup row, and the raw JSON tree — is a native `<details>` card. The eight interpretive cards are **collapsed by default**, so a first-time reader meets a stack of one-line summaries instead of a wall of tables, while the **raw JSON payload stays open**: operators and monitors come here for exactly that, so it should never cost a click. Each summary carries the card's headline fact as a right-aligned "peek" ("4,143 documents checked all-time · 12 in the last 24 h", "✓ 13.6 h ago · 28.0 MB of records, not documents"), so a collapsed card still answers its question without a click. Because collapsing everything would also hide the one thing visitors come for, a **status strip** sits above the cards and never folds: a colored pill (green "All systems normal" / amber "Degraded" / red for anything else), the version, humanized uptime, the count of documents checked (the figure the home page shows), and the degraded list when there is one. One state overrides the default: a **stale backup arrives pre-opened** — the reader must not have to click to discover it. Still zero JavaScript — `<details>/<summary>` is native, keyboard-accessible, and invisible to the CSP.

**"Why back up anything if nothing is stored?"** (v1.58.0, rewritten for v1.68.0). The tool's headline promise — *your file is never stored* — and a card announcing a nightly backup read as a contradiction, and a real reader raised exactly that. The backup card answers it in place: a two-column ✓/✗ split of what a snapshot contains (one line of metadata per audit — date, file name, score, grade; saved and shared reports) against what it cannot (the document itself, its pages, **who uploaded it** — the schema has no email, IP-address, or browser column for a snapshot to copy), then the resolution in one sentence — the *document* is never saved, the *metadata* that it was checked is, and that is what the backup copies. A document is never put in the database, and a PDF's working copy lives in a separate temporary folder only for the seconds its tools run, so no backup can hold one. The collapsed peek says "of records, not documents" so a reader who never expands the card does not read "28.0 MB" as 28 MB of files. Both this card and § 7a of the [data-retention policy](https://audit.icjia.app/data-retention#backups-explained) — which draws the same answer as two side-by-side lanes, one ending in *discarded*, one in *backed up* — state the guarantees affirmatively (no accounts, no sign-in; no identifier columns in the schema) while still never claiming "contains no personal data": the file name as uploaded can itself name a person, and `backupsExplained.test.ts` fails on the overclaim phrasing on both surfaces specifically, because reassurance by omission is the regression worth catching here.

The live production page (captured 2026-12-04, v1.191.0) — as it opens, and with its cards expanded:

![The /status HTML view as it opens (captured 2026-12-04, v1.191.0): a toolbar with a link back to the audit tool and a "View raw JSON" toggle, a heavy rule and the title SERVICE STATUS in large capitals, a green "All systems normal" pill beside v1.191.0, the uptime, the time of the reading and "13,059 documents checked", then eight collapsed square-cornered cards each reduced to a title and a one-line peek — Audit engines (all 3 ok), Grade distribution (13,059 documents checked all-time · 20 in the last 24 h), What was audited (mostly PDF — by file type), Do documents improve? (12 of 56 documents re-checked in 30 days), Trusted-tool (privileged) audits (386 all-time), Files the tool could not check (154 attempts all-time), Server load (a checkmark, 0.09 per core · 20% memory), and Last successful backup (a checkmark, 13.6 h ago · 82.1 MB of records, not documents) — above the Raw status payload card, which alone is open, showing the syntax-coloured JSON monitors read, beginning with status "ok" and version "1.191.0".](docs/images/status-html-1.png)

![The same production page, the same day, with its interpretive cards expanded and the raw payload folded away. Audit engines lists qpdf 11.9.0, veraPDF 1.30.4 and Chromium, each with a green mark and a plain-language description of its job. Grade distribution opens with "Every check counts" (the all-time count includes checks whose records have since been deleted after 365 days; 4,661 different documents were checked in the last 365 days), the self-selection caveat, a second caveat noting that grades from before v1.58.0 are on the older scale, and three time windows (last 24 hours: 20 documents; last 30 days: 354; all time: 13,059), each with a proportional colour-coded bar and an exact documents/share table by grade. What was audited splits the same documents by format (91% PDF in the last 30 days, 86% all-time). Do documents improve? states that it counts public uploads only, above a Last 30 days table (56 different files checked, 12 re-checked after a change, 8 of 9 that started below an A improved and 5 reached an A, median score change +10.5 points). Trusted-tool (privileged) audits counts the internal tier separately (386 audits all-time). Files the tool could not check leads with its attempts-not-documents caveat above per-format tables (154 attempts all-time). Server load shows three green marks — processor 0.05 per core across 2 cores, memory 20% in use with 3.1 GB still available of 3.8 GB, and disk 63% with 48.1 GB free of 76.4 GB — over the note that the figures are read as the page is built rather than averaged over the day, that 0.00 is the ordinary resting reading of a server between audits, and that none of these numbers can mark the service degraded. Last successful backup shows the completion line (Dec 3, 2026, 82.1 MB, 21,305 usage-log records) above a two-column split — a green list headed "In a backup — audit metadata only" against a red list headed "Not in a backup — never stored at all" — then the plain answer to "Why back up anything if documents aren't stored?", a green bottom-line panel, and a link to § 7a of the data-retention policy.](docs/images/status-html-2.png)

**Grade distribution.** The HTML view renders `by_grade_*` as a proportional bar plus an exact table per window (24h / 30d / all time). As six bare numbers the counts say nothing to a non-technical reader; as a proportion the same data answers the question people actually arrive with — *are the documents we audit anywhere near accessible?* Colours and labels come from `GRADE_THRESHOLDS` in `@file-audit/shared`, the same source the report UI scores against, so an `F` is the same red here as on a report.

Two properties are load-bearing:

- **The buckets reconcile.** `ungraded` is a real bucket, not a dropped row. `audit_log.grade` is nullable (failed audits, rows predating the column) and any unrecognized value funnels there too, so each window's buckets always sum to the document total printed beside it. Two numbers on one page that disagree read as a bug; a test asserts the sum for every window.
- **The sampling is stated.** The corpus is self-selected — people upload documents they already suspect have problems, alongside test files, and the same file may be uploaded repeatedly. A reader who takes "62% F" as a population statistic about their agency's document library has been misled by the page, so the caveat sits above the numbers rather than below them. It is asserted by test, in both the section and the assembled page.

The bars are `aria-hidden`; the meaning lives in a real `<table>` with `scope`d headers, and the section is a labelled `<section>` under the page's `<h1>`. An accessibility tool shipping an inaccessible chart would be its own worst advertisement.

**What was audited.** The same documents as the grades, split by file type, rendered as its own labelled section. The catch-all is `unknown_extension` — called `other` until v1.47.0 — and it means *the document was audited normally, we just could not classify its filename*, which in practice is a URL audit whose path ends in something like `download?id=123`. It is near-always zero and exists so the format split always sums to the document total.

The rename and the section both exist for one reason: `documents_audited` and `documents_rejected` each need a catch-all, they mean opposite things, and calling both of them `other` made the page genuinely confusing — a zero next to a non-zero, apparently contradicting each other. Named and labelled apart, they read as the different questions they are.

**Refused uploads.** `documents_rejected` counts what people bring that the tool cannot check at all — the legacy Office formats and CSV — split by the extension it was offered under. It answers a question the audit counts structurally cannot, because a refused file never reaches the audit path: **how much of what people try to check is in a format that can never be checked.**

It is a **sibling** of `documents_audited`, never a bucket inside it. A refusal has no score and no grade, so folding the two together would inflate the audit total and drop every refusal into the grade distribution's `ungraded` bucket, making that figure meaningless. The separation is enforced by `STATUS.REJECTION_EVENT_TYPES` being disjoint from `DOCUMENT_EVENT_TYPES`, asserted by test.

Two details worth knowing:

- **Rejection rows carry a NULL `content_hash`, deliberately.** The remediation audit-gate (`hasRecentAudit`) matches on `content_hash` alone, with no `event_type` filter, so a hash on a refusal row would let *"this content was refused"* satisfy a check that means *"this content was audited"*. NULL can never match, which closes it by construction rather than by remembering to filter. Pinned by a test that probes the gate's own SQL.
- **`other` is genuinely populated here**, unlike `documents_audited`'s `unknown_extension`. It covers unrelated types (`.jpg`, `.zip`) and files whose extension lies — a `.doc` renamed to `.docx` is caught by content detection but buckets by its *stated* extension, since that is all the SQL can see. The two catch-alls are different questions and are named differently for that reason: this one means *refused, and not one of the named unauditable formats*; `unknown_extension` means *audited fine, but unclassifiable by filename*.

The caveat differs from the grade distribution's: these are **attempts, not documents**, so one person retrying the same file counts each time.

**The header indicator shares this verdict** — and is a link to this page, with a tooltip listing each system's state from `/api/health`'s `systems` array. `/api/health` reports the same `status`/`degraded` summary, computed from already-cached state — it never triggers an engine probe, and it exists precisely so the header does not poll `/status`, whose 120/min cap is shared globally (Nitro proxies it over loopback, so every browser hit is `127.0.0.1`). ~40 concurrent tabs polling `/status` would exhaust that budget and blind the uptime monitor's keyword alert.

**Last successful backup.** The `backup` key (since v1.50.0) surfaces the nightly database backup remotely: completion time (UTC + Chicago), age in hours, snapshot size, and the usage-log row count it contains. It is read from the `last-backup.json` the backup job writes **only after a snapshot passes `integrity_check`** — so the row is proof a real, verified backup ran, not merely that cron fired. A missing, unreadable, malformed, or failed-integrity status file collapses to `"unavailable"` (never a crash, never a fake success). The row count is labeled *usage-log records* rather than *documents* deliberately: `audit_log` also holds page audits, refusals, and (in rows predating v1.68.0) legacy auth events, so it has been larger than `documents_audited.total`; since v1.187.0 that total also covers deleted rows, so in time it will be the larger. They count different things, and must not read as contradicting each other. The source file carries two absolute server paths (`sourcePath`, `snapshotPath`); neither is copied into the payload, asserted by a dedicated unit test.

**Privacy.** The endpoint is public and unauthenticated, so everything it reports is an aggregate `COUNT(*)` or a boolean about a local engine. No filename, email, IP, user-agent, or filesystem path is ever serialized — filenames are consumed by the by-format `CASE` expression *inside SQLite* and never cross the boundary, and probe failures collapse to a fixed reason enum (`not_configured` / `not_executable` / `timeout` / `error`) because subprocess stderr routinely embeds absolute paths. `statusPrivacy.test.ts` seeds identifying values and fails the build if any reaches the payload.

Excluded by design: **page-audit counts** (the document-vs-page distinction confuses the non-technical readers this page is for) and any **report-sharing figure** (a row records that a report was *generated*, never whether its link was copied or sent — so "shared" is unmeasurable, not merely unmeasured).

Other endpoints:

- **`GET /api/health`** (Express) — `{"status":"ok","uptime":"…","systems":[{"id":"qpdf","label":"Document audits (qpdf)","ok":true,"state":"up"},…]}` (plus `degraded:[…]` when anything is). The per-tier smoke-test URL used after deploys, and the header indicator's source: `systems` names each part of the service with a tri-state — `ok: null` means *not established* (engine never probed, backup never recorded), which never degrades and is shown as its own thing.
- **`GET /healthz`** (Nuxt) — a dependency-free liveness fallback that probes the API over loopback and 503s if either tier is down, or the database or qpdf is. Other degradation (a late backup, low disk, veraPDF, Chromium, the service token) stays 200 here, because `rebuild.sh` gates deploys on this route; `/status` reports it. It runs no engine probes and touches no database, so it still answers when `/status` cannot.

`robots.txt` disallows `/status` and `/healthz`, and both send `X-Robots-Tag: noindex, nofollow` — robots.txt is advisory, the header is not. Neither affects uptime monitors.

## Security

The application undergoes a security review before every release plus periodic standalone comprehensive audits; the running history is in [Review history](#review-history) below. Current posture:

- **No accounts, no identifier storage** (v1.68.0) — the entire auth stack was removed: no sign-in, no OTP codes, no JWT sessions, no personal access tokens, no admin role, and none of the mail-sending code it used (the feedback form added in v1.185.0 is the only email, to fixed addresses). Every endpoint is public and rate-limited per IP, except the web-page audit described below. At the schema level, migration 11 dropped the `email`, `ip_address`, and `user_agent` columns (and their data) and deleted the `otp_codes` / `revoked_jtis` / `access_tokens` tables; an `audit_log` row is event type, sanitized file name, score, grade, content hash, and timestamp — metadata about the audit, never the file, never the caller. The remediation audit-gate binds to the content hash alone; the daily remediation cap is held in process memory keyed by address (an IPv6 caller by its /56) (transient, written nowhere, resets on restart); remediation job status/download/receipt authorize by the job's download token only. `JWT_SECRET`/`SMTP_*`/`MAILGUN_*`/`ADMIN_EMAILS`/`ALLOWED_DOMAINS` are no longer read, though the child-process env DENY-list still strips those names as defense in depth.
- **Files are not kept** — PDF analysis writes a temp copy for qpdf (and veraPDF) under a random name, deleted in the same request even on failure. Since 2026-11-24 those copies go into a dedicated owner-only directory (`<os.tmpdir()>/file-audit-tmp`, mode 0700, or `TMP_DIR`; `packages/analyzer/src/tempDir.ts`) instead of the shared system temp directory, so the API can remove what a killed process left behind: copies older than a minute are purged at startup, and the retention sweep deletes any older than 15 minutes (`TEMP_FILES`). Only `<uuid>.pdf` files, `chromium-<uuid>` folders and `java-<uuid>` folders are ever deleted. Since v1.192.0 each veraPDF and OpenDataLoader run gets its own `java-<uuid>` folder (mode 0700) for the scratch files Java writes, removed when the run ends; before that those files went to the shared system temp directory — the folder is the page-audit browser's temporary profile, kept in the same directory since v1.184.0 and removed when the audit ends. Word, PowerPoint, and Excel analysis never touches disk — the buffer stays in memory, including across the IPC channel to the interruptible OOXML child process (below).
- **Nightly database backups** (since v1.49.0) — the SQLite database is snapshotted every night using SQLite's online-backup API (WAL-safe where a plain file copy is not), integrity-checked before a snapshot is kept, and rotated so **only the five newest snapshots are retained**. Since v1.184.0 the nightly run also deletes the application's other whole copies of the database once they are older than 5 days — the pre-deploy snapshots in `backups/pre-deploy/` (newest three kept) and the copies a restore sets aside (`*.pre-restore-*`, `*.bak-*`; `BACKUP_SET_ASIDE_MAX_AGE_DAYS`) — so every copy the application makes has a limit in time. The database runs with `PRAGMA secure_delete = ON` and is compacted once (`VACUUM`) on the first start of v1.184.0, so a purged row is not left readable in the file's free pages or in a later snapshot. Snapshots stay on the same server, in a dedicated backups directory outside both the application checkout and anything web-reachable; the application never sends them anywhere else. (The host's daily droplet backups copy the whole disk, this directory included.) There are therefore two layers — on-server snapshots for the database alone, and daily DigitalOcean droplet backups for the whole machine, confirmed enabled by the server's owner on 2026-11-24. Since that date a copy of the report-seal key (a server secret, not data about anyone) is kept beside the snapshots, so results still open in someone's browser can be saved and shared after a restore; links already saved never depended on it. The last successful backup is visible on `/status`, and the restore path is scripted and drill-tested. Whole-machine loss is covered separately by the host's own droplet backups. Operator runbook: `docs/database-backups.md`. **What a snapshot contains** (stated in-product since v1.58.0, because "your file is never stored" and "nightly backups" read as a contradiction until someone says otherwise): a copy of this database and nothing else — one line of metadata per audit (date, sanitized file name, score, grade, content hash), saved and shared reports, and the remediation job trail. Since v1.68.0 the schema has no email, IP-address, or browser (user-agent) column anywhere, so a snapshot cannot carry those either; snapshots taken before v1.68.0 keep the old shape until the keep-5 rotation ages them out (≈5 days). Audited documents are never kept on disk (a PDF's temp copy lives for the seconds its tool runs, outside the database), so no snapshot can contain one; a snapshot could not reproduce a page of anyone's document. Explained for non-technical readers in the `/status` backup card and in § 7a of the data-retention policy — both of which deliberately never claim "no personal data": a file name as uploaded can itself name a person, and shared reports quote short labels from documents.
- **No shell** — QPDF / OpenDataLoader / veraPDF are invoked via `execFile` with array arguments; user-supplied filenames never reach a shell or a path component.
- **SSRF-hardened URL fetching** — both `/api/analyze-url` and the fleet `/api/audit-url` endpoint fetch and audit PDF, Word, PowerPoint, or Excel content by URL; each resolves DNS in-process, rejects private/reserved IPs (IPv4 + IPv6), pins the connection to the validated IP, and re-validates every redirect hop; the headless-browser page-audit path enforces the same private-IP block on every request via a Chromium interceptor.
- **Web-page audits need the service token and a current Chrome** (fixed in v1.202.1) — `/api/audit-url-page` opens live web pages in headless Chrome. It used to answer anyone, for pages on the approved list, and its Chrome was two months old and lacked later security fixes. It now refuses every caller without the service token, before it reads the address, and is off where no token is configured. The Chrome version is pinned in `.puppeteerrc.cjs`, and `rebuild.sh` installs that version on each deploy.
- **Bounded work** — per-request size caps (including a per-part uncompressed-size cap on each OOXML format — `.docx`/`.pptx`/`.xlsx` — to stop decompression bombs), a 2-slot analysis semaphore shared by the PDF, Word, PowerPoint, and Excel paths, PDF (qpdf + pdf.js) and OOXML (docx/pptx/xlsx) parse/analysis timeouts — both enforced by a dedicated per-request child process that a timeout can SIGKILL outright rather than merely abandon (Office first; PDF since v1.183.0); since v1.184.0 every qpdf process also runs under an operating-system memory limit, an analysis result is capped at 4 MB with no string over 4,000 characters, and veraPDF is killed as a whole process group — and an enforced wall-clock timeout (with process-group kill) on the remediation worker.
- **Two-tier rate limiting** on the audit endpoints — strict per-IP for anonymous callers (500/hr analyze, 100/min global), generous for callers presenting a valid `API_PRIVILEGED_TOKEN` (5000/hr, 1000/min) — plus **Helmet + nginx headers** on the API and a **nonce-based Content-Security-Policy** on the web app (as of v1.32.0, `script-src` carries a per-request nonce and no `'unsafe-inline'`, so injected inline scripts and `javascript:` URIs are refused; since 2026-08-14 the self-hosted Plausible analytics origin is the policy's single allowed external origin, in `script-src` + `connect-src` only — test-pinned as the only `scheme://host` source in the entire policy); **CORS** locked to a single origin in production.
- **Privileged API token** (`API_PRIVILEGED_TOKEN`, optional) — a single static bearer token that unlocks the generous rate tier **and** lets a trusted client audit URLs outside the ICJIA / illinois.gov allowlist. It never bypasses the private/reserved-IP SSRF block, the size caps, or the concurrency semaphores; constant-time compare; unset = feature off (everyone strict).
- Full security model: **docs/archive/00-master-design.md, Section 9**.

### Batch upload security

Batch processing adds **no new server-side attack surface**. Each file in a batch is an independent request to the same job endpoints a single upload uses (`/api/analyze-job`, falling back to `/api/analyze`), subject to all existing protections:

| Threat                         | Mitigation                                                                                                                                                       |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Bypassing the 25-file limit** | The limit is UX (frontend). The real server-side gates are the per-caller analyze rate limit (`RATE_LIMITS.analyze`) and the global per-IP catch-all (`RATE_LIMITS.global`); a client sending more requests just hits those faster, and the 2-slot analysis semaphore caps actual concurrent work regardless. |
| **Memory exhaustion**          | Server semaphore caps concurrent analyses at 2 regardless of how many requests arrive. Two analyses run at once and at most 10 more wait (`ANALYSIS.MAX_QUEUED_ANALYSES`), with one running and six waiting per address, and one address may hold 7 of the 16 unfinished audit jobs (`ANALYZE_JOB.MAX_UNFINISHED_JOBS_PER_CALLER`); uploads, and documents fetched by URL, held until their analysis ends are limited to 250 MB in all and 75 MB per address (`UPLOAD_GUARD.MAX_HELD_BYTES`, `MAX_HELD_BYTES_PER_CALLER`); further uploads are refused with 503 before the body is read. Uploads still arriving are bounded separately, per address and in total (`UPLOAD_GUARD`, v1.184.0).   |
| **Filename / document-text XSS** | Filenames and all PDF-, Word-, PowerPoint-, and Excel-derived text (title, alt text, link text, headings) render via Vue `{{ }}` interpolation (auto-escaped). The few `v-html` sinks are fed only by escaped or non-document data, and HTML exports run every string **and** numeric/grade field through a shared `escapeHtml` helper (verified in the 2026-06-10 and 2026-07-01 audits). Server also sanitizes filenames before storage. |
| **Race conditions**            | JavaScript is single-threaded; the batch worker's `nextIndex++` cannot race. The server's line is per caller: one running and six waiting for each address, and a free slot goes to the waiting caller that has used the least analysis time in the last 10 minutes.                                                 |
| **Concurrent upload flood**    | Frontend limits to 2 concurrent requests. Even if bypassed, the server queues extras (up to 10 in all and 6 per address; beyond that, 503), and one address may have at most 4 uploads arriving at once. Rate limiter applies per-IP.                                         |

### Review history

Every release is reviewed for security before it goes out, and there are periodic standalone audits of the whole application. **Every release since v1.18.0 has a written entry**, and `securityAudits.test.ts` fails if one is missing. The same record, in plain language, is on the site: [audit.icjia.app/security](https://audit.icjia.app/security).

The entries used to be printed here, all of them. By December 2026 that had made this file 945 KB, and GitHub shows only about the first 512 KB of a README: most of the history, and the two sections after it, could not be read on GitHub at all. The entries now live in [`docs/security-reviews/`](docs/security-reviews/README.md), one file for every 20 minor versions. Nothing in them was reworded.

#### Security reviews and fixes

The releases where the service, or a new feature, was attacked on purpose; where a security problem was fixed; or where third-party software was updated to close a known problem. Each line links to the full entry. This is the list the site's Security reviews page shows first, and `pnpm security-index` writes it from the same rule (`apps/web/app/utils/securityLog.ts`).

<!-- security-index:start -->
<!-- prettier-ignore-start -->
| Version | Date | What was reviewed |
| --- | --- | --- |
| [v1.202.1](docs/security-reviews/v1.200-v1.219.md#v12021--2026-12-23--web-page-audits-need-the-service-token-and-run-a-current-chrome-the-web-page-audit-used-by-icjias-own-tools-and-the-browser-it-runs) | 2026-12-23 | the web-page audit used by ICJIA's own tools, and the browser it runs |
| [v1.199.4](docs/security-reviews/v1.180-v1.199.md#v11994--2026-12-21--fixes-from-a-whole-app-review-fair-places-in-line-readable-printouts-honest-deploys-a-red-and-blue-team-review-of-the-whole-app-the-upload-and-url-routes-the-operations-scripts-the-scoring-and-the-website) | 2026-12-21 | a red and blue team review of the whole app: the upload and URL routes, the operations scripts, the scoring and the website |
| [v1.192.0](docs/security-reviews/v1.180-v1.199.md#v11920--2026-12-04--a-full-review-from-seven-sides-and-what-it-found-the-whole-service-grading-security-privacy-the-website-the-tests-and-operations) | 2026-12-04 | the whole service: grading, security, privacy, the website, the tests and operations |
| [v1.190.0](docs/security-reviews/v1.180-v1.199.md#v11900--2026-12-03--where-each-table-is-a-redblue-review-of-v11890-and-the-table-places) | 2026-12-03 | a red/blue review of v1.189.0 and the table places |
| [v1.188.1](docs/security-reviews/v1.180-v1.199.md#v11881--2026-12-02--now-first-dependency-advisories-the-re-check-comparison-card-and-the-trust-page) | 2026-12-02 | dependency advisories, the re-check comparison card and the /trust page |
| [v1.185.1](docs/security-reviews/v1.180-v1.199.md#v11851--2026-11-30--the-feedback-email-attacked-on-purpose-and-hardened-the-feedback-email-and-the-proxy-body-and-rate-limit-layers-around-it) | 2026-11-30 | the feedback email and the proxy, body and rate-limit layers around it |
| [v1.184.0](docs/security-reviews/v1.180-v1.199.md#v11840--2026-11-30--data-retention-review-and-redblue-review-every-stated-limit-now-holds-and-four-ways-to-exhaust-the-server-are-closed-security-release--a-full-review-of-the-data-retention-policy-against-the-code-policy-v123-and-a-redblue-review-of-the-whole-application-every-finding-fixed-here) | 2026-11-30 | a full review of this data-retention policy against the software, then a red/blue security review of the whole application |
| [v1.183.0](docs/security-reviews/v1.180-v1.199.md#v11830--2026-11-25--pdf-analysis-runs-in-a-process-of-its-own-so-a-hostile-pdf-cannot-freeze-the-service-security-release--denial-of-service-by-a-crafted-pdf-upload-found-by-red-team-review-fixed-here) | 2026-11-25 | SECURITY RELEASE — denial of service by a crafted PDF upload; found by red-team review, fixed here |
| [v1.182.0](docs/security-reviews/v1.180-v1.199.md#v11820--2026-11-25--the-link-option-is-removed-the-site-checks-uploaded-files-only-security-relevant--attack-surface-reduced-the-any-host-link-check-added-in-v11800-is-withdrawn) | 2026-11-25 | SECURITY-RELEVANT — attack surface REDUCED: the any-host link check added in v1.180.0 is withdrawn |
| [v1.181.2](docs/security-reviews/v1.180-v1.199.md#v11812--2026-11-25--the-link-check-address-limit-reads-addresses-as-numbers-not-text-security-release--completes-v11800-to-v11811-none-of-which-was-deployed) | 2026-11-25 | SECURITY RELEASE — completes v1.180.0 to v1.181.1, none of which was deployed |
| [v1.181.1](docs/security-reviews/v1.180-v1.199.md#v11811--2026-11-25--the-link-check-limit-follows-the-server-not-only-the-name-security-release--completes-v11800-and-v11810-neither-of-which-was-deployed) | 2026-11-25 | SECURITY RELEASE — completes v1.180.0 and v1.181.0, neither of which was deployed |
| [v1.181.0](docs/security-reviews/v1.180-v1.199.md#v11810--2026-11-25--a-security-page-the-red-team-review-completed-with-two-follow-up-fixes-security-release--completes-v11800-which-was-not-deployed) | 2026-11-25 | SECURITY RELEASE — completes v1.180.0, which was not deployed |
| [v1.180.0](docs/security-reviews/v1.180-v1.199.md#v11800--2026-11-25--check-a-document-on-any-public-website-by-link-red-team-review-of-the-change-six-findings-fixed-security-relevant--one-endpoint-widened-on-purpose-then-red-teamed-six-findings-all-fixed) | 2026-11-25 | SECURITY-RELEVANT — one endpoint widened on purpose, then red-teamed; six findings, all fixed |
| [v1.176.2](docs/security-reviews/v1.160-v1.179.md#v11762--2026-11-24--the-web-server-log-is-described-as-it-really-is-repaired-files-pass-straight-through-the-web-server-security-relevant--policy-accuracy--download-path) | 2026-11-24 | SECURITY-RELEVANT — policy accuracy + download path |
| [v1.176.0](docs/security-reviews/v1.160-v1.179.md#v11760--2026-11-24--whole-app-review-larger-batches-check-by-link-before-and-after-sample-report-restarts-and-downloads-made-safe-security-relevant-four-findings-all-fixed-in-this-release) | 2026-11-24 | the whole application: the API's lifecycle and error handling, the audit engine's plumbing, every page of the site, the command-line tool, and the deploy and backup tooling |
| [v1.173.5](docs/security-reviews/v1.160-v1.179.md#v11735--2026-11-18--adversarial-review-fixes-zip-entry-bomb-job-store-lockout-chromium-environment-ports-reserved-ranges-status-security-release) | 2026-11-18 | a full review of the whole tool from an attacker’s point of view |
| [v1.168.0](docs/security-reviews/v1.160-v1.179.md#v11680--2026-11-12--whole-application-review-verdict-copy-office-accuracy-share-link-sealing-remediation-limits-deploy-safety-security-release) | 2026-11-12 | the whole service — how documents are checked, how reports are shared, the automatic-fix feature, and the scripts used to update and back up the server |
| [v1.166.2](docs/security-reviews/v1.160-v1.179.md#v11662--2026-10-26--dependency-release-a-compressed-request-body-could-end-the-api-process-28-advisories-to-1-security-release) | 2026-10-26 | the third-party software the service is built on, updated to close the warnings the previous review recorded |
| [v1.166.1](docs/security-reviews/v1.160-v1.179.md#v11661--2026-10-26--images-judged-by-the-run-they-are-painted-in-no-new-attack-surface) | 2026-10-26 | how pictures are counted when a PDF is checked for picture descriptions |
| [v1.156.4](docs/security-reviews/v1.140-v1.159.md#v11564--2026-09-11--dependency-pass-the-six-advisories-disclosed-in-v11563-are-closed-including-a-one-request-crash-of-the-api-pnpm-audit---prod-clean) | 2026-09-11 | updating the component that receives uploaded files and one tool used while the site is built, to close the six known problems reported in the entry below |
| [v1.156.3](docs/security-reviews/v1.140-v1.159.md#v11563--2026-09-11--server-load-card-an-idle-servers-000-is-published-as-a-reading-no-new-attack-surface-six-new-advisories-disclosed-fixed-in-v11564) | 2026-09-11 | how one figure on the public status page is worked out, and a re-run of the scan for known problems in the software this tool depends on |
| [v1.156.1](docs/security-reviews/v1.140-v1.159.md#v11561--2026-09-08--server-load-card-the-processor-figure-is-named-as-a-one-minute-average-no-new-attack-surface) | 2026-09-08 | one paragraph of wording on the public status page, and a re-run of the scan for known problems in the software this tool depends on |
| [v1.156.0](docs/security-reviews/v1.140-v1.159.md#v11560--2026-09-08--server-load-on-status-published-disclosure-policy-read-only-ci-on-hash-pinned-actions-hardening--one-payload-addition) | 2026-09-08 | the new server-load figures on the public status page, a published way to report a security problem, and the build system's own permissions |
| [v1.155.0](docs/security-reviews/v1.140-v1.159.md#v11550--2026-09-02--second-fresh-eyes-audit-evidence-based-heading-rule-f25-narrowed-verapdf-surfaces-page-audit-ssrf-pinning-hardening-no-new-attack-surface) | 2026-09-02 | a second fresh-eyes audit of the product (accuracy, documentation, best practices, veraPDF) with a full security re-test |
| [v1.153.0](docs/security-reviews/v1.140-v1.159.md#v11530--2026-09-01--fresh-eyes-accuracy-audit-displaydoctitle-scoring-documentation-sweep-no-new-attack-surface) | 2026-09-01 | a fresh-eyes accuracy audit of the product, plus a security read of the two preceding days' changes |
| [v1.142.0](docs/security-reviews/v1.140-v1.159.md#v11420--2026-08-29--redblue-audit-of-the-days-thirty-releases-no-findings-no-new-attack-surface-documented) | 2026-08-29 | a requested red/blue security audit of every change shipped today (thirty releases). Verdict: no findings, no new attack surface |
| [v1.116.0](docs/security-reviews/v1.100-v1.119.md#v11160--2026-08-28--security-review-follow-ups-the-attribution-guard-covers-figures-and-links-and-quoted-document-text-cannot-flip-an-icon-plus-corpus-verification) | 2026-08-28 | a full security review of the day’s thirteen releases, the two small things it turned up, and a complete re-verification of every test document. Nothing new is received, sent, or stored |
| [v1.94.0](docs/security-reviews/v1.80-v1.99.md#v1940--2026-08-26--the-score-integrity-pass-plus-the-requested-adversarial-redblue--thirteen-findings-fixed-before-tagging-new-analyzer-censuses-hardening-no-new-attack-surface) | 2026-08-26 | three deeper automated checks inside the PDF analyzer, plus a deliberate adversarial (red-team) review of every change since the “Did not run” release — thirteen weaknesses found that way were fixed before this release shipped. Nothing new is collected, no new way to reach the service, no retention period changed |
| [v1.68.0](docs/security-reviews/v1.60-v1.79.md#v1680--2026-08-09--sign-in-removed-identifier-storage-removed-at-the-schema-level) | 2026-08-09 | the sign-in system removed, and identifier storage removed at the database level — the largest data-minimization change in the tool's history |
| [v1.56.0](docs/security-reviews/v1.40-v1.59.md#v1560--2026-08-07--whole-app-adversarial-review-two-render-crash-guards-verdict-coherence-not-a-security-release) | 2026-08-07 | whole-application adversarial review — UX, security, documentation, operations, code health, and test coverage |
| [v1.48.0](docs/security-reviews/v1.40-v1.59.md#v1480--2026-08-05--full-redblue-audit-security-release) | 2026-08-05 | a full red/blue team audit of the entire application, plus a live check of the production web server — a standalone comprehensive review, not a per-release one |
| [v1.40.1](docs/security-reviews/v1.40-v1.59.md#v1401--2026-08-03--last-fixable-advisory-cleared-esbuild) | 2026-08-03 | one remaining third-party update — a security release |
| [v1.40.0](docs/security-reviews/v1.40-v1.59.md#v1400--2026-08-03--dependency-security-release--every-open-advisory-cleared) | 2026-08-03 | third-party software updates — a security release |
| [v1.38.0](docs/security-reviews/v1.20-v1.39.md#v1380--2026-07-26--audit-algorithm-review--security-release-dos-secret-inheritance-path-disclosure--verdict-integrity-fixes) | 2026-07-26 | a fresh-eyes review of the audit algorithms themselves, plus the security posture of the PDF/UA checker added in v1.37.0 — this one is a security release |
| [v1.34.0](docs/security-reviews/v1.20-v1.39.md#v1340--2026-07-12--preventive-hardening-ooxml-zip-limits-session-revocation-job-status-authorization-schema-migrations) | 2026-07-12 | five preventive hardening measures covering file uploads, sign-out, and auto-remediation status pages, alongside an internal code reorganization and a new automated test/quality pipeline |
| [v1.33.0](docs/security-reviews/v1.20-v1.39.md#v1330--2026-07-03--powerpoint-and-excel-auditing--full-three-team-redblue-re-audit-of-the-four-format-attack-surface-security-release-entry-recorded-2026-08-08) | 2026-07-03 | the new PowerPoint (.pptx) and Excel (.xlsx) audit features — a fresh, independent three-team red/blue review of everything a malicious Office file could try to do to the server |
| [v1.32.0](docs/security-reviews/v1.20-v1.39.md#v1320--2026-07-02--post-refactor-redblue-audit--nonce-based-csp-hardening) | 2026-07-02 | a follow-up red/blue team review of a round of internal code-quality changes, plus a hardening of the website's defenses against malicious scripts |
| [v1.30.0](docs/security-reviews/v1.20-v1.39.md#v1300--2026-07-01--word-docx-accessibility-checker--adversarial-redblue-audit) | 2026-07-01 | the new Microsoft Word (.docx) audit feature — a fresh, independent red/blue team review of everything a malicious Word file could try to do to the server |
| [v1.27.0](docs/security-reviews/v1.20-v1.39.md#v1270--2026-06-10--comprehensive-adversarial-redblue-audit--hardening-full-app--server-audit--remediation-pipelines) | 2026-06-10 | a full, independent red-team security review of the entire application — the website, the server, the audit pipeline, and the optional auto-remediation pipeline |
| [v1.20.1](docs/security-reviews/v1.20-v1.39.md#v1201--2026-05-18--security-followup-release-for-v1200-audit-gate--ssrf-hardening--7-findings-fixed) | 2026-05-18 | post-feature red/blue team review of the v1.20.0 fleet-integration surface |
| [v1.20.0](docs/security-reviews/v1.20-v1.39.md#v1200--2026-05-18--cms-aware-download--pdf-export--agent-docs) | 2026-05-18 | download filename dialog, PDF export, accessibility polish |
| [v1.19.0](docs/security-reviews/v1.0-v1.19.md#v1190--2026-05-18--fleet-integration--a11y-polish--retention-policy-change) | 2026-05-18 | fleet integration + accessibility polish + retention-policy change |
| [v1.18.1](docs/security-reviews/v1.0-v1.19.md#v1181--2026-05-18--verapdf-integration-correctness) | 2026-05-18 | veraPDF integration correctness + remediation result-page UX |
| [v1.18.0](docs/security-reviews/v1.0-v1.19.md#v1180--2026-05-18--pdf-auto-remediation-feature) | 2026-05-18 | PDF auto-remediation feature (entire new surface) |
<!-- prettier-ignore-end -->
<!-- security-index:end -->

#### Every entry, by version

Every other release has an entry too, including those that changed only wording, layout or how a document is graded.

<!-- security-files:start -->
- [v1.200 to v1.219](docs/security-reviews/v1.200-v1.219.md) — 10 entries, v1.207.0 down to v1.200.0
- [v1.180 to v1.199](docs/security-reviews/v1.180-v1.199.md) — 47 entries, v1.199.4 down to v1.180.0
- [v1.160 to v1.179](docs/security-reviews/v1.160-v1.179.md) — 47 entries, v1.179.0 down to v1.160.0
- [v1.140 to v1.159](docs/security-reviews/v1.140-v1.159.md) — 37 entries, v1.159.0 down to v1.140.0
- [v1.120 to v1.139](docs/security-reviews/v1.120-v1.139.md) — 23 entries, v1.139.2 down to v1.120.0
- [v1.100 to v1.119](docs/security-reviews/v1.100-v1.119.md) — 21 entries, v1.119.0 down to v1.100.0
- [v1.80 to v1.99](docs/security-reviews/v1.80-v1.99.md) — 31 entries, v1.99.1 down to v1.80.0
- [v1.60 to v1.79](docs/security-reviews/v1.60-v1.79.md) — 37 entries, v1.79.0 down to v1.60.0
- [v1.40 to v1.59](docs/security-reviews/v1.40-v1.59.md) — 35 entries, v1.59.2 down to v1.40.0
- [v1.20 to v1.39](docs/security-reviews/v1.20-v1.39.md) — 47 entries, v1.39.3 down to v1.20.0
- [v1.0 to v1.19](docs/security-reviews/v1.0-v1.19.md) — 4 entries, v1.19.0 down to v1.17.0
<!-- security-files:end -->

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for a full list of changes by version, or view [releases on GitHub](https://github.com/ICJIA/file-accessibility-audit/releases).

## License

MIT License. Copyright (c) 2026 Christopher Schweda. See [LICENSE](LICENSE) for details.
