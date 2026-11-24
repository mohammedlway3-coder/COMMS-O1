// COMMS-O1 Cloudflare Worker signaling hub. Signaling only; chat payloads stay peer-to-peer.
export class SignalingHub {
  constructor(state) { this.state = state; this.rooms = new Map(); this.clients = new Map(); this.turnRequests = new Map(); }
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/turn-credentials") return this.turnCredentials(request);
    if (request.headers.get("Upgrade") !== "websocket") return new Response("COMMS-O1 Cloudflare signaling hub", {status:200});
    const pair = new WebSocketPair(); const client=pair[0], ws=pair[1]; ws.accept();
    const id=crypto.randomUUID(); this.clients.set(id,{ws,room:null});
    ws.addEventListener("message", event => { Promise.resolve().then(() => this.handle(id, JSON.parse(event.data))).catch(() => { try { ws.close(1003, "Invalid message"); } catch {} }); });
    ws.addEventListener("close",()=>this.remove(id)); ws.addEventListener("error",()=>this.remove(id));
    return new Response(null,{status:101,webSocket:client});
  }
  async turnCredentials(request) {
    const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Cache-Control": "no-store" };
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method !== "POST") return Response.json({ error: "POST required" }, { status: 405, headers: cors });
    let body; try { body = await request.json(); } catch { return Response.json({ error: "Invalid request" }, { status: 400, headers: cors }); }
    if (typeof body.code !== "string" || !/^[A-Za-z0-9]{128}$/.test(body.code)) return Response.json({ error: "A valid invitation code is required" }, { status: 400, headers: cors });
    const apiToken = request.headers.get("X-Internal-Turnix-Token");
    if (!apiToken) return Response.json({ error: "TURN service is not configured on the server" }, { status: 503, headers: cors });
    const ip = request.headers.get("CF-Connecting-IP") || "";
    const rateKey = ip || "unknown";
    const now = Date.now(); const recent = (this.turnRequests.get(rateKey) || []).filter(t => now - t < 60000);
    if (recent.length >= 10) return Response.json({ error: "Too many TURN requests. Try again in a minute." }, { status: 429, headers: cors });
    recent.push(now); this.turnRequests.set(rateKey, recent);
    try {
      const headers = { "Authorization": "Bearer " + apiToken, "Content-Type": "application/json", "Accept": "application/json" };
      if (ip) headers["X-TURN-CLIENT-IP"] = ip;
      const upstream = await fetch("https://turnix.io/api/v1/credentials/ice", {
        method: "POST",
        headers,
        body: JSON.stringify({ ttl: 3600 }),
        signal: AbortSignal.timeout(10000),
        cf: { cacheTtl: 0 }
      });
      const result = await upstream.json();
      if (!upstream.ok) {
        const message = upstream.status === 429 ? "TURN provider usage limit reached" : upstream.status === 401 ? "TURN provider token is invalid" : "TURN provider could not issue credentials";
        return Response.json({ error: message }, { status: upstream.status === 429 ? 429 : 502, headers: cors });
      }
      if (!Array.isArray(result.iceServers) || !result.iceServers.length) return Response.json({ error: "TURN provider returned no ICE servers" }, { status: 502, headers: cors });
      return Response.json({ iceServers: result.iceServers, expiresAt: result.expiresAt || null }, { headers: cors });
    } catch { return Response.json({ error: "Could not contact TURN provider" }, { status: 502, headers: cors }); }
  }
  send(ws,msg){try{if(ws.readyState===1)ws.send(JSON.stringify(msg))}catch{}}
  async handle(id,m){
    const c=this.clients.get(id); if(!c)return;
    if(m.type==="join"){
      if(typeof m.code!=="string"||!/^[A-Za-z0-9]{128}$/.test(m.code)){this.send(c.ws,{type:"error",message:"Invalid invitation code format"});return}
      if(c.room)return;
      const expiryKey = "room-expiry:" + m.code;
      const now = Date.now();
      let expiresAt = await this.state.storage.get(expiryKey);
      if (expiresAt === undefined) {
        expiresAt = now + 48 * 60 * 60 * 1000;
        await this.state.storage.put(expiryKey, expiresAt);
        const alarm = await this.state.storage.getAlarm();
        if (alarm === null || expiresAt < alarm) await this.state.storage.setAlarm(expiresAt);
      } else if (now >= expiresAt) {
        this.send(c.ws, {type:"error", message:"This invitation code has expired. Ask the group creator for a new code."});
        return;
      }
      let room=this.rooms.get(m.code); if(!room){room=new Set();this.rooms.set(m.code,room)}
      if(room.size>=50){this.send(c.ws,{type:"error",message:"Group is full (50 members maximum)"});return}
      c.room=m.code;room.add(id);
      this.send(c.ws,{type:"ready",id});this.send(c.ws,{type:"joined",peers:[...room].filter(x=>x!==id)});
      for(const other of room)if(other!==id)this.send(this.clients.get(other)?.ws,{type:"peer-joined",id});
      return;
    }
    if(m.type==="signal"&&c.room&&typeof m.to==="string"&&["offer","answer","ice"].includes(m.kind)){
      const target=this.clients.get(m.to);if(target&&target.room===c.room)this.send(target.ws,{type:"signal",from:id,kind:m.kind,data:m.data});
    }
  }
  async alarm() {
    const now = Date.now();
    const entries = await this.state.storage.list({prefix:"room-expiry:"});
    let nextAlarm = null;
    for (const [key, expiresAt] of entries) {
      if (now >= expiresAt) {
        // Keep the expired timestamp as a tombstone so the code cannot be reused.
        const code = key.slice("room-expiry:".length);
        const room = this.rooms.get(code);
        if (room && room.size === 0) this.rooms.delete(code);
      } else if (nextAlarm === null || expiresAt < nextAlarm) {
        nextAlarm = expiresAt;
      }
    }
    if (nextAlarm !== null) await this.state.storage.setAlarm(nextAlarm);
  }
  remove(id){
    const c=this.clients.get(id);if(!c)return;
    if(c.room){const room=this.rooms.get(c.room);if(room){room.delete(id);for(const other of room)this.send(this.clients.get(other)?.ws,{type:"peer-left",id});if(!room.size)this.rooms.delete(c.room)}}
    this.clients.delete(id);
  }
}
export default { async fetch(request,env){
  const id=env.HUB.idFromName("comms-o1-global-hub");
  if (new URL(request.url).pathname === "/turn-credentials") {
    const headers = new Headers(request.headers);
    headers.set("X-Internal-Turnix-Token", env.TURNIX_API_TOKEN || "");
    request = new Request(request, { headers });
  }
  return env.HUB.get(id).fetch(request);
} };
