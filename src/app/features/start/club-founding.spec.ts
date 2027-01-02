import { TestBed } from '@angular/core/testing';
import { GameStateService } from '../../core/services/game-state.service';
import { hairOf } from '../../shared/components/manager-portrait.component';
import { ClubFoundingComponent } from './club-founding.component';

describe('the founding sheet', () => {
  const sheet = () => {
    const fixture = TestBed.createComponent(ClubFoundingComponent);
    fixture.detectChanges();
    return { fixture, page: fixture.componentInstance, photo: () => fixture.nativeElement.querySelector('app-manager-portrait svg').innerHTML.replace(/<!--.*?-->/gs, '') as string };
  };

  it('founds the career with the very man of the photo, rolled or not', () => {
    for (const rolls of [0, 1, 4]) {
      const { page } = sheet();
      page.clubName.set('Hafen 07');
      page.managerName.set('Alex Stone');
      for (let roll = 0; roll < rolls; roll++) page.rollManager();
      const shown = page.managerPreview();
      page.begin.subscribe((found) => found());
      page.start();
      const { clubId, ...own } = TestBed.inject(GameStateService).manager()!;
      expect(clubId).not.toBe('preview');
      expect({ ...own, clubId: 'preview' }).toEqual(shown);
      TestBed.inject(GameStateService).deleteGame();
      TestBed.resetTestingModule();
    }
  });

  it('rolls name and face of the manager and leaves crest and shirts alone', () => {
    const { fixture, page, photo } = sheet(), faces = new Set([photo()]), names = new Set<string>(), before = structuredClone(page.visuals());
    for (let roll = 0; roll < 6; roll++) { page.rollManager(); fixture.detectChanges(); faces.add(photo()); names.add(page.managerName()); }
    expect(faces.size).toBe(7);
    expect(names.size).toBe(6);
    expect(page.visuals()).toEqual(before);
  });

  it('keeps a crest somebody has picked when he changes name or colours, until he rolls a new one', () => {
    const { fixture, page } = sheet();
    page.setCrestShape('diamond');
    page.setCrestEmblem('anchor');
    page.clubName.set('Hafen 07');
    page.selectPalette('#2563eb', '#0b1020');
    fixture.detectChanges();
    expect(page.visuals().crest).toMatchObject({ shape: 'diamond', emblem: 'anchor', initials: false });
    const crests = new Set(Array.from({ length: 8 }, () => { page.rollCrest(); return page.visuals().crest.emblem; }));
    expect(crests.size).toBeGreaterThan(1);
  });

  it('draws fair hair on fair skin only, and grey on an older man', () => {
    const fair = ['#c89b62', '#d9c6a2'];
    for (let skin = 0; skin < 8; skin++) for (let hair = 0; hair < 8; hair++) for (const age of [40, 60]) expect(fair.includes(hairOf(skin, hair, age))).toBe(skin < 3 && (hair === 5 || hair === 6));
    expect(hairOf(6, 5, 60)).toBe('#b3ada2');
  });
});
