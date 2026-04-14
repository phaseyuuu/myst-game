import {
  GRID_SIZE,
  DIRS,
  applyInput,
  createInitialState,
  step,
} from "./snake-core.js";

const boardEl = document.getElementById("board");
const scoreEl = document.getElementById("score");
const overlayEl = document.getElementById("overlay");
const pauseBtn = document.getElementById("pauseBtn");
const restartBtn = document.getElementById("restartBtn");
const controlButtons = document.querySelectorAll(".control-btn[data-dir]");

const cells = [];
let state = createInitialState();
let running = true;
let tickHandle = null;

function buildBoard() {
  boardEl.innerHTML = "";
  for (let i = 0; i < GRID_SIZE * GRID_SIZE; i += 1) {
    const cell = document.createElement("div");
    cell.className = "cell";
    boardEl.appendChild(cell);
    cells.push(cell);
  }
}

function posToIndex(pos) {
  return pos.y * GRID_SIZE + pos.x;
}

function render() {
  for (const cell of cells) {
    cell.className = "cell";
  }

  state.snake.forEach((seg, index) => {
    const cell = cells[posToIndex(seg)];
    if (!cell) return;
    cell.classList.add("snake");
    if (index === 0) cell.classList.add("head");
  });

  if (state.food.x >= 0) {
    const foodCell = cells[posToIndex(state.food)];
    if (foodCell) foodCell.classList.add("food");
  }

  scoreEl.textContent = String(state.score);
  overlayEl.classList.toggle("hidden", running && !state.gameOver);
  if (!overlayEl.classList.contains("hidden")) {
    overlayEl.textContent = state.gameOver ? "Game Over" : "Paused";
  }
}

function gameTick() {
  if (!running || state.gameOver) return;
  state = step(state);
  render();
}

function setDirection(dir) {
  if (!DIRS[dir]) return;
  state = applyInput(state, dir);
}

function togglePause() {
  running = !running;
  pauseBtn.textContent = running ? "Pause" : "Resume";
  render();
}

function restart() {
  state = createInitialState();
  running = true;
  pauseBtn.textContent = "Pause";
  render();
}

function handleKey(event) {
  const key = event.key.toLowerCase();
  if (key === "arrowup" || key === "w") setDirection("up");
  if (key === "arrowdown" || key === "s") setDirection("down");
  if (key === "arrowleft" || key === "a") setDirection("left");
  if (key === "arrowright" || key === "d") setDirection("right");
  if (key === " ") {
    event.preventDefault();
    togglePause();
  }
  if (key === "r") restart();
}

function initControls() {
  controlButtons.forEach((btn) => {
    btn.addEventListener("click", () => setDirection(btn.dataset.dir));
  });
  pauseBtn.addEventListener("click", togglePause);
  restartBtn.addEventListener("click", restart);
  window.addEventListener("keydown", handleKey);
}

function startLoop() {
  if (tickHandle) clearInterval(tickHandle);
  tickHandle = setInterval(gameTick, 120);
}

buildBoard();
initControls();
render();
startLoop();
