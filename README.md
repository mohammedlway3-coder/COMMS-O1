# COMMS-O1

Hybrid phone/tablet messenger prototype for a private group (2–10 users).

## Android Studio
Open the `android/` directory as a project in Android Studio. Let Gradle sync, then run the app on an Android emulator or connected device. This is a source project intended to be run from the IDE; no APK is supplied here. Requires Android Studio with Android SDK 35 and compatible JDK/Gradle tooling.

The Android WebView loads the UI from `android/app/src/main/assets/web/`. If you edit the main UI under `web/`, copy those files into the asset directory as well.

## Networking
WebRTC data channels attempt direct peer communication over the internet. The signaling server in `server/` exchanges connection negotiation only. It must be hosted publicly behind TLS and configured in the app as a `wss://` URL. STUN is currently configured in the client; reliable connectivity on restrictive networks often requires a properly operated TURN relay, which is not included.

## Run signaling service
In `server/`: `npm install`, then `npm start`. For internet deployment, put it behind a TLS reverse proxy or use secure hosting. `docker-compose.yml` is a deployment template.

## Tests
From `server/`, run `npm test`. The Node integration tests check rendezvous joining, signal forwarding and malformed invitation rejection.

## Security status
Experimental, not suitable for sensitive communication. The signaling room token is a bearer secret. Peer identity verification, audited end-to-end encryption, reliable relay configuration, persistence, and file transfer are not complete. The mesh is intended only for a very small group.
