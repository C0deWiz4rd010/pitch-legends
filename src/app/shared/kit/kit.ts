import { KitBand, KitTape } from './band';
import { KitPatch, KitStrip, KitSwitch, KitTick } from './fields';
import { KitList } from './list';
import { KitNumber, KitNumberBoard } from './number';
import { KitFold, KitPeg } from './peg';
import { KitPocket } from './pocket';
import { KitPlate, KitRail } from './rail';
import { KitSlide, KitSlideLine } from './slide';
import { KitChalk, KitPick, KitSnip, KitThing } from './thing';

/**
 * The parts to press. `imports: [KIT]` is for pages that are loaded when they are opened. What is in the start bundle (title, shell) names
 * only the parts it uses, each from its own file, or every page would pay for all of them.
 */
export const KIT = [KitBand, KitTape, KitChalk, KitPocket, KitPlate, KitRail, KitPick, KitSnip, KitPeg, KitThing, KitFold] as const;

/** The parts of a form. */
export const KIT_FORMS = [KitList, KitSlide, KitSlideLine, KitTick, KitSwitch, KitNumber, KitNumberBoard, KitStrip, KitPatch] as const;
