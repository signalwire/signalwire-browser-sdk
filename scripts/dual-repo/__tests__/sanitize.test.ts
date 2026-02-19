import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as path from 'node:path';
import {
  mkdtempSync,
  writeFileSync,
  mkdirSync,
  rmSync,
  readdirSync,
  readFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';

vi.mock('node:fs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs')>();
  return {
    ...actual,
    readFileSync: vi.fn(actual.readFileSync),
    writeFileSync: vi.fn(actual.writeFileSync),
  };
});

const mockedReadFileSync = vi.mocked(readFileSync);
const mockedWriteFileSync = vi.mocked(writeFileSync);

let sanitize: typeof import('../utils/sanitize.js');

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  sanitize = await import('../utils/sanitize.js');
});

describe('sanitize utilities', () => {
  describe('readPrivateIgnorePatterns', () => {
    it('parses .gitignore-private and returns entries', () => {
      mockedReadFileSync.mockReturnValue(
        '# comment\nscripts/issue-sat.js\n\nrepos_setup.md\n.claude/\n'
      );
      const patterns = sanitize.readPrivateIgnorePatterns();
      expect(patterns).toEqual([
        'scripts/issue-sat.js',
        'repos_setup.md',
        '.claude/',
      ]);
    });

    it('returns empty array when file is empty', () => {
      mockedReadFileSync.mockReturnValue('');
      const patterns = sanitize.readPrivateIgnorePatterns();
      expect(patterns).toEqual([]);
    });

    it('skips comment lines and blank lines', () => {
      mockedReadFileSync.mockReturnValue(
        '# Internal tooling\n\n# Another comment\nfoo.txt\n'
      );
      const patterns = sanitize.readPrivateIgnorePatterns();
      expect(patterns).toEqual(['foo.txt']);
    });
  });

  describe('removePrivateFiles', () => {
    let tempDir: string;

    beforeEach(() => {
      vi.restoreAllMocks();
      tempDir = mkdtempSync(path.join(tmpdir(), 'sanitize-test-'));
      writeFileSync(path.join(tempDir, 'keep.txt'), 'keep');
      writeFileSync(path.join(tempDir, 'remove.txt'), 'remove');
      mkdirSync(path.join(tempDir, 'subdir'), { recursive: true });
      writeFileSync(path.join(tempDir, 'subdir', 'nested.txt'), 'nested');
    });

    afterEach(() => {
      rmSync(tempDir, { recursive: true, force: true });
    });

    it('removes files matching patterns from target directory', () => {
      sanitize.removePrivateFiles(tempDir, ['remove.txt']);
      const remaining = readdirSync(tempDir);
      expect(remaining).toContain('keep.txt');
      expect(remaining).not.toContain('remove.txt');
    });

    it('removes directories matching patterns', () => {
      sanitize.removePrivateFiles(tempDir, ['subdir/']);
      const remaining = readdirSync(tempDir);
      expect(remaining).not.toContain('subdir');
    });

    it('does not fail when pattern matches nothing', () => {
      expect(() =>
        sanitize.removePrivateFiles(tempDir, ['nonexistent.txt'])
      ).not.toThrow();
    });
  });

  describe('replaceGitignore', () => {
    it('replaces .gitignore with .gitignore-public content', () => {
      mockedReadFileSync.mockReturnValue('public gitignore content');
      mockedWriteFileSync.mockImplementation(() => {});

      sanitize.replaceGitignore('/tmp/target');

      expect(mockedWriteFileSync).toHaveBeenCalledWith(
        path.join('/tmp/target', '.gitignore'),
        'public gitignore content',
        'utf-8'
      );
    });
  });

  describe('applyRcSuffix', () => {
    it('appends -rc.0 to a clean version', () => {
      expect(sanitize.applyRcSuffix('1.2.0')).toBe('1.2.0-rc.0');
    });

    it('appends -rc.0 to a patch version', () => {
      expect(sanitize.applyRcSuffix('0.0.1')).toBe('0.0.1-rc.0');
    });
  });

  describe('stripPreReleaseSuffix', () => {
    it('strips -rc.0 suffix', () => {
      expect(sanitize.stripPreReleaseSuffix('1.2.0-rc.0')).toBe('1.2.0');
    });

    it('strips -dev.123 suffix', () => {
      expect(sanitize.stripPreReleaseSuffix('1.2.0-dev.123')).toBe('1.2.0');
    });

    it('strips -alpha.0 suffix', () => {
      expect(sanitize.stripPreReleaseSuffix('1.2.0-alpha.0')).toBe('1.2.0');
    });

    it('strips -beta.5 suffix', () => {
      expect(sanitize.stripPreReleaseSuffix('1.2.0-beta.5')).toBe('1.2.0');
    });

    it('returns clean version unchanged', () => {
      expect(sanitize.stripPreReleaseSuffix('1.2.0')).toBe('1.2.0');
    });
  });

  describe('transformPackageVersion', () => {
    let tempDir: string;

    beforeEach(() => {
      vi.restoreAllMocks();
      tempDir = mkdtempSync(path.join(tmpdir(), 'version-test-'));
    });

    afterEach(() => {
      rmSync(tempDir, { recursive: true, force: true });
    });

    it('transforms the version field in a package.json and returns original version', () => {
      const pkgPath = path.join(tempDir, 'package.json');
      writeFileSync(pkgPath, JSON.stringify({ name: 'test', version: '1.2.0' }));

      const original = sanitize.transformPackageVersion(pkgPath, (v) => `${v}-rc.0`);

      expect(original).toBe('1.2.0');
      const updated = JSON.parse(readFileSync(pkgPath, 'utf-8'));
      expect(updated.version).toBe('1.2.0-rc.0');
    });
  });

  describe('transformAllPackageVersions', () => {
    let tempDir: string;

    beforeEach(() => {
      vi.restoreAllMocks();
      tempDir = mkdtempSync(path.join(tmpdir(), 'versions-test-'));
    });

    afterEach(() => {
      rmSync(tempDir, { recursive: true, force: true });
    });

    it('transforms versions in all workspace package.json files', () => {
      // Create root package.json
      writeFileSync(
        path.join(tempDir, 'package.json'),
        JSON.stringify({ name: 'root', version: '1.0.0' })
      );

      // Create packages/main/package.json
      mkdirSync(path.join(tempDir, 'packages', 'main'), { recursive: true });
      writeFileSync(
        path.join(tempDir, 'packages', 'main', 'package.json'),
        JSON.stringify({ name: '@signalwire/signalwire-js', version: '1.2.0' })
      );

      // Create packages/web-components/package.json
      mkdirSync(path.join(tempDir, 'packages', 'web-components'), { recursive: true });
      writeFileSync(
        path.join(tempDir, 'packages', 'web-components', 'package.json'),
        JSON.stringify({ name: '@signalwire/web-components', version: '0.5.0' })
      );

      sanitize.transformAllPackageVersions(tempDir, (v) => `${v}-rc.0`);

      const root = JSON.parse(readFileSync(path.join(tempDir, 'package.json'), 'utf-8'));
      const main = JSON.parse(readFileSync(path.join(tempDir, 'packages', 'main', 'package.json'), 'utf-8'));
      const wc = JSON.parse(readFileSync(path.join(tempDir, 'packages', 'web-components', 'package.json'), 'utf-8'));

      expect(root.version).toBe('1.0.0-rc.0');
      expect(main.version).toBe('1.2.0-rc.0');
      expect(wc.version).toBe('0.5.0-rc.0');
    });

    it('handles missing packages directory gracefully', () => {
      writeFileSync(
        path.join(tempDir, 'package.json'),
        JSON.stringify({ name: 'root', version: '1.0.0' })
      );

      expect(() =>
        sanitize.transformAllPackageVersions(tempDir, (v) => `${v}-rc.0`)
      ).not.toThrow();

      const root = JSON.parse(readFileSync(path.join(tempDir, 'package.json'), 'utf-8'));
      expect(root.version).toBe('1.0.0-rc.0');
    });
  });
});
