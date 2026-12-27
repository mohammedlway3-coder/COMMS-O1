# COMMS-O1 Cloudflare Signaling

This folder provides the COMMS-O1 signaling service using Cloudflare Workers + Durable Objects.

## Deploy

1. In Cloudflare, connect the repository and select the `cloudflare` folder as the **Production root directory**.
2. Use `npx wrangler deploy` as the production deploy command.
3. Wrangler deploys the Worker configured by this folder's `wrangler.toml`.

For a local deployment, run `wrangler login` and then `wrangler deploy` from this folder.

## Workers Builds: Preview path configuration

The Preview root directory and Preview command must agree. Use either configuration below:

| Preview root directory | Preview command |
| --- | --- |
| `cloudflare` | `npx wrangler preview --config wrangler.toml` |
| `/` (repository root) | `npx wrangler preview --config cloudflare/wrangler.toml` |

Do not combine the `cloudflare` root directory with the repository-root config path. That makes Wrangler look for `cloudflare/cloudflare/wrangler.toml`.

**Preview environments do not automatically inherit Production variables, secrets, or bindings.** Before testing identity handoff on a Preview, configure the Preview Base (or the individual Preview) with the Firebase project ID, Firebase Web API key secret, Firebase service-account JSON secret, and the `HUB` Durable Object binding. Configure the TURN secret too if testing TURN credentials. Keep the Production configuration unchanged.

## Notes

- Signaling only; WebRTC chat payloads are not sent through this Worker.
- WebSocket URL should use `wss://` and the Worker URL's hostname.
- Durable Objects are required; this deployment uses one shared hub object.
- Free-tier availability and quotas are subject to Cloudflare's current plan limits.
- This is experimental, not audited; the one shared hub is a scalability bottleneck.

## Firebase identity handoff

The same Worker exposes:

- `POST /identity/create`: Rustite sends its Firebase ID token as a Bearer token and the component ID in JSON. The Worker verifies the session with Firebase Identity Toolkit, requires an active email-verified account, and creates a random 256-bit one-time code that expires after 90 seconds.
- `POST /identity/redeem`: COMMS-O1 sends the one-time code and component ID. The Durable Object consumes the code once and returns a Firebase custom token for the same UID.

The exchange record stores only a SHA-256 digest of the code. The Firebase service-account private key remains a Cloudflare Worker secret; it must never be committed or placed in either APK.

### Required Worker configuration

Configure these in Cloudflare Dashboard → Workers & Pages → `comms-o1-signaling` → Settings → Variables and Secrets:

- `FIREBASE_PROJECT_ID`: `rustite-8bfd9`
- `FIREBASE_WEB_API_KEY`: the Web API key from Firebase Project settings → General → Your apps. This is a Firebase client API key, not an Admin credential.
- `FIREBASE_SERVICE_ACCOUNT_JSON`: the complete JSON key for a dedicated Firebase service account. Keep this as a **Secret**, never a plain variable.

The service account must belong to the same Firebase project. Its private key is highly sensitive: anyone who obtains it can mint Firebase custom tokens for users in that project. Never paste the JSON key into GitHub, source files, chat, screenshots, or either Android app. If it is ever exposed, revoke that key in Google Cloud and replace the Cloudflare secret.

The Worker must retain its existing Durable Object binding and TURN secret. Verify the identity endpoints with test accounts before relying on the integration.

**Important:** this is an experimental identity bridge. Add Cloudflare rate limiting/WAF protection and Firebase App Check before broad public use. The exchange code is single-use and short-lived, but the Worker has not undergone an independent security audit.
