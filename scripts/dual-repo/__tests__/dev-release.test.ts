import { describe, it, expect, vi, beforeEach } from 'vitest';
import { execSync } from 'node:child_process';
import * as gitUtils from '../utils/git.js';
import * as npmUtils from '../utils/npm.js';

vi.mock('node:child_process', () => ({
  execSync: vi.fn(),
}));

vi.mock('../utils/git.js', () => ({
  getCurrentBranch: vi.fn(),
  isCleanWorktree: vi.fn(),
}));

vi.mock('../utils/npm.js', () => ({
  buildPackages: vi.fn(),
  getWorkspacePackagePaths: vi.fn(),
  publishPackage: vi.fn(),
}));

const mockedExecSync = vi.mocked(execSync);
const mockedGit = vi.mocked(gitUtils);
const mockedNpm = vi.mocked(npmUtils);

let devRelease: typeof import('../commands/dev-release.js');

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  devRelease = await import('../commands/dev-release.js');
});

describe('dev-release command', () => {
  it('throws when not on main branch', async () => {
    mockedGit.getCurrentBranch.mockReturnValue('feature/x');
    await expect(devRelease.runDevRelease()).rejects.toThrow(
      'Dev release must be run from main branch'
    );
  });

  it('builds and publishes all workspace packages with dev tag', async () => {
    mockedGit.getCurrentBranch.mockReturnValue('main');
    mockedNpm.getWorkspacePackagePaths.mockReturnValue([
      '/project/packages/main',
      '/project/packages/web-components',
    ]);
    mockedExecSync.mockReturnValue(Buffer.from(''));

    await devRelease.runDevRelease();

    expect(mockedNpm.buildPackages).toHaveBeenCalled();
    expect(mockedNpm.publishPackage).toHaveBeenCalledTimes(2);
    expect(mockedNpm.publishPackage).toHaveBeenCalledWith(
      '/project/packages/main',
      expect.objectContaining({ tag: 'dev' })
    );
    expect(mockedNpm.publishPackage).toHaveBeenCalledWith(
      '/project/packages/web-components',
      expect.objectContaining({ tag: 'dev' })
    );
  });

  it('does not execute in dry-run mode', async () => {
    mockedGit.getCurrentBranch.mockReturnValue('main');
    mockedNpm.getWorkspacePackagePaths.mockReturnValue([
      '/project/packages/main',
    ]);

    await devRelease.runDevRelease({ dryRun: true });

    expect(mockedNpm.buildPackages).not.toHaveBeenCalled();
    expect(mockedNpm.publishPackage).not.toHaveBeenCalled();
  });
});
