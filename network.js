// 非 trickle ICE：每位客人发一份邀请，房主回一份应答。手动模式复用同一份密文。
import {turn,signalServers} from './ice.js?v=6'
// 国内可达的 STUN 放在前面；TURN 中继在 ice.js 里可选配置。
export const iceServers=[
  {urls:['stun:stun.miwifi.com:3478','stun:stun.chat.bilibili.com:3478']},
  {urls:'stun:stun.cloudflare.com:3478'},{urls:'stun:stun.l.google.com:19302'},
  ...turn]
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), x=>alphabet[x%32]).join('')
export function parseCode(s) {
  const code = s.trim().split('#').pop().replace(/[\s-]/g,'').toUpperCase()
  return code.length===16 && [...code].every(c=>alphabet.includes(c)) ? code : ''
}
const utf = new TextEncoder()
const sleep = ms => new Promise(r=>setTimeout(r,ms))
const hash = s => crypto.subtle.digest('SHA-256',utf.encode(s))
const base64 = arr => btoa(String.fromCharCode(...arr))
// 精简多虚拟网卡/mDNS 产生的冗余 ICE 候选，防止密文超过公共信令单条大小上限。
export function compactSdp(sdp){
  const lines=sdp.split('\r\n')
  const kept=[],seen=new Set()
  let hostCount=0
  const hasPublic=lines.some(l=>l.startsWith('a=candidate:')&&/\styp\s+(srflx|relay)\b/.test(l))
  for(const line of lines){
    if(!line.startsWith('a=candidate:')){kept.push(line);continue}
    const parts=line.split(/\s+/)
    const addr=parts[4]||'',port=parts[5]||'',typ=parts[7]||''
    const key=addr+':'+port+':'+typ
    if(seen.has(key))continue
    if(hasPublic&&addr.endsWith('.local'))continue
    if(typ==='host'){
      if(++hostCount>6)continue
    }
    seen.add(key)
    kept.push(line)
  }
  return kept.join('\r\n')
}
// Read only the selected route. Never put candidate addresses in the UI or game state.
function family(candidate) {
  const address=candidate?.address||candidate?.ip||candidate?.candidate?.split(/\s+/)[4]||''
  if(!address || address==='0.0.0.0' || address==='::')return ''
  if(/^(::ffff:)?(\d{1,3}\.){3}\d{1,3}$/i.test(address))return 'IPv4'
  return address.includes(':')?'IPv6':''
}
export function routeStats(stats,selected) {
  const rows=[...stats.values()]
  const transport=rows.find(r=>r.type==='transport'&&r.selectedCandidatePairId)
  const pair=stats.get(transport?.selectedCandidatePairId) ||
    rows.find(r=>r.type==='candidate-pair' && r.state==='succeeded' && (r.selected || r.nominated))
  const local=family(selected?.local)||family(stats.get(pair?.localCandidateId))
  const remote=family(selected?.remote)||family(stats.get(pair?.remoteCandidateId))
  return {
    family:local&&remote&&local!==remote?local+'/'+remote:local||remote||(pair||selected?'IP 隐藏':'IP 未知'),
    rtt:Number.isFinite(pair?.currentRoundTripTime)?pair.currentRoundTripTime*1000:null
  }
}

function monitor(link,update) {
  const {pc}=link
  let serial=0,sent=0,sample=null,received=0,route={}
  const refresh=()=>{
    const stale=received>0&&serial-received>=2
    link.status={family:route.family,ms:sample??route.rtt,unstable:stale||pc.connectionState==='disconnected'}
    update()
  }
  link.refresh=refresh
  link.pong=n=>{
    if(n!==serial)return
    received=n
    sample=performance.now()-sent
    refresh()
  }
  async function measure(){
    const n=++serial
    sent=performance.now()
    link.send({type:'ping',n})
    try{
      const stats=await pc.getStats()
      if(link.closed||serial!==n)return
      const ice=pc.sctp?.transport?.iceTransport
      route=routeStats(stats,ice?.getSelectedCandidatePair?.())
    }catch{route={family:'IP 未知'}}
    if(!link.closed)refresh()
  }
  link.poll=setInterval(measure,3000)
  measure()
}
async function compress(bytes, decode=false) {
  const pipe = decode?new DecompressionStream('gzip'):new CompressionStream('gzip')
  const stream = new Blob([bytes]).stream().pipeThrough(pipe)
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

export class Room {
  constructor(code,host,ui) {
    this.host=host
    this.ui=ui
    this.code=code
    this.pending=new Map()
    this.links=new Set()
    this.accepting=true
    this.serverIndex=0
    this.init=this.keys()
  }
  serverBase(){
    const list=signalServers?.length?signalServers:['https://ntfy.sh']
    return list[this.serverIndex%list.length].replace(/\/$/,'')
  }
  async keys() {
    this.topic='cloudhop-v1-'+Array.from(new Uint8Array(await hash('topic/'+this.code)),n=>n.toString(16).padStart(2,'0')).join('').slice(0,40)
    this.key=await crypto.subtle.importKey('raw',await hash('key/'+this.code),'AES-GCM',false,['encrypt','decrypt'])
  }
  async seal(obj) {
    const iv=crypto.getRandomValues(new Uint8Array(12))
    let bytes=utf.encode(JSON.stringify(obj)), mode=0
    if (window.CompressionStream && window.DecompressionStream) {
      bytes=await compress(bytes)
      mode=1
    }
    const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},this.key,bytes)
    return 'CH1.'+base64([mode,...iv,...new Uint8Array(cipher)])
  }
  async unseal(s) {
    if (!s.startsWith('CH1.') || s.length>24000) throw Error('无效连接码')
    const bytes=Uint8Array.from(atob(s.slice(4)),c=>c.charCodeAt(0))
    const value=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(1,13)},this.key,bytes.slice(13))
    const plain=bytes[0]?await compress(value,true):value
    const obj=JSON.parse(new TextDecoder().decode(plain))
    if (!/^[\w-]{36}$/.test(obj.id) || typeof obj.sdp!=='string' || obj.sdp.length>32000 ||
        !Number.isFinite(obj.time) || Math.abs(Date.now()-obj.time)>300000) throw Error('连接码错误或已过期')
    return obj
  }
  async listen() {
    await this.init
    if (!this.accepting || this.socket) return
    const wsUrl=this.serverBase().replace(/^http/i,'ws')+'/'+this.topic+'/ws'
    const ws=this.socket=new WebSocket(wsUrl)
    this.ui.status('正在接通信令…')
    ws.onmessage=event=>{
      if (!this.accepting || this.socket!==ws) return
      let msg
      try { msg=JSON.parse(event.data) } catch {return}
      if (msg.event==='open') {
        this.ui.status(this.host?'可邀请好友加入':'信令已接通，正在准备直连…')
        if (!this.host) this.offer().catch(()=>this.ui.status('无法生成连接请求，请重试'))
      }
      if (msg.event==='message' && typeof msg.message==='string') {
        this.receive(msg.message,false).catch(()=>{})
      }
    }
    ws.onclose=()=>{
      if (!this.accepting || this.socket!==ws) return
      this.socket=null
      if(signalServers?.length>1)this.serverIndex++
      this.ui.status('信令暂时不可用，可手动交换连接码')
      this.retry=setTimeout(()=>this.listen(),6500)
    }
  }
  async send(s) {
    if (!this.socket || this.socket.readyState!==1 || !this.accepting) return
    if(s.length>4000){
      this.ui.status('连接码偏长（网卡候选较多），请展开“手动交换连接码”')
      return
    }
    try {
      const r=await fetch(this.serverBase()+'/'+this.topic+'?cache=no&firebase=no',{
        method:'POST',body:s,credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(9000)})
      if(!r.ok) throw Error()
    } catch {
      if(this.accepting) this.ui.status('信令发送失败，请试试手动连接')
    }
  }
  // Guest initiates a data-only connection. No media permission.
  make(id) {
    const pc=new RTCPeerConnection({iceServers})
    const link={pc,id,close:()=>{
      if(link.closed) return
      link.closed=true
      const active=this.links.delete(link)
      this.pending.delete(id)
      clearTimeout(link.limit)
      clearTimeout(link.grace)
      clearInterval(link.poll)
      pc.close()
      if(active) this.ui.lost(link)
    }}
    this.pending.set(id,link)
    link.limit=setTimeout(()=>link.close(),300000)
    pc.onconnectionstatechange=()=>{
      if(!link.closed)link.refresh?.()
      if(pc.connectionState==='connected') clearTimeout(link.grace)
      if(pc.connectionState==='failed') link.close()
      if(pc.connectionState==='disconnected') {
        clearTimeout(link.grace)
        link.grace=setTimeout(()=>{if(pc.connectionState==='disconnected') link.close()},12000)
      }
    }
    const attach=dc=>{
      if(link.dc || dc.label!=='cloudhop') {dc.close();return}
      link.dc=dc
      link.send=obj=>{
        if(dc.readyState==='open') {
          try { dc.send(JSON.stringify(obj)) } catch {link.close()}
        }
      }
      dc.onopen=()=>{
        if(!this.accepting || link.closed) return link.close()
        clearTimeout(link.limit)
        this.pending.delete(id)
        this.links.add(link)
        if(!this.host) this.stop()
        this.ui.open(link)
        if(!link.closed)monitor(link,()=>this.ui.metrics?.())
      }
      dc.onmessage=e=>{
        if(!this.links.has(link) || typeof e.data!=='string' || e.data.length>24000) return
        let obj
        try {obj=JSON.parse(e.data)} catch {return}
        if(obj?.type==='ping' && Number.isSafeInteger(obj.n))return link.send({type:'pong',n:obj.n})
        if(obj?.type==='pong')return link.pong?.(obj.n)
        if(obj && typeof obj==='object') this.ui.message(link,obj)
      }
      dc.onclose=()=>link.close()
      dc.onerror=()=>link.close()
    }
    if(this.host) pc.ondatachannel=e=>attach(e.channel)
    else attach(pc.createDataChannel('cloudhop',{ordered:true}))
    return link
  }
  async describe(link) {
    const {pc,id}=link
    const complete=new Promise(r=>pc.onicecandidate=e=>{if(!e.candidate) r()})
    await pc.setLocalDescription()
    if(pc.iceGatheringState!=='complete') await Promise.race([complete,sleep(turn.length?6500:4200)])
    if(link.closed) return
    const {type,sdp}=pc.localDescription
    link.signal=await this.seal({type,sdp:compactSdp(sdp),id,time:Date.now()})
    if(this.accepting && !link.closed) this.ui.code(link.signal)
    return link.signal
  }
  async offer(force=false) {
    await this.init
    if(this.host || !this.accepting) return
    let link=[...this.pending.values()][0]
    if(force && link) {link.close();link=null}
    if(!link) {
      link=this.make(crypto.randomUUID())
      link.ready=this.describe(link)
    }
    const request=await link.ready
    if(!request || link.closed || !this.accepting) return
    this.ui.status('正在寻找房主，等待 P2P 直连…')
    this.send(request)
    clearTimeout(this.tip)
    this.tip=setTimeout(()=>{
      if(this.accepting && !link.closed) this.ui.status('尚未连通。确认房主在等待，或改用手动连接')
    },15000)
  }
  async receive(signal,manual=true) {
    await this.init
    const {type,sdp,id}=await this.unseal(signal.trim())
    if(!this.accepting) return
    if(type!==(this.host?'offer':'answer')) {
      if(manual) throw Error('请粘贴对方的连接码')
      return
    }
    let link=this.pending.get(id)
    if(this.host) {
      if(this.links.size>=7 || this.pending.size>=12) throw Error('连接请求过多')
      if([...this.links].some(l=>l.id===id)) return
      if(!link) {
        link=this.make(id)
        link.ready=link.pc.setRemoteDescription({type,sdp}).then(()=>this.describe(link))
      }
      try {
        const answer=await link.ready
        if(answer && !link.closed) {
          if(manual) this.ui.code(answer)
          else this.send(answer)
        }
      } catch(e){link.close();throw e}
    } else {
      if(!link) throw Error('应答与本次请求不匹配')
      if(!link.pc.remoteDescription) await link.pc.setRemoteDescription({type,sdp})
      if(this.accepting) this.ui.status('已收到应答，正在建立直连…')
    }
  }
  stop() {
    this.accepting=false
    clearTimeout(this.retry)
    clearTimeout(this.tip)
    this.socket?.close()
    this.socket=null
    for (const link of this.pending.values()) link.close()
  }
  close() {
    this.stop()
    for (const link of this.links) link.close()
  }
}
