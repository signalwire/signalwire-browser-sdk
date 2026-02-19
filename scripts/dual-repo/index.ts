import { runChangeset } from './commands/changeset.js';
import { validateChangesets } from './commands/validate.js';
import { runRelease } from './commands/release.js';
import { runPublish } from './commands/publish.js';
import { runSync } from './commands/sync.js';
import { runDevRelease } from './commands/dev-release.js';

const COMMANDS: Record<string, string> = {
  changeset: 'Create a changeset entry for the current feature branch',
  validate: 'Validate that PR has changeset files',
  release: 'Create a release (version bump, commit, tag)',
  publish: 'Publish sanitized code to public repository',
  sync: 'Sync changes from public repository back to private',
  'dev-release': 'Create a dev/canary release',
};

function printUsage(): void {
  console.log('Usage: sw-repo <command> [options]\n');
  console.log('Commands:');
  for (const [cmd, desc] of Object.entries(COMMANDS)) {
    console.log(`  ${cmd.padEnd(16)} ${desc}`);
  }
  console.log('\nOptions:');
  console.log('  --dry-run        Show what would be done without executing');
  console.log('  --skip-labels    Comma-separated PR labels (for validate)');
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const command = args[0];

  if (!command || command === '--help' || command === '-h') {
    printUsage();
    process.exit(command ? 0 : 1);
  }

  const dryRun = args.includes('--dry-run');
  const skipLabelsIndex = args.indexOf('--skip-labels');
  const skipLabels =
    skipLabelsIndex !== -1 && args[skipLabelsIndex + 1]
      ? args[skipLabelsIndex + 1].split(',')
      : undefined;

  try {
    switch (command) {
      case 'changeset':
        await runChangeset({ dryRun });
        break;
      case 'validate': {
        const result = validateChangesets({ skipLabels });
        if (!result.valid) {
          console.error('Validation failed: no changeset files found');
          process.exit(1);
        }
        if (result.skipped) {
          console.log('Changeset validation skipped (skip-changeset label found)');
        } else {
          console.log('Changeset validation passed');
        }
        break;
      }
      case 'release':
        await runRelease({ dryRun });
        break;
      case 'publish':
        await runPublish({ dryRun });
        break;
      case 'sync':
        await runSync({ dryRun });
        break;
      case 'dev-release':
        await runDevRelease({ dryRun });
        break;
      default:
        console.error(`Unknown command: ${command}`);
        printUsage();
        process.exit(1);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Error: ${message}`);
    process.exit(1);
  }
}

main();
