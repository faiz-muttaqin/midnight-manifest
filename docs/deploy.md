# Deploy Midnight Manifest

This guide covers the production host: Ubuntu 26.04 x86_64 with Node.js and npm installed system-wide, nginx on ports 80 and 443, and the repository cloned to `/root/projects/midnight-manifest`. The game server listens on `127.0.0.1:2567`. nginx terminates TLS and proxies to it.

Replace `GAME_HOST` with the public hostname everywhere it appears, for example `midnight-manifest.example.com`. The hostname is not decided yet.

| File | Purpose |
| --- | --- |
| `deploy/deploy.sh` | Deploys a git ref on the server, with automatic rollback |
| `deploy/midnight-manifest.service` | systemd unit |
| `deploy/nginx-midnight-manifest.conf.example` | nginx site template |
| `.env.example` | Runtime settings. Copy it to `.env` on the server. |

## Current production host

The live game is **https://midnight-manifest.fzm.app** and **https://midnight-manifest.faizmuttaqin.com** on `vps-faiz`. Both names serve the same process.

- DNS is proxied by Cloudflare. Cloudflare terminates public TLS and connects to the origin on port 443 with the hostname as SNI.
- nginx sites: `/etc/nginx/sites-enabled/midnight-manifest.faizmuttaqin.com.conf` and `/etc/nginx/sites-enabled/midnight-manifest.fzm.app.conf`, identical apart from `server_name`. Port 80 serves ACME challenges from `/var/www/letsencrypt` and redirects everything else to HTTPS. Port 443 proxies to `127.0.0.1:2567` with WebSocket upgrades through the shared `$connection_upgrade` map in `/etc/nginx/conf.d/dvi-websocket-map.conf`.
- TLS: the site includes the shared snippet `/etc/nginx/snippets/midnight-manifest-tls.conf` (IPv4 and IPv6 `listen 443 ssl` plus the certificate), the same pattern as the other sites on the host. The certificate is Let's Encrypt (ECDSA, webroot) at `/etc/letsencrypt/live/midnight-manifest.faizmuttaqin.com/` and covers both names. To add a hostname, add its site file, then rerun certbot with `--cert-name midnight-manifest.faizmuttaqin.com --expand` and every `-d` name. Renewal runs on certbot's timer and the `reload-nginx` deploy hook reloads nginx.
- A new or moved DNS zone takes time to settle. When `fzm.app` moved to Cloudflare nameservers, some resolvers kept the old Hostinger (`dns-parking.com`) answers for up to three hours and connected straight to the server, and devices that looked up the name before the record existed cached "no such host" for up to 30 minutes. Because the certificate covers the name, both routes work once the lookup succeeds. On macOS, `sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder` clears the local cache.
- Certificates differ by domain. `faizmuttaqin.com` sites use per-site Let's Encrypt certificates (webroot). `fzm.app` sites share a self-signed `*.fzm.app` certificate in `/etc/nginx/ssl/fzm.app.{crt,key}` (valid to 2036) through the snippet `/etc/nginx/snippets/fzm-app-tls.conf`, which also carries the TLS settings below. This needs every `fzm.app` record proxied (orange cloud) and the zone's Cloudflare SSL/TLS mode set to "Full"; "Full (strict)" would reject it. There is no DNS API token on the host.
- New `fzm.app` site: `sed 's/__APP__/myapp/g; s/__PORT__/3000/g' /etc/nginx/templates/fzm-app-site.conf.example > /etc/nginx/sites-enabled/myapp.fzm.app.conf`, then `nginx -t && systemctl reload nginx`, then add the proxied DNS record. No certificate step.
- `midnight-manifest.fzm.app` still uses the Let's Encrypt certificate until resolvers drop the old Hostinger nameservers (1.1.1.1 cached them until about 2026-12-10 12:00 UTC), because visitors reaching the server directly would see a warning with the self-signed one. After that, regenerate its site file from the template with `__PORT__` set to 2567.
- Keep `ssl_prefer_server_ciphers off` in the site. With it on, OpenSSL 3.5 answers Cloudflare with a HelloRetryRequest for `X25519MLKEM768`, Cloudflare's retried ClientHello is rejected with alert 47, and visitors see Cloudflare error 525.
- Listen on IPv6 as well as IPv4. The host's catch-all 443 server rejects unknown names, so a site without `listen [::]:443` fails any IPv6 origin connection.
- `.env` sets `MIN_PLAYERS=4`, the product minimum. For a quick two-tab test, set it to 2 and run `systemctl restart midnight-manifest`, then set it back. Planned bots will fill empty seats instead ([bots plan](bots.md)).

## Prerequisites

- Node.js 22.12 or newer, and npm. The host has Node.js 24.19 and npm 11.
- The repository cloned to `/root/projects/midnight-manifest`, with `origin` pointing at the GitHub repository.
- Root access. The other services on this host run as root, and the unit is installed under `/etc/systemd/system`.
- A DNS A record for `GAME_HOST` pointing at this server. Add an AAAA record if the host has a public IPv6 address.
- certbot installed (`apt install certbot`) for a Let's Encrypt certificate for `GAME_HOST`.
- Ports 80 and 443 open to the internet. Keep port 2567 closed: the game binds to `127.0.0.1` only.

## First-time setup

1. Clone the repository and create the settings file.

   ```sh
   cd /root/projects
   git clone https://github.com/faiz-muttaqin/midnight-manifest.git midnight-manifest
   cd midnight-manifest
   cp .env.example .env
   ```

   Keep `HOST=127.0.0.1`. The deploy script sets `BUILD_ID` for you.

2. Run the first deployment. It installs dependencies, runs the checks, tests and build, installs the systemd unit, and starts the service.

   ```sh
   ./deploy/deploy.sh
   ```

3. Start the service at boot and check it locally.

   ```sh
   systemctl enable midnight-manifest
   curl -fsS http://127.0.0.1:2567/health
   ```

   The expected response is `{"status":"ok"}`.

4. Create the certificate directory for the ACME challenge, then install the nginx site.

   ```sh
   mkdir -p /var/www/html
   GAME_HOST=midnight-manifest.example.com
   sed "s/GAME_HOST/${GAME_HOST}/g" deploy/nginx-midnight-manifest.conf.example \
     > /etc/nginx/sites-enabled/${GAME_HOST}.conf
   ```

   The 443 block refers to a certificate that does not exist yet, so `nginx -t` fails at this point. Before step 5, comment out the 443 `server` block and keep the `map` block and the port 80 block.

5. Issue the certificate, then restore the full site.

   ```sh
   nginx -t && systemctl reload nginx
   certbot certonly --webroot -w /var/www/html -d "${GAME_HOST}"
   sed "s/GAME_HOST/${GAME_HOST}/g" deploy/nginx-midnight-manifest.conf.example \
     > /etc/nginx/sites-enabled/${GAME_HOST}.conf
   nginx -t && systemctl reload nginx
   ```

   Certbot's timer renews the certificate. Test renewal with `certbot renew --dry-run`.

6. Check the public endpoint.

   ```sh
   curl -fsS https://GAME_HOST/health
   ```

The `map` block at the top of the site file defines `$mm_connection_upgrade` for WebSocket upgrades. It must sit in the `http` context. Ubuntu's default `/etc/nginx/nginx.conf` includes `sites-enabled/*` inside `http`, so it works there. On any other layout, move the `map` block to `/etc/nginx/conf.d/midnight-manifest-map.conf`.

## Routine deploy

Run these on the server, from the repository directory:

```sh
./deploy/deploy.sh                                  # origin/main
./deploy/deploy.sh origin/feat/alpha-deliverable    # a remote branch
./deploy/deploy.sh 0b6222a05f86                     # a commit
```

The script:

1. Stops if tracked files have local changes on the server.
2. Records the current commit as the previous commit, then runs `git fetch --prune origin`.
3. Checks out the ref in detached HEAD mode.
4. Runs `npm ci`, `npm run check`, `npm test` and `npm run build`.
5. Writes the short commit SHA to `BUILD_ID` in `.env`. Other lines are kept.
6. Installs the systemd unit only if it differs from `deploy/midnight-manifest.service`, then restarts the service.
7. Polls `http://127.0.0.1:2567/health` for up to 30 seconds.
8. Prints the deployed SHA, the previous SHA and the health response.

Options:

- `--no-test` skips `npm test`. Use it only for a commit that already passed the tests.
- `--dry-run` prints the plan without fetching, changing or restarting anything.

A second deployment cannot start while one is running.

Requests made while the build runs can fail for a few seconds. A restart ends every match in progress (see limits).

## Rollback

Each deployment prints the previous SHA. To return to it:

```sh
./deploy/deploy.sh <previous-sha>
```

The rollback runs the same steps, including tests unless you pass `--no-test`.

If a deployment fails after the checkout, the script does this automatically. It restores the previous commit, rebuilds it, restarts the service, checks the health endpoint and exits with status 1. If the rollback's health check also fails, the script exits with status 2 and prints the commands to investigate on the host. Do not assume the service is healthy in that case.

## Verification checklist

Run this after each deployment and before inviting players.

- [ ] `curl -fsS https://GAME_HOST/health` returns `{"status":"ok"}`.
- [ ] Open `https://GAME_HOST` in two separate browsers, or a browser and a private window.
- [ ] In the first browser, create a room.
- [ ] In the second browser, open the invite link and join the room.
- [ ] In the second browser's developer tools (Network tab), find the WebSocket request. Its status is `101 Switching Protocols`. A `200`, `400` or `502` response means the upgrade is not reaching the server. Check the `Upgrade` and `Connection` headers in the nginx site.
- [ ] Run a short session with `MIN_PLAYERS=2` if you need to test starting a room with two players. Set it back to `4` afterwards.
- [ ] `journalctl -u midnight-manifest -n 50` shows no errors.

## Logs

```sh
systemctl status midnight-manifest
journalctl -u midnight-manifest -f
journalctl -u midnight-manifest --since "1 hour ago"
```

nginx writes to `/var/log/nginx/access.log` and `/var/log/nginx/error.log`. Requests to `/health` are not written to the access log.

## Telemetry files and retention

Telemetry is off unless `TELEMETRY_DIR` is set in `.env`. When it is set, the server appends anonymous events as JSON Lines to `events-YYYY-MM-DD.jsonl` in that directory, one file per UTC day, mode 0600 in a directory created with mode 0700. The events carry no names, session IDs, IP addresses, positions, join codes or free text (see [playtesting](playtesting.md#port-shift-playtest)). Turning it on for the live site is an owner decision (DEC-019). The service reads `.env` when it starts, so restart it when `/health` shows `"rooms":0`.

**Where the files live on the production host.** `/var/lib/midnight-manifest/telemetry`, owned by root (the service runs as root) with mode 0750. It is outside the repository and is not served by nginx. Telemetry was switched on there on 2026-12-09 (build `3577c50`, DEC-019). `.env` has `TELEMETRY_DIR=/var/lib/midnight-manifest/telemetry`. The service unit uses `ProtectSystem=full`, which leaves `/var` and `/root` writable.

**Retention: a rolling 7 days (DEC-020).** Raw files are kept for 7 days and no longer. `deploy/prune-telemetry.sh` deletes `events-YYYY-MM-DD.jsonl` files whose file-name date is more than 7 days before today (UTC). It goes by the name, never by modification time. With today 2026-12-10, `events-2026-12-02.jsonl` is removed and `events-2026-12-03.jsonl` is kept. It never touches other files, symbolic links, directories or other names, does nothing when `TELEMETRY_DIR` is unset, and logs how many files it removed. A daily systemd timer runs it at 00:10 UTC (`deploy/midnight-manifest-prune.timer`, with `deploy/midnight-manifest-prune.service`, which reads `TELEMETRY_DIR` from `.env`). Longer-lived aggregates come from `experiments/playtest-report.mts --aggregate`, which writes counts and statistics only.

Install the timer together with turning telemetry on, then run the script once by hand. On day one it must remove nothing:

```sh
cd /root/projects/midnight-manifest
install -m 0644 deploy/midnight-manifest-prune.service deploy/midnight-manifest-prune.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now midnight-manifest-prune.timer
systemctl list-timers midnight-manifest-prune.timer
systemctl start midnight-manifest-prune.service   # one run by hand, with TELEMETRY_DIR from .env
journalctl -u midnight-manifest-prune --since today   # expect: removed 0 file(s)
```

`deploy.sh` does not install the timer. To check a date without deleting anything, use `--dry-run` and `--today YYYY-MM-DD`.

**Delete by hand.** Remove one day with `rm "$TELEMETRY_DIR/events-2026-12-02.jsonl"`, or everything with `rm "$TELEMETRY_DIR"/events-*.jsonl`. To stop recording, empty `TELEMETRY_DIR` in `.env` and restart the service when `"rooms":0`. Existing files stay until they are pruned or deleted.

## Limits

- Rooms and matches are held in memory. A restart or deployment ends every match in progress and clears all rooms. Players must create a new room.
- `MAX_ROOMS` caps the rooms in one process. Set it from load-test results. The alpha targets in [engineering notes](engineering.md#deployment-and-verification) need measurement on this host.
- `MIN_PLAYERS` sets how many players a room needs to start. Use `2` only for test sessions. The service reads `.env` when it starts, so run `systemctl restart midnight-manifest` after changing it.
- The service runs as one process on one host. There is no horizontal scaling and no shared state between processes.
- `/health` returns `{"status":"ok","build":"<short sha>","uptimeS":...,"rooms":...,"maxRooms":...}`. `deploy.sh` and the verification steps read the build and the room count from it. Check `"rooms":0` before any restart or deploy.
- `deploy.sh` never changes nginx. If no nginx site proxies to port 2567, the script prints a reminder.
- Do not edit files on the server. `deploy.sh` refuses to deploy when tracked files have local changes.
