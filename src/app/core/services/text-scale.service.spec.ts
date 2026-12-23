import { scaleMedia, unscaleViewportUnits } from './text-scale.service';

describe('text scale', () => {
  it('moves the breakpoints with the zoom', () => {
    expect(scaleMedia('(max-width: 1020px) and (max-height: 480px)', 1.3)).toBe('(max-width: 1326px) and (max-height: 624px)');
    expect(scaleMedia('(pointer: coarse)', 1.3)).toBe('(pointer: coarse)');
  });

  it('takes the zoom out of viewport units only', () => {
    expect(unscaleViewportUnits('max-height: calc(100dvh - 32px); width: min(92vw, 440px)', 1.25)).toBe('max-height: calc(80dvh - 32px); width: min(73.6vw, 440px)');
    expect(unscaleViewportUnits('background: url("a-3vh.png"); color: #12vh', 1.3)).toBe('background: url("a-3vh.png"); color: #12vh');
  });
});
