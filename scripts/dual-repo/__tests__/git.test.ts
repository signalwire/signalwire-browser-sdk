import { describe, it, expect, vi, beforeEach } from 'vitest';
import { execSync } from 'node:child_process';

vi.mock('node:child_process', () => ({
  execSync: vi.fn(),
}));

const mockedExecSync = vi.mocked(execSync);

let git: typeof import('../utils/git.js');

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  git = await import('../utils/git.js');
});

describe('git utilities', () => {
  describe('getCurrentBranch', () => {
    it('returns the current branch name trimmed', () => {
      mockedExecSync.mockReturnValue('  main\n' as any);
      expect(git.getCurrentBranch()).toBe('main');
      expect(mockedExecSync).toHaveBeenCalledWith(
        'git rev-parse --abbrev-ref HEAD',
        { encoding: 'utf-8' }
      );
    });

    it('throws when git command fails', () => {
      mockedExecSync.mockImplementation(() => {
        throw new Error('not a git repo');
      });
      expect(() => git.getCurrentBranch()).toThrow('not a git repo');
    });
  });

  describe('isCleanWorktree', () => {
    it('returns true when worktree is clean', () => {
      mockedExecSync.mockReturnValue('' as any);
      expect(git.isCleanWorktree()).toBe(true);
    });

    it('returns false when worktree has changes', () => {
      mockedExecSync.mockReturnValue(' M file.ts\n' as any);
      expect(git.isCleanWorktree()).toBe(false);
    });
  });

  describe('getRemotes', () => {
    it('returns list of remotes', () => {
      mockedExecSync.mockReturnValue('origin\npublic\n' as any);
      expect(git.getRemotes()).toEqual(['origin', 'public']);
    });

    it('returns empty array when no remotes', () => {
      mockedExecSync.mockReturnValue('' as any);
      expect(git.getRemotes()).toEqual([]);
    });
  });

  describe('hasRemote', () => {
    it('returns true when remote exists', () => {
      mockedExecSync.mockReturnValue('origin\npublic\n' as any);
      expect(git.hasRemote('public')).toBe(true);
    });

    it('returns false when remote does not exist', () => {
      mockedExecSync.mockReturnValue('origin\n' as any);
      expect(git.hasRemote('public')).toBe(false);
    });
  });

  describe('fetchRemote', () => {
    it('fetches the specified remote', () => {
      mockedExecSync.mockReturnValue('' as any);
      git.fetchRemote('origin');
      expect(mockedExecSync).toHaveBeenCalledWith(
        'git fetch origin',
        { encoding: 'utf-8' }
      );
    });
  });

  describe('createBranch', () => {
    it('creates and checks out a new branch', () => {
      mockedExecSync.mockReturnValue('' as any);
      git.createBranch('feature/new');
      expect(mockedExecSync).toHaveBeenCalledWith(
        'git checkout -b feature/new',
        { encoding: 'utf-8' }
      );
    });
  });

  describe('commitAll', () => {
    it('stages all changes and commits with message', () => {
      mockedExecSync.mockReturnValue('' as any);
      git.commitAll('chore: release v1.0.0');
      expect(mockedExecSync).toHaveBeenCalledWith('git add -A', { encoding: 'utf-8' });
      expect(mockedExecSync).toHaveBeenCalledWith(
        expect.stringContaining('git commit -m'),
        { encoding: 'utf-8' }
      );
    });
  });

  describe('createTag', () => {
    it('creates an annotated tag', () => {
      mockedExecSync.mockReturnValue('' as any);
      git.createTag('v1.0.0', 'Release v1.0.0');
      expect(mockedExecSync).toHaveBeenCalledWith(
        expect.stringContaining('git tag -a v1.0.0'),
        { encoding: 'utf-8' }
      );
    });
  });

  describe('pushToRemote', () => {
    it('pushes branch to remote', () => {
      mockedExecSync.mockReturnValue('' as any);
      git.pushToRemote('origin', 'main');
      expect(mockedExecSync).toHaveBeenCalledWith(
        'git push origin main',
        { encoding: 'utf-8' }
      );
    });

    it('pushes with tags when specified', () => {
      mockedExecSync.mockReturnValue('' as any);
      git.pushToRemote('origin', 'main', { tags: true });
      expect(mockedExecSync).toHaveBeenCalledWith(
        'git push origin main --tags',
        { encoding: 'utf-8' }
      );
    });
  });
});
