const statusEl=document.getElementById('status');
const form=document.getElementById('composer');
const input=document.getElementById('message');
const list=document.getElementById('messages');
let nativeCore=null;
function addMessage(text,mine=true){
 const empty=list.querySelector('.empty');if(empty)empty.remove();
 const b=document.createElement('div');b.className='bubble'+(mine?' mine':'');b.textContent=text;list.appendChild(b);list.scrollTop=list.scrollHeight;
}
form.addEventListener('submit',e=>{e.preventDefault();const text=input.value.trim();if(!text)return;if(nativeCore)nativeCore.sendMessage(text);addMessage(text,true);input.value='';});
if(window.qt&&window.qt.webChannelTransport&&window.QWebChannel){
 new QWebChannel(window.qt.webChannelTransport,channel=>{
 nativeCore=channel.objects.comms;
 statusEl.textContent=nativeCore.version();
 nativeCore.statusChanged.connect(s=>statusEl.textContent=s);
 });
}else statusEl.textContent='Web preview — native bridge unavailable';
