import { HOME_SCHOOL } from './written-schools';
import { PEOPLE, PersonSpec } from './people';

/** The two men of the school who do not play. Only their faces and their jackets are used. */
export const STAFF: Record<'reimers' | 'quast', { spec: PersonSpec; jacket: string; trim: string }> = {
  reimers: { jacket: '#3c5a6b', trim: '#c9b27a', spec: { ...PEOPLE[2], firstName: 'Herr', lastName: 'Reimers', age: 61, look: { skin: 1, shape: 5, nose: 3, eyes: 0, brows: 3, hair: 'bald', colour: 6, beard: 3, frame: 'powerful', tall: 184 } } },
  quast: { jacket: '#2b2f3a', trim: HOME_SCHOOL.primary, spec: { ...PEOPLE[1], firstName: 'Direktor', lastName: 'Quast', age: 58, look: { skin: 0, shape: 0, nose: 3, eyes: 2, brows: 1, hair: 'side-part', colour: 6, beard: 0, frame: 'lean', tall: 179, gear: { facewear: 'goggles' } } } },
};
