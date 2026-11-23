# COMMS-O1 internet peer-network prototype

## Internet connectivity model
Peers connect over WebRTC data channels. The rendezvous service exchanges connection negotiation messages only; it does not relay chat payloads. The service must be reachable from the internet and exposed behind TLS as a `wss://` endpoint. WebRTC ICE uses STUN to attempt direct paths. **Some networks require TURN relay servers**; configure trusted TURN credentials and URLs in the client ICE configuration for reliable connectivity. Without TURN, some users may not connect.

## Rendezvous service
`server/signaling.js` is a minimal Node/WebSocket signaling service. It accepts a 128-character bearer invitation, maintains rooms up to 10 peers, forwards SDP/ICE negotiation messages, applies basic per-IP connection/message rate limiting, and removes empty/idle rooms. It does not authenticate the inviter, provide end-to-end encryption, or store chat messages. Treat invitation codes as secrets and do not use this prototype for sensitive communications.

Run locally:
1. Install Node.js.
2. In `server/`, run `npm install`, then `npm start`.
3. Expose the service only through a TLS reverse proxy or secured hosting; use `wss://` in clients. Do not deploy plain WebSocket publicly.
4. Set the client rendezvous URL in app preferences (the UI configuration is a development-only local setting).

## Important limitations
- The room token is a bearer secret; anyone possessing it can join until the room expires or reaches capacity.
- No membership authentication, authorization, message encryption, durable history, or file transfer in this stage.
- A group mesh has O(n²) connections and may become unreliable; this design is intended for very small groups.
- Configure TURN for internet reliability. STUN-only is not sufficient across all networks.
- Signaling transport does not itself establish trust. Implement verified identity and audited end-to-end group cryptography before real use.
