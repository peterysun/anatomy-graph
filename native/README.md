# Anatomy Graph for iOS

This Capacitor project uses the local web bundle and has no configured remote server. It is unsigned and has not been compiled or tested in Xcode. The bundle identifier `io.github.peterysun.anatomygraph` is provisional. The icon was scaled from the supplied 512 px web icon. Inspect its edges at 1024 px before submitting artwork.

## Recreate after unzipping
Run from the repository root with Node and Python 3 installed. The archive omits generated dependencies and duplicate web files.

```sh
python3 build/stage.py
cd native
npm ci --ignore-scripts
npx cap sync ios
cd ..
python3 HANDOFF/tests/native_resources.py
cd native
npx cap open ios
```

## Owner steps before distribution
1. Install a compatible full Xcode release and iOS simulator using the [Capacitor iOS setup guide](https://capacitorjs.com/docs/ios). Open the App target, review the bundle identifier in both Xcode and capacitor.config.json and set the signing team using your developer account. No account has been created or charged.
2. Test the cold launch with networking disabled. Verify that the web view reads the compressed body assets, opens all optional volumes and retains the deck after restart. Test pencil taps, scroll and pinch gestures, orientation, local file import, JSON downloads and Anki export on hardware. Confirm external citations open correctly. A working browser download does not guarantee a working native download.
3. Review the app-level PrivacyInfo.xcprivacy and all SDK manifests against the final signed archive. The draft declares no tracking or developer collection and no app-level required-reason APIs. Confirm with Xcode’s privacy report and the [Apple privacy manifest documentation](https://developer.apple.com/documentation/bundleresources/privacy-manifest-files). Review data safety, user-facing disclosures, medical content, image attribution and share-alike requirements before distribution.
4. Resolve outstanding clinical review and device issues, then create the App Store Connect record, archive and validate the release target. Test through TestFlight before submitting for review. Supply the final icon, screenshots, support and privacy URLs and educational-use description.
