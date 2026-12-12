// Tiny store + event bus. Single source of UI/experience state.
//
// state = {
//   mode: 'intro'|'exterior'|'servizi'|'arrivo'|'unit'|'room',
//   unitId: string|null,     // unit id (C21, A39, ...) OR shared-space id (rooftop, lobby, ...) shown in unit/room modes
//   floor: number|null,      // staging floor of the selected unit ("posizione indicativa", never shown as a fact)
//   roomId: string|null,     // room being visited (room mode)
//   mood: 'chiaro'|'scuro',  // finishes mood
//   hoverFloor: number|null, // floor band highlighted on the building
//   hoverUnit: string|null,  // unit row hovered in the listino (building highlights its loggia)
//   panel: string|null,      // open overlay: 'progetto'|'booking'|null
//   ready: boolean,          // loader finished
//   quality: 'low'|'medium'|'high',
//   time: 'giorno'|'tramonto'|'sera'   // time of day of the scene
// }
//
// Bus events (convention shared by all modules):
//   'change'            ({ state, prev, keys })           after any setState that changed something
//   'change:<key>'      (value, prevValue, state)         per changed key, e.g. 'change:mode'
//   'nav:go'            ({ mode, unitId?, floor?, roomId? })  request a navigation (handled by main.js go())
//   'nav:back'          ()                                 step back (room→unit→previous tab)
//   'hotspots'          ([{ id, index, name, subtitle, x, y, visible, kind }])  screen-space markers, emitted per frame by dollhouse/walk
//   'hotspot:click'     ({ id, kind })                     UI → logic
//   'heading'           ({ deg })                          walk controller compass heading 0..359 (0 = nord)
//   'loader:progress'   ({ p, label })                     0..1
//   'loader:done'       ()
//   'booking:open'      ({ unitId? })   'booking:close' ()
//   'progetto:open'     ({ section? })  'progetto:close' ()
//   'quality'           ({ level, pixelRatio })
//   'quality:request'   ({ level })                        UI → app: change the quality level
//   'time:request'      ({ time })                         UI → environment: change the time of day
//   'walk:room'         ({ roomId })                       the visitor walked into another room
//   'context:lost' / 'context:restored'

export const MODES = ['intro', 'exterior', 'servizi', 'arrivo', 'unit', 'room'];
export const MOODS = ['chiaro', 'scuro'];

const state = {
  mode: 'intro',
  unitId: null,
  floor: null,
  roomId: null,
  mood: 'chiaro',
  hoverFloor: null,
  hoverUnit: null,
  panel: null,
  ready: false,
  quality: 'high',
  time: 'tramonto',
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
