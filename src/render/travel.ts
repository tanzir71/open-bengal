// From reference/lookdev/main.js lamps, shots.js stops and src/render/scene.ts batches.
import * as T from 'three'
import type { Scene } from './scene'
import { TRAVEL } from '../road/tuning'
import type { Journey } from '../road/journey'
import { traffic } from '../sim/ride'
const beamMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;void main(){float d=u.y;float w=mix(.5,.16,d);float a=smoothstep(w,.0,abs(u.x-.5))*smoothstep(0.,.12,1.-d)*pow(d,1.2);gl_FragColor=vec4(vec3(1.,.9,.66)*a*.42,a);}' });
export function travelView(j:Journey,scene:Scene){
  const beam=new T.Mesh(new T.PlaneGeometry(TRAVEL.lightWidthM,TRAVEL.lightLengthM).rotateX(-Math.PI/2).translate(0,0,14),beamMat)
  beam.renderOrder=4
  scene.scene.add(beam)
  const b=scene.batches,world=scene.world
  const ground=(x:number,z:number)=>world.ground(x,z)
  function focus(){
    const p=j.point,r=j.ride, v=j.moving?r.v:0,look=j.look?TRAVEL.lookM:0
    return {x:p.x+look*Math.cos(p.yaw),z:p.z-look*Math.sin(p.yaw),y:j.moving?r.pose.y:ground(p.x,p.z),vx:Math.sin(p.yaw)*v,vz:Math.cos(p.yaw)*v,view:j.moving?TRAVEL.busViewM:TRAVEL.stopViewM}
  }
  const prop=(name:string,a:number,off:number,turn=0,scale=1.12)=>{
    const p=j.site.spot(a,j.site.half+off)
    b.put(name,p.x,ground(p.x,p.z),p.z,p.yaw-Math.PI/2+turn,scale)
  }
  function stop(){
    const f=j.s.feet,p=j.point,big=j.here.kind==='terminal'
    b.put('road_'+j.life.who,p.x,ground(p.x,p.z)+Math.abs(Math.sin(f.stride*2))*0.08,p.z,f.yaw,1.28)
    prop('tea_stall',-10,TRAVEL.shopSetbackM)
    prop('bench',5,7)
    prop('man_lungi',-7,6,.3)
    prop('woman_sari',7,5,-1)
    if(big){
      prop('shop_row',4,13)
      prop('shop_row',20,13)
      prop('coconut_cart',-22,8)
      prop('bus_green',-19,0,Math.PI/2)
      prop('boy',12,5)
      prop('helper',-15,3,1)
      prop('woman_hijab',-4,2)
    }
    prop(j.ticket?.ride.model||'bus_red',11,0,Math.PI/2)
    const t=j.s.t%5
    prop('man_shirt',10-t,2+Math.min(t,3),1)
  }
  const car=(name:string,road:typeof j.site.r,at:number,g:number,lane:number)=>scene.drive(name,road,at,g,lane)
  function actors(){
    const r=j.ride,p=r.pose
    beam.visible=j.moving&&j.mood==='night'
    if(!j.moving)stop()
    else{
      b.put(r.model,p.x,p.y,p.z,p.yaw,1.12,1.12,p.pitch)
      if(j.s.cargo?.job.size==='roof')b.put('cargo_crate',p.x,p.y+3.55,p.z,p.yaw,1.3)
      if(j.s.event?.kind==='crossing'){
        const side=(j.s.elapsed-j.s.event.secs*.5)*12
        b.put('train_loco',p.x+Math.sin(p.yaw)*16+Math.cos(p.yaw)*side,p.y,p.z+Math.cos(p.yaw)*16-Math.sin(p.yaw)*side,p.yaw+Math.PI/2,1.2)
      }
      const truck=j.s.truck
      if(truck){
        const off=truck.mode==='helper'?1.4:0,z=truck.mode==='sacks'?-1.5:1.65
        b.put('sacks',p.x-Math.sin(p.yaw),p.y+1.55,p.z-Math.cos(p.yaw),p.yaw,1.05)
        if(truck.mode!=='driver')b.put('helper_'+j.life.who,p.x+Math.sin(p.yaw)*z+Math.cos(p.yaw)*off,p.y+(off?.52:2.1),p.z+Math.cos(p.yaw)*z-Math.sin(p.yaw)*off,p.yaw,1.05)
      }
      beam.position.set(p.x,p.y+.12,p.z)
      beam.rotation.set(p.pitch,p.yaw,0,'YXZ')
      traffic(r,car)
    }
  }
  let last=''
  function draw(t:number){
    if(last!==j.mood)scene.mood(j.mood),last=j.mood
    scene.draw(focus(),t/1000,actors)
  }
  return {focus,draw}
}
