// GPU translation of 工程/引擎/billow.cpp. The four channels are two
// independent noise fields, periodic Worley cells and layered turbulence.
export async function weather(d,texture){
  const module=d.createShaderModule({label:'云纹',code:`
@group(0) @binding(0) var result:texture_storage_3d<rgba8unorm,write>;
fn hash(v:u32)->u32{
  var h=(v^(v>>16u))*0x7feb352du;
  h=(h^(h>>15u))*0x846ca68bu;
  return h^(h>>16u);
}
fn seed(v:vec3i,n:i32,salt:u32)->u32{
  let q=vec3u((v+vec3i(n))%vec3i(n));
  return hash(q.x*0x9e3779b9u+q.y*0x59bc2633u+q.z*0x85157af5u+salt);
}
fn cell(p:vec3f,n:i32)->f32{
  let a=p*f32(n);
  var r=5.0;
  for(var i=-1;i<=1;i++){
    for(var j=-1;j<=1;j++){
      for(var k=-1;k<=1;k++){
        let b=vec3i(i,j,k);
        let h=seed(vec3i(a)+b,n,41u);
        let c=vec3f(vec3u(h,h>>10u,h>>20u)&vec3u(1023u));
        let v=vec3f(b)+c*(0.928/1023.0)+0.036-fract(a);
        r=min(r,dot(v,v));
      }
    }
  }
  return saturate(1.251-1.451*sqrt(r));
}
fn periodic(p:vec3f,n:i32)->f32{
  let a=p*f32(n);
  let t=smoothstep(vec3f(0.),vec3f(1.),fract(a));
  var sum=0.;
  for(var j=0;j<8;j++){
    let b=vec3i(j&1,(j>>1)&1,j>>2);
    let w=select(vec3f(1.)-t,t,b>vec3i(0));
    sum+=w.x*w.y*w.z*f32(seed(vec3i(a)+b,n,73u)>>8u)/16777216.;
  }
  return sum;
}
@compute @workgroup_size(4,4,4)
fn main(@builtin(global_invocation_id) id:vec3u){
  let j=id.x+128u*(id.y+128u*id.z);
  let p=(vec3f(id)+0.5)/128.;
  let a=0.484*periodic(p,8)+0.251*periodic(p,17)+0.143*periodic(p,32)+0.122*cell(p,26);
  let x=j*7834u+34u;
  let xy=vec2f(f32(hash(x)>>24u),f32(hash(x+3917u)>>24u));
  let zw=vec2f(cell(p,11),saturate((a-0.5)*1.826+0.5));
  textureStore(result,id,vec4f(xy,floor(zw*255.))/255.);
}`})
  const pipeline=await d.createComputePipelineAsync({layout:'auto',compute:{module}})
  const enc=d.createCommandEncoder(),pass=enc.beginComputePass()
  pass.setPipeline(pipeline)
  pass.setBindGroup(0,d.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:texture.createView()}]}))
  pass.dispatchWorkgroups(32,32,32)
  pass.end()
  d.queue.submit([enc.finish()])
  return texture
}
