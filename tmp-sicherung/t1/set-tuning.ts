import { MATCH_TUNING } from '../../src/app/core/football/tuning';
Object.assign(MATCH_TUNING.settled, JSON.parse(process.env['SETTLED'] ?? '{}'));
