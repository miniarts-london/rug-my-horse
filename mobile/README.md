# Horse rug

Tells you which rug your horse needs tonight, from the average temperature overnight. This is the iPhone and Android version of `../index.html`.

All commands below run in this folder. After a fresh copy, run `npm install` first.

## Where things are

- `App.tsx`: the main screen
- `src/rug.ts`: how the rug is chosen, and the default limits and night hours
- `src/weather.ts`: the Open-Meteo weather service
- `src/components/`: the horse drawing, hour bars, rug guide and settings
- `app.json`: app name, icon and permissions

`ios/` and `android/` are generated. Change `app.json` instead, then run `npx expo prebuild --clean`.

## Check changes

    npm test
    npm run typecheck

## Try it in a simulator

    npm run ios
    npm run android

Android commands need these two settings in the same Terminal window:

    export ANDROID_HOME=~/Library/Android/sdk
    export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"

## Install on an Android phone

    npx expo prebuild --platform android
    cd android
    ./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a

Send `android/app/build/outputs/apk/release/app-release.apk` to the phone and open it. Android warns about apps from outside the Play Store; allow it to continue. The file works on 64-bit phones, which covers nearly all recent ones.

This file is signed with a shared test key, which is fine between friends. Google Play needs a private key, and moving to one means uninstalling this version first.

## Build in Expo's cloud

This needs a free Expo account, and doesn't use this Mac's disk or memory. Run it in this folder, not the main one:

    npx eas-cli@latest build --platform android --profile preview

It gives a link to an APK. Use `--profile production` for the version Google Play needs.

Cloud builds are signed with a private key that Expo keeps, so a phone won't update from the APK built on this Mac to a cloud one, or back. Uninstall first, or stick to one kind.

## Install on an iPhone

1. Run `npx expo prebuild --platform ios`, then open `ios/Horserug.xcworkspace` in Xcode.
2. In Xcode's settings, under Accounts, sign in with an Apple ID. A free one works.
3. Select the Horserug project, open Signing & Capabilities and choose your team. If Xcode says the identifier is taken, change `bundleIdentifier` in `app.json` and repeat step 1.
4. Connect the iPhone by cable, and turn on Developer Mode when the phone asks.
5. In Product > Scheme > Edit Scheme, set Run to Release so the app works away from this Mac.
6. Choose the iPhone at the top of the window and press Run.

With a free Apple ID the app stops opening after 7 days; repeat step 6 to renew it. Sending it to an iPhone without a cable needs a paid Apple Developer account and TestFlight.
