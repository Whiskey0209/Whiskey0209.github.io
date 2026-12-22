import {MeshoptDecoder} from './decoder.mjs'

// Independent LOD for the entire world. The original progressive meshes
// always start at vertex zero and can replace this one at any frame boundary.
export async function unpackFirst(bytes,models){
  await MeshoptDecoder.ready
  let offset=0
  const src=new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
  const uint=()=>{const n=src.getUint32(offset,true);offset+=4;return n}
  const take=n=>{const p=offset;offset+=n;return bytes.subarray(p,offset)}
  for(const model of models){
    const used=uint(),n=uint(),opaque=uint(),vb=uint(),ib=uint()
    if(!used||used>1000000||n>6000000||opaque>n||n%3||offset+24+vb+ib>bytes.length)throw Error('首屏模型包损坏')
    const box=Array.from({length:6},()=>{offset+=4;return src.getFloat32(offset-4,true)})
    const raw=new Uint8Array(used*20),indices=new Uint32Array(n)
    MeshoptDecoder.decodeVertexBuffer(raw,used,20,take(vb))
    MeshoptDecoder.decodeIndexBuffer(new Uint8Array(indices.buffer),n,4,take(ib))
    const view=new DataView(raw.buffer)
    const points=new Uint8Array(32*used),f=new Float32Array(points.buffer),s=new Int16Array(points.buffer)
    for(let j=0;j<used;j++){
      const a=j*20,b=j*8
      for(let k=0;k<3;k++){
        f[b+k]=box[k]+view.getUint16(a+k*2,true)*box[k+3]
        s[b*2+6+k]=view.getInt8(a+6+k)*258
      }
      s[b*2+9]=raw[a+9]
      f[b+5]=view.getInt16(a+10,true)/512
      f[b+6]=view.getInt16(a+12,true)/512
      f[b+7]=view.getFloat32(a+16,true)
    }
    model.first={used,n,opaque,points,indices}
  }
  if(bytes.length!==offset)throw Error('首屏包与场景版本不匹配')
}
