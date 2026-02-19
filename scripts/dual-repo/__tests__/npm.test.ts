import { describe, it, expect, vi, beforeEach } from 'vitest';
import { execSync } from 'node:child_process';

vi.mock('node:child_process', () => ({
  execSync: vi.fn(),
}));

const mockedExecSync = vi.mocked(execSync);

let npm: typeof import('../utils/npm.js');

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  npm = await import('../utils/npm.js');
});

describe('npm utilities', () => {
  describe('publishPackage', () => {
    it('publishes a package with default tag', () => {
      mockedExecSync.mockReturnValue('' as any);
      npm.publishPackage('/path/to/pkg');
      expect(mockedExecSync).toHaveBeenCalledWith(
        'npm publish',
        expect.objectContaining({ cwd: '/path/to/pkg' })
      );
    });

    it('publishes a package with a custom tag', () => {
      mockedExecSync.mockReturnValue('' as any);
      npm.publishPackage('/path/to/pkg', { tag: 'dev' });
      expect(mockedExecSync).toHaveBeenCalledWith(
        'npm publish --tag dev',
        expect.objectContaining({ cwd: '/path/to/pkg' })
      );
    });

    it('supports dry-run mode', () => {
      mockedExecSync.mockReturnValue('' as any);
      npm.publishPackage('/path/to/pkg', { dryRun: true });
      expect(mockedExecSync).toHaveBeenCalledWith(
        'npm publish --dry-run',
        expect.objectContaining({ cwd: '/path/to/pkg' })
      );
    });

    it('combines tag and dry-run', () => {
      mockedExecSync.mockReturnValue('' as any);
      npm.publishPackage('/path/to/pkg', { tag: 'dev', dryRun: true });
      expect(mockedExecSync).toHaveBeenCalledWith(
        'npm publish --tag dev --dry-run',
        expect.objectContaining({ cwd: '/path/to/pkg' })
      );
    });
  });

  describe('buildPackages', () => {
    it('runs npm build command', () => {
      mockedExecSync.mockReturnValue('' as any);
      npm.buildPackages();
      expect(mockedExecSync).toHaveBeenCalledWith(
        'npm run build',
        expect.objectContaining({ stdio: 'inherit' })
      );
    });
  });

  describe('getWorkspacePackagePaths', () => {
    it('returns workspace package paths', () => {
      mockedExecSync.mockReturnValue(
        '/home/user/project/packages/main\n/home/user/project/packages/web-components\n' as any
      );
      const paths = npm.getWorkspacePackagePaths();
      expect(paths).toEqual([
        '/home/user/project/packages/main',
        '/home/user/project/packages/web-components',
      ]);
    });

    it('filters empty lines', () => {
      mockedExecSync.mockReturnValue('/pkg/a\n\n/pkg/b\n' as any);
      const paths = npm.getWorkspacePackagePaths();
      expect(paths).toEqual(['/pkg/a', '/pkg/b']);
    });
  });
});
