import { execSync } from 'node:child_process';
import { getCurrentBranch } from '../utils/git.js';
import { MAIN_BRANCH } from '../constants.js';

interface ChangesetOptions {
  dryRun?: boolean;
}

export async function runChangeset(options?: ChangesetOptions): Promise<void> {
  const branch = getCurrentBranch();
  if (branch === MAIN_BRANCH) {
    throw new Error('Cannot create changeset on main branch. Use a feature branch.');
  }

  if (options?.dryRun) {
    console.log('[dry-run] Would run: npx changeset');
    return;
  }

  execSync('npx changeset', { stdio: 'inherit' });
}
