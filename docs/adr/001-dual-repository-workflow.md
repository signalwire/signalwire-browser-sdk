# ADR-001: Dual Repository Workflow for Private Development and Public Release

## Status

Accepted

## Date

2026-02-09

## Context and Problem Statement

SignalWire develops the Browser SDK (`@signalwire/signalwire-js`, `@signalwire/web-components`) in a private GitHub repository and needs to publish releases to a public open-source repository. This creates several challenges:

1. **Security**: Internal tooling, SAT token generators, internal documentation, and development configurations must never leak to the public repository.
2. **Versioning**: Every public repository update represents a versioned release with a complete changelog.
3. **Bidirectional sync**: External developers may contribute PRs to the public repository, which need testing in the private environment before acceptance.
4. **Developer experience**: The workflow must minimize friction for daily development while enforcing security constraints.
5. **Automation**: Manual sync processes are error-prone and don't scale.

### Repository URLs

- **Private (development)**: `git@github.com:signalwire/browser-sdk.git` (origin)
- **Public (releases)**: A separate GitHub repository for open-source distribution

## Decision Drivers

- **Security first**: Zero tolerance for private content leaking to public
- **Changesets integration**: `@changesets/cli` is already in the project for version management
- **Existing tooling**: Husky, TypeScript, npm workspaces are already configured
- **CI/CD native**: GitHub Actions for automation on both repositories
- **Minimal developer friction**: Daily workflow should feel natural
- **Auditability**: Every release traceable, every sync verifiable

## Considered Options

### Option 1: Single Repository with Branch-Based Separation

Maintain `private/main` and `public/main` branches in a single repository. Use different `.gitignore` files per branch and sync via merge.

**Pros:**
- Single repository to manage
- Git-native branch merging
- Simpler CI/CD setup

**Cons:**
- Easy to accidentally push private branch to wrong remote
- Branch confusion and merge conflicts on `.gitignore`
- No true isolation between private and public content
- GitHub permissions apply to the entire repo, not per-branch

### Option 2: Dual Repositories with Automated Sync (Chosen)

Maintain separate private and public repositories. All development happens in the private repo. Releases are synced to the public repo via CI/CD automation, with security scanning and content sanitization.

**Pros:**
- True isolation between private and public content
- Independent GitHub permissions and branch protection
- Clear security boundary enforced by CI
- Familiar PR-based workflow for releases
- External contributions testable in isolation

**Cons:**
- More infrastructure to maintain (two repos, sync workflows)
- CLI tooling needed for developer convenience
- Bidirectional sync adds complexity

### Option 3: Git Submodules

Embed the public repository as a git submodule in the private repository.

**Pros:**
- Clear separation of code
- Public repo is independently clonable

**Cons:**
- Submodule complexity (notorious developer friction)
- Difficult to maintain monorepo structure across submodule boundary
- Shared packages (main, web-components) would need to exist in the submodule
- Breaking change for existing developer workflows

### Option 4: Repository Mirroring (GitLab-style)

Use push mirroring to automatically mirror protected branches to the public repo.

**Pros:**
- Near-zero maintenance once configured
- Real-time sync

**Cons:**
- No content sanitization step (mirrors everything)
- Requires GitLab or custom mirroring infrastructure
- Cannot selectively exclude files per-mirror
- No changelog/release management built in

## Decision Outcome

**Chosen: Option 2 - Dual Repositories with Automated Sync**

This option provides the strongest security guarantees while leveraging existing tooling. The added complexity of sync automation is mitigated by:
- A CLI tool (`sw-repo`) that wraps common operations
- GitHub Actions workflows that automate the release pipeline
- Husky hooks that prevent common mistakes locally

## Detailed Design

### Architecture Overview

```
Private Repo (signalwire/browser-sdk)
  |
  |-- Developer PRs with changesets
  |-- CI validates changesets, runs security scans
  |-- Merge to main -> dev npm release (0.0.0-dev.{timestamp} @dev tag)
  |-- Release PR (changeset version + RC suffix) -> merge triggers:
  |     |-- npm publish with RC versions (e.g., 1.2.0-rc.0 @rc tag)
  |     |-- GitHub Pre-Release (private, tagged v1.2.0-rc.0)
  |     |-- Sync to Public workflow:
  |           |-- Security scan (gitleaks)
  |           |-- Remove .gitignore-private files
  |           |-- Replace .gitignore with .gitignore-public
  |           |-- Strip RC suffix from package versions (1.2.0-rc.0 → 1.2.0)
  |           |-- Create PR on public repo
  |
Public Repo (signalwire/browser-sdk - public)
  |
  |-- Merge sync PR -> triggers:
  |     |-- GitHub Release (public, tagged v1.2.0)
  |     |-- npm publish with clean versions (1.2.0 @latest tag)
  |
  |-- External PR -> tested in private, then accepted in public
  |     |-- sync back to private repo
```

### Version Strategy

npm does not allow publishing the same version twice. Since both repositories need to publish packages, they use distinct version patterns:

| Repository | Version Format | npm Dist-Tag | Example |
|---|---|---|---|
| Private (release) | `{major}.{minor}.{patch}-rc.0` | `rc` | `1.2.0-rc.0` |
| Private (dev) | `0.0.0-dev.{timestamp}` | `dev` | `0.0.0-dev.20260209120000` |
| Public (release) | `{major}.{minor}.{patch}` | `latest` | `1.2.0` |

The flow is:
1. `npx changeset version` bumps packages to clean versions (e.g., `1.2.0`)
2. The release command applies the `-rc.0` suffix (e.g., `1.2.0-rc.0`)
3. Private CI publishes RC versions to npm with the `rc` tag
4. The sync-to-public workflow strips the `-rc.0` suffix before creating the PR
5. Public CI publishes clean versions to npm with the `latest` tag

This ensures end users always get clean semver versions via `npm install`, while internal consumers can opt into pre-release testing via `npm install @signalwire/signalwire-js@rc`.

### Changelog Management with Changesets

We use `@changesets/cli` (already installed) for changelog management:

1. **Changeset files**: Each PR includes a `.changeset/*.md` file describing the change type (major/minor/patch) and description.
2. **Version command**: `npx changeset version` consumes changeset files, updates `CHANGELOG.md`, and bumps `package.json` versions.
3. **Release PR**: A dedicated PR is created with the version bump and consolidated changelog.

### File Separation Strategy

Two configuration files control what goes to the public repo:

- **`.gitignore-private`**: Lists files/directories that exist in the private repo but must be removed before syncing to public. Entries include internal tooling (`scripts/issue-sat.js`), internal docs (`CLAUDE.md`, `specs/`, `claude-notes/`), and the private config itself.

- **`.gitignore-public`**: The `.gitignore` content used in the public repo. During sync, this replaces the private `.gitignore` (which may contain private-specific patterns).

### Security Layers

1. **Local (Husky hooks)**: Pre-commit runs linting; pre-push warns about remote targeting.
2. **CI (GitHub Actions)**: Every PR scanned with gitleaks; `.gitignore-private` leak detection.
3. **Release gate**: Security scan runs before and after content sanitization during sync-to-public.
4. **GitHub native**: Secret scanning and push protection enabled on both repositories.

### The Six Workflows

#### 1. Adding Changelog Assets to a PR

Developers run `npx changeset` (or `npx sw-repo changeset`) on their feature branch. This creates a `.changeset/{random-name}.md` file with:
- Package(s) affected
- Semver bump type (patch/minor/major)
- Human-readable description

The changeset file is committed with the PR.

#### 2. Validating PRs Have Changelog Assets

CI workflow (`validate-changeset.yml`) runs on every PR to main:
- Checks that at least one `.changeset/*.md` file (besides README) exists
- PRs with `skip-changeset` label bypass this check (for docs, CI-only changes)
- Blocks merge if no changeset found

#### 3. Creating a Release PR

When ready to release, run `npx sw-repo release`:
- Runs `npx changeset version` to consume all pending changesets
- Updates `CHANGELOG.md` with consolidated entries
- Bumps version in `package.json` files (clean versions, e.g., `1.2.0`)
- Applies `-rc.0` suffix to all package versions (e.g., `1.2.0-rc.0`)
- Creates a "Version Packages (1.2.0-rc.0)" commit
- Creates a git tag (e.g., `v1.2.0-rc.0`)

#### 4. Approving a Release PR

When the Release PR is merged to main:
- `release.yml` detects the version bump commit
- Publishes RC versions to npm with `rc` dist-tag (e.g., `1.2.0-rc.0`)
- Creates a GitHub Pre-Release on the private repo with the RC tag and changelog
- Triggers `sync-to-public.yml` workflow, passing the clean version (e.g., `1.2.0`)

The sync workflow:
- Checks out the tagged release
- Runs gitleaks security scan
- Removes all files listed in `.gitignore-private`
- Replaces `.gitignore` with `.gitignore-public` content
- Strips RC suffix from all package versions (e.g., `1.2.0-rc.0` becomes `1.2.0`)
- Runs security scan again (post-sanitization)
- Creates a PR on the public repository with clean versions

#### 5. Merging the Public PR

When the sync PR is merged on the public repo:
- Creates a GitHub Release on the public repo with a clean version tag (e.g., `v1.2.0`)
- Triggers `npm publish` for all packages with `latest` dist-tag (e.g., `1.2.0`)
- If there were external contributions on the public repo that diverged, a sync-back PR is created on the private repo

#### 6. Dev Releases on Private Main

After any merge to private main (that isn't a release commit):
- `dev-release.yml` builds all packages
- Publishes to npm with `dev` dist-tag
- Version format: `0.0.0-dev.{timestamp}`
- Allows internal testing of unreleased changes

### External Contribution Flow

1. External developer creates PR on public repo
2. Team member fetches the PR branch into the private repo for testing
3. Run full test suite in private environment
4. If approved: merge the PR on the public repo
5. Run `npx sw-repo sync` to pull public changes back to private
6. The sync creates a PR on the private repo for review

### CLI Tool (`sw-repo`)

A TypeScript CLI at `scripts/dual-repo/` provides developer-friendly commands:

| Command | Description |
|---------|-------------|
| `npx sw-repo changeset` | Create a changeset entry |
| `npx sw-repo validate` | Validate PR has changelog assets |
| `npx sw-repo release` | Create a release PR |
| `npx sw-repo publish` | Publish release to public repo |
| `npx sw-repo sync` | Sync public changes back to private |
| `npx sw-repo dev-release` | Publish dev/canary npm release |

All commands support `--dry-run` for safe preview. Each command validates preconditions (correct branch, clean worktree, required tools) before executing.

## Consequences

### Positive

- **Strong security boundary**: Private content cannot accidentally reach public repo; automated scanning at multiple stages.
- **Automated changelog**: Changesets ensure every release has a comprehensive, human-readable changelog.
- **Developer-friendly**: CLI tool and Husky hooks guide developers through the correct workflow.
- **Auditable releases**: Every public release is traceable to a specific private release PR.
- **External contribution support**: Clear process for accepting and testing community PRs.
- **Dev releases**: Internal consumers can test unreleased changes via `npm install @signalwire/signalwire-js@dev`.

### Negative

- **Infrastructure overhead**: Two repositories, multiple CI workflows, and sync scripts to maintain.
- **Sync latency**: Public releases are not instantaneous; they go through a PR review cycle.
- **Learning curve**: Developers need to understand the changeset workflow and CLI commands.

### Neutral

- **External contribution latency**: PRs from the community require an extra testing cycle in the private repo, adding review time but ensuring quality.
- **Changesets adoption**: Developers already work with changesets (tool is installed); this formalizes the requirement.

## References

- [Google Android AOSP model](https://source.android.com/) - Shifted to private-first development in March 2025, releasing stabilized code to AOSP quarterly.
- [Sentry Fair Source model](https://open.sentry.io/) - Private development with time-delayed open source release under FSL license.
- [GitLab Repository Mirroring](https://docs.gitlab.com/ee/user/project/repository/mirror/) - Push mirroring for automatic repo sync.
- [@changesets/cli documentation](https://github.com/changesets/changesets) - Version management and changelog generation.
- [gitleaks](https://github.com/gitleaks/gitleaks) - Secret scanning tool used in CI and local hooks.
- [Husky](https://typicode.github.io/husky/) - Git hooks management for JavaScript projects.
