import { TestBed } from '@angular/core/testing';
import { ControlHelpService } from './control-help.service';
import { GamepadMenuService } from './gamepad-menu.service';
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
