import {
  readFileSync,
  writeFileSync,
  rmSync,
  existsSync,
  readdirSync,
} from 'node:fs';
import * as path from 'node:path';
import { GITIGNORE_PRIVATE, GITIGNORE_PUBLIC, RC_SUFFIX } from '../constants.js';

export function readPrivateIgnorePatterns(): string[] {
  const content = readFileSync(GITIGNORE_PRIVATE, 'utf-8');
  return content
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));
}

export function removePrivateFiles(
  targetDir: string,
  patterns: string[]
): void {
  for (const pattern of patterns) {
    const cleanPattern = pattern.endsWith('/') ? pattern.slice(0, -1) : pattern;
    const targetPath = path.join(targetDir, cleanPattern);
    if (existsSync(targetPath)) {
      rmSync(targetPath, { recursive: true, force: true });
    }
  }
}

export function replaceGitignore(targetDir: string): void {
  const publicContent = readFileSync(GITIGNORE_PUBLIC, 'utf-8');
  writeFileSync(path.join(targetDir, '.gitignore'), publicContent, 'utf-8');
}

/**
 * Applies the RC suffix to a version string.
 * e.g. "1.2.0" -> "1.2.0-rc.0"
 */
export function applyRcSuffix(version: string): string {
  return `${version}${RC_SUFFIX}`;
}

/**
 * Strips any pre-release suffix (-rc.0, -dev.*, etc.) from a version string.
 * e.g. "1.2.0-rc.0" -> "1.2.0", "1.2.0-dev.123" -> "1.2.0"
 */
export function stripPreReleaseSuffix(version: string): string {
  return version.replace(/-(?:rc|dev|alpha|beta)\.\d+$/, '');
}

/**
 * Updates the version field in a package.json file by applying a transform function.
 * Returns the original version before transformation.
 */
export function transformPackageVersion(
  pkgJsonPath: string,
  transform: (version: string) => string
): string {
  const content = readFileSync(pkgJsonPath, 'utf-8');
  const pkg = JSON.parse(content);
  const originalVersion = pkg.version;
  pkg.version = transform(originalVersion);
  writeFileSync(pkgJsonPath, JSON.stringify(pkg, null, 2) + '\n', 'utf-8');
  return originalVersion;
}

/**
 * Finds all package.json files in the workspaces of a target directory
 * and applies a version transform to each.
 */
export function transformAllPackageVersions(
  targetDir: string,
  transform: (version: string) => string
): void {
  // Transform workspace package versions
  const packagesDir = path.join(targetDir, 'packages');
  if (existsSync(packagesDir)) {
    const entries = readdirSync(packagesDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) {
        continue;
      }
      const pkgJson = path.join(packagesDir, entry.name, 'package.json');
      if (existsSync(pkgJson)) {
        transformPackageVersion(pkgJson, transform);
      }
    }
  }

  // Always transform root package.json
  const rootPkgJson = path.join(targetDir, 'package.json');
  if (existsSync(rootPkgJson)) {
    transformPackageVersion(rootPkgJson, transform);
  }
}

const DEP_FIELDS = ['dependencies', 'peerDependencies', 'devDependencies'] as const;

/**
 * Transforms version references to workspace packages in all package.json files.
 * Scans dependencies, peerDependencies, and devDependencies for references to
 * other workspace packages and applies the transform function to their versions.
 */
export function transformAllWorkspaceDependencies(
  targetDir: string,
  transform: (version: string) => string
): void {
  const packagesDir = path.join(targetDir, 'packages');
  const workspaceNames = new Set<string>();

  if (existsSync(packagesDir)) {
    const entries = readdirSync(packagesDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const pkgJson = path.join(packagesDir, entry.name, 'package.json');
      if (existsSync(pkgJson)) {
        const pkg = JSON.parse(readFileSync(pkgJson, 'utf-8'));
        if (pkg.name) workspaceNames.add(pkg.name);
      }
    }
  }

  if (workspaceNames.size === 0) return;

  const allPkgJsonPaths = [path.join(targetDir, 'package.json')];
  if (existsSync(packagesDir)) {
    const entries = readdirSync(packagesDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const pkgJson = path.join(packagesDir, entry.name, 'package.json');
      if (existsSync(pkgJson)) allPkgJsonPaths.push(pkgJson);
    }
  }

  for (const pkgJsonPath of allPkgJsonPaths) {
    if (!existsSync(pkgJsonPath)) continue;
    const content = readFileSync(pkgJsonPath, 'utf-8');
    const pkg = JSON.parse(content);
    let modified = false;

    for (const field of DEP_FIELDS) {
      if (!pkg[field]) continue;
      for (const depName of Object.keys(pkg[field])) {
        if (workspaceNames.has(depName)) {
          pkg[field] = { ...pkg[field], [depName]: transform(pkg[field][depName]) };
          modified = true;
        }
      }
    }

    if (modified) {
      writeFileSync(pkgJsonPath, JSON.stringify(pkg, null, 2) + '\n', 'utf-8');
    }
  }
}
