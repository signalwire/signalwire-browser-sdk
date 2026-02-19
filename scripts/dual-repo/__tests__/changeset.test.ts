import { describe, it, expect, vi, beforeEach } from 'vitest';
import { execSync } from 'node:child_process';
import * as gitUtils from '../utils/git.js';

vi.mock('node:child_process', () => ({
  execSync: vi.fn(),
}));

vi.mock('../utils/git.js', () => ({
  getCurrentBranch: vi.fn(),
  isCleanWorktree: vi.fn(),
}));

const mockedExecSync = vi.mocked(execSync);
const mockedGit = vi.mocked(gitUtils);

let changeset: typeof import('../commands/changeset.js');

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  changeset = await import('../commands/changeset.js');
});

describe('changeset command', () => {
  it('throws when on main branch', async () => {
    mockedGit.getCurrentBranch.mockReturnValue('main');
    await expect(changeset.runChangeset()).rejects.toThrow(
      'Cannot create changeset on main branch'
    );
  });

  it('runs npx changeset on a feature branch', async () => {
    mockedGit.getCurrentBranch.mockReturnValue('feature/my-feature');
    mockedExecSync.mockReturnValue(Buffer.from(''));
    await changeset.runChangeset();
    expect(mockedExecSync).toHaveBeenCalledWith('npx changeset', {
      stdio: 'inherit',
    });
  });

  it('logs but does not execute in dry-run mode', async () => {
    mockedGit.getCurrentBranch.mockReturnValue('feature/my-feature');
    await changeset.runChangeset({ dryRun: true });
    expect(mockedExecSync).not.toHaveBeenCalled();
  });
});
