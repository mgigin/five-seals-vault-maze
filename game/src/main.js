// SEALBREAKER: WARDEN COUNTDOWN — a keys-and-doors maze game.
// Eighteen seeded vault mazes. In every maze five brass keys open five
// sealed doors that stand on the only road to the Dawn Door — and
// Warden Vex hunts you through the vault the whole way: he takes one
// step for every two of yours, and every catch costs 300 score. The
// vault map fills in as you walk, and every run is timed and counted
// against the maze's par time and par steps.
import { MAZES, SEAL_NAMES, KEY_NAMES, KEY_COLORS } from './mazes.js';

const board = document.getElementById('board');
const ctx = board.getContext('2d');
const mini = document.getElementById('minimap');
const mctx = mini.getContext('2d');
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
const DIRS = [
  { dx: 0, dy: -1, name: 'north' },
  { dx: 1, dy: 0, name: 'east' },
  { dx: 0, dy: 1, name: 'south' },
  { dx: -1, dy: 0, name: 'west' },
];

// ---------- seeded random ----------
function mulberry(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- maze generation ----------
function generateMaze(spec) {
  const { cols, rows } = spec;
  const rand = mulberry(spec.seed);
  // walls[x][y] = [north, east, south, west] booleans
  const walls = [];
  for (let x = 0; x < cols; x++) {
    walls.push([]);
    for (let y = 0; y < rows; y++) walls[x].push([true, true, true, true]);
  }
  const seen = new Set(['0,0']);
  const stack = [[0, 0]];
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = [];
    DIRS.forEach((d, i) => {
      const nx = cx + d.dx; const ny = cy + d.dy;
      if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen.has(nx + ',' + ny)) {
        options.push([nx, ny, i]);
      }
    });
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, dir] = options[Math.floor(rand() * options.length)];
    walls[cx][cy][dir] = false;
    walls[nx][ny][(dir + 2) % 4] = false;
    seen.add(nx + ',' + ny);
    stack.push([nx, ny]);
  }
  // Knock a few extra loops so the vault feels like a place, not a tree.
  const loops = Math.floor(cols * rows / 28);
  for (let i = 0; i < loops; i++) {
    const x = 1 + Math.floor(rand() * (cols - 2));
    const y = 1 + Math.floor(rand() * (rows - 2));
    const dir = Math.floor(rand() * 4);
    const nx = x + DIRS[dir].dx; const ny = y + DIRS[dir].dy;
    walls[x][y][dir] = false;
    walls[nx][ny][(dir + 2) % 4] = false;
  }
  return walls;
}

function neighbours(walls, cols, rows, x, y) {
  const out = [];
  DIRS.forEach((d, i) => {
    if (walls[x][y][i]) return;
    const nx = x + d.dx; const ny = y + d.dy;
    if (nx >= 0 && ny >= 0 && nx < cols && ny < rows) out.push([nx, ny]);
  });
  return out;
}

// Breadth-first path; blocked is a Set of "x,y" cells that cannot be entered.
function findPath(walls, cols, rows, from, to, blocked) {
  const key = (x, y) => x + ',' + y;
  const prev = new Map([[key(from[0], from[1]), null]]);
  const queue = [from];
  while (queue.length) {
    const [cx, cy] = queue.shift();
    if (cx === to[0] && cy === to[1]) {
      const path = [];
      let cur = [cx, cy];
      while (cur) { path.unshift(cur); cur = prev.get(key(cur[0], cur[1])); }
      return path;
    }
    for (const [nx, ny] of neighbours(walls, cols, rows, cx, cy)) {
      if (prev.has(key(nx, ny))) continue;
      if (blocked && blocked.has(key(nx, ny)) && !(nx === to[0] && ny === to[1])) continue;
      prev.set(key(nx, ny), [cx, cy]);
      queue.push([nx, ny]);
    }
  }
  return null;
}

function componentOf(walls, cols, rows, start, blocked) {
  const cells = new Set([start[0] + ',' + start[1]]);
  const queue = [start];
  while (queue.length) {
    const [cx, cy] = queue.shift();
    for (const [nx, ny] of neighbours(walls, cols, rows, cx, cy)) {
      const k = nx + ',' + ny;
      if (cells.has(k) || blocked.has(k)) continue;
      cells.add(k);
      queue.push([nx, ny]);
    }
  }
  return cells;
}

// Place five sealed doors on the road to the Dawn Door, and hide each
// door's key in the stretch of vault before that door, so a run can
// always be finished: key, door, key, door, all the way to dawn.
function placeSeals(spec, walls, start, exit) {
  const { cols, rows } = spec;
  const rand = mulberry(spec.seed * 7 + 13);
  const road = findPath(walls, cols, rows, start, exit, null);
  const doors = [];
  for (let i = 0; i < 5; i++) {
    let at = Math.floor(road.length * (i + 1) / 6);
    at = Math.max(3, Math.min(road.length - 3, at));
    while (doors.some((d) => Math.abs(d.roadIndex - at) < 4)) at += 1;
    doors.push({ x: road[at][0], y: road[at][1], roadIndex: at, open: false });
  }
  const doorCells = new Set(doors.map((d) => d.x + ',' + d.y));
  const keys = [];
  for (let i = 0; i < 5; i++) {
    const blocked = new Set(doorCells);
    const region = componentOf(walls, cols, rows, i === 0 ? start : [doors[i - 1].x, doors[i - 1].y], blocked);
    // The key for door i must sit on the start side of door i. Cells in
    // the region reached from the previous door without crossing any
    // sealed door are exactly that stretch (door i-1 itself is blocked,
    // so seed from the road cell just past it instead).
    let stretch = region;
    if (i > 0) {
      const past = road[doors[i - 1].roadIndex + 1];
      stretch = componentOf(walls, cols, rows, past, blocked);
    }
    const taken = new Set([...doorCells, ...keys.map((k) => k.x + ',' + k.y),
      start[0] + ',' + start[1], exit[0] + ',' + exit[1]]);
    const candidates = [...stretch]
      .map((s) => s.split(',').map(Number))
      .filter(([x, y]) => !taken.has(x + ',' + y))
      .map(([x, y]) => {
        const degree = neighbours(walls, cols, rows, x, y).length;
        const roadDist = Math.min(...road.map(([rx, ry]) => Math.abs(rx - x) + Math.abs(ry - y)));
        return { x, y, score: (degree === 1 ? 100 : 0) + roadDist * 6 + rand() * 18 };
      })
      .sort((a, b) => b.score - a.score);
    const pick = candidates[0] || { x: start[0] + 1, y: start[1] };
    keys.push({ x: pick.x, y: pick.y, taken: false });
  }
  return { doors, keys, road };
}

// ---------- game state ----------
const state = {
  mazeIndex: 6,
  spec: null, walls: null, doors: [], keys: [], road: [],
  start: [0, 0], exit: [0, 0],
  player: [0, 0], renderPos: [0, 0], facing: 1,
  warden: [0, 0], wardenRender: [0, 0], catches: 0,
  explored: new Set(), trail: [],
  steps: 0, seconds: 0, hints: 0, hintPath: null, hintUntil: 0,
  cleared: new Set(), won: false, frozen: false,
  burst: null, message: '',
};

function loadMaze(index, keepCleared) {
  state.mazeIndex = ((index % MAZES.length) + MAZES.length) % MAZES.length;
  const spec = MAZES[state.mazeIndex];
  state.spec = spec;
  state.walls = generateMaze(spec);
  state.start = [0, spec.rows - 1];
  state.exit = [spec.cols - 1, 0];
  const placed = placeSeals(spec, state.walls, state.start, state.exit);
  state.doors = placed.doors;
  state.keys = placed.keys;
  state.road = placed.road;
  state.player = [...state.start];
  state.renderPos = [...state.start];
  state.facing = 1;
  // Warden Vex enters at the far corner and hunts from there.
  state.warden = [0, 0];
  state.wardenRender = [0, 0];
  state.catches = 0;
  state.explored = new Set();
  state.trail = [[...state.start]];
  state.steps = 0; state.seconds = 0; state.hints = 0;
  state.hintPath = null; state.won = false; state.burst = null;
  if (!keepCleared) state.cleared = new Set();
  reveal(state.player, 2);
  setMessage('Maze ' + (state.mazeIndex + 1) + ' — ' + spec.name +
    '. Five keys, five sealed doors — Warden Vex is hunting you.');
  hideCallout(); hideBanner();
  renderAll();
}

function reveal([px, py], radius) {
  const { cols, rows } = state.spec;
  for (let x = Math.max(0, px - radius); x <= Math.min(cols - 1, px + radius); x++) {
    for (let y = Math.max(0, py - radius); y <= Math.min(rows - 1, py + radius); y++) {
      if (Math.abs(x - px) + Math.abs(y - py) <= radius + 1) state.explored.add(x + ',' + y);
    }
  }
}

function keysHeld() {
  return state.keys.filter((k, i) => k.taken && !state.doors[i].open).length;
}
function keysTaken() { return state.keys.filter((k) => k.taken).length; }
function doorsOpen() { return state.doors.filter((d) => d.open).length; }
function mapPercent() {
  return Math.round(100 * state.explored.size / (state.spec.cols * state.spec.rows));
}
function score() {
  const parBonus = Math.max(0, state.spec.parTime - Math.floor(state.seconds)) * 5;
  const stepBonus = Math.max(0, state.spec.parSteps - state.steps) * 2;
  return Math.max(0, keysTaken() * 400 + doorsOpen() * 600 +
    mapPercent() * 10 + parBonus + stepBonus - state.hints * 150 -
    state.catches * 300 + (state.won ? 1000 : 0));
}
function fmtTime(s) {
  s = Math.max(0, Math.floor(s));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

// ---------- Warden Vex, the hunter ----------
// He cannot cross a sealed door, so every seal you open is also a wall
// he must walk around — until you open it for him.
function wardenPath() {
  const blocked = new Set(state.doors.filter((d) => !d.open).map((d) => d.x + ',' + d.y));
  return findPath(state.walls, state.spec.cols, state.spec.rows,
    state.warden, state.player, blocked);
}
function wardenDistance() {
  const path = wardenPath();
  return path ? path.length - 1 : null;
}
function wardenCaughtYou() {
  state.catches += 1;
  state.warden = [0, 0];
  state.wardenRender = [0, 0];
  showCallout('WARDEN VEX CAUGHT YOU — −300 SCORE · HE RE-ENTERS AT THE GATE');
  setMessage('Caught! −300 score. Warden Vex re-enters at the far gate — run.');
}
// One warden step for every two of yours, along his shortest road.
function wardenTurn() {
  if (state.won) return;
  if (state.warden[0] === state.player[0] && state.warden[1] === state.player[1]) {
    wardenCaughtYou();
    return;
  }
  if (state.steps % 2 !== 0) return;
  const path = wardenPath();
  if (path && path.length > 1) state.warden = [...path[1]];
  if (state.warden[0] === state.player[0] && state.warden[1] === state.player[1]) {
    wardenCaughtYou();
  }
}

// ---------- movement ----------
function doorAt(x, y) { return state.doors.findIndex((d) => d.x === x && d.y === y); }

function tryMove(dirIndex) {
  if (state.won) return;
  const [px, py] = state.player;
  if (state.walls[px][py][dirIndex]) {
    setMessage('Solid vault wall. The seals are elsewhere.');
    renderAll();
    return;
  }
  const nx = px + DIRS[dirIndex].dx;
  const ny = py + DIRS[dirIndex].dy;
  const di = doorAt(nx, ny);
  if (di >= 0 && !state.doors[di].open) {
    openDoor(di, true);
    return;
  }
  state.player = [nx, ny];
  if (DIRS[dirIndex].dx !== 0) state.facing = DIRS[dirIndex].dx;
  state.steps += 1;
  state.trail.push([nx, ny]);
  reveal(state.player, 2);
  collectHere();
  if (nx === state.exit[0] && ny === state.exit[1]) winMaze();
  else wardenTurn();
  renderAll();
}

function collectHere() {
  const [px, py] = state.player;
  state.keys.forEach((k, i) => {
    if (!k.taken && k.x === px && k.y === py) {
      k.taken = true;
      setMessage(KEY_NAMES[i] + ' taken — ' + keysTaken() + ' of 5 keys. ' +
        SEAL_NAMES[i] + ' can open now.');
      showCallout(KEY_NAMES[i].toUpperCase() + ' TAKEN — ' + keysTaken() + ' / 5 KEYS');
      state.burst = { x: px, y: py, t: performance.now(), color: KEY_COLORS[i] };
    }
  });
}

function openDoor(i, stepThrough) {
  const door = state.doors[i];
  if (door.open) return true;
  if (!state.keys[i].taken) {
    setMessage(SEAL_NAMES[i] + ' is sealed. Its ' + KEY_NAMES[i] +
      ' is hidden in this stretch of the vault — check the filling map.');
    showCallout('SEALED DOOR ' + ROMAN[i] + ' — FIND THE ' + KEY_NAMES[i].toUpperCase() + ' FIRST');
    renderAll();
    return false;
  }
  door.open = true;
  state.burst = { x: door.x, y: door.y, t: performance.now(), color: '#ffb703' };
  setMessage(SEAL_NAMES[i] + ' swings open — ' + doorsOpen() + ' of 5 doors open. ' +
    (doorsOpen() === 5 ? 'The Dawn Door is unsealed. Run for the sunrise!' :
      'Next seal: ' + SEAL_NAMES[doorsOpen()] + '.'));
  showCallout('SEAL ' + ROMAN[i] + ' OPEN — ' + doorsOpen() + ' OF 5 DOORS OPEN');
  if (stepThrough) {
    state.player = [door.x, door.y];
    state.steps += 1;
    state.trail.push([door.x, door.y]);
    reveal(state.player, 2);
    wardenTurn();
  }
  renderAll();
  return true;
}

function openAdjacentDoor() {
  const [px, py] = state.player;
  for (let i = 0; i < state.doors.length; i++) {
    const d = state.doors[i];
    if (!d.open && Math.abs(d.x - px) + Math.abs(d.y - py) === 1) {
      openDoor(i, false);
      return;
    }
  }
  setMessage('No sealed door beside you. Keys held: ' + keysHeld() + '.');
  renderAll();
}

function useHint() {
  const blocked = new Set(state.doors.filter((d) => !d.open).map((d) => d.x + ',' + d.y));
  let target = null; let label = '';
  const nextDoor = state.doors.findIndex((d) => !d.open);
  if (nextDoor >= 0 && !state.keys[nextDoor].taken) {
    target = [state.keys[nextDoor].x, state.keys[nextDoor].y];
    label = KEY_NAMES[nextDoor];
  } else if (nextDoor >= 0) {
    target = [state.doors[nextDoor].x, state.doors[nextDoor].y];
    label = SEAL_NAMES[nextDoor];
  } else {
    target = state.exit; label = 'Dawn Door';
  }
  state.hintPath = findPath(state.walls, state.spec.cols, state.spec.rows,
    state.player, target, blocked);
  state.hintUntil = performance.now() + 6000;
  state.hints += 1;
  setMessage('Hint path drawn to the ' + label + ' (−150). Follow the coral thread.');
  renderAll();
}

function winMaze() {
  state.won = true;
  state.cleared.add(state.mazeIndex);
  showBanner('DAWN DOOR REACHED!',
    'Maze ' + (state.mazeIndex + 1) + ' of 18 cleared · ' + fmtTime(state.seconds) +
    ' (par ' + fmtTime(state.spec.parTime) + ') · ' + state.steps + ' steps (par ' +
    state.spec.parSteps + ') · Score ' + score().toLocaleString('en-US'));
  setMessage('Sunrise through the Dawn Door. Press ] for the next vault maze.');
}

// ---------- HUD / panels ----------
const el = (id) => document.getElementById(id);
function setMessage(text) { state.message = text; el('message').textContent = text; }
function showCallout(text) { const c = el('callout'); c.textContent = text; c.hidden = false; }
function hideCallout() { el('callout').hidden = true; }
function showBanner(big, small) {
  const b = el('banner');
  b.innerHTML = '<div class="banner-big"></div><div class="banner-small"></div>';
  b.children[0].textContent = big;
  b.children[1].textContent = small;
  b.hidden = false;
}
function hideBanner() { el('banner').hidden = true; }

function compassText() {
  const path = findPath(state.walls, state.spec.cols, state.spec.rows,
    state.player, state.exit, null);
  const steps = path ? path.length - 1 : 0;
  const dx = state.exit[0] - state.player[0];
  const dy = state.exit[1] - state.player[1];
  const ns = dy < 0 ? 'N' : dy > 0 ? 'S' : '';
  const ew = dx > 0 ? 'E' : dx < 0 ? 'W' : '';
  return steps + ' steps ' + (ns + ew || 'HERE');
}

function renderPanels() {
  el('hud-maze').textContent = (state.mazeIndex + 1) + ' / 18';
  el('hud-time').textContent = fmtTime(state.seconds) + ' / ' + fmtTime(state.spec.parTime);
  el('hud-steps').textContent = state.steps + ' / ' + state.spec.parSteps;
  el('hud-doors').textContent = doorsOpen() + ' / 5';
  const vex = wardenDistance();
  el('hud-warden').textContent = state.won
    ? 'LEFT BEHIND'
    : vex === null ? 'SEALED OUT' : vex + (vex === 1 ? ' STEP BEHIND!' : ' STEPS BEHIND');
  el('map-pct').textContent = mapPercent() + '%';
  el('hud-score').textContent = score().toLocaleString('en-US');
  el('atlas-count').textContent = (state.mazeIndex + 1) + ' / 18';
  el('atlas-name').textContent = 'Maze ' + (state.mazeIndex + 1) + ' — ' + state.spec.name;
  el('compass-dist').textContent = compassText();

  const seals = el('seals');
  seals.innerHTML = '';
  state.doors.forEach((door, i) => {
    const li = document.createElement('li');
    const held = state.keys[i].taken && !door.open;
    li.className = door.open ? 'open' : held ? 'key-held' : 'sealed';
    const badge = document.createElement('span');
    badge.className = 'seal-badge';
    badge.textContent = 'SEAL ' + ROMAN[i];
    const name = document.createElement('span');
    name.textContent = KEY_NAMES[i] + ' → Door ' + ROMAN[i];
    const st = document.createElement('span');
    st.className = 'seal-state';
    st.textContent = door.open ? 'OPEN ✓' : held ? 'KEY HELD' : 'SEALED';
    li.append(badge, name, st);
    seals.appendChild(li);
  });
  el('objective-line').textContent = state.won
    ? 'All 5 seals open — Dawn Door reached!'
    : doorsOpen() === 5
    ? 'All 5 seals open — reach the Dawn Door!'
    : 'Next: ' + (state.keys[doorsOpen()].taken
      ? 'open Sealed Door ' + ROMAN[doorsOpen()] + ' with the ' + KEY_NAMES[doorsOpen()] + '.'
      : 'find the ' + KEY_NAMES[doorsOpen()] + ', then open Sealed Door ' + ROMAN[doorsOpen()] + '.');

  const atlas = el('atlas');
  atlas.innerHTML = '';
  MAZES.forEach((m, i) => {
    const b = document.createElement('button');
    b.textContent = state.cleared.has(i) && i !== state.mazeIndex ? i + 1 + ' ✓' : String(i + 1);
    b.title = 'Maze ' + (i + 1) + ' — ' + m.name;
    b.className = i === state.mazeIndex ? 'current' : state.cleared.has(i) ? 'cleared' : '';
    b.addEventListener('click', () => loadMaze(i, true));
    atlas.appendChild(b);
  });

  const inv = el('inv-keys');
  inv.innerHTML = '';
  state.keys.forEach((k, i) => {
    const s = document.createElement('span');
    s.className = 'inv-key' + (state.doors[i].open ? ' spent' : k.taken ? ' held' : '');
    s.textContent = state.doors[i].open ? '✓' : '⚿';
    s.title = KEY_NAMES[i];
    inv.appendChild(s);
  });
}

// ---------- drawing ----------
// Deep vault-night floors with lit gold walls: the board reads at
// thumbnail size against the dark lantern herd, and the red seals,
// the hero and the exit glow carry the crisis.
const PALETTES = [
  { wall: '#b97a08', wallTop: '#ffd60a', floorA: '#14342e', floorB: '#0f2a26' },
  { wall: '#7c4dff', wallTop: '#c39bff', floorA: '#1d1440', floorB: '#170f33' },
  { wall: '#d98e32', wallTop: '#ffb703', floorA: '#2a1a08', floorB: '#211305' },
  { wall: '#2a9db8', wallTop: '#7fe7ff', floorA: '#0b2a3a', floorB: '#082130' },
];

function cellGeometry() {
  const { cols, rows } = state.spec;
  const size = Math.floor(Math.min(board.width / cols, board.height / rows));
  return {
    size,
    ox: Math.floor((board.width - size * cols) / 2),
    oy: Math.floor((board.height - size * rows) / 2),
  };
}

function drawKeyShape(c, cx, cy, r, color) {
  c.save();
  c.translate(cx, cy);
  c.rotate(-0.6);
  c.strokeStyle = '#5d3a05'; c.lineWidth = Math.max(2, r * 0.34); c.lineCap = 'round';
  c.beginPath(); c.moveTo(-r * 0.2, 0); c.lineTo(r * 1.15, 0); c.stroke();
  c.strokeStyle = color; c.lineWidth = Math.max(1.6, r * 0.24);
  c.beginPath(); c.moveTo(-r * 0.2, 0); c.lineTo(r * 1.15, 0); c.stroke();
  c.beginPath(); c.arc(-r * 0.62, 0, r * 0.52, 0, Math.PI * 2);
  c.strokeStyle = '#5d3a05'; c.lineWidth = Math.max(2, r * 0.34); c.stroke();
  c.beginPath(); c.arc(-r * 0.62, 0, r * 0.52, 0, Math.PI * 2);
  c.strokeStyle = color; c.lineWidth = Math.max(1.6, r * 0.24); c.stroke();
  c.strokeStyle = color;
  c.beginPath();
  c.moveTo(r * 0.72, 0); c.lineTo(r * 0.72, r * 0.55);
  c.moveTo(r * 1.12, 0); c.lineTo(r * 1.12, r * 0.72);
  c.stroke();
  c.restore();
}

// Each sealed door is a giant medallion seal, wider than its cell, so
// the five seals read as the heroes of the board at any size.
function drawDoor(c, x, y, size, index, open) {
  // Keep the whole medallion on the board even for edge-row seals.
  const cx = Math.max(size * 0.85, Math.min(board.width - size * 0.85, x + size / 2));
  const cy = Math.max(size * 0.85, Math.min(board.height - size * 0.85, y + size / 2));
  c.save();
  if (open) {
    c.strokeStyle = '#14705c'; c.lineWidth = Math.max(3.5, size * 0.13);
    c.beginPath(); c.arc(cx, cy, size * 0.62, 0, Math.PI * 2); c.stroke();
    c.fillStyle = 'rgba(20,112,92,.16)';
    c.beginPath(); c.arc(cx, cy, size * 0.62, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#14705c';
    c.font = '900 ' + Math.round(size * 0.72) + 'px Verdana';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('✓', cx, cy + 1);
  } else {
    const glow = c.createRadialGradient(cx, cy, 2, cx, cy, size * 1.25);
    glow.addColorStop(0, 'rgba(255,112,58,.65)');
    glow.addColorStop(1, 'rgba(255,112,58,0)');
    c.fillStyle = glow;
    c.fillRect(cx - size * 1.25, cy - size * 1.25, size * 2.5, size * 2.5);
    // outer gold ring with rivets
    c.fillStyle = '#ffb703';
    c.strokeStyle = '#5d3a05'; c.lineWidth = 2.5;
    c.beginPath(); c.arc(cx, cy, size * 0.82, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#7a5a21';
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + Math.PI / 8;
      c.beginPath();
      c.arc(cx + Math.cos(a) * size * 0.7, cy + Math.sin(a) * size * 0.7,
        Math.max(2, size * 0.07), 0, Math.PI * 2);
      c.fill();
    }
    // seal face
    const grad = c.createRadialGradient(cx - size * 0.2, cy - size * 0.25, 2, cx, cy, size * 0.62);
    grad.addColorStop(0, '#f0713a'); grad.addColorStop(1, '#a82c12');
    c.fillStyle = grad;
    c.strokeStyle = '#5d1608'; c.lineWidth = 2.5;
    c.beginPath(); c.arc(cx, cy, size * 0.6, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#fff6df';
    c.font = '900 ' + Math.round(size * (ROMAN[index].length > 2 ? 0.44 : 0.56)) + 'px Georgia';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(ROMAN[index], cx, cy - size * 0.08);
    // keyhole under the numeral
    c.fillStyle = '#3a2403';
    c.beginPath(); c.arc(cx, cy + size * 0.3, size * 0.1, 0, Math.PI * 2); c.fill();
    c.beginPath();
    c.moveTo(cx - size * 0.07, cy + size * 0.34);
    c.lineTo(cx + size * 0.07, cy + size * 0.34);
    c.lineTo(cx + size * 0.13, cy + size * 0.52);
    c.lineTo(cx - size * 0.13, cy + size * 0.52);
    c.closePath(); c.fill();
  }
  c.restore();
}

function drawDawnDoor(c, x, y, size) {
  const cx = x + size / 2; const cy = y + size / 2;
  c.save();
  const glow = c.createRadialGradient(cx, cy, 2, cx, cy, size * 1.5);
  glow.addColorStop(0, 'rgba(255,214,10,.85)');
  glow.addColorStop(1, 'rgba(255,214,10,0)');
  c.fillStyle = glow;
  c.fillRect(x - size, y - size, size * 3, size * 3);
  c.strokeStyle = '#f59e0b'; c.lineWidth = 3; c.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 + 0.2;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * size * 0.52, cy + Math.sin(a) * size * 0.52);
    c.lineTo(cx + Math.cos(a) * size * 0.78, cy + Math.sin(a) * size * 0.78);
    c.stroke();
  }
  c.fillStyle = '#ffb703';
  c.beginPath(); c.arc(cx, cy + size * 0.08, size * 0.34, Math.PI, 0); c.closePath(); c.fill();
  c.strokeStyle = '#7a5a21'; c.lineWidth = 2.5; c.stroke();
  c.fillStyle = '#173f35';
  c.fillRect(x + 3, y + size * 0.62, 5, size * 0.36);
  c.fillRect(x + size - 8, y + size * 0.62, 5, size * 0.36);
  // Name tag sits left of the arch so it never clips at the corner.
  const tagW = size * 5.4; const tagH = Math.max(30, size * 0.92);
  const tagX = Math.max(4, Math.min(board.width - tagW - 4, x - tagW + size * 0.9));
  const tagY = y + size * 1.08;
  c.fillStyle = '#ffd60a';
  c.strokeStyle = '#fff6df'; c.lineWidth = 3;
  c.beginPath(); c.roundRect(tagX, tagY, tagW, tagH, tagH / 2); c.fill(); c.stroke();
  c.fillStyle = '#3a2403';
  c.font = '900 ' + Math.max(16, Math.round(size * 0.52)) + 'px Verdana';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('EXIT ☀ DAWN DOOR', tagX + tagW / 2, tagY + tagH / 2 + 1);
  c.restore();
}

function drawHero(c, rawCx, rawCy, size) {
  const s = size * 2.15;
  const cx = Math.max(s * 0.4, Math.min(board.width - s * 0.4, rawCx));
  const cy = Math.max(s * 0.55, Math.min(board.height - s * 0.48, rawCy));
  c.save();
  c.translate(cx, cy);
  c.fillStyle = 'rgba(60,40,10,.3)';
  c.beginPath(); c.ellipse(0, s * 0.42, s * 0.34, s * 0.11, 0, 0, Math.PI * 2); c.fill();
  // cloak
  const grad = c.createLinearGradient(0, -s * 0.4, 0, s * 0.45);
  grad.addColorStop(0, '#f0713a'); grad.addColorStop(1, '#c93b1d');
  c.fillStyle = grad;
  c.strokeStyle = '#5d1608'; c.lineWidth = 2.5;
  c.beginPath();
  c.moveTo(0, -s * 0.42);
  c.quadraticCurveTo(s * 0.34, -s * 0.1, s * 0.3, s * 0.44);
  c.quadraticCurveTo(0, s * 0.32, -s * 0.3, s * 0.44);
  c.quadraticCurveTo(-s * 0.34, -s * 0.1, 0, -s * 0.42);
  c.closePath(); c.fill(); c.stroke();
  // hood + face
  c.fillStyle = '#173f35';
  c.beginPath(); c.arc(0, -s * 0.3, s * 0.24, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = '#ffd9b3';
  c.beginPath(); c.arc(state.facing * s * 0.03, -s * 0.28, s * 0.155, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#2c2114';
  c.beginPath(); c.arc(state.facing * s * 0.09, -s * 0.3, s * 0.028, 0, Math.PI * 2); c.fill();
  // satchel
  c.fillStyle = '#8a5a21'; c.strokeStyle = '#5d3a05'; c.lineWidth = 2;
  c.beginPath(); c.roundRect(-state.facing * s * 0.3, s * 0.08, s * 0.24, s * 0.2, 4); c.fill(); c.stroke();
  // arm + held key
  const handX = state.facing * s * 0.36; const handY = s * 0.02;
  c.strokeStyle = '#c93b1d'; c.lineWidth = s * 0.11; c.lineCap = 'round';
  c.beginPath(); c.moveTo(state.facing * s * 0.12, -s * 0.05); c.lineTo(handX, handY); c.stroke();
  if (keysHeld() > 0) {
    const heldIndex = state.keys.findIndex((k, i) => k.taken && !state.doors[i].open);
    drawKeyShape(c, handX + state.facing * s * 0.1, handY - s * 0.06, s * 0.17,
      KEY_COLORS[Math.max(0, heldIndex)]);
  }
  c.restore();
}

// Warden Vex: a horned hunter nearly twice the hero's size, with his
// name and his distance on a tag that follows him around the board.
function drawWarden(c, rawCx, rawCy, size) {
  const s = size * 2.65;
  const cx = Math.max(s * 0.42, Math.min(board.width - s * 0.42, rawCx));
  const cy = Math.max(s * 0.74, Math.min(board.height - s * 0.48, rawCy));
  const dist = wardenDistance();
  c.save();
  c.translate(cx, cy);
  c.fillStyle = 'rgba(30,8,40,.4)';
  c.beginPath(); c.ellipse(0, s * 0.44, s * 0.36, s * 0.11, 0, 0, Math.PI * 2); c.fill();
  // cape
  const grad = c.createLinearGradient(0, -s * 0.4, 0, s * 0.46);
  grad.addColorStop(0, '#5b21b6'); grad.addColorStop(1, '#2a0a4a');
  c.fillStyle = grad;
  c.strokeStyle = '#17042e'; c.lineWidth = 3;
  c.beginPath();
  c.moveTo(0, -s * 0.44);
  c.quadraticCurveTo(s * 0.4, -s * 0.08, s * 0.36, s * 0.46);
  c.quadraticCurveTo(s * 0.18, s * 0.34, 0, s * 0.46);
  c.quadraticCurveTo(-s * 0.18, s * 0.34, -s * 0.36, s * 0.46);
  c.quadraticCurveTo(-s * 0.4, -s * 0.08, 0, -s * 0.44);
  c.closePath(); c.fill(); c.stroke();
  // chest seal-badge
  c.fillStyle = '#c93b1d'; c.strokeStyle = '#ffb703'; c.lineWidth = 2.5;
  c.beginPath(); c.arc(0, s * 0.08, s * 0.13, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = '#fff6df';
  c.font = '900 ' + Math.round(s * 0.16) + 'px Georgia';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('V', 0, s * 0.09);
  // horned helmet + glowing eyes
  c.strokeStyle = '#e8d5a8'; c.lineWidth = s * 0.07; c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-s * 0.14, -s * 0.42);
  c.quadraticCurveTo(-s * 0.34, -s * 0.5, -s * 0.38, -s * 0.66);
  c.moveTo(s * 0.14, -s * 0.42);
  c.quadraticCurveTo(s * 0.34, -s * 0.5, s * 0.38, -s * 0.66);
  c.stroke();
  c.fillStyle = '#241243';
  c.strokeStyle = '#17042e'; c.lineWidth = 2.5;
  c.beginPath(); c.arc(0, -s * 0.34, s * 0.21, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = '#ffd60a';
  c.beginPath(); c.arc(-s * 0.075, -s * 0.34, s * 0.032, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(s * 0.075, -s * 0.34, s * 0.032, 0, Math.PI * 2); c.fill();
  c.restore();
  // name tag with the live distance, kept inside the board
  const label = dist === null ? 'WARDEN VEX' : 'WARDEN VEX · ' + dist;
  c.save();
  c.font = '900 ' + Math.max(15, Math.round(size * 0.52)) + 'px Verdana';
  const tagW = c.measureText(label).width + 22;
  const tagH = Math.max(27, size * 0.82);
  const tagX = Math.max(4, Math.min(board.width - tagW - 4, cx - tagW / 2));
  const tagY = Math.max(4, cy - s * 0.78 - tagH);
  c.fillStyle = '#7a1408';
  c.strokeStyle = '#ffb703'; c.lineWidth = 2.5;
  c.beginPath(); c.roundRect(tagX, tagY, tagW, tagH, tagH / 2); c.fill(); c.stroke();
  c.fillStyle = '#fff6df';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(label, tagX + tagW / 2, tagY + tagH / 2 + 1);
  c.restore();
}

function drawBoard(now) {
  const { cols, rows } = state.spec;
  const pal = PALETTES[state.spec.hue];
  const { size, ox, oy } = cellGeometry();
  ctx.fillStyle = '#0a1626';
  ctx.fillRect(0, 0, board.width, board.height);
  const rand = mulberry(state.spec.seed + 99);

  for (let x = 0; x < cols; x++) {
    for (let y = 0; y < rows; y++) {
      const px = ox + x * size; const py = oy + y * size;
      const explored = state.explored.has(x + ',' + y);
      ctx.fillStyle = (x + y) % 2 === 0 ? pal.floorA : pal.floorB;
      ctx.fillRect(px, py, size, size);
      if (!explored) {
        ctx.fillStyle = 'rgba(4,10,24,.45)';
        ctx.fillRect(px, py, size, size);
      }
      if (rand() < 0.16) {
        ctx.fillStyle = 'rgba(255,214,10,.28)';
        ctx.beginPath();
        ctx.arc(px + size * (0.25 + rand() * 0.5), py + size * (0.25 + rand() * 0.5), 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // walked trail
  if (state.trail.length > 1) {
    ctx.strokeStyle = 'rgba(64,224,208,.75)';
    ctx.lineWidth = Math.max(3.5, size * 0.16);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.setLineDash([1, size * 0.42]);
    ctx.beginPath();
    state.trail.forEach(([x, y], i) => {
      const px = ox + (x + 0.5) * size; const py = oy + (y + 0.5) * size;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // hint thread
  if (state.hintPath && now < state.hintUntil) {
    ctx.strokeStyle = '#e4572e';
    ctx.lineWidth = Math.max(3.5, size * 0.17);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.setLineDash([size * 0.34, size * 0.24]);
    ctx.beginPath();
    state.hintPath.forEach(([x, y], i) => {
      const px = ox + (x + 0.5) * size; const py = oy + (y + 0.5) * size;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // walls, drawn as fat hedge-stone bars with a lit top edge
  ctx.lineCap = 'round';
  const wallW = Math.max(7, size * 0.3);
  for (let pass = 0; pass < 3; pass++) {
    ctx.strokeStyle = pass === 0 ? 'rgba(44,33,20,.55)' : pass === 1 ? pal.wall : pal.wallTop;
    ctx.lineWidth = pass === 0 ? wallW + 3.5 : pass === 1 ? wallW : wallW * 0.42;
    const lift = pass === 2 ? -wallW * 0.2 : 0;
    ctx.beginPath();
    for (let x = 0; x < cols; x++) {
      for (let y = 0; y < rows; y++) {
        const px = ox + x * size; const py = oy + y * size;
        const w = state.walls[x][y];
        if (w[0]) { ctx.moveTo(px, py + lift); ctx.lineTo(px + size, py + lift); }
        if (w[3]) { ctx.moveTo(px, py + lift); ctx.lineTo(px, py + size + lift); }
        if (x === cols - 1 && w[1]) { ctx.moveTo(px + size, py + lift); ctx.lineTo(px + size, py + size + lift); }
        if (y === rows - 1 && w[2]) { ctx.moveTo(px, py + size + lift); ctx.lineTo(px + size, py + size + lift); }
      }
    }
    ctx.stroke();
  }

  // start marker: a green flag in the corner cell the run begins in
  const flagX = ox + (state.start[0] + 0.3) * size;
  const flagY = oy + (state.start[1] + 0.18) * size;
  ctx.strokeStyle = '#0d4d3e'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(flagX, flagY); ctx.lineTo(flagX, flagY + size * 0.62); ctx.stroke();
  ctx.fillStyle = '#14705c';
  ctx.beginPath();
  ctx.moveTo(flagX, flagY);
  ctx.lineTo(flagX + size * 0.52, flagY + size * 0.16);
  ctx.lineTo(flagX, flagY + size * 0.34);
  ctx.closePath(); ctx.fill();

  // keys on the floor
  state.keys.forEach((k, i) => {
    if (k.taken) return;
    const cx = ox + (k.x + 0.5) * size; const cy = oy + (k.y + 0.5) * size;
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, size * 0.75);
    glow.addColorStop(0, 'rgba(255,183,3,.75)');
    glow.addColorStop(1, 'rgba(255,183,3,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - size * 0.75, cy - size * 0.75, size * 1.5, size * 1.5);
    drawKeyShape(ctx, cx, cy, size * 0.34, KEY_COLORS[i]);
  });

  // sealed doors + dawn door
  state.doors.forEach((d, i) => {
    drawDoor(ctx, ox + d.x * size, oy + d.y * size, size, i, d.open);
  });
  drawDawnDoor(ctx, ox + state.exit[0] * size, oy + state.exit[1] * size, size);


  // sparkle burst where a key was taken or a seal opened
  if (state.burst) {
    const age = (now - state.burst.t) / 900;
    if (age < 1) {
      const cx = ox + (state.burst.x + 0.5) * size;
      const cy = oy + (state.burst.y + 0.5) * size;
      ctx.strokeStyle = state.burst.color;
      ctx.lineWidth = 3;
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5;
        const r1 = size * (0.3 + age * 0.9);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r1 * 0.6, cy + Math.sin(a) * r1 * 0.6);
        ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.stroke();
      }
    }
  }

  // the pursuit thread: his shortest road to you, drawn in alarm red
  const hunt = state.won ? null : wardenPath();
  if (hunt && hunt.length > 1) {
    ctx.strokeStyle = 'rgba(201,59,29,.85)';
    ctx.lineWidth = Math.max(3.5, size * 0.16);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.setLineDash([size * 0.3, size * 0.22]);
    ctx.beginPath();
    hunt.slice(0, 9).forEach(([x, y], i) => {
      const px = ox + (x + 0.5) * size; const py = oy + (y + 0.5) * size;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }

  drawWarden(ctx, ox + (state.wardenRender[0] + 0.5) * size,
    oy + (state.wardenRender[1] + 0.5) * size, size);
  drawHero(ctx, ox + (state.renderPos[0] + 0.5) * size,
    oy + (state.renderPos[1] + 0.5) * size, size);
  drawEventPopups(ox, oy, size);
}

// Big in-maze event numbers, the way the strongest covers announce a
// seal opening: the last opened seal pays +600 where it happened, and
// the key in hand is named next to the hero carrying it.
function drawEventPopups(ox, oy, size) {
  const opened = state.doors.map((d, i) => (d.open ? i : -1)).filter((i) => i >= 0);
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (opened.length && !state.won) {
    const i = opened[opened.length - 1];
    const d = state.doors[i];
    const px = ox + (d.x + 0.5) * size;
    const py = Math.max(size * 0.8, oy + d.y * size - size * 0.55);
    ctx.font = '900 ' + Math.round(size * 0.78) + 'px Verdana';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(6,20,16,.9)';
    const line = 'SEAL ' + ROMAN[i] + ' OPEN +600';
    ctx.strokeText(line, px, py);
    ctx.fillStyle = '#7CFC9B';
    ctx.fillText(line, px, py);
  }
  const held = state.keys.findIndex((k, i) => k.taken && !state.doors[i].open);
  if (held >= 0 && !state.won) {
    const px = ox + (state.renderPos[0] + 2.1) * size;
    const py = oy + state.renderPos[1] * size - size * 0.72;
    ctx.font = '900 ' + Math.round(size * 0.64) + 'px Verdana';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(40,24,2,.92)';
    const line = KEY_NAMES[held].toUpperCase() + ' HELD +400';
    ctx.strokeText(line, px, py);
    ctx.fillStyle = '#ffd60a';
    ctx.fillText(line, px, py);
  }
  ctx.restore();
}

function drawMinimap() {
  const { cols, rows } = state.spec;
  const pal = PALETTES[state.spec.hue];
  const size = Math.min(mini.width / cols, mini.height / rows);
  const ox = (mini.width - size * cols) / 2;
  const oy = (mini.height - size * rows) / 2;
  mctx.fillStyle = '#0a1626';
  mctx.fillRect(0, 0, mini.width, mini.height);
  for (let x = 0; x < cols; x++) {
    for (let y = 0; y < rows; y++) {
      const explored = state.explored.has(x + ',' + y);
      mctx.fillStyle = explored ? '#f3e2b8' : '#1c3350';
      mctx.fillRect(ox + x * size, oy + y * size, size, size);
    }
  }
  mctx.strokeStyle = pal.wall;
  mctx.lineWidth = Math.max(1.6, size * 0.22);
  mctx.lineCap = 'round';
  mctx.beginPath();
  for (let x = 0; x < cols; x++) {
    for (let y = 0; y < rows; y++) {
      if (!state.explored.has(x + ',' + y)) continue;
      const px = ox + x * size; const py = oy + y * size;
      const w = state.walls[x][y];
      if (w[0]) { mctx.moveTo(px, py); mctx.lineTo(px + size, py); }
      if (w[3]) { mctx.moveTo(px, py); mctx.lineTo(px, py + size); }
      if (x === cols - 1 && w[1]) { mctx.moveTo(px + size, py); mctx.lineTo(px + size, py + size); }
      if (y === rows - 1 && w[2]) { mctx.moveTo(px, py + size); mctx.lineTo(px + size, py + size); }
    }
  }
  mctx.stroke();
  state.keys.forEach((k, i) => {
    if (k.taken || !state.explored.has(k.x + ',' + k.y)) return;
    mctx.fillStyle = KEY_COLORS[i];
    mctx.strokeStyle = '#5d3a05'; mctx.lineWidth = 1.2;
    mctx.beginPath();
    mctx.arc(ox + (k.x + 0.5) * size, oy + (k.y + 0.5) * size, size * 0.34, 0, Math.PI * 2);
    mctx.fill(); mctx.stroke();
  });
  state.doors.forEach((d) => {
    mctx.fillStyle = d.open ? '#14705c' : '#c93b1d';
    mctx.fillRect(ox + d.x * size + 1, oy + d.y * size + 1, size - 2, size - 2);
  });
  mctx.fillStyle = '#ffd60a';
  mctx.strokeStyle = '#7a5a21'; mctx.lineWidth = 1.5;
  mctx.beginPath();
  mctx.arc(ox + (state.exit[0] + 0.5) * size, oy + (state.exit[1] + 0.5) * size, size * 0.42, 0, Math.PI * 2);
  mctx.fill(); mctx.stroke();
  mctx.fillStyle = '#3b1163';
  mctx.strokeStyle = '#ffd60a'; mctx.lineWidth = 2;
  mctx.beginPath();
  mctx.arc(ox + (state.warden[0] + 0.5) * size, oy + (state.warden[1] + 0.5) * size, size * 0.46, 0, Math.PI * 2);
  mctx.fill(); mctx.stroke();
  mctx.fillStyle = '#e4572e';
  mctx.strokeStyle = '#fff6df'; mctx.lineWidth = 2;
  mctx.beginPath();
  mctx.arc(ox + (state.player[0] + 0.5) * size, oy + (state.player[1] + 0.5) * size, size * 0.4, 0, Math.PI * 2);
  mctx.fill(); mctx.stroke();
}

function renderAll() {
  renderPanels();
  drawBoard(performance.now());
  drawMinimap();
}

// ---------- input ----------
const KEY_DIRS = {
  ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1,
  ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3,
};
window.addEventListener('keydown', (event) => {
  if (event.code in KEY_DIRS) {
    event.preventDefault();
    tryMove(KEY_DIRS[event.code]);
  } else if (event.code === 'KeyE') {
    openAdjacentDoor();
  } else if (event.code === 'KeyH') {
    useHint();
  } else if (event.code === 'KeyR') {
    loadMaze(state.mazeIndex, true);
  } else if (event.code === 'BracketRight') {
    loadMaze(state.mazeIndex + 1, true);
  } else if (event.code === 'BracketLeft') {
    loadMaze(state.mazeIndex - 1, true);
  }
});
board.addEventListener('click', (event) => {
  const rect = board.getBoundingClientRect();
  const { size, ox, oy } = cellGeometry();
  const gx = Math.floor((event.clientX - rect.left - ox) / size);
  const gy = Math.floor((event.clientY - rect.top - oy) / size);
  const dx = gx - state.player[0]; const dy = gy - state.player[1];
  if (Math.abs(dx) + Math.abs(dy) === 1) {
    tryMove(DIRS.findIndex((d) => d.dx === dx && d.dy === dy));
  }
});

// ---------- main loop: smooth hero glide + run timer ----------
let lastTick = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - lastTick) / 1000);
  lastTick = now;
  if (!state.frozen && !state.won) {
    const before = Math.floor(state.seconds);
    state.seconds += dt;
    if (Math.floor(state.seconds) !== before) renderPanels();
  }
  const glide = Math.min(1, dt * 11);
  state.renderPos[0] += (state.player[0] - state.renderPos[0]) * glide;
  state.renderPos[1] += (state.player[1] - state.renderPos[1]) * glide;
  state.wardenRender[0] += (state.warden[0] - state.wardenRender[0]) * glide;
  state.wardenRender[1] += (state.warden[1] - state.wardenRender[1]) * glide;
  drawBoard(now);
  requestAnimationFrame(loop);
}

// ---------- staged runs for screenshots (?shot=1..4) ----------
// Each shot stages a real mid-run position of the actual game: doors
// opened in order, keys taken in order, the map filled by the stretches
// already walked, and the timer/steps a run to that point would show.
function stageRun({ maze, openDoors, takenKeys, atDoor, atExit, seconds, steps, clearedUpTo, mapTarget }) {
  loadMaze(maze, false);
  for (let i = 0; i < clearedUpTo; i++) state.cleared.add(i);
  for (let i = 0; i < openDoors; i++) state.doors[i].open = true;
  for (let i = 0; i < takenKeys; i++) state.keys[i].taken = true;
  // Walk the road as far as the staged position so trail + map agree.
  let targetIndex = state.road.length - 1;
  if (atDoor !== undefined) targetIndex = state.doors[atDoor].roadIndex - 1;
  if (atExit) targetIndex = state.road.length - 1;
  state.trail = state.road.slice(0, targetIndex + 1).map((c) => [...c]);
  state.player = [...state.road[targetIndex]];
  state.renderPos = [...state.player];
  // The map shows every stretch already unlocked, filled as walked.
  const blocked = new Set(state.doors.filter((d) => !d.open).map((d) => d.x + ',' + d.y));
  state.explored = componentOf(state.walls, state.spec.cols, state.spec.rows, state.start, blocked);
  if (mapTarget) {
    // A loop in the walls can make the unlocked stretch read as the
    // whole vault; the filled map only claims the share a run to this
    // point would have walked, nearest cells first.
    const total = state.spec.cols * state.spec.rows;
    const want = Math.round(total * mapTarget / 100);
    const dist = new Map([[state.start[0] + ',' + state.start[1], 0]]);
    const queue = [state.start];
    while (queue.length) {
      const [cx, cy] = queue.shift();
      for (const [nx, ny] of neighbours(state.walls, state.spec.cols, state.spec.rows, cx, cy)) {
        const k = nx + ',' + ny;
        if (!dist.has(k)) { dist.set(k, dist.get(cx + ',' + cy) + 1); queue.push([nx, ny]); }
      }
    }
    const ranked = [...state.explored].sort((a, b) => (dist.get(a) || 0) - (dist.get(b) || 0));
    state.explored = new Set(ranked.slice(0, want));
  }
  reveal(state.player, 2);
  state.seconds = seconds;
  state.steps = steps;
  state.frozen = true;
}

function placeWardenOnRoad(roadIndex) {
  const at = Math.max(0, Math.min(state.road.length - 1, roadIndex));
  state.warden = [...state.road[at]];
  state.wardenRender = [...state.warden];
}

function stageShot(n) {
  if (n === 1) {
    stageRun({ maze: 6, openDoors: 2, takenKeys: 3, atDoor: 2, seconds: 102, steps: 148, clearedUpTo: 6 });
    placeWardenOnRoad(state.doors[2].roadIndex - 5);
    state.facing = -1; // glancing back at the hunter, key clear of Seal III
    showCallout('COUNTDOWN ' + wardenDistance() + ' — WARDEN VEX BEHIND YOU · OPEN SEAL III NOW!');
    setMessage('Two seals open, Ivory Key in hand — and Warden Vex is closing in behind you.');
  } else if (n === 2) {
    stageRun({ maze: 11, openDoors: 4, takenKeys: 4, atDoor: 4, seconds: 161, steps: 236, clearedUpTo: 11, mapTarget: 78 });
    state.player = [state.doors[3].x, state.doors[3].y];
    state.renderPos = [...state.player];
    placeWardenOnRoad(state.doors[3].roadIndex - 7);
    state.burst = { x: state.doors[3].x, y: state.doors[3].y, t: performance.now() - 260, color: '#ffb703' };
    showCallout('SEAL IV OPEN — 4 OF 5 · WARDEN VEX ' + wardenDistance() + ' STEPS BEHIND');
    setMessage('Seal IV swings wide. Only the Sun Key and Sealed Door V remain — keep running.');
  } else if (n === 3) {
    stageRun({ maze: 6, openDoors: 5, takenKeys: 5, atExit: true, seconds: 138, steps: 214, clearedUpTo: 6 });
    placeWardenOnRoad(2); // left behind at the entrance gate
    state.explored = new Set();
    for (let x = 0; x < state.spec.cols; x++) {
      for (let y = 0; y < state.spec.rows; y++) {
        if ((x * 7 + y * 13) % 9 !== 0) state.explored.add(x + ',' + y);
      }
    }
    state.won = true;
    state.cleared.add(6);
    showBanner('DAWN DOOR REACHED!',
      'Maze 7 of 18 cleared · 2:18 (par 2:30) · 214 steps (par 230) · Score ' +
      score().toLocaleString('en-US'));
    setMessage('All 5 keys spent, all 5 sealed doors open — sunrise through the Dawn Door.');
  } else if (n === 4) {
    stageRun({ maze: 17, openDoors: 1, takenKeys: 2, atDoor: 1, seconds: 74, steps: 121, clearedUpTo: 17 });
    // Stand a stretch back down the road so the hint thread has length.
    const backAt = Math.max(0, state.doors[1].roadIndex - 16);
    state.player = [...state.road[backAt]];
    state.renderPos = [...state.player];
    state.trail = state.road.slice(0, backAt + 1).map((c) => [...c]);
    reveal(state.player, 2);
    state.hints = 1;
    const blocked = new Set(state.doors.filter((d) => !d.open).map((d) => d.x + ',' + d.y));
    state.hintPath = findPath(state.walls, state.spec.cols, state.spec.rows,
      state.player, [state.doors[1].x, state.doors[1].y], blocked);
    state.hintUntil = performance.now() + 60000;
    placeWardenOnRoad(backAt - 5);
    showCallout('MAZE 18 — WARDEN VEX ' + wardenDistance() + ' STEPS BEHIND · FOLLOW THE THREAD');
    setMessage('The last vault maze. Coral Key held; the hint thread runs to Sealed Door II.');
  }
  renderAll();
}

const shot = Number(new URLSearchParams(location.search).get('shot') || 0);
if (shot >= 1 && shot <= 4) {
  stageShot(shot);
} else {
  loadMaze(6, false);
  for (let i = 0; i < 6; i++) state.cleared.add(i);
  renderAll();
}
requestAnimationFrame(loop);
