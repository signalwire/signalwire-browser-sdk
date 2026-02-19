import { describe, it, expect, vi, beforeEach } from 'vitest';
import { execSync } from 'node:child_process';
import * as gitUtils from '../utils/git.js';

vi.mock('node:child_process', () => ({
  execSync: vi.fn(),
}));

vi.mock('../utils/git.js', () => ({
  getCurrentBranch: vi.fn(),
  isCleanWorktree: vi.fn(),
  hasRemote: vi.fn(),
  fetchRemote: vi.fn(),
  createBranch: vi.fn(),
  commitAll: vi.fn(),
  pushToRemote: vi.fn(),
}));

const mockedExecSync = vi.mocked(execSync);
const mockedGit = vi.mocked(gitUtils);

let sync: typeof import('../commands/sync.js');

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  sync = await import('../commands/sync.js');
});

describe('sync command', () => {
  it('throws when worktree is dirty', async () => {
    mockedGit.getCurrentBranch.mockReturnValue('main');
    mockedGit.isCleanWorktree.mockReturnValue(false);
    await expect(sync.runSync()).rejects.toThrow(
      'Working tree must be clean'
    );
  });

  it('throws when public remote is not configured', async () => {
    mockedGit.getCurrentBranch.mockReturnValue('main');
    mockedGit.isCleanWorktree.mockReturnValue(true);
    mockedGit.hasRemote.mockReturnValue(false);
    await expect(sync.runSync()).rejects.toThrow(
      'Public remote not found'
    );
  });

  it('fetches public remote and creates sync branch with PR', async () => {
    mockedGit.getCurrentBranch.mockReturnValue('main');
    mockedGit.isCleanWorktree.mockReturnValue(true);
    mockedGit.hasRemote.mockReturnValue(true);
    mockedExecSync.mockReturnValue(Buffer.from(''));

    await sync.runSync();

    expect(mockedGit.fetchRemote).toHaveBeenCalledWith('public');
    expect(mockedGit.createBranch).toHaveBeenCalledWith(
      expect.stringContaining('sync-public/')
    );
    expect(mockedExecSync).toHaveBeenCalledWith(
      expect.stringContaining('git merge'),
      expect.any(Object)
    );
  });

  it('does not execute in dry-run mode', async () => {
    mockedGit.getCurrentBranch.mockReturnValue('main');
    mockedGit.isCleanWorktree.mockReturnValue(true);
    mockedGit.hasRemote.mockReturnValue(true);

    await sync.runSync({ dryRun: true });

    expect(mockedGit.fetchRemote).not.toHaveBeenCalled();
    expect(mockedGit.createBranch).not.toHaveBeenCalled();
  });
});
