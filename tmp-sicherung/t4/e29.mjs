import { edit } from './ed.mjs';
edit('src/app/core/tactics-analysis.ts', [[`  if (tactics.offsideTrap && tactics.defensiveLine !== 'high') {
    warnings.push({ id: 'offside-line', severity: 'warning', de: 'Die Abseitsfalle ist ohne hohe Linie schlecht abgestimmt.', en: 'The offside trap is poorly coordinated without a high line.' });
  }`, `  if (tactics.offsideTrap && tactics.pressing === 'low') {
    warnings.push({ id: 'offside-line', severity: 'warning', de: 'Die Abseitsfalle braucht Druck auf den Ball. Mit niedrigem Pressing bringt sie nichts.', en: 'The offside trap needs pressure on the ball. With low pressing it gains nothing.' });
  } else if (tactics.offsideTrap) {
    warnings.push({ id: 'offside-line', severity: 'info', de: 'Abseitsfalle: Die Abwehr rückt auf, solange der Ballführende gestört wird. Kommt der Pass zu einem Stürmer, der rechtzeitig startet, steht sie einen Moment still.', en: 'Offside trap: the defence steps up while the man on the ball is under pressure. When the pass finds a striker who starts in time, it is caught standing for a moment.' });
  }`]]);
