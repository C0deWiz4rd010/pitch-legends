import { rep } from './rep.mjs';
rep('src/app/core/football/drill.ts', [[`  lesson?: LessonHud;
}`, `  lesson?: LessonHud;
  /** Free training, with the name of the situation; \`attempt\` and \`score\` count the tries and goals. */
  training?: { de: string; en: string };
}`]]);
rep('src/app/core/services/exhibition.service.ts', [[`import { Team } from '../../models/team.model';
`, `import { Team } from '../../models/team.model';
import type { TrainingSettings } from '../football/training';
`], [`  lessonId?: string;
`, `  lessonId?: string;
  /** Free training on top of this match. */
  training?: TrainingSettings;
`]]);
