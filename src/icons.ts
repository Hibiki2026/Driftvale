import {type Item,isBlock} from './blocks.js';
import {blockParts} from './mesh.js';
function canvas(size:number){const c=document.createElement('canvas');c.width=c.height=size;return c;}
type Point=[number,number];
function polygon(ctx:CanvasRenderingContext2D,pts:Point[],fill:string){ctx.beginPath();ctx.moveTo(...pts[0]);for(const p of pts.slice(1))ctx.lineTo(...p);ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
export function itemIcon(atlas:HTMLCanvasElement,it:Item){
  const c=canvas(64),g=c.getContext('2d')!;g.imageSmoothingEnabled=false;
  const tile=canvas(16),t=tile.getContext('2d')!;t.imageSmoothingEnabled=false;
  t.drawImage(atlas,it.id%16*16,Math.floor(it.id/16)*16,16,16,0,0,16,16);
  if(isBlock(it.id)&&it.id!==0){
    const project=(x:number,y:number,z:number):Point=>[32+(x-z)*23,39+(x+z-1)*12-y*28];
    function face(a:Point,b:Point,d:Point,shade:number,override?:string){
      const p:[Point,Point,Point,Point]=[a,b,[b[0]+d[0]-a[0],b[1]+d[1]-a[1]],d];
      g.save();g.beginPath();g.moveTo(...p[0]);for(const q of p.slice(1))g.lineTo(...q);g.closePath();g.clip();
      if(override){g.fillStyle=override;g.fillRect(0,0,64,64);}else{g.transform((b[0]-a[0])/16,(b[1]-a[1])/16,(d[0]-a[0])/16,(d[1]-a[1])/16,a[0],a[1]);g.drawImage(tile,0,0);}
      g.restore();if(shade)polygon(g,p,shade>0?`rgba(255,255,255,${shade})`:`rgba(0,0,0,${-shade})`);
    }
    const parts=blockParts(it.id).slice().sort((a,b)=>a.x+a.z-b.x-b.z||a.y-b.y);
    for(const p of parts){const {x,y,z,w,h,d}=p,X=x+w,Y=y+h,Z=z+d;
      face(project(x,Y,Z),project(X,Y,Z),project(x,y,Z),-.12,it.id===2?'#795b3d':undefined);
      face(project(X,Y,Z),project(X,Y,z),project(X,y,Z),-.32,it.id===2?'#795b3d':undefined);
      face(project(x,Y,z),project(X,Y,z),project(x,Y,Z),.12);
      if(it.id===2){face(project(x,Y,Z),project(X,Y,Z),project(x,Y-.14,Z),-.12);face(project(X,Y,Z),project(X,Y,z),project(X,Y-.14,Z),-.32);}
    }
  }else if(it.id!==0){
    const s=canvas(16),q=s.getContext('2d')!;const rect=(x:number,y:number,w:number,h:number,col=it.color)=>{q.fillStyle=col;q.fillRect(x,y,w,h);};
    const wood='#805934',shine='#ffffff65',dark='#00000048';
    const handle=()=>{for(let i=0;i<9;i++)rect(3+i,13-i,2,2,wood);};
    switch(it.kind){
      case 'pick':handle();rect(3,2,9,2);rect(10,3,3,3);rect(12,6,2,3);rect(2,2,2,2);rect(4,2,6,1,shine);break;
      case 'axe':handle();rect(9,1,5,6);rect(7,2,3,4);rect(12,2,2,4,shine);break;
      case 'shovel':handle();rect(10,1,4,5);rect(9,2,6,3);rect(10,1,3,1,shine);break;
      case 'sword':for(let i=0;i<9;i++)rect(5+i,10-i,3,2);rect(4,8,2,6,wood);rect(5,9,6,2);rect(2,12,3,3,wood);rect(12,1,2,2,shine);break;
      case 'head':rect(3,3,10,3);rect(2,6,12,7);q.clearRect(5,9,6,4);rect(3,3,9,1,shine);break;
      case 'body':rect(3,2,10,3);rect(1,4,4,5);rect(11,4,4,5);rect(4,5,8,9);q.clearRect(6,2,4,2);rect(5,5,6,1,shine);break;
      case 'feet':rect(2,4,4,9);rect(10,4,4,9);rect(1,11,6,3);rect(9,11,6,3);rect(2,4,4,1,shine);rect(10,4,4,1,shine);break;
      case 'bucket':rect(3,4,10,2,'#b4c7d0');rect(4,6,8,7,'#a1b3bb');rect(5,13,6,1,'#71828b');rect(3,5,1,5,'#53636b');rect(12,5,1,5,'#53636b');rect(5,5,6,2,it.id===64?'#4c98ba':it.id===65?'#e46b36':'#4b626a');break;
      case 'food':rect(4,3,8,2);rect(2,5,12,7);rect(4,12,8,2);rect(4,5,7,1,shine);rect(5,11,6,1,dark);break;
      default:if(it.id===49){handle();}else if([51,52].includes(it.id)){rect(3,5,10,6);rect(4,4,8,2);rect(4,5,7,1,shine);}else{rect(6,2,4,2);rect(4,4,8,3);rect(2,7,12,4);rect(4,11,8,2);rect(6,13,4,1);rect(5,4,5,1,shine);rect(9,8,3,4,dark);}break;
    }
    const side=canvas(16),sg=side.getContext('2d')!;sg.drawImage(s,0,0);sg.globalCompositeOperation='source-in';sg.fillStyle='#392f2e';sg.fillRect(0,0,16,16);
    for(let i=4;i>=1;i--)g.drawImage(side,5+i,5+i,52,52);g.drawImage(s,5,5,52,52);
  }return c.toDataURL();
}
