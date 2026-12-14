# Shop to Own

**Scan something you bought. Own a slice of the company that made it.**

Shop to Own is a native Android app for the Solana Seeker. Point the camera at a barcode on a can of Coke, a bag
of Lay's or a jar of Nutella. The app works out which public company makes it and shows that company's tokenized
stock on Solana, with live price, a 30-day chart, how much money is pooled for trading, and what you would actually
own. You can then buy a slice from $1 with your own wallet, and sell it back in the app whenever you like. If the
company is private or its token is barely
traded, the app says so plainly and offers the closest companies you can buy instead. You never hit a dead end.

**Verified live:** a $1 purchase of Apple (AAPLX) was made from an Android phone with Solflare, confirmed on
mainnet, and the ownership signature verified by the server.

It only makes sense on a phone: the camera is the input, and the wallet is in your pocket.

Built for the Long Tail hackathon (CoinGecko × Superteam), Seeker Mobile Apps track.

| Scan | Company | Token | Review |
| --- | --- | --- | --- |
| ![Scan screen](docs/screenshots/scan.png) | ![Company screen](docs/screenshots/company.png) | ![Token screen](docs/screenshots/asset.png) | ![Review screen](docs/screenshots/review.png) |

Screenshots are from the release build on a Pixel 9 Pro emulator, with live data on 7 December 2026.

## Try it

### Install the APK

1. Download `shop-to-own.apk` from the [latest release](https://github.com/Ivylegend/shop-to-own/releases/latest).
2. On the phone, allow installs from your browser or file manager, then open the APK.
3. Open Shop to Own and allow the camera.

No barcode to hand? Tap **Try a demo product** on the scan screen. Each entry is a real barcode, looked up live
exactly as if you had scanned it. The list and what each shows are in [docs/demo-barcodes.md](docs/demo-barcodes.md).

### Test the wallet flow with Fake Wallet (emulator or any Android phone)

1. Install Solana Mobile's Fake Wallet: download `fakewallet-v*.apk` from
   [solana-mobile/mobile-wallet-adapter releases](https://github.com/solana-mobile/mobile-wallet-adapter/releases)
   and install it (`adb install fakewallet.apk` on an emulator).
2. In Shop to Own, tap **Wallet**, then **Connect wallet**. Fake Wallet opens; tap **Authorize**.
3. Tap **Sign to confirm**. Fake Wallet asks you to sign a message; tap **Authorize**. The server checks the
   Ed25519 signature and the screen shows **Ownership: Confirmed by signature**.
4. Scan or pick a demo product, go to the token and tap **Buy a slice**. Choose an amount, tick the region
   check and tap **Review purchase**. The server builds a real Jupiter swap for your wallet and simulates it on
   mainnet. A Fake Wallet address holds no funds, so you will see **Simulated only: this purchase would not go
   through**, with the reason. Nothing is signed or sent in that case.

With a funded wallet you can also sell: **Wallet** shows each holding with a **Sell** button. Choose a quarter,
half or all, receive USDC or SOL, check the live quote and the mainnet simulation, then approve in your wallet.

On a Seeker the same steps use the built-in Seed Vault wallet through Seeker Connect. With a funded wallet the
simulation passes, **Sign and buy** is enabled, the wallet signs and sends, and the app follows the transaction
until it is confirmed.

## How the CoinGecko API is used

CoinGecko data drives every decision the app makes about a company: whether it is tokenized, on which chain,
which Solana version to offer, and whether there is enough liquidity to buy it. The app never calls CoinGecko
directly. Every call goes through the server in `/server`, which holds the API key, caches responses and limits
its own request rate.

| CoinGecko endpoint (Pro API) | What it powers in the app |
| --- | --- |
| `GET /rwas/list?asset_type=stock` | Index of tokenized stocks. Used to check that each company in `brands.json` is a real RWA entry (`npm run verify:brands`) and to build search. |
| `GET /rwas/{id}?tokens=true&tokenized_market_data=true` | Company screen: every tokenized version of a stock, its issuer and chain, and the Solana mint addresses. Decides between "tradable", "on Solana but not traded" and "not on Solana". |
| `GET /onchain/simple/networks/solana/token_price/{mints}` with 24 h change and reserves | Live price and pooled liquidity for each Solana version. A version is only offered for purchase above $5,000 of pooled liquidity. Also prices wallet holdings. |
| `GET /coins/{id}/market_chart?days=30` | 30-day price chart on the token screen. |
| `GET /rwas/{id}/market_chart?days=30` | Fallback chart when a token has no coin chart. |
| `GET /onchain/networks/solana/tokens/{mint}/pools` | "How easy it is to trade": the largest pools, by DEX, with their liquidity. |
| `GET /onchain/networks/solana/tokens/{mint}` | Token decimals, needed to turn a dollar amount into a precise swap amount. |
| `GET /onchain/simple/networks/solana/token_price/{SKR, SOL}` | Converts a dollar amount into SKR or SOL when the buyer pays with either, and values a sale received in SOL. |

Attribution is shown directly under the data it credits on every screen: "Data provided by CoinGecko" for market
data and "On-chain data provided by GeckoTerminal" for pool data, each linking to CoinGecko or GeckoTerminal.
Every API response also carries `attribution` and `fetchedAt`, so the app can show where a figure came from and
how old it is.

Server limits: prices and pools are cached for 60 seconds, charts for 5 minutes, lists and metadata for
10 minutes. Identical requests in flight are merged, and a token bucket keeps outgoing calls at 300 per minute,
below the plan's 500.

## How Solana Mobile is used

- **Scaffolded with `npx solana-mobile@latest create`**, using the `expo-kit-minimal` template, then rebuilt
  into this app. Native Expo and React Native, no WebView.
- **Seeker Connect over Mobile Wallet Adapter** (`@solana-mobile/seeker-connect-react-native`) for connect,
  message signing and transaction signing. On a Seeker it opens the built-in wallet; on other phones, any MWA
  wallet. The session is restored on the next launch.
- **Wallet ownership check:** the server issues a one-time message with a random nonce. The wallet signs it with
  `signMessages`, and the server verifies the Ed25519 signature against the address. Each message can be used once
  and expires after 5 minutes.
- **Real purchases:** the server asks Jupiter for a swap transaction for the user's wallet and simulates it on
  mainnet. Only a successful simulation enables **Sign and buy**, which hands the transaction to the wallet through
  `signAndSendTransactions`. The wallet signs and submits; the app polls the signature until it is confirmed and then shows **You own a slice**.
- **Selling in the app:** each holding has a **Sell** button. The server reads the exact on-chain balance, asks
  Jupiter for a route back to USDC or SOL and simulates the sale on mainnet before the wallet sees it.
- **Fresh at signing:** a buy or sell transaction older than 20 seconds is rebuilt and simulated again before it is
  handed to the wallet, so an expired blockhash never reaches the user.
- **Seeker Genesis Token:** after the ownership signature is verified, the server checks that same address for a
  Seeker Genesis Token with Solana Mobile's `@solana-mobile/skr-genesis-token` and the app shows a **Seeker owner**
  badge. A failed lookup is reported as unknown, never as "not a Seeker".
- **SKR:** buyers can pay with SKR (`SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3`) as well as USDC and SOL; Jupiter
  routes SKR to the share in one transaction.
- **.skr names:** the wallet screen shows the owner's `.skr` name beside the address, resolved on mainnet with
  `@solana-mobile/skr-domain` (primary name preferred).
- **Mainnet.** Tokenized stocks and their liquidity only exist on mainnet, so the app uses `mainnet-beta`. All
  reads go through a read-only RPC proxy on the server (a fixed allow-list of methods; sending is refused).
- **Camera** with `expo-camera` reads EAN-8, EAN-13, UPC-A and UPC-E. The GS1 check digit is verified so misreads
  are ignored.

## What is real and what is simulated

| Part | Status |
| --- | --- |
| Barcode lookup (Open Food Facts) | Real, live |
| Brand to company matching | Real, from a hand-curated list of 44 brands (`server/data/brands.json`). The list only maps brand to company and CoinGecko id; tokenization and liquidity always come live from CoinGecko. |
| Prices, charts, liquidity, pools | Real, live from CoinGecko |
| Quotes and swap transactions | Real, from Jupiter on mainnet |
| Simulation before signing | Real `simulateTransaction` on mainnet. A failed simulation is labelled "Simulated only" and the purchase cannot proceed. |
| Wallet connect and message signature | Real, verified on the server |
| Signing and sending a purchase | Real, verified end to end on mainnet: a $1 AAPLX purchase from an Android phone with Solflare, confirmed on chain and visible in Solflare. Fake Wallet addresses hold no funds, so with Fake Wallet you see the honest "Simulated only" result instead. |
| Selling | Real: live Jupiter quote and a mainnet simulation for the wallet's exact balance, then signed in the wallet. Quote and transaction building verified against mainnet holders. |
| Seeker Genesis Token check, .skr names, paying with SKR | Real, using Solana Mobile's packages and the verified SKR mint. |
| "What you would actually own" text | Written by hand per issuer, summarising the issuer's published terms, with a link to them |

The app never shows a success it did not see on chain.

## Data limits

- Open Food Facts is strongest for food and drink. Many household, cosmetic and electronic products are missing.
  The app then offers search by name.
- Brand matching covers 44 brands. Unknown brands are not guessed: the app asks the user to search instead.
- CoinGecko does not publish the underlying share price next to the tokenized prices, so the token screen compares
  a version with the average of other tokenized versions, not with the stock market. The app says this on screen.
- Many tokenized stocks exist on Solana with almost no liquidity. Those are shown, but not offered for purchase.
- Tokenized stocks are not available to US persons and residents of some other countries. The app asks the user
  to confirm eligibility before every purchase and links the issuer's terms.

## Build from source

Requirements: Node 22, JDK 17, Android SDK with an emulator image (Pixel, arm64 on Apple silicon), and a
CoinGecko API key on a paid plan (the RWA endpoints need one).

### Server

```bash
cd server
cp .env.example .env        # then set COINGECKO_API_KEY in .env
npm install
npm run dev                 # http://localhost:8787
npm test
npm run verify:brands       # checks every brand's CoinGecko id and Solana liquidity
```

### App

```bash
cd app
cp .env.example .env        # EXPO_PUBLIC_API_URL=http://localhost:8787 for local work
npm install
adb reverse tcp:8787 tcp:8787
npx expo run:android        # builds and installs the development build, then starts Metro
```

Install Fake Wallet on the emulator to test the wallet flow (see above).

### Release APK

1. Create a keystore once, outside the repository:

   ```bash
   keytool -genkeypair -v -keystore ~/keys/shop-to-own.keystore -alias shoptoown -keyalg RSA -keysize 2048 -validity 10000
   ```

2. Create `app/keystore.properties` (git-ignored, never commit it). The config plugin
   `app/plugins/with-release-signing.js` reads it during the build:

   ```properties
   storeFile=/absolute/path/to/shop-to-own.keystore
   storePassword=...
   keyAlias=shoptoown
   keyPassword=...
   ```

3. Set `EXPO_PUBLIC_API_URL` in `app/.env` to the deployed server, then run `npx expo prebuild --platform android`
   and:

   ```bash
   cd app/android && ./gradlew assembleRelease
   ```

   The APK is written to `app/android/app/build/outputs/apk/release/app-release.apk`. Without
   `keystore.properties` the build falls back to the debug key; never publish such an APK.

   If the URL is plain `http://` (the published build uses Dokploy's generated `sslip.io` domain, which has no
   certificate), the config plugin `app/plugins/with-cleartext-api-host.js` allows HTTP to that one host only;
   every other host stays HTTPS-only. Moving the API to an HTTPS domain removes the exception automatically.

   Keep the keystore and its passwords backed up. The dApp Store only accepts updates signed with the same key.

Publishing to the Solana dApp Store is described in [docs/DAPP-STORE.md](docs/DAPP-STORE.md); the privacy policy for
the listing is [docs/PRIVACY.md](docs/PRIVACY.md).

### Deploy the server

The server ships as a Docker image (`server/Dockerfile`: multi-stage, non-root, health check on `/health`). Steps
for Dokploy, including environment variables and verification with curl, are in
[docs/DEPLOY-DOKPLOY.md](docs/DEPLOY-DOKPLOY.md). The CoinGecko key is set only in the host's environment
settings, never in the repository or the app.

## Repository

```
app/      Expo (React Native) Android app
server/   Fastify API: CoinGecko, Open Food Facts, Jupiter and Solana RPC behind one small surface
docs/     Architecture, demo script, demo barcodes, deployment, dApp Store notes, screenshots
```

How the parts fit together: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Three-minute demo script:
[docs/DEMO.md](docs/DEMO.md).

## Built during the hackathon

Everything in this repository was written during the hackathon, starting 7 December 2026. The app was
scaffolded from the Solana Mobile `expo-kit-minimal` template; the template's example screens were removed and
replaced. The commit history shows the full progression.

## Attribution

- Market and on-chain data: [CoinGecko](https://www.coingecko.com/en/api) and
  [GeckoTerminal](https://www.geckoterminal.com). This project is not affiliated with or endorsed by CoinGecko.
- Product data: [Open Food Facts](https://world.openfoodfacts.org), available under the Open Database License.
- Swap routes: [Jupiter](https://jup.ag).
- Typefaces: Instrument Serif and DM Sans (SIL Open Font License). Icons: Lucide (ISC).

Nothing in this app is financial advice. Tokenized stocks carry issuer, custody and liquidity risks on top of the
risks of the underlying share.

## Licence

MIT. See [LICENSE](LICENSE).
