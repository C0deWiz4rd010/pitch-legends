import {
  BODY_FRAMES, BOOT_STYLES, FACE_WEAR, HAIR_COLORS, HEAD_WEAR, LookGroup,
  PLAYER_HEIGHT_MAX, PLAYER_HEIGHT_MIN, RUN_STYLES, SKIN_COLORS, SOCK_STYLES, WRIST_TAPE,
} from '../../core/player-appearance';
import { PlayerLook } from '../../models/visual.model';
import { FACES, headOf, headShapeOf, MOODS, restingMood } from '../../core/player-casting';
import { FRAME_LABELS, HEAD_LABELS, MOOD_LABELS, RUN_LABELS } from '../../data/player-look-catalog';

type Label = readonly [de: string, en: string];

interface Field {
  group: LookGroup;
  label: Label;
  options: readonly Label[];
  read(look: PlayerLook): number;
  write(look: PlayerLook, index: number): PlayerLook;
}

export const HEADBAND: Label = ['Stirnband', 'Headband'];
function field<G extends LookGroup, K extends keyof PlayerLook[G]>(
  group: G, key: K, label: Label, values: readonly PlayerLook[G][K][], options: readonly Label[],
): Field {
  return {
    group, label, options,
    read: look => values.indexOf(look[group][key]),
    write: (look, index) => index >= 0 && index < values.length
      ? { ...look, [group]: { ...look[group], [key]: values[index] } } : look,
  };
}

const headIn = (look: PlayerLook) => headOf(look.face.shape, 0, true);
const moodIn = (look: PlayerLook) => restingMood(look.face.shape, look.face.detailSeed);
const withShape = (look: PlayerLook, shape: number): PlayerLook => ({ ...look, face: { ...look.face, shape } });

const ids = (count: number) => Array.from({ length: count }, (_, i) => i);
const heights = ids(PLAYER_HEIGHT_MAX - PLAYER_HEIGHT_MIN + 1).map(offset => PLAYER_HEIGHT_MIN + offset);
const palette = (colors: readonly string[]): Label[] => colors.map((color, index) => [`Ton ${index + 1} · ${color}`, `Tone ${index + 1} · ${color}`]);
export const STUDIO_FIELDS: readonly Field[] = [
  // One stored number names the head and the mood it rests in; a look from before 4.0 shows what became of it.
  { group: 'face', label: ['Kopf', 'Head'], options: FACES.map(face => HEAD_LABELS[face]), read: look => FACES.indexOf(headIn(look)),
    write: (look, index) => FACES[index] ? withShape(look, headShapeOf(FACES[index], moodIn(look))) : look },
  { group: 'face', label: ['Ausdruck', 'Expression'], options: MOODS.map(mood => MOOD_LABELS[mood]), read: look => MOODS.indexOf(moodIn(look)),
    write: (look, index) => MOODS[index] ? withShape(look, headShapeOf(headIn(look), MOODS[index])) : look },
  field('face', 'skin', ['Hautton', 'Skin tone'], ids(SKIN_COLORS.length), palette(SKIN_COLORS)),
  field('face', 'nose', ['Nase', 'Nose'], ids(4), [['Fein', 'Fine'], ['Gerade', 'Straight'], ['Breit', 'Broad'], ['Markant', 'Prominent']]),
  field('face', 'eyes', ['Augenpartie', 'Eyes'], ids(4), [['Eng', 'Close-set'], ['Offen', 'Open'], ['Weit', 'Wide-set'], ['Schmale Lider', 'Narrow lids']]),
  field('face', 'brows', ['Brauen', 'Brows'], ids(4), [['Flach', 'Flat'], ['Gerade', 'Straight'], ['Geschwungen', 'Arched'], ['Kräftig', 'Strong']]),
  field('hair', 'color', ['Haarfarbe', 'Hair color'], ids(HAIR_COLORS.length), palette(HAIR_COLORS)),
  field('hair', 'beard', ['Bart', 'Beard'], ids(6), [['Glatt', 'Clean-shaven'], ['Stoppeln', 'Stubble'], ['Schnurrbart', 'Moustache'], ['Kinnbart', 'Goatee'], ['Kurzbart', 'Short beard'], ['Vollbart', 'Full beard']]),
  field('body', 'frame', ['Körperlinie', 'Build'], BODY_FRAMES, BODY_FRAMES.map(frame => FRAME_LABELS[frame])),
  field('body', 'heightCm', ['Körpergröße', 'Height'], heights, heights.map(height => [`${height} cm`, `${height} cm`])),
  field('gear', 'shirt', ['Trikotbund', 'Shirt fit'], ['tucked', 'loose'], [['Eingesteckt', 'Tucked'], ['Lose', 'Untucked']]),
  field('gear', 'longSleeves', ['Ärmel', 'Sleeves'], [false, true], [['Kurz', 'Short'], ['Lang', 'Long']]),
  field('gear', 'underShorts', ['Unterziehshorts', 'Compression shorts'], [false, true], [['Ohne', 'Off'], ['Mit', 'On']]),
  field('gear', 'socks', ['Stutzen', 'Socks'], SOCK_STYLES, [['Hoch', 'High'], ['Tief', 'Low'], ['Über dem Knie', 'Over the knee']]),
  field('gear', 'headwear', ['Kopfbedeckung', 'Headwear'], HEAD_WEAR, [['Keine', 'None'], HEADBAND, ['Kopfschutz', 'Protective cap']]),
  field('gear', 'facewear', ['Gesichtsausrüstung', 'Face gear'], FACE_WEAR, [['Keine', 'None'], ['Sportbrille', 'Sports goggles'], ['Nasenpflaster', 'Nose strip'], ['Augenschwarz', 'Eye black']]),
  field('gear', 'tape', ['Handgelenktape', 'Wrist tape'], WRIST_TAPE, [['Keins', 'None'], ['Links', 'Left'], ['Rechts', 'Right'], ['Beidseitig', 'Both']]),
  field('gear', 'boot', ['Schuhstil', 'Boot style'], BOOT_STYLES, [['Klassisch', 'Classic'], ['Streifen', 'Striped'], ['Zweifarbig', 'Two-tone'], ['Neonsohle', 'Neon sole'], ['Sockenschuh', 'Collar']]),
  field('gear', 'gloves', ['Torwarthandschuhe', 'Keeper gloves'], ids(6), [['Schmal · Creme', 'Slim · Cream'], ['Breit · Limette', 'Wide · Lime'], ['Lang · Türkis', 'Long · Teal'], ['Schmal · Türkis', 'Slim · Teal'], ['Breit · Creme', 'Wide · Cream'], ['Lang · Limette', 'Long · Lime']]),
  field('motion', 'run', ['Laufstil', 'Running form'], RUN_STYLES, RUN_STYLES.map(run => RUN_LABELS[run])),
];

export const STUDIO_GROUP_LABELS: Record<LookGroup, Label> = {
  face: ['Gesicht', 'Face'], hair: ['Haare und Bart', 'Hair and beard'], body: ['Körper', 'Body'],
  gear: ['Ausrüstung', 'Gear'], motion: ['Laufstil', 'Running form'],
};

/** Ten men who show what the studio can do. `style` and `skin` are the stored numbers. */
export const STUDIO_REFERENCES = [
  { label: ['Lang mit Glatze', 'Long and bald'], style: 0, shape: headShapeOf('horse', 'dreamy'), skin: 2, frame: 'lean', role: 'MID' },
  { label: ['Mondgesicht mit Locken-Fade', 'Moon face with curly fade'], style: 18, shape: headShapeOf('moon', 'grin'), skin: 5, frame: 'compact', role: 'ATT' },
  { label: ['Kantig mit Afro', 'Square with afro'], style: 3, shape: headShapeOf('captain', 'proud'), skin: 7, frame: 'powerful', role: 'DEF' },
  { label: ['Adlernase mit Cornrows', 'Hawk nose with cornrows'], style: 15, shape: headShapeOf('hawk', 'proud'), skin: 4, frame: 'balanced', role: 'MID' },
  { label: ['Keeper mit Wellen', 'Keeper with waves'], style: 23, shape: headShapeOf('striker', 'cheeky'), skin: 1, frame: 'lean', role: 'GK' },
  { label: ['Keeper mit Kopfschutz', 'Keeper with protective cap'], style: 21, shape: headShapeOf('bull', 'grumpy'), skin: 6, frame: 'powerful', role: 'GK' },
  { label: ['Große Nase mit Seiltwists', 'Big nose with rope twists'], style: 25, shape: headShapeOf('nose', 'cheeky'), skin: 6, frame: 'compact', role: 'ATT' },
  { label: ['Große Ohren mit Pony', 'Big ears with a fringe'], style: 26, shape: headShapeOf('newcomer', 'grin'), skin: 2, frame: 'lean', role: 'MID' },
  { label: ['Hager mit Mähne', 'Lean with a mane'], style: 29, shape: headShapeOf('veteran', 'dreamy'), skin: 3, frame: 'balanced', role: 'DEF' },
  { label: ['Keeper mit Irokese', 'Keeper with a mohawk'], style: 6, shape: headShapeOf('keeper', 'cheeky'), skin: 4, frame: 'powerful', role: 'GK' },
] as const;
