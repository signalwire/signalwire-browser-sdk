import { describe, it, expect, vi, beforeEach } from 'vitest';
import { execSync } from 'node:child_process';
import * as gitUtils from '../utils/git.js';
import * as securityUtils from '../utils/security.js';
import * as sanitizeUtils from '../utils/sanitize.js';

vi.mock('node:child_process', () => ({
  execSync: vi.fn(),
}));

vi.mock('../utils/git.js', () => ({
  getCurrentBranch: vi.fn(),
  isCleanWorktree: vi.fn(),
  hasRemote: vi.fn(),
}));

vi.mock('../utils/security.js', () => ({
  runGitleaks: vi.fn(),
}));

vi.mock('../utils/sanitize.js', () => ({
  readPrivateIgnorePatterns: vi.fn(),
  removePrivateFiles: vi.fn(),
  replaceGitignore: vi.fn(),
  stripPreReleaseSuffix: vi.fn((v: string) => v.replace(/-(?:rc|dev|alpha|beta)\.\d+$/, '')),
  transformAllPackageVersions: vi.fn(),
  transformAllWorkspaceDependencies: vi.fn(),
}));

const mockedExecSync = vi.mocked(execSync);
const mockedGit = vi.mocked(gitUtils);
const mockedSecurity = vi.mocked(securityUtils);
const mockedSanitize = vi.mocked(sanitizeUtils);

let publish: typeof import('../commands/publish.js');

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  publish = await import('../commands/publish.js');
});

describe('publish command', () => {
  it('throws when worktree is dirty', async () => {
    mockedGit.getCurrentBranch.mockReturnValue('main');
    mockedGit.isCleanWorktree.mockReturnValue(false);
    await expect(publish.runPublish()).rejects.toThrow(
      'Working tree must be clean'
    );
  });

  it('throws when gitleaks detects secrets', async () => {
    mockedGit.getCurrentBranch.mockReturnValue('main');
    mockedGit.isCleanWorktree.mockReturnValue(true);
    mockedSecurity.runGitleaks.mockReturnValue(false);
    await expect(publish.runPublish()).rejects.toThrow(
      'Security scan failed'
    );
  });

  it('sanitizes files, strips RC versions, and creates PR on public repo', async () => {
    mockedGit.getCurrentBranch.mockReturnValue('main');
    mockedGit.isCleanWorktree.mockReturnValue(true);
    mockedSecurity.runGitleaks.mockReturnValue(true);
    mockedGit.hasRemote.mockReturnValue(true);
    mockedSanitize.readPrivateIgnorePatterns.mockReturnValue([
      'scripts/issue-sat.js',
    ]);
    mockedExecSync.mockReturnValue('/tmp/abc123\n' as any);

    await publish.runPublish();

    expect(mockedSanitize.removePrivateFiles).toHaveBeenCalled();
    expect(mockedSanitize.replaceGitignore).toHaveBeenCalled();
    expect(mockedSanitize.transformAllPackageVersions).toHaveBeenCalled();
    expect(mockedSanitize.transformAllWorkspaceDependencies).toHaveBeenCalled();
    expect(mockedExecSync).toHaveBeenCalledWith(
      expect.stringContaining('gh pr create'),
      expect.any(Object)
    );
  });

  it('does not execute in dry-run mode', async () => {
    mockedGit.getCurrentBranch.mockReturnValue('main');
    mockedGit.isCleanWorktree.mockReturnValue(true);
    mockedSecurity.runGitleaks.mockReturnValue(true);
    mockedGit.hasRemote.mockReturnValue(true);
    mockedSanitize.readPrivateIgnorePatterns.mockReturnValue([]);

    await publish.runPublish({ dryRun: true });

    expect(mockedSanitize.removePrivateFiles).not.toHaveBeenCalled();
    expect(mockedExecSync).not.toHaveBeenCalledWith(
      expect.stringContaining('gh pr create'),
      expect.any(Object)
    );
  });
});
