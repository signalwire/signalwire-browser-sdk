import { execSync } from 'node:child_process';

interface PublishOptions {
  tag?: string;
  dryRun?: boolean;
}

export function publishPackage(
  packagePath: string,
  options?: PublishOptions
): void {
  const flags: string[] = [];
  if (options?.tag) {
    flags.push(`--tag ${options.tag}`);
  }
  if (options?.dryRun) {
    flags.push('--dry-run');
  }
  const flagStr = flags.length > 0 ? ` ${flags.join(' ')}` : '';
  execSync(`npm publish${flagStr}`, {
    cwd: packagePath,
    encoding: 'utf-8',
  });
}

export function buildPackages(): void {
  execSync('npm run build', { stdio: 'inherit', encoding: 'utf-8' });
}

export function getWorkspacePackagePaths(): string[] {
  const output = String(
    execSync('npm ls --workspaces --parseable --depth=0', {
      encoding: 'utf-8',
    })
  ).trim();
  return output.split('\n').filter((p) => p.length > 0);
}
