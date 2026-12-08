# Deploying the API to Dokploy

The Shop to Own API (`/server`) runs as one Docker container on the Dokploy server at
`hosting.cmsa.ng`. It holds the CoinGecko key; the Android app only knows the public HTTPS URL.

## 0. Before you start

- The GitHub repo is public and contains `server/Dockerfile`.
- Pick the domain, for example `shoptoown-api.<your-domain>`, and create a DNS **A record** pointing
  at the Dokploy server's IP. Wait until `dig +short <domain>` returns that IP.

## 1. Create the application

1. Dokploy dashboard → **Projects** → *Create Project* → name it `shop-to-own`.
2. Inside the project → **Create Service → Application** → name `api`.
3. **General → Provider: GitHub** (or *Git* with the public repo URL
   `https://github.com/Ivylegend/shop-to-own.git`), branch `main`.
4. **Build Type: Dockerfile**
   - Docker File: `Dockerfile`
   - Docker Context Path: `server`
   - Build Path (if shown): `/server`
5. Save.

## 2. Environment variables (Dokploy only, never the repo)

Application → **Environment** tab, paste and fill in:

```
COINGECKO_API_KEY=<your CoinGecko Analyst key>
PORT=8787
SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
JUPITER_BASE_URL=https://lite-api.jup.ag/swap/v1
LOG_LEVEL=info
```

Optional: a private Solana RPC URL (Helius, Triton, QuickNode) in `SOLANA_RPC_URL` makes holdings and
simulation more reliable than the public endpoint. It stays server-side.

Save. Dokploy injects these at runtime; they are not baked into the image.

## 3. Domain and HTTPS

Current deployment: project **Shop to Own**, application `api`, Git provider (public repo URL, branch `main`,
build path `/server`, Dockerfile), generated domain
`http://shop-to-own-api-tejgdx-d94437-189-105-50-11.sslip.io` on port 8787. `sslip.io` domains are HTTP only.
Auto-deploy needs the Deployments tab's webhook URL added in GitHub; until then, click **Deploy** after a push.

To move to HTTPS: add an A record for a subdomain pointing at the Dokploy server, add it as below, set the new
`https://` URL in `app/.env`, and rebuild the APK.

Application → **Domains** → *Add Domain*:

- Host: the domain from step 0
- Path: `/`
- Container Port: `8787`
- HTTPS: **on**, Certificate: **Let's Encrypt**

Save. Traefik requests the certificate on first request; it can take a minute.

## 4. Deploy and auto-deploy

1. Click **Deploy**. Watch **Deployments → Logs** until the container is healthy
   (the image has a `HEALTHCHECK` on `/health`).
2. Application → **General → Auto Deploy: on**. With the GitHub provider, pushes to `main` redeploy.
   With the plain Git provider, copy the **Webhook URL** from the Deployments tab and add it in
   GitHub → repo → Settings → Webhooks (content type `application/json`, push events).

## 5. Verify

```bash
curl -s https://<domain>/health
```

```bash
curl -s https://<domain>/v1/company/coca-cola | head -c 400
```

Expected: `{"status":"ok",...}` and a JSON body that starts with `{"data":{"market":{"rwaId":"coca-cola"`.

Then send the URL back so it can be set as `EXPO_PUBLIC_API_URL` for the release APK.

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| Container restarts, log says `Invalid server configuration: COINGECKO_API_KEY` | Env var missing or misspelled in Dokploy |
| `502` from every data route | Upstream unreachable from the server, or the CoinGecko key revoked. `/health` still answers |
| Certificate error | DNS not pointing at the server yet; redeploy the domain after DNS resolves |
| `429` responses | The API rate-limits each client IP to 120 requests per minute |
