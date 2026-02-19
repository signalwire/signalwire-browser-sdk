import { describe, it, expect, vi, beforeEach } from 'vitest';
import { execSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as gitUtils from '../utils/git.js';
import * as sanitizeUtils from '../utils/sanitize.js';

vi.mock('node:child_process', () => ({
  execSync: vi.fn(),
}));

vi.mock('node:fs', () => ({
  readFileSync: vi.fn(),
  existsSync: vi.fn(),
  writeFileSync: vi.fn(),
  readdirSync: vi.fn(),
}));

vi.mock('../utils/git.js', () => ({
  getCurrentBranch: vi.fn(),
  isCleanWorktree: vi.fn(),
  commitAll: vi.fn(),
  createTag: vi.fn(),
  pushToRemote: vi.fn(),
}));

vi.mock('../utils/sanitize.js', () => ({
  applyRcSuffix: vi.fn((v: string) => `${v}-rc.0`),
  transformAllPackageVersions: vi.fn(),
  transformAllWorkspaceDependencies: vi.fn(),
  readPrivateIgnorePatterns: vi.fn(),
  removePrivateFiles: vi.fn(),
  replaceGitignore: vi.fn(),
  stripPreReleaseSuffix: vi.fn(),
  transformPackageVersion: vi.fn(),
}));

const mockedExecSync = vi.mocked(execSync);
const mockedGit = vi.mocked(gitUtils);
const mockedReadFileSync = vi.mocked(fs.readFileSync);
const mockedExistsSync = vi.mocked(fs.existsSync);
const mockedSanitize = vi.mocked(sanitizeUtils);

let release: typeof import('../commands/release.js');

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  release = await import('../commands/release.js');
});

describe('release command', () => {
  it('throws when not on main branch', async () => {
    mockedGit.getCurrentBranch.mockReturnValue('feature/x');
    await expect(release.runRelease()).rejects.toThrow(
      'Release must be run from main branch'
    );
  });

  it('throws when worktree is dirty', async () => {
    mockedGit.getCurrentBranch.mockReturnValue('main');
    mockedGit.isCleanWorktree.mockReturnValue(false);
    await expect(release.runRelease()).rejects.toThrow(
      'Working tree must be clean'
    );
  });

  it('runs changeset version, applies RC suffix, and creates commit and tag', async () => {
    mockedGit.getCurrentBranch.mockReturnValue('main');
    mockedGit.isCleanWorktree.mockReturnValue(true);
    mockedExecSync.mockReturnValue(Buffer.from(''));
    mockedExistsSync.mockReturnValue(true);
    mockedReadFileSync.mockReturnValue(
      '{"version":"1.2.0","name":"@signalwire/signalwire-js"}'
    );

    await release.runRelease();

    expect(mockedExecSync).toHaveBeenCalledWith('npx changeset version', {
      stdio: 'inherit',
    });
    expect(mockedSanitize.transformAllPackageVersions).toHaveBeenCalledWith(
      '.',
      expect.any(Function)
    );
    expect(mockedSanitize.transformAllWorkspaceDependencies).toHaveBeenCalledWith(
      '.',
      expect.any(Function)
    );
    expect(mockedGit.commitAll).toHaveBeenCalledWith(
      expect.stringContaining('Version Packages')
    );
    expect(mockedGit.commitAll).toHaveBeenCalledWith(
      expect.stringContaining('-rc.0')
    );
    expect(mockedGit.createTag).toHaveBeenCalledWith(
      'v1.2.0-rc.0',
      expect.stringContaining('Release')
    );
  });

  it('does not execute commands in dry-run mode', async () => {
    mockedGit.getCurrentBranch.mockReturnValue('main');
    mockedGit.isCleanWorktree.mockReturnValue(true);

    await release.runRelease({ dryRun: true });

    expect(mockedExecSync).not.toHaveBeenCalled();
    expect(mockedGit.commitAll).not.toHaveBeenCalled();
    expect(mockedGit.createTag).not.toHaveBeenCalled();
    expect(mockedSanitize.transformAllPackageVersions).not.toHaveBeenCalled();
    expect(mockedSanitize.transformAllWorkspaceDependencies).not.toHaveBeenCalled();
  });
});
