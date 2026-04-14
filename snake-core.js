export const GRID_SIZE = 20;

export const DIRS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const OPPOSITE = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

const defaultRng = () => Math.random();

export function createInitialState(rng = defaultRng) {
  const mid = Math.floor(GRID_SIZE / 2);
  const snake = [
    { x: mid + 1, y: mid },
    { x: mid, y: mid },
    { x: mid - 1, y: mid },
  ];
  const food = spawnFood(snake, rng);
  return {
    snake,
    dir: "right",
    pendingDir: "right",
    food,
    score: 0,
    gameOver: false,
  };
}

export function applyInput(state, nextDir) {
  if (!nextDir) return state;
  if (OPPOSITE[state.dir] === nextDir) return state;
  return { ...state, pendingDir: nextDir };
}

export function step(state, rng = defaultRng) {
  if (state.gameOver) return state;

  const dir = state.pendingDir || state.dir;
  const delta = DIRS[dir];
  const head = state.snake[0];
  const next = { x: head.x + delta.x, y: head.y + delta.y };

  if (isOutOfBounds(next) || hitsSelf(state.snake, next)) {
    return { ...state, gameOver: true };
  }

  const ateFood = next.x === state.food.x && next.y === state.food.y;
  const nextSnake = [next, ...state.snake];
  if (!ateFood) {
    nextSnake.pop();
  }

  const nextFood = ateFood ? spawnFood(nextSnake, rng) : state.food;
  return {
    ...state,
    snake: nextSnake,
    dir,
    pendingDir: dir,
    food: nextFood,
    score: ateFood ? state.score + 1 : state.score,
  };
}

export function spawnFood(snake, rng = defaultRng) {
  const occupied = new Set(snake.map((seg) => `${seg.x},${seg.y}`));
  const free = [];
  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (free.length === 0) {
    return { x: -1, y: -1 };
  }
  const idx = Math.floor(rng() * free.length);
  return free[idx];
}

export function isOutOfBounds(pos) {
  return pos.x < 0 || pos.y < 0 || pos.x >= GRID_SIZE || pos.y >= GRID_SIZE;
}

export function hitsSelf(snake, pos) {
  return snake.some((seg) => seg.x === pos.x && seg.y === pos.y);
}
