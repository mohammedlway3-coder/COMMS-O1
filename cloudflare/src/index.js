// COMMS-O1 Cloudflare Worker signaling hub. Signaling only; chat payloads stay peer-to-peer.
export class SignalingHub {
  constructor(state) { this.state = state; this.rooms = new Map(); this.clients = new Map(); }
  async fetch(request) {
    if (request.headers.get("Upgrade") !== "websocket") return new Response("COMMS-O1 Cloudflare signaling hub", {status:200});
    const pair = new WebSocketPair(); const client=pair[0], ws=pair[1]; ws.accept();
    const id=crypto.randomUUID(); this.clients.set(id,{ws,room:null});
    ws.addEventListener("message", event => { try { this.handle(id,JSON.parse(event.data)); } catch { try{ws.close(1003,"Invalid message")}catch{} } });
    ws.addEventListener("close",()=>this.remove(id)); ws.addEventListener("error",()=>this.remove(id));
    return new Response(null,{status:101,webSocket:client});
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
export default { async fetch(request,env){const id=env.HUB.idFromName("comms-o1-global-hub");return env.HUB.get(id).fetch(request)} };
