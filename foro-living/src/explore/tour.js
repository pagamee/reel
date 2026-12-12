// Guided tour: plays the site like a short film (the building, one home from the cutaway to its
// rooms, the roof garden, the arrival on the square). Any input from the visitor stops it and
// leaves them exactly where the tour was.
const STOP = Symbol('tour:stop');

export function createTour({ go, walk, setState, emit }) {
  let token = 0;
  let running = false;

  const wait = (ms) => {
    const t = token;
    return new Promise((res, rej) => setTimeout(() => (t === token ? res() : rej(STOP)), ms));
  };
  /** Awaits a transition, then checks that the tour is still the one playing. */
  const step = async (p) => {
    const t = token;
    await p;
    if (t !== token) throw STOP;
  };
  const pan = (deg, pitch = -4) => walk.active && walk.lookAt(walk.heading + deg, pitch);
  const card = (id) => document.querySelector(`.card[data-unit="${id}"]`);

  async function film() {
    const home = 'B29';
    await step(go('exterior'));
    await wait(4200);
    card(home)?.focus({ preventScroll: false });
    setState({ hoverUnit: home });
    await wait(2800);
    card(home)?.blur();
    await step(go('unit', { unitId: home }));
    await wait(5200);
    await step(go('room', { unitId: home, roomId: 'soggiorno' }));
    await wait(2400);
    pan(36);
    await wait(4200);
    pan(-72);
    await wait(5000);
    await step(go('room', { unitId: home, roomId: 'camera' }));
    await wait(1600);
    pan(28);
    await wait(4000);
    await step(go('room', { unitId: home, roomId: 'bagno' }));
    await wait(4600);
    await step(go('unit', { unitId: 'rooftop' }));
    await wait(4400);
    await step(go('room', { unitId: 'rooftop', roomId: 'lounge' }));
    await wait(2000);
    pan(64, -2);
    await wait(5600);
    await step(go('arrivo'));
    await wait(7000);
    await step(go('exterior'));
  }

  const INPUTS = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
  const onInput = (e) => {
    // the click that starts the tour (or toggles it from the menu) is not a reason to stop it
    if (e.target?.closest?.('[data-act=tour]')) return;
    stop();
  };
  function listen(on) {
    for (const type of INPUTS) window[on ? 'addEventListener' : 'removeEventListener'](type, onInput, { capture: true, passive: true });
  }

  function stop() {
    if (!running) return;
    token++;
    running = false;
    listen(false);
    emit('tour', { running: false });
  }

  function start() {
    if (running) return;
    running = true;
    token++;
    listen(true);
    emit('tour', { running: true });
    film()
      .catch((e) => {
        if (e !== STOP) console.warn('[tour]', e);
      })
      .finally(() => {
        if (running) stop();
      });
  }

  return {
    get running() {
      return running;
    },
    start,
    stop,
    toggle: () => (running ? stop() : start()),
  };
}
