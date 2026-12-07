# Long Tail Hackathon — Seeker Mobile Apps track (Coingecko × Solana Mobile)

Source: https://superteam.fun/earn/listing/long-tail-seeker-mobile-apps-with-coingecko-data
Collected: 2026-12-07

## Key dates

| What | When |
|---|---|
| Hackathon window | 1–15 Dec 2026 |
| **Claim free Coingecko Analyst API key** (form: https://tally.so/r/4arjxO — needs your Superteam Earn profile, so register on Earn first) | **by 12 Dec, 23:59 UTC** |
| **Submission deadline** (submit on the Superteam Earn listing) | **15 Dec, 23:59 UTC** |
| Winners announced | 22 Dec 2026 |
| Free Analyst plan access ends | 31 Dec 2026 |

## The brief

Build a **native Android app for Seeker** that only makes sense on a phone, with **Coingecko market data at its core** and **Solana as the backbone**. Use phone capabilities (camera, NFC, push notifications, location, tap-to-pay, home-screen widgets) to turn prices, liquidity and token data into something people keep on their home screen. Target: "an app we'd want on the Solana dApp Store tomorrow".

Track lens: **does it only make sense on a phone, and does the wallet flow work when a judge installs the APK?**

## Hard requirements

1. **Start from an official template.** Scaffold with `npx solana-mobile@latest create` and pick a template from https://templates.solanamobile.com (MWA comes pre-wired).
2. **Native Android app** — Expo, React Native or Kotlin. **No** wrapped web apps / PWAs / Bubblewrap / Solana Mobile webshell.
3. **Working wallet flow** — connect **and sign** through Mobile Wallet Adapter (MWA) or Seeker Connect.
4. **Coingecko API at the core** — data must drive the product, and be **attributed wherever shown** (see Attribution below). Other APIs are allowed.
5. **No API key in the APK.** Call Coingecko through a small proxy/backend you control. Never commit keys to the repo. A leaked key disqualifies the entry.
6. **Deployed** — works against devnet or mainnet (either is fine).

## Eligibility

- Individuals and teams worldwide (subject to Coingecko's excluded-countries list).
- Must be built during the hackathon (existing projects only with a clearly separate feature built from 1 Dec, described in README).
- **One project, one track.** A mobile app enters this track *or* Consumer Apps, not both.

## What to submit

- [ ] **Public GitHub repo**
- [ ] **Installable APK**, linked from the README (a GitHub Release works)
- [ ] **Demo video ≤ 3 min** (YouTube / Loom / X, public link) showing the wallet flow on a Seeker, Android device, or emulator with Fake Wallet
- [ ] **README** with:
  - setup steps + `.env.example` (no real keys)
  - "How Coingecko API is used" section
  - "How Solana Mobile is used" section
  - 2–4 screenshots or GIFs
- [ ] Coingecko data attributed wherever shown

## Judging criteria

1. **Usefulness** — a real problem for a specific user; would someone use it next week?
2. **Coingecko data at work** — data drives the product and is used well.
3. **Execution** — works end to end; judges install the APK and run connect + sign themselves.
4. **Solana integration** — meaningful use via MWA or Seeker Connect: wallets, payments, programs or onchain data.
5. **Design and demo** — clear mobile UX and a clear 3-minute story.

**Bonus:** Seeker-specific features — **SKR**, **Seeker Genesis Token (SGT)**, and being **ready to submit to the dApp Store**.

## Disqualifiers (not considered for prizes)

- Web apps, PWAs, wrapped web apps of any kind
- Wallet flow doesn't work when judges install the APK
- Claimed integrations not actually in the code
- A template with a new skin and little else
- Slides / mock-ups / concept video without a working build
- Leaked API keys, fabricated results, or one project in multiple tracks

## Prizes (this track)

| Place | USDC | Seekers | Coingecko plan | Total value |
|---|---|---|---|---|
| 1st | $3,000 | 3 | 1-yr Analyst | $6,048 |
| 2nd | $2,000 | 2 | 1-yr Analyst | $4,548 |
| 3rd | $1,250 | 1 | 1-yr Analyst | $3,298 |
| 4th | — | 1 | 6-mo Analyst | $1,274 |
| 5th | — | 1 | 6-mo Analyst | $1,274 |

Winners do KYC with Solana Mobile before payout.

## Example ideas from the listing (prompts, not requirements)

- Price alerts with push notifications + one-tap swap (simple price, onchain token price, top holders)
- Scan-before-you-buy: camera QR / address → liquidity, pool age, mint/freeze authority, holder concentration (token info/security, top holders, top pools, trades)
- Tap to pay with any token over NFC/QR, merchant prices in fiat, settled in USDC (simple price across fiats, onchain prices, pool liquidity)
- Home-screen portfolio widget with PnL (wallet PnL & trades, token prices, OHLCV)
- Tokenized stocks / RWAs in your pocket (RWA endpoints, onchain prices, pool liquidity)

---

## Setup

### 1. Scaffold the mobile app

```bash
npx solana-mobile@latest doctor      # check Android toolchain
npx solana-mobile@latest create      # pick a template
npx solana-mobile@latest emu start   # manage Android emulators
```

Connect and sign with the **Fake Wallet** (https://github.com/solana-mobile/mobile-wallet-adapter/releases) **before writing any feature code**.

Important notes from the Solana Mobile skills README:
- **Expo Go does NOT work** — MWA needs native modules; use a **development build**.
- Android only (iOS builds have no wallet support).
- Current stack is **`@solana/kit` + `@wallet-ui/react-native-kit`** (what `create` scaffolds; patterns follow `expo-kit-minimal`). Legacy `@solana/web3.js` + `@wallet-ui/react-native-web3js` only if you choose it. Don't mix stacks.
- `create` also installs the Solana Foundation `solana-dev` skill into `.agents/skills/solana-dev/`.

### Available templates (templates.solanamobile.com — 14 total)

Native Android–eligible:

| Template | Stack |
|---|---|
| Expo Kit Minimal | Expo, RN, Solana Kit |
| **Expo Kit Wallet** | Expo, RN, Solana Kit, MWA actions, Uniwind |
| Expo Kit Uniwind | Expo, RN, Solana Kit, Uniwind (Tailwind for RN) |
| Expo Kit Anchor | Expo, RN, Solana Kit, Anchor, Uniwind |
| Expo Kit Pinocchio | Expo, RN, Solana Kit, Pinocchio, Uniwind |
| Expo Kit Privy sample | Expo, Privy auth, Solana Kit, Uniwind |
| Cause Pots sample | Expo, RN, Kit, Anchor, Uniwind (multisig savings pots) |
| Expo Web3.js Minimal / Paper / Wallet | Expo, RN, legacy web3.js |
| Kotlin Compose Minimal | Kotlin, Jetpack Compose, MWA, Seeker Connect |

Web-only (NOT eligible for this track): React Kit shadcn/ui, React Kit Privy, TypeScript Kit Minimal.

### MWA basics (`@wallet-ui/react-native-kit`)

- Wrap root in `<MobileWalletProvider cluster={createSolanaDevnet()} identity={{ name, uri, icon }}>`. Set `name` and an **absolute `uri`**; `icon` must be relative to `uri` or a `data:` URI.
- `useMobileWallet()` → `account, connect, disconnect, signIn (SIWS), signMessages, sendTransactions, client`.
- `signMessages` takes bytes (`new TextEncoder().encode(...)`).
- `createSolanaMainnet` requires an explicit RPC url.

### 2. Coingecko API

- Base URL (pro): `https://pro-api.coingecko.com/api/v3`, header `x-cg-pro-api-key: $COINGECKO_API_KEY`
- Solana network id for onchain endpoints: `solana`
- Example: `GET /onchain/simple/networks/solana/token_price/{address}?include_24hr_price_change=true`
- REST + WebSocket available on the Analyst plan.
- Docs: https://docs.coingecko.com · endpoints: https://docs.coingecko.com/reference/endpoint-overview · onchain: https://docs.coingecko.com/docs/querying-onchain-data · SDKs (TS/Python): https://docs.coingecko.com/docs/sdk
- **Builder Kit** (reference builds per track + endpoint tours): https://faint-thicket-5vqq.here.now/ — learn from them, don't reskin them.

### 3. AI tools (Claude Code)

```bash
# Solana Mobile agent skills
npx skills add solana-mobile/solana-mobile-skills -g -y

# Coingecko Agent Skill
npx skills add coingecko/skills -g -y

# Coingecko MCP (live market + onchain data)
claude mcp add --transport http coingecko https://mcp.pro-api.coingecko.com/mcp

# Coingecko Docs MCP
claude mcp add --transport http coingecko-docs https://docs.coingecko.com/mcp

# Optional (from Builder Kit): Solana dev skill + Solana docs MCP
npx skills add https://github.com/solana-foundation/solana-dev-skill
claude mcp add --transport http solana-mcp https://mcp.solana.com/mcp
```

Solana Mobile skills included: `solana-mobile` (scaffolding/emulators/toolchain), `solana-mobile-wallet` (MWA), `seeker-connect`, `seeker-genesis-token` (SGT gating), `seeker-domains` (.skr names), `solana-mobile-publishing` (release APK + dApp Store), `integration-privy`.

## Attribution (Coingecko brand guide)

- Market/price data: "Data provided by Coingecko" / "Price data by Coingecko" / "Source: Coingecko" / "Powered by Coingecko API", or official logo linked to https://www.coingecko.com or https://www.coingecko.com/en/api with "Data powered by" next to it.
- Onchain data: "On-chain data provided by GeckoTerminal" / "Powered by GeckoTerminal" / "Powered by Coingecko API", or GeckoTerminal logo linked to https://www.geckoterminal.com.
- Place it visibly near the data. Use official logos from the Brand Kit, unmodified. Optional UTM: `?utm_source=<project>&utm_medium=referral`.
- Don't imply partnership/endorsement ("partnered with Coingecko", etc.). Don't over-attribute.

## Architecture implication for this repo

```
shop-to-own/
├── mobile/     # Expo app scaffolded via `npx solana-mobile@latest create` (the "frontend")
├── backend/    # Coingecko proxy/API — holds COINGECKO_API_KEY, deployed publicly
├── .env.example files (no real keys) · README.md · .gitignore covering .env
```

The backend is required (not optional): the APK must never contain the Coingecko key.

## Links

- Solana Mobile docs: https://docs.solanamobile.com
- RN/Expo quickstart: https://docs.solanamobile.com/get-started/react-native/quickstart
- Kotlin quickstart: https://docs.solanamobile.com/get-started/kotlin/quickstart
- MWA: https://docs.solanamobile.com/get-started/mobile-wallet-adapter
- Seeker Connect: https://docs.solanamobile.com/solana-mobile-stack/seeker-connect
- dApp Store publishing: https://docs.solanamobile.com/dapp-store/intro
- Attribution guide: https://brand.coingecko.com/resources/attribution-guide
- Help: builders Telegram https://t.me/+uEoXo_kXpe84NjM9 · Solana Mobile Discord https://discord.gg/solanamobile · support@coingecko.com
- Build in public: tag @solanamobile, @coingecko_api, @superteam on X
