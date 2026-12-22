# 台北城市科技大學內部系統存取狀態

AI-written, independent status page for campus services. Built with Next.js App Router, TypeScript, SQLite and a Node.js monitoring worker.

非監測台北城市科技大學校務系統、Moodle、電子郵件與圖書資源的連線狀態，定時自動檢查。結果僅代表本監測站的觀測，不代表所有使用者的連線情況；實際服務狀態請以學校公告為準。

## Use the GitHub Container Registry image

Each push to main publishes the Linux AMD64 image to [GHCR](https://github.com/hpware/tpcu-monitor/pkgs/container/tpcu-monitor). Copy [the configuration template](.env.example) next to [compose.yaml](compose.yaml) as `.env` on first use. Edit it before starting. To pin a release, replace `latest` with `sha-` followed by the full commit hash.

```sh
cp -n .env.example .env
docker compose pull web
docker compose up -d --no-build --wait
```

Both services use the same image. Repeat these two commands to update. Omit TPCU_IMAGE when building locally.


## Deploy with Docker Compose

With Docker Engine and Compose v2 installed, run these commands from the repository root.

```sh
docker compose up -d --build --wait
docker compose ps
```

Open [the status page](http://127.0.0.1:43178). The web container publishes a port on all host interfaces by default. For public access, put an HTTPS reverse proxy on the host and set SITE_URL to the external origin. See [.env.example](.env.example) for all settings. Leave `TPCU_IMAGE` blank when using `--build`.

Use a different TPCU_PORT if 43178 is occupied. Run the same Compose command after changing settings or pulling updates. The worker and web server use one image and share a named volume at `/data`. A fresh volume starts with no local check history. Keep one worker per database and stop any previous worker before switching over.

```sh
docker compose logs --tail=50 web worker
docker compose down
```

Stopping with `down` preserves the named volume. Adding `-v` deletes the database. The web health check reads the current status endpoint. The worker health check verifies that the worker loop has completed a pass within three minutes, whatever the check interval and even when individual services are down.


## Run locally

Use Node 26, pnpm and OpenSSL for the TLS tests. Run one worker and one web process on the same host, from the same directory. Alternatively export the same absolute DATA_DIR in both shells. Persist the SQLite directory across deployments.

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm build
pnpm start -H 127.0.0.1 -p 43178
# In a second terminal
pnpm worker
```

## Administration

Use a **confidential** OpenID Connect client with authorization code flow, PKCE S256, HTTP Basic client authentication and RS256 signing. If discovery advertises only HS256, the monitor verifies the ID token with the client secret instead. Public clients without a secret are no longer supported. Set all four values in the web server environment or the Compose `.env` file.

| Setting | Value |
| --- | --- |
| `SITE_URL` | Public HTTPS origin without a trailing slash |
| `OIDC_ISSUER` | Exact HTTPS issuer from the discovery document, including any path and trailing slash |
| `OIDC_CLIENT_ID` | Client ID assigned by your provider |
| `OIDC_CLIENT_SECRET` | Matching secret, used only by the web server |

For Authentik, select the per-provider issuer mode. Register the exact redirect URI `<SITE_URL>/admin/callback`. Enable the `openid` scope. **Everyone who signs in to this application has full administrator access.** Restrict the application to authorized users in Authentik before enabling login. The monitor does not check group membership. Keep the secret out of Git and browser settings.

Recreate the Compose web container after updating configuration with `docker compose up -d --no-build --force-recreate web`. Missing settings disable admin access while the status page stays public. Sessions last up to an hour and end sooner when the ID token expires. Use 登入 in the footer to sign in, 管理 to open the Traditional Chinese dashboard, and 登出 to sign out. Signed-out visits to /admin redirect to /. Search indexing is off unless SITE_URL is set and ALLOW_INDEXING=true.

* Change 檢查間隔 at the top of the dashboard to check every 1, 3, 5, 10, 15 or 30 minutes. The worker applies it within about 10 seconds without a restart.
* Use 服務管理 → 新增裝置 to add a name, category and public HTTP or HTTPS URL. The worker checks new devices within seconds. Credentials, local addresses and private network destinations are unsupported. URLs are public, so never include tokens. Disable monitoring to stop checks.
* In 服務管理, select the icon beside a category to pick a Lucide icon. Choose a section for each service and use the arrows to order sections and rows. Use the pencil to rename a section or the trash icon to delete it. Choose a destination for any remaining services. Save with 儲存編排. Custom section names appear as entered in every language. 不顯示 hides a row on the public board only. Checks and feeds continue. OpenStatus feed IDs and groups stay stable.
* Disable a service to stop probes and hide it from public results and feeds. Re-enable it to restore it.
* Pin a shutdown (公告停機) or access block (公告封鎖) with a reason and a verified school announcement. The server checks the HTTPS hostname and path. The pin suspends checks until cleared. The [Moodle notice](https://aao.tpcu.edu.tw/p/406-1016-90579,r113.php?Lang=zh-tw) is seeded once.
* Mark a service as 學校已通報 when the school reports a problem. This leaves monitoring running. Optionally paste one tab-separated row with host, IP, Taiwan date and time, action, reason and notice text. All supplied fields become public. Clear the marker when the report no longer applies.

## Checks and feeds

Every 5 minutes by default, the worker checks each enabled address in [the service list](lib/services.ts), skipping services with a pinned shutdown. It checks the login pages, mail, library and other campus sites directly. The school’s IT directory is never fetched to discover services. The IT office homepage (cc.tpcu.edu.tw) has its own availability check.

The public page defaults to 30 Taiwan calendar days. Select 24 hours for hourly details. A day changes color only when more than 1% of its checks failed or had certificate warnings. Exact counts stay in the history table. Hourly bars show every failure. The worker rolls expired minute checks into daily totals. Older data that was previously discarded cannot be reconstructed. Four alternate login addresses are tracked separately for diagnostics. The page shows 未知 after two missed rounds plus a minute, which is 11 minutes at the default interval. If every service fails in the same round, the worker sends one request to `www.gstatic.com`. If that also gets no response, the monitor itself is offline and the round is not recorded.

HTTP checks follow redirects and require a final 2xx within ten seconds. Certificate errors on the configured origin trigger a separate, credential-free diagnostic GET with certificate validation disabled for that request. A successful retry means degraded. This cannot authenticate the responding server or verify sign-in. Mail DNS checks MX records.

OpenStatus-compatible output is built locally. Existing subscribers must use this instance's origin. No historical data is imported.

* /feed/rss and /feed/atom list active notices.
* /feed/json includes monitors, groups and reports.
* /api/status/summary.json, /api/status/current.json and /api/status/incidents.json expose summary, current state and open incidents.
* /api/status returns raw observations including the diagnostic addresses. A degraded sample has up and degraded set to true.

A successful verified check returns the service to normal without a separate recovery notification. The history still shows earlier failures.

## Credits

Howard defined the requirements and reviewed the design. The initial UI was developed with Claude Opus 5.5, HTTP monitoring with Muse Ember 1.1, and the original admin API with DeepSeek V4.1 Flash 1214. English and Vietnamese translations were generated with Gemini 4 Neon via AGY. Later revisions and integration were AI-assisted. The original status page used [OpenStatus](https://github.com/openstatusHQ/openstatus).

## Languages

Share `/zh` for Traditional Chinese, `/en` for English or `/vi` for Vietnamese. Each address takes priority over the saved language. The home page at `/` defaults to Traditional Chinese and remembers your selection for one year. The admin panel always uses Traditional Chinese. Taiwan time applies in all languages. User-entered notices remain in their original language. The OpenStatus-compatible feeds keep their existing language and format.

### Search discovery

Set `SITE_URL` to the public HTTPS origin and `ALLOW_INDEXING=true` to allow indexing. Recreate the web container after changing these settings. The public `/robots.txt` points to `/sitemap.xml`, which lists the three canonical language pages and their alternates. Admin routes are excluded. With indexing off, the sitemap has no entries and crawlers are asked to stay out. Each public page includes localized metadata, links to machine-readable feeds and structured WebPage and ItemList data. This independent monitor makes no claim to represent the school.
