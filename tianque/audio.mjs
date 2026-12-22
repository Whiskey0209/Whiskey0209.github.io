import {floats} from './stream.mjs'

// The original stereo mixer runs inside the same WASM world as the listener.
// Feed a short queue to Web Audio so slow graphics frames don't change pitch.
export class Sound {
  constructor(w){
    this.w=w
    this.enabled=true
    this.hold=true
    this.cursor=0
  }
  start(){
    this.ctx=new AudioContext({sampleRate:44100})
    this.ctx.resume()
    this.gain=this.ctx.createGain()
    this.gain.connect(this.ctx.destination)
    this.timer=setInterval(()=>this.fill(),42)
    this.hold=false
    this.fill()
  }
  fill(){
    const c=this.ctx
    if(!c||this.hold||!this.enabled||c.state!=='running')return
    this.cursor=Math.max(this.cursor,c.currentTime+.009)
    while(this.cursor<c.currentTime+.24){
      const n=4096,b=c.createBuffer(2,n,44100),data=floats(this.w,this.w._foley(n),2*n)
      for(let j=0;j<2;j++){
        const channel=b.getChannelData(j)
        for(let i=0;i<n;i++)channel[i]=data[2*i+j]
      }
      const source=c.createBufferSource()
      source.buffer=b
      source.connect(this.gain)
      source.start(this.cursor)
      this.cursor+=b.duration
    }
  }
  sync(s,freeze){
    if(!this.ctx)return
    this.hold=freeze||s[8]||s[9]||s[10]||document.hidden
    this.gain.gain.setTargetAtTime(!this.enabled||this.hold?0:1,this.ctx.currentTime,.02)
  }
}
