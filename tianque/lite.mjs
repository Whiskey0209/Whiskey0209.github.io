// WebGL2 travel mode. Share the WASM simulation, camera, collision tree,
// spatial sound and packed geometry with the WebGPU edition.
import {Landscape} from './stream.mjs'

const header=`#version 300 es
precision highp float;
precision highp int;
uniform vec4 eye, rightV, upV, front, sun, weather;
uniform sampler2D grain;
#define time eye.w
`
const atmosphere=`
float noise(vec2 st){return texture(grain,st/256.).r;}
float fbm(vec2 s){
  mat2 m=mat2(1.62,1.31,-1.31,1.62);
  float a=.55*noise(s);s=m*s+7.;
  a+=.27*noise(s);s=m*s+13.;
  return a+.13*noise(s)+.05*noise(s*2.7);
}
vec3 sky(vec3 ray){
  float light=max(dot(ray,sun.xyz),0.);
  vec3 c=mix(vec3(.89,.89,.85),vec3(.19,.42,.63),smoothstep(-.08,.62,ray.y));
  vec2 q=ray.xz/(.18+abs(ray.y)) * 3.+vec2(.063*time,.018*time);
  float vapor=fbm(q);
  float body=smoothstep(.44,.81,vapor)*smoothstep(.02,.32,ray.y);
  c=mix(c,vec3(.98,.96,.9),body*.85);
  c+=vec3(1.,.77,.49)*(.48*pow(light,14.)+.55*pow(light,380.));
  return c;
}
vec3 sea(vec3 ray,float depth,vec3 c){
  // A softly moving cloud deck below the mountain ledges.
  float reach=max(3.,eye.y-9.)/max(.017,-ray.y);
  vec2 q=(eye.xz+ray.xz*reach)*.036+vec2(.048*time,.012*time);
  float a=fbm(q+fbm(q*2.)*.66);
  vec3 cloud=mix(vec3(.44,.59,.73),vec3(1.,.98,.925),smoothstep(.21,.79,a));
  float veil=smoothstep(-11.,19.,depth-reach+(a-.5)*39.)*smoothstep(.015,.24,-ray.y);
  return mix(c,cloud,veil);
}
`
const skyVertex=`
out vec3 direction;
void main(){
  vec2 uv=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
  direction=front.xyz+uv.x*rightV.xyz*rightV.w+uv.y*upV.xyz*upV.w;
  gl_Position=vec4(uv,1.,1.);
}`
const skyFragment=atmosphere+`
in vec3 direction;
out vec4 color;
void main(){
  vec3 r=normalize(direction);
  color=vec4(sea(r,2000.,sky(r))*(1.-.43*weather.x)+weather.z*.17,1.);
}`
const vertex=`
layout(location=0) in vec3 local;
layout(location=1) in vec4 normalMat;
layout(location=2) in vec2 texcoord;
layout(location=3) in vec4 origin;
layout(location=4) in vec4 axisX;
layout(location=5) in vec4 axisY;
layout(location=6) in vec4 axisZ;
out vec3 world,norm;
out vec2 uv;
flat out int material;
void main(){
  vec3 p=local;
  mat3 basis=mat3(axisX.xyz,axisY.xyz,axisZ.xyz);
  material=int(round(normalMat.w*32767.));
  uv=texcoord;
  if(axisX.w==1.){
    float neck=smoothstep(.88,6.13,p.z),tail=smoothstep(1.,12.,-p.z);
    p.x+=neck*(.438*sin(time*1.826-p.z*.448)+.117*sin(time*3.181-p.z*.612));
    p.y+=neck*.247*cos(time*2.412-p.z*.386);
    p.xy+=tail*vec2(.93*sin(p.z*.823+time*3.199),.54*cos(p.z*1.132+time*3.24));
  }else if(material==14||material==37||material==39){
    p.x+=.041*clamp(uv.y,-1.,1.)*sin(time*1.62+p.z*2.4+origin.z);
  }
  norm=basis*normalMat.xyz;
  world=origin.xyz+basis*p*origin.w;
  vec3 d=world-eye.xyz;
  float z=dot(d,front.xyz);
  gl_Position=vec4(dot(d,rightV.xyz)/rightV.w,dot(d,upV.xyz)/upV.w,z-.037,z);
}`
const fragment=atmosphere+`
in vec3 world,norm;
in vec2 uv;
flat in int material;
out vec4 color;
void main(){
  int m=material;
  vec3 d=world-eye.xyz;
  float depth=max(length(d),.001);
  vec3 ray=d/depth;
  vec3 N=normalize(norm+vec3(.0001));
  if(dot(N,ray)>0.)N=-N;
  float nl=max(0.,dot(sun.xyz,N));
  float rim=pow(1.-abs(dot(ray,N)),3.);
  vec2 stone=world.xz*.63+world.y*vec2(.27,.42);
  float variation=noise(stone*5.7);
  vec3 base=vec3(.68,.63,.52);
  float glow=0.,spec=.05;
  if(m==13||m==30||m==74||m==76||(m>=78&&m<=83)){
    float grainy=fbm(stone*.72);
    float stain=smoothstep(.54,.78,grainy+N.y*.22);
    base=mix(vec3(.37,.39,.39),vec3(.69,.61,.48),grainy);
    base=mix(base,vec3(.19,.32,.21),stain*.9)*(.76+.35*variation);
  }else if(m==14||m==21||m==37||m==59||m==64||m==90){
    base=mix(vec3(.055,.17,.14),vec3(.43,.51,.21),variation);
  }else if(m==2||m==12||m==5||m==9||m==15||m==26||m==32||m==38||m==53||m==54){
    base=mix(vec3(.28,.115,.072),vec3(.62,.235,.115),variation);
  }else if(m==7||m==6||m==25||m==33||m==47||m==48||m==60||m==88){
    base=vec3(.075,.125,.17);spec=.2;
  }else if(m==3||m==4||m==11||m==46||m==57||m==77){
    base=vec3(.95,.66,.29);spec=.48;
  }else if(m==8||m==28||m==55||m==63||m==66){
    base=vec3(1.,.71,.31);glow=1.1;
  }else if(m==39||m==91||m==89){
    base=vec3(1.,.62,.58);
  }else if(m==20||m==51||m==62){
    base=vec3(.96,.42,.105);
  }else if(m==49||m==68||m==69||m==70){
    base=vec3(.97,.73,.55);
  }else if(m==40||m==95){
    float w=fbm(world.xz*vec2(1.5,6.)+vec2(time*.32,time*.71));
    base=mix(vec3(.075,.37,.395),vec3(.78,.92,.89),rim+.23*w);
    glow=.29+smoothstep(.7,.88,w)*.36;spec=.32;
  }else if(m==16||m==41||m==56||m==101){
    float w=fbm(vec2((world.x+world.z)*2.,world.y*.35+time*2.7));
    base=mix(vec3(.36,.63,.74),vec3(1.),w);glow=.35;
  }else if(m==17||m==31||m==35||m==36||m==71){
    discard;
  }else if(m==42||m==43||m==44||m==45||m==52||m>=98){
    base=vec3(.78,.75,.67);spec=.12;
    if(m==43)base*=.87+.13*noise(uv*24.);
    glow=.06;
  }
  vec3 lit=base*(vec3(.45,.55,.66)+.22*N.y+vec3(.76,.67,.49)*nl+glow);
  lit+=vec3(1.,.86,.64)*spec*pow(max(0.,dot(reflect(ray,N),sun.xyz)),26.)+rim*.07;
  vec3 haze=mix(vec3(.64,.77,.85),vec3(1.,.92,.79),pow(max(0.,dot(ray,sun.xyz)),4.));
  lit=mix(lit,haze,1.-exp(-depth*.0046));
  if(ray.y<-.015&&world.y<21.&&eye.y>15.)lit=sea(ray,depth,lit);
  if(depth>20.){
    float a=fbm(world.xz*.048+vec2(world.y*.02,time*.027));
    float fog=smoothstep(20.,104.,depth)*smoothstep(.1,.7,a)*smoothstep(-83.,28.,-world.y+18.);
    lit=mix(lit,vec3(.83,.87,.9),fog);
  }
  color=vec4(lit*(1.-.35*weather.x)+weather.z*.23,1.);
}`

function makeProgram(g,vert,frag){
  const p=g.createProgram()
  for(const [type,source] of [[g.VERTEX_SHADER,vert],[g.FRAGMENT_SHADER,frag]]){
    const shader=g.createShader(type)
    g.shaderSource(shader,header+source);g.compileShader(shader)
    if(!g.getShaderParameter(shader,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(shader))
    g.attachShader(p,shader);g.deleteShader(shader)
  }
  g.linkProgram(p)
  if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p))
  return {p,uniforms:['eye','rightV','upV','front','sun','weather'].map(name=>g.getUniformLocation(p,name))}
}
export class Renderer{
  constructor(device,canvas,world){
    this.lite=true;this.canvas=canvas;this.w=world;this.skyLayer=13
    this.gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true})
    if(!this.gl)throw Error('需要 WebGL 2，请用系统浏览器或电脑端 Chrome 打开。')
    this.reset=true
  }
  async init(fail,progress){
    const g=this.gl
    this.canvas.addEventListener('webglcontextlost',()=>fail(Error('图形内存不足，请重新加载')))
    this.sky=makeProgram(g,skyVertex,skyFragment)
    this.solid=makeProgram(g,vertex,fragment)
    const bytes=new Uint8Array(65536)
    let x=4207
    for(let i=0;i<bytes.length;i++){
      x^=x<<13;x^=x>>>17;x^=x<<5;bytes[i]=x&255
    }
    const tex=g.createTexture()
    g.bindTexture(g.TEXTURE_2D,tex)
    g.texImage2D(g.TEXTURE_2D,0,g.R8,256,256,0,g.RED,g.UNSIGNED_BYTE,bytes)
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR)
    this.transforms=g.createBuffer()
    this.scene=await Landscape.create(null,this.w,fail)
    progress(1)
  }
  resize(w,h,q){
    if(this.width===w&&this.height===h&&this.quality===q)return
    this.canvas.width=this.width=w;this.canvas.height=this.height=h
    this.quality=q;this.gl.viewport(0,0,w,h)
  }
  mesh(m,part){
    const g=this.gl,first=part===m.first
    if(!part.vao){
      part.vao=g.createVertexArray()
      g.bindVertexArray(part.vao)
      const buffer=(type,v)=>{
        const b=g.createBuffer()
        g.bindBuffer(type,b);g.bufferData(type,v,g.STATIC_DRAW)
        return b
      }
      if(first)buffer(g.ARRAY_BUFFER,part.points)
      else{
        buffer(g.ARRAY_BUFFER,part.used*32)
        for(let j=0,offset=0;offset<part.used*32;j++){
          g.bufferSubData(g.ARRAY_BUFFER,offset,m.vertices[j])
          offset+=m.vertices[j].length
        }
      }
      buffer(g.ELEMENT_ARRAY_BUFFER,part.indices)
      for(const [slot,size,type,offset] of [[0,3,g.FLOAT,0],[1,4,g.SHORT,12],[2,2,g.FLOAT,20]]){
        g.enableVertexAttribArray(slot)
        g.vertexAttribPointer(slot,size,type,type===g.SHORT,32,offset)
      }
      for(let j=3;j<=6;j++){g.enableVertexAttribArray(j);g.vertexAttribDivisor(j,1)}
    }else g.bindVertexArray(part.vao)
  }
  render(){
    const g=this.gl,s=this.scene,w=this.w
    s.frame(this.quality)
    w._prepare(this.width,this.height,0,1,+this.reset)
    const {u,draws,transforms}=s.collect(0,this.width,this.height)
    const use=program=>{
      g.useProgram(program.p)
      program.uniforms.forEach((location,i)=>{
        const k=i===5?40:i*4
        g.uniform4fv(location,u.subarray(k,k+4))
      })
    }
    g.disable(g.DEPTH_TEST)
    use(this.sky);g.drawArrays(g.TRIANGLES,0,3)
    g.clear(g.DEPTH_BUFFER_BIT);g.enable(g.DEPTH_TEST)
    use(this.solid)
    g.bindBuffer(g.ARRAY_BUFFER,this.transforms)
    g.bufferData(g.ARRAY_BUFFER,transforms,g.STREAM_DRAW)
    for(const {m,part,first,count,ranges} of draws){
      this.mesh(m,part)
      g.bindBuffer(g.ARRAY_BUFFER,this.transforms)
      for(let j=0;j<4;j++)g.vertexAttribPointer(j+3,4,g.FLOAT,false,64,first*64+j*16)
      if(!ranges)g.drawElementsInstanced(g.TRIANGLES,part.n,g.UNSIGNED_INT,0,count)
      else for(let j=0;j<ranges.length;j+=2)g.drawElementsInstanced(g.TRIANGLES,ranges[j+1],g.UNSIGNED_INT,ranges[j]*4,count)
    }
    g.bindVertexArray(null)
    this.reset=false
    s.pump()
  }
}
