import { rep } from './rep.mjs';
rep('src/app/features/free-training/free-training.page.scss', [
[`  .body { grid-template: 'situations' 'board' 'options' / minmax(0, 1fr); }`, `  .body { grid-template: 'situations' 'summary' 'board' 'options' / minmax(0, 1fr); }`],
[`  app-training-board { justify-self: center; width: min(100%, 360px); }
  .summary { min-height: 0; margin-top: -6px; }`, `  app-training-board { grid-area: board; justify-self: center; width: min(100%, 360px); }
  .summary { grid-area: summary; min-height: 0; margin-block: -6px; }`],
[`.go { position: sticky; z-index: 2; bottom: 0; order: 1; margin-inline`, `.go { position: sticky; z-index: 2; bottom: 0; margin-inline`]]);
