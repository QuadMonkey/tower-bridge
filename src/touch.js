// Touch controls for phones, tablets and touch laptops: a stick to move, a stick to look, and drag to look.
// stickValue(), lookRate() and governor() use no DOM, so tools/fly-test.mjs runs them.
const RADIUS = 56;

// thumb offset in pixels -> movement in -1..1; pushed fully is brisk
export function stickValue(dx, dy) {
  const l = Math.hypot(dx, dy), k = Math.min(1, l / RADIUS);
  return k < 0.12 ? { forward: 0, right: 0, fast: false } : { forward: -dy / l * k, right: dx / l * k, fast: k > 0.97 };
}

// look stick offset -> turning speed in radians a second (right and down positive). A gentle curve makes small pushes precise.
export function lookRate(dx, dy) {
  const l = Math.hypot(dx, dy), k = Math.max(0, Math.min(1, l / RADIUS) - 0.12) / 0.88;
  const s = k ** 1.6 * Math.PI / 180 / (l || 1);
  return { x: dx * s * 110, y: dy * s * 70 };
}

// A picture ratio that drops while the frame rate stays under 27 and never rises again, so it cannot bounce.
export function governor(ratio, least = 0.6) {
  let time = 0, frames = 0, slow = 0;
  return {
    ratio: () => ratio,
    // true when the ratio has just dropped
    frame(seconds) {
      if (seconds > 0.5) { time = frames = slow = 0; return false; } // the page was away
      time += seconds; frames++;
      if (time < 3) return false;
      slow = frames / time < 27 ? slow + 1 : 0;
      time = frames = 0;
      if (slow < 2 || ratio <= least) return false;
      slow = 0;
      ratio = Math.max(least, ratio * 0.85);
      return true;
    },
  };
}

// A second finger gets no click event, so buttons used while steering need this.
export function tap(el, fn) {
  el.addEventListener('click', fn);
  el.addEventListener('pointerup', e => { if (e.pointerType === 'touch' && !e.isPrimary) fn(); });
}

export const usingTouch = () => document.body.classList.contains('touch');

// sticks: the two resting circles, move then look. look(dx, dy) turns the view by a drag; active() says whether the game takes input.
export function createTouch({ view, sticks: [left, right], look, active }) {
  const set = on => document.body.classList.toggle('touch', on);
  set(matchMedia('(pointer: coarse)').matches);
  addEventListener('pointerdown', e => set(e.pointerType !== 'mouse'), true);
  addEventListener('keydown', () => set(false), true);
  // no long-press menu, no iOS pinch zoom
  addEventListener('contextmenu', e => { if (usingTouch()) e.preventDefault(); });
  addEventListener('gesturestart', e => e.preventDefault());

  let move = null, aim = null, turn = null, value = stickValue(0, 0), want = lookRate(0, 0), rate = lookRate(0, 0);
  // back to its faint resting place (the style sheet's)
  const park = stick => {
    stick.style.left = stick.style.top = stick.firstElementChild.style.transform = '';
    stick.classList.remove('held');
  };
  const centre = (stick, e) => {
    stick.style.left = `${e.clientX}px`; stick.style.top = `${e.clientY}px`;
    stick.classList.add('held');
    return { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  // moves the knob and returns how far the thumb is from the centre
  const push = (stick, from, e) => {
    const dx = e.clientX - from.x, dy = e.clientY - from.y, k = Math.min(1, RADIUS / (Math.hypot(dx, dy) || 1));
    stick.firstElementChild.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    return [dx, dy];
  };
  const reset = () => {
    move = aim = turn = null;
    value = stickValue(0, 0);
    want = lookRate(0, 0); rate = lookRate(0, 0);
    park(left); park(right);
  };
  view.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' || !active()) return;
    // in the lower screen each half's stick comes to the thumb; anywhere else drags the view
    const low = e.clientY > innerHeight * 0.35, onLeft = e.clientX < innerWidth / 2;
    if (low && onLeft && !move) move = centre(left, e);
    else if (low && !onLeft && !aim) aim = centre(right, e);
    else if (!turn) turn = { id: e.pointerId, x: e.clientX, y: e.clientY };
    else return;
    view.setPointerCapture(e.pointerId);
  });
  view.addEventListener('pointermove', e => {
    if (e.pointerId === move?.id) value = stickValue(...push(left, move, e));
    else if (e.pointerId === aim?.id) want = lookRate(...push(right, aim, e));
    else if (e.pointerId === turn?.id) {
      look(e.clientX - turn.x, e.clientY - turn.y);
      turn.x = e.clientX; turn.y = e.clientY;
    }
  });
  const lift = e => {
    if (e.pointerId === move?.id) { move = null; value = stickValue(0, 0); park(left); }
    if (e.pointerId === aim?.id) { aim = null; want = lookRate(0, 0); park(right); }
    if (e.pointerId === turn?.id) turn = null;
  };
  view.addEventListener('pointerup', lift);
  view.addEventListener('pointercancel', lift);

  // how far the look stick turns the view this frame, in radians; lightly smoothed, the same at any frame rate
  const turned = dt => {
    const k = 1 - Math.exp(-dt / 0.06);
    rate.x += (want.x - rate.x) * k; rate.y += (want.y - rate.y) * k;
    return { x: rate.x * dt, y: rate.y * dt };
  };

  return { reset, turned, input: () => value };
}
