import { InjectionToken, signal } from '@angular/core';
import { CORE_SHAPES } from './icons-core';
import type { MORE_SHAPES } from './icons-more';

/** Everything in a converted room shows the filled signs of the kit; the pages that are still old keep their lines. */
export const FILLED_ICONS = new InjectionToken<boolean>('filled icons');

export type ShapeName = keyof typeof CORE_SHAPES | keyof typeof MORE_SHAPES;

const shapes = signal<Partial<Record<string, string>>>(CORE_SHAPES);
let asked: Promise<void> | undefined;

/** A filled sign. Most of them come with the first one that is needed; until then there is nothing, and the place stays free. */
export function shape(name: string): string | undefined {
  return shapes()[name];
}

export function loadShapes(): Promise<void> {
  return asked ??= import('./icons-more').then(
    (more) => shapes.set({ ...CORE_SHAPES, ...more.MORE_SHAPES }),
    () => { asked = undefined; }, // Offline before it was ever loaded: the next sign asks again.
  );
}
