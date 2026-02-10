import { existsSync, readdirSync } from 'node:fs';
import { CHANGESET_DIR } from '../constants.js';

interface ValidateOptions {
  skipLabels?: string[];
}

interface ValidateResult {
  valid: boolean;
  skipped?: boolean;
}

const SKIP_CHANGESET_LABEL = 'skip-changeset';

export function validateChangesets(options?: ValidateOptions): ValidateResult {
  if (options?.skipLabels?.includes(SKIP_CHANGESET_LABEL)) {
    return { valid: true, skipped: true };
  }

  if (!existsSync(CHANGESET_DIR)) {
    return { valid: false };
  }

  const files = readdirSync(CHANGESET_DIR) as unknown as string[];
  const changesetFiles = files.filter(
    (f) => f.endsWith('.md') && f !== 'README.md'
  );

  return { valid: changesetFiles.length > 0 };
}
