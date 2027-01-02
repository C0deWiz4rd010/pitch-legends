import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { GamepadMenuService } from '../../core/services/gamepad-menu.service';
import { IconComponent } from '../components/icon.component';
import { KIT, KIT_FORMS } from './kit';
import { RoomComponent } from './room';
import { TallyComponent, StrokeComponent } from './progress';
import { CareComponent, MoneyComponent, RateComponent } from './small';

@Component({
  imports: [KIT, KIT_FORMS, FormsModule, RoomComponent, IconComponent, TallyComponent, StrokeComponent, CareComponent, MoneyComponent, RateComponent],
  template: `
    <button appBand id="band" [busy]="busy()" (click)="clicks.set(clicks() + 1)">Los</button>
    <a appTape id="tape" href="#there" [attr.aria-disabled]="waiting() || null" (click)="clicks.set(clicks() + 1)">Weiter</a>
    <button appPocket id="pocket" armLabel="Wirklich?" (confirmed)="gone.set(gone() + 1)">Löschen</button>
    <div appRail role="tablist" aria-label="Team">
      @for (name of ['a', 'b', 'c']; track name) { <button role="tab" appPlate [id]="'tab-' + name" [selected]="tab() === name" (click)="tab.set(name)">{{ name }}</button> }
      <button role="tab" appPlate id="tab-off" disabled>off</button>
    </div>
    <a appPlate id="area" href="#squad" aria-current="page">Team</a>
    <button appPick id="pick" [chosen]="true">Tor</button>
    <button appThing id="plain">Trikot</button><button appThing id="chosen" [chosen]="false">Trikot</button>
    <button appSnip="close" id="snip" aria-label="Schließen"></button>
    <span class="kit-list"><select appList id="list" [ngModel]="level()" (ngModelChange)="level.set($event)"><option value="a">A</option><option value="b">B</option></select></span>
    <app-slide unit=" %"><input type="range" appSlide id="slide" min="0" max="200" [ngModel]="volume()" (ngModelChange)="volume.set($event)" /></app-slide>
    <app-number><input type="number" appNumber id="age" min="16" max="40" [ngModel]="age()" (ngModelChange)="age.set($event)" /></app-number>
    <app-number id="long"><input type="number" appNumber min="0" max="9000000" value="5" /></app-number>
    <button appSwitch id="switch" [chosen]="on()" (click)="on.set(!on())">Ruhig</button>
    <label><input type="checkbox" appTick id="tick" [ngModel]="on()" (ngModelChange)="on.set($event)" />Ton</label>
    <app-stroke id="stroke" [value]="150" [max]="120" label="Form" /><app-tally id="tally" [value]="7" [of]="12" label="Punkte" />
    <app-care id="care" text="Steigt mit guten Spielen." label="Was ist Form?" /><app-money id="money" [value]="-1250000" /><app-rate id="guess" [value]="60" [to]="71" /><app-rate id="sure" [value]="66" [to]="66" />
    <app-icon id="old" name="check" />
    <app-room place="office" id="room"><app-icon id="new" name="check" /></app-room>
  `,
})
class HostComponent {
  readonly busy = signal(false);
  readonly waiting = signal(false);
  readonly clicks = signal(0);
  readonly gone = signal(0);
  readonly tab = signal('a');
  readonly level = signal('a');
  readonly volume = signal(50);
  readonly age = signal(23);
  readonly on = signal(true);
}

describe('The parts of the menu kit', () => {
  let fixture: ComponentFixture<HostComponent>, host: HostComponent;
  const at = <T extends HTMLElement = HTMLElement>(id: string) => (fixture.nativeElement as HTMLElement).querySelector<T>(`#${id}`)!;
  const settle = async () => { fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges(); };

  beforeEach(async () => {
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    document.body.append(fixture.nativeElement);
    await settle();
  });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); fixture.destroy(); });

  it('shows a rating as one number and a guess as two', () => {
    expect([at('guess').textContent, at('sure').textContent]).toEqual(['60–71', '66']);
  });

  it('dress the native element and leave its text and role alone', () => {
    expect([at('band').className, at('band').dataset['kit'], at('band').textContent, at('band').getAttribute('role')]).toEqual(['kit-thing kit-band', 'band', 'Los', null]);
    expect(at('snip').dataset['sign']).toBe('close');
    for (const element of (fixture.nativeElement as HTMLElement).querySelectorAll('button, select, input, a')) expect(element.getAttribute('data-kit'), element.outerHTML).toBeTruthy();
  });

  it('do nothing while they are busy or wait, but stay in reach', async () => {
    at('band').click();
    expect(host.clicks()).toBe(1);
    host.busy.set(true);
    host.waiting.set(true);
    await settle();
    at('band').click();
    const followed = at('tape').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect([host.clicks(), followed, at('band').getAttribute('aria-busy'), at('band').hasAttribute('disabled')]).toEqual([1, false, 'true', false]);
    expect(at('band').querySelector('.kit-rolling')).toBeTruthy();
    host.busy.set(false);
    await settle();
    expect([at('band').hasAttribute('aria-busy'), at('band').querySelector('.kit-rolling')]).toEqual([false, null]);
  });

  it('ask twice before anything is lost', async () => {
    vi.useFakeTimers();
    const pocket = at('pocket'), press = (detail = 0) => { pocket.dispatchEvent(new MouseEvent('click', { bubbles: true, detail })); fixture.detectChanges(); };
    press(1);
    expect([host.gone(), pocket.textContent!.trim()]).toEqual([0, 'Wirklich?']);
    press(2);
    expect(host.gone()).toBe(0);
    press(1);
    expect([host.gone(), pocket.textContent!.trim()]).toEqual([1, 'Löschen']);
    press();
    vi.advanceTimersByTime(4100);
    press();
    expect(host.gone()).toBe(1);
    pocket.dispatchEvent(new FocusEvent('blur'));
    press();
    expect(host.gone()).toBe(1);
    const outside = vi.fn();
    document.body.addEventListener('keydown', outside, { once: true });
    pocket.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect([pocket.textContent!.trim(), outside.mock.calls.length]).toEqual(['Löschen', 0]);
    document.body.removeEventListener('keydown', outside);
  });

  it('let the arrow keys walk along the rail, past a plate that is switched off', async () => {
    const key = async (name: string) => { document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })); await settle(); };
    const stops = () => ['a', 'b', 'c'].map((name) => at(`tab-${name}`).tabIndex);
    expect(stops()).toEqual([0, -1, -1]);
    at('tab-a').focus();
    await key('ArrowRight');
    expect([host.tab(), document.activeElement!.id, stops()]).toEqual(['b', 'tab-b', [-1, 0, -1]]);
    await key('End');
    await key('ArrowRight');
    expect([host.tab(), at('tab-a').getAttribute('aria-selected'), at('tab-c').getAttribute('aria-selected')]).toEqual(['a', 'true', 'false']);
    expect([at('area').hasAttribute('aria-selected'), at('area').hasAttribute('tabindex')]).toEqual([false, false]);
  });

  it('say what is chosen only where something can be chosen', () => {
    expect([at('pick'), at('plain'), at('chosen'), at('switch')].map((element) => element.getAttribute('aria-pressed'))).toEqual(['true', null, 'false', 'true']);
  });

  it('follow a slider that somebody else moves', async () => {
    const line = at('slide').parentElement!;
    expect([line.style.getPropertyValue('--p'), line.querySelector('output')!.textContent]).toEqual(['0.25', '50 %']);
    host.volume.set(200);
    await settle();
    expect([line.style.getPropertyValue('--p'), line.querySelector('output')!.textContent]).toEqual(['1', '200 %']);
  });

  it('step a number like its own arrow keys do and stop at the ends', async () => {
    const [less, more] = at('age').closest('app-number')!.querySelectorAll('button');
    more.click();
    await settle();
    expect(host.age()).toBe(24);
    host.age.set(40);
    await settle();
    expect([more.disabled, less.disabled, more.tabIndex]).toEqual([true, false, -1]);
    expect([at('long').classList.contains('kit-number-long'), at('age').closest('app-number')!.classList.contains('kit-number-long')]).toEqual([true, false]);
  });

  it('answer to a controller', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(document.body);
    Element.prototype.scrollIntoView ??= () => undefined;
    const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { getGamepads: () => [pad] }));
    const menu = TestBed.inject(GamepadMenuService) as unknown as { poll(time: number): void };
    let time = 0;
    const press = async (button: number) => { pad.buttons[button].pressed = true; menu.poll(time += 1000); pad.buttons[button].pressed = false; menu.poll(time += 1000); await settle(); };
    at('list').focus();
    await press(15);
    at('slide').focus();
    await press(15);
    at('pocket').focus();
    await press(0);
    await press(0);
    await press(5);
    expect([host.level(), host.volume(), host.gone(), host.tab()]).toEqual(['b', 51, 1, 'b']);
  });

  it('say their value to a screen reader', () => {
    const said = (id: string) => ['role', 'aria-label', 'aria-valuenow', 'aria-valuemax', 'aria-valuetext'].map((name) => at(id).getAttribute(name));
    expect(said('stroke')).toEqual(['meter', 'Form', '120', '120', null]);
    expect(said('tally')).toEqual(['meter', 'Punkte', '7', '12', '7 / 12']);
    expect(at('tally').querySelectorAll('path').length).toBe(12);
    expect(at('tally').querySelectorAll('.kit-open').length).toBe(5);
    const mark = at('care').querySelector('button')!;
    expect([mark.getAttribute('aria-label'), document.getElementById(mark.getAttribute('aria-describedby')!)!.textContent]).toEqual(['Was ist Form?', 'Steigt mit guten Spielen.']);
    expect(at('money').querySelector('.kit-sr')!.textContent).toBe('−1.250.000 Münzen');
  });

  it('fill the icons only inside a room', () => {
    expect([at('old').classList.contains('filled'), at('new').classList.contains('filled')]).toEqual([false, true]);
    expect(at('room').dataset['room']).toBe('office');
    expect(at('room').querySelector('img')!.src).toMatch(/\/assets\/menu\/rooms\/office\.webp$/);
  });

  it('give every place its pictures, and the furniture only where there is some', () => {
    const room = TestBed.createComponent(RoomComponent), host = room.nativeElement as HTMLElement;
    const show = (inputs: Record<string, unknown>) => { for (const [name, value] of Object.entries(inputs)) room.componentRef.setInput(name, value); room.detectChanges(); };
    const names = (selector: string) => [...host.querySelectorAll(selector)].map((one) => (one.getAttribute('srcset') ?? one.getAttribute('src'))!.split('/').pop());
    show({ place: 'shed' });
    expect([names('source'), names('img')]).toEqual([['shed-upright.webp', 'shed-flat.webp'], ['shed.webp', 'shed-foot.webp']]);
    const tint = host.querySelector<HTMLElement>('.kit-room-stage i')!.style;
    expect(['--mask', '--mask-upright', '--mask-flat'].map((name) => tint.getPropertyValue(name).match(/rooms\/(.+)\.webp/)?.[1])).toEqual(['shed-club', 'shed-upright-club', 'shed-flat-club']);
    expect(host.classList).toContain('kit-footed');
    show({ foot: false });
    expect([names('img'), host.classList.contains('kit-footed')]).toEqual([['shed.webp'], false]);
    show({ place: 'locker', foot: true });
    expect([names('source'), names('img')]).toEqual([[], ['locker.webp']]);
    expect(host.classList).not.toContain('kit-bright');
    show({ place: 'fence' });
    expect([names('img'), host.classList.contains('kit-bright')]).toEqual([['fence.webp', 'fence-foot.webp'], true]);
  });
});
