# COMMS-O1

Hybrid mobile-first messaging prototype for a private circle of 2–10 people.

## Architecture
- **HTML/CSS** responsive phone/tablet UI in `web/`.
- **JavaScript** UI behavior and bridge calls.
- **Kotlin / Android WebView** mobile shell and JavaScript bridge.
- **C++** portable native core for future networking and message handling.

## Invitation UX prototype
- Create a circle with a name and generate a 128-character alphanumeric invitation token using browser cryptographic randomness.
- Copy the code for sharing.
- Paste and validate a code in the join flow.
- This is only a UI/token-generation prototype. Tokens are not yet connected to discovery, signaling, peer authentication or networking. Do not share real sensitive information or rely on it for security.

## Current state
This is an architecture/UI scaffold, not a functioning decentralized messenger. UI messages are local; the native bridge is a placeholder. Peer discovery, transport, file transfer, persistence and end-to-end encryption are not yet implemented. Do not use for sensitive communications.

## Roadmap
1. Android WebView shell and asset loading.
2. Integrate vetted WebRTC libraries for direct peer connectivity, including relay fallback.
3. Add authenticated peer discovery/invites suitable for the small group.
4. Use audited cryptographic library primitives for end-to-end encryption; never custom cryptography.
5. Chunked, resumable file transfers with consent, limits and integrity verification.

Preview `web/index.html` in a browser. Android packaging/build setup remains to be completed.