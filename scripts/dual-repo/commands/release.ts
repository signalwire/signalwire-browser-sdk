import { execSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { getCurrentBranch, isCleanWorktree, commitAll, createTag } from '../utils/git.js';
import { applyRcSuffix, transformAllPackageVersions, transformAllWorkspaceDependencies } from '../utils/sanitize.js';
import { MAIN_BRANCH, RC_SUFFIX } from '../constants.js';

interface ReleaseOptions {
  dryRun?: boolean;
}

export async function runRelease(options?: ReleaseOptions): Promise<void> {
  const branch = getCurrentBranch();
  if (branch !== MAIN_BRANCH) {
    throw new Error('Release must be run from main branch');
  }

  if (!isCleanWorktree()) {
    throw new Error('Working tree must be clean before releasing');
  }

  if (options?.dryRun) {
    console.log('[dry-run] Would run: npx changeset version');
    console.log(`[dry-run] Would apply ${RC_SUFFIX} suffix to all package versions`);
    console.log('[dry-run] Would create release commit and RC tag');
    return;
  }

  // Step 1: Run changeset version to get clean versions and updated changelogs
  execSync('npx changeset version', { stdio: 'inherit' });

  // Step 2: Read the clean version before applying RC suffix
  const pkgPath = 'packages/main/package.json';
  let cleanVersion = 'unknown';
  if (existsSync(pkgPath)) {
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'));
    cleanVersion = pkg.version;
  }

  // Step 3: Apply RC suffix to all package versions for private npm publish
  const rcVersion = applyRcSuffix(cleanVersion);
  transformAllPackageVersions('.', applyRcSuffix);
  transformAllWorkspaceDependencies('.', applyRcSuffix);

  // Step 4: Commit and tag with RC version
  const commitMessage = `Version Packages (${rcVersion})`;
  commitAll(commitMessage);
  createTag(`v${rcVersion}`, `Release v${rcVersion}`);
}
