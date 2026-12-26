# Android companion application

## Identity

- Android application ID / Kotlin namespace: `org.comms.o1`
- Rustite ecosystem component identity: `dev.rustite.comms-o1`
- These identifiers serve different systems and must not be substituted for one another.
- Current Android version: `0.2.0` (`versionCode 2`).

## Architecture

The Android app is a Kotlin Activity hosting the canonical web client from `web/` in a local WebView. The browser prototype remains independently runnable from `web/index.html`. Android copies are kept under `android/app/src/main/assets/web/`; `web/` is the source of truth.

The WebView loads only the bundled local entry point. Navigation away from the bundled `file:///android_asset/web/` origin is blocked. JavaScript and DOM storage remain enabled because the current client needs them. File-origin access to other local files and universal file-origin access are disabled. Cleartext HTTP is disabled at the application level; the prototype's signaling configuration requires `wss://`.

## JavaScript-to-Kotlin bridge contract

The bridge is registered as `window.CommsNative` and intentionally exposes only read-only metadata:

| Method | Return | Purpose |
| --- | --- | --- |
| `getPlatformInfo()` | JSON string | Platform, Android API, app package, component identity |
| `getIntegrationStatus()` | JSON string | Explicit status of host integration, account handoff and native messaging |

Example platform response:

```json
{
  "platform": "android",
  "applicationId": "org.comms.o1",
  "androidApi": 35,
  "componentId": "dev.rustite.comms-o1"
}
```

Example integration status:

```json
{
  "hostIntegration": "not-connected",
  "accountHandoff": "not-implemented",
  "nativeMessaging": "not-implemented"
}
```

Both methods are synchronous `@JavascriptInterface` methods. The browser build must not depend on the bridge; feature-detect it with `window.CommsNative`. The bridge is not an authentication API and must not be expanded to return Firebase tokens, refresh tokens, secrets, arbitrary file paths, unrestricted intents, or generic network access.

### Future host integration

Rustite and COMMS-O1 must agree on a versioned, least-privilege host contract before adding account methods. The future design should use a short-lived, single-use, component-scoped authorization handoff verified by trusted host/backend code. The handoff mechanism, scopes, expiry, replay protection, account-switch behavior and revocation semantics remain undecided. No Firebase authentication SDK or exchange is implemented here.

## Permissions

Current manifest requests only:

- `android.permission.INTERNET`: required for the existing secure WebSocket signaling and WebRTC network connectivity.

No microphone, camera, contacts, storage, notification or location permission is requested. Add each only alongside an implemented feature, user-facing rationale, runtime permission flow where applicable, and documented data handling. Voice messages are not implemented in this Android app yet.

## Dependencies and toolchain

- Android Gradle Plugin: 8.7.3
- Kotlin Android Gradle plugin: 2.0.21
- Android compile SDK: 35
- Android target SDK: 35
- Minimum SDK: 23
- Java/Kotlin bytecode target: 17
- AndroidX libraries: none added by this preparation change
- Firebase libraries: none added to COMMS-O1

The repository currently has no Gradle Wrapper scripts/JAR. The project can be imported into Android Studio, or built in CI using a compatible installed Gradle 8.x distribution. A checked-in Gradle Wrapper is still recommended for reproducible local builds.

## Build

From a machine with JDK 17, Android SDK platform 35 and a compatible Gradle 8.x installation:

```sh
gradle -p android assembleDebug
```

The debug APK is expected at:

```
android/app/build/outputs/apk/debug/app-debug.apk
```

This is a build instruction, not a claim that a build was executed in this change. No APK has been published. Release signing must be configured through protected CI secrets or a local secure keystore; never commit keystores or passwords. Do not distribute a release until package signing, versioning, install/upgrade behavior, network tests and security review are complete.

## Current limitations

- Kotlin wrapper still hosts the existing web networking prototype; it does not implement native peer transport.
- The native bridge is metadata-only.
- Firebase account handoff, messaging persistence, push notifications, voice recording and media upload/download are not implemented.
- The modular client currently uses a public STUN server and has no integrated TURN credential refresh. Connectivity on restrictive networks is not guaranteed.
- The HTML prototype and Android app remain experimental, not production-secure.
