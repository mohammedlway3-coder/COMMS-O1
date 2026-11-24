// COMMS-O1 Cloudflare Worker signaling hub. Signaling only; chat payloads stay peer-to-peer.
export class SignalingHub {
  constructor(state) { this.state = state; this.rooms = new Map(); this.clients = new Map(); this.turnRequests = new Map(); }
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/turn-credentials") return this.turnCredentials(request);
    if (request.headers.get("Upgrade") !== "websocket") return new Response("COMMS-O1 Cloudflare signaling hub", {status:200});
    const pair = new WebSocketPair(); const client=pair[0], ws=pair[1]; ws.accept();
    const id=crypto.randomUUID(); this.clients.set(id,{ws,room:null});
    ws.addEventListener("message", event => { try { this.handle(id,JSON.parse(event.data)); } catch { try{ws.close(1003,"Invalid message")}catch{} } });
    ws.addEventListener("close",()=>this.remove(id)); ws.addEventListener("error",()=>this.remove(id));
    return new Response(null,{status:101,webSocket:client});
  }
  async turnCredentials(request) {
    const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Cache-Control": "no-store" };
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method !== "POST") return Response.json({ error: "POST required" }, { status: 405, headers: cors });
    let body; try { body = await request.json(); } catch { return Response.json({ error: "Invalid request" }, { status: 400, headers: cors }); }
    if (typeof body.code !== "string" || !/^[A-Za-z0-9]{128}$/.test(body.code)) return Response.json({ error: "A valid invitation code is required" }, { status: 400, headers: cors });
    const apiKey = request.headers.get("X-Internal-Metered-Key");
    const appHost = request.headers.get("X-Internal-Metered-Host");
    if (!apiKey || !appHost || !/^[a-z0-9-]+\.metered\.live$/i.test(appHost)) return Response.json({ error: "TURN service is not configured on the server" }, { status: 503, headers: cors });
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const now = Date.now(); const recent = (this.turnRequests.get(ip) || []).filter(t => now - t < 60000);
    if (recent.length >= 10) return Response.json({ error: "Too many TURN requests. Try again in a minute." }, { status: 429, headers: cors });
    recent.push(now); this.turnRequests.set(ip, recent);
    try {
      const upstream = await fetch("https://" + appHost + "/api/v1/turn/credentials?apiKey=" + encodeURIComponent(apiKey), { headers: { "Accept": "application/json" }, cf: { cacheTtl: 0 } });
      if (!upstream.ok) return Response.json({ error: "TURN provider rejected the server credentials" }, { status: 502, headers: cors });
      const servers = await upstream.json();
      if (!Array.isArray(servers) || !servers.length) return Response.json({ error: "TURN provider returned no ICE servers" }, { status: 502, headers: cors });
      return Response.json({ iceServers: servers }, { headers: cors });
    } catch { return Response.json({ error: "Could not contact TURN provider" }, { status: 502, headers: cors }); }
  }
  send(ws,msg){try{if(ws.readyState===1)ws.send(JSON.stringify(msg))}catch{}}
  handle(id,m){
    const c=this.clients.get(id); if(!c)return;
    if(m.type==="join"){
      if(typeof m.code!=="string"||!/^[A-Za-z0-9]{128}$/.test(m.code)){this.send(c.ws,{type:"error",message:"Invalid invitation code format"});return}
      let room=this.rooms.get(m.code); if(!room){room=new Set();this.rooms.set(m.code,room)}
      if(room.size>=50){this.send(c.ws,{type:"error",message:"Group is full (50 members maximum)"});return}
      if(c.room)return;
      c.room=m.code;room.add(id);
      this.send(c.ws,{type:"ready",id});this.send(c.ws,{type:"joined",peers:[...room].filter(x=>x!==id)});
      for(const other of room)if(other!==id)this.send(this.clients.get(other)?.ws,{type:"peer-joined",id});
      return;
    }
    if(m.type==="signal"&&c.room&&typeof m.to==="string"&&["offer","answer","ice"].includes(m.kind)){
      const target=this.clients.get(m.to);if(target&&target.room===c.room)this.send(target.ws,{type:"signal",from:id,kind:m.kind,data:m.data});
    }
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
    headers.set("X-Internal-Metered-Key", env.METERED_API_KEY || "");
    headers.set("X-Internal-Metered-Host", env.METERED_APP_HOST || "");
    request = new Request(request, { headers });
  }
  return env.HUB.get(id).fetch(request);
} };
