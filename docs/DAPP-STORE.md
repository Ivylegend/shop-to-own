# Publishing to the Solana dApp Store

The hackathon does not require a dApp Store listing. This is what it takes, and what is already in place.

## Ready

- Native Android app (Expo, React Native), no WebView.
- Release APK built with `./gradlew assembleRelease` (the store rejects `.aab`).
- Release signing from `app/keystore.properties` through `app/plugins/with-release-signing.js`. The keystore
  lives outside the repository; `keystore.properties` and `*.keystore` are git-ignored.
- Package name `xyz.shoptoown.app`, `versionCode` 2, `versionName` 0.2.0 (in `app/app.json`).
- Privacy policy written: [PRIVACY.md](PRIVACY.md) (link its GitHub URL in the listing).
- Only the camera permission is requested. Audio, overlay and storage permissions are blocked.
- Typographic launcher icon (adaptive, with a monochrome layer) and splash screen.
- Mainnet only. No API keys in the APK: the app talks only to the Shop to Own server.

## Before the first listing (done by the publisher, not in this repo)

1. **Publisher keypair.** Generate it yourself and keep it out of the repository and out of any recorded
   terminal:

   ```bash
   solana-keygen new --silent --outfile ~/.config/solana/publisher.json
   ```

   Back the file up. It controls the App NFT; losing it means re-listing under a new identity.
2. **Register** at https://publish.solanamobile.com with a wallet that holds that keypair. Fund it first (the
   portal quotes the amount, roughly 0.2 SOL). Fill in the listing and make sure the **App NFT is minted** and
   a wallet authority exists.
3. **Listing assets:** a 512 × 512 icon (`app/assets/images/icon.png` scaled down), a 1200 × 600 banner, and at
   least four phone screenshots (start from `docs/screenshots/`, retaken from the release build so the Expo
   development menu does not appear).
4. **Policies:** the privacy policy URL, https://github.com/Ivylegend/shop-to-own/blob/main/docs/PRIVACY.md. The app stores only the purchase history and verification flag on the
   device; the server logs request paths with wallet addresses redacted and keeps no user data.
5. **API key:** Dashboard > Settings > API keys, then set `DAPP_STORE_API_KEY` from a secrets manager.

## Each release

```bash
cd app
# bump versionCode and version in app.json first
npx expo prebuild --platform android --no-install
(cd android && ./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a)
APK=android/app/build/outputs/apk/release/app-release.apk
"$ANDROID_HOME"/build-tools/<version>/apksigner verify --print-certs "$APK"   # must not say CN=Android Debug
npx @solana-mobile/dapp-store-cli@latest --apk-file "$APK" --keypair ~/.config/solana/publisher.json --whats-new "..."
```

Seeker devices are arm64, so an arm64-only build is fine for the store and much smaller. The APK attached to
the GitHub release is built for all ABIs so it also installs on x86_64 emulators.

## Content notes for review

Tokenized stocks are regulated products and are not offered to US persons and residents of some other
countries. The app shows the issuer's restriction, links the issuer's terms, and requires the user to confirm
eligibility before every purchase. It does not give advice and says so.
