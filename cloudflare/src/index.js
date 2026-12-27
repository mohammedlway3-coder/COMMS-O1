// COMMS-O1 Cloudflare Worker: signaling, TURN credentials, and Firebase identity handoff.
export class SignalingHub {
  constructor(state, env) { this.state = state; this.env = env; this.rooms = new Map(); this.clients = new Map(); this.turnRequests = new Map(); this.identityRequests = new Map(); }
  async fetch(request) {
    const env = this.env;
    const url = new URL(request.url);
    if (url.pathname === "/turn-credentials") return this.turnCredentials(request);
    if (url.pathname === "/identity/create" || url.pathname === "/identity/redeem") {
      return this.identityEndpoint(request, env, url.pathname);
    }
    if (request.headers.get("Upgrade") !== "websocket") return new Response("COMMS-O1 Cloudflare hub", {status:200});
    const pair = new WebSocketPair(); const client=pair[0], ws=pair[1]; ws.accept();
    const id=crypto.randomUUID(); this.clients.set(id,{ws,room:null});
    ws.addEventListener("message", event => { Promise.resolve().then(() => this.handle(id, JSON.parse(event.data))).catch(() => { try { ws.close(1003, "Invalid message"); } catch {} }); });
    ws.addEventListener("close",()=>this.remove(id)); ws.addEventListener("error",()=>this.remove(id));
    return new Response(null,{status:101,webSocket:client});
  }
  async identityEndpoint(request, env, path) {
    const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Authorization, Content-Type", "Cache-Control": "no-store", "Pragma": "no-cache" };
    if (request.method === "OPTIONS") return new Response(null, {status:204, headers:cors});
    if (request.method !== "POST") return Response.json({error:"POST required"}, {status:405,headers:cors});
    if (Number(request.headers.get("Content-Length") || 0) > 8192) return Response.json({error:"Request too large"}, {status:413,headers:cors});
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const now = Date.now();
    const recent = (this.identityRequests.get(ip) || []).filter(t => now-t < 60000);
    if (recent.length >= 12) return Response.json({error:"Too many identity requests"}, {status:429,headers:cors});
    recent.push(now); this.identityRequests.set(ip,recent);
    try {
      const body = await request.json();
      if (path === "/identity/create") {
        const auth = request.headers.get("Authorization") || "";
        const idToken = auth.startsWith("Bearer ") ? auth.slice(7) : "";
        if (!idToken || idToken.length > 5000) return Response.json({error:"Firebase sign-in required"}, {status:401,headers:cors});
        if (!env.FIREBASE_WEB_API_KEY || !env.FIREBASE_PROJECT_ID) throw new Error("Firebase Worker configuration is incomplete");
        const lookup = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(env.FIREBASE_WEB_API_KEY), {
          method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({idToken}), signal:AbortSignal.timeout(10000)
        });
        if (!lookup.ok) return Response.json({error:"Firebase session could not be verified"}, {status:401,headers:cors});
        const account = await lookup.json();
        const user = account.users?.[0];
        if (!user || user.disabled || user.emailVerified !== true || typeof user.localId !== "string") {
          return Response.json({error:"A verified, active Rustite account is required"}, {status:403,headers:cors});
        }
        const componentId = body.componentId;
        if (componentId !== "dev.rustite.comms-o1") return Response.json({error:"Unrecognized component"}, {status:400,headers:cors});
        const raw = new Uint8Array(32); crypto.getRandomValues(raw);
        const code = this.base64url(raw);
        const hash = await this.sha256(code);
        const expiresAt = now + 90_000;
        await this.state.storage.put("identity-exchange:" + hash, {uid:user.localId, componentId, expiresAt});
        const alarm = await this.state.storage.getAlarm();
        if (alarm === null || expiresAt < alarm) await this.state.storage.setAlarm(expiresAt);
        return Response.json({code, componentId, expiresAt}, {headers:cors});
      }
      if (path === "/identity/redeem") {
        const code = body.code;
        if (typeof code !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(code) || body.componentId !== "dev.rustite.comms-o1") {
          return Response.json({error:"Invalid exchange request"}, {status:400,headers:cors});
        }
        const hash = await this.sha256(code);
        const recordKey = "identity-exchange:" + hash;
        const record = await this.state.storage.transaction(async txn => {
          const saved = await txn.get(recordKey);
          if (!saved || saved.expiresAt <= Date.now() || saved.componentId !== body.componentId) return null;
          await txn.delete(recordKey);
          return saved;
        });
        if (!record) return Response.json({error:"Exchange code is invalid, expired, or already used"}, {status:401,headers:cors});
        const customToken = await this.createFirebaseCustomToken(record.uid, record.componentId, env);
        return Response.json({customToken, uid:record.uid}, {headers:cors});
      }
      return Response.json({error:"Not found"}, {status:404,headers:cors});
    } catch (error) {
      return Response.json({error:"Identity service unavailable"}, {status:503,headers:cors});
    }
  }
  async createFirebaseCustomToken(uid, componentId, env) {
    if (!env.FIREBASE_SERVICE_ACCOUNT_JSON || !env.FIREBASE_PROJECT_ID) throw new Error("Firebase signing secret is not configured");
    const account = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
    if (account.project_id !== env.FIREBASE_PROJECT_ID || !account.client_email || !account.private_key) throw new Error("Firebase service account configuration mismatch");
    const now = Math.floor(Date.now()/1000);
    const header = this.base64url(new TextEncoder().encode(JSON.stringify({alg:"RS256",typ:"JWT"})));
    const payload = this.base64url(new TextEncoder().encode(JSON.stringify({
      iss:account.client_email, sub:account.client_email,
      aud:"https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit",
      iat:now, exp:now+3600, uid, claims:{componentId}
    })));
    const unsigned = header + "." + payload;
    const pem = account.private_key.replace(/\\n/g,"\n").replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,"");
    const binary = Uint8Array.from(atob(pem), c => c.charCodeAt(0));
    const key = await crypto.subtle.importKey("pkcs8", binary, {name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"}, false, ["sign"]);
    const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned));
    return unsigned + "." + this.base64url(new Uint8Array(signature));
  }
  base64url(bytes) {
    let binary = ""; for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
  }
  async sha256(value) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
    return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,"0")).join("");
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
      const upstream = await fetch("https://turnix.io/api/v1/credentials/ice", {method:"POST",headers,body:JSON.stringify({ttl:3600}),signal:AbortSignal.timeout(10000),cf:{cacheTtl:0}});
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
    let nextAlarm = null;
    const roomEntries = await this.state.storage.list({prefix:"room-expiry:"});
    for (const [key, expiresAt] of roomEntries) {
      if (now >= expiresAt) {
        const code = key.slice("room-expiry:".length);
        const room = this.rooms.get(code);
        if (room && room.size === 0) this.rooms.delete(code);
      } else if (nextAlarm === null || expiresAt < nextAlarm) nextAlarm = expiresAt;
    }
    const exchangeEntries = await this.state.storage.list({prefix:"identity-exchange:"});
    for (const [key, record] of exchangeEntries) {
      if (!record || now >= record.expiresAt) {
        await this.state.storage.delete(key);
      } else if (nextAlarm === null || record.expiresAt < nextAlarm) {
        nextAlarm = record.expiresAt;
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
