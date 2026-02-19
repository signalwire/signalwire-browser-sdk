import { execSync } from 'node:child_process';

export function getCurrentBranch(): string {
  return execSync('git rev-parse --abbrev-ref HEAD', {
    encoding: 'utf-8',
  }).trim();
}

export function isCleanWorktree(): boolean {
  const status = execSync('git status --porcelain', {
    encoding: 'utf-8',
  }).trim();
  return status.length === 0;
}

export function getRemotes(): string[] {
  const output = execSync('git remote', { encoding: 'utf-8' }).trim();
  if (output.length === 0) {
    return [];
  }
  return output.split('\n').map((r) => r.trim());
}

export function hasRemote(name: string): boolean {
  return getRemotes().includes(name);
}

export function fetchRemote(remote: string): void {
  execSync(`git fetch ${remote}`, { encoding: 'utf-8' });
}

export function createBranch(name: string): void {
  execSync(`git checkout -b ${name}`, { encoding: 'utf-8' });
}

export function commitAll(message: string): void {
  execSync('git add -A', { encoding: 'utf-8' });
  execSync(`git commit -m "${message}"`, { encoding: 'utf-8' });
}

export function createTag(tag: string, message: string): void {
  execSync(`git tag -a ${tag} -m "${message}"`, { encoding: 'utf-8' });
}

export function pushToRemote(
  remote: string,
  branch: string,
  options?: { tags?: boolean }
): void {
  const tagsFlag = options?.tags ? ' --tags' : '';
  execSync(`git push ${remote} ${branch}${tagsFlag}`, {
    encoding: 'utf-8',
  });
}
