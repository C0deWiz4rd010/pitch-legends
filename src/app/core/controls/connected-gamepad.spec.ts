import { connectedGamepad } from './connected-gamepad';

describe('Connected gamepad', () => {
  const list = (pads: unknown[] | undefined) => Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: pads && (() => pads) });
  afterEach(() => { delete (navigator as { getGamepads?: unknown }).getGamepads; });

  it('finds the controller in whatever slot the browser lists it', () => {
    const pad = { index: 1, connected: true, mapping: 'standard' };
    for (const pads of [[pad], [null, pad], [null, null, null, pad]]) {
      list(pads);
      expect(connectedGamepad()).toBe(pad);
    }
  });

  it('prefers a real controller to a device without the standard layout and one that has gone', () => {
    const wheel = { connected: true, mapping: '' }, gone = { connected: false, mapping: 'standard' }, pad = { connected: true, mapping: 'standard' };
    list([gone, wheel, pad]);
    expect(connectedGamepad()).toBe(pad);
    list([null, wheel, gone]);
    expect(connectedGamepad()).toBe(wheel);
  });

  it('copes with an empty list and a browser without controllers', () => {
    list([null, null]);
    expect(connectedGamepad()).toBeNull();
    list(undefined);
    expect(connectedGamepad()).toBeNull();
  });
});
