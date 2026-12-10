import {B} from './blocks.js';
import {HEIGHT} from './terrain.js';
export type MovementWorld={get(x:number,y:number,z:number):number;solid(x:number,y:number,z:number):boolean;ready(x:number,z:number):boolean};
export type Body={x:number;y:number;z:number;vy:number;ground:boolean};
export type Liquid={id:number;surface:number};
const R=.28,H=1.75,EPS=.001;
export function bodyCollision(world:MovementWorld,x:number,y:number,z:number){
  for(let i=Math.floor(x-R+EPS);i<=Math.floor(x+R-EPS);i++)for(let j=Math.floor(y+EPS);j<=Math.floor(y+H-EPS);j++)for(let k=Math.floor(z-R+EPS);k<=Math.floor(z+R-EPS);k++)if(world.solid(i,j,k))return true;
  return false;
}
export function liquidContact(world:MovementWorld,p:Body):Liquid|null{
  let result:Liquid|null=null;
  // Feet remain immersed until they actually leave the water surface. Sample
  // the body footprint too, so swimming doesn't flicker when brushing a bank.
  for(const [dx,dz] of [[0,0],[-.22,0],[.22,0],[0,-.22],[0,.22]]){
    const x=p.x+dx,z=p.z+dz;
    for(const dy of [.03,.8]){
      const y=Math.floor(p.y+dy),id=world.get(x,y,z);
      if(id!==B.WATER&&id!==B.LAVA)continue;
      let top=y+1;while(top<HEIGHT&&world.get(x,top,z)===id)top++;
      if(!result||id===B.LAVA&&result.id!==B.LAVA||id===result.id&&top>result.surface)result={id,surface:top};
      break;
    }
  }
  return result;
}
function canRise(world:MovementWorld,p:Body,y:number){
  const n=Math.max(1,Math.ceil((y-p.y)/.12));
  for(let i=1;i<=n;i++)if(bodyCollision(world,p.x,p.y+(y-p.y)*i/n,p.z))return false;
  return true;
}
export function tryWaterExit(world:MovementWorld,p:Body,x:number,z:number,liquid:Liquid){
  if(liquid.id!==B.WATER||p.y<liquid.surface-.88||!world.ready(x,z))return false;
  // A bank may be one block above the surface. Never climb taller walls or
  // bypass an overhang; the original position and landing must both be clear.
  for(let y=Math.floor(p.y+EPS)+1;y<=Math.min(liquid.surface+1.001,p.y+1.9);y++){
    if(y<liquid.surface||bodyCollision(world,x,y,z)||!bodyCollision(world,x,y-.035,z)||!canRise(world,p,y))continue;
    p.x=x;p.y=y;p.z=z;p.vy=0;p.ground=true;return true;
  }
  return false;
}
function vertical(world:MovementWorld,p:Body,dy:number){
  let remaining=dy;
  while(Math.abs(remaining)>1e-7){
    const step=Math.sign(remaining)*Math.min(.14,Math.abs(remaining)),start=p.y,target=start+step;
    if(!bodyCollision(world,p.x,target,p.z)){p.y=target;remaining-=step;continue;}
    let lo=0,hi=1;
    for(let i=0;i<12;i++){const mid=(lo+hi)/2;if(bodyCollision(world,p.x,start+step*mid,p.z))hi=mid;else lo=mid;}
    p.y=start+step*lo;p.vy=0;p.ground=step<0;return true;
  }
  p.ground=bodyCollision(world,p.x,p.y-.035,p.z)&&dy<=0;
  return false;
}
export function advanceMovement(world:MovementWorld,p:Body,opts:{dx:number;dz:number;up:boolean;down:boolean;forward:boolean;creative:boolean;ladder:boolean},dt:number,peak:number){
  const initial=liquidContact(world,p);let climbed=false;
  const slide=(x:number,z:number)=>{
    if(!world.ready(x,z))return;
    if(!bodyCollision(world,x,p.y,z)){p.x=x;p.z=z;return;}
    if(!opts.creative&&!opts.down&&initial&&tryWaterExit(world,p,x,z,initial))climbed=true;
  };
  if(Math.abs(opts.dx)>1e-8)slide(p.x+opts.dx,p.z);
  if(Math.abs(opts.dz)>1e-8)slide(p.x,p.z+opts.dz);
  const liquid=liquidContact(world,p);
  if(climbed)return {liquid,swimming:!!liquid,peak:p.y,fallDamage:0};
  const wasGround=p.ground;
  if(opts.creative)p.vy=(Number(opts.up)-Number(opts.down))*6;
  else if(liquid){
    p.ground=false;peak=p.y;
    if(opts.down)p.vy=-3;
    else if(opts.up)p.vy=p.y>=liquid.surface-.72?6.6:4;
    else {
      // Float with head clear of the surface; only the down button dives.
      const target=liquid.surface-.62;
      p.vy=Math.max(-1.5,Math.min(3.2,(target-p.y)*5));
    }
  }else if(opts.ladder){p.vy=opts.down?-3:opts.up||opts.forward?3:0;peak=p.y;}
  else {
    if(opts.up&&p.ground){p.vy=7.5;p.ground=false;peak=p.y;}
    p.vy=Math.max(-22,p.vy-21*dt);
  }
  const dy=p.vy*dt;
  if(p.y+dy>HEIGHT+24){p.y=HEIGHT+24;p.vy=0;p.ground=false;}
  else vertical(world,p,dy);
  const after=liquidContact(world,p);
  let fallDamage=0;
  if(after||liquid||opts.creative||opts.ladder)peak=p.y;
  else if(p.ground){if(!wasGround&&peak-p.y>4)fallDamage=Math.floor(peak-p.y-3);peak=p.y;}
  else peak=Math.max(peak,p.y);
  return {liquid:after||liquid,swimming:!!after,peak,fallDamage};
}
