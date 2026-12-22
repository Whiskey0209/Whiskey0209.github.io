// Prefer a stable frame budget to a rapid alternation between two resolutions.
export class Pace {
  constructor(){this.reset()}
  reset(){
    this.scale=1;this.frames=0;this.elapsed=0;this.settle=1.2;this.fast=0
  }
  sample(dt){
    if(dt<=0||dt>.24)return
    if(this.settle>0){this.settle-=dt;return}
    this.frames++;this.elapsed+=dt
    if(this.elapsed<1.1||this.frames<10)return
    const ms=this.elapsed*1000/this.frames
    this.frames=this.elapsed=0
    this.fast=ms<24?this.fast+1:0
    const next=ms>39?Math.max(.7,this.scale-.15):this.fast>=3?Math.min(1,this.scale+.15):this.scale
    if(next!==this.scale){this.scale=next;this.settle=1.4;this.fast=0}
  }
}
