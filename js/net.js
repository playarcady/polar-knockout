/* Online rooms, carried over from Woodland Mancala. Players pass messages through free public MQTT relays,
   all at once, so one being down doesn't matter. Messages are encrypted with a key made from the room code.
   joinRoom(code) -> {peers, onPeers, presence, leave}: each player shares one small object, and sees the other's. */
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const RELAYS=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081/mqtt'];
const TE=new TextEncoder(),TD=new TextDecoder(),rid=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>b.toString(16).padStart(2,'0')).join('');
const mStr=t=>{const b=TE.encode(t);return[b.length>>8,b.length&255,...b]};
const mPkt=(h,body)=>{const l=[];let n=body.length;do{let d=n%128;n=Math.floor(n/128);if(n)d|=128;l.push(d)}while(n);return new Uint8Array([h,...l,...body])};
/* one relay connection: reconnects by itself until closed */
function relay(url,topic,onUp,onMsg){let ws=null,up=false,done=false,t=0,back=1500,buf=new Uint8Array(0),last=0,ask=0;
 const again=()=>{if(done)return;clearTimeout(t);t=setTimeout(open,back);back=Math.min(back*1.6,15000)};
 const kill=()=>{const w=ws;ws=null;up=false;if(w){w.onopen=w.onclose=w.onerror=w.onmessage=null;try{w.close()}catch(e){}}};
 const take=b=>{const k=b[0]>>4;let i=1,n=0,m=1,c;do{c=b[i++];n+=(c&127)*m;m*=128}while(c&128);const d=b.subarray(i,i+n);
  if(k===2){if(d[1]===0)ws.send(mPkt(0x82,[0,1,...mStr(topic),0]));else{kill();again()}}
  else if(k===9){up=true;back=1500;onUp()}
  else if(k===3)onMsg(d.slice(2+(d[0]<<8|d[1])))};
 function open(){if(done)return;kill();buf=new Uint8Array(0);last=Date.now();ask=0;let w;try{w=ws=new WebSocket(url,'mqtt')}catch(e){return again()}
  w.binaryType='arraybuffer';
  w.onopen=()=>w.send(mPkt(0x10,[...mStr('MQTT'),4,2,0,150,...mStr('pgk'+rid())]));
  w.onclose=w.onerror=()=>{if(ws===w){kill();again()}};
  w.onmessage=e=>{last=Date.now();const a=new Uint8Array(e.data),b=new Uint8Array(buf.length+a.length);b.set(buf);b.set(a,buf.length);buf=b;
   while(buf.length>1){let i=1,n=0,m=1,c=128;while(c&128){if(i>=buf.length)return;c=buf[i++];n+=(c&127)*m;m*=128;if(i>5){kill();return again()}}
    if(n>65536){kill();return again()}if(buf.length<i+n)return;const one=buf.slice(0,i+n);buf=buf.slice(i+n);take(one);if(ws!==w)return}}}
 open();
 return{get up(){return up},send:b=>{if(up)try{if(ask<=last)ask=Date.now()+1;ws.send(mPkt(0x30,[...mStr(topic),...b]))}catch(e){}},
  /* we hear our own messages back, so an unanswered one means the socket is dead */
  check:force=>{if(done||!ws)return;const now=Date.now();if(force||(up?ask>last&&now-ask>15000:now-last>20000)){back=1500;clearTimeout(t);open()}},
  close:()=>{done=true;clearTimeout(t);kill()}}}
export async function joinRoom(name){
 const base=await crypto.subtle.importKey('raw',TE.encode(name),'PBKDF2',false,['deriveBits']);
 const bits=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:TE.encode('penguin-knockout'),iterations:150000},base,384));
 const key=await crypto.subtle.importKey('raw',bits.slice(0,32),'AES-GCM',false,['encrypt','decrypt']);
 const topic='penguin-knockout/'+Array.from(bits.slice(32),b=>b.toString(16).padStart(2,'0')).join('');
 const seal=async o=>{const iv=crypto.getRandomValues(new Uint8Array(12));const c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,TE.encode(JSON.stringify(o))));const r=new Uint8Array(12+c.length);r.set(iv);r.set(c,12);return r};
 /* the id survives a reload, so you don't meet your own ghost in your seat */
 let me=null;try{me=sessionStorage.getItem('pk-id');if(!me)sessionStorage.setItem('pk-id',me=rid())}catch(e){me=rid()}
 const runs=new Set(),all=new Map(),subs=[];let run=rid(),slept=0,mine=null,n=Date.now(),done=false,bye=null,first;
 const ready=new Promise(r=>first=r);
 const peers=()=>[...all].filter(([,x])=>x.p).map(([id,x])=>({id,presence:x.p}));
 const fire=()=>{if(!done)subs.forEach(f=>f(peers()))};
 const post=async hi=>{const b=await seal({id:me,run,n:++n,hi:hi?1:0,p:mine});if(!done)links.forEach(l=>l.send(b))};
 const arm=async()=>{bye=await seal({id:me,run,n:Number.MAX_SAFE_INTEGER,bye:1})};
 const hear=async b=>{if(done||b.length<30||b.length>16384)return;let m;try{m=JSON.parse(TD.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},key,b.slice(12))))}catch(e){return}
  if(done||!m||typeof m.id!=='string'||m.id.length>32||!Number.isFinite(m.n)||m.run===run||runs.has(m.run))return;
  if(m.id===me){if(!m.bye){me=rid();arm();post(1)}return}
  const x=all.get(m.id);if(x&&x.run===m.run&&m.n<=x.n)return;
  if(m.bye){if(x&&x.run===m.run){x.p=null;x.n=m.n;fire()}return}
  if(!x&&all.size>=12)return;
  const p=m.p&&typeof m.p==='object'?m.p:null,same=x&&JSON.stringify(x.p)===JSON.stringify(p);
  all.set(m.id,{run:m.run,n:m.n,p,at:Date.now()});if(m.hi)post(0);if(!same)fire()};
 const links=RELAYS.map(u=>relay(u,topic,()=>{first();post(1)},hear));
 const beat=setInterval(()=>{links.forEach(l=>l.check());post(0);let gone=false;for(const[id,x]of all)if(Date.now()-x.at>100000){all.delete(id);gone=true}if(gone)fire()},5000);
 const wake=()=>{if(document.hidden){slept=Date.now();return}const long=slept&&Date.now()-slept>30000;slept=0;links.forEach(l=>l.check(long));post(1)};
 const hide=()=>{if(bye)links.forEach(l=>l.send(bye))};
 const show=e=>{if(e.persisted){runs.add(run);run=rid();arm();links.forEach(l=>l.check(true));post(1)}};
 document.addEventListener('visibilitychange',wake);addEventListener('pagehide',hide);addEventListener('pageshow',show);
 const leave=async()=>{hide();done=true;clearInterval(beat);document.removeEventListener('visibilitychange',wake);removeEventListener('pagehide',hide);removeEventListener('pageshow',show);setTimeout(()=>links.forEach(l=>l.close()),300)};
 await arm();
 if(!await Promise.race([ready.then(()=>true),wait(15000)])){leave();throw new Error('offline')}
 return{peers,onPeers:f=>{subs.push(f);f(peers())},presence:async p=>{mine=p;await post(0)},leave}}
