import { InputAction } from '../models/game.model';

export type HumanInputDevice = 'keyboard' | 'gamepad' | 'touch';
export type ControlChapter = 'basics' | 'move' | 'pass' | 'attack' | 'defend' | 'tactics';
export type TouchAction = 'sprint' | 'pass' | 'through' | 'lob' | 'shoot' | 'skill' | 'switch' | 'jockey' | 'ultimate' | 'modifier' | 'request';

export interface ControlGlyph {
  label: string;
  asset?: string;
  tone?: 'green' | 'blue' | 'red' | 'yellow' | 'purple';
}

export interface ControlBinding {
  action: InputAction;
  chapter: Exclude<ControlChapter, 'basics'>;
  title: { de: string; en: string };
  description: { de: string; en: string };
  keyboard: ControlGlyph[];
  gamepad: ControlGlyph[];
  /** Where touch works differently: with swipes, or with one button for every action. */
  touch?: { gestures: { de: string; en: string }; buttons?: { de: string; en: string } };
}

type TouchButton = {
  action: TouchAction;
  label: { de: string; en: string };
  name: { de: string; en: string };
  tone?: ControlGlyph['tone'];
};

export const TOUCH_BUTTONS: readonly { id: 'utility' | 'ball'; actions: readonly TouchButton[] }[] = [
  { id: 'utility', actions: [
    { action: 'switch', label: { de: 'Wechsel', en: 'Switch' }, name: { de: 'Spieler wechseln', en: 'Switch player' } },
    { action: 'request', label: { de: 'Lauf', en: 'Run' }, name: { de: 'Lauf anfordern', en: 'Request run' }, tone: 'green' },
    { action: 'skill', label: { de: 'Trick', en: 'Skill' }, name: { de: 'Trick oder zweiter Verteidiger', en: 'Skill move or second defender' }, tone: 'purple' },
    { action: 'modifier', label: { de: 'Mod', en: 'Mod' }, name: { de: 'Modifikator für scharfen Pass oder Täuschung', en: 'Modifier for driven passes or feints' }, tone: 'yellow' },
    { action: 'jockey', label: { de: 'Stellen', en: 'Jockey' }, name: { de: 'Stellen oder enge Ballführung', en: 'Jockey or close control' }, tone: 'blue' },
    { action: 'sprint', label: { de: 'Sprint', en: 'Sprint' }, name: { de: 'Sprint', en: 'Sprint' }, tone: 'green' },
    { action: 'ultimate', label: { de: 'Ultimate', en: 'Ultimate' }, name: { de: 'Ultimate', en: 'Ultimate' }, tone: 'purple' },
  ] },
  { id: 'ball', actions: [
    { action: 'through', label: { de: 'Steil', en: 'Through' }, name: { de: 'Steilpass oder Torwart rufen', en: 'Through ball or rush goalkeeper' }, tone: 'yellow' },
    { action: 'lob', label: { de: 'Flanke', en: 'Cross' }, name: { de: 'Flanke oder Grätsche', en: 'Cross or slide tackle' }, tone: 'blue' },
    { action: 'pass', label: { de: 'Pass', en: 'Pass' }, name: { de: 'Pass oder Tackling', en: 'Pass or tackle' }, tone: 'green' },
    { action: 'shoot', label: { de: 'Schuss', en: 'Shoot' }, name: { de: 'Schuss oder Grätsche', en: 'Shot or slide tackle' }, tone: 'red' },
  ] },
];

export type TouchPadButton = TouchButton & {
  size: 'large' | 'medium' | 'small';
  /** Label while the opponent has the ball. */
  offBall?: { de: string; en: string };
};

/** The gesture layout: few buttons, the rest are swipes that start on them. */
export const TOUCH_PADS: readonly TouchPadButton[] = [
  { action: 'pass', size: 'large', label: { de: 'Pass', en: 'Pass' }, offBall: { de: 'Tackling', en: 'Tackle' }, name: { de: 'Pass oder Tackling', en: 'Pass or tackle' }, tone: 'green' },
  { action: 'shoot', size: 'large', label: { de: 'Schuss', en: 'Shoot' }, offBall: { de: 'Grätsche', en: 'Slide' }, name: { de: 'Schuss oder Grätsche', en: 'Shot or slide tackle' }, tone: 'red' },
  { action: 'sprint', size: 'medium', label: { de: 'Sprint', en: 'Sprint' }, name: { de: 'Sprint', en: 'Sprint' }, tone: 'green' },
  { action: 'skill', size: 'medium', label: { de: 'Trick', en: 'Skill' }, offBall: { de: 'Zweiter Mann', en: 'Second man' }, name: { de: 'Trick oder zweiter Verteidiger', en: 'Skill move or second defender' }, tone: 'purple' },
  { action: 'switch', size: 'small', label: { de: 'Wechsel', en: 'Switch' }, name: { de: 'Spieler wechseln', en: 'Switch player' } },
  { action: 'jockey', size: 'small', label: { de: 'Eng führen', en: 'Close' }, offBall: { de: 'Stellen', en: 'Jockey' }, name: { de: 'Stellen oder enge Ballführung', en: 'Jockey or close control' }, tone: 'blue' },
  { action: 'ultimate', size: 'small', label: { de: 'Ultimate', en: 'Ultimate' }, name: { de: 'Ultimate', en: 'Ultimate' }, tone: 'purple' },
];

/** What a button says while the player keeps goal himself, and while his keeper has the ball in his hands. */
export type TouchRole = 'field' | 'goal' | 'hands';
export const KEEPER_LABELS: Record<Exclude<TouchRole, 'field'>, Partial<Record<TouchAction, { de: string; en: string }>>> = {
  goal: { shoot: { de: 'Springen', en: 'Dive' }, jockey: { de: 'Bereit', en: 'Set' }, through: { de: 'Raus', en: 'Rush' } },
  hands: { pass: { de: 'Abwurf', en: 'Throw' }, shoot: { de: 'Abschlag', en: 'Kick' }, lob: { de: 'Abschlag', en: 'Kick' }, through: { de: 'In den Lauf', en: 'Ahead' } },
};

export type SwipeDirection = 'up' | 'left' | 'right';

export interface TouchSwipe {
  on: TouchAction;
  /** For the right thumb; the left-handed layout swaps left and right. */
  direction: SwipeDirection;
  /** Pressed in this order, released in reverse. */
  actions: readonly TouchAction[];
  title: { de: string; en: string };
  /** What the swipe does without the ball; missing when it only works with it. */
  offBall?: { de: string; en: string };
}

export const TOUCH_SWIPES: readonly TouchSwipe[] = [
  { on: 'pass', direction: 'up', actions: ['through'], title: { de: 'Steilpass', en: 'Through ball' }, offBall: { de: 'Torwart rufen', en: 'Rush the keeper' } },
  { on: 'pass', direction: 'left', actions: ['lob'], title: { de: 'Flanke oder Lob', en: 'Cross or lob' }, offBall: { de: 'Grätsche', en: 'Slide tackle' } },
  { on: 'pass', direction: 'right', actions: ['modifier', 'pass'], title: { de: 'Scharfer Pass', en: 'Driven pass' } },
  { on: 'shoot', direction: 'left', actions: ['modifier', 'shoot'], title: { de: 'Schuss antäuschen', en: 'Fake shot' } },
  { on: 'skill', direction: 'up', actions: ['modifier', 'skill'], title: { de: 'Vier weitere Tricks', en: 'Four more skills' }, offBall: { de: 'Raum dahinter schließen', en: 'Close the space behind' } },
  { on: 'switch', direction: 'up', actions: ['request'], title: { de: 'Lauf anfordern', en: 'Request a run' } },
];

// Relative to the base href: the game is also served from a sub-path (GitHub Pages).
const ASSET = 'assets/input-prompts/';

export const CONTROL_BINDINGS: readonly ControlBinding[] = [
  {
    action: 'move', chapter: 'move', title: { de: 'Bewegen & zielen', en: 'Move & aim' },
    description: { de: 'Richte deinen Spieler aus und laufe in freie Räume. Ohne Ball steuerst du damit auch seine Pressingrichtung.', en: 'Move into space and aim before you play the ball. Off the ball, movement also sets your pressing direction.' },
    keyboard: [{ label: 'W', asset: `${ASSET}key-w.png` }, { label: 'A', asset: `${ASSET}key-a.png` }, { label: 'S', asset: `${ASSET}key-s.png` }, { label: 'D', asset: `${ASSET}key-d.png` }],
    gamepad: [{ label: 'LEFT STICK' }],
  },
  {
    action: 'switch', chapter: 'move', title: { de: 'Spieler wechseln', en: 'Switch player' },
    description: { de: 'Übernimm den Mann, der als Erster am Ball sein kann. Er trägt einen Ring aus vier Bögen, der danach zwei Klammern. Drückst du mehrmals schnell, geht es reihum. Willst du einen bestimmten Mann, zeig mit T, G, V und B oder dem rechten Stick in seine Richtung. Die automatische Spielerwahl stellst du im Pausenmenü ein.', en: 'Take over the man who can be first to the ball. He wears a ring of four arcs, the one after him two brackets. Press repeatedly to go round. To get a certain man, point at him with T, G, V and B or the right stick. Set automatic switching in the pause menu.' },
    touch: { gestures: { de: 'Übernimm den Mann, der als Erster am Ball sein kann. Er trägt einen Ring aus vier Bögen, der danach zwei Klammern. Tippst du mehrmals schnell, geht es reihum. Willst du einen bestimmten Mann, wische auf Wechsel in seine Richtung. Die automatische Spielerwahl stellst du im Pausenmenü ein.', en: 'Take over the man who can be first to the ball. He wears a ring of four arcs, the one after him two brackets. Tap repeatedly to go round. To get a certain man, swipe on Switch in his direction. Set automatic switching in the pause menu.' },
      buttons: { de: 'Übernimm den Mann, der als Erster am Ball sein kann. Er trägt einen Ring aus vier Bögen, der danach zwei Klammern. Zeigst du beim Tippen mit dem Stick auf einen Mann, zählt das mit. Tippst du mehrmals schnell, geht es reihum. Die automatische Spielerwahl stellst du im Pausenmenü ein.', en: 'Take over the man who can be first to the ball. He wears a ring of four arcs, the one after him two brackets. Pointing at a man with the stick as you tap counts too. Tap repeatedly to go round. Set automatic switching in the pause menu.' } },
    keyboard: [{ label: 'SPACE' }], gamepad: [{ label: 'LB' }],
  },
  {
    action: 'pass', chapter: 'pass', title: { de: 'Kurzpass / Stellungstackling', en: 'Short pass / standing tackle' },
    description: { de: 'Tippe kurz vor einem flachen Zuspiel, um direkt weiterzuspielen. Halten lädt die Passkraft, loslassen spielt den Ball. Sprint plus Pass startet einen Doppelpasslauf. Bei einer Ecke spielt Pass kurz. Gegen den Ball löst Drücken ein Stellungstackling aus. Läufst du neben dem Ballführer, beginnt ein Schulterduell: Lenke in den Gegner hinein, um dich durchzusetzen.', en: 'Tap just before a low pass arrives to play it first time. Hold to build power and release to play the ball. Sprint plus pass starts a give-and-go. Use pass to take a short corner. When defending, pressing triggers a standing tackle. Running beside the carrier it starts a shoulder duel: steer into your opponent to win it.' },
    keyboard: [{ label: 'J', asset: `${ASSET}key-j.png` }], gamepad: [{ label: 'A', asset: `${ASSET}gamepad-a.png` }],
  },
  {
    action: 'through', chapter: 'pass', title: { de: 'Steilpass / Torwart rufen', en: 'Through ball / rush keeper' },
    description: { de: 'Spiele in den Lauf eines Mitspielers. Halte gleichzeitig Flanke für einen hohen Steilpass. Von außen wird der Steilpass zur scharfen, flachen Hereingabe.', en: 'Lead a teammate into space. Hold Cross at the same time for a lofted through ball. Out wide, a through ball becomes a low driven cross.' },
    touch: { gestures: { de: 'Wische auf Pass nach oben und spiele in den Lauf eines Mitspielers. Lässt du den Finger liegen, lädt die Passkraft weiter. Von außen wird der Steilpass zur scharfen, flachen Hereingabe.', en: 'Swipe up on Pass to lead a teammate into space. Keep your finger down to build more power. Out wide, a through ball becomes a low driven cross.' } },
    keyboard: [{ label: 'K', asset: `${ASSET}key-k.png` }], gamepad: [{ label: 'Y', asset: `${ASSET}gamepad-y.png` }],
  },
  {
    action: 'lob', chapter: 'pass', title: { de: 'Lob / Flanke / Grätsche', en: 'Lob / cross / slide' },
    description: { de: 'Hebe den Ball an oder flanke von außen. Die Vorschau zeigt je nach Zielhilfe mehr oder weniger von der Flugbahn. Ohne Ball grätschst du sofort. Am Gamepad kann der rechte Stick beim Aufladen zielen.', en: 'Lift the ball or cross from wide. Your assist setting controls how much of the flight path is shown. Off the ball this starts a slide tackle immediately. On gamepad, use the right stick to aim while charging.' },
    touch: {
      gestures: { de: 'Wische auf Pass zum Spielfeld hin, um den Ball anzuheben oder von außen zu flanken. Lässt du den Finger liegen, lädt die Kraft weiter. Die Vorschau zeigt je nach Zielhilfe mehr oder weniger von der Flugbahn. Ohne Ball grätschst du mit derselben Bewegung.', en: 'Swipe on Pass towards the pitch to lift the ball or cross from wide. Keep your finger down to build more power. Your assist setting controls how much of the flight path is shown. Off the ball the same swipe is a slide tackle.' },
      buttons: { de: 'Hebe den Ball an oder flanke von außen. Die Vorschau zeigt je nach Zielhilfe mehr oder weniger von der Flugbahn. Ohne Ball grätschst du sofort.', en: 'Lift the ball or cross from wide. Your assist setting controls how much of the flight path is shown. Off the ball this starts a slide tackle immediately.' },
    },
    keyboard: [{ label: 'U', asset: `${ASSET}key-u.png` }], gamepad: [{ label: 'X', asset: `${ASSET}gamepad-x.png` }],
  },
  {
    action: 'shoot', chapter: 'attack', title: { de: 'Schuss / Befreiung', en: 'Shoot / clearance' },
    description: { de: 'Halte zum Aufladen und lass zum Schießen los. Tippe für einen schnellen, flachen Abschluss. Bei hohen Bällen springst du damit zum Kopfball: Drücke kurz, bevor der Ball ankommt. Halte beim Loslassen Trick für einen angeschnittenen Schuss, Flanke für einen Lupfer oder beide für einen Kraftschuss.', en: 'Hold to charge and release to shoot. Tap for a quick low finish. Under a high ball it is your jump for a header: press just before the ball arrives. Hold Skill as you release for a finesse shot, Cross for a chip, or both for a power shot.' },
    touch: { gestures: { de: 'Halte zum Aufladen und lass zum Schießen los. Tippe für einen schnellen, flachen Abschluss. Bei hohen Bällen springst du damit zum Kopfball: Drücke kurz, bevor der Ball ankommt. Hältst du beim Loslassen mit einem zweiten Finger Trick, wird der Schuss angeschnitten. Lupfer und Kraftschuss brauchen die Anordnung „Alle Knöpfe“.', en: 'Hold to charge and release to shoot. Tap for a quick low finish. Under a high ball it is your jump for a header: press just before the ball arrives. Hold Skill with a second finger as you release for a finesse shot. Chips and power shots need the “All buttons” layout.' } },
    keyboard: [{ label: 'L', asset: `${ASSET}key-l.png` }], gamepad: [{ label: 'B', asset: `${ASSET}gamepad-b.png` }],
  },
  {
    action: 'sprint', chapter: 'attack', title: { de: 'Sprint', en: 'Sprint' },
    description: { de: 'Halte Sprint auf freier Strecke. Hohes Tempo kostet Ausdauer und macht Richtungswechsel schwieriger.', en: 'Hold Sprint when you have space. High speed costs stamina and makes turning harder.' },
    keyboard: [{ label: 'SHIFT' }], gamepad: [{ label: 'RT' }],
  },
  {
    action: 'skill', chapter: 'attack', title: { de: 'Skill / enge Führung', en: 'Skill / close control' },
    description: { de: 'Die Richtung bestimmt den Trick: neutral Körpertäuschung, seitlich Ballrolle, zurück Drag Back, vorwärts Vorlegen. Mit gehaltenem Mod: neutral Übersteiger, seitlich Roulette, vorwärts Tunnel, zurück Lupfer über den Gegner. Stürmt der Gegner heran, hilft Bewegung zur Seite; wartet er ab, spiel ihm durch die Beine; grätscht er, lupfe. Denselben Trick durchschaut er mit der Zeit. Ohne Ball schickst du damit einen zweiten Mann auf den Ballführer, solange du hältst; mit Mod schließt er stattdessen den Raum dahinter. An seinem Platz ist solange frei, und nach etwa vier Sekunden geht ihm die Luft aus: Lass dann los, damit er sich erholt.', en: 'Your direction picks the skill: neutral for a feint, sideways for a ball roll, back for a drag back, forward to knock the ball on. With the modifier held: neutral for a step-over, sideways for a roulette, forward for a nutmeg, back to flick it over your opponent. Move the ball away from a man who rushes in, play it through the legs of one who waits, lift it over one who slides. He learns if you repeat yourself. Off the ball, hold it to send a second man at the carrier; with the modifier he closes the space behind instead. His place is open meanwhile, and after about four seconds he runs out of breath: let go then so that he can recover.' },
    touch: { gestures: { de: 'Die Richtung am Stick bestimmt den Trick: neutral Körpertäuschung, seitlich Ballrolle, zurück Drag Back, vorwärts Vorlegen. Wischst du auf Trick nach oben: neutral Übersteiger, seitlich Roulette, vorwärts Tunnel, zurück Lupfer über den Gegner. Stürmt der Gegner heran, hilft Bewegung zur Seite; wartet er ab, spiel ihm durch die Beine; grätscht er, lupfe. Denselben Trick durchschaut er mit der Zeit. Ohne Ball schickst du damit einen zweiten Mann auf den Ballführer, solange du hältst; wischst du nach oben, schließt er stattdessen den Raum dahinter. An seinem Platz ist solange frei, und nach etwa vier Sekunden geht ihm die Luft aus: Lass dann los, damit er sich erholt.', en: 'The stick picks the skill: neutral for a feint, sideways for a ball roll, back for a drag back, forward to knock the ball on. Swipe up on Skill instead: neutral for a step-over, sideways for a roulette, forward for a nutmeg, back to flick it over your opponent. Move the ball away from a man who rushes in, play it through the legs of one who waits, lift it over one who slides. He learns if you repeat yourself. Off the ball, hold it to send a second man at the carrier; swipe up and he closes the space behind instead. His place is open meanwhile, and after about four seconds he runs out of breath: let go then so that he can recover.' } },
    keyboard: [{ label: 'I' }], gamepad: [{ label: 'RB' }],
  },
  {
    action: 'jockey', chapter: 'defend', title: { de: 'Stellen / enge Ballführung', en: 'Jockey / close control' },
    description: { de: 'Halte Stellen, um seitlich vor dem Gegner zu bleiben und den Weg zum Tor zu versperren. Du bist langsamer, folgst aber jedem Haken; mit der Richtung bietest du ihm eine Seite an oder rückst näher. Ein Tackling aus dieser Haltung kommt schneller und sauberer. Mit Ball hältst du ihn enger am Fuß und auf der vom Gegner abgewandten Seite; im Stand drehst du ihm den Rücken zu. Dabei läufst du langsamer.', en: 'Hold Jockey to stay side-on in front of the carrier and block the way to goal. You are slower but follow every cut; steer to offer him one side or to step closer. A tackle out of this stance is quicker and cleaner. With the ball it keeps the ball close and on the far side of your opponent, and standing still you turn your back to him. You run slower meanwhile.' },
    keyboard: [{ label: 'O' }], gamepad: [{ label: 'LT' }],
  },
  {
    action: 'modifier', chapter: 'attack', title: { de: 'Modifikator: scharf / Täuschung', en: 'Modifier: sharp / feint' },
    description: { de: 'Halte Mod beim Abspielen für einen scharfen, flachen Pass. Beim Schuss täuscht Mod den Abschluss an; lenkst du dabei zur Seite, wird daraus ein Haken. Zusammen mit Skill gibt es vier weitere Tricks. Ein zweiter Schussdruck während des Ausholens ermöglicht einen Timing-Abschluss, wenn deine Zielhilfe ihn zulässt.', en: 'Hold the modifier as you release a pass to drive it low. With a shot it triggers a feint, and steering sideways turns it into a cut. Together with Skill it gives you four more tricks. Pressing shoot again during the wind-up enables a timed finish when your assist level allows it.' },
    touch: { gestures: { de: 'Hier gibt es keinen eigenen Knopf. Wische auf Pass zum Bildschirmrand hin für einen scharfen, flachen Pass. Wische auf Schuss zum Spielfeld hin, um den Abschluss anzutäuschen; lenkst du dabei zur Seite, wird daraus ein Haken. Wische auf Trick nach oben für vier weitere Tricks.', en: 'There is no separate button for this. Swipe on Pass towards the edge of the screen to drive it low. Swipe on Shoot towards the pitch to fake the shot, and steer sideways to turn it into a cut. Swipe up on Skill for four more tricks.' } },
    keyboard: [{ label: 'E' }], gamepad: [{ label: 'L3' }],
  },
  {
    action: 'request', chapter: 'attack', title: { de: 'Lauf anfordern / Mitspieler wählen', en: 'Request run / pick player' },
    description: { de: 'Schicke den vordersten Mitspieler in Ballnähe in die Tiefe. Mit T, G, V und B oder dem rechten Stick wechselst du direkt zu dem Mitspieler in dieser Richtung.', en: 'Send the most advanced nearby teammate on a run. T, G, V and B or the right stick switch straight to the teammate in that direction.' },
    touch: {
      gestures: { de: 'Wische mit Ball auf Wechsel nach oben und schicke den vordersten Mitspieler in Ballnähe in die Tiefe.', en: 'With the ball, swipe up on Switch to send the most advanced nearby teammate on a run.' },
      buttons: { de: 'Schicke den vordersten Mitspieler in Ballnähe in die Tiefe.', en: 'Send the most advanced nearby teammate on a run.' },
    },
    keyboard: [{ label: 'R' }], gamepad: [{ label: 'R3' }],
  },
  {
    action: 'ultimate', chapter: 'attack', title: { de: 'Ultimate (Mythic)', en: 'Ultimate (Mythic)' },
    description: { de: 'Bei einem Mythic-Spieler und vollem Fokus aktivierst du für kurze Zeit beide Signaturen und einen Leistungsschub. Gelungene Aktionen füllen den Fokus.', en: 'With a Mythic player and a full focus meter, activate both signatures and a short performance boost. Successful actions fill the meter.' },
    keyboard: [{ label: 'F' }], gamepad: [{ label: 'SELECT' }],
  },
  {
    action: 'keeper', chapter: 'defend', title: { de: 'Torwart', en: 'Goalkeeper' },
    description: { de: 'Halte die Steilpass-Taste nahe dem eigenen Tor, um den Keeper herauszurufen. Hat er den Ball in den Händen, rollt oder wirft Pass ihn zum Mitspieler, Steilpass wirft in den Lauf und Flanke oder Schuss schlägt ihn weit ab. Je länger du hältst, desto weiter; die Linie zeigt den Weg. Nach sechs Sekunden spielt er ihn selbst.', en: 'Hold the Through button near your goal to rush the keeper. With the ball in his hands, Pass rolls or throws it to a teammate, Through throws it into space and Cross or Shoot kicks it long. The longer you hold, the further it goes; the line shows its way. After six seconds he plays it himself.' },
    touch: {
      gestures: { de: 'Wische ohne Ball auf Tackling nach oben und halte den Finger, um den Keeper nahe dem eigenen Tor herauszurufen. Hat er den Ball in den Händen, rollt oder wirft „Abwurf“ ihn zum Mitspieler, nach oben gewischt in den Lauf; „Abschlag“ schlägt ihn weit ab. Je länger du hältst, desto weiter; die Linie zeigt den Weg. Nach sechs Sekunden spielt er ihn selbst.', en: 'Off the ball, swipe up on Tackle and hold to rush the keeper near your goal. With the ball in his hands, “Throw” rolls or throws it to a teammate, swiped up into space; “Kick” sends it long. The longer you hold, the further it goes; the line shows its way. After six seconds he plays it himself.' },
      buttons: { de: 'Halte „Steil“ nahe dem eigenen Tor, um den Keeper herauszurufen. Hat er den Ball in den Händen, rollt oder wirft „Abwurf“ ihn zum Mitspieler, „In den Lauf“ wirft voraus und „Abschlag“ schlägt ihn weit ab. Je länger du hältst, desto weiter; die Linie zeigt den Weg. Nach sechs Sekunden spielt er ihn selbst.', en: 'Hold “Through” near your goal to rush the keeper. With the ball in his hands, “Throw” rolls or throws it to a teammate, “Ahead” throws it into space and “Kick” sends it long. The longer you hold, the further it goes; the line shows its way. After six seconds he plays it himself.' },
    },
    keyboard: [{ label: 'K', asset: `${ASSET}key-k.png` }], gamepad: [{ label: 'Y', asset: `${ASSET}gamepad-y.png` }],
  },
  {
    action: 'keeper-hand', chapter: 'defend', title: { de: 'Selbst halten', en: 'Keeping goal yourself' },
    description: { de: 'Stell den Torwart im Pausenmenü unter Kamera auf „Von Hand“. Dann übernimmst du ihn, wenn ein Gegner durchbricht, und beim Elfmeter. Halte Stellen, damit er sprungbereit ist. Schuss mit hoch oder runter springt in die Ecke: nach dem Schuss des Gegners dahin, wo der Ball kommt, davor auf gut Glück. Ohne Richtung wirft er sich dem Ball entgegen; beim Elfmeter bleibt er so lange auf der Linie, bis geschossen ist.', en: 'Set the keeper to “By hand” in the pause menu under Camera. You then take him over when an opponent breaks through, and at penalties. Hold Jockey to get him set. Shoot with up or down dives to that side: after the strike to where the ball comes, before it on a guess. Without a direction he throws himself at the ball; at a penalty he stays on his line until it is struck.' },
    touch: { gestures: { de: 'Stell den Torwart im Pausenmenü unter Kamera auf „Von Hand“. Dann übernimmst du ihn, wenn ein Gegner durchbricht, und beim Elfmeter. Halte „Bereit“, damit er sprungbereit ist. „Springen“ mit dem Stick hoch oder runter geht in die Ecke: nach dem Schuss des Gegners dahin, wo der Ball kommt, davor auf gut Glück. Ohne Richtung wirft er sich dem Ball entgegen; beim Elfmeter bleibt er so lange auf der Linie, bis geschossen ist.', en: 'Set the keeper to “By hand” in the pause menu under Camera. You then take him over when an opponent breaks through, and at penalties. Hold “Set” to get him set. “Dive” with the stick up or down goes to that side: after the strike to where the ball comes, before it on a guess. Without a direction he throws himself at the ball; at a penalty he stays on his line until it is struck.' }, buttons: { de: 'Stell den Torwart im Pausenmenü unter Kamera auf „Von Hand“. Dann übernimmst du ihn, wenn ein Gegner durchbricht, und beim Elfmeter. Halte „Bereit“, damit er sprungbereit ist. „Springen“ mit dem Stick hoch oder runter geht in die Ecke: nach dem Schuss des Gegners dahin, wo der Ball kommt, davor auf gut Glück. Ohne Richtung wirft er sich dem Ball entgegen; beim Elfmeter bleibt er so lange auf der Linie, bis geschossen ist.', en: 'Set the keeper to “By hand” in the pause menu under Camera. You then take him over when an opponent breaks through, and at penalties. Hold “Set” to get him set. “Dive” with the stick up or down goes to that side: after the strike to where the ball comes, before it on a guess. Without a direction he throws himself at the ball; at a penalty he stays on his line until it is struck.' } },
    keyboard: [{ label: 'L', asset: `${ASSET}key-l.png` }], gamepad: [{ label: 'B', asset: `${ASSET}gamepad-b.png` }],
  },
  {
    action: 'tactics', chapter: 'tactics', title: { de: 'Quick-Taktik', en: 'Quick tactics' },
    description: { de: 'Ändere Mentalität, Pressing und Breite. Du findest sie auch im Pausenmenü: Drücke Esc, die Taste MENU am Gamepad oder den Pausenknopf oben im Bild.', en: 'Adjust mentality, pressing and width. You also find it in the pause menu: press Esc, the MENU button on a gamepad or the pause button at the top of the screen.' },
    keyboard: [{ label: 'Q' }], gamepad: [{ label: 'PAUSE MENU' }],
  },
] as const;

export const CONTROL_CHAPTERS: readonly { id: ControlChapter; de: string; en: string }[] = [
  { id: 'basics', de: 'Erste Schritte', en: 'Quick start' },
  { id: 'move', de: 'Bewegung', en: 'Movement' },
  { id: 'pass', de: 'Passen', en: 'Passing' },
  { id: 'attack', de: 'Angriff', en: 'Attack' },
  { id: 'defend', de: 'Verteidigen', en: 'Defending' },
  { id: 'tactics', de: 'Taktik', en: 'Tactics' },
] as const;

export const CONTROL_INPUT_MAP = {
  sprint: { keyboard: ['ShiftLeft', 'ShiftRight'], gamepadButton: 7 },
  pass: { keyboard: ['KeyJ'], gamepadButton: 0 },
  through: { keyboard: ['KeyK'], gamepadButton: 3 },
  lob: { keyboard: ['KeyU'], gamepadButton: 2 },
  shoot: { keyboard: ['KeyL'], gamepadButton: 1 },
  skill: { keyboard: ['KeyI'], gamepadButton: 5 },
  switch: { keyboard: ['Space'], gamepadButton: 4 },
  jockey: { keyboard: ['KeyO'], gamepadButton: 6 },
  ultimate: { keyboard: ['KeyF'], gamepadButton: 8 },
  modifier: { keyboard: ['KeyE'], gamepadButton: 10 },
  request: { keyboard: ['KeyR'], gamepadButton: 11 },
} as const;

/** Keys that pick the team-mate in a direction (the keyboard version of the right-stick flick). Not rebindable. */
export const PICK_KEYS = { up: 'KeyT', down: 'KeyG', left: 'KeyV', right: 'KeyB' } as const;

export const MOVEMENT_KEYS = {
  left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
} as const;
