import type {MeshData} from './mesh.js';
import {boxMesh,blockParts} from './mesh.js';

// Ten original, cumulative pixel-art fracture stages in unused atlas tiles.
export const CRACK_TILE=240,CRACK_STAGES=10;
const branches:number[][][]=[
  [[8,8],[7,7],[6,8],[5,7]],
  [[7,7],[8,5],[7,3]],
  [[8,8],[10,9],[11,8],[13,9]],
  [[5,7],[4,5],[2,6],[0,4]],
  [[8,8],[8,11],[6,12],[5,15]],
  [[8,5],[10,4],[11,1],[13,0]],
  [[11,8],[12,6],[14,5],[15,3]],
  [[4,5],[3,3],[4,1],[2,0]],
  [[8,11],[11,12],[12,14],[15,15]],
  [[6,12],[3,11],[2,13],[0,12]], 
];
export function crackStage(progress:number){return Math.max(0,Math.min(CRACK_STAGES-1,Math.floor(progress*CRACK_STAGES)));}
export function crackPixels(stage:number){
  const pixels=new Uint8Array(256);
  const put=(x:number,y:number)=>{if(x>=0&&x<16&&y>=0&&y<16)pixels[y*16+x]=1;};
  function line(x:number,y:number,X:number,Y:number){const dx=Math.abs(X-x),dy=-Math.abs(Y-y),sx=x<X?1:-1,sy=y<Y?1:-1;let e=dx+dy;for(;;){put(x,y);if(x===X&&y===Y)break;const twice=2*e;if(twice>=dy){e+=dy;x+=sx;}if(twice<=dx){e+=dx;y+=sy;}}}
  for(let i=0;i<=Math.max(0,Math.min(CRACK_STAGES-1,Math.floor(stage)));i++){const p=branches[i];for(let j=1;j<p.length;j++)line(...p[j-1] as [number,number],...p[j] as [number,number]);}
  return pixels;
}
export function crackMesh(block:number,stage:number):MeshData{
  // Follow the real cuboid shape of doors, ladders and other partial blocks.
  const tile=CRACK_TILE+Math.max(0,Math.min(CRACK_STAGES-1,stage|0)),eps=.003;
  return boxMesh(blockParts(block).map(p=>({x:p.x-eps,y:p.y-eps,z:p.z-eps,w:p.w+2*eps,h:p.h+2*eps,d:p.d+2*eps,id:tile})));
}
