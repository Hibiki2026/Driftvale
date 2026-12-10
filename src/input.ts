export const HOLD_MS=250;
export class PressGesture {
  pointer=-1; startX=0; startY=0; since=0;
  mode:'idle'|'pending'|'look'|'mine'='idle';
  begin(id:number,x:number,y:number,now:number){if(this.pointer>=0)return false;this.pointer=id;this.startX=x;this.startY=y;this.since=now;this.mode='pending';return true;}
  move(x:number,y:number,now:number){if(this.mode==='pending'){if(now-this.since>=HOLD_MS)this.mode='mine';else if(Math.hypot(x-this.startX,y-this.startY)>7)this.mode='look';}return this.mode;}
  held(now:number){if(this.mode==='pending'&&now-this.since>=HOLD_MS)this.mode='mine';return this.mode==='mine';}
  end(now:number,cancel=false){const tap=!cancel&&this.mode==='pending'&&now-this.since<HOLD_MS;this.reset();return tap;}
  reset(){this.pointer=-1;this.mode='idle';}
}

export class Input {
  keys=new Set<string>();lookX=0;lookY=0;locked=false;lastX=0;lastY=0;
  primary=new PressGesture();mineButton=new PressGesture();primaryTouch=false;
  active=()=>false;onAction=(s:string)=>{};onTap=(x:number,y:number)=>{};
  constructor(public canvas:HTMLCanvasElement){
    const prevent=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyC','KeyF','KeyG','KeyR','KeyE','KeyP','Escape','ShiftLeft','ShiftRight'];
    const code=(e:KeyboardEvent)=>e.code||(/^[a-z]$/i.test(e.key)?'Key'+e.key.toUpperCase():/^[1-9]$/.test(e.key)?'Digit'+e.key:e.key===' '?'Space':e.key);
    const editable=(t:EventTarget|null)=>t instanceof Element&&!!t.closest('input,textarea,select,[contenteditable="true"]');
    window.addEventListener('keydown',e=>{if(editable(e.target))return;const c=code(e);if(this.active()||['Escape','KeyE','KeyP'].includes(c)){if(prevent.includes(c)||/^Digit[1-9]$/.test(c))e.preventDefault();this.keys.add(c);if(!e.repeat)this.onAction(c);}});
    window.addEventListener('keyup',e=>{this.keys.delete(code(e));if(code(e)==='KeyF')this.onAction('stopMine');});
    window.addEventListener('blur',()=>this.clear());
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.clear();});
    for(const event of ['selectstart','contextmenu','dragstart'])document.addEventListener(event,e=>{if(this.active()&&!editable(e.target))e.preventDefault();},true);
    this.noNativeTouch(canvas);
    canvas.addEventListener('pointerdown',e=>{
      if(!this.active())return;e.preventDefault();
      if(e.pointerType!=='touch')canvas.focus({preventScroll:true});
      if(e.button===2){this.onAction('place');return;}
      if(e.button!==0||!this.primary.begin(e.pointerId,e.clientX,e.clientY,performance.now()))return;
      this.primaryTouch=e.pointerType==='touch'||e.pointerType==='pen';this.lastX=e.clientX;this.lastY=e.clientY;
      try{canvas.setPointerCapture(e.pointerId);}catch{}
    });
    canvas.addEventListener('pointermove',e=>{
      if(!this.active())return;
      if(this.locked){this.lookX+=e.movementX;this.lookY+=e.movementY;return;}
      if(e.pointerId!==this.primary.pointer)return;
      e.preventDefault();
      const dx=e.clientX-this.lastX,dy=e.clientY-this.lastY;this.lastX=e.clientX;this.lastY=e.clientY;
      if(this.primary.move(e.clientX,e.clientY,performance.now())==='look'){this.lookX+=dx;this.lookY+=dy;}
    });
    const finish=(e:PointerEvent,cancel=false)=>{
      if(e.pointerId!==this.primary.pointer)return;
      if(!cancel&&this.active())e.preventDefault();
      const touch=this.primaryTouch,x=this.primary.startX,y=this.primary.startY,tap=this.primary.end(performance.now(),cancel);this.primaryTouch=false;
      if(this.active()){if(tap){if(touch)this.onTap(x,y);else this.onAction('attack');}this.onAction('stopMine');}
    };
    window.addEventListener('pointerup',e=>finish(e));
    window.addEventListener('pointercancel',e=>finish(e,true));
    canvas.addEventListener('lostpointercapture',e=>finish(e,true));
    canvas.addEventListener('dblclick',e=>{if(!this.active()||!canvas.requestPointerLock||navigator.maxTouchPoints>0)return;try{const p=canvas.requestPointerLock();if(p&&typeof p.catch==='function')p.catch(()=>{});}catch{}});
    document.addEventListener('pointerlockchange',()=>{this.locked=document.pointerLockElement===canvas;if(!this.locked){this.primary.reset();this.onAction('stopMine');}});
    canvas.addEventListener('wheel',e=>{if(this.active()){e.preventDefault();this.onAction(e.deltaY>0?'next':'prev');}},{passive:false});
    document.querySelectorAll<HTMLButtonElement>('[data-key]').forEach(b=>this.hold(b,b.dataset.key!));
    this.hold(document.getElementById('jump')!,'Space');
    this.hold(document.getElementById('down')!,'KeyC');
    this.placeControl(document.getElementById('place')!);
    document.getElementById('useBtn')!.addEventListener('click',()=>{if(this.active())this.onAction('use');});
    const mine=document.getElementById('mine')!;this.noNativeTouch(mine);
    mine.addEventListener('pointerdown',e=>{if(!this.active()||e.button!==0)return;e.preventDefault();if(this.mineButton.begin(e.pointerId,e.clientX,e.clientY,performance.now()))try{mine.setPointerCapture(e.pointerId);}catch{}});
    const finishButton=(e:PointerEvent,cancel=false)=>{if(e.pointerId!==this.mineButton.pointer)return;const tap=this.mineButton.end(performance.now(),cancel);if(this.active()){if(tap)this.onAction('attack');this.onAction('stopMine');}};
    window.addEventListener('pointerup',e=>finishButton(e));
    window.addEventListener('pointercancel',e=>finishButton(e,true));
    mine.addEventListener('lostpointercapture',e=>finishButton(e as PointerEvent,true));
    mine.addEventListener('click',e=>{if(e.detail===0&&this.active())this.onAction('attack');});
    document.getElementById('invBtn')!.addEventListener('click',()=>this.onAction('KeyE'));
  }
  placeControl(el:HTMLElement){
    let pointer=-1,touch=-1,last=-Infinity;
    const begin=()=>{if(!this.active()||this.keys.has('TouchPlace'))return;this.keys.add('TouchPlace');last=performance.now();this.onAction('place');};
    const end=()=>{pointer=-1;touch=-1;this.keys.delete('TouchPlace');};
    el.addEventListener('pointerdown',e=>{if(!this.active()||e.button!==0)return;e.preventDefault();pointer=e.pointerId;begin();try{el.setPointerCapture(e.pointerId);}catch{}});
    const release=(e:PointerEvent)=>{if(e.pointerId===pointer)end();};
    window.addEventListener('pointerup',release);window.addEventListener('pointercancel',release);el.addEventListener('lostpointercapture',release);
    el.addEventListener('touchstart',e=>{if(!this.active())return;e.preventDefault();if(touch<0&&e.changedTouches.length){touch=e.changedTouches[0].identifier;begin();}},{passive:false});
    const touchEnd=(e:TouchEvent)=>{for(let i=0;i<e.changedTouches.length;i++)if(e.changedTouches[i].identifier===touch){if(e.cancelable)e.preventDefault();end();break;}};
    el.addEventListener('touchend',touchEnd,{passive:false});el.addEventListener('touchcancel',touchEnd,{passive:false});
    el.addEventListener('contextmenu',e=>e.preventDefault());
    el.addEventListener('click',()=>{if(this.active()&&performance.now()-last>400){last=performance.now();this.onAction('place');}});
    window.addEventListener('blur',end);document.addEventListener('visibilitychange',()=>{if(document.hidden)end();});
  }
  noNativeTouch(el:HTMLElement){const prevent=(e:Event)=>{if(this.active()&&e.cancelable)e.preventDefault();};el.addEventListener('touchstart',prevent,{passive:false});el.addEventListener('touchmove',prevent,{passive:false});el.addEventListener('contextmenu',prevent);}
  hold(el:HTMLElement,key:string,action?:string){
    let pointer=-1,touch=-1;
    const begin=()=>{if(!this.active()||this.keys.has(key))return;this.keys.add(key);if(action)this.onAction(action);};
    const finish=()=>{pointer=-1;touch=-1;this.keys.delete(key);};
    el.addEventListener('pointerdown',e=>{if(!this.active()||e.button!==0||pointer>=0)return;e.preventDefault();pointer=e.pointerId;begin();try{el.setPointerCapture(e.pointerId);}catch{}});
    const release=(e:PointerEvent)=>{if(e.pointerId===pointer)finish();};
    window.addEventListener('pointerup',release);window.addEventListener('pointercancel',release);el.addEventListener('lostpointercapture',release);
    el.addEventListener('touchstart',e=>{if(!this.active())return;if(e.cancelable)e.preventDefault();if(touch<0&&e.changedTouches.length){touch=e.changedTouches[0].identifier;begin();}},{passive:false});
    const touchEnd=(e:TouchEvent)=>{for(let i=0;i<e.changedTouches.length;i++)if(e.changedTouches[i].identifier===touch){if(e.cancelable)e.preventDefault();finish();break;}};
    el.addEventListener('touchend',touchEnd,{passive:false});el.addEventListener('touchcancel',touchEnd,{passive:false});
    el.addEventListener('contextmenu',e=>e.preventDefault());
    window.addEventListener('blur',finish);document.addEventListener('visibilitychange',()=>{if(document.hidden)finish();});
    if(action)el.addEventListener('click',e=>{if(e.detail===0&&this.active())this.onAction(action);});
  }
  mining(){const now=performance.now();return this.primary.held(now)||this.mineButton.held(now);}
  touchMiningPoint(){return this.primaryTouch&&this.primary.mode==='mine'?[this.primary.startX,this.primary.startY] as const:null;}
  clear(){this.primaryTouch=false;this.keys.clear();this.primary.reset();this.mineButton.reset();this.lookX=this.lookY=0;if(document.pointerLockElement)document.exitPointerLock?.();}
}
