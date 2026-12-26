# COMMS-O1 Cloudflare Signaling

This folder provides an alternative signaling service using Cloudflare Workers + Durable Objects.

## Deploy
1. Create a Cloudflare account.
2. Install Node.js and Wrangler locally (Cloudflare's CLI): `npm install -g wrangler`.
3. In this folder, run `wrangler login` and authenticate.
4. Run `wrangler deploy`.
5. Wrangler prints a Worker URL like `https://comms-o1-signaling.<account>.workers.dev`.

## Notes
- Signaling only; WebRTC chat payloads are not sent through this Worker.
- WebSocket URL should use `wss://` and the Worker URL's hostname.
- Durable Objects are required; this deployment uses one shared hub object.
- Free-tier availability and quotas are subject to Cloudflare's current plan limits.
- This is experimental, not audited; the one shared hub is a scalability bottleneck.


## Firebase identity handoff (Spark-compatible backend)

The same Worker also exposes:
- `POST /identity/create`: Rustite sends its Firebase ID token as a Bearer token and the component ID in JSON. The Worker verifies the session with Firebase Identity Toolkit, requires an active email-verified account, and creates a random 256-bit one-time code that expires after 90 seconds.
- `POST /identity/redeem`: COMMS-O1 sends the one-time code and component ID. The Durable Object consumes the code once and returns a Firebase custom token for the same UID.

The exchange record stores only a SHA-256 digest of the code. The Firebase service-account private key remains a Cloudflare Worker secret; it must never be committed or placed in either APK.

### Required Worker secrets

Configure these in Cloudflare Dashboard → Workers & Pages → `comms-o1-signaling` → Settings → Variables and Secrets:

- `FIREBASE_PROJECT_ID`: `rustite-8bfd9`
- `FIREBASE_WEB_API_KEY`: the Web API key from Firebase Project settings → General → Your apps. This is a Firebase client API key, not an Admin credential.
- `FIREBASE_SERVICE_ACCOUNT_JSON`: the complete JSON key for a dedicated Firebase service account with only the permissions needed to sign Firebase custom tokens. Keep this as a **Secret**, never a plain variable.

The service account should belong to the same Firebase project. Do not use a downloaded key from a different project. Never paste the JSON key into GitHub, source files, chat, or either Android app.

After adding the secrets, deploy this Worker from the Cloudflare dashboard's deploy flow or with Wrangler. Verify the two endpoints only with test accounts before relying on the integration. The Worker must retain its existing Durable Object binding and TURN secret.

**Important:** this is an experimental identity bridge. Add Cloudflare rate limiting/WAF protection and Firebase App Check before broad public use. The exchange code is single-use and short-lived, but the Worker has not undergone an independent security audit.
