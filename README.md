##Mohammed:okay dokinallnIncare is that now you also have access to COMMS-O1... bruh my fingers hurt... but it is close to perfection... it even uses free servers from CloudFlare and turnix to work internationally... and yes this is private... also here is the code to join the testing group chat to see if COMMS-O1 works:
FkP7qZWJjkUzc3PiplSNBiJaEwloBWLagyNGxJmQuuzmVHP9jQG0A8sjmyfJGATiUAK5QJZzibFNPwypRYKjPZ0CEEz7c7lx3DIbQd5SsHBbwF8aB7DOp6R4a4w6ABcI
## SORRY I TYPED HERE, JUST SO YOU KNOW I AM IN, AND IS THIS PRIVATE?

# COMMS-O1

Experimental tablet/phone source project for a private 2–10-person circle.

## Run on tablet with an Android IDE
Open/import the `android/` folder as a Gradle Android project in an Android IDE that supports Gradle and Kotlin (for example Android Studio or a compatible tablet IDE). Allow Gradle sync, then run the app on a device/emulator. This is source-code project execution, not a prebuilt APK. The app embeds the web UI in a WebView.

## Browser preview
Open `web/index.html` from a browser. The signaling URL must be configured as `wss://` in the UI. Browser file:// clipboard features may be limited.

## Networking
WebRTC data-channel mesh plus signaling service. Server in `server/` exchanges connection negotiation only. Deploy behind TLS/WSS and configure TURN for difficult network paths. The signaling service is not deployed here. Direct connections and multi-device group mesh have not been end-to-end tested. Message/file encryption, file transfers, persistence and identity verification are not implemented. **Do not use this prototype for sensitive communications.**

## Tests
Run `./tests/run.sh` from repository root in a Linux/macOS shell with Node.js and a C++ compiler installed. The smoke tests check syntax, expected client/server wiring, asset presence, and native payload-bound validation. These are not full networking tests.

## Android project
`android/` is a Gradle/Kotlin source project. A Gradle wrapper is not currently included; use an IDE-installed Gradle or add wrapper files through the IDE.
