const GRAYS = Array.from({length:256}, (_, v) => '#' + v.toString(16).padStart(2, '0').repeat(3));
const IDLE = [18, 21, 25, 29, 33] as const;
export const COLS = 44;
export const ROWS = 8;
export const SWEEP_MS = 2500;
const TRAVEL = COLS + 28;
const BACK = 12;
const AHEAD = 6.4;
const BEND = Array.from({length:ROWS},(_,row)=>{
  const y = (row - 3.5) / 3.5;
  return 3.55 * y + 1.8 * (1 - y * y);
});
const PASSES = Array.from({length:COLS*ROWS},(_,i)=>
  Math.imul(Math.floor(i/ROWS)+20,0x27d4eb2d)^Math.imul(i%ROWS+7,0x85ebca6b));

function energy(distance:number, salt:number, index:number):number {
  let hash = salt ^ PASSES[index]!;
  hash = Math.imul(hash ^ (hash >>> 16),0x45d9f3b);
  hash = Math.imul(hash ^ (hash >>> 16),0x45d9f3b);
  hash ^= hash >>> 16;
  const shifted = distance + ((hash >>> 10 & 255) / 255 - 0.5) * 1.35;
  const peak = shifted < 0 ? Math.max(0, 1 + shifted / 5.7) : Math.max(0, 1 - shifted / 11.3);
  const texture = (hash & 255) / 255;
  return peak * peak * (3 - 2 * peak) * (0.24 + 0.76 * texture * texture);
}
const frontAt=(ms:number)=>ms%SWEEP_MS/SWEEP_MS*TRAVEL-11;
const saltAt=(ms:number,seed:number)=>seed^Math.imul(Math.floor(ms/SWEEP_MS)+1,0x9e3779b1);

// 기존 파도와 동일한 연속 마루, 시차 및 질감 / Same continuous crest, offset and texture as the original.
export function waveCell(column:number,row:number,milliseconds:number,seed=0):number {
  const bend=BEND[row];
  if(bend===undefined||column<0||column>=COLS||!Number.isInteger(column))return 0;
  const distance=frontAt(milliseconds)+bend-column;
  return distance < -AHEAD || distance > BACK ? 0 : energy(distance,saltAt(milliseconds,seed),column*ROWS+row);
}

export function createWave(canvas:HTMLCanvasElement):(enabled:boolean)=>void {
  const context=canvas.getContext('2d',{alpha:false});
  if(!context)return ()=>{};
  const ctx:CanvasRenderingContext2D=context;
  const seed=crypto.getRandomValues(new Uint32Array(1))[0]!;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const base=new Uint8Array(COLS*ROWS), painted=new Uint8Array(COLS*ROWS);
  const xs=new Int32Array(COLS),ys=new Int32Array(ROWS);
  const lo=new Int16Array(ROWS).fill(COLS),hi=new Int16Array(ROWS).fill(-1);
  for(let c=0;c<COLS;c++)for(let r=0;r<ROWS;r++)base[c*ROWS+r]=IDLE[(c*13+r*17+c*r)%IDLE.length]!;
  let running=false,frame=0,previous=-1,start=0,width=0,height=0,tile=1,retained=true;
  function draw(c:number,r:number,gray:number):void {
    ctx.fillStyle=GRAYS[gray]!;
    ctx.fillRect(xs[c]!,ys[r]!,tile,tile);
  }
  function redrawAll(ms=-1):void {
    ctx.fillStyle='#080808';
    ctx.fillRect(0,0,width,height);
    const salt=saltAt(ms,seed), front=frontAt(ms);
    for(let c=0;c<COLS;c++)for(let r=0;r<ROWS;r++){
      const i=c*ROWS+r,idle=base[i]!,d=front+BEND[r]!-c;
      const gray=ms<0||d < -AHEAD||d > BACK?idle:Math.round(idle+(255-idle)*energy(d,salt,i));
      draw(c,r,gray);
      painted[i]=gray;
    }
    lo.fill(COLS);hi.fill(-1);
  }
  function paint(ms=-1):void {
    if(!retained){redrawAll(ms);return;}
    const salt=saltAt(ms,seed),front=frontAt(ms);
    // Only the union of this and the preceding row bands can change. Keep a single canvas.
    // 현재·직전 파도 범위의 변경 셀만 기록한다. 추가 캔버스가 없다.
    for(let r=0;r<ROWS;r++){
      const crest=front+BEND[r]!;
      const first=ms<0?COLS:Math.max(0,Math.ceil(crest-BACK));
      const last=ms<0?-1:Math.min(COLS-1,Math.floor(crest+AHEAD));
      const from=Math.min(lo[r]!,first),to=Math.max(hi[r]!,last);
      lo[r]=first;hi[r]=last;
      for(let c=from;c<=to;c++){
        const i=c*ROWS+r,idle=base[i]!,d=crest-c;
        const gray=c>=first&&c<=last&&d>=-AHEAD&&d<=BACK?Math.round(idle+(255-idle)*energy(d,salt,i)):idle;
        if(gray===painted[i])continue;
        draw(c,r,gray);
        painted[i]=gray;
      }
    }
  }
  function size():void{
    const dpr=Math.min(devicePixelRatio||1,1.5);
    const w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));
    if(width===w&&height===h)return;
    width=w;height=h;canvas.width=w;canvas.height=h;
    const pitch=Math.min(w/(COLS+2.5),h/(ROWS+2));
    tile=Math.max(1,Math.floor(pitch-Math.max(1,pitch*0.19)));
    retained=pitch>=1; // Extremely small boxes may have overlapping one-pixel cells.
    const left=(w-(COLS-1)*pitch-tile)/2,top=(h-(ROWS-1)*pitch-tile)/2;
    for(let c=0;c<COLS;c++)xs[c]=Math.round(left+c*pitch);
    for(let r=0;r<ROWS;r++)ys[r]=Math.round(top+r*pitch);
    redrawAll();
    previous=-1;
  }
  function tick(now:number):void{
    frame=0;
    if(!running||document.hidden||motion.matches)return;
    const elapsed=Math.max(0,now-start);
    const step=Math.floor(elapsed*30/1000);
    if(step!==previous){previous=step;paint(elapsed);}
    frame=requestAnimationFrame(tick);
  }
  function sync():void{
    if(!running||document.hidden||motion.matches){
      cancelAnimationFrame(frame);frame=0;previous=-1;
      if(!document.hidden)paint();
    }else if(!frame)frame=requestAnimationFrame(tick);
  }
  if(typeof ResizeObserver==='function')new ResizeObserver(size).observe(canvas);
  else addEventListener('resize',size);
  document.addEventListener('visibilitychange',sync);
  motion.addEventListener('change',sync);
  size();
  return enabled=>{if(enabled===running)return;running=enabled;start=performance.now();previous=-1;sync();};
}
