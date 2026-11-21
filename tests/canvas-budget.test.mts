import test from 'node:test';
import assert from 'node:assert/strict';
import { COLS, ROWS, createWave, waveCell } from '../src/wave.mts';

test('retained canvas matches full renderer and redraws only changed cells', () => {
  const w=465,h=100,initial=new Uint8Array(w*h);
  const pixels=initial.slice();
  let paintCount=0,bgCount=0;
  const ctx={fillStyle:'#000000',fillRect(x:number,y:number,width:number,height:number){
    paintCount++;
    if(width===w&&height===h)bgCount++;
    const value=parseInt(this.fillStyle.slice(1,3),16);
    for(let row=y;row<y+height;row++) pixels.fill(value,row*w+x,row*w+x+width);
  }};
  const canvas={getContext:()=>ctx,clientWidth:w,clientHeight:h,width:w,height:h};
  let raf:FrameRequestCallback|undefined;
  const saved=new Map<string,PropertyDescriptor|undefined>();
  const globals={
    window:{setTimeout},document:{hidden:false,addEventListener(){}},
    devicePixelRatio:1,ResizeObserver:undefined,addEventListener(){},
    matchMedia:()=>({matches:false,addEventListener(){}}),
    crypto:{getRandomValues:(array:Uint32Array)=>{ array[0]=39;return array; }},
    performance:{now:()=>0},
    requestAnimationFrame:(cb:FrameRequestCallback)=>{raf=cb;return 1;},
    cancelAnimationFrame:()=>{},
  };
  for(const [key,value] of Object.entries(globals)){
    saved.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
    Object.defineProperty(globalThis,key,{configurable:true,value});
  }
  try{
    const animate=createWave(canvas as unknown as HTMLCanvasElement);
    assert.equal(paintCount,COLS*ROWS+1);
    animate(true);
    paintCount=0; bgCount=0;
    const baseline=new Uint8Array(w*h).fill(8);
    const pitch=Math.min(w/(COLS+2.5),h/(ROWS+2)), tile=Math.max(1,Math.floor(pitch-Math.max(1,pitch*0.19)));
    const left=(w-(COLS-1)*pitch-tile)/2,top=(h-(ROWS-1)*pitch-tile)/2;
    const idle=[18,21,25,29,33];
    let frames=0;
    for(let t=10;t<7650;t+=34){
      assert.ok(raf);raf(t);
      frames++;
      for(let c=0;c<COLS;c++)for(let r=0;r<ROWS;r++){
        const base=idle[(c*13+r*17+c*r)%idle.length]!;
        const x=Math.round(left+c*pitch),y=Math.round(top+r*pitch);
        const gray=Math.round(base+(255-base)*waveCell(c,r,t,39));
        for(let row=y;row<y+tile;row++)baseline.fill(gray,row*w+x,row*w+x+tile);
      }
      assert.deepEqual(pixels,baseline,'frame '+t);
    }
    console.log('wave fills: '+paintCount+' vs '+frames*(COLS*ROWS+1)+' / '+frames+' frames');
    assert.equal(bgCount,0,'no full background redraws while animating');
    assert.ok(paintCount<frames*(COLS*ROWS+1)*0.5);
    animate(false);
    assert.ok(pixels.includes(33),'stopping returns to idle tiles');
  }finally{
    for(const [key,descriptor] of saved) {
      if(descriptor)Object.defineProperty(globalThis,key,descriptor);
      else Reflect.deleteProperty(globalThis,key);
    }
  }
});
