// COMMS-O1 ephemeral signaling server. Deploy behind TLS (wss://).
// Signaling only: messages/files travel through WebRTC data channels when possible.
const http=require('http');const crypto=require('crypto');const WebSocket=require('ws');
const PORT=process.env.PORT||8080, MAX_PEERS=10, MAX_CODE=128, MAX_MSG=64*1024;
const server=http.createServer((req,res)=>{res.writeHead(200,{'content-type':'text/plain'});res.end('COMMS-O1 signaling service');});
const wss=new WebSocket.Server({server,maxPayload:MAX_MSG});
const rooms=new Map(), clients=new Map();
function send(ws,obj){if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify(obj))}
function broadcast(room,obj,except){for(const ws of room.peers.values())if(ws!==except)send(ws,obj)}
function validCode(s){return typeof s==='string'&&s.length===MAX_CODE&&/^[A-Za-z0-9]+$/.test(s)}
wss.on('connection',ws=>{ws.id=crypto.randomUUID();clients.set(ws.id,ws);send(ws,{type:'ready',id:ws.id});
ws.on('message',raw=>{let m;try{m=JSON.parse(raw.toString())}catch{return send(ws,{type:'error',message:'Invalid JSON'})}
if(m.type==='join'){if(ws.room)return send(ws,{type:'error',message:'Already joined'});if(!validCode(m.code))return send(ws,{type:'error',message:'Invalid invitation code'});let room=rooms.get(m.code);if(!room){room={peers:new Map(),created:Date.now()};rooms.set(m.code,room)}if(room.peers.size>=MAX_PEERS)return send(ws,{type:'error',message:'Group is full'});room.peers.set(ws.id,ws);ws.room=m.code;send(ws,{type:'joined',id:ws.id,peers:[...room.peers.keys()].filter(id=>id!==ws.id)});broadcast(room,{type:'peer-joined',id:ws.id},ws);return}
if(m.type==='signal'){const room=rooms.get(ws.room);if(!room||typeof m.to!=='string'||!room.peers.has(m.to)||!['offer','answer','ice'].includes(m.kind))return send(ws,{type:'error',message:'Invalid signaling target'});const target=room.peers.get(m.to);send(target,{type:'signal',from:ws.id,kind:m.kind,data:m.data});return}
if(m.type==='leave'){leave(ws);return}send(ws,{type:'error',message:'Unknown command'})});
ws.on('close',()=>leave(ws));ws.on('error',()=>leave(ws));});
function leave(ws){clients.delete(ws.id);if(!ws.room)return;const room=rooms.get(ws.room);if(room){room.peers.delete(ws.id);broadcast(room,{type:'peer-left',id:ws.id});if(!room.peers.size)rooms.delete(ws.room)}ws.room=null}
server.listen(PORT,()=>console.log('Signaling server listening on '+PORT));