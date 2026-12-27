import base from '../../../playwright.config';
export default { ...base, testDir: '.', outputDir: '../pw-notice', webServer: { ...(base as any).webServer, cwd: '../../..' } };
