// 零外部素材的 Web Audio 轻量音效合成。
let ctx
function getCtx(){
  const AudioCtx=window.AudioContext||window.webkitAudioContext
  if(!AudioCtx)return null
  ctx??=new AudioCtx()
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
  return ctx
}
function beep(c,freq,start,dur,gain=.05,type='sine',endFreq=null){
  const o=c.createOscillator(),g=c.createGain()
  o.type=type
  o.frequency.setValueAtTime(freq,start)
  if(endFreq)o.frequency.exponentialRampToValueAtTime(endFreq,start+dur)
  g.gain.setValueAtTime(gain,start)
  g.gain.exponentialRampToValueAtTime(.0001,start+dur)
  o.connect(g).connect(c.destination)
  o.start(start);o.stop(start+dur+.01)
}
function noise(c,start,dur,gain=.08,cutoff=1800){
  const len=Math.max(1,Math.floor(c.sampleRate*dur))
  const buf=c.createBuffer(1,len,c.sampleRate)
  const data=buf.getChannelData(0)
  for(let i=0;i<len;i++)data[i]=(Math.random()*2-1)*(1-i/len)
  const src=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain()
  src.buffer=buf
  f.type='bandpass';f.frequency.value=cutoff;f.Q.value=1.2
  g.gain.setValueAtTime(gain,start)
  g.gain.exponentialRampToValueAtTime(.0001,start+dur)
  src.connect(f).connect(g).connect(c.destination)
  src.start(start)
}
export function playSound(kind,muted=false){
  if(muted)return
  try{
    const c=getCtx()
    if(!c)return
    const t=c.currentTime
    if(kind==='click')return beep(c,620,t,.055,.035,'triangle',780)
    if(kind==='card'){
      noise(c,t,.065,.09,1900)
      beep(c,260,t,.05,.04,'triangle',140)
      return
    }
    if(kind==='bomb'){
      noise(c,t,.26,.16,420)
      beep(c,150,t,.28,.11,'sawtooth',42)
      beep(c,92,t+.03,.24,.09,'sine',36)
      return
    }
    if(kind==='meld'){
      beep(c,523,t,.08,.055,'triangle')
      beep(c,659,t+.065,.11,.055,'triangle')
      return
    }
    if(kind==='turn'){
      beep(c,660,t,.09,.045,'sine')
      beep(c,880,t+.08,.12,.045,'sine')
      return
    }
    if(kind==='win'){
      [523.25,659.25,783.99,1046.5].forEach((f,i)=>beep(c,f,t+i*.085,.18,.06,'triangle'))
      return
    }
    if(kind==='dice'){
      [0,.06,.12].forEach((d,i)=>noise(c,t+d,.04,.065,1200+i*350))
      return
    }
    if(kind==='chat'){
      beep(c,880,t,.07,.04,'sine',1120)
      return
    }
    if(kind==='join'){
      beep(c,587,t,.08,.045,'sine')
      beep(c,880,t+.075,.11,.045,'sine')
      return
    }
    beep(c,typeof kind==='number'?kind:520,t,.14,.045,'sine')
  }catch{}
}
