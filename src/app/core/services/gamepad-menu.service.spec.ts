import { TestBed } from '@angular/core/testing';
import { ControlHelpService } from './control-help.service';
import { GamepadMenuService, nearestInDirection } from './gamepad-menu.service';
import { LastDeviceService } from './last-device.service';

describe('The controller in menus', () => {
  const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
  let menu: { poll(time: number): void }, device: LastDeviceService['device'], time = 0;
  const poll = () => menu.poll(time += 1000);

  beforeEach(() => {
    pad.axes = [0, 0, 0, 0];
    for (const button of pad.buttons) button.pressed = false;
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { getGamepads: () => [null, pad] }));
    // Nothing has a place on a page that is never laid out.
    vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(document.body);
    Element.prototype.scrollIntoView ??= () => undefined;
    menu = TestBed.inject(GamepadMenuService) as unknown as typeof menu;
    device = TestBed.inject(LastDeviceService).device;
    document.body.innerHTML = '<button id="outside">o</button><main tabindex="-1"><button id="a">a</button><button id="b">b</button></main>';
  });

  afterEach(() => { document.body.innerHTML = ''; vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it('does not get stuck in a dialog that waits on the page to be opened', () => {
    document.body.insertAdjacentHTML('beforeend', '<dialog aria-modal="true"><button id="inside">i</button></dialog>');
    document.getElementById('a')!.focus();
    pad.axes = [0, 1, 0, 0];
    poll();
    expect(document.activeElement?.closest('dialog')).toBeNull();
    expect(document.activeElement).not.toBe(document.body);
    pad.axes = [0, 0, 0, 0];
    poll();
    (document.activeElement as HTMLElement).blur();
    pad.axes = [0, 1, 0, 0];
    poll();
    expect(document.activeElement?.id).toBe('outside');
  });

  it('counts as the last device once it is used, not while it only lies there', () => {
    poll();
    expect(device()).toBe('keyboard');
    pad.buttons[0].pressed = true;
    poll();
    expect(device()).toBe('gamepad');
    window.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerType: 'mouse' }));
    expect(device()).toBe('keyboard');
    // Still held: nobody has pressed it anew.
    poll();
    expect(device()).toBe('keyboard');
    window.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerType: 'touch' }));
    expect(device()).toBe('touch');
    pad.axes = [0, 1, 0, 0];
    poll();
    expect(device()).toBe('gamepad');
    // The Escape that closes a layer for the controller is no key of the player.
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
    expect(device()).toBe('gamepad');
  });

  it('opens the guide with the buttons of that device', () => {
    const help = TestBed.inject(ControlHelpService);
    TestBed.inject(LastDeviceService).note('gamepad');
    help.open();
    expect(help.device()).toBe('gamepad');
    help.open('basics', 'touch');
    expect(help.device()).toBe('touch');
  });

  it('steps from the frame around the page to the first control inside it', () => {
    document.querySelector('main')!.focus();
    pad.axes = [0, 1, 0, 0];
    poll();
    expect(document.activeElement?.id).toBe('a');
  });

  it('does not move the focus with a stick that still steers the man on the pitch', () => {
    document.body.insertAdjacentHTML('beforeend', '<div class="match-shell"><canvas aria-label="Live football pitch"></canvas></div>');
    pad.axes = [1, 0, 0, 0];
    poll();
    document.querySelector('.match-shell')!.remove();
    document.getElementById('b')!.focus();
    poll();
    poll();
    expect(document.activeElement?.id).toBe('b');
    pad.axes = [0, 0, 0, 0];
    poll();
    (document.activeElement as HTMLElement).blur();
    pad.axes = [1, 0, 0, 0];
    poll();
    expect(document.activeElement?.id).toBe('outside');
  });

  it('walks a list to its end before it goes to a button that stands still below it', () => {
    document.body.innerHTML = '<div id="list" style="overflow-y: auto"><button id="one">1</button><button id="two">2</button></div><button id="go">go</button>';
    const at = (id: string, top: number) => vi.spyOn(document.getElementById(id)!, 'getBoundingClientRect').mockReturnValue({ left: 0, right: 100, top, bottom: top + 40 } as DOMRect);
    at('one', 0);
    at('two', 300);
    at('go', 120);
    const list = document.getElementById('list')!;
    vi.spyOn(list, 'scrollHeight', 'get').mockReturnValue(400);
    vi.spyOn(list, 'clientHeight', 'get').mockReturnValue(100);
    document.getElementById('one')!.focus();
    for (const expected of ['two', 'go']) {
      if (expected === 'go') at('go', 420);
      pad.buttons[13].pressed = true;
      poll();
      pad.buttons[13].pressed = false;
      poll();
      expect(document.activeElement?.id).toBe(expected);
    }
  });

  it('has nothing behind the title to go back to', () => {
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    const press = () => { pad.buttons[1].pressed = true; poll(); pad.buttons[1].pressed = false; poll(); };
    press();
    expect(back).toHaveBeenCalledTimes(1);
    document.body.innerHTML = '<app-start><a href="/quick" id="word">word</a></app-start>';
    document.getElementById('word')!.focus();
    press();
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('does not leave the match with a shot that comes after the whistle', () => {
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined), at = (ms: number) => menu.poll(time += ms);
    const press = (ms: number) => { pad.buttons[1].pressed = true; at(ms); pad.buttons[1].pressed = false; at(30); };
    const whistle = (page: string) => { document.body.innerHTML = page; };
    const play = () => whistle('<div class="match-shell"><canvas aria-label="Live football pitch"></canvas></div>');
    for (const page of ['<div class="match-shell match-shell--parked"><canvas aria-label="Live football pitch"></canvas></div><section data-stay><button id="on">2. Halbzeit</button></section>', '<section data-stay><button id="on">Weiter</button></section>']) {
      play();
      at(1000);
      // The button is already down when the whistle goes, and again right after it.
      pad.buttons[1].pressed = true;
      at(16);
      whistle(page);
      const on = vi.fn();
      document.getElementById('on')!.addEventListener('click', on);
      document.getElementById('on')!.focus();
      at(16);
      pad.buttons[1].pressed = false;
      at(16);
      press(100);
      press(2000);
      expect(back).not.toHaveBeenCalled();
      pad.buttons[0].pressed = true;
      at(16);
      pad.buttons[0].pressed = false;
      at(16);
      expect(on).toHaveBeenCalledTimes(1);
    }
    // After a practice match there is nothing to lose, but the thumb still gets its moment.
    play();
    at(1000);
    whistle('<button>Revanche</button>');
    press(100);
    expect(back).not.toHaveBeenCalled();
    press(500);
    expect(back).toHaveBeenCalledTimes(1);
    // On another page the next press is meant for it, however soon it comes.
    play();
    at(1000);
    whistle('<button>Revanche</button>');
    at(16);
    const here = location.pathname;
    window.history.pushState(null, '', '/elsewhere');
    press(50);
    window.history.replaceState(null, '', here);
    expect(back).toHaveBeenCalledTimes(2);
  });

  it('walks past a closed fold, over its heading, and past what does not take the focus', () => {
    document.body.innerHTML = '<button id="top">t</button><details><summary id="fold">f</summary><button id="within">w</button></details><button id="numb">n</button><button id="go">go</button>';
    const at = (id: string, top: number) => vi.spyOn(document.getElementById(id)!, 'getBoundingClientRect').mockReturnValue({ left: 0, right: 100, top, bottom: top + 40 } as DOMRect);
    ['top', 'fold', 'within', 'numb', 'go'].forEach((id, index) => at(id, index * 50));
    vi.spyOn(document.getElementById('numb')!, 'focus').mockImplementation(() => undefined);
    document.getElementById('top')!.focus();
    const seen: string[] = [], down = () => { pad.buttons[13].pressed = true; poll(); pad.buttons[13].pressed = false; poll(); seen.push(document.activeElement!.id); };
    down(); down(); down();
    expect(seen).toEqual(['fold', 'go', 'go']);
    document.querySelector('details')!.open = true;
    document.getElementById('fold')!.focus();
    down();
    expect(seen.at(-1)).toBe('within');
  });

  it('does not take a wider row that touches this one for a neighbour', () => {
    const row = { left: 0, top: 0, right: 200, bottom: 40 }, wider = { left: 0, top: 40, right: 320, bottom: 80 }, beside = { left: 400, top: 100, right: 500, bottom: 140 };
    expect(nearestInDirection(row, [wider], 'right')).toBe(-1);
    expect(nearestInDirection(row, [wider, beside], 'right')).toBe(1);
    expect(nearestInDirection(row, [wider], 'down')).toBe(0);
    expect(nearestInDirection(row, [{ left: 210, top: 10, right: 300, bottom: 50 }], 'right')).toBe(0);
  });

  it('lets a thing that is held move itself before the focus moves on', () => {
    const held = document.getElementById('a')!, moved: string[] = [];
    held.addEventListener('keydown', (event) => { moved.push(event.key); if (moved.length === 1) event.preventDefault(); });
    held.focus();
    const push = () => { pad.axes = [0, 1, 0, 0]; poll(); pad.axes = [0, 0, 0, 0]; poll(); };
    push();
    expect([moved.length, moved[0]]).not.toEqual([1, 'ArrowDown']);
    held.focus();
    held.dataset['held'] = '';
    moved.length = 0;
    push();
    expect(moved).toEqual(['ArrowDown']);
    expect(document.activeElement).toBe(held);
  });
});
