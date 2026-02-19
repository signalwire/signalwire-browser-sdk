import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as path from 'node:path';
import { tmpdir } from 'node:os';

// Get the real fs for test setup/teardown (bypasses vi.mock)
const actualFs = await vi.importActual<typeof import('node:fs')>('node:fs');

// Mock node:fs so the sanitize module's internal readFileSync/writeFileSync can be controlled
vi.mock('node:fs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs')>();
  return {
    ...actual,
    readFileSync: vi.fn(actual.readFileSync),
    writeFileSync: vi.fn(actual.writeFileSync),
  };
});

// Get a typed reference to the mocked fs for controlling mock behavior
const fs = await import('node:fs');
const mockedReadFileSync = vi.mocked(fs.readFileSync);
const mockedWriteFileSync = vi.mocked(fs.writeFileSync);

let sanitize: typeof import('../utils/sanitize.js');

beforeEach(async () => {
  vi.resetModules();
  // Explicitly reset mocks to their original implementation (vi.restoreAllMocks alone
  // does not reliably clear mockReturnValue set by previous tests in this ESM context)
  mockedReadFileSync.mockReset();
  mockedReadFileSync.mockImplementation(actualFs.readFileSync as any);
  mockedWriteFileSync.mockReset();
  mockedWriteFileSync.mockImplementation(actualFs.writeFileSync as any);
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
      tempDir = actualFs.mkdtempSync(path.join(tmpdir(), 'sanitize-test-'));
      actualFs.writeFileSync(path.join(tempDir, 'keep.txt'), 'keep');
      actualFs.writeFileSync(path.join(tempDir, 'remove.txt'), 'remove');
      actualFs.mkdirSync(path.join(tempDir, 'subdir'), { recursive: true });
      actualFs.writeFileSync(path.join(tempDir, 'subdir', 'nested.txt'), 'nested');
    });

    afterEach(() => {
      actualFs.rmSync(tempDir, { recursive: true, force: true });
    });

    it('removes files matching patterns from target directory', () => {
      sanitize.removePrivateFiles(tempDir, ['remove.txt']);
      const remaining = actualFs.readdirSync(tempDir);
      expect(remaining).toContain('keep.txt');
      expect(remaining).not.toContain('remove.txt');
    });

    it('removes directories matching patterns', () => {
      sanitize.removePrivateFiles(tempDir, ['subdir/']);
      const remaining = actualFs.readdirSync(tempDir);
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
      tempDir = actualFs.mkdtempSync(path.join(tmpdir(), 'version-test-'));
    });

    afterEach(() => {
      actualFs.rmSync(tempDir, { recursive: true, force: true });
    });

    it('transforms the version field in a package.json and returns original version', () => {
      const pkgPath = path.join(tempDir, 'package.json');
      actualFs.writeFileSync(pkgPath, JSON.stringify({ name: 'test', version: '1.2.0' }));

      const original = sanitize.transformPackageVersion(pkgPath, (v) => `${v}-rc.0`);

      expect(original).toBe('1.2.0');
      const updated = JSON.parse(actualFs.readFileSync(pkgPath, 'utf-8'));
      expect(updated.version).toBe('1.2.0-rc.0');
    });
  });

  describe('transformAllPackageVersions', () => {
    let tempDir: string;

    beforeEach(() => {
      tempDir = actualFs.mkdtempSync(path.join(tmpdir(), 'versions-test-'));
    });

    afterEach(() => {
      actualFs.rmSync(tempDir, { recursive: true, force: true });
    });

    it('transforms versions in all workspace package.json files', () => {
      actualFs.writeFileSync(
        path.join(tempDir, 'package.json'),
        JSON.stringify({ name: 'root', version: '1.0.0' })
      );

      actualFs.mkdirSync(path.join(tempDir, 'packages', 'main'), { recursive: true });
      actualFs.writeFileSync(
        path.join(tempDir, 'packages', 'main', 'package.json'),
        JSON.stringify({ name: '@signalwire/signalwire-js', version: '1.2.0' })
      );

      actualFs.mkdirSync(path.join(tempDir, 'packages', 'web-components'), { recursive: true });
      actualFs.writeFileSync(
        path.join(tempDir, 'packages', 'web-components', 'package.json'),
        JSON.stringify({ name: '@signalwire/web-components', version: '0.5.0' })
      );

      sanitize.transformAllPackageVersions(tempDir, (v) => `${v}-rc.0`);

      const root = JSON.parse(actualFs.readFileSync(path.join(tempDir, 'package.json'), 'utf-8'));
      const main = JSON.parse(actualFs.readFileSync(path.join(tempDir, 'packages', 'main', 'package.json'), 'utf-8'));
      const wc = JSON.parse(actualFs.readFileSync(path.join(tempDir, 'packages', 'web-components', 'package.json'), 'utf-8'));

      expect(root.version).toBe('1.0.0-rc.0');
      expect(main.version).toBe('1.2.0-rc.0');
      expect(wc.version).toBe('0.5.0-rc.0');
    });

    it('handles missing packages directory gracefully', () => {
      actualFs.writeFileSync(
        path.join(tempDir, 'package.json'),
        JSON.stringify({ name: 'root', version: '1.0.0' })
      );

      expect(() =>
        sanitize.transformAllPackageVersions(tempDir, (v) => `${v}-rc.0`)
      ).not.toThrow();

      const root = JSON.parse(actualFs.readFileSync(path.join(tempDir, 'package.json'), 'utf-8'));
      expect(root.version).toBe('1.0.0-rc.0');
    });
  });

  describe('transformAllWorkspaceDependencies', () => {
    let tempDir: string;

    beforeEach(() => {
      tempDir = actualFs.mkdtempSync(path.join(tmpdir(), 'deps-test-'));
    });

    afterEach(() => {
      actualFs.rmSync(tempDir, { recursive: true, force: true });
    });

    it('transforms workspace dependency references in all package.json files', () => {
      actualFs.writeFileSync(
        path.join(tempDir, 'package.json'),
        JSON.stringify({ name: 'root', version: '1.0.0' })
      );

      actualFs.mkdirSync(path.join(tempDir, 'packages', 'main'), { recursive: true });
      actualFs.writeFileSync(
        path.join(tempDir, 'packages', 'main', 'package.json'),
        JSON.stringify({ name: '@signalwire/signalwire-js', version: '4.0.0' })
      );

      actualFs.mkdirSync(path.join(tempDir, 'packages', 'web-components'), { recursive: true });
      actualFs.writeFileSync(
        path.join(tempDir, 'packages', 'web-components', 'package.json'),
        JSON.stringify({
          name: '@signalwire/web-components',
          version: '1.0.0',
          peerDependencies: { '@signalwire/signalwire-js': '4.0.0' },
        })
      );

      actualFs.mkdirSync(path.join(tempDir, 'packages', 'demo'), { recursive: true });
      actualFs.writeFileSync(
        path.join(tempDir, 'packages', 'demo', 'package.json'),
        JSON.stringify({
          name: '@signalwire/demo',
          version: '0.1.0',
          dependencies: {
            '@signalwire/signalwire-js': '4.0.0',
            '@signalwire/web-components': '1.0.0',
            'rxjs': '^7.8.2',
          },
        })
      );

      sanitize.transformAllWorkspaceDependencies(tempDir, (v) => `${v}-rc.0`);

      const wc = JSON.parse(actualFs.readFileSync(path.join(tempDir, 'packages', 'web-components', 'package.json'), 'utf-8'));
      expect(wc.peerDependencies['@signalwire/signalwire-js']).toBe('4.0.0-rc.0');

      const demo = JSON.parse(actualFs.readFileSync(path.join(tempDir, 'packages', 'demo', 'package.json'), 'utf-8'));
      expect(demo.dependencies['@signalwire/signalwire-js']).toBe('4.0.0-rc.0');
      expect(demo.dependencies['@signalwire/web-components']).toBe('1.0.0-rc.0');
    });

    it('does not modify non-workspace dependencies', () => {
      actualFs.writeFileSync(
        path.join(tempDir, 'package.json'),
        JSON.stringify({ name: 'root', version: '1.0.0' })
      );

      actualFs.mkdirSync(path.join(tempDir, 'packages', 'main'), { recursive: true });
      actualFs.writeFileSync(
        path.join(tempDir, 'packages', 'main', 'package.json'),
        JSON.stringify({
          name: '@signalwire/signalwire-js',
          version: '4.0.0',
          dependencies: { 'rxjs': '^7.8.2', 'uuid': '^13.0.0' },
        })
      );

      sanitize.transformAllWorkspaceDependencies(tempDir, (v) => `${v}-rc.0`);

      const main = JSON.parse(actualFs.readFileSync(path.join(tempDir, 'packages', 'main', 'package.json'), 'utf-8'));
      expect(main.dependencies['rxjs']).toBe('^7.8.2');
      expect(main.dependencies['uuid']).toBe('^13.0.0');
    });

    it('handles devDependencies referencing workspace packages', () => {
      actualFs.writeFileSync(
        path.join(tempDir, 'package.json'),
        JSON.stringify({ name: 'root', version: '1.0.0' })
      );

      actualFs.mkdirSync(path.join(tempDir, 'packages', 'main'), { recursive: true });
      actualFs.writeFileSync(
        path.join(tempDir, 'packages', 'main', 'package.json'),
        JSON.stringify({ name: '@signalwire/signalwire-js', version: '4.0.0' })
      );

      actualFs.mkdirSync(path.join(tempDir, 'packages', 'test-utils'), { recursive: true });
      actualFs.writeFileSync(
        path.join(tempDir, 'packages', 'test-utils', 'package.json'),
        JSON.stringify({
          name: '@signalwire/test-utils',
          version: '1.0.0',
          devDependencies: { '@signalwire/signalwire-js': '4.0.0' },
        })
      );

      sanitize.transformAllWorkspaceDependencies(tempDir, (v) => `${v}-rc.0`);

      const testUtils = JSON.parse(actualFs.readFileSync(path.join(tempDir, 'packages', 'test-utils', 'package.json'), 'utf-8'));
      expect(testUtils.devDependencies['@signalwire/signalwire-js']).toBe('4.0.0-rc.0');
    });

    it('handles missing packages directory gracefully', () => {
      actualFs.writeFileSync(
        path.join(tempDir, 'package.json'),
        JSON.stringify({ name: 'root', version: '1.0.0' })
      );

      expect(() =>
        sanitize.transformAllWorkspaceDependencies(tempDir, (v) => `${v}-rc.0`)
      ).not.toThrow();
    });
  });
});
