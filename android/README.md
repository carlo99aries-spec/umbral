# Umbral for Android

This is the native Android client for Umbral, built with Kotlin and Jetpack Compose. The Next.js
application remains the backend and the web client.

## Requirements

- JDK 17 and Android SDK Platform 35 with Build Tools 35.0.0
- Android Studio is optional for command-line builds, but recommended for editing and emulator use
- The Umbral Next.js server running locally or a deployed HTTPS server

Open this `android/` directory in Android Studio and let Gradle sync, or build from PowerShell:

```powershell
.\gradlew.bat :app:assembleDebug
```

The debug APK is written to `app\build\outputs\apk\debug\app-debug.apk`. The default API URL targets
the Android emulator's host bridge (`http://10.0.2.2:3000/`).

To point the emulator to another server, pass a Gradle property:

```text
-PUMBRAL_API_BASE_URL=https://your-umbral-host/
```

For a physical phone, use the computer's reachable LAN address during local development, or use
HTTPS. Debug builds allow HTTP for local development; release builds require HTTPS.

Sign in with an Umbral account. For local demo accounts, run the existing seed script from the
repository root; the demo password is `umbral-demo`.

## Current scope

- Cookie-based sign-in with the session protected by the Android Keystore
- Feed with author, post image, location, comments, and rating summaries
- Text posts and location posts, including one-time Android location permission and place confirmation
- 1–5 star ratings for posts and places, plus comments
- NFC phone-to-phone interaction codes: the person being rated explicitly activates sharing; the code is single-use and expires after 24 hours
- Sign-out

The app communicates with `/api/v1/mobile/` and the shared authenticated OpenStreetMap endpoints.
New Android capabilities should be added to the versioned API and the Compose client without
removing the existing web experience. Media upload/playback, profile editing and the remaining
web features are not yet available in the Android client.

NFC is declared as an optional device feature; Android does not show a runtime permission prompt
for it. Phone-to-phone NFC requires both Umbral apps to be open, NFC enabled, and the sharing phone
to support Host Card Emulation. The interaction code is activated only after the account owner
presses the explicit share button, then removed from the active NFC service after it is read or the
screen is closed.
