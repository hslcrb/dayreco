const GRAYS = Array.from({length:256}, (_, v) => '#' + v.toString(16).padStart(2, '0').repeat(3));
const IDLE = [18, 21, 25, 29, 33];
export const COLS = 44;
export const ROWS = 8;
export const SWEEP_MS = 2500;
const TRAVEL = COLS + 28;

function smoothstep(t) { return t * t * (3 - 2 * t); }

// 파도 전체는 일정 속도로 움직인다. 행마다 마루 위치가 다르고,
// 셀의 시차와 밝기는 주기가 바뀔 때만 달라져 프레임 사이에 점멸하지 않는다.
// The crest moves at constant speed; row curvature and per-pass cell variation
// remain stable within each sweep, so the highlights roll instead of flickering.
export function waveCell(column, row, milliseconds, seed = 0) {
  const cycle = Math.floor(milliseconds / SWEEP_MS);
  const front = milliseconds % SWEEP_MS / SWEEP_MS * TRAVEL - 11;
  const y = (row - 3.5) / 3.5;
  const bend = 3.55 * y + 1.8 * (1 - y * y);
  const distance = front + bend - column;
  if (distance < -6.4 || distance > 12) return 0;

  let h = seed ^ Math.imul(cycle + 1, 0x9e3779b1) ^ Math.imul(column + 20, 0x27d4eb2d) ^ Math.imul(row + 7, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h ^= h >>> 16;
  const shifted = distance + ((h >>> 10 & 255) / 255 - 0.5) * 1.35;
  const energy = shifted < 0 ? Math.max(0, 1 + shifted / 5.7) : Math.max(0, 1 - shifted / 11.3);
  const texture = (h & 255) / 255;
  const soft = smoothstep(energy);
  // 밝은 반사만 골라내고 그 사이에는 부드러운 잔광을 남긴다.
  // Bright highlights are selective, with a dim wake between them.
  return soft * (0.24 + 0.76 * texture * texture);
}

export function createWave(canvas) {
  const ctx = canvas.getContext('2d', {alpha:false});
  if (!ctx) return () => {};
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let running=false, frame=0, previous=-Infinity, start=0, width=0, height=0;
  function paint(t=-1) {
    ctx.fillStyle = '#080808';
    ctx.fillRect(0, 0, width, height);
    const pitch = Math.min(width / (COLS + 2.5), height / (ROWS + 2));
    const tile = Math.max(1, Math.floor(pitch - Math.max(1, pitch * 0.19)));
    const left = (width - (COLS - 1) * pitch - tile) / 2;
    const top = (height - (ROWS - 1) * pitch - tile) / 2;
    for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
      const idle = IDLE[(c * 13 + r * 17 + c * r) % IDLE.length];
      const glow = t < 0 ? 0 : waveCell(c, r, t, seed);
      ctx.fillStyle = GRAYS[Math.round(idle + (255 - idle) * glow)];
      ctx.fillRect(Math.round(left + c * pitch), Math.round(top + r * pitch), tile, tile);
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
    const elapsed = now - start;
    const step = Math.floor(elapsed * 30 / 1000);
    if (step !== previous) { previous = step; paint(elapsed); }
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
