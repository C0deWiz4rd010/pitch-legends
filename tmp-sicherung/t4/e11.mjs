import { edit } from './ed.mjs';
edit('src/app/core/football/xg.ts', [["import { FULL_PITCH } from './match-types';", "import { FULL_PITCH, GOAL_WIDTH } from './match-types';"],
["/** Expected-goals estimate for a foot shot; headers use a lower conversion. */", "/** Expected-goals estimate for a foot shot; headers use a lower conversion. A small goal looks from near like a full one from further away. */"],
["Math.exp(-distanceToGoal / 13)", "Math.exp(-distanceToGoal * (FULL_PITCH.goalWidth / GOAL_WIDTH) / 13)"]]);
