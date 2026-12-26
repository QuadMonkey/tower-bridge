// The realism test: REAL switches the new sky, water, camera and surfaces on. ?look=real or ?look=original wins over the menu.
const asked = new URLSearchParams(globalThis.location?.search).get('look'); // no location under Node: the tests run the original
let stored = {};
try { stored = JSON.parse(localStorage.getItem('towerbridge') || '{}'); } catch { /* damaged: use the default */ }
export const REAL = !!globalThis.location && (asked ?? stored.look ?? 'real') === 'real';
