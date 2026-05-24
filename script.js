/* ====== Game Logic + AI + Win-line + Sounds (WebAudio) ====== */

const cellsEls = Array.from(document.querySelectorAll(".cell"));
const statusEl = document.getElementById("status");
const canvas = document.getElementById("win-line");
const ctx = canvas.getContext("2d");
const newGameBtn = document.getElementById("newGameBtn");

let board = Array(9).fill(null); // null, 'X', 'O'
let human = 'X', ai = 'O';
let current = null; // 'X' or 'O'
let running = false;
let allowRandomStart = true;

/* WebAudio simple sound engine (no files) */
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playTone(freq, type='sine', time=0.08, gain=0.08){
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.value = 0;
  o.connect(g);
  g.connect(audioCtx.destination);
  const now = audioCtx.currentTime;
  o.start(now);
  g.gain.linearRampToValueAtTime(gain, now + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, now + time);
  o.stop(now + time + 0.02);
}
function playClick(){ playTone(880, 'square', 0.06, 0.06); }
function playWin(){ playTone(520, 'sine', 0.5, 0.14); setTimeout(()=>playTone(780,'sawtooth',0.35,0.12),120); }
function playDraw(){ playTone(240, 'triangle', 0.4, 0.10); }

/* Helpers */
const WIN_PATTERNS = [
  [0,1,2],[3,4,5],[6,7,8],
  [0,3,6],[1,4,7],[2,5,8],
  [0,4,8],[2,4,6]
];

function checkWinner(b, mark){
  return WIN_PATTERNS.find(p => p.every(i => b[i]===mark)) || null;
}

function isFull(b){ return b.every(Boolean); }

function setStatus(text){ statusEl.textContent = text; }

/* draw neon win line on canvas between cell centers */
function drawWinLine(pattern){
  if(!pattern) return;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  const positions = cellsEls.map(el=>{
    const rect = el.getBoundingClientRect();
    const parent = canvas.getBoundingClientRect();
    return {
      x: rect.left - parent.left + rect.width/2,
      y: rect.top - parent.top + rect.height/2
    };
  });
  const start = positions[pattern[0]];
  const end = positions[pattern[2]];

  const grad = ctx.createLinearGradient(start.x,start.y,end.x,end.y);
  grad.addColorStop(0, 'rgba(0,255,255,0.95)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.9)');
  grad.addColorStop(1, 'rgba(255,43,43,0.95)');

  ctx.lineCap = 'round';
  ctx.shadowBlur = 30;
  ctx.shadowColor = 'rgba(0,255,255,0.8)';
  ctx.strokeStyle = grad;
  ctx.lineWidth = 10;

  let progress = 0;
  const frames = 18;
  function step(){
    progress++;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    const dx = end.x - start.x, dy = end.y - start.y;
    const px = start.x + dx*(progress/frames);
    const py = start.y + dy*(progress/frames);
    ctx.lineTo(px, py);
    ctx.stroke();
    if(progress < frames) requestAnimationFrame(step);
  }
  step();
}

/* render board UI */
function renderBoard(){
  cellsEls.forEach((el,i)=>{
    el.classList.remove('x','o');
    el.textContent = '';
    if(board[i]){
      const cls = board[i] === 'X' ? 'x' : 'o';
      el.classList.add(cls);
      el.textContent = board[i];
    }
  });
}

/* Medium AI logic: sometimes random, sometimes smart */
function getBestMove(b, mark, opponent){
  // 40% random move for medium difficulty
  if(Math.random()<0.4){
    const empty = b.map((v,i)=>v?null:i).filter(v=>v!==null);
    return empty[Math.floor(Math.random()*empty.length)];
  }

  // smart move
  // try win
  for(let i=0;i<9;i++){
    if(!b[i]){
      const copy = b.slice(); copy[i]=mark;
      if(checkWinner(copy, mark)) return i;
    }
  }
  // try block
  for(let i=0;i<9;i++){
    if(!b[i]){
      const copy = b.slice(); copy[i]=opponent;
      if(checkWinner(copy, opponent)) return i;
    }
  }
  // center
  if(!b[4]) return 4;
  // corners
  const corners = [0,2,6,8].filter(i=>!b[i]);
  if(corners.length) return corners[Math.floor(Math.random()*corners.length)];
  // sides
  const sides = [1,3,5,7].filter(i=>!b[i]);
  if(sides.length) return sides[Math.floor(Math.random()*sides.length)];
  return null;
}

/* perform move */
function makeMove(i, mark, playSound=true){
  if(!running) return;
  if(board[i]) return;
  board[i] = mark;
  renderBoard();
  if(playSound) playClick();

  const winPattern = checkWinner(board, mark);
  if(winPattern){
    running = false;
    setTimeout(()=> drawWinLine(winPattern), 80);
    setTimeout(()=> {
      setStatus((mark === human) ? "You Win! 🎉" : "Computer Wins!");
      playWin();
    }, 200);
    return;
  }
  if(isFull(board)){
    running = false;
    setStatus("Draw!");
    playDraw();
    return;
  }

  current = (mark === 'X') ? 'O' : 'X';
  updateTurnStatus();

  if(running && current === ai){
    setTimeout(()=> {
      const idx = getBestMove(board, ai, human);
      if(idx===null){
        const empty = board.map((v,i)=> v?null:i).filter(v=>v!==null);
        makeMove(empty[Math.floor(Math.random()*empty.length)], ai);
      } else {
        makeMove(idx, ai);
      }
    }, 420 + Math.random()*400);
  }
}

/* handle clicks */
cellsEls.forEach((el,i)=>{
  el.addEventListener('click', ()=>{
    if(!running) return;
    if(current !== human) return;
    makeMove(i, human);
  });
});

/* new game */
function startNewGame(randomStart=true){
  ctx.clearRect(0,0,canvas.width,canvas.height);
  board = Array(9).fill(null);
  renderBoard();
  running = true;

  if(randomStart && allowRandomStart){
    current = Math.random() < 0.5 ? human : ai;
  } else {
    current = human;
  }
  updateTurnStatus();

  if(current === ai){
    setTimeout(()=> {
      const idx = getBestMove(board, ai, human);
      makeMove(idx===null ? [0,1,2,3,4,5,6,7,8].filter(i=>!board[i])[Math.floor(Math.random()*9)] : idx);
    }, 700 + Math.random()*600);
  }
}

/* status display */
function updateTurnStatus(){
  if(!running) return;
  if(current === human) setStatus("Your turn — make a move (X)");
  else setStatus("Computer is thinking…");
}

/* buttons */
newGameBtn.textContent = "New Game"; // initial text
setStatus(""); // remove "Starting..." initially

newGameBtn.addEventListener('click', ()=> {
  const firstClick = (newGameBtn.textContent === "New Game");
  startNewGame(true);
  
  if(firstClick){
    newGameBtn.textContent = "New Game"; // change button text after first click
  }
});


/* resize canvas */
function resizeCanvas(){
  const parent = canvas.getBoundingClientRect();
  canvas.width = parent.width;
  canvas.height = parent.height;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

/* initial game */
startNewGame(true);

/* keyboard play */
window.addEventListener('keydown', (e)=>{
  if(!running) return;
  if(current !== human) return;
  const map = {
    '1':6,'2':7,'3':8,
    '4':3,'5':4,'6':5,
    '7':0,'8':1,'9':2
  };
  if(map[e.key] !== undefined){
    makeMove(map[e.key], human);
  }
});


/* small tweak: when game ends, clicking new game resets */