# Dual Repository Setup Guide

Step-by-step guide to configure both the private and public repositories to enable all dual-repo workflows.

> For workflow documentation, see [dual-repo-workflow.md](./dual-repo-workflow.md).
> For the architecture decision record, see [ADR-001](./adr/001-dual-repository-workflow.md).

---

## Review Summary

### Files Created/Modified

| File                                       | Type     | Purpose                                              |
| ------------------------------------------ | -------- | ---------------------------------------------------- |
| `.github/workflows/release.yml`            | New      | RC publish + GitHub pre-release + sync trigger       |
| `.github/workflows/sync-to-public.yml`     | New      | Sanitize code, strip RC, create PR on public repo    |
| `.github/workflows/dev-release.yml`        | New      | Snapshot releases on non-release merges              |
| `.github/workflows/validate-changeset.yml` | New      | Block PRs without changesets                         |
| `.github/workflows/security-scan.yml`      | New      | Gitleaks secret detection on PRs                     |
| `.github/CODEOWNERS`                       | New      | PR review ownership rules                            |
| `.gitignore-private`                       | New      | Files to strip during public sync                    |
| `.gitignore-public`                        | New      | Replaces `.gitignore` in public repo                 |
| `.gitleaks.toml`                           | New      | Secret detection rules (SAT tokens, project keys)    |
| `.husky/pre-commit`                        | New      | Lint + changeset reminder                            |
| `.husky/pre-push`                          | New      | Branch/remote guard + gitleaks scan                  |
| `scripts/dual-repo/**`                     | New      | `sw-repo` CLI tool (22 files, 67 tests)              |
| `docs/dual-repo-workflow.md`               | New      | Full workflow guide with diagrams                    |
| `docs/adr/001-dual-repository-workflow.md` | New      | Architecture decision record                         |
| `package.json`                             | Modified | Added `prepare`, `sw-repo`, `test:dual-repo` scripts |

### Issues Found During Review

| Severity     | Issue                                                                                                     | Action Needed                                                                       |
| ------------ | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| **CRITICAL** | `.changeset/` directory and `config.json` don't exist                                                     | Must initialize before any workflow works                                           |
| **CRITICAL** | `tsx` and `vitest` missing from root `devDependencies`                                                    | Must install for CLI and tests to run                                               |
| **HIGH**     | `.gitignore-private` is incomplete - missing `scripts/dual-repo/`, private workflows, `.gitignore-public` | Must add before first sync                                                          |
| **HIGH**     | `release.yml` dispatches sync via `workflow_dispatch` but uses `PUBLIC_REPO_PAT` as `github-token`        | PAT needs `actions:write` on private repo, or switch to `GITHUB_TOKEN` for dispatch |
| **HIGH**     | Public repo has no release workflow yet                                                                   | Must create before Workflow 5 works                                                 |
| **MEDIUM**   | `gitleaks` UUID rule is very broad - will flag all UUIDs                                                  | Will need allowlist tuning                                                          |
| **MEDIUM**   | `lint-staged` referenced in pre-commit but not installed                                                  | Falls back to `npm run lint` (works, just noisy)                                    |

---

## Phase 1: Private Repository Prerequisites

### Step 1: Initialize Changesets

```bash
npx changeset init
```

Then edit `.changeset/config.json`:

```json
{
  "$schema": "https://github.com/changesets/changesets/blob/main/packages/config/schema.json",
  "changelog": "@changesets/cli/changelog",
  "commit": false,
  "fixed": [],
  "linked": [],
  "access": "public",
  "baseBranch": "main",
  "updateInternalDependencies": "patch",
  "ignore": ["@signalwire/kitchen-sink-js"]
}
```

### Step 2: Install Missing Dependencies

```bash
npm install --save-dev tsx vitest
```

### Step 3: Complete `.gitignore-private`

Add the private-only tooling and workflows that should NOT sync to public:

```
# Internal CI/CD (private-specific workflows)
scripts/dual-repo/
.github/workflows/release.yml
.github/workflows/sync-to-public.yml
.github/workflows/dev-release.yml
.github/workflows/validate-changeset.yml
.github/workflows/security-scan.yml
.github/CODEOWNERS
.gitignore-public
.gitleaks.toml
```

> **Decision point:** You may want to keep some of these in the public repo (e.g., `.gitleaks.toml`, `validate-changeset.yml`). Decide which workflows apply to both repos vs. private-only.

### Step 4: Initialize Husky

```bash
npx husky init
```

The `prepare` script (`"prepare": "husky"`) is already in `package.json`, so `npm install` will set up hooks automatically. Verify the hooks are executable:

```bash
chmod +x .husky/pre-commit .husky/pre-push
```

### Step 5: Create the `skip-changeset` Label

Go to **GitHub > signalwire/browser-sdk > Settings > Labels** and create:

| Label            | Color     | Description                           |
| ---------------- | --------- | ------------------------------------- |
| `skip-changeset` | `#e4e669` | Skip changeset validation for this PR |

### Step 6: Create the GitHub Teams (for CODEOWNERS)

In your GitHub organization settings, ensure these teams exist:

- `@signalwire/browser-sdk-team`
- `@signalwire/devops-team`

Or edit `.github/CODEOWNERS` to use individual GitHub usernames instead.

---

## Phase 2: GitHub Secrets (Private Repository)

Go to **GitHub > signalwire/browser-sdk > Settings > Secrets and variables > Actions**

| Secret Name       | Value                                                               | Used By                             |
| ----------------- | ------------------------------------------------------------------- | ----------------------------------- |
| `NPM_TOKEN`       | npm access token with publish permission for `@signalwire` scope    | `release.yml`, `dev-release.yml`    |
| `PUBLIC_REPO_PAT` | GitHub PAT (Fine-grained or Classic) with access to the public repo | `release.yml`, `sync-to-public.yml` |

### Creating the `NPM_TOKEN`

1. Go to [npmjs.com > Access Tokens](https://www.npmjs.com/settings/~/tokens)
2. Generate a new **Granular Access Token**
3. Permissions: **Read and write** for packages in the `@signalwire` scope
4. Copy the token and add it as `NPM_TOKEN` secret

### Creating the `PUBLIC_REPO_PAT`

1. Go to **GitHub > Settings > Developer settings > Personal access tokens > Fine-grained tokens**
2. Create a token for the **signalwire** organization
3. Repository access: Select `signalwire/signalwire-browser-sdk` AND `signalwire/browser-sdk`
4. Required permissions:

| Permission        | Access         | Why                                                    |
| ----------------- | -------------- | ------------------------------------------------------ |
| **Contents**      | Read and write | Push sync branches to public repo                      |
| **Pull requests** | Read and write | Create PRs on public repo                              |
| **Actions**       | Read and write | Dispatch `sync-to-public.yml` workflow on private repo |

5. Copy the token and add it as `PUBLIC_REPO_PAT` secret

---

## Phase 3: Branch Protection Rules (Private Repository)

Go to **GitHub > signalwire/browser-sdk > Settings > Branches > Add branch protection rule**

**Rule for `main`:**

| Setting                                    | Value                                    |
| ------------------------------------------ | ---------------------------------------- |
| Branch name pattern                        | `main`                                   |
| Require a pull request before merging      | Yes                                      |
| Required approvals                         | 1 (or your team preference)              |
| Require status checks to pass              | Yes                                      |
| Required status checks                     | `Require changeset`, `Secret detection`  |
| Require branches to be up to date          | Yes                                      |
| Block force pushes                         | Yes                                      |
| Restrict who can push to matching branches | Only bot accounts for release automation |

---

## Phase 4: Create the Public Repository

### Step 1: Create the Repository

```bash
gh repo create signalwire/signalwire-browser-sdk \
  --public \
  --description "SignalWire Browser SDK" \
  --confirm
```

Or create it via the GitHub web UI.

### Step 2: Add the `public` Git Remote Locally

```bash
git remote add public git@github.com:signalwire/signalwire-browser-sdk.git
```

Verify:

```bash
git remote -v
# origin    git@github.com:signalwire/browser-sdk.git (fetch)
# origin    git@github.com:signalwire/browser-sdk.git (push)
# public    git@github.com:signalwire/signalwire-browser-sdk.git (fetch)
# public    git@github.com:signalwire/signalwire-browser-sdk.git (push)
```

### Step 3: GitHub Secrets (Public Repository)

Go to **GitHub > signalwire/signalwire-browser-sdk > Settings > Secrets and variables > Actions**

| Secret Name | Value                                                      | Used By                        |
| ----------- | ---------------------------------------------------------- | ------------------------------ |
| `NPM_TOKEN` | Same npm token (or a separate one) with publish permission | Public repo's release workflow |

### Step 4: Create the Public Release Workflow

The public repo needs its own workflow that triggers when a sync PR is merged and publishes to npm with `@latest`. Create this file **in the public repository**:

**`.github/workflows/release.yml`** (public repo):

```yaml
name: Release

on:
  pull_request:
    types: [closed]
    branches: [main]

jobs:
  release:
    name: Publish to npm
    runs-on: ubuntu-latest
    if: github.event.pull_request.merged == true && startsWith(github.event.pull_request.head.ref, 'sync/')
    permissions:
      contents: write

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: npm
          registry-url: https://registry.npmjs.org

      - name: Install dependencies
        run: npm ci

      - name: Build packages
        run: npm run build

      - name: Extract version
        id: version
        run: |
          VERSION=$(node -e "console.log(require('./packages/main/package.json').version)")
          echo "version=${VERSION}" >> "$GITHUB_OUTPUT"
          echo "tag=v${VERSION}" >> "$GITHUB_OUTPUT"

      - name: Publish to npm
        run: |
          # Publish each workspace package
          for pkg in packages/*/package.json; do
            dir=$(dirname "$pkg")
            if [ -f "$dir/package.json" ]; then
              cd "$dir"
              npm publish --access public || echo "Skipping $(basename $dir) - may already be published"
              cd -
            fi
          done
        env:
          NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}

      - name: Create GitHub Release
        run: |
          TAG="${{ steps.version.outputs.tag }}"
          # Create and push tag
          git tag "$TAG"
          git push origin "$TAG"

          # Extract changelog
          CHANGELOG=""
          if [ -f "packages/main/CHANGELOG.md" ]; then
            CHANGELOG=$(sed -n "/^## ${{ steps.version.outputs.version }}/,/^## /p" packages/main/CHANGELOG.md | sed '$d')
          fi
          [ -z "$CHANGELOG" ] && CHANGELOG="Release ${TAG}"

          gh release create "$TAG" \
            --title "Release ${TAG}" \
            --notes "$CHANGELOG"
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

### Step 5: Branch Protection (Public Repository)

Go to **GitHub > signalwire/signalwire-browser-sdk > Settings > Branches > Add rule**

| Setting                               | Value  |
| ------------------------------------- | ------ |
| Branch name pattern                   | `main` |
| Require a pull request before merging | Yes    |
| Required approvals                    | 1      |
| Block force pushes                    | Yes    |
| Allow force push from specific actors | (none) |

> Note: The sync workflow force-pushes to `sync/*` branches, not to `main`, so this is safe.

---

## Phase 5: GitHub Actions Permissions

### Private Repository

Go to **GitHub > signalwire/browser-sdk > Settings > Actions > General**

| Setting                                                  | Value                                    |
| -------------------------------------------------------- | ---------------------------------------- |
| Actions permissions                                      | Allow all actions and reusable workflows |
| Workflow permissions                                     | Read and write permissions               |
| Allow GitHub Actions to create and approve pull requests | Yes (needed for release PRs)             |

### Public Repository

Go to **GitHub > signalwire/signalwire-browser-sdk > Settings > Actions > General**

| Setting              | Value                                    |
| -------------------- | ---------------------------------------- |
| Actions permissions  | Allow all actions and reusable workflows |
| Workflow permissions | Read and write permissions               |

---

## Phase 6: Verify the Setup

### Test 1: Local CLI

```bash
npm run sw-repo -- --help
npm run sw-repo -- validate --dry-run
npm run sw-repo -- release --dry-run
npm run sw-repo -- publish --dry-run
```

### Test 2: Husky Hooks

```bash
# Should run lint + show changeset reminder
git commit --allow-empty -m "test: verify hooks"

# Should run gitleaks (if installed)
git push origin HEAD --dry-run
```

### Test 3: CI Workflows (Changeset Validation)

1. Create a feature branch
2. Make a change WITHOUT a changeset
3. Open a PR to `main`
4. Verify `validate-changeset.yml` **fails**
5. Run `npx changeset`, commit, push
6. Verify the check **passes**

### Test 4: CI Workflows (Security Scan)

1. Verify `security-scan.yml` runs on the same PR
2. Confirm `Secret detection` passes

### Test 5: Full Release Dry Run

```bash
git checkout main
npx changeset           # Create a test changeset
npm run sw-repo -- release --dry-run
```

### Test 6: Sync Dry Run

```bash
npm run sw-repo -- publish --dry-run
```

---

## Phase 7: Optional Enhancements

These are not blockers but worth addressing:

| Enhancement                           | Priority     | Description                                                                                                |
| ------------------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------- |
| Install `gitleaks` locally            | Recommended  | `brew install gitleaks` (macOS) or download from [releases](https://github.com/gitleaks/gitleaks/releases) |
| Install `lint-staged`                 | Nice-to-have | `npm i -D lint-staged` + add config to `package.json` for faster pre-commit                                |
| ~~Tune `.gitleaks.toml` UUID rule~~   | Done         | Replaced broad UUID rule with `PT` prefix pattern for API tokens                                           |
| Add `scripts/dual-repo/tsconfig.json` | Nice-to-have | For IDE support in the scripts directory (CLI runs via `tsx` so not strictly required)                     |
| Enable GitHub secret scanning         | Recommended  | On both repos: Settings > Code security and analysis > Secret scanning = Enabled                           |
| Enable GitHub push protection         | Recommended  | On both repos: Settings > Code security and analysis > Push protection = Enabled                           |

---

## Quick Reference: What Goes Where

```
PRIVATE REPO (signalwire/browser-sdk)
  Secrets: NPM_TOKEN, PUBLIC_REPO_PAT
  Labels: skip-changeset
  Branch protection: main (require PRs, status checks)
  Workflows: release.yml, sync-to-public.yml, dev-release.yml,
             validate-changeset.yml, security-scan.yml
  Actions permissions: Read and write, allow PR creation

PUBLIC REPO (signalwire/signalwire-browser-sdk)
  Secrets: NPM_TOKEN
  Branch protection: main (require PRs)
  Workflows: release.yml (triggers on sync PR merge)
  Actions permissions: Read and write
```
