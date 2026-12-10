import {B,isBlock,isSolid} from './blocks.js';
import {HEIGHT} from './terrain.js';
import {boxMesh} from './mesh.js';
export type Vec=[number,number,number];
export type Hit={x:number;y:number;z:number;prev:Vec;id:number;t:number;normal:Vec};
type Read=(x:number,y:number,z:number)=>number;
export function traceBlock(read:Read,origin:{x:number;y:number;z:number},direction:number[],reach=6.1):Hit|null{
  const pos=[origin.x,origin.y,origin.z],length=Math.hypot(...direction);
  if(!Number.isFinite(length)||length===0)return null;
  const d=direction.map(a=>a/length),v=pos.map(Math.floor) as Vec;
  const step=d.map(a=>a>=0?1:-1),delta=d.map(a=>a===0?Infinity:Math.abs(1/a));
  const next=d.map((a,i)=>a===0?Infinity:(v[i]+(step[i]>0?1:0)-pos[i])/a);
  let prev=[...v] as Vec,normal:Vec=[0,0,0],t=0;
  for(let i=0;i<64&&t<=reach;i++){
    const id=read(...v);
    if(id&&id!==B.WATER&&id!==B.LAVA)return {x:v[0],y:v[1],z:v[2],prev,id,t,normal};
    prev=[...v] as Vec;
    const axis=next[0]<=next[1]?(next[0]<=next[2]?0:2):(next[1]<=next[2]?1:2);
    t=next[axis];v[axis]+=step[axis];next[axis]+=delta[axis];normal=[0,0,0];normal[axis]=-step[axis];
  }return null;
}
export const placeId=(item:number)=>item===64?B.WATER:item===65?B.LAVA:isBlock(item)&&item!==B.BEDROCK?item:0;
export const replaceable=(id:number)=>[0,B.WATER,B.LAVA,B.HERB,B.BERRY].includes(id);
type PlacementWorld={get:Read;ready:(x:number,z:number)=>boolean;set:(x:number,y:number,z:number,id:number)=>boolean};
export type Placement={ok:true;pos:Vec;block:number}|{ok:false;reason:string};
export function placementAt(world:Pick<PlacementWorld,'get'|'ready'>,hit:Hit|null,item:number,overlaps:(x:number,y:number,z:number)=>boolean):Placement{
  const block=placeId(item);if(!block)return {ok:false,reason:'設置できるブロックを選んでください'};
  if(!hit)return {ok:false,reason:'近くのブロックに照準を合わせてください'};
  if(!hit.normal.some(Boolean))return {ok:false,reason:'ブロックから少し離れてください'};
  const pos:Vec=replaceable(hit.id)?[hit.x,hit.y,hit.z]:[hit.x+hit.normal[0],hit.y+hit.normal[1],hit.z+hit.normal[2]];
  const [x,y,z]=pos;
  if(y<=0||y>=HEIGHT)return {ok:false,reason:'建築できる高さの範囲外です'};
  if(!world.ready(x,z))return {ok:false,reason:'地形の読み込み中です'};
  const old=world.get(x,y,z);
  if(!replaceable(old)||old===block)return {ok:false,reason:'その場所には置けません'};
  if(isSolid(block)&&overlaps(x,y,z))return {ok:false,reason:'自分の体と重なる場所には置けません'};
  return {ok:true,pos,block};
}
export function commitPlacement(world:PlacementWorld,hit:Hit|null,item:number,overlaps:(x:number,y:number,z:number)=>boolean):Placement{
  const result=placementAt(world,hit,item,overlaps);
  if(!result.ok)return result;
  return world.set(...result.pos,result.block)?result:{ok:false,reason:'設置できませんでした。別の面を狙ってください'};
}
export const PREVIEW_TILE=250;
export function placementOutline(){
  const parts:{x:number;y:number;z:number;w:number;h:number;d:number;id:number}[]=[];
  const a=-.012,b=1.012,w=.018;
  for(const y of [a,b])for(const z of [a,b])parts.push({x:a,y,z,w:1.042,h:w,d:w,id:PREVIEW_TILE});
  for(const x of [a,b])for(const z of [a,b])parts.push({x,y:a,z,w,h:1.042,d:w,id:PREVIEW_TILE});
  for(const x of [a,b])for(const y of [a,b])parts.push({x,y,z:a,w,h:w,d:1.042,id:PREVIEW_TILE});
  const mesh=boxMesh(parts);mesh.light.fill(1.5);return mesh;
}

// Match the renderer's vertical 60-degree FOV and aspect ratio for direct touch targeting.
export function screenRay(yaw:number,pitch:number,nx:number,ny:number,aspect:number):Vec{
  const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch),scale=Math.tan(Math.PI/6);
  const h=nx*scale*aspect,v=ny*scale;
  const d:Vec=[sy*cp+cy*h-sy*sp*v,sp+cp*v,-cy*cp+sy*h+cy*sp*v];
  const len=Math.hypot(...d);return [d[0]/len,d[1]/len,d[2]/len];
}
