export const VERSION = '0.1.2';

// type id = index. Order is stable; render layer maps id -> sprite/color.
export const TYPES = ['cola', 'pink', 'juice', 'cheese', 'green', 'grape'];

export const SIDES = ['top', 'right', 'bottom', 'left'];
export const SHELF_SIZE = 3;

export const DIRS = {
  up:    { dr: -1, dc: 0, side: 'top' },
  down:  { dr: 1,  dc: 0, side: 'bottom' },
  left:  { dr: 0,  dc: -1, side: 'left' },
  right: { dr: 0,  dc: 1,  side: 'right' },
};

export const idx = (r, c, N) => r * N + c;
export const rc = (i, N) => ({ r: Math.floor(i / N), c: i % N });
