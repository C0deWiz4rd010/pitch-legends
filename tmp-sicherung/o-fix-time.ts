import { createSurfacePixels as a } from './o-fix-texture.before';
import { createSurfacePixels as b } from '../src/app/features/match/footballer/surface-texture';
for (let i = 0; i < 4; i++) { const t = performance.now(); a(); const m = performance.now(); b(); console.log('before', (m - t).toFixed(1), 'after', (performance.now() - m).toFixed(1)); }
const x = a(), y = b();
for (let c = 0; c < 4; c++) { let d = 0; for (let i = c; i < x.length; i += 4) d += +(x[i] !== y[i]); console.log('channel', c, 'different texels', d); }
