import { createHash } from 'node:crypto';
import { createPlayerVisualIdentity, hash32 } from '../src/app/core/visual-identity';
import { createPlayerStyle } from '../src/app/core/player-style';
const KEYS = ['frame', 'shirt', 'baseLayer', 'socks', 'ankleTape', 'underShorts', 'wrist', 'gloves', 'snood', 'face', 'earring', 'thighTape', 'boots', 'accent'] as const;
const text = Array.from({ length: 400 }, (_, i) => { const style = createPlayerStyle(createPlayerVisualIdentity(`pinned-${i}`)); return KEYS.map((key) => style[key]).join('|'); }).join('\n');
console.log(createHash('sha256').update(text).digest('hex').slice(0, 16), hash32(text));
