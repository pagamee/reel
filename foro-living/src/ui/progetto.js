// "Il progetto" overlay (content sections of the site). STUB with the final API: the overlay engineer replaces it.
import './progetto.css';
import { on } from '../core/state.js';

/** createProgetto({ container }) → { open(section?), close(), isOpen, dispose() }; listens to 'progetto:open' / 'progetto:close'. */
export function createProgetto({ container } = {}) {
  let open = false;
  const api = {
    open() {
      open = true;
    },
    close() {
      open = false;
    },
    get isOpen() {
      return open;
    },
    dispose() {
      offOpen();
      offClose();
    },
  };
  const offOpen = on('progetto:open', (o = {}) => api.open(o.section));
  const offClose = on('progetto:close', () => api.close());
  void container;
  return api;
}
