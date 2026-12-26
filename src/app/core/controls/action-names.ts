import { HumanInputDevice, TOUCH_BUTTONS, TOUCH_PADS, TOUCH_SWIPES } from '../../data/control-bindings';
import { ButtonAction, ControlPrefs, buttonFor, buttonLabel, keyLabel, primaryKey } from './control-prefs';
import { swipeSide } from './touch-gestures';

/** A piece of an instruction; `key` marks what is printed on the keyboard, the controller or the touch button. */
export interface InstructionPart { text: string; key?: boolean }

export interface InstructionOptions {
  prefs: ControlPrefs;
  device: HumanInputDevice;
  locale: 'de' | 'en';
}

type Verb = 'press' | 'hold';

const SWIPE_SIDE = { up: { de: 'nach oben', en: 'up' }, left: { de: 'nach links', en: 'left' }, right: { de: 'nach rechts', en: 'right' } } as const;

/** "Halte SHIFT", "Tippe auf „Pass“" or "Wische auf „Pass“ nach oben": the action as something to do on this device. */
function actionParts(verb: Verb, action: ButtonAction, offBall: boolean, options: InstructionOptions): InstructionPart[] {
  const { prefs, device, locale } = options, german = locale === 'de';
  if (device !== 'touch') {
    return [{ text: verb === 'hold' ? (german ? 'halte ' : 'hold ') : (german ? 'drücke ' : 'press ') },
      { text: device === 'gamepad' ? buttonLabel(buttonFor(prefs, action)) : keyLabel(primaryKey(prefs, action)), key: true }];
  }
  const { gestures, leftHanded } = prefs.touch;
  const swipe = gestures ? TOUCH_SWIPES.find((entry) => entry.actions.length === 1 && entry.actions[0] === action) : undefined;
  const on = swipe?.on ?? action;
  const pad = gestures ? TOUCH_PADS.find((entry) => entry.action === on) : undefined;
  const label = (offBall && pad?.offBall) || (pad ?? TOUCH_BUTTONS.flatMap((group) => group.actions).find((entry) => entry.action === on))?.label;
  const name: InstructionPart = { text: label?.[locale] ?? on, key: true };
  if (swipe) {
    const side = SWIPE_SIDE[swipeSide(swipe.direction, leftHanded)][locale];
    return german ? [{ text: 'wische auf ' }, name, { text: ` ${side}${verb === 'hold' ? ' und halte' : ''}` }]
      : [{ text: 'swipe ' }, { text: `${side} on ` }, name, ...(verb === 'hold' ? [{ text: ' and hold' }] : [])];
  }
  return [{ text: verb === 'hold' ? (german ? 'halte ' : 'hold ') : (german ? 'tippe auf ' : 'tap ') }, name];
}

function moveParts({ prefs, device, locale }: InstructionOptions): InstructionPart[] {
  const german = locale === 'de';
  if (device === 'touch') return [{ text: german ? 'mit dem Stick' : 'with the stick' }];
  if (device === 'gamepad') return [{ text: german ? 'mit dem linken Stick' : 'with the left stick' }];
  const keys = (['move-up', 'move-left', 'move-down', 'move-right'] as const).map((action) => keyLabel(primaryKey(prefs, action)));
  return [{ text: german ? 'mit ' : 'with ' }, { text: keys.join(' '), key: true }];
}

/**
 * Fills a sentence with the names the player's own device has for things. In the braces stand `press:` or `hold:` with an action, in capitals
 * at the start of a sentence, or `move`; `:off` asks for the name a touch button has without the ball.
 */
export function instructionParts(template: string, options: InstructionOptions): InstructionPart[] {
  const parts: InstructionPart[] = [];
  const add = (part: InstructionPart) => {
    const last = parts.at(-1);
    if (last && !last.key && !part.key) last.text += part.text;
    else if (part.text) parts.push({ ...part });
  };
  for (const piece of template.split(/(\{[^}]+\})/)) {
    const token = /^\{(\w+)(?::(\w+))?(:off)?\}$/.exec(piece);
    if (!token) { add({ text: piece }); continue; }
    const [, word, action, off] = token, verb = word.toLowerCase();
    const filled = verb === 'move' ? moveParts(options) : actionParts(verb as Verb, action as ButtonAction, !!off, options);
    if (word !== verb) filled[0].text = filled[0].text.charAt(0).toUpperCase() + filled[0].text.slice(1);
    filled.forEach(add);
  }
  return parts;
}
