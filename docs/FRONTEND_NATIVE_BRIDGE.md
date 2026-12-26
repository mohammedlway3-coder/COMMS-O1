# Frontend and native bridge contract

## Canonical frontend

The canonical browser client is `web/`. Android bundles a mirrored copy in `android/app/src/main/assets/web/`. Update the canonical source first, then synchronize all three files:

- `index.html`
- `app.js`
- `styles.css`

The root-level `index.html` and `COMMS-O1.html` are legacy prototypes and are intentionally preserved.

## Optional bridge

The Android wrapper injects `CommsNative` into the bundled WebView. The browser prototype does not have this object. Frontend code must therefore use feature detection and retain its browser fallback.

Current methods:

- `CommsNative.getPlatformInfo(): string`
- `CommsNative.getIntegrationStatus(): string`

Both return JSON strings. Callers should parse defensively and handle missing methods or malformed responses. The bridge exposes no asynchronous callbacks and no mutating operations at this stage.

## Security boundary

The bridge must remain narrow. Never pass Firebase ID/refresh tokens, service credentials, TURN secrets, or unrestricted authorization material into JavaScript. Never add arbitrary URL loading, arbitrary intent launching, generic filesystem access, or generic native method dispatch.

The WebView is intended to load only packaged local assets. External navigation is blocked. Keep remote content out of the bridge-enabled WebView. If future requirements need remote content, use a separate WebView without the JavaScript interface or a carefully verified origin allowlist.

## Planned extensions

Microphone capture, notifications, media file selection, secure host account state and scoped authorization may be added only after their native permission and threat models are specified. They are not part of the current bridge.
