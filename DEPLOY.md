# Deploying MyStash

MyStash is one small Docker container (web app and API together) plus one SQLite database file. Anything that can run a Docker container **with a persistent disk** can host it. This guide covers three ways:

| Option | Good for | You need |
|---|---|---|
| **A. Fly.io** | Reachable from anywhere (phone on 4G, school), little upkeep | A Fly.io account and its `fly` command-line tool |
| **B. Your own machine** (Raspberry Pi, home server, NAS, VPS) | Free if you already have one; data stays at home | Docker on that machine |
| **C. Railway or similar** | Point-and-click setup from GitHub | An account there and a GitHub repo |

Whichever you pick, do the **"Before you start"** steps first.

> ⚠️ **Run exactly one copy of the app.** SQLite is a single file on one disk, so don't scale to several instances/machines.

---

## Before you start

### 1. Choose passwords

| Setting | Required? | What it does |
|---|---|---|
| `PARENT_PASSWORD` | **Yes** (the app refuses to start without it) | Full access: tasks, payouts, currency, backups. At least 6 characters. |
| `CHILD_PASSWORD` | No | Kid mode: can only tap tasks done and undo. At least 4 characters, different from the parent one. Leave it out to use one shared password. |
| `SESSION_SECRET` | No | Signs the login cookie. If you leave it out, one is created and stored in the database, which is fine. |
| `DEFAULT_CURRENCY` | No | Starting currency, `DKK` unless you change it. A parent can change it in the app at any time. |

Logins last 180 days per device. **Changing a password logs out everyone who used it.**

### 2. Put the code in one folder

Unzip the project. All commands below are run from the project folder (the one containing `Dockerfile`).

### 3. 🔑 Important: old API keys

The original project zip contained a file `backend/.env` with around 35 API keys (OpenAI, Anthropic, Google, and others) put there by the Vibecode platform. **None of that is in the new project, and MyStash doesn't need any of them.** If those keys are yours, or the zip has been shared or uploaded anywhere, revoke/rotate them at each provider. Don't put that `.env` file into Git.

---

## A. Fly.io

1. **Install the tool and log in** (see fly.io/docs for your system):
   ```bash
   curl -L https://fly.io/install.sh | sh     # macOS/Linux; Windows: see Fly's docs
   fly auth login
   ```

2. **Name your app.** Open `fly.toml` and change `app = "mystash-CHANGE-ME"` to something unique, e.g. `mystash-hansen`. The region is set to `arn` (Stockholm, the closest to Denmark); change it if you live elsewhere (`fly platform regions` lists them).

3. **Create the app and its disk** (1 GB is far more than enough):
   ```bash
   fly apps create mystash-hansen
   fly volumes create mystash_data --region arn --size 1
   ```

4. **Set the passwords** (stored encrypted by Fly, never in the code):
   ```bash
   fly secrets set PARENT_PASSWORD='a-long-parent-password' CHILD_PASSWORD='kid-password'
   ```

5. **Deploy:**
   ```bash
   fly deploy
   fly scale count 1      # make sure exactly one machine runs
   ```
   When it finishes, open `https://mystash-hansen.fly.dev` and log in.

6. **Updates later:** change the code and run `fly deploy` again. Your data stays on the volume.

Notes:
- `fly.toml` lets the machine stop when nobody uses the app and start again on the next visit, which keeps cost down. The first page load after a quiet period takes a few seconds longer.
- Fly takes daily snapshots of volumes; you can list them with `fly volumes snapshots list <volume-id>`. Also see "Backups" below.
- Using your own domain: `fly certs add stash.yourdomain.dk`, then follow the DNS instructions it prints.

---

## B. Your own machine with Docker

Works on a Raspberry Pi 4/5 (64-bit OS), a home server, a NAS with Docker, or a rented VPS.

1. **Copy the project folder to the machine** and go into it.

2. **Create the settings file:**
   ```bash
   cp .env.example .env
   nano .env            # set PARENT_PASSWORD (and CHILD_PASSWORD if you want)
   ```

3. **Create the data folder** (the app runs as user 1000 inside the container):
   ```bash
   mkdir -p data && sudo chown -R 1000:1000 data
   ```

4. **Start it:**
   ```bash
   docker compose up -d --build
   ```
   Open `http://<machine-ip>:3000` from any device on your home network.

5. **Updates later:** replace the code, then `docker compose up -d --build`. The `data/` folder is kept.

### Reaching it from outside your home (HTTPS)

Pick one:

- **Own domain + Caddy (included).** Point a domain (e.g. `stash.yourdomain.dk`) at your public IP, forward ports 80 and 443 on your router to the machine, put the domain in `Caddyfile`, then run
  `docker compose --profile https up -d`. Caddy gets the HTTPS certificate automatically.
- **No open ports:** use a tunnel such as Tailscale (only your family's devices can reach it) or Cloudflare Tunnel, pointed at `http://localhost:3000`.

Don't expose plain `http://` port 3000 to the internet: passwords would travel unencrypted.

---

## C. Railway (or Render, Coolify, etc.)

These build straight from the `Dockerfile` in a GitHub repo.

1. Push the project to a **private** GitHub repo (the included `.gitignore` keeps `.env` and databases out).
2. Create a new project from that repo. The platform finds the `Dockerfile`.
3. **Add a volume / persistent disk mounted at `/data`.** Without it, all data is wiped on every deploy.
4. Add the variables `PARENT_PASSWORD` (and optionally `CHILD_PASSWORD`).
   **On Railway, also add `RAILWAY_RUN_UID=0`**: Railway mounts volumes as root, and without this the app can't write its database. (`railway.json` in the project already sets the Dockerfile build, the `/health` check and a single instance.)
5. The app listens on port **3000** (or whatever the platform puts in `PORT`). The health check path is `/health`.
6. Keep it at **one instance**.

---

## Bring over your existing data

The new version uses the same database tables, so the old file `backend/prisma/dev.db` from the original zip works as-is. Do this **once, before you start using the new deployment**:

- **Own machine (B):** stop the app, copy the file, start again:
  ```bash
  docker compose down
  cp /path/to/old/backend/prisma/dev.db data/mystash.db
  sudo chown 1000:1000 data/mystash.db
  docker compose up -d
  ```
- **Fly.io (A):** after the first deploy:
  ```bash
  fly ssh sftp shell
  » put /path/to/old/backend/prisma/dev.db /data/mystash.db
  » (Ctrl+D to leave)
  fly apps restart mystash-hansen
  ```
  If `put` complains that the file exists, first run `fly ssh console -C "rm /data/mystash.db /data/mystash.db-wal /data/mystash.db-shm"`.
- **Railway etc. (C):** use the platform's volume file browser or shell to place the file at `/data/mystash.db`, then restart.

Old tasks, payouts and unpaid taps all come along. The currency starts as DKK; pick another in the app if needed.

---

## Backups

The whole app state is the database file. Three easy ways to keep a copy:

1. **In the app:** Menu (☰) → *Download backup* gives a JSON file with all tasks, taps and payouts (parent only).
2. **Database copy while running:**
   ```bash
   docker compose exec mystash bun run backup          # own machine → data/backups/
   fly ssh console -C "sh -c 'cd /app/server && DATABASE_PATH=/data/mystash.db bun run backup'"   # Fly.io → /data/backups/
   ```
3. **Own machine:** back up the `data/` folder with whatever you already use.

To restore, stop the app, replace `mystash.db` with the backup, and start it again.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Container stops with "PARENT_PASSWORD must be set" | Add the variable (`.env`, `fly secrets set`, or the platform's settings). |
| "Wrong password" even though it's right | Check for spaces/quotes in `.env`. After 10 wrong tries the login is locked for 15 minutes for that device's address. |
| Everyone got logged out | A password (or `SESSION_SECRET`) changed. That's expected. |
| Data gone after a redeploy | No persistent disk at `/data`. Add a volume (Fly) or disk (Railway/Render) mounted at `/data`. |
| `permission denied` on `/data` (own machine) | `sudo chown -R 1000:1000 data` |
| Login doesn't stick when using plain `http://` over the internet | Use HTTPS (see option B's HTTPS section). On your home network, plain http works. |
| Check that it's alive | Open `/health`; it should say `{"status":"ok"}`. Logs: `docker compose logs -f` or `fly logs`. |

## Adding it to a phone's home screen

Open the site on the phone, then **iPhone:** Share → *Add to Home Screen*; **Android/Chrome:** ⋮ → *Add to Home screen* / *Install app*. It opens full-screen like an app, with the MyStash coin icon. Log in once with the child password on the kid's phone and the parent password on yours.
