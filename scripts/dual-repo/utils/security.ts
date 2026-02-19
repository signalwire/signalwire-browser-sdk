import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { GITIGNORE_PRIVATE } from '../constants.js';

export function runGitleaks(sourceDir?: string): boolean {
  const source = sourceDir ?? '.';
  try {
    execSync(`gitleaks detect --source ${source} --no-banner`, {
      encoding: 'utf-8',
    });
    return true;
  } catch {
    return false;
  }
}

export function checkPrivateFileLeak(files: string[]): string[] {
  const content = readFileSync(GITIGNORE_PRIVATE, 'utf-8');
  const patterns = content
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));

  const leaked: string[] = [];
  for (const file of files) {
    for (const pattern of patterns) {
      const cleanPattern = pattern.endsWith('/') ? pattern.slice(0, -1) : pattern;
      if (file === cleanPattern || file.startsWith(`${cleanPattern}/`)) {
        leaked.push(file);
        break;
      }
    }
  }
  return leaked;
}
