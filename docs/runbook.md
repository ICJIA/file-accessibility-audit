# Server runbook

Everything a new maintainer needs to run this service, and to rebuild its
server from nothing. The repository holds the application; this document is
the list of what lives **outside** it.

> **Read this note first.** This was written on 2026-11-24 from the
> repository: the code, the deploy script, and the other documents. It was
> **not** checked against the live server. Where it says "check on the server",
> nobody has yet. The first person to work through it on the real machine
> should correct it in place.
>
> It holds **names, never values.** No token, key or password belongs in this
> file or anywhere else in the repository.

For someone covering while the maintainer is away, who does not know the
code, start with `docs/if-the-maintainer-is-unavailable.md`: one page, four
cases.

Related: `docs/deploys.md` (deploy and rollback), `docs/database-backups.md`
(backups and restore), `docs/process-supervision.md` (PM2), `docs/releasing.md`.

## 1. What runs where

| Thing | Value |
| --- | --- |
| Host | One DigitalOcean droplet, Ubuntu 24.04, managed through Laravel Forge. It also serves other sites through the same nginx (§ 6.1 says why that matters) |
| User | `forge` |
| Site directory | `/home/forge/audit.icjia.app/` |
| Checkout | `/home/forge/audit.icjia.app/file-accessibility-audit/` |
| Database | `<checkout>/apps/api/data/audit.db` (SQLite, WAL mode) |
| Report-seal key | `<checkout>/apps/api/data/report-seal.key` (mode 0600) |
| Activity + error logs | `<checkout>/logs/` |
| Database snapshots | `/home/forge/audit.icjia.app/backups/` and `backups/pre-deploy/` |
| Deploy logs, discarded-edit patches, last-healthy marker | `/home/forge/deploy-logs/` |
| PM2 logs | `/home/forge/.pm2/logs/` |
| Processes | `file-audit-api` on 127.0.0.1:5103 (768 MB cap), `file-audit-web` on 127.0.0.1:5102 (512 MB cap) |
| In front | nginx, TLS, `https://audit.icjia.app` |

Both processes listen on loopback only. Nothing but nginx is reachable from
outside.

## 2. Software to install

| Software | Version | Needed for | Check |
| --- | --- | --- | --- |
| Node.js | 22 or newer | Everything. `rebuild.sh` refuses older | `node --version` |
| pnpm | 10 or newer installed; 12 is what runs | Install and build. `package.json` pins the exact version (`packageManager`), and an installed pnpm from 10 up fetches and runs it by itself — run `pnpm --version` INSIDE the checkout to see the pinned one. `rebuild.sh` stops before installing if the major does not match | `pnpm --version` |
| PM2 | current (7.x was in use, 2026-11) | Process supervision. `rebuild.sh` refuses to start without it | `pm2 --version` |
| pm2-logrotate | 3.x | Keeps PM2's logs from filling the disk — § 4 | `pm2 conf pm2-logrotate` |
| qpdf | 10 or newer (11+ advised) | Every PDF audit | `qpdf --version` |
| Java (OpenJDK) | 17 or newer advised; 11 is the floor | veraPDF | `java -version` |
| veraPDF | A current release. **1.30.4** on the server since 2026-11-30 (1.30.1 before). The parser handles the 1.26.x and 1.30.x output formats. Updating: § 2.1 | PDF/UA and WCAG machine checks on PDF reports. Optional: without it reports say "Did not run" | `/opt/verapdf/verapdf --version` |
| Chromium | The build named in `.puppeteerrc.cjs`, downloaded by `./rebuild.sh` | The web-page audit service (`/api/audit-url-page`) only | § 2.2 |
| git, curl, unzip | any | Deploys, smoke checks, installing veraPDF | |
| nginx | Forge's | Reverse proxy, TLS | `sudo nginx -t` |

```bash
sudo apt-get update
sudo apt-get install -y qpdf openjdk-17-jre-headless git curl unzip
npm install -g pnpm@10 pm2
```

Node 22 is installed through Forge (or NodeSource). **Not needed:** a database
server (SQLite is a file), a mail server (feedback is sent through Resend), Redis.

### 2.1 veraPDF

`./rebuild.sh --check` prints the exact install commands when veraPDF is
missing. In short: download the installer from
`https://software.verapdf.org/rel/verapdf-installer.zip`, run the izpack
installer in console mode into `/opt/verapdf`, then persist the path (§ 3).
The WCAG checks also need the profile file that ships in the repository at
`apps/api/resources/verapdf/WCAG-2-2-Machine.xml`.

**Updating it.** Install the new version beside the old one, then swap the two
folders. Never install over `/opt/verapdf`: the installer empties its target
first. The steps below are the ones used on 2026-11-30 (1.30.1 to 1.30.4), and
were rehearsed, with the undo, on a blank Ubuntu 24.04 machine. Set `NEW` and
`OLD` for the update being made; do not run `rebuild.sh` at the same time.

```bash
NEW=1.30.4
OLD=1.30.1
mkdir -p ~/verapdf-update && cd ~/verapdf-update
curl -fL -o verapdf.zip "https://software.verapdf.org/rel/${NEW%.*}/verapdf-greenfield-$NEW-installer.zip"
sha256sum verapdf.zip      # 1.30.4: 04415ef3f149526a3048b9889723e81320ddf013bd891bcc7f0f297f3eadcc23
unzip -o verapdf.zip

# the answer file: /opt/verapdf/auto-install.xml here; ~/verapdf-setup/ on a
# server set up from the README
sed "s#<installpath>.*</installpath>#<installpath>/opt/verapdf-$NEW</installpath>#" \
  /opt/verapdf/auto-install.xml > auto.xml
grep installpath auto.xml  # must name the NEW folder. If not, stop
sudo java -jar "verapdf-greenfield-$NEW/verapdf-izpack-installer-$NEW.jar" auto.xml
"/opt/verapdf-$NEW/verapdf" --version      # must name the new version. If not, stop
```

Keep the answer file for the next update, then swap:

```bash
sudo cp auto.xml "/opt/verapdf-$NEW/auto-install.xml"
sudo mv /opt/verapdf "/opt/verapdf-$OLD" && sudo mv "/opt/verapdf-$NEW" /opt/verapdf
/opt/verapdf/verapdf --version
```

No rebuild or restart: the path is unchanged and each check starts a new
process. `/status` can show the old version for 10 minutes. Undo, at any time
before the old folder is deleted:

```bash
sudo mv /opt/verapdf "/opt/verapdf-$NEW" && sudo mv "/opt/verapdf-$OLD" /opt/verapdf
```

Before an update, run both versions on the control PDFs and look at every
changed verdict. For 1.30.4, 110 PDFs: 108 identical for PDF/UA and 109 for the
WCAG checks, no PDF/UA verdict changed, and one WCAG verdict did.
`ILHEALSFallWinter2022FINAL-remediated.pdf` now fails 7.1 test 12, and **the new
version is right**: its root `Document` element is written inside the structure
tree root and has no `/P` (parent) entry, which ISO 32000-1 requires (14.7.2).
1.30.1 missed it. Adding only that entry makes 7.1-12 pass. Grades do not move: the veraPDF result is reported beside the grade.

### 2.1a The web font (build time only)

Since v1.178.0 the site is set in Archivo. `pnpm --filter web build` (and so
`./rebuild.sh`) downloads the font files from Google Fonts **while building**
(`@nuxt/fonts`, configured in `apps/web/nuxt.config.ts` → `fonts`) and writes
them into the build, where they are served from this site's own `/_fonts/`
path. A visitor's browser never contacts a font service, and the
Content-Security-Policy's `font-src 'self'` is unchanged.

What this means on the server: the build needs outbound HTTPS to
`fonts.googleapis.com` and `fonts.gstatic.com`, the same way `pnpm install`
needs the npm registry. A build with those hosts blocked has not been tested;
the stylesheet names Helvetica and Arial after Archivo, so those are what a
visitor would see if the files were missing from a build. `@nuxt/fonts` caches
the files under `apps/web/node_modules/.cache/nuxt`, **but `./rebuild.sh`
deletes that folder before every web build**, so a deploy always needs those
two hosts. (This paragraph used to say a rebuild without network reuses the
cache. It does not.)

### 2.2 Chromium

The build is named in `.puppeteerrc.cjs`, with how to update it. `pnpm install`
downloads it into `/home/forge/.cache/puppeteer/` when puppeteer changed, and
`./rebuild.sh` checks for it on every deploy. **Keep it on Chrome's current
stable build.** `pnpm audit` does not watch it; `pnpm chrome-pin` does. GitHub
runs it every Monday (`.github/workflows/chrome-pin.yml`), and the run fails,
which sends an email, once a newer build has been out for 14 days. The output
says what to change. To fetch the browser by hand:

```bash
cd ~/audit.icjia.app/file-accessibility-audit
pnpm --filter api exec puppeteer browsers install chrome
```

Chromium also needs system libraries a server image does not have. This is the
usual list from puppeteer's troubleshooting guide for Ubuntu — **check on the
server**, and correct it here:

```bash
. /etc/os-release
case "$VERSION_ID" in 24.04|13) S=t64 ;; *) S= ;; esac
sudo apt-get install -y fonts-liberation libasound2$S libatk-bridge2.0-0$S libatk1.0-0$S \
  libatspi2.0-0$S libcairo2 libcups2$S libdbus-1-3 libdrm2 libgbm1 libglib2.0-0$S libnspr4 \
  libnss3 libpango-1.0-0 libx11-6 libxcb1 libxcomposite1 libxdamage1 libxext6 libxfixes3 \
  libxkbcommon0 libxrandr2
```

(On Ubuntu 24.04 several of these packages carry a `t64` suffix; plain
`libasound2` has no install candidate there and the whole line fails. This is
the same command as README step 4.)

`better-sqlite3` downloads a ready-built binary. When none matches the Node
version it compiles one, which needs `build-essential` and `python3`:
`sudo apt-get install -y build-essential python3`.

To see what is missing: run `ldd` on the downloaded `chrome` binary and look
for "not found". The service starts Chromium with `--no-sandbox`
(`apps/api/src/services/pageAuditor.ts` explains why and what replaces it).

### 2.3 Isolation of the programs that open documents

Since v1.209.0 the PDF worker, qpdf, the Office worker, veraPDF and the page
audit's Chrome each run in a closed-off view of the server: only the document
and their own program files, a private `/tmp` in memory and, except for Chrome,
no network. The database, reports, backups, `/etc/environment` and the other
sites under `/home/forge` do not exist in there. The code is
`packages/analyzer/src/sandbox.ts`; the tool is bubblewrap (`bwrap`).

One-time setup, from the checkout, safe to run again, no restart needed:

```bash
sudo bash scripts/setup-isolation.sh
```

Ubuntu 24.04 refuses bubblewrap until an AppArmor profile is loaded for it. The
script loads Ubuntu's own, and leaves the restriction on for everything else.
**Do not install the `apparmor-profiles` package to get it:** that also brings
profiles for php-fpm, dnsmasq and Samba, which other sites here may use.

| What you see | Meaning |
| --- | --- |
| `/status` lists **Isolation** as ok; the API log says `[isolation] On` | It works |
| No Isolation line on `/status`; `rebuild.sh` prints a NOTE | Not set up. Documents are checked without it, as before v1.209.0 |
| `/status` is `degraded` and names `isolation` | bubblewrap is there and does not work. Run the script again; its message says why |

A running API that has used isolation keeps using it: if it stops working,
checks fail instead of running unprotected. To get audits going again while
the cause is looked for:

```bash
ISOLATION=off pm2 restart ecosystem.config.cjs --only file-audit-api --update-env
```

That lasts until the next `rebuild.sh`. The next restart without it switches
isolation back on.

An API killed outright in the instant a program is starting can leave that
program running. PDF and Office workers end by themselves at a fixed deadline;
veraPDF and Chrome have none. `ps -eo pid,ppid,etimes,args | grep '[b]wrap'`
lists them: one whose parent is 1 and that is minutes old can be killed.

## 3. Environment variables

PM2 only sees variables that are in the environment when the processes are
registered or restarted. `/etc/environment` is read at **login**, so a value
added there does not reach a shell that is already open. `rebuild.sh` reads
`API_PRIVILEGED_TOKEN` from `/etc/environment` by name for that reason, and
restarts with `--update-env`.

### Set on the server (`/etc/environment`)

| Name | Secret? | Purpose |
| --- | --- | --- |
| `REMEDIATION_ENABLED`, `REMEDIATION_JAVA_PATH` | No | Read by nothing; the lines can be deleted. They belonged to the PDF repair, removed in v1.208.0 |
| `REMEDIATION_VERAPDF_PATH` | No | Path to the `verapdf` launcher (the name is from the removed PDF repair). `rebuild.sh` finds the usual locations for a deploy, but only this line makes it survive a reboot |
| `API_PRIVILEGED_TOKEN` | **Yes** | The fleet audit's service token: higher rate limits and audits of hosts outside the allowlist. Unset = the feature is off. Not a user account |

### Optional

| Name | Secret? | Purpose |
| --- | --- | --- |
| `RESEND_API_KEY` | **Yes** | Report an issue / Request a feature, by email. All three or it is off |
| `REPORT_FROM` | No | The sender, on a domain verified in Resend |
| `REPORT_TO` | Private | The recipients, separated by commas, no spaces |
| `QPDF_PATH` | No | Path to `qpdf` if it is not on `PATH` |
| `REPORT_SEAL_SECRET` | **Yes** | Replaces the generated `report-seal.key` file. Leave unset unless there is a reason |
| `ANALYZE_URL_ALLOWED_HOSTS` | No | Extra hosts the audit-by-URL endpoints may fetch from, comma-separated |
| `DB_PATH` | No | Database location. Default `./data/audit.db` under `apps/api` |
| `BACKUP_DIR` | No | Where snapshots go, and where `/status` looks for the last one. Default: `backups/` beside the checkout. If set, set it for **both** the Scheduler job and the API |
| `ACTIVITY_LOG_DIR` | No | Where the daily activity and error files go. Default: `logs/` in the checkout |
| `TMP_DIR` | No | Where a PDF's short-lived temporary copy is written. Default: a directory of the app's own under the system temp directory |
| `ISOLATION` | No | `off` stops isolating the programs that open documents (§ 2.3). For emergencies |
| `VERAPDF_WCAG_ENABLED` | No | `false` turns off the veraPDF WCAG second opinion |
| `DOCX_ENABLED`, `PPTX_ENABLED`, `XLSX_ENABLED` | No | `false` turns a format off |
| `WCAG_VERSION` | No | `2.2` displays WCAG 2.2 instead of 2.1 |
| `NUXT_API_INTERNAL_URL` | No | Where the web app's `/healthz` and `/status` reach the API. Default `http://127.0.0.1:5103` |

### Set by `ecosystem.config.cjs` — do not set by hand

`NODE_ENV=production`, `PORT` (5103 and 5102), `HOST=127.0.0.1` (web).

### Read by the deploy and backup scripts only

`ROLLBACK_ON_FAILURE`, `REBUILD_SKIP_DB_SNAPSHOT`, `REBUILD_SNAPSHOT_KEEP`,
`REBUILD_DISCARD_WITHOUT_PATCH`, `REBUILD_LOG_DIR`, `HEALTH_WAIT_SECONDS`,
`API_HEALTH_URL`, `WEB_HEALTH_URL`, `SMOKE_URL`, `BACKUP_KEEP_COUNT` — all
optional; see `docs/deploys.md` and `scripts/backup-db.sh`.

### No longer read

`JWT_SECRET`, `SMTP_*`, `MAILGUN_*`, `ADMIN_EMAILS`, `ALLOWED_DOMAINS`
(accounts and email were removed in v1.68.0) and `MAX_FILE_SIZE_MB` (the upload
limits are in `audit.config.ts`). If any is still in `/etc/environment`, it
does nothing and can be removed.

## 4. PM2

Full detail: `docs/process-supervision.md`.

```bash
cd ~/audit.icjia.app/file-accessibility-audit
pm2 start ecosystem.config.cjs
pm2 save                         # so a reboot brings them back
pm2 startup                      # prints one sudo command — run it once per server

pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 14
pm2 set pm2-logrotate:compress true
pm2 set pm2-logrotate:rotateInterval '0 0 * * *'
pm2 set pm2-logrotate:workerInterval 30
pm2 save
```

`pm2 save` writes `~/.pm2/dump.pm2`, and that file is what a reboot brings
back. Since 2026-12-04 `./rebuild.sh` runs it after every deploy that passes
its health gate and prints `✓ PM2 settings saved: … written <time>`. Before
that it saved only when it re-registered an app: on 2026-12-04 the file was
four days old and held none of the mail settings. After changing
`/etc/environment` and restarting by hand, run `pm2 save` yourself.

Changing a restart **option** in `ecosystem.config.cjs` (not an environment
value) needs `pm2 delete file-audit-api file-audit-web`, `pm2 start
ecosystem.config.cjs`, `pm2 save`. Always delete by name — other applications
may share this PM2.

## 5. Forge

| Setting | Value |
| --- | --- |
| Deploy script | `cd /home/forge/audit.icjia.app/file-accessibility-audit && ./rebuild.sh` — **check on the server** what the Forge deploy script actually contains |
| Quick deploy (deploy on push) | Expected to be off — deploys are run by hand. **Check on the server.** If it is on, every push to `main` deploys |
| Scheduler | Two jobs. One: `/home/forge/audit.icjia.app/file-accessibility-audit/scripts/backup-db.sh`, user `forge`, nightly (`0 0 * * *`). No output redirect. A second: `…/scripts/check-nginx-config.sh`, user `root`, hourly (`0 * * * *`), no redirect (§ 6.2) |
| nginx | Edited in Forge. Reference copy: `ops/nginx/audit.icjia.app.conf.example` |
| TLS | Let's Encrypt, renewed by Forge |

## 6. nginx

`ops/nginx/audit.icjia.app.conf.example` is a copy of the live configuration,
taken from `sudo nginx -T` on 2026-11-24 and brought up to date on 2026-11-30.
The live file is edited in Forge;
when it changes, update the copy. This site has `access_log off`; its error
log is kept. What must hold:

- `/api/` goes to `127.0.0.1:5103`; everything else to `127.0.0.1:5102`.
- In `location /api/`: `client_max_body_size` at least **60m** and
  `proxy_read_timeout` at least **180s**. Both have broken production when
  smaller, with nothing in the application logs.
- `X-Forwarded-For $proxy_add_x_forwarded_for` on both locations. The API
  trusts exactly one proxy and limits each caller by the address nginx
  appends. Without the header, every visitor shares one limit.
- HSTS.
- **No** `location = /robots.txt` or `location = /favicon.ico` block (Forge's
  default template adds them; they make both files 404).
- In `location /api/` (since 2026-11-30): `limit_conn audit_icjia_app_conn 30;`,
  `limit_conn_status 429;` and `client_body_timeout 30s;`. The zone they name
  is ONE line in a file of its own, because nginx accepts it only outside a
  `server { }` block and Forge's editor edits only the inside of one:

  ```bash
  sudo mkdir -p /etc/nginx/forge-conf/3073957/before
  echo 'limit_conn_zone $binary_remote_addr zone=audit_icjia_app_conn:10m;' \
    | sudo tee /etc/nginx/forge-conf/3073957/before/limit-conn.conf
  sudo nginx -t
  ```

  **Create that file BEFORE saving the `limit_conn` lines in Forge, and remove
  it only AFTER they are gone.** In the other order `nginx -t` fails ("zero
  size shared memory zone") and the next nginx reload fails for every site on
  the machine. On a rebuilt server the folder will not exist: this is a step
  to redo.

- `set_real_ip_from 127.0.0.1;` beside `client_max_body_size 35m;` (since
  2026-11-30). It replaces the server-wide list of trusted proxies for this
  site, whose DNS points straight here. Remove it if the site is ever put
  behind Cloudflare.
- `client_max_body_size 1m;` inside `location /`. The pages take no uploads.
- `proxy_max_temp_file_size 0;` in BOTH `location` blocks (live since
  2026-12-04; `sudo nginx -T | grep -c proxy_max_temp_file_size` prints 2).
  Without it nginx writes any response larger than its memory buffers — a
  saved report is 44 to 580 KB — to a temporary file under `/var/lib/nginx`
  while it sends it. With it, nginx holds only what fits in memory and reads
  the rest from the app as the visitor takes it.

### 6.1 nginx starts itself again (since 2026-12-04)

nginx's own service file has `Restart=no`: if a start fails, it stays stopped.
One file on the server changes that. It is not in this repository and Forge
does not write it, so on a rebuilt server it is a step to redo:

```bash
sudo mkdir -p /etc/systemd/system/nginx.service.d
printf '[Service]\nRestart=on-failure\nRestartSec=5s\n' \
  | sudo tee /etc/systemd/system/nginx.service.d/restart.conf
sudo systemctl daemon-reload
systemctl show nginx -p Restart        # must print Restart=on-failure
```

Why it is there: on 2026-12-04 at 06:33 UTC the nightly security upgrade
replaced OpenSSL and restarted nginx and the DNS resolver in the same command.
nginx looked up a hostname in a `proxy_pass` line of ANOTHER site on this
server, got no answer, and did not start. Every site on the server was
unreachable for 6 h 45 min; both of this application's processes were healthy
throughout, and `./rebuild.sh` could not help. See § 10, "…nothing answers at
the public address".

nginx reads every site on the server as one configuration. A line that cannot
be loaded in any site's file stops all of them.

### 6.2 A check that the configuration still loads (since 2026-12-17)

A line that does not load changes nothing while nginx is running: a reload is
refused and the old copy keeps serving. The outage comes at the next full
restart. On 2026-12-17 two duplicate lines (`resolver`, `resolver_timeout`) in
another site's `/etc/nginx/forge-conf/<id>/site.conf` sat unnoticed for three
hours, then nginx was restarted and every site was down until both lines were
commented out.

`scripts/check-nginx-config.sh` runs `nginx -t` and sends an email when it
fails: once at the first failure, once a day while it lasts, and once when it
passes again. It uses the three `RESEND_API_KEY` / `REPORT_FROM` / `REPORT_TO`
values already in `/etc/environment` (§ 3). The message holds nginx's own
error lines, the host name and the time.

It is a Forge Scheduler job (§ 5) that runs as **root**, because `nginx -t`
reads every site's certificate keys. On a rebuilt server it is a step to redo.
Run as any other user it tests nothing, sends nothing and exits 2. To try it by hand:

```bash
cd /home/forge/audit.icjia.app/file-accessibility-audit
sudo scripts/check-nginx-config.sh --test-mail   # one test message arrives
sudo scripts/check-nginx-config.sh               # "nginx's configuration loads"
```

If no message arrives, the script says which of the three values is missing;
Forge's own notice for a failed job (exit status 1) is then the only alert.

## 7. Monitoring

| What | Where | Notes |
| --- | --- | --- |
| Uptime monitor | An external keyword monitor on `https://audit.icjia.app/status` | Alerts when the word **`degraded`** appears, and when the page does not answer. The account that owns the monitor is outside this repository — **record who holds it** |
| `/status` | Public | Engines, disk, last backup, load. `?format=json` for machines |
| `/healthz` | Public | Liveness of the web app and its view of the API. 503 only when audits cannot run (API, database or qpdf down); other degradation shows on `/status` |
| CI | GitHub Actions | Every push and pull request |

### 7.1 What the monitoring sees, and does not (2026-12-04)

`/status`, `/healthz` and `/api/health` all run INSIDE the application, behind
nginx. None of them can report that nginx is stopped, that the certificate has
expired, that DNS is wrong or that the droplet is off: only a monitor outside
the server can. That monitor is **UptimeRobot** (the maintainer's account),
watching `https://audit.icjia.app/status?format=json` for the word `degraded`
and for no answer at all.

It worked on 2026-12-04: nginx stopped at 06:33 UTC, UptimeRobot reported the
site down, and that alert is how the outage was found. It happened at 00:33
local time and was read in the morning, so the site was unreachable until
13:18 UTC. The alert was not the gap; the hour was. (An earlier version of
this section said nobody was told. That was wrong.)

Optional, and the maintainer's decision, since none of it can be done from
this repository:

- **A louder alert for "no answer"** (a text message or a push notification),
  if a night-time outage should wake someone. Since § 6.1 nginx restarts
  itself, which removes the cause of this one.
- **The certificate needs nothing from a person.** Forge issues it from Let's
  Encrypt and renews it automatically, well before it runs out; this is part
  of Forge's setup for every site on the server, and it already follows Let's
  Encrypt's shorter lifetimes. As a backstop only, the weekly production check
  (`.github/workflows/prod-sentinels.yml`) fails if fewer than 14 days are
  ever left, which would mean a renewal did not happen. A renewal ends by
  reloading nginx, which fails if ANY site's configuration does not load. To
  look at the dates:
  `echo | openssl s_client -connect audit.icjia.app:443 -servername audit.icjia.app 2>/dev/null | openssl x509 -noout -dates`
- **A second, plain monitor on `https://audit.icjia.app/healthz`** (HTTP 200
  expected), so "the page did not answer" does not depend on a keyword.

What the application now reports that it did not (all join `degraded`):
`schema_ahead` — the database is newer than the running code, as after a
rollback. A core engine that is missing is now known within seconds of a
start, not at the first visit to `/status`.

## 8. Building a server from nothing

1. Create the droplet (Ubuntu 24.04) and attach it to Forge. **Turn on
   DigitalOcean backups for it** — nothing in this repository can.
2. Install the software in § 2.
3. Create the Forge site `audit.icjia.app`; clone the repository into
   `/home/forge/audit.icjia.app/file-accessibility-audit`.
4. Add the § 3 variables to `/etc/environment`. Log out and back in.
5. `./rebuild.sh --check`. Fix every ERROR and read every WARNING.
6. Put the database back **before the first start**, if there is one to put
   back: `./scripts/restore-db.sh <snapshot>` (see `docs/database-backups.md`).
   With no snapshot the API starts with an empty database. Before, not after:
   a first start creates a new database and a new report-seal key, and a
   restore under a running API is lost (the script now refuses to do it).
7. First start: `pnpm install --frozen-lockfile && pnpm build`, then § 4
   (`pm2 start ecosystem.config.cjs`, `pm2 save`, `pm2 startup`).
8. nginx (§ 6, and the restart file in § 6.1), TLS, DNS.
9. Add the Scheduler job (§ 5) and run it once by hand.
10. Point the uptime monitor at the new server if the address changed.
11. `./rebuild.sh` once, end to end, so the deploy path itself is known to
    work; then `pnpm prod-sentinels` from a development machine.

A new server is the cheap moment to adopt release directories — see the
proposal in `docs/deploys.md`.

## 9. Deploy, roll back, restore

| Task | Command | Detail |
| --- | --- | --- |
| Preflight | `./rebuild.sh --check` | Changes nothing |
| Deploy | `./rebuild.sh` | `docs/deploys.md` |
| After every deploy | `pnpm prod-sentinels` (from a development machine) | Three uploads with known answers. Each one adds a row to the production activity log |
| Every Monday, automatically | The same check, run by GitHub (`.github/workflows/prod-sentinels.yml`); it can also be started by hand from the Actions tab | A failure emails the repository's owner: the live site gave a different answer from the one that passed CI |
| Roll back the code | Automatic when the health gate fails. By hand: `git reset --hard <commit>`, `pnpm install --frozen-lockfile && pnpm build`, `pm2 restart ecosystem.config.cjs --update-env` | `docs/deploys.md` |
| Restore the database | `pm2 stop file-audit-api`, `./scripts/restore-db.sh <snapshot>`, `pm2 start file-audit-api` | `docs/database-backups.md` |
| Restore the whole server | DigitalOcean → droplet → Backups | `docs/database-backups.md` |

## 10. What to check when…

Start with these three, whatever the symptom:

```bash
pm2 status                       # are both online? is the restart count climbing?
curl -s http://127.0.0.1:5103/api/health
./logs.sh errors                 # today's application errors
```

### …nothing answers at the public address

Signs: the browser says it cannot connect — at once, or after a wait — or
shows a certificate warning; the uptime monitor reports the site down;
`pm2 status` shows both processes online and
`curl http://127.0.0.1:5103/api/health` answers. `./rebuild.sh` prints a box
headed "NO ANSWER FROM https://audit.icjia.app" that says what curl reported
and what state nginx is in.

The application is running. What is not answering is in front of it, and a
rebuild will not change that.

```bash
curl -sS -o /dev/null https://audit.icjia.app/healthz ; echo "curl exit $?"
#   7 = nothing listening   28 = no reply   60 = certificate refused   6 = name not found
systemctl is-active nginx
#   failed / inactive = stopped      activating = systemd keeps retrying and it keeps failing
sudo grep -E '\[(emerg|alert|crit)\]' /var/log/nginx/error.log | tail -5   # why
sudo nginx -t                             # will the configuration load now?
sudo systemctl start nginx && systemctl is-active nginx
```

The reason is in the CURRENT `error.log` until the next nightly rotation, and
the `forge` account cannot read that file: use `sudo`. `error.log.1` is the
day before. (An earlier version of this page pointed at `error.log.1` first
and called it readable without sudo. On the day of a failure it is the wrong
file.)

- curl exit **60**: the certificate. nginx is fine. § 7.1 has the command that
  shows its dates; renew in Forge.
- curl exit **6**: this server could not look the name up. Visitors may be
  unaffected: check from another machine.
- nginx **activating**: since § 6.1 systemd retries a failed start every five
  seconds, for ever. While the configuration does not load, starting it by
  hand changes nothing: `sudo nginx -t` names the line.

- `[emerg] host not found in upstream "…"`: nginx could not look up a hostname
  when it started. If DNS works now (`getent hosts <name>`), starting nginx is
  the whole fix. The line named may be in another site's file.
- `nginx -t` fails on anything else: the file and line it names are the fault.
  Correct that line (in Forge, for a site's own configuration) and start nginx.
- nginx is `active` and still nothing answers: look further out — the
  DigitalOcean firewall (ports 80 and 443), `sudo ufw status`, and the DNS
  record for the site.
- Afterwards, from a checkout: `pnpm prod-sentinels`.
- Check that § 6.1's file is still there (`systemctl show nginx -p Restart`).

### …the disk is full

Signs: `/status` reports `degraded` with low disk (below 10% free); uploads
fail; the nightly backup fails; a deploy stops at the snapshot step.

```bash
df -h /
du -sh ~/.pm2/logs ~/deploy-logs ~/audit.icjia.app/backups \
       ~/audit.icjia.app/file-accessibility-audit/logs \
       ~/audit.icjia.app/file-accessibility-audit/apps/api/data \
       ~/.cache/puppeteer /var/log/nginx 2>/dev/null
```

- `~/.pm2/logs` large: pm2-logrotate is missing or was not saved (§ 4).
- `apps/api/data/*.pre-restore-*`: copies set aside by an earlier restore.
  The nightly backup deletes them once they are older than 5 days; delete
  them sooner once the restore is known to be good.
- `apps/web/node_modules/.cache/rebuild-*`: a parked web build left by an
  interrupted deploy. The next `./rebuild.sh` tidies it.
- Also worth a look: the pnpm store (`pnpm store path`) and `/tmp`. Since
  2026-12-04 the Java tools write inside `/tmp/file-audit-tmp` and are cleaned
  up after every run; before that they left `tmp_pdf_file*.pdf` in `/tmp`
  itself, which the API now deletes at start.
- `~/.cache/puppeteer`: old Chromium builds from earlier puppeteer versions.
  Only the version the current release uses is needed.
- Do **not** delete the newest database snapshot to make room.

### …`pm2 status` says "errored"

PM2 gives up on an app that fails to start ten times in a row
(`max_restarts` in `ecosystem.config.cjs`), and with `exp_backoff_restart_delay`
set those ten tries take about a minute, not the half-minute intervals the
plain `restart_delay` suggests. A fault that lasts a minute — the disk full so
the database cannot open, a port still held, `node_modules` half-installed
during a deploy — therefore leaves the app down after the cause has gone.
Nothing restarts it: it is the same shape as nginx before § 6.1.

```bash
pm2 describe file-audit-api | grep -E 'status|restarts|unstable'
./logs.sh errors
pm2 restart ecosystem.config.cjs --update-env && pm2 save
```

### …the API keeps restarting on memory

Signs: the restart count for `file-audit-api` climbs; audits fail part-way;
`pm2 logs file-audit-api` shows restarts with no error before them.

```bash
pm2 describe file-audit-api | grep -E "restarts|memory|uptime"
pm2 monit
```

- The cap is 768 MB; the API idles near 240 MB. A restart during an audit loses
  that audit, and the visitor sees an error.
- One very large PDF can do it once. Several in a row means either unusual
  traffic (check `./logs.sh` for a batch of large files) or a leak (memory
  that grows while idle).
- PM2 gives up after 10 failed starts and marks the app **errored**. That is
  deliberate: `pm2 logs --lines 80`, fix the cause, then
  `pm2 restart ecosystem.config.cjs --update-env`.
- Raising the cap is a change to `ecosystem.config.cjs` (`API_MAX_MEMORY`) and
  needs the processes re-registered (§ 4). Check `free -m` first: the droplet
  must have the memory.

### …veraPDF or Java is missing

Signs: PDF reports show "PDF/UA-1 machine checks (veraPDF): Did not run";
`/status` shows the veraPDF engine as not ok;
`rebuild.sh` ends with a veraPDF warning.

```bash
java -version
echo "$REMEDIATION_VERAPDF_PATH" && "$REMEDIATION_VERAPDF_PATH" --version
grep -E "^REMEDIATION_" /etc/environment
pm2 env $(pm2 id file-audit-api | tr -d '[] ') | grep REMEDIATION
```

- Works in the shell but not in the app: the running process has an old
  environment. `pm2 restart ecosystem.config.cjs --update-env`, from a shell
  that has the variable.
- Missing after a reboot: the path is not in `/etc/environment` (§ 3).
- Audits themselves keep working without either. Scores do not change: the
  veraPDF result is reported beside the grade, never part of it.

### …Chromium is failing

Signs: `/api/audit-url-page` returns errors; the fleet audit reports failed
page audits; document audits are **not** affected.

```bash
./logs.sh errors | grep -i -E "chrom|puppeteer|browser" | tail -20
ls ~/.cache/puppeteer/chrome/
cd ~/audit.icjia.app/file-accessibility-audit
pnpm --filter api exec puppeteer browsers install chrome
```

- "Could not find Chrome": the download is missing — the last command above.
  This follows a puppeteer upgrade when `pnpm install` skipped its install
  step.
- "error while loading shared libraries": a system library is missing (§ 2.2).
- Timeouts on every page: check memory (`free -m`) — Chromium needs a few
  hundred MB beside the API.

### …one agency says it is being rate-limited

Signs: people in one office see "Too many requests" while others do not.

Why it happens: limits are per caller address, and an office behind one
gateway is one address. The limits (in `audit.config.ts`, `RATE_LIMITS`): 100
requests a minute overall, 500 audits an hour, 10 saved reports an hour.

```bash
./logs.sh errors | grep "rate-limit" | tail -40
# or: grep "rate-limit" ~/.pm2/logs/file-audit-api-error*.log | tail -40
```

Each line names the limiter, the path and the limit. It **never names the
caller** — the service keeps no address on disk, by policy — so the log shows
which limit is being reached, not who reached it.

- `limiter=global` on `/api/health` or other light paths, for everyone at once:
  nginx is not forwarding `X-Forwarded-For` and the whole site shares one
  bucket (§ 6). This is a configuration fault, not traffic.
- `auth=invalid` or `auth=unconfigured`: an automated client is sending a token
  the server does not accept, so it runs at the public limits. Fix the token
  on the client, or set `API_PRIVILEGED_TOKEN` and restart with `--update-env`.
- An office that really does audit hundreds of files an hour: the limits are
  marked SAFE TO CHANGE in `audit.config.ts`. Raising one is a release and a
  deploy, and it raises it for everyone. Limits reset when the API restarts.
- The privileged token is for the fleet audit. Giving it to an office removes
  the host allowlist for them as well — that is the owner's decision, not a
  routine fix.
