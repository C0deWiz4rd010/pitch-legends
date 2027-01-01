import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { createNewGame } from '../../data/generators';
import { ClubCrestComponent } from './club-crest.component';
import { ConfirmDialogComponent } from './confirm-dialog.component';

describe('The question before something final', () => {
  const render = (danger: boolean) => {
    const fixture = TestBed.createComponent(ConfirmDialogComponent);
    fixture.componentRef.setInput('danger', danger);
    fixture.componentRef.setInput('confirmLabel', 'Forfeit');
    const answers: string[] = [];
    fixture.componentInstance.confirmed.subscribe(() => answers.push('yes'));
    fixture.componentInstance.cancelled.subscribe(() => answers.push('no'));
    fixture.detectChanges();
    const [no, yes] = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')];
    return { no, yes, answers };
  };

  it('starts on the way back when it is dangerous, and one press on the card counts', () => {
    const { no, yes, answers } = render(true);
    expect(no.hasAttribute('autofocus')).toBe(true);
    expect(yes.hasAttribute('autofocus')).toBe(false);
    expect(yes.textContent).toContain('Forfeit');
    yes.click();
    expect(answers).toEqual(['yes']);
  });

  it('starts on the answer when nothing can be lost', () => {
    const { no, yes, answers } = render(false);
    expect(yes.hasAttribute('autofocus')).toBe(true);
    no.click();
    expect(answers).toEqual(['no']);
  });
});

@Component({ imports: [ClubCrestComponent], template: `<app-club-crest [team]="team" /><app-club-crest [team]="team" [cloth]="true" />` })
class TwoCrests { readonly team = createNewGame({ managerName: 'Test', clubName: 'Test FC', seed: 42 }).teams[0]; }

describe('The crest of a club', () => {
  it('keeps its pattern when another picture of it is hidden', () => {
    const fixture = TestBed.createComponent(TwoCrests);
    fixture.detectChanges();
    const ids = [...(fixture.nativeElement as HTMLElement).querySelectorAll('clipPath')].map((clip) => clip.id);
    expect(new Set(ids).size).toBe(2);
    const groups = [...(fixture.nativeElement as HTMLElement).querySelectorAll('g[clip-path]')].map((group) => group.getAttribute('clip-path'));
    expect(groups).toEqual(ids.map((id) => `url(#${id})`));
  });
});
