import { execSync } from 'node:child_process';
import {
  getCurrentBranch,
  isCleanWorktree,
  hasRemote,
  fetchRemote,
  createBranch,
  pushToRemote,
} from '../utils/git.js';
import { PUBLIC_REMOTE, PRIVATE_REMOTE, SYNC_BRANCH_PREFIX } from '../constants.js';

interface SyncOptions {
  dryRun?: boolean;
}

export async function runSync(options?: SyncOptions): Promise<void> {
  if (!isCleanWorktree()) {
    throw new Error('Working tree must be clean before syncing');
  }

  if (!hasRemote(PUBLIC_REMOTE)) {
    throw new Error('Public remote not found. Add it with: git remote add public <url>');
  }

  if (options?.dryRun) {
    console.log('[dry-run] Would fetch public remote and create sync branch');
    return;
  }

  fetchRemote(PUBLIC_REMOTE);

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const syncBranch = `${SYNC_BRANCH_PREFIX}${timestamp}`;

  createBranch(syncBranch);

  execSync(`git merge ${PUBLIC_REMOTE}/main --no-edit`, {
    encoding: 'utf-8',
  });

  pushToRemote(PRIVATE_REMOTE, syncBranch);

  execSync(
    `gh pr create --title "Sync: public -> private" --body "Automated sync from public repository"`,
    { encoding: 'utf-8' }
  );
}
