# Dual Repository Workflow Guide

## Overview

The SignalWire Browser SDK uses a **dual repository** model to separate private development from public open-source distribution:

| Repository | Visibility | Purpose |
|---|---|---|
| `signalwire/browser-sdk` (origin) | **Private** | All development, CI/CD, internal tooling |
| `signalwire/signalwire-browser-sdk` | **Public** | Open-source releases, community contributions |

All day-to-day development happens in the **private** repository. When a release is ready, an automated pipeline sanitizes the code (removing internal files and secrets), creates a PR on the public repository, and publishes packages to npm.

This separation ensures internal tooling, credentials, and documentation never leak to the public repository, while still enabling open-source collaboration and transparent releases.

> For the architectural decision behind this approach, see [ADR-001: Dual Repository Workflow](./adr/001-dual-repository-workflow.md).

---

## Prerequisites

Before working with the dual repository workflow, ensure you have:

- **GitHub CLI** (`gh`) installed and authenticated: [cli.github.com](https://cli.github.com/)
- **Node.js** (v20+) and **npm**
- **gitleaks** installed for local security scanning: [gitleaks.io](https://github.com/gitleaks/gitleaks)
- **Access** to both the private and public GitHub repositories
- **npm publish permissions** (for release maintainers only)

### Setting Up the Public Remote

If you need to interact with the public repository directly (e.g., for syncing), add it as a git remote:

```bash
git remote add public git@github.com:signalwire/signalwire-browser-sdk.git
```

---

## Workflow 1: Adding Changelog Assets to a PR

Every PR that changes user-facing behavior **must** include a changeset file describing the change. Changesets are consumed during the release process to generate changelogs and version bumps automatically.

### Steps

1. **Create your feature branch** and make your changes:

   ```bash
   git checkout -b feat/video-layouts
   # ... make changes ...
   ```

2. **Run the changeset command** to generate a changeset file:

   ```bash
   npx changeset
   # or using the CLI tool:
   npx sw-repo changeset
   ```

3. **Select affected packages** when prompted. Choose from:
   - `@signalwire/signalwire-js` (core library)
   - `@signalwire/web-components` (UI components)

4. **Choose the bump type** based on your change:
   - **patch** - Bug fixes, small improvements (backward-compatible)
   - **minor** - New features (backward-compatible)
   - **major** - Breaking changes

5. **Write a description** of the change. This text appears in the CHANGELOG.

6. **Commit the generated changeset file** with your PR:

   ```bash
   git add .changeset/
   git commit -m "feat: add video room layout support"
   ```

### Example Changeset File

Running `npx changeset` creates a file like `.changeset/funny-dogs-run.md`:

```markdown
---
"@signalwire/signalwire-js": minor
---

Added support for video room layouts
```

For changes affecting multiple packages:

```markdown
---
"@signalwire/signalwire-js": minor
"@signalwire/web-components": patch
---

Added layout selection API and updated the call media component to render layouts
```

### Tips

- The Husky `pre-commit` hook will remind you if you haven't added a changeset on a feature branch.
- You can create multiple changeset files per PR if it contains distinct changes.
- The changeset command **must** be run from a feature branch, not `main`.

---

## Workflow 2: Approving a PR in the Private Repo

When a PR is opened against `main` in the private repository, CI automatically runs several checks to ensure quality and security.

### Automated CI Checks

| Workflow | File | What It Does |
|---|---|---|
| **Validate Changeset** | `validate-changeset.yml` | Ensures at least one `.changeset/*.md` file exists in the PR |
| **Security Scan** | `security-scan.yml` | Runs gitleaks for secret detection (SAT tokens, API tokens) |

### Changeset Validation

- The PR **cannot** be merged without a passing changeset check.
- If the PR is docs-only, CI-only, or otherwise doesn't need a changeset, add the **`skip-changeset`** label to the PR.
- To validate locally before pushing:

  ```bash
  npx sw-repo validate
  ```

### Security Scan

The security scan uses [gitleaks](https://github.com/gitleaks/gitleaks) with the project's `.gitleaks.toml` configuration to scan for potential secrets (SAT tokens, API tokens with `PT` prefix, etc.). Private content protection is handled separately by the `sync-to-public.yml` workflow, which strips all `.gitignore-private` entries before creating the public PR.

### Review and Merge

1. Review the code changes as normal.
2. Ensure all CI checks pass (changeset validation, security scan, tests).
3. Merge the PR to `main`.

### What Happens After Merge

When a non-release PR is merged to `main`, the **dev-release** pipeline (`dev-release.yml`) triggers automatically. This publishes a dev snapshot to npm so internal consumers can test unreleased changes immediately. See [Workflow 6: Dev Releases](#workflow-6-dev-releases) for details.

---

## Workflow 3: Creating a Release PR

When it's time to cut a release, a Release PR is created that consumes all pending changesets and bumps package versions.

### Steps

1. **Ensure `main` is up to date** and the working tree is clean:

   ```bash
   git checkout main
   git pull origin main
   ```

2. **Run the release command**:

   ```bash
   npx sw-repo release
   ```

   This command:
   - Validates you are on the `main` branch with a clean worktree
   - Runs `npx changeset version` to consume all pending `.changeset/*.md` files
   - Updates `CHANGELOG.md` in affected packages with consolidated entries
   - Bumps the `version` field in all affected `package.json` files
   - Applies the `-rc.0` suffix to all package versions (e.g., `1.2.0` becomes `1.2.0-rc.0`)
   - Creates a "Version Packages" commit
   - Creates a git tag (e.g., `v1.2.0-rc.0`)

   > **Why RC versions?** The private repo publishes to npm with the `rc` tag, reserving clean versions (e.g., `1.2.0`) for the public repo's `@latest` tag. This prevents version conflicts since npm rejects duplicate versions.

3. **Preview first** with a dry run:

   ```bash
   npx sw-repo release --dry-run
   ```

4. **Push the release branch** and open a PR for review:

   ```bash
   git push origin main --tags
   ```

### What to Review

- Verify the version bumps are correct (patch, minor, major).
- Check the consolidated CHANGELOG entries accurately describe the release.
- Confirm no unintended changes were included.

---

## Workflow 4: Approving a Release PR

When the Release PR (containing the "Version Packages" commit) is merged to `main`, the automated release pipeline kicks in.

### What Happens Automatically

```
Merge Release PR to main
  |
  v
release.yml detects "Version Packages" commit
  |
  v
Build all packages
  |
  v
Publish to npm with RC tag via `npx changeset publish --tag rc`
  (e.g., @signalwire/signalwire-js@1.2.0-rc.0 tagged as "rc")
  |
  v
Create git tag (e.g., v1.2.0-rc.0)
  |
  v
Create GitHub Pre-Release on private repo with changelog
  |
  v
Trigger sync-to-public.yml (passing clean_version, e.g., "1.2.0")
```

> **Important:** The private repo publishes RC versions (e.g., `1.2.0-rc.0`) with the `rc` npm dist-tag. These are **not** installed by default when users run `npm install`. Only the public repo publishes clean versions with the `@latest` tag.

### Installing RC Releases

Internal consumers who want to test the RC before the public release can install:

```bash
npm install @signalwire/signalwire-js@rc
npm install @signalwire/web-components@rc
```

### Sync to Public Workflow

The `sync-to-public.yml` workflow performs these steps:

1. **Checkout** the tagged release commit.
2. **Pre-sanitization security scan** - Runs gitleaks on the full codebase.
3. **Remove private content** - Deletes all files/directories listed in `.gitignore-private`:
   - `scripts/issue-sat.js` (internal token generator)
   - `repos_setup.md` (internal setup docs)
   - `specs/`, `claude-notes/` (internal documentation)
   - `.claude/`, `CLAUDE.md` (Claude Code configuration)
   - `.gitignore-private` itself
   - `*.local/`, `local-sat.ts` (local development artifacts)
4. **Replace `.gitignore`** - Copies `.gitignore-public` to `.gitignore` and removes `.gitignore-public`.
5. **Strip RC suffix from package versions** - Transforms all `package.json` files (root + workspaces) to remove the `-rc.0` suffix (e.g., `1.2.0-rc.0` becomes `1.2.0`).
6. **Post-sanitization security scan** - Runs gitleaks again on the sanitized codebase (without git history).
7. **Create sync PR** on the public repository (`signalwire/signalwire-browser-sdk`) with a branch named `sync/v{clean_version}`.

### Review the Public PR

The sync PR on the public repo includes a checklist:

- [ ] No sensitive files included
- [ ] All internal references removed
- [ ] Package versions are clean (no `-rc.0` suffix)
- [ ] Security scans passed (pre and post sanitization)

Review the PR to verify sanitization was complete, then merge.

---

## Workflow 5: Merging PR in the Public Repo

When the sync PR is merged on the public repository, the public release pipeline runs. This is the **only** place where official `@latest` npm versions are published.

### What Happens Automatically

1. **GitHub Release** is created on the public repository with a clean version tag (e.g., `v1.2.0`).
2. **npm publish** is triggered for all packages with the `latest` dist-tag. Since the sync workflow already stripped the RC suffix, package versions are clean (e.g., `1.2.0`).
3. The release is now publicly available for anyone to install:

   ```bash
   npm install @signalwire/signalwire-js
   npm install @signalwire/web-components
   ```

### Version Flow Summary

| Stage | Version | npm Tag | Repository |
|---|---|---|---|
| Private release | `1.2.0-rc.0` | `rc` | Private |
| Sync PR (after stripping) | `1.2.0` | - | Public (PR) |
| Public merge | `1.2.0` | `latest` | Public |
| Dev snapshot | `0.0.0-dev.{ts}` | `dev` | Private |

### Handling External Contributions

External developers can contribute to the public repo. When this happens:

#### Accepting an External PR

1. **External developer** creates a PR on the public repository.
2. **Team member** reviews the PR on GitHub for initial feedback.
3. **Fetch the PR branch** into the private repo for testing:

   ```bash
   # Ensure the public remote is configured
   git remote add public git@github.com:signalwire/signalwire-browser-sdk.git

   # Fetch the PR
   git fetch public pull/<PR_NUMBER>/head:external-pr-<PR_NUMBER>
   git checkout external-pr-<PR_NUMBER>
   ```

4. **Run the full test suite** in the private environment:

   ```bash
   npm test
   npm run test:integration
   npm run lint
   npm run type-check
   ```

5. **If tests pass**: Merge the PR on the public repository.
6. **If tests fail**: Request changes on the public PR with details.

#### Syncing External Changes Back to Private

After merging an external contribution on the public repo, sync it back:

```bash
npx sw-repo sync
```

This command:
- Fetches the public remote's `main` branch
- Creates a `sync-public/{timestamp}` branch
- Merges `public/main` into the branch
- Pushes the branch to the private remote (`origin`)
- Opens a PR titled "Sync: public -> private" for review

---

## Workflow 6: Dev Releases

After any merge to `main` that is **not** a release commit, a dev snapshot is automatically published to npm.

### What Happens Automatically

The `dev-release.yml` workflow triggers on every push to `main`:

1. **Checks** if the commit is a "Version Packages" release commit. If so, skips (the release workflow handles it instead).
2. **Builds** all packages.
3. **Creates a snapshot version** using `npx changeset version --snapshot dev`.
4. **Publishes** to npm with the `dev` dist-tag: `npx changeset publish --tag dev --no-git-tag`.

### Version Format

Dev releases use the format: `0.0.0-dev-{timestamp}`

### Installing Dev Releases

To test unreleased changes from `main`:

```bash
npm install @signalwire/signalwire-js@dev
npm install @signalwire/web-components@dev
```

### Running Locally

You can also trigger a dev release manually:

```bash
npx sw-repo dev-release
# Preview first:
npx sw-repo dev-release --dry-run
```

> The dev-release command must be run from the `main` branch.

---

## Diagrams

### Release Flow (Private to Public)

```mermaid
flowchart TD
    A[Developer PR with changeset] --> B[CI validates changeset]
    B --> C[PR review & merge to main]
    C --> D{Is release PR?}
    D -->|No| E[Dev release to npm @dev]
    D -->|Yes| F["Build & publish RC to npm @rc (e.g., 1.2.0-rc.0)"]
    F --> G["Create GitHub Pre-Release + RC Tag (v1.2.0-rc.0)"]
    G --> H[Sync to Public workflow]
    H --> I[Pre-sanitization security scan]
    I --> J[Remove private files]
    J --> K[Replace .gitignore]
    K --> K2["Strip RC suffix (1.2.0-rc.0 → 1.2.0)"]
    K2 --> L[Post-sanitization security scan]
    L --> M[Create PR on public repo]
    M --> N[Review & merge public PR]
    N --> O["Publish to npm @latest (e.g., 1.2.0)"]
    O --> P[GitHub Release on public repo]
```

### External Contribution Flow

```mermaid
flowchart TD
    A[External PR on public repo] --> B[Team member reviews on GitHub]
    B --> C[Fetch PR branch to private repo]
    C --> D[Run full test suite]
    D --> E{Tests pass?}
    E -->|No| F[Request changes on public PR]
    F --> A
    E -->|Yes| G[Merge PR on public repo]
    G --> H[Run sw-repo sync]
    H --> I[Create sync PR on private repo]
    I --> J[Review & merge sync PR]
```

### Changeset Lifecycle

```mermaid
flowchart LR
    A[npx changeset] --> B[.changeset/*.md created]
    B --> C[Committed with PR]
    C --> D[PR merged to main]
    D --> E[npx changeset version]
    E --> F[CHANGELOG.md updated]
    E --> G[package.json bumped]
    E --> H[.changeset files consumed]
    F --> I[Release PR]
    G --> I
    H --> I
```

---

## CLI Reference

The `sw-repo` CLI tool (`scripts/dual-repo/`) wraps common operations with built-in validation and safety checks.

| Command | Description | Required Branch | Example |
|---|---|---|---|
| `npx sw-repo changeset` | Create a changeset entry for the current changes | Any (not `main`) | `npx sw-repo changeset` |
| `npx sw-repo validate` | Validate that changesets exist | Any | `npx sw-repo validate` |
| `npx sw-repo release` | Consume changesets, bump to RC versions, tag | `main` | `npx sw-repo release --dry-run` |
| `npx sw-repo publish` | Sanitize, strip RC suffix, push to public repo | Any | `npx sw-repo publish --dry-run` |
| `npx sw-repo sync` | Sync public repo changes back to private | Any (clean worktree) | `npx sw-repo sync` |
| `npx sw-repo dev-release` | Publish dev/canary snapshot to npm | `main` | `npx sw-repo dev-release --dry-run` |

### Global Options

| Option | Description |
|---|---|
| `--dry-run` | Show what would be done without executing |
| `--skip-labels <labels>` | Comma-separated PR labels (for `validate` command) |
| `--help`, `-h` | Print usage information |

### Precondition Checks

Each command validates preconditions before executing:

- **`changeset`** - Must be on a feature branch (not `main`).
- **`validate`** - Checks `.changeset/` directory for `.md` files (excluding `README.md`).
- **`release`** - Must be on `main` with a clean worktree.
- **`publish`** - Must have a clean worktree, passing gitleaks scan, and `public` remote configured.
- **`sync`** - Must have a clean worktree and `public` remote configured.
- **`dev-release`** - Must be on `main`.

---

## Security

### `.gitignore-private`

This file lists all files and directories that **must be removed** before code is synced to the public repository. It acts as the primary security boundary between repositories.

**Current entries:**

| Category | Patterns |
|---|---|
| Internal tooling | `scripts/issue-sat.js`, `scripts/dual-repo/` |
| Internal documentation | `repos_setup.md`, `specs/`, `claude-notes/`, `docs/dual-repo-workflow.md`, `docs/dual-repo-setup-guide.md`, `docs/adr/` |
| Claude Code configuration | `.claude/`, `CLAUDE.md` |
| Private repo config | `.gitignore-private`, `.gitignore-public`, `.gitleaks.toml` |
| Local development | `*.local/`, `local-sat.ts` |
| Private CI/CD workflows | `.github/workflows/release.yml`, `sync-to-public.yml`, `dev-release.yml`, `validate-changeset.yml`, `security-scan.yml`, `.github/CODEOWNERS` |

> The canonical source is the `.gitignore-private` file itself. This table may be outdated.

**Maintaining `.gitignore-private`:**

- Add new entries whenever you create files that contain internal-only content.
- Use the same pattern format as `.gitignore` (directories end with `/`, glob patterns supported).
- Test sanitization locally with `npx sw-repo publish --dry-run` to see which files would be removed.

### `.gitignore-public`

This file replaces the private `.gitignore` during the sync to public. It contains standard patterns for a Node.js/TypeScript project (dependencies, build artifacts, environment files, editor configs) without any private-specific patterns.

### Gitleaks Scanning

[Gitleaks](https://github.com/gitleaks/gitleaks) scans for secrets at multiple stages:

| Stage | When | Configuration |
|---|---|---|
| **Local pre-push hook** | Every `git push` (if gitleaks is installed) | `.gitleaks.toml` |
| **CI on every PR** | `security-scan.yml` workflow | `.gitleaks.toml` + gitleaks-action |
| **Pre-sanitization** | Before removing private files during sync | `.gitleaks.toml` |
| **Post-sanitization** | After removing private files, before creating public PR | `.gitleaks.toml` (no-git mode) |

**Custom rules** in `.gitleaks.toml`:

- `signalwire-sat-token` - Detects JWT-format SAT tokens (`eyJ...`)
- `signalwire-api-token` - Detects API tokens with `PT` prefix (`PT` + 40+ hex chars)
- **Allowlist** - Test files (`*.test.ts`, `*.spec.ts`), example files, and test fixtures are excluded from scanning

### What to Do If a Private File Is Accidentally Committed

1. **Do not panic.** The CI security scan should catch this before merge.
2. **Remove the file** from git tracking:

   ```bash
   git rm --cached <file>
   git commit -m "chore: remove accidentally committed private file"
   ```

3. **Add the pattern** to `.gitignore-private` if it's not already listed.
4. **If the file was already merged to `main`**, the sync-to-public workflow will still remove it before it reaches the public repo (since `.gitignore-private` is read during sanitization).
5. **If the file contains secrets** (tokens, keys), rotate those secrets immediately regardless of whether they reached the public repo.

### Husky Hooks

| Hook | File | What It Does |
|---|---|---|
| **pre-commit** | `.husky/pre-commit` | Runs lint-staged (or `npm run lint`). Reminds you to add a changeset on feature branches. |
| **pre-push** | `.husky/pre-push` | Warns if branch naming suggests wrong remote target. Runs gitleaks scan (if installed). |

**Pre-push branch protection rules:**

- Branches named `private/*` or `internal/*` are blocked from pushing to any remote other than `origin` or `private`.
- Branches named `public/*` are blocked from pushing to any remote other than `public`.
- Override with `--no-verify` if you know what you're doing.

---

## Troubleshooting

### "Changeset validation failed"

**Symptom:** CI reports "No changeset found" and blocks your PR.

**Solution:**

1. Run `npx changeset` on your feature branch.
2. Select the affected packages and describe the change.
3. Commit the generated `.changeset/*.md` file.
4. Push the update to your PR.

If the PR does not need a changeset (docs-only, CI-only):
- Add the `skip-changeset` label to the PR on GitHub.

Verify locally before pushing:

```bash
npx sw-repo validate
```

---

### "Security scan detected issues"

**Symptom:** The gitleaks CI job or pre-push hook fails with secret detection.

**Solution:**

1. Check the gitleaks output for the specific file and line number.
2. Remove or redact the secret from the codebase.
3. If the flagged content is a **false positive** (e.g., a test fixture, example UUID), add it to the allowlist in `.gitleaks.toml`:

   ```toml
   [allowlist]
   paths = [
     '''\.test\.ts$''',
     '''\.spec\.ts$''',
     '''\.example$''',
     '''test/fixtures/''',
   ]
   ```

4. If a real secret was committed, **rotate the secret immediately** and remove it from the code.

---

### "Sync conflict"

**Symptom:** `npx sw-repo sync` fails with a merge conflict when merging `public/main` into the private repo.

**Solution:**

1. The sync creates a branch (`sync-public/{timestamp}`). Resolve conflicts manually:

   ```bash
   # After the conflict occurs, you'll be on the sync branch
   git status  # See conflicting files
   # Resolve conflicts in each file
   git add <resolved-files>
   git commit
   ```

2. Push the resolved sync branch and create the PR manually:

   ```bash
   git push origin sync-public/<timestamp>
   gh pr create --title "Sync: public -> private" --body "Manual sync with conflict resolution"
   ```

3. If the conflict is complex, coordinate with the team member who merged the external contribution.

---

### "Dev release failed"

**Symptom:** The `dev-release.yml` workflow fails after a merge to `main`.

**Common causes:**

1. **Build failure** - A test or type-check error was merged. Fix the issue on `main` with a follow-up PR.
2. **npm authentication** - The `NPM_TOKEN` secret may have expired. A repository admin needs to update it in GitHub Settings > Secrets.
3. **Changeset snapshot error** - If `npx changeset version --snapshot dev` fails, ensure there are no corrupted changeset files in `.changeset/`.
4. **Concurrent release** - If a release commit and a regular commit hit `main` close together, the dev-release may be skipped (by design) for the release commit. The next non-release merge will trigger it.

---

### "Release must be run from main branch"

**Symptom:** `npx sw-repo release` fails with this error.

**Solution:**

```bash
git checkout main
git pull origin main
npx sw-repo release
```

---

### "Public remote not found"

**Symptom:** `npx sw-repo publish` or `npx sw-repo sync` fails because the `public` remote is not configured.

**Solution:**

```bash
git remote add public git@github.com:signalwire/signalwire-browser-sdk.git
```

Verify remotes:

```bash
git remote -v
```
