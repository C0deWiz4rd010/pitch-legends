// Start options every browser of this project shares: no sound, and on request no graphics card.
//
// PLAYWRIGHT_SOFTWARE_GL=1, or an empty file tmp/software-gl for one computer, draws the 3D pitch on the processor and keeps
// Chrome away from the graphics driver. Pictures stay comparable, frame times do not.
import { existsSync } from 'node:fs';

export const softwareGl = !!process.env['PLAYWRIGHT_SOFTWARE_GL'] || existsSync('tmp/software-gl');

// Graphics drivers hang themselves into every Vulkan program, even into one that only uses the software renderer.
if (softwareGl) process.env['VK_LOADER_LAYERS_DISABLE'] ??= '~implicit~';

export const browserArgs = ['--mute-audio', ...(softwareGl ? ['--disable-gpu', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [])];
