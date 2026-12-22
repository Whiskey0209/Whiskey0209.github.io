import {unpackFirst} from './initial.mjs'
import {MeshoptDecoder} from './decoder.mjs'

// A flight can need hundreds of chunks. Retry transient failures, including
// a reset after the headers have arrived, without restarting the whole world.
async function read(url,consume){
  for(let attempt=0;;attempt++){
    const controller=new AbortController()
    const timer=setTimeout(()=>controller.abort(),60000)
    let status=0
    try{
      const response=await fetch(url,{signal:controller.signal,cache:attempt?'reload':'default'})
      status=response.status
      if(!response.ok){
        await response.body?.cancel()
        throw Error('HTTP '+status)
      }
      return await consume(response)
    }catch(e){
      if(attempt>=3||(status>=400&&status<500&&![408,429].includes(status))){
        throw Error('资源加载失败 · '+url+' · '+e.message)
      }
    }finally{clearTimeout(timer)}
    await new Promise(resolve=>setTimeout(resolve,350*2**attempt+Math.random()*250))
  }
}
export function get(url){
  return read(url,async response=>new Response(await response.blob()))
}
export function inflate(url){
  return read(url,async response=>{
    const stream=response.body.pipeThrough(new DecompressionStream('gzip'))
    return new Uint8Array(await new Response(stream).arrayBuffer())
  })
}
export const floats=(wasm,ptr,n)=>new Float32Array(wasm.HEAPU8.buffer,ptr,n)
export const state=w=>floats(w,w._state(),24).slice()

// The packed vertex layout is shared by the vertex shader and the collision
// builder. Never read back a GPU buffer to do a ray test.
export class Landscape {
  constructor(device,world,models,fail){
    this.device=device
    this.world=world
    this.models=models
    this.fail=fail
    this.total=this.active=this.revision=0
    this.wants=new Map()
    this.refine=false
    models.forEach((m,id)=>{
      m.id=id
      m.bolt=m.name.startsWith('分岔电光')
      m.mount=['苍龙','乘风客','执鬃'].includes(m.name)
      m.ready=[]
      m.vertices=[]
      m.bytes=0
      if(device){
        const buffer=(v,usage)=>{
          const b=device.createBuffer({size:v.byteLength,usage:usage|GPUBufferUsage.COPY_DST})
          device.queue.writeBuffer(b,0,v)
          return b
        }
        m.first.buffer=buffer(m.first.points,GPUBufferUsage.VERTEX)
        m.first.index=buffer(m.first.indices,GPUBufferUsage.INDEX)
      }
    })
  }
  async load(m){
    const d=this.device,chunk=m.streams[m.ready.length]
    const {l,used,base,n,vb,size}=chunk
    const bytes=await inflate('mesh/'+m.id+'-'+l+'.bin')
    const points=new Uint8Array((used-base)*32),triangles=new Uint8Array(n*4)
    if(points.length)MeshoptDecoder.decodeVertexBuffer(points,used-base,32,bytes.subarray(0,vb))
    MeshoptDecoder.decodeIndexBuffer(triangles,n,4,bytes.subarray(vb))
    if(!d){
      m.vertices.push(points)
      m.ready.push({...chunk,indices:new Uint32Array(triangles.buffer)})
      m.indices=triangles
      this.total+=size;this.revision++
      return
    }
    if(!m.buffer||m.buffer.size<used*32){
      // Grow with the stream. A distant mountain doesn't need space for L0.
      const capacity=Math.min(m.streams.at(-1).used,Math.ceil(used*1.45))
      const next=d.createBuffer({size:capacity*32,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST})
      let offset=0
      for(const v of m.vertices){
        if(v.length)d.queue.writeBuffer(next,offset,v)
        offset+=v.length
      }
      m.buffer?.destroy()
      m.buffer=next
    }
    if(points.length)d.queue.writeBuffer(m.buffer,base*32,points)
    const index=d.createBuffer({size:triangles.length,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST})
    d.queue.writeBuffer(index,0,triangles)
    m.vertices.push(points)
    m.ready.push({...chunk,index})
    m.indices=triangles
    m.bytes+=points.byteLength+triangles.byteLength
    this.total+=size
    this.revision++
  }
  request(id,level,priority){
    const m=this.models[id]
    if(!this.refine||m.failed)return
    if(!this.device){
      if(m.mount||this.grade===0&&priority>18)return
      level=Math.max(level,2)
    }
    if(m.mount&&this.grade<2){
      if(this.grade===0)return
      level=Math.max(1,level)
    }
    const best=m.ready.at(-1)
    if(best?.min<=level||m.ready.length===m.streams.length)return
    const old=this.wants.get(id)
    this.wants.set(id,{m,level:Math.min(old?.level??4,level),priority:Math.min(old?.priority??Infinity,priority)})
  }
  collect(kind,w,h){
    const a=this.world
    const ptr=a._collect(kind,w,h)
    const u=floats(a,ptr,280).slice()
    const n=a._countGroups(),start=a._batches()/4,inst=a._countInstances()
    const transforms=floats(a,a._transforms(),16*inst).slice()
    const draws=[]
    for(let i=start;i<start+6*n;i+=6){
      const [id,level,first,count]=a.HEAP32.subarray(i,i+4)
      const distance=a.HEAPF32[i+4],bolt=a.HEAP32[i+5]
      const m=this.models[id]
      // Visible, missing base layers precede refinements. Fill shadows last.
      const base=kind===0?0:kind===1?400:kind===-2?1300:800
      const low=this.grade===0
      const secondary=kind!==0&&this.grade<2
      const far=!m.mount&&this.grade<2&&distance>(low?65:162)
      const reduced=far||secondary||low&&m.mount
      const lod=this.grade===2?level:Math.max(level,m.mount?1:low?(distance<10?1:distance<32?2:3):0)
      if(!reduced){
        if(this.device)this.request(id,lod,base+Math.min(distance,320))
        else if(distance<12&&!m.bolt)this.request(id,lod,Math.min(distance,320))
      }
      const part=reduced?m.first:m.ready.find(s=>s.min<=lod)??m.ready.at(-1)??m.first
      let ranges
      if(part!==m.first&&count===1&&part.n>=15360){
        const n=a._cull(id,part.l,first,kind)
        if(n===0)continue
        if(n>0)ranges=new Uint32Array(a.HEAPU8.buffer,a._ranges(),n).slice()
      }
      draws.push({m,part,first,count,bolt,ranges})
    }
    return {u,draws,transforms}
  }
  frame(grade){
    this.grade=grade
    this.wants.clear()
    const w=this.world
    const dist=floats(w,w._distances(),this.models.length).slice()
    const s=state(w)
    const riding=s[0]===2||s[0]===4&&s[12]<16
    let closest,near=Infinity
    for(const m of this.models){
      // The lightning branch can be visible for only one frame.
      if(m.bolt&&s[15]&&this.device)this.request(m.id,0,5)
      if(riding&&m.mount)this.request(m.id,0,s[0]===2?-450:335)
      const d=dist[m.id]
      if(d>52*52&&m.body){
        w._collision(m.id,0)
        m.body=null
      }
      if(d>26*26)continue
      const level=d<12*12?(grade===0?1:0):2
      if(this.device)this.request(m.id,level,20+Math.sqrt(d))
      const best=m.ready.at(-1)??m.first
      if(best!==m.body&&(!m.body||best.min<=level)&&d<near){
        closest=m;near=d
      }
    }
    if(closest){
      const m=closest,s=m.ready.at(-1)??m.first
      let ptr=w._positions(s.used)
      for(const v of s===m.first?[s.points]:m.vertices){w.HEAPU8.set(v,ptr);ptr+=v.length}
      const ix=w._indices(s.n)
      w.HEAPU8.set(s===m.first?new Uint8Array(s.indices.buffer):m.indices,ix)
      w._collision(m.id,1)
      m.body=s
    }
  }
  pump(){
    let demand=[...this.wants.values()].filter(({m,level})=>!m.failed&&m.ready.length<m.streams.length&&!(m.ready.at(-1)?.min<=level))
    this.pending=demand.length
    const rank=({m,priority})=>priority+(m.ready.length?350:0)+m.ready.length*6
    demand.sort((a,b)=>rank(a)-rank(b))
    for(const {m} of demand){
      if(this.active>=(this.grade===0?3:6))break
      if(m.busy)continue
      this.active++;m.busy=true
      this.load(m).then(()=>{
        this.active--;m.busy=false
        this.pump()
      },e=>{
        // Fine streaming failures must never kick the player out of a ride.
        this.active--;m.busy=false;m.failed=true
        console.warn(m.name,e);this.pump()
      })
    }
  }
  static async create(device,world,fail){
    const [models,first]=await Promise.all([get('scene.json').then(r=>r.json()),inflate('first.bin')])
    if(world._init()!==models.length)throw Error('模型清单与世界数据不匹配，请重新构建。')
    await unpackFirst(first,models)
    return new Landscape(device,world,models,fail)
  }
}
