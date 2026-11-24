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
