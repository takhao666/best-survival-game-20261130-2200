// Emberfall — keyboard and mouse input. Tracks held keys, the mouse in
// world coordinates, and one-shot actions (attack, eat, build, cook).
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouseX: 0, mouseY: 0, mouseDown: false,
    pressed: new Set(), // keys pressed since last consume
    clicked: false, // mouse pressed since last consume
  };

  const keyName = (e) => e.key.length === 1 ? e.key.toLowerCase() : e.key;

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    const k = keyName(e);
    if (!e.repeat) input.pressed.add(k);
    input.keys.add(k);
  });
  window.addEventListener('keyup', (e) => input.keys.delete(keyName(e)));
  window.addEventListener('blur', () => { input.keys.clear(); input.mouseDown = false; });

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - r.left;
    input.mouseY = e.clientY - r.top;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) { input.mouseDown = true; input.clicked = true; }
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });

  return input;
}

/** Movement vector from WASD / arrows, -1..1 on each axis. */
export function moveVector(input) {
  let mx = 0;
  let my = 0;
  if (input.keys.has('a') || input.keys.has('ArrowLeft')) mx -= 1;
  if (input.keys.has('d') || input.keys.has('ArrowRight')) mx += 1;
  if (input.keys.has('w') || input.keys.has('ArrowUp')) my -= 1;
  if (input.keys.has('s') || input.keys.has('ArrowDown')) my += 1;
  return { mx, my };
}

/** Take one-shot actions out of the input and clear them. */
export function consumeActions(input) {
  const actions = {
    attack: input.clicked || input.pressed.has(' '),
    interact: input.mouseDown || input.keys.has('f'),
    eatBerry: input.pressed.has('1'),
    eatMeal: input.pressed.has('2'),
    buildFire: input.pressed.has('b'),
    buildWall: input.pressed.has('n'),
    cook: input.pressed.has('c'),
    feedFire: input.pressed.has('f') && input.pressed.has('shift'),
    restart: input.pressed.has('r'),
    start: input.pressed.has('enter') || input.pressed.has('Enter') || input.clicked,
  };
  input.pressed.clear();
  input.clicked = false;
  return actions;
}
