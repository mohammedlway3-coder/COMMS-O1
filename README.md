# COMMS-O1

Experimental browser-based peer-to-peer messaging prototype.

## Run
Open `index.html` in a modern browser. Some browsers restrict WebRTC from local file URLs; if needed, serve the folder using a simple local HTTP server.

## Connect
1. Person A clicks **Create invite** and shares the generated code.
2. Person B pastes the invite code and clicks **Join invite**, then sends their reply code back.
3. Person A pastes the reply code into the join/finish field and clicks **Finish connection**.
4. Chat and files transfer over a direct WebRTC data channel.

## Prototype limitations
- Manual signaling (copy/paste codes); no automatic discovery or signaling infrastructure.
- STUN only; connectivity may fail behind restrictive NAT/firewalls. No TURN relay.
- Files limited to 10 MB.
- Not audited for security; do not use for sensitive communications.
- Prototype, not a production decentralized messaging network.