import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as fs from 'node:fs';

vi.mock('node:fs', () => ({
  existsSync: vi.fn(),
  readdirSync: vi.fn(),
}));

const mockedExistsSync = vi.mocked(fs.existsSync);
const mockedReaddirSync = vi.mocked(fs.readdirSync);

let validate: typeof import('../commands/validate.js');

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  validate = await import('../commands/validate.js');
});

describe('validate command', () => {
  it('returns success when changeset files exist', () => {
    mockedExistsSync.mockReturnValue(true);
    mockedReaddirSync.mockReturnValue([
      'README.md' as unknown as fs.Dirent,
      'cool-feature.md' as unknown as fs.Dirent,
    ]);
    const result = validate.validateChangesets();
    expect(result.valid).toBe(true);
  });

  it('returns failure when no changeset files exist (only README)', () => {
    mockedExistsSync.mockReturnValue(true);
    mockedReaddirSync.mockReturnValue([
      'README.md' as unknown as fs.Dirent,
    ]);
    const result = validate.validateChangesets();
    expect(result.valid).toBe(false);
  });

  it('returns failure when .changeset directory does not exist', () => {
    mockedExistsSync.mockReturnValue(false);
    const result = validate.validateChangesets();
    expect(result.valid).toBe(false);
  });

  it('returns success when skip labels contain skip-changeset', () => {
    mockedExistsSync.mockReturnValue(true);
    mockedReaddirSync.mockReturnValue([
      'README.md' as unknown as fs.Dirent,
    ]);
    const result = validate.validateChangesets({
      skipLabels: ['skip-changeset'],
    });
    expect(result.valid).toBe(true);
    expect(result.skipped).toBe(true);
  });

  it('does not skip when labels do not include skip-changeset', () => {
    mockedExistsSync.mockReturnValue(true);
    mockedReaddirSync.mockReturnValue([
      'README.md' as unknown as fs.Dirent,
    ]);
    const result = validate.validateChangesets({
      skipLabels: ['bug', 'enhancement'],
    });
    expect(result.valid).toBe(false);
  });
});
