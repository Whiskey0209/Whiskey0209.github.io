import {weather} from './weather.mjs'
import {get,inflate,floats,Landscape} from './stream.mjs'

const HDR='rgba16float',DEPTH='depth32float'
const attr=(shaderLocation,format,offset)=>({shaderLocation,format,offset})
const layouts=[
  {arrayStride:32,attributes:[attr(0,'float32x3',0),attr(1,'snorm16x4',12),attr(2,'float32x2',20),attr(3,'float32',28)]},
  {arrayStride:64,stepMode:'instance',attributes:[0,1,2,3].map(i=>attr(5+i,'float32x4',i*16))}
]
const color=view=>({view,clearValue:[0,0,0,1],loadOp:'clear',storeOp:'store'})
const depth=(view,depthClearValue)=>({view,depthClearValue,depthLoadOp:'clear',depthStoreOp:'store'})
const one=(t,mip=0,layer=0)=>t.createView({dimension:'2d',baseMipLevel:mip,mipLevelCount:1,baseArrayLayer:layer,arrayLayerCount:1})
const film='clouds process track finish'.split(' ')

export class Renderer {
  constructor(device,canvas,world){
    this.d=device; this.canvas=canvas; this.w=world
    this.format=navigator.gpu.getPreferredCanvasFormat()
    this.context=canvas.getContext('webgpu')
    this.context.configure({device,format:this.format,alphaMode:'opaque'})
    this.sampler=device.createSampler({magFilter:'linear',minFilter:'linear',mipmapFilter:'linear'})
    this.repeat=device.createSampler({magFilter:'linear',minFilter:'linear',mipmapFilter:'linear',addressModeU:'repeat',addressModeV:'repeat',addressModeW:'repeat'})
    this.compare=device.createSampler({magFilter:'linear',minFilter:'linear',compare:'less-equal'})
    this.uniforms=new Map(); this.transforms=new Map()
    this.pipes={};this.mips={};this.bindings={}
    this.targets=[]
    this.axes=this.uniform('axes',624)
    this.history=this.uniform('history',208)
  }
  uniform(key,size=1120){
    if(!this.uniforms.has(key))this.uniforms.set(key,this.d.createBuffer({size,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST,label:key}))
    return this.uniforms.get(key)
  }
  write(key,values){
    const buf=this.uniform(key)
    this.d.queue.writeBuffer(buf,0,values)
    return {buffer:buf}
  }
  async init(fail,progress){
    const [scene,bank]=await Promise.all([Landscape.create(this.d,this.w,fail),this.textures(progress,false),this.compile(),
      weather(this.d,this.texture(128,128,'rgba8unorm',false,128,true,true)).then(t=>this.cloud=t)])
    this.scene=scene
    this.install(bank)
  }
  install(bank){
    const enc=this.d.createCommandEncoder()
    for(const [t,layer] of bank.mips)this.mip(enc,t,layer)
    this.d.queue.submit([enc.finish()])
    for(const t of this.bank?.textures??[])t.destroy()
    this.bank=bank
    this.art={...bank.views,10:this.cloud.createView()}
    this.reset=true
  }
  highTextures(){
    if(!this.high)this.high=this.textures(()=>{},true).then(bank=>this.install(bank)).catch(e=>{
      console.warn('保留轻量材质',e)
    })
    return this.high
  }
  async compile(){
    const d=this.d,modules={},p=this.pipes
    const shaders=JSON.parse(new TextDecoder().decode(await inflate('programs.bin')))
    await Promise.all([...film,'cameraVS','shadowVS','arcFS','shade','solid','skyFS','skyVS','copy'].map(async name=>{
      const code=shaders[name]
      const mod=modules[name]=d.createShaderModule({code,label:name})
      const messages=(await mod.getCompilationInfo()).messages.filter(m=>m.type==='error')
      if(messages.length)throw Error(name+' · '+messages[0].lineNum+' '+messages[0].message)
      this.bindings[name]=[...code.matchAll(/@binding\((\d+)\)/g)].map(m=>+m[1])
    }))
    const mod=modules.copy
    const create=async (name,vert,frag)=>{
      const arc=frag==='arcFS',shadow=!frag
      const blend=arc?{color:{srcFactor:'one',dstFactor:'one',operation:'add'},alpha:{srcFactor:'one',dstFactor:'one',operation:'max'}}:undefined
      p[name]=await d.createRenderPipelineAsync({label:name,layout:'auto',
        vertex:{module:modules[vert],buffers:vert==='skyVS'?[]:layouts},
        fragment:shadow?undefined:{module:modules[frag],targets:[{format:HDR,blend}]},
        depthStencil:{format:DEPTH,depthCompare:shadow?'less-equal':'greater-equal',
          depthWriteEnabled:shadow||name==='shade'||name==='solid',depthBias:shadow?1:0,depthBiasSlopeScale:shadow?1.6:0,depthBiasClamp:shadow?.003:0}})
      this.bindings[name]=[...new Set([...this.bindings[vert],...(this.bindings[frag]||[])])]
    }
    await Promise.all([
      create('shadow','shadowVS'),create('sky','skyVS','skyFS'),create('shade','cameraVS','shade'),create('solid','cameraVS','solid'),create('arc','cameraVS','arcFS'),
      ...film.map(async name=>p[name]=await d.createComputePipelineAsync({layout:'auto',label:name,compute:{module:modules[name]}})),
      ...[HDR,'rgba8unorm','rgba8unorm-srgb','rg8unorm',this.format].map(async format=>{
        this.mips[format]=await d.createRenderPipelineAsync({layout:'auto',vertex:{module:mod},fragment:{module:mod,targets:[{format}]}})
      })
    ])
  }
  bind(pass,name,resources){
    const pipeline=this.pipes[name]
    pass.setPipeline(pipeline)
    pass.setBindGroup(0,this.d.createBindGroup({label:name,layout:pipeline.getBindGroupLayout(0),
      entries:this.bindings[name].map(binding=>({binding,resource:resources[binding]}))}))
  }
  copy(enc,src,view,format){
    const p=this.mips[format]
    const pass=enc.beginRenderPass({colorAttachments:[color(view)]})
    pass.setPipeline(p)
    pass.setBindGroup(0,this.d.createBindGroup({layout:p.getBindGroupLayout(0),entries:[{binding:0,resource:this.sampler},{binding:1,resource:src}]}))
    pass.draw(3);pass.end()
  }
  mip(enc,t,layer=0){
    for(let i=1;i<t.mipLevelCount;i++)this.copy(enc,one(t,i-1,layer),one(t,i,layer),t.format)
  }
  texture(width,height,format,levels=false,layers=1,storage=false,volume=false){
    const U=GPUTextureUsage
    return this.d.createTexture({size:[width,height,layers],dimension:volume?'3d':'2d',format,
      mipLevelCount:levels?Math.floor(Math.log2(Math.max(width,height)))+1:1,
      usage:U.TEXTURE_BINDING|U.COPY_DST|(volume?0:U.RENDER_ATTACHMENT)|(storage?U.STORAGE_BINDING:0)})
  }
  async textures(progress,full){
    const d=this.d,views={},textures=[],mips=[],tasks=[]
    const small=full?null:await inflate('preview.bin')
    let pos=0
    const take=n=>{pos+=n;return small.subarray(pos-n,pos)}
    for(const [binding,layers,size] of [[13,6,2048],[18,6,2048],[19,8,1024],[20,6,1024]]){
      const side=full?size:size/4
      const t=this.texture(side,side,size===2048?'rgba8unorm-srgb':'rgba8unorm',true,layers)
      textures.push(t)
      views[binding]=t.createView({dimension:'2d-array'})
      for(let i=0;i<layers;i++){
        let bytes=null
        if(!full){
          const size=new DataView(small.buffer,small.byteOffset+pos,4).getUint32(0,true)
          pos+=4
          bytes=take(size)
        }
        tasks.push({t,i,bytes})
        mips.push([t,i])
      }
    }
    let id=0,done=0
    const images=Array.from({length:4},async()=>{
      while(id<tasks.length){
        const j=id++,{t,i,bytes}=tasks[j]
        const blob=full?await (await get(j+'.webp')).blob():new Blob([bytes],{type:'image/webp'})
        const bitmap=await createImageBitmap(blob,{colorSpaceConversion:'none',premultiplyAlpha:'none'})
        d.queue.copyExternalImageToTexture({source:bitmap},{texture:t,origin:[0,0,i]},[t.width,t.height])
        bitmap.close()
        progress(++done/tasks.length)
      }
    })
    const raw=[['sun',25,2048,1024,HDR,8,4],['pine',12,512,512,'rg8unorm',2,2],['pads',26,3072,3072,'rgba8unorm',4,4]]
    await Promise.all([...images,...raw.map(async ([name,binding,W,H,format,bytes,k])=>{
      const w=full?W:W/k,h=full?H:H/k
      const data=full?await inflate(name+'.bin'):take(w*h*bytes)
      if(data.length!==w*h*bytes)throw Error(name+' 纹理不完整')
      const t=this.texture(w,h,format,true)
      d.queue.writeTexture({texture:t},data,{bytesPerRow:w*bytes},[w,h])
      textures.push(t);mips.push([t,0])
      views[binding]=t.createView()
    })])
    return {views,textures,mips}
  }
  resize(w,h,q,photo=false){
    if(w===this.width&&h===this.height&&q===this.quality&&this.photo===photo)return
    this.photo=photo;this.width=this.canvas.width=w;this.height=this.canvas.height=h;this.quality=q
    for(const t of this.targets)t.destroy()
    this.targets=[]
    const make=(...args)=>{const t=this.texture(...args);this.targets.push(t);return t}
    const shadow=n=>make(n,n,DEPTH)
    this.near=shadow([1024,2048,2304][q])
    this.far=shadow([2304,3584,4096][q])
    this.close=shadow([16,1152,1664][q])
    this.arcDepth=shadow([768,1152,2048][q])
    const vs=photo?.78:[.327,.357,.393][q],ms=photo?.896:[.316,.387,.481][q]
    this.mirror=make(Math.floor(w*ms),Math.floor(h*ms),HDR,true)
    this.mirrorZ=make(this.mirror.width,this.mirror.height,DEPTH)
    this.depth=make(w,h,DEPTH)
    this.image=make(w,h,HDR)
    this.fog=make(Math.floor(w*vs),Math.floor(h*vs),HDR,false,1,true)
    this.average=make(w,h,HDR,true,1,true)
    this.previous=make(w,h,HDR,true,1,true)
    this.current=make(w,h,HDR,true,1,true)
    this.final=make(w,h,'rgba8unorm',false,1,true)
    this.blank=make(1,1,HDR)
    this.reset=true
    this.farStamp=-1
    if(!this.skyMap||q===2&&this.skyMap.width<1280){
      this.skyMap?.destroy()
      const side=q===2?1280:768
      this.skyMap=this.texture(side,side,DEPTH,false,13)
      this.skyLayer=0
      this.axesData=new Float32Array(13*12)
      for(let j=0;j<13;j++){
        const h=(j+.5)/13,a=j*2.399963+.435,x=Math.cos(a),z=Math.sin(a),r=Math.sqrt(1-h*h)
        this.axesData.set([x*r,h,z*r,1,z,0,-x,479,-h*x,r,-h*z,479],j*12)
      }
    }
  }
  draw(encoder,kind,batch,target,layer=0){
    const {u,draws,transforms}=batch,d=this.d
    const shadow=kind<0,mirror=kind===1
    const key=kind===-5?'sky'+layer:'view'+kind
    const resources={0:this.write(key,u),1:this.sampler,2:this.repeat,3:this.compare,4:{buffer:this.axes},...this.art}
    const pass=encoder.beginRenderPass({label:key,
      colorAttachments:shadow?[]:[color(one(mirror?this.mirror:this.image))],
      depthStencilAttachment:depth(shadow?one(target,0,layer):(mirror?this.mirrorZ:this.depth).createView(),shadow?1:0)})
    if(shadow)this.bind(pass,'shadow',resources)
    else{
      Object.assign(resources,{8:this.near.createView(),9:this.far.createView(),11:(mirror?this.blank:this.mirror).createView(),
        21:this.skyMap.createView({dimension:'2d-array'}),24:this.close.createView(),28:this.arcDepth.createView()})
      this.bind(pass,'sky',resources);pass.draw(3)
    }
    if(!this.transforms.has(key))this.transforms.set(key,d.createBuffer({size:Math.max(transforms.byteLength,8192*64),usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST}))
    const buf=this.transforms.get(key)
    d.queue.writeBuffer(buf,0,transforms);pass.setVertexBuffer(1,buf)
    const draw=({m,part,count,first,ranges},lo,hi)=>{
      if(hi<=lo)return
      pass.setVertexBuffer(0,part.buffer??m.buffer)
      pass.setIndexBuffer(part.index,'uint32')
      const issue=(offset,end)=>{
        const n=end-offset
        if(n<=0)return
        pass.drawIndexed(n,count,offset,0,first)
        this.faces+=count*n/3;this.calls++
      }
      if(ranges){
        for(let j=0;j<ranges.length;j+=2)issue(Math.max(ranges[j],lo),Math.min(ranges[j]+ranges[j+1],hi))
      }else issue(lo,hi)
    }
    if(shadow){
      for(const g of draws)if(!g.bolt)draw(g,0,g.part.n)
    }else{
      if(!mirror){
        this.bind(pass,'solid',resources)
        for(const g of draws)if(!g.bolt)draw(g,0,g.part.opaque)
      }
      this.bind(pass,'shade',resources)
      for(const g of draws)if(!g.bolt)draw(g,mirror?0:g.part.opaque,g.part.n)
      if(u[42]>.0001){
        this.bind(pass,'arc',resources)
        for(const g of draws)if(g.bolt)draw(g,0,g.part.n)
      }
    }
    pass.end()
    if(mirror)this.mip(encoder,this.mirror)
  }
  compute(enc,name,uniforms,target,images){
    const pass=enc.beginComputePass({label:name})
    const resources={0:uniforms,1:this.sampler,2:this.repeat,3:this.compare,4:{buffer:this.history}}
    images.forEach((t,i)=>resources[i+8]=t===target?one(t):t?.createView?t.createView():t)
    this.bind(pass,name,resources)
    pass.dispatchWorkgroups(Math.ceil(target.width/8),Math.ceil(target.height/8))
    pass.end()
  }
  render(sample=0,spp=1){
    const {d,w,scene:s,width:W,height:H,quality:q}=this
    this.calls=this.faces=0
    if(q===2)this.highTextures()
    if(!sample)s.frame(q)
    const u=floats(w,w._prepare(W,H,sample,spp,+this.reset),280).slice()
    const main=s.collect(0,W,H)
    const enc=d.createCommandEncoder()
    // Far sunlight and the 13 sky views share the same set of static casters.
    const farUpdate=this.farStamp<0||s.revision!==this.farStamp&&(s.revision-this.farStamp>=32||!s.active)
    if(farUpdate||this.skyLayer<13){
      const far=s.collect(-2,W,H)
      if(farUpdate){
        this.draw(enc,-2,far,this.far)
        this.farStamp=s.revision
      }
      if(this.skyLayer<13){
        const j=this.skyLayer++
        far.u.set(this.axesData.subarray(j*12,j*12+12),16)
        this.draw(enc,-5,far,this.skyMap,j)
        if(this.skyLayer===13)d.queue.writeBuffer(this.axes,0,this.axesData)
      }
    }
    const center=u.slice(28,31)
    const change=this.reset||this.nearStamp!==s.revision||this.center?.some((v,i)=>v!==center[i])
    const moving=Math.hypot(u[0]-u[52],u[1]-u[53],u[2]-u[54])<35||this.moving
    if(change||moving&&!sample){
      this.draw(enc,-1,s.collect(-1,W,H),this.near)
      this.center=center;this.nearStamp=s.revision
    }
    const detail=u.slice(60,63)
    const moved=this.detail?.some((v,i)=>Math.abs(v-detail[i])>.45)
    if(q&&(change||moved||moving&&!sample)){
      this.draw(enc,-3,s.collect(-3,W,H),this.close)
      this.detail=detail
    }else if(q)u.set(this.detail,60)
    main.u.set(u.subarray(60,64),60)
    if(u[42]>.001&&!sample)this.draw(enc,-4,s.collect(-4,W,H),this.arcDepth)
    if(u[45]>.5){
      const reflected=s.collect(1,this.mirror.width,this.mirror.height)
      reflected.u.set(u.subarray(60,64),60)
      this.draw(enc,1,reflected)
    }
    this.draw(enc,0,main)
    const view=this.write('frame',u)
    const mist=u.slice()
    if(spp===1){mist[38]=q===2?1.37:1;mist[47]=1}
    this.compute(enc,'clouds',this.write('mist',mist),this.fog,[this.depth,this.art[10],this.fog,this.far])
    const acc=sample%2?this.current:this.average
    this.compute(enc,'process',view,acc,[this.image,this.depth,this.fog,acc,this.art[10],sample%2?this.average:this.current])
    if(sample===spp-1){
      let output=acc
      if(spp===1){
        this.write('history',floats(w,w._lastView(),52))
        this.compute(enc,'track',view,this.current,[acc,this.previous,this.image,this.depth,this.current])
        output=this.current
        ;[this.previous,this.current]=[this.current,this.previous]
      }
      this.mip(enc,output)
      this.compute(enc,'finish',view,this.final,[output,this.final,this.depth])
      this.copy(enc,this.final.createView(),this.context.getCurrentTexture().createView(),this.format)
    }
    d.queue.submit([enc.finish()])
    this.reset=false
    s.pump()
  }
}
