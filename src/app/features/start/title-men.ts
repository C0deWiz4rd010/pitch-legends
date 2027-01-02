import type { TitleFigure } from './stage/title-figure';
import type { ManId } from './stage/title-parts';

/**
 * Who stands on the title. `null` shows the men as they were painted (public/assets/menu/title), on every device and without 3D.
 *
 * To let living men stand there instead, return one `TitleFigure` for every id: src/app/features/start/stage/title-figure.ts says what the
 * title wants to know about a man, and `figureOf` there makes one of any `ProceduralFootballer`. Nothing else has to change.
 */
export const livingMen: ((ids: readonly ManId[], shirt: string) => Promise<TitleFigure[]>) | null = null;
