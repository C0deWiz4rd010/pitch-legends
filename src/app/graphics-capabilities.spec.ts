import { classifyGraphicsAdapter } from './features/match/graphics-capabilities';

describe('Graphics adapter classification', () => {
  it('recognises the integrated Intel renderer on which the full graphics profile overruns', () => {
    expect(classifyGraphicsAdapter('ANGLE (Intel, Intel(R) UHD Graphics 630 Direct3D11)')).toEqual({
      software: false, integrated: true,
    });
    expect(classifyGraphicsAdapter('ANGLE (NVIDIA, GeForce RTX 4060 Direct3D11)')).toEqual({
      software: false, integrated: false,
    });
  });

  it('recognises software rendering, including the Windows fallback adapter', () => {
    for (const name of ['SwiftShader Device', 'llvmpipe', 'Microsoft Basic Render Driver']) {
      expect(classifyGraphicsAdapter(name).software).toBe(true);
    }
  });
});
