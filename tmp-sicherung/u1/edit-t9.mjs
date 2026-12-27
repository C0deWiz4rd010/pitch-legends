import { rep } from './rep.mjs';
rep('src/app/features/match/match.page.spec.ts', [[`    fixture.destroy();
    expect(TestBed.inject(ExhibitionService).current()).toBeNull();
  });
`, `    fixture.destroy();
    expect(TestBed.inject(ExhibitionService).current()).toBeNull();
  });

  it('leaves alone what was started in the meantime, even the same once more', () => {
    const next = trainingRequest(DEFAULT_TRAINING, 5), exhibitions = TestBed.inject(ExhibitionService);
    exhibitions.start(next);
    fixture.destroy();
    expect(exhibitions.current()).toBe(next);
  });
`]]);
rep('docs/PITCH_LEGENDS_4_0_RESTPLAN.md', [[`Lektionen. Heute gibt es nur das Handbuch.`, `Lektionen. Gebaut, siehe Log, Abschnitt U1.`], [`Wiederholung per Knopfdruck.`, `Wiederholung per Knopfdruck. Gebaut, siehe Log, Abschnitt U1.`]]);
