# If the maintainer is unavailable

This page is for someone who has been asked to keep
<https://audit.icjia.app> running while its maintainer is away. You do not
need to know the code. You need to be able to sign in to the server and type
the commands shown here.

Everything here is a short version of `docs/runbook.md`. When this page and
the runbook disagree, the runbook is right.

## The short version

- **The site needs nothing from you while it is working.** It does not need
  daily attention, and it grades documents the same way whether or not anyone
  touches it.
- **Your job is only to bring it back if it stops.** That is nearly always one
  of the four cases below.
- **Do not deploy new code, and do not change how documents are graded.**
  Those wait for the maintainer.

## Before the maintainer leaves

Make sure you have each of these, and try each one once. Keep the sign-in
details somewhere private, never in this repository: it is public.

| You need | What it is for |
| --- | --- |
| SSH access to the server as the user `forge` | Every command on this page |
| A sign-in to Laravel Forge | Seeing the server, its sites and its scheduled jobs |
| A sign-in to DigitalOcean | Restoring the whole server from a backup, if it is lost |
| Access to the uptime monitor (UptimeRobot) | It is what tells you the site is down |
| The mailbox that receives the server's alert emails | The hourly nginx check writes there |
| Read access to the GitHub repository | These documents, and the weekly check's result |

Once you are signed in to the server, go to the application's folder. Every
command below is run from there:

```bash
cd /home/forge/audit.icjia.app/file-accessibility-audit
```

## How you will hear that something is wrong

- **The uptime monitor reports the site down**, or reports the word
  `degraded`.
- **An email with the subject "ACTION NEEDED: nginx's configuration does not
  load"** arrives. The site is still up at that moment, but it will not come
  back after its next restart. See case 2.
- **GitHub emails that the Monday check failed.** The live site gave a wrong
  answer on a document with a known grade. See "When to stop and wait".
- **Someone tells you** an upload failed or a page will not open.

## First, look at the status page

Open <https://audit.icjia.app/status> in a browser.

| What you see | What it means | Go to |
| --- | --- | --- |
| "All systems normal" | The site is working. If one person has a problem, it is probably their file or their network | Nothing to do |
| The page does not open at all | The web server in front of the application has stopped, or the server is off | Case 1 |
| The page opens and says `degraded` | The site works, but one part beside it does not. The page names the part | Case 3 |
| The page opens but uploads fail | The application has stopped or is restarting | Case 4 |

## Case 1: nothing answers at the public address

This has happened twice. Both times the application was fine and the web
server in front of it, nginx, had stopped. The server runs other websites
too, and all of them share one nginx: a faulty line in any site's settings
stops every site.

```bash
systemctl is-active nginx        # "active" is good; "failed" or "activating" is not
sudo nginx -t                    # tests the settings and names the faulty file and line
```

- **If `nginx -t` says "test is successful"**, start nginx:

  ```bash
  sudo systemctl start nginx && systemctl is-active nginx
  ```

- **If `nginx -t` names a file and a line**, that line is the fault. The file
  may belong to another website on the server, not this one. Make a copy of
  the file, put a `#` at the start of the named line, and test again:

  ```bash
  sudo cp /path/it/named /root/site.conf.backup
  sudo nano /path/it/named          # put # at the start of the line it named, save
  sudo nginx -t                     # repeat until it says "test is successful"
  sudo systemctl start nginx && systemctl is-active nginx
  ```

  It may name a second line after the first is fixed. Write down which lines
  you changed, so the maintainer can put them right properly.

- **If nginx is "active" and the site still does not open**, the server itself
  may be off or unreachable. Look at the server in DigitalOcean. If it is
  gone, see "If the whole server is lost".

Do not run `./rebuild.sh` to fix this. It rebuilds the application, which is
not the part that stopped.

More detail: `docs/runbook.md` § 10, "nothing answers at the public address".

## Case 2: the "ACTION NEEDED" email about nginx

The site is still working. The email means the fault from case 1 is already
in a settings file, and the site will go down the next time nginx restarts.
The email quotes the file and the line.

Fix it the same way as case 1: copy the file, put `#` at the start of the
named line, and run `sudo nginx -t` until it passes. Do not restart nginx;
there is no need. A second email arrives when the check passes again.

## Case 3: the status page says `degraded`

The page says which part. Uploads and grading still work.

| It names | What to do |
| --- | --- |
| The backup is overdue | Run it once by hand: `scripts/backup-db.sh`. If it fails, read its last lines; a full disk is the usual cause |
| The disk is almost full | `df -h /` shows how full. `docs/runbook.md` § 10, "the disk is full", lists what is safe to delete. **Never delete the newest database snapshot** |
| veraPDF, Java or Chromium | One extra check is unavailable. The main grading still works. Leave it for the maintainer unless it lasts more than a few days |
| Anything else | Leave it for the maintainer, and tell them what the page said |

## Case 4: the page opens but uploads fail

```bash
pm2 status
```

Two lines matter: `file-audit-api` and `file-audit-web`. Both should say
`online`.

- **If either says `errored` or `stopped`**, restart both and save the list:

  ```bash
  pm2 restart ecosystem.config.cjs --update-env && pm2 save
  pm2 status
  ```

- **If both say `online` but the number in the ↺ column keeps rising**, the
  application is starting and failing. Look at why:

  ```bash
  ./logs.sh errors
  ```

  A full disk is the most common cause (case 3). If the reason is not clear,
  see "When to stop and wait".

- **After the server has been restarted**, both applications come back by
  themselves. If they have not: `pm2 resurrect`.

Other lines in `pm2 status` belong to other websites. Leave them alone.

## If the whole server is lost

DigitalOcean keeps backups of the whole server.

1. In DigitalOcean, open the server, choose **Backups**, and restore the
   newest one.
2. If that made a new server, its address is different. The site's DNS record
   has to point at the new address.
3. Sign in and run `pm2 status`. Both applications should be `online`.
4. Open <https://audit.icjia.app/status>.

The full steps are in `docs/database-backups.md`, "The server is gone".

## What can wait

None of these need you:

- **Feedback emails** from the site's "Report an issue" and "Request a
  feature" forms. Keep them for the maintainer.
- **Security notices from GitHub** about the software the site is built on.
- **The site's certificate.** Forge renews it automatically.
- **New versions.** The site does not update itself, and pushing code to
  GitHub does not change the live site.
- **A document someone believes was graded wrongly.** Note the file name and
  what they expected, and pass it on.

## When to stop and wait

Stop, change nothing more, and leave a note for the maintainer if:

- the fix would mean deleting the database, a backup, or anything under
  `apps/api/data/`;
- the Monday check says the live site graded a known document wrongly. The
  site is up, and nothing on this page can correct a grade;
- you have tried the case that fits and it did not work;
- a command asks for something this page does not mention.

A site that is down for a day does less harm than a database that is lost.
Uploaded documents are never stored, so an outage loses no one's files. What
the database holds is the reports people chose to save and the count of
documents checked.

## What to write down

For anything you change, note the time, the command, the file and line if
there was one, and what the screen said. That note is the most useful thing
you can hand back.
