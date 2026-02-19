import { execSync } from 'node:child_process';
import { getCurrentBranch, isCleanWorktree, hasRemote } from '../utils/git.js';
import { runGitleaks } from '../utils/security.js';
import {
  readPrivateIgnorePatterns,
  removePrivateFiles,
  replaceGitignore,
  stripPreReleaseSuffix,
  transformAllPackageVersions,
  transformAllWorkspaceDependencies,
} from '../utils/sanitize.js';
import { PUBLIC_REMOTE } from '../constants.js';

interface PublishOptions {
  dryRun?: boolean;
}

export async function runPublish(options?: PublishOptions): Promise<void> {
  if (!isCleanWorktree()) {
    throw new Error('Working tree must be clean before publishing');
  }

  if (!runGitleaks()) {
    throw new Error('Security scan failed: potential secrets detected');
  }

  if (!hasRemote(PUBLIC_REMOTE)) {
    throw new Error(`Public remote "${PUBLIC_REMOTE}" not found`);
  }

  const patterns = readPrivateIgnorePatterns();

  if (options?.dryRun) {
    console.log('[dry-run] Would sanitize files and create PR on public repo');
    console.log(`[dry-run] Private patterns to remove: ${patterns.join(', ')}`);
    console.log('[dry-run] Would strip pre-release suffixes from package versions');
    return;
  }

  const tempDir = execSync('mktemp -d', { encoding: 'utf-8' }).trim();

  execSync(`git clone . ${tempDir}`, { encoding: 'utf-8' });

  // Sanitize: remove private files, replace .gitignore
  removePrivateFiles(tempDir, patterns);
  replaceGitignore(tempDir);

  // Strip RC/pre-release suffix from all package versions and dependency references
  transformAllPackageVersions(tempDir, stripPreReleaseSuffix);
  transformAllWorkspaceDependencies(tempDir, stripPreReleaseSuffix);

  const branch = getCurrentBranch();
  execSync(
    `gh pr create --repo ${PUBLIC_REMOTE} --title "Release: sync from private" --body "Automated sync from private repository" --head ${branch}`,
    { encoding: 'utf-8', cwd: tempDir }
  );
}
