import { describe, it, expect, vi, beforeEach } from 'vitest';
import { execSync } from 'node:child_process';
import * as fs from 'node:fs';

vi.mock('node:child_process', () => ({
  execSync: vi.fn(),
}));

vi.mock('node:fs', () => ({
  readFileSync: vi.fn(),
  existsSync: vi.fn(),
}));

const mockedExecSync = vi.mocked(execSync);
const mockedReadFileSync = vi.mocked(fs.readFileSync);
const mockedExistsSync = vi.mocked(fs.existsSync);

let security: typeof import('../utils/security.js');

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  security = await import('../utils/security.js');
});

describe('security utilities', () => {
  describe('runGitleaks', () => {
    it('returns true when no leaks detected (exit 0)', () => {
      mockedExecSync.mockReturnValue(Buffer.from(''));
      expect(security.runGitleaks()).toBe(true);
    });

    it('returns false when leaks are detected (non-zero exit)', () => {
      mockedExecSync.mockImplementation(() => {
        const error = new Error('leaks found') as Error & { status: number };
        error.status = 1;
        throw error;
      });
      expect(security.runGitleaks()).toBe(false);
    });

    it('accepts optional source directory', () => {
      mockedExecSync.mockReturnValue(Buffer.from(''));
      security.runGitleaks('/tmp/target');
      expect(mockedExecSync).toHaveBeenCalledWith(
        'gitleaks detect --source /tmp/target --no-banner',
        expect.any(Object)
      );
    });
  });

  describe('checkPrivateFileLeak', () => {
    it('returns empty array when no private files are in the list', () => {
      mockedReadFileSync.mockReturnValue(
        'scripts/issue-sat.js\nrepos_setup.md\n.claude/'
      );
      const result = security.checkPrivateFileLeak(['src/index.ts', 'README.md']);
      expect(result).toEqual([]);
    });

    it('returns leaked files when private files are found in the list', () => {
      mockedReadFileSync.mockReturnValue(
        'scripts/issue-sat.js\nrepos_setup.md\n.claude/'
      );
      const result = security.checkPrivateFileLeak([
        'src/index.ts',
        'scripts/issue-sat.js',
        '.claude/settings.json',
      ]);
      expect(result).toContain('scripts/issue-sat.js');
    });

    it('ignores comments and empty lines in .gitignore-private', () => {
      mockedReadFileSync.mockReturnValue(
        '# comment\n\nscripts/issue-sat.js\n\n# another comment'
      );
      const result = security.checkPrivateFileLeak(['scripts/issue-sat.js']);
      expect(result).toContain('scripts/issue-sat.js');
    });
  });
});
