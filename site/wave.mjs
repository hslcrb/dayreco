const CHOICES = ['#721619','#81191c','#a51f20','#bb2828','#cc3734'];
const LIGHT = ['#ff9f99','#ffc6c4','#ffe3e2','#fff7f4','#fff'];
export const COLS = 44;
export const ROWS = 8;
export const SWEEP_MS = 1900;

// 파도 속도는 일정하며 매 주기마다 빛날 셀만 다시 고릅니다.
// The envelope moves at constant speed; only the selected cells vary each pass.
export function waveCell(column, row, milliseconds, seed = 0) {
  const cycle = Math.floor(milliseconds / SWEEP_MS);
  const front = (milliseconds % SWEEP_MS) / SWEEP_MS * (COLS + 11) - 5;
  const distance = Math.abs(front - column);
  let x = Math.imul(cycle + 1, 0x9e3779b1) ^ Math.imul(column + 20, 0x27d4eb2d) ^ Math.imul(row + 7, 0x85ebca6b) ^ seed;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return distance <= 5 && ((x >>> 9) & 7) < 5 ? Math.max(0, Math.min(4, Math.round(4.5-distance))) : -1;
}
export function createWave(canvas) {
  const ctx = canvas.getContext('2d', {alpha:false});
  if (!ctx) return () => {};
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let running=false, frame=0, previous=-Infinity, start=0, width=0, height=0;
  function paint(t=-1) {
    ctx.fillStyle='#971516';ctx.fillRect(0,0,width,height);
    const gap=Math.max(1, Math.floor(width/265));
    const dx=width/(COLS+2), dy=height/(ROWS+2);
    for(let c=0;c<COLS;c++)for(let r=0;r<ROWS;r++){
      const v=t<0?-1:waveCell(c,r,t,seed);
      ctx.fillStyle=v<0?CHOICES[(c*13+r*17+c*r)%CHOICES.length]:LIGHT[v];
      ctx.fillRect(Math.floor((c+1)*dx),Math.floor((r+1)*dy),Math.max(1,Math.floor(dx-gap)),Math.max(1,Math.floor(dy-gap)));
    }
  }
  function size(){
    const dpr=Math.min(devicePixelRatio||1,1.5);
    width=Math.max(1,Math.round(canvas.clientWidth*dpr));height=Math.max(1,Math.round(canvas.clientHeight*dpr));
    canvas.width=width;canvas.height=height;paint();
  }
  function tick(now){
    frame=0;
    if(!running||document.hidden||motion.matches)return;
    if(now-previous>=1000/30){previous=now;paint(now-start);}
    frame=requestAnimationFrame(tick);
  }
  function sync(){
    if(!running||document.hidden||motion.matches){cancelAnimationFrame(frame);frame=0;paint();}
    else if(!frame)frame=requestAnimationFrame(tick);
  }
  if(typeof ResizeObserver==='function') new ResizeObserver(size).observe(canvas);
  else addEventListener('resize',size);
  document.addEventListener('visibilitychange',sync);
  motion.addEventListener('change',sync);
  size();
  return enabled=>{if(enabled===running)return;running=enabled;start=performance.now();previous=-Infinity;sync();};
}
