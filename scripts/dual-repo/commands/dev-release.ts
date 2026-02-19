import { getCurrentBranch } from '../utils/git.js';
import { buildPackages, getWorkspacePackagePaths, publishPackage } from '../utils/npm.js';
import { MAIN_BRANCH, DEV_TAG } from '../constants.js';

interface DevReleaseOptions {
  dryRun?: boolean;
}

export async function runDevRelease(
  options?: DevReleaseOptions
): Promise<void> {
  const branch = getCurrentBranch();
  if (branch !== MAIN_BRANCH) {
    throw new Error('Dev release must be run from main branch');
  }

  const packages = getWorkspacePackagePaths();

  if (options?.dryRun) {
    console.log('[dry-run] Would build and publish dev releases for:');
    for (const pkg of packages) {
      console.log(`  - ${pkg}`);
    }
    return;
  }

  buildPackages();

  for (const pkg of packages) {
    publishPackage(pkg, { tag: DEV_TAG });
  }
}
