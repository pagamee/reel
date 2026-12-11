// Tiny store + event bus. Single source of UI/experience state.
//
// state = {
//   mode: 'intro'|'exterior'|'attici'|'arrivo'|'floor'|'room',
//   unitId: string|null,     // unit OR shared-space id currently shown (floor/room modes)
//   floor: number|null,      // selected residential floor (2..12)
//   roomId: string|null,     // room being visited (room mode)
//   mood: 'elegance'|'essential',
//   hoverFloor: number|null, // floor band highlighted on the building
//   ready: boolean,          // loader finished
//   quality: 'low'|'medium'|'high'
// }
//
// Bus events (convention shared by all modules):
//   'change'            ({ state, prev, keys })           after any setState that changed something
//   'change:<key>'      (value, prevValue, state)         per changed key, e.g. 'change:mode'
//   'nav:go'            ({ mode, unitId?, floor?, roomId? })  request a navigation (handled by main.js go())
//   'nav:back'          ()                                 step back (room→floor→previous tab)
//   'hotspots'          ([{ id, index, name, subtitle, x, y, visible, kind }])  screen-space markers, emitted per frame by dollhouse/walk
//   'hotspot:click'     ({ id, kind })                     UI → logic
//   'heading'           ({ deg })                          walk controller compass heading 0..359 (0 = nord)
//   'loader:progress'   ({ p, label })                     0..1
//   'loader:done'       ()
//   'booking:open'      ({ typology? })   'booking:close' ()
//   'quality'           ({ level, pixelRatio })
//   'context:lost' / 'context:restored'

export const MODES = ['intro', 'exterior', 'attici', 'arrivo', 'floor', 'room'];
export const MOODS = ['elegance', 'essential'];

const state = {
  mode: 'intro',
  unitId: null,
  floor: null,
  roomId: null,
  mood: 'elegance',
  hoverFloor: null,
  ready: false,
  quality: 'high',
};

const listeners = new Map(); // event -> Set<fn>

export function getState() {
  return state;
}

export function on(event, fn) {
  if (typeof fn !== 'function') return () => {};
  let set = listeners.get(event);
  if (!set) listeners.set(event, (set = new Set()));
  set.add(fn);
  return () => off(event, fn);
}

export function off(event, fn) {
  const set = listeners.get(event);
  if (set) set.delete(fn);
}

export function once(event, fn) {
  const un = on(event, (...args) => {
    un();
    fn(...args);
  });
  return un;
}

export function emit(event, ...args) {
  const set = listeners.get(event);
  if (!set || set.size === 0) return;
  // copy: listeners may unsubscribe while being called
  for (const fn of [...set]) {
    try {
      fn(...args);
    } catch (err) {
      console.error(`[state] listener for "${event}" failed`, err);
    }
  }
}

export function setState(patch) {
  if (!patch) return state;
  const prev = { ...state };
  const keys = [];
  for (const key of Object.keys(patch)) {
    if (state[key] !== patch[key]) {
      state[key] = patch[key];
      keys.push(key);
    }
  }
  if (keys.length === 0) return state;
  for (const key of keys) emit(`change:${key}`, state[key], prev[key], state);
  emit('change', { state, prev, keys });
  return state;
}

export default { getState, setState, on, off, once, emit, MODES, MOODS };
