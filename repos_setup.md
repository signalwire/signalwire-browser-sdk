# Dual Repository Setup
# Role: Github Specialist

---

## Context

**Your goal is to set up a secure dual repository workflow for the browser SDK.**

Internal development will always be made in a private repo (https://github.com/signalwire/browser-sdk) and and publish it as open source in a public repo(https://github.com/signalwire/browser-sdk).
Internal development consists of new features, bug fixes, documentation and examples. The work will always be completed and tested before pushing changes to the public repository.
Every time the public repository is updated, it represents a new version tracked with a changelog. We must create a tag for that version every time. It's possible that external developers create a PR to the public repository. In this case, we need ways to test the PR in the private repository. Then, if everything is okay, we accept the PR in the public repository and sync the private repository with the new changes on the public repository. Synchronizing the repositories in both directions must be automated with scripts that enforces the correct steps when doing it.


## Scope
- Start by research best practices used by other companies with similar setup
- Create a detailed ADR documenting the the decision and the implementation plan
- Create documentation describing all the flows.
  1. Adding changelog assets to a PR
  2. Approving a PR in the private repo with required changelog assets
  3. Crating a Release PR in the private repo (consolidate changelog assets and version bump)
  4. Approving a Release PR triggering a Github release in the private repo and a new PR to the public repo
  5. Merging PR in the public repo triggering a Github release, a npm release, (when needed sync/merge with private repo)
  6. Publishing automatic NPM DEV Releases after any merge to the private repo main branch   
- Implement script to allow developers to securely trigger all 6 workflows from the CLI
**critical use TDD when creating the CLI script, aim for 80% unit coverage**
- Support distinct .gitignores for each repo
- Implement CI security check to block and detect private content leak

## Prompt

Create an agent team to setup a dual repository workflow for the browser SDK.  
Break the work into parallel tasks that can be done independently.


---

# Reference

## Hybrid Private/Public GitHub Repository System: Complete Implementation Guide

Managing a dual-remote repository system requires careful orchestration of Git configuration, security controls, and automation. **This setup enables organizations to maintain proprietary development workflows while selectively releasing code to public repositories**, a pattern successfully deployed by Google (Android), GitLab, and other major technology companies. The core challenge: preventing accidental exposure of sensitive code while maintaining developer productivity.

### Why hybrid repositories matter

Companies increasingly need private development environments alongside public releases. Google's Android team recently transitioned to fully private development in March 2025, releasing only stabilized code to AOSP. This eliminates merge conflicts and protects unreleased features while maintaining open-source commitments. The pattern serves multiple use cases: commercial products with open-source components, enterprise features alongside community editions, and regulated industries requiring controlled releases.

**The technical challenge**: Git wasn't designed for per-remote configuration. Files like .gitignore apply globally, and developers can accidentally push to the wrong remote without safeguards. Solutions exist through branch-based strategies, Git hooks, and automation frameworks that layer security controls throughout the development workflow.

### Initial repository setup and configuration

#### Configuring dual remotes

Start by establishing clear remote naming conventions. Use descriptive names rather than generic "origin" to prevent confusion:

```bash
#Clone or initialize repository
git clone git@github.com:company/private-repo.git myproject
cd myproject

#Add public remote with explicit name
git remote add public git@github.com:company/public-repo.git

#Rename default remote for clarity
git remote rename origin private

# Verify configuration
git remote -v
# Output:
# private   git@github.com:company/private-repo.git (fetch)
# private   git@github.com:company/private-repo.git (push)
# public    git@github.com:company/public-repo.git (fetch)
# public    git@github.com:company/public-repo.git (push)
```

**Critical safety measure**: Disable accidental pushes to the wrong remote by requiring explicit remote specification:

```bash
# Prevent generic 'git push' without specifying remote
git config push.default nothing

# This forces developers to specify: git push private main
```

#### SSH configuration for multiple GitHub accounts

When working with separate GitHub accounts for private and public repositories, configure SSH host aliases:

```bash
# Edit ~/.ssh/config
cat >> ~/.ssh/config << 'EOF'
# Private/company account
Host github-private
    HostName github.com
    User git
    IdentityFile ~/.ssh/id_rsa_company
    IdentitiesOnly yes

# Public/personal account
Host github-public
    HostName github.com
    User git
    IdentityFile ~/.ssh/id_rsa_personal
    IdentitiesOnly yes
EOF

# Update remote URLs to use custom hosts
git remote set-url private git@github-private:company/private-repo.git
git remote set-url public git@github-public:yourname/public-repo.git
```

### Handling different .gitignore files per remote

Git fundamentally lacks native support for per-remote .gitignore files—this file is committed to the repository and applies universally. **This creates the central technical challenge of hybrid systems**: you need different files ignored in private versus public repositories.

#### Branch-based .gitignore strategy

The most reliable approach maintains separate branches with distinct .gitignore files:

```bash
# Create dedicated branches for each remote
git checkout -b private-main
git checkout -b public-main

# Configure more restrictive .gitignore for public branch
git checkout public-main
cat > .gitignore << 'EOF'
# Standard ignores
*.log
*.tmp
node_modules/
.DS_Store

# Additional public repository exclusions
internal/
secrets/
config/private-*.yml
.env.production
proprietary-algorithms/
customer-data/
EOF

git add .gitignore
git commit -m "Configure public branch .gitignore"

# Private branch uses minimal .gitignore
git checkout private-main
cat > .gitignore << 'EOF'
# Standard ignores only
*.log
*.tmp
node_modules/
.DS_Store
EOF

git add .gitignore
git commit -m "Configure private branch .gitignore"
```

**Workflow for syncing between branches**:

```bash
# Develop on private branch
git checkout private-main
# ... make changes ...
git commit -m "Add new feature"
git push private private-main

# Merge to public branch while preserving its .gitignore
git checkout public-main
git merge --no-commit private-main
git checkout public-main -- .gitignore  # Keep public .gitignore
git status  # Review what's being committed
git commit -m "Sync from private (keeping public .gitignore)"
git push public public-main
```

#### Automated .gitignore switching with Git hooks

For more seamless workflows, automate .gitignore updates when switching branches:

```bash
# Create directory for branch-specific .gitignore files
mkdir .gitignores

# Base ignores for all branches
cat > .gitignores/base << 'EOF'
*.log
*.tmp
node_modules/
.DS_Store
EOF

# Private branch specific ignores
cat > .gitignores/private-main << 'EOF'
# Minimal additional ignores
docs/draft/
EOF

# Public branch specific ignores
cat > .gitignores/public-main << 'EOF'
# Extensive ignores for public
internal/
secrets/
config/private-*.yml
.env.production
proprietary-algorithms/
customer-data/
EOF

# Create post-checkout hook
cat > .git/hooks/post-checkout << 'HOOKEOF'
##!/bin/bash
branch=$(git rev-parse --abbrev-ref HEAD)

# Start with base ignores
cat .gitignores/base > .gitignore

# Append branch-specific ignores if they exist
if [[ -f .gitignores/$branch ]]; then
    cat .gitignores/$branch >> .gitignore
    echo "✓ Updated .gitignore for branch: $branch"
fi
HOOKEOF

chmod +x .git/hooks/post-checkout
```

Now switching branches automatically updates .gitignore. Test it:

```bash
git checkout public-main
# Output: ✓ Updated .gitignore for branch: public-main

git checkout private-main
# Output: ✓ Updated .gitignore for branch: private-main
```

#### Using .git/info/exclude for local-only ignores

For machine-specific or developer-specific ignore patterns that shouldn't be versioned:

```bash
# Edit the exclude file (not versioned, local to your clone)
cat >> .git/info/exclude << 'EOF'
# IDE-specific files
.vscode/
.idea/
*.swp

# Personal notes
NOTES.md
TODO.txt
EOF
```

This file is never committed and applies only to your local repository, useful for IDE configurations or personal workspace files.

### Branch naming conventions for dual-remote workflows

Clear branch naming prevents confusion about destination remotes. Implement prefix-based conventions:

#### Remote-prefix strategy

```bash
# Private-only branches (never go to public)
private/main
private/feature/proprietary-algorithm
private/hotfix/customer-specific-bug

# Public branches (safe to push publicly)
public/main
public/feature/community-enhancement
public/docs/readme-update

# Shared development (requires review before public push)
shared/feature/core-functionality
```

Create branches with appropriate prefixes:

```bash
# Starting private feature work
git checkout -b private/feature/billing-system
git push private private/feature/billing-system

# Starting public feature work
git checkout -b public/feature/dark-mode
git push public public/feature/dark-mode
```

#### Pattern-based workflow rules

Establish conventions that Git hooks can enforce:

- `private/*` → Only push to private remote
- `public/*` → Only push to public remote
- `feature/*` → Standard workflow, requires explicit remote
- `internal/*` → Blocked from public remote
- `release/*` → Controlled release process

#### Consistent formatting

Use lowercase with hyphens as separators:

```bash
# Good examples
feature/user-authentication
bugfix/header-css-alignment
release/v2.1.0

# Avoid
Feature/User_Authentication
bugFix/headerCSSalignment
release/V2.1.0@beta
```

Include issue tracker references:

```bash
# With JIRA tickets
feature/PROJ-123-oauth-integration
bugfix/PROJ-456-memory-leak

# With GitHub issues
feature/gh-789-api-enhancement
hotfix/gh-234-security-patch
```

### Git hooks to prevent wrong-remote pushes

Git hooks provide the first line of defense against accidental commits to the wrong remote. These client-side checks run before code leaves the developer's machine.

#### Pre-commit hook for secret detection

This hook prevents sensitive data from entering any commit:

```bash
cat > .git/hooks/pre-commit << 'HOOKEOF'
##!/bin/bash

echo "🔍 Running pre-commit security checks..."

# Check for AWS credentials pattern
if git diff --cached | grep -qE '(AKIA|ASIA)[0-9A-Z]{16}'; then
    echo "❌ ERROR: Potential AWS Access Key detected!"
    echo "   Remove the key and use environment variables instead."
    exit 1
fi

# Check for hardcoded secrets pattern
if git diff --cached | grep -qiE '(password|api_key|secret|token)\s*=\s*["\x27][^"\x27]+["\x27]'; then
    echo "❌ ERROR: Potential hardcoded secret detected!"
    echo "   Use environment variables or a secrets management system."
    exit 1
fi

# Check for private file patterns
if git diff --cached --name-only | grep -qE '(^internal/|\.env\.production$|^secrets/)'; then
    echo "❌ ERROR: Attempting to commit files from private directories!"
    echo "   These files should not be committed to any branch."
    exit 1
fi

# Run git-secrets if installed
if command -v git-secrets > /dev/null 2>&1; then
    git secrets --pre_commit_hook -- "$@"
    if [ $? -ne 0 ]; then
        echo "❌ ERROR: git-secrets detected potential secrets!"
        exit 1
    fi
fi

# Run detect-secrets if available
if command -v detect-secrets > /dev/null 2>&1; then
    detect-secrets-hook --baseline .secrets.baseline $(git diff --cached --name-only)
    if [ $? -ne 0 ]; then
        echo "❌ ERROR: detect-secrets found potential secrets!"
        echo "   Fix the issues or use: git commit --no-verify (use with extreme caution)"
        exit 1
    fi
fi

echo "✅ Pre-commit checks passed!"
exit 0
HOOKEOF

chmod +x .git/hooks/pre-commit
```

#### Pre-push hook for remote verification

This hook ensures branches go to their intended remotes:

```bash
cat > .git/hooks/pre-push << 'HOOKEOF'
##!/bin/bash

REMOTE_NAME=$1
REMOTE_URL=$2

echo "🚀 Pre-push validation for remote: $REMOTE_NAME"

# Get current branch
CURRENT_BRANCH=$(git symbolic-ref --short HEAD)

# Check for .noverify file to temporarily disable checks
if [ -f .noverify ]; then
    echo "⚠️  Checks disabled via .noverify file"
    exit 0
fi

# Rule 1: Private branches must go to private remote
if [[ "$CURRENT_BRANCH" =~ ^(private|internal|confidential)/ ]]; then
    if [ "$REMOTE_NAME" != "private" ]; then
        echo "❌ ERROR: Branch '$CURRENT_BRANCH' can only be pushed to 'private' remote!"
        echo "   Current remote: $REMOTE_NAME"
        echo "   Use: git push private $CURRENT_BRANCH"
        exit 1
    fi
fi

# Rule 2: Public branches must go to public remote
if [[ "$CURRENT_BRANCH" =~ ^public/ ]]; then
    if [ "$REMOTE_NAME" != "public" ]; then
        echo "❌ ERROR: Branch '$CURRENT_BRANCH' can only be pushed to 'public' remote!"
        echo "   Current remote: $REMOTE_NAME"
        echo "   Use: git push public $CURRENT_BRANCH"
        exit 1
    fi
fi

# Rule 3: Warn about pushing to main/master without PR
if [[ "$CURRENT_BRANCH" =~ ^(main|master|production)$ ]]; then
    echo "⚠️  WARNING: You're about to push to protected branch: $CURRENT_BRANCH"
    echo "   Typically these branches should only receive PR merges."
    echo -n "   Continue? [y/N] "
    read -r response
    if [[ ! "$response" =~ ^[Yy]$ ]]; then
        echo "Push cancelled."
        exit 1
    fi
fi

# Rule 4: Check remote URL contains expected domain/org
if [ "$REMOTE_NAME" = "public" ]; then
    if ! echo "$REMOTE_URL" | grep -q "github.com.*public-repo"; then
        echo "⚠️  WARNING: Public remote URL doesn't match expected pattern!"
        echo "   URL: $REMOTE_URL"
        echo -n "   Continue anyway? [y/N] "
        read -r response
        if [[ ! "$response" =~ ^[Yy]$ ]]; then
            echo "Push cancelled."
            exit 1
        fi
    fi
fi

# Rule 5: Block force push to public remote
while read local_ref local_sha remote_ref remote_sha
do
    if [ "$REMOTE_NAME" = "public" ]; then
        if git merge-base --is-ancestor "$remote_sha" "$local_sha" 2>/dev/null; then
            : # Normal push, all good
        else
            if [ "$remote_sha" != "0000000000000000000000000000000000000000" ]; then
                echo "❌ ERROR: Force push to public remote is not allowed!"
                echo "   Branch: $(echo "$remote_ref" | sed 's/refs\/heads\///')"
                echo "   This could rewrite public history."
                exit 1
            fi
        fi
    fi
done

echo "✅ Pre-push validation passed!"
exit 0
HOOKEOF

chmod +x .git/hooks/pre-push
```

#### Testing hooks

Verify hooks work correctly:

```bash
# Test pre-commit hook
echo "password = 'secret123'" > test-secret.txt
git add test-secret.txt
git commit -m "Test secret detection"
# Should block commit with error message

# Test pre-push hook
git checkout -b private/test-feature
echo "test" > test.txt
git add test.txt
git commit -m "Test commit"
git push public private/test-feature
# Should block push with error about wrong remote
```

### Hook management frameworks for teams

Individual Git hooks in `.git/hooks/` aren't version-controlled, making distribution to teams difficult. Hook management frameworks solve this by versioning hooks in the repository.

#### Husky for JavaScript projects

Husky is the most popular solution for Node.js environments, with 1.5+ million dependent projects:

```bash
# Install Husky
npm install --save-dev husky
npx husky init

# This creates .husky/ directory with hooks

# Add pre-commit hook
cat > .husky/pre-commit << 'EOF'
##!/usr/bin/env sh
. "$(dirname -- "$0")/_/husky.sh"

echo "🔍 Running pre-commit checks..."

# Run linting
npm run lint || exit 1

# Run secret detection
if command -v gitleaks > /dev/null 2>&1; then
    gitleaks protect --staged || exit 1
fi

echo "✅ Checks passed!"
EOF

chmod +x .husky/pre-commit

# Add pre-push hook
cat > .husky/pre-push << 'EOF'
##!/usr/bin/env sh
. "$(dirname -- "$0")/_/husky.sh"

REMOTE=$1
BRANCH=$(git symbolic-ref --short HEAD)

echo "🚀 Pre-push: $BRANCH → $REMOTE"

# Check private branches
if [[ "$BRANCH" =~ ^private/ ]] && [ "$REMOTE" != "private" ]; then
    echo "❌ ERROR: Private branch must go to 'private' remote"
    exit 1
fi

# Run tests
npm test || exit 1

echo "✅ Checks passed!"
EOF

chmod +x .husky/pre-push
```

Husky hooks are version-controlled in `.husky/` directory and automatically shared with the team. When teammates run `npm install`, Husky automatically installs the hooks.

#### pre-commit framework for Python and multi-language projects

The `pre-commit` framework supports any language and provides a vast ecosystem of ready-made hooks:

```bash
# Install pre-commit
pip install pre-commit

# Install hooks in repository
pre-commit install
pre-commit install --hook-type pre-push

# Create configuration file
cat > .pre-commit-config.yaml << 'EOF'
repos:
  # Standard pre-commit hooks
  - repo: https://github.com/pre-commit/pre-commit-hooks
    rev: v4.5.0
    hooks:
      - id: trailing-whitespace
      - id: end-of-file-fixer
      - id: check-yaml
      - id: check-added-large-files
        args: ['--maxkb=1000']
      - id: check-merge-conflict
      - id: no-commit-to-branch
        args: ['--branch', 'main', '--branch', 'master']
      - id: check-json
      - id: pretty-format-json
        args: ['--autofix', '--no-sort-keys']
  
  # Secret detection
  - repo: https://github.com/Yelp/detect-secrets
    rev: v1.4.0
    hooks:
      - id: detect-secrets
        args: ['--baseline', '.secrets.baseline']
        exclude: package-lock.json
  
  # Gitleaks for additional secret scanning
  - repo: https://github.com/gitleaks/gitleaks
    rev: v8.18.0
    hooks:
      - id: gitleaks
  
  # Code formatting
  - repo: https://github.com/psf/black
    rev: 23.12.0
    hooks:
      - id: black
        language_version: python3.11
  
  # Linting
  - repo: https://github.com/pycqa/flake8
    rev: 7.0.0
    hooks:
      - id: flake8
        args: ['--max-line-length=88', '--extend-ignore=E203']
  
  # Custom hook for remote verification (local script)
  - repo: local
    hooks:
      - id: verify-branch-remote
        name: Verify branch pushed to correct remote
        entry: scripts/verify-branch-remote.sh
        language: system
        stages: [push]
EOF

# Create baseline for existing secrets (if any)
detect-secrets scan > .secrets.baseline

# Run on all files to test
pre-commit run --all-files
```

Create the custom verification script:

```bash
mkdir -p scripts
cat > scripts/verify-branch-remote.sh << 'SCRIPTEOF'
##!/bin/bash
# This script is called by pre-commit framework during pre-push

BRANCH=$(git symbolic-ref --short HEAD)
REMOTE=$(git config branch.$BRANCH.remote)

if [[ "$BRANCH" =~ ^private/ ]]; then
    if [ "$REMOTE" != "private" ]; then
        echo "ERROR: Private branch must track 'private' remote"
        exit 1
    fi
fi

exit 0
SCRIPTEOF

chmod +x scripts/verify-branch-remote.sh
```

**Key advantage**: The `.pre-commit-config.yaml` file is version-controlled, so all team members get identical hooks. The framework automatically downloads and runs hook repositories.

#### Comparison of frameworks

| Feature | Husky | pre-commit | Native Git Hooks |
|---------|-------|------------|------------------|
| **Version control** | ✅ Yes (.husky/) | ✅ Yes (.pre-commit-config.yaml) | ❌ No (.git/hooks/) |
| **Language** | JavaScript/Node.js | Python (runs any language) | Shell scripts |
| **Ecosystem** | npm packages | 200+ pre-built hooks | Custom only |
| **Auto-install** | ✅ npm install | ✅ pre-commit install | ❌ Manual copy |
| **Team adoption** | High (JS teams) | High (Python/multi-lang) | Low (manual) |
| **Performance** | Fast | Fast (cached) | Fastest (native) |
| **Learning curve** | Low | Low | Medium |

**Recommendation**: Use Husky for JavaScript-heavy projects, pre-commit for Python or polyglot codebases, and native hooks only for simple, single-developer scenarios.

### Automation scripts for streamlined workflows

Beyond hooks, helper scripts reduce cognitive load and prevent manual errors.

#### Smart push script

This script automatically routes pushes to the correct remote based on branch naming:

```bash
cat > smart-push.sh << 'SCRIPTEOF'
##!/bin/bash
# Automatically push to correct remote based on branch name

set -e  # Exit on error

BRANCH=$(git symbolic-ref --short HEAD)
echo "📦 Smart push for branch: $BRANCH"

# Route based on branch prefix
if [[ "$BRANCH" =~ ^private/ ]]; then
    echo "→ Pushing private branch to 'private' remote..."
    git push private "$BRANCH" "$@"
    
elif [[ "$BRANCH" =~ ^public/ ]]; then
    echo "→ Pushing public branch to 'public' remote..."
    git push public "$BRANCH" "$@"
    
elif [[ "$BRANCH" =~ ^(feature|bugfix|hotfix)/ ]]; then
    echo "→ Pushing feature branch to 'private' remote (default)..."
    git push private "$BRANCH" "$@"
    
elif [[ "$BRANCH" =~ ^(main|master|production)$ ]]; then
    echo "❌ ERROR: Direct pushes to $BRANCH are not allowed!"
    echo "   Use pull requests instead."
    exit 1
    
else
    echo "⚠️  Branch $BRANCH doesn't match any routing pattern."
    echo "   Specify remote manually:"
    echo "   - git push private $BRANCH"
    echo "   - git push public $BRANCH"
    exit 1
fi

echo "✅ Push successful!"
SCRIPTEOF

chmod +x smart-push.sh

# Add as Git alias for convenience
git config alias.sp '!./smart-push.sh'
```

Usage:

```bash
# Instead of: git push private feature/new-api
git sp  # Automatically pushes to correct remote

# Still works with flags
git sp --force-with-lease
```

#### Sync private to public script

This script sanitizes and syncs code from private to public repository:

```bash
cat > sync-to-public.sh << 'SCRIPTEOF'
##!/bin/bash
# Sync private repository to public with sanitization

set -e

echo "🔄 Starting private → public sync..."

# Verify we're on private-main
CURRENT_BRANCH=$(git symbolic-ref --short HEAD)
if [ "$CURRENT_BRANCH" != "private-main" ]; then
    echo "❌ Must be on private-main branch to sync"
    exit 1
fi

# Create temporary branch for sync
TEMP_BRANCH="temp-public-sync-$(date +%s)"
git checkout -b "$TEMP_BRANCH"

echo "🧹 Removing sensitive files..."

# Remove sensitive directories
rm -rf internal/
rm -rf secrets/
rm -rf proprietary-algorithms/

# Remove sensitive files
rm -f .env.production
rm -f config/private-*.yml
rm -f config/database.production.yml

# Remove sensitive code sections marked with comments
# Example: removes code between # PRIVATE-START and # PRIVATE-END
find . -type f \( -name "*.py" -o -name "*.js" -o -name "*.ts" \) \
    -exec sed -i.bak '/# PRIVATE-START/,/# PRIVATE-END/d' {} \;
find . -name "*.bak" -delete

# Stage all changes
git add -A

# Check if there are changes to commit
if git diff --staged --quiet; then
    echo "ℹ️  No sanitization changes needed"
else
    git commit -m "Sanitize for public release"
fi

echo "🔍 Running final security scan..."

# Scan for secrets before pushing
if command -v gitleaks > /dev/null 2>&1; then
    gitleaks detect --source . --verbose
    if [ $? -ne 0 ]; then
        echo "❌ ERROR: Secrets detected! Aborting sync."
        git checkout "$CURRENT_BRANCH"
        git branch -D "$TEMP_BRANCH"
        exit 1
    fi
fi

echo "🚀 Pushing to public remote..."

# Push to public remote
git push public "$TEMP_BRANCH":main --force

echo "🧹 Cleaning up temporary branch..."

# Return to original branch and clean up
git checkout "$CURRENT_BRANCH"
git branch -D "$TEMP_BRANCH"

echo "✅ Sync complete! Public repository updated."
SCRIPTEOF

chmod +x sync-to-public.sh
```

**Usage with safety checks**:

```bash
# Dry run: see what would be removed
git checkout private-main
git diff public/main --name-status

# Actual sync
./sync-to-public.sh
```

#### Setup automation script

Automate the entire dual-remote setup for new team members:

```bash
cat > setup-dual-remotes.sh << 'SCRIPTEOF'
##!/bin/bash
# Setup script for dual-remote repository system

set -e

PRIVATE_REPO="${1:-git@github.com:company/private-repo.git}"
PUBLIC_REPO="${2:-git@github.com:company/public-repo.git}"

echo "🔧 Setting up dual-remote configuration..."
echo "   Private: $PRIVATE_REPO"
echo "   Public:  $PUBLIC_REPO"

# Configure remotes
if git remote get-url private > /dev/null 2>&1; then
    echo "ℹ️  Private remote already exists"
else
    git remote add private "$PRIVATE_REPO"
    echo "✅ Added private remote"
fi

if git remote get-url public > /dev/null 2>&1; then
    echo "ℹ️  Public remote already exists"
else
    git remote add public "$PUBLIC_REPO"
    echo "✅ Added public remote"
fi

# Disable default push behavior
git config push.default nothing
echo "✅ Configured push.default to 'nothing' (must specify remote)"

# Create .gitignores directory
mkdir -p .gitignores
echo "✅ Created .gitignores directory"

# Install hooks if using pre-commit
if command -v pre-commit > /dev/null 2>&1; then
    pre-commit install
    pre-commit install --hook-type pre-push
    echo "✅ Installed pre-commit hooks"
fi

# Install hooks if using Husky
if [ -f package.json ] && grep -q "husky" package.json; then
    npm install
    echo "✅ Installed Husky hooks"
fi

# Install secret scanning tools
if ! command -v gitleaks > /dev/null 2>&1; then
    echo "⚠️  Gitleaks not installed. Install with:"
    echo "   brew install gitleaks"
fi

if ! command -v git-secrets > /dev/null 2>&1; then
    echo "⚠️  git-secrets not installed. Install with:"
    echo "   brew install git-secrets"
fi

# Create helpful aliases
git config alias.sp '!./smart-push.sh'
git config alias.sync-public '!./sync-to-public.sh'
git config alias.remotes 'remote -v'
git config alias.branches 'branch -avv'

echo ""
echo "✅ Setup complete!"
echo ""
echo "📝 Next steps:"
echo "   1. Review .pre-commit-config.yaml or .husky/ hooks"
echo "   2. Create branches with appropriate prefixes (private/, public/)"
echo "   3. Use 'git sp' for smart pushing"
echo "   4. Use 'git sync-public' to sync to public repo"
echo ""
echo "🔧 Useful commands:"
echo "   git remotes      - Show all remotes"
echo "   git branches     - Show all branches with tracking info"
echo "   git sp           - Smart push to correct remote"
echo "   git sync-public  - Sync from private to public"
SCRIPTEOF

chmod +x setup-dual-remotes.sh
```

Team members can now run a single command:

```bash
./setup-dual-remotes.sh git@github.com:mycompany/private.git git@github.com:mycompany/public.git
```

### Security measures and secret management

Security forms the critical foundation of hybrid repository systems. **A single exposed secret in a public repository is compromised within minutes**—automated bots continuously scan GitHub for credentials.

#### GitHub native secret scanning

GitHub Advanced Security provides the lowest false-positive rate in the industry, scanning for 200+ token types from 180+ providers:

**Enable for private repositories**:
1. Navigate to repository Settings → Security → Code security and analysis
2. Enable "Secret scanning"
3. Enable "Push protection" (critical—blocks commits containing secrets)
4. Enable "Non-provider pattern detection" for custom secrets
5. Configure notifications for security alerts

**Push protection in action**: When a developer attempts to commit a secret, GitHub blocks the push and provides:
- Type of secret detected
- Location in code
- Remediation guidance
- Option to bypass (requires justification, logged in audit)

#### Third-party secret detection tools

Layer multiple tools for defense in depth:

**Gitleaks** - Fast, lightweight scanning:

```bash
# Install
brew install gitleaks

# Scan current repository
gitleaks detect --source . --verbose

# Scan with custom config
cat > .gitleaks.toml << 'EOF'
[extend]
useDefault = true

[[rules]]
id = "company-api-key"
description = "Company Internal API Key"
regex = '''COMPANY_API_[A-Za-z0-9]{32}'''

[[rules]]
id = "database-connection"
description = "Database connection string"
regex = '''(mongodb|mysql|postgresql)://[^:]+:[^@]+@[^/]+'''

[allowlist]
paths = [
    '''\.example$''',
    '''test/fixtures/'''
]
EOF

gitleaks detect --config .gitleaks.toml
```

**TruffleHog** - Verification and deep scanning:

```bash
# Install
brew install trufflesecurity/trufflehog/trufflehog

# Scan repository with verification
trufflehog git https://github.com/company/repo --only-verified

# Scan specific branch
trufflehog git file://. --branch main

# Scan S3 bucket
trufflehog s3 --bucket=company-bucket

# Scan Docker image
trufflehog docker --image company/app:latest
```

**TruffleHog's unique capability**: It actually verifies secrets by attempting to use them against service APIs. A detected AWS key is tested against AWS to confirm it's active.

**GitGuardian** - Enterprise monitoring:

```bash
# Install ggshield
pip install ggshield

# Configure with API key
ggshield auth login

# Scan repository
ggshield secret scan repo .

# Install as pre-commit hook
cat >> .pre-commit-config.yaml << 'EOF'
  - repo: https://github.com/gitguardian/ggshield
    rev: v1.23.0
    hooks:
      - id: ggshield
        language_version: python3
        stages: [commit]
EOF
```

#### Tool selection matrix

| Need | Tool | Why |
|------|------|-----|
| **Speed priority** | Gitleaks | Fastest scanning, minimal overhead |
| **Verification** | TruffleHog | Confirms secrets are active |
| **GitHub integration** | GitHub Secret Scanning | Native, push protection |
| **Enterprise management** | GitGuardian | Team workflows, remediation tracking |
| **CI/CD scanning** | Gitleaks or TruffleHog | Lightweight, easy integration |
| **Historical audit** | TruffleHog | Deep git history scanning |

#### Preventing secrets from entering code

**Environment-based configuration**:

```bash
# .env.example (committed to repository)
DATABASE_URL=postgresql://localhost/myapp_dev
API_KEY=your_api_key_here
SECRET_KEY=generate_random_string

# .env (NOT committed, in .gitignore)
DATABASE_URL=postgresql://user:pass@prod.example.com/myapp
API_KEY=ak_live_8s7d6f8sd7f6s8d7f
SECRET_KEY=8s7d6f8sd7f6s8d7f6s87df6sd87f
```

**Application code**:

```python
import os
from dotenv import load_dotenv

load_dotenv()  # Load from .env file

# Access secrets from environment
database_url = os.getenv('DATABASE_URL')
api_key = os.getenv('API_KEY')

# Never do this:
# api_key = "ak_live_8s7d6f8sd7f6s8d7f"  # WRONG!
```

**GitHub Actions secrets**:

```yaml
name: Deploy
on: [push]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Deploy to production
        env:
          DEPLOY_KEY: ${{ secrets.DEPLOY_KEY }}
          API_TOKEN: ${{ secrets.API_TOKEN }}
        run: |
          ./deploy.sh
```

Secrets are configured in repository Settings → Secrets and variables → Actions, never in workflow files.

#### Response to leaked secrets

**When a secret is detected in a public repository**:

1. **ASSUME IMMEDIATE COMPROMISE** - Treat as already exploited
2. **Revoke immediately** - Don't wait to clean git history
3. **Rotate all related credentials** - If database password leaked, rotate all database credentials
4. **Clean git history** - Secrets persist in commits

```bash
# Use git-filter-repo (GitHub recommended)
pip install git-filter-repo

# Remove file completely from history
git filter-repo --path secrets/config.yml --invert-paths

# Remove string pattern from all files
git filter-repo --replace-text <(echo "AKIA1234567890123456==>REDACTED")

# Force push (requires admin access, notifies all contributors)
git push --force --all
git push --force --tags
```

4. **Notify stakeholders** - Security team, affected systems, potentially customers
5. **Document incident** - Root cause, timeline, remediation, prevention measures
6. **Update detection** - Add patterns to prevent recurrence

#### Branch protection rules

**Essential protections for private repositories**:

Settings → Branches → Add rule (pattern: `main`, `private-main`, `release-*`)

- ✅ Require pull request reviews (minimum 2 approvals)
- ✅ Require review from code owners
- ✅ Dismiss stale approvals when new commits pushed
- ✅ Require approval of most recent reviewable push
- ✅ Require status checks to pass before merging
- ✅ Require branches to be up to date before merging
- ✅ Require conversation resolution
- ✅ Require signed commits
- ✅ Require linear history (no merge commits)
- ✅ Do not allow bypassing the above settings
- ✅ Restrict who can push to matching branches
- ✅ Restrict pushes that create matching branches
- ✅ Block force pushes
- ✅ Block deletions

**Additional protections for public repositories**:

Everything above, plus:
- ✅ Require deployments to succeed before merging
- ✅ Lock branch (make read-only) for archived releases
- ✅ Require CODEOWNERS approval for specific paths

#### CODEOWNERS configuration

Distribute review responsibility using CODEOWNERS file:

```bash
# .github/CODEOWNERS

# Default owners for everything
* @company/core-team

# Protect security-sensitive files
.github/workflows/ @company/security-team @company/devops-team
/secrets/ @company/security-team
/config/ @company/security-team @company/backend-lead

# Component owners
/frontend/ @company/frontend-team
/backend/ @company/backend-team
/infrastructure/ @company/devops-team
/docs/ @company/documentation-team

# Critical files require security review
package.json @company/security-team
requirements.txt @company/security-team
Dockerfile @company/security-team

# Protect CODEOWNERS file itself
/.github/CODEOWNERS @company/core-team
```

Requirements:
- Listed users must have write permissions
- Teams must be visible
- Combine with branch protection: "Require review from Code Owners"
- Regularly audit for removed users

### CI/CD integration and automated syncing

Automation reduces human error and enables consistent processes across the team.

#### GitHub Actions for private to public sync

**Scheduled sync workflow** - Push sanitized code daily:

```yaml
# .github/workflows/sync-public.yml
name: Sync to Public Repository

on:
  schedule:
    - cron: '0 2 * * *'  # 2 AM UTC daily
  workflow_dispatch:  # Manual trigger

jobs:
  sync:
    runs-on: ubuntu-latest
    
    steps:
      - name: Checkout private repository
        uses: actions/checkout@v4
        with:
          fetch-depth: 0  # Full history
          token: ${{ secrets.PRIVATE_PAT }}
      
      - name: Configure git
        run: |
          git config user.name "GitHub Actions"
          git config user.email "actions@github.com"
      
      - name: Remove sensitive files
        run: |
          rm -rf internal/
          rm -rf secrets/
          rm -f .env.production
          rm -f config/private-*.yml
          
          # Remove sensitive code sections
          find . -type f \( -name "*.py" -o -name "*.js" \) \
            -exec sed -i '/# PRIVATE-START/,/# PRIVATE-END/d' {} \;
      
      - name: Scan for secrets
        uses: gitleaks/gitleaks-action@v2
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
      
      - name: Stage changes
        run: |
          git add -A
          git diff --staged --quiet || git commit -m "Automated sync from private repo"
      
      - name: Push to public repository
        run: |
          git remote add public https://x-access-token:${{ secrets.PUBLIC_PAT }}@github.com/company/public-repo.git
          git push public HEAD:main --force
      
      - name: Create release tag
        if: github.ref == 'refs/heads/main'
        run: |
          TAG="v$(date +%Y%m%d-%H%M%S)"
          git tag $TAG
          git push public $TAG
```

**Tag-based release sync** - Only sync on official releases:

```yaml
# .github/workflows/release-sync.yml
name: Sync Release to Public

on:
  release:
    types: [published]

jobs:
  sync-release:
    runs-on: ubuntu-latest
    
    steps:
      - uses: actions/checkout@v4
        with:
          ref: ${{ github.event.release.tag_name }}
          fetch-depth: 0
      
      - name: Remove internal files
        run: |
          rm -rf internal/
          git add -A
          git commit -m "Remove internal files for public release" || true
      
      - name: Security scan
        uses: trufflesecurity/trufflehog@main
        with:
          extra_args: --only-verified
      
      - name: Push to public
        run: |
          git remote add public git@github.com:company/public-repo.git
          git push public ${{ github.event.release.tag_name }}
          git push public HEAD:main
      
      - name: Create public release
        uses: actions/create-release@v1
        env:
          GITHUB_TOKEN: ${{ secrets.PUBLIC_PAT }}
        with:
          tag_name: ${{ github.event.release.tag_name }}
          release_name: ${{ github.event.release.name }}
          body: ${{ github.event.release.body }}
          draft: false
          prerelease: false
```

**Pull request-based sync** - Manual approval before going public:

```yaml
# .github/workflows/prepare-public-pr.yml
name: Prepare Public Sync PR

on:
  workflow_dispatch:
    inputs:
      branch:
        description: 'Branch to sync to public'
        required: true
        default: 'main'

jobs:
  create-pr:
    runs-on: ubuntu-latest
    
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      
      - name: Create sanitized branch
        run: |
          git checkout -b public-sync-${{ github.run_number }}
          
          # Sanitization
          rm -rf internal/
          rm -f secrets.yml
          
          git add -A
          git commit -m "Sanitize for public release"
      
      - name: Security scanning
        run: |
          gitleaks detect --source . --verbose
          trufflehog git file://. --only-verified
      
      - name: Push to public repo as PR
        run: |
          git remote add public https://x-access-token:${{ secrets.PUBLIC_PAT }}@github.com/company/public-repo.git
          git push public public-sync-${{ github.run_number }}
      
      - name: Create Pull Request
        uses: repo-sync/pull-request@v2
        with:
          source_branch: public-sync-${{ github.run_number }}
          destination_branch: main
          pr_title: "Sync from private repository"
          pr_body: |
            Automated sync from private repository.
            
            **Changes**: ${{ github.event.inputs.branch }}
            **Run**: ${{ github.run_number }}
            
            Please review for:
            - [ ] No sensitive files included
            - [ ] All internal references removed
            - [ ] Tests passing
            - [ ] Documentation updated
          github_token: ${{ secrets.PUBLIC_PAT }}
```

#### Required status checks

Configure CI/CD checks that must pass before merging:

```yaml
# .github/workflows/security-checks.yml
name: Security Checks

on: [pull_request]

jobs:
  security:
    runs-on: ubuntu-latest
    
    steps:
      - uses: actions/checkout@v4
      
      - name: Secret scanning
        uses: gitleaks/gitleaks-action@v2
      
      - name: Dependency scanning
        uses: snyk/actions/node@master
        env:
          SNYK_TOKEN: ${{ secrets.SNYK_TOKEN }}
        with:
          args: --severity-threshold=high
      
      - name: Code scanning
        uses: github/codeql-action/analyze@v2
        with:
          languages: javascript, python
      
      - name: Container scanning
        if: contains(github.event.pull_request.changed_files, 'Dockerfile')
        uses: aquasecurity/trivy-action@master
        with:
          scan-type: 'fs'
          scan-ref: '.'
          severity: 'CRITICAL,HIGH'
```

In branch protection settings, add "security / security" as a required status check.

### Real-world examples and proven strategies

#### Android's private development model (2025)

Google recently shifted Android development fully private, eliminating the dual-branch maintenance burden:

**Previous model** (pre-2025):
- Public `aosp-main` branch for community contributions
- Internal private branch for Google development
- Constant merge conflicts between branches
- Complex coordination

**New model** (March 2025):
- All development happens in private Google repositories
- Public `android-latest-release` branch receives quarterly stable releases
- External contributors submit patches to latest-release branch
- Google engineers review and cherry-pick into internal branch
- Source remains open (published after each release)

**Key insight**: This eliminates bidirectional sync complexity at the cost of contribution latency. External patches may be weeks behind internal development.

**Implementation pattern**:

```bash
# Google's internal workflow
git clone git@internal-git:android/platform.git  # Internal only
# ... develop features ...
git commit -m "Feature: New camera API"
git push origin main

# When ready for release
./scripts/prepare-public-release.sh
# - Removes internal-only code
# - Runs security scans
# - Creates release tag
# - Pushes to public AOSP git
```

#### GitLab's repository mirroring

GitLab provides built-in repository mirroring for hybrid setups:

**Push mirroring configuration**:
1. Settings → Repository → Mirroring repositories
2. Git repository URL: `https://github.com/company/public-repo.git`
3. Mirror direction: Push
4. Authentication: Personal access token or SSH key
5. Mirror only protected branches: Enable
6. Keep divergent refs: Enable (prevents force-push over diverged history)

**Pull mirroring** (Premium/Ultimate):
- Mirror FROM external repository TO GitLab
- Useful for maintaining GitLab as canonical source while syncing from GitHub

**CI/CD external repository integration**:
- Connect GitHub/Bitbucket repo to GitLab
- Run GitLab CI/CD on external code
- Mirroring configured automatically

**Use case**: Teams migrating to GitLab but need to maintain GitHub presence for community.

#### Sentry's Fair Source model

Sentry uses a time-delayed open-source license:

**Structure**:
- Main repository: Fair Source License (FSL)
- After 2 years: Automatically becomes Apache 2.0
- Self-hosted repository: Deployment configurations
- 300+ public repositories for SDKs and tools

**Restrictions**:
- Cannot sell Sentry as SaaS
- Cannot be direct competitor
- Otherwise functionally open-source

**Sync strategy**:
- Continuous Docker image publishing
- Git tags for releases
- Separate self-hosted repo references main repo

This model balances commercial interests with community benefits.

#### Kubernetes git-sync for automated synchronization

The Kubernetes project maintains `git-sync`, a sidecar container for continuous repository synchronization:

**Deployment pattern**:

```yaml
# kubernetes-deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: app-with-git-sync
spec:
  template:
    spec:
      containers:
        # Application container
        - name: app
          image: company/app:latest
          volumeMounts:
            - name: git-repo
              mountPath: /data/config
              subPath: current  # Symlink to latest
        
        # git-sync sidecar
        - name: git-sync
          image: k8s.gcr.io/git-sync/git-sync:v3.6.3
          env:
            - name: GIT_SYNC_REPO
              value: "https://github.com/company/config-repo.git"
            - name: GIT_SYNC_BRANCH
              value: "main"
            - name: GIT_SYNC_ROOT
              value: /data
            - name: GIT_SYNC_DEST
              value: "config"
            - name: GIT_SYNC_PERIOD
              value: "30s"
            - name: GIT_SYNC_ONE_TIME
              value: "false"
            - name: GIT_SYNC_USERNAME
              valueFrom:
                secretKeyRef:
                  name: git-creds
                  key: username
            - name: GIT_SYNC_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: git-creds
                  key: password
          volumeMounts:
            - name: git-repo
              mountPath: /data
      
      volumes:
        - name: git-repo
          emptyDir: {}
```

**Key features**:
- Polls repository every 30 seconds (configurable)
- Only updates on actual changes (SHA comparison)
- Atomic updates via symlink
- Shallow clones for efficiency
- Webhook/exechook on successful sync

**Use case**: Configuration management, feature flags, documentation sites that need continuous updates from Git.

### Monorepo vs multi-repo considerations

#### When to use monorepo

**Best for**:
- Tightly coupled services with shared libraries
- Unified release cycles
- Teams prioritizing code reuse
- Organizations with strong central tooling

**Successful monorepo users**: Google, Facebook, Microsoft (Windows)

**Benefits**:
- Atomic cross-project changes (single commit updates multiple services)
- Simplified dependency management (no version conflicts)
- Better refactoring (find all usages across entire codebase)
- Single CI/CD pipeline
- Unified tooling and standards

**Challenges**:
- Large codebase (Google's monorepo: 2 billion lines, 9 million files)
- Requires sophisticated build tools (Bazel, Nx, Turborepo)
- Access control complexity
- All projects share same version control history

**Tooling requirements**:

```bash
# Example: Nx monorepo setup
npx create-nx-workspace@latest company-repo

# Structure
company-repo/
├── apps/
│   ├── web-app/
│   ├── mobile-app/
│   └── admin-panel/
├── libs/
│   ├── shared-ui/
│   ├── api-client/
│   └── utils/
└── tools/
    └── scripts/

# Build only affected projects
nx affected:build --base=main
```

#### When to use multi-repo

**Best for**:
- Loosely coupled services
- Independent release cycles
- Multiple teams with autonomy
- Mixed public/private code requirements

**Successful multi-repo users**: Netflix, Amazon, Lyft

**Benefits**:
- Clear ownership boundaries
- Independent versioning and releases
- Fine-grained access control
- Smaller, faster repositories
- Team autonomy in tooling choices

**Challenges**:
- Code duplication across repos
- Complex dependency management
- Coordinating changes across repos
- Version conflicts
- Discovery of shared solutions

**For hybrid private/public systems**, multi-repo often makes more sense:

```
private-repo/          # Internal development
├── src/
│   ├── core/         # Shared code
│   ├── internal/     # Private features
│   └── public/       # Public features
├── scripts/
│   └── sync-to-public.sh
└── .gitignore        # Minimal

public-repo/          # Public releases
├── src/
│   ├── core/        # Synced from private
│   └── public/      # Synced from private
└── .gitignore       # Extensive
```

#### Hybrid approach: Multi-monorepo

Some projects use submodules to combine approaches:

```bash
# Private monorepo embeds public monorepo
private-monorepo/
├── .gitmodules
├── internal/
│   ├── proprietary-feature/
│   └── customer-specific/
└── public/           # Git submodule
    ├── core/
    └── community-features/

# Configure submodule
git submodule add git@github.com:company/public-repo.git public
git submodule update --init --recursive
```

This allows:
- Public code development in public repo
- Private code references public via submodules
- Reuse CI/CD workflows from public repo
- Clear separation of concerns

**Challenges**:
- Git submodule complexity
- Contributors may be unaware of dual-repo setup
- Workflow configuration "leaks" between repos

### Complete implementation checklist

#### Phase 1: Foundation 
**Repository setup**:
- [ ] Configure dual remotes (private and public)
- [ ] Set `push.default = nothing` to require explicit remotes
- [ ] Create SSH configuration for multiple accounts
- [ ] Establish branch naming conventions
- [ ] Document conventions in CONTRIBUTING.md

**Branch structure**:
- [ ] Create `private-main` and `public-main` branches
- [ ] Configure distinct .gitignore for each branch
- [ ] Set up .gitignores/ directory for automated switching
- [ ] Create post-checkout hook for .gitignore automation

**Security foundations**:
- [ ] Enable GitHub secret scanning with push protection
- [ ] Install git-secrets: `brew install git-secrets`
- [ ] Install gitleaks: `brew install gitleaks`
- [ ] Create .secrets.baseline: `detect-secrets scan > .secrets.baseline`

#### Phase 2: Automation
**Hook framework**:
- [ ] Choose framework (Husky for JS, pre-commit for Python)
- [ ] Install and configure: `npm install --save-dev husky` OR `pip install pre-commit`
- [ ] Create pre-commit hook for secret detection
- [ ] Create pre-push hook for remote verification
- [ ] Test hooks with deliberate violations
- [ ] Document bypass procedures for emergencies

**Helper scripts**:
- [ ] Create smart-push.sh script
- [ ] Create sync-to-public.sh script
- [ ] Create setup-dual-remotes.sh for new team members
- [ ] Add Git aliases: `git config alias.sp '!./smart-push.sh'`
- [ ] Test all scripts with dry runs

#### Phase 3: CI/CD Integration
**GitHub Actions workflows**:
- [ ] Create security-checks.yml for PR validation
- [ ] Create sync-public.yml for automated syncing
- [ ] Configure required status checks
- [ ] Set up GitHub secrets for tokens
- [ ] Test workflows with pull requests

**Branch protection**:
- [ ] Configure branch protection for main branches
- [ ] Require 2+ pull request reviews
- [ ] Require status checks to pass
- [ ] Require CODEOWNERS approval
- [ ] Block force pushes and deletions
- [ ] Test by attempting to push directly

#### Phase 4: Documentation and Training (Week 4)

**Documentation**:
- [ ] Create comprehensive CONTRIBUTING.md
- [ ] Document branch naming conventions
- [ ] Document sync process
- [ ] Create security incident response plan
- [ ] Document bypass procedures

**Team training**:
- [ ] Conduct training session on dual-remote workflow
- [ ] Walkthrough of helper scripts
- [ ] Demonstrate hook enforcement
- [ ] Practice sync-to-public process
- [ ] Share access to runbooks

#### Phase 5: Monitoring and Improvement (Ongoing)

**Monitoring**:
- [ ] Enable GitHub audit log streaming (Enterprise)
- [ ] Configure alerts for security events
- [ ] Regular secret scanning audits
- [ ] Monitor for failed hook checks
- [ ] Track sync failures

**Regular reviews**:
- [ ] Monthly: Review branch protection settings
- [ ] Quarterly: Access control audit
- [ ] Quarterly: Update secret scanning patterns
- [ ] Annually: Comprehensive security audit
- [ ] Update documentation based on lessons learned

### Troubleshooting common issues

#### Hook not executing

**Symptom**: Pre-commit or pre-push hooks don't run

**Solutions**:
```bash
# Check if hook file exists
ls -la .git/hooks/pre-commit

# Ensure hook is executable
chmod +x .git/hooks/pre-commit

# Verify shebang line
head -n 1 .git/hooks/pre-commit
# Should output: #!/bin/bash or #!/bin/sh

# Test hook manually
.git/hooks/pre-commit
```

#### Developers bypassing hooks with --no-verify

**Issue**: Developers use `git commit --no-verify` to skip checks

**Solutions**:
1. Server-side hooks (GitHub Actions required checks)
2. Branch protection rules (prevent direct pushes)
3. Education on why hooks exist
4. Document when --no-verify is acceptable (emergency only)
5. Audit log monitoring for bypasses

#### Secret scanning false positives

**Issue**: detect-secrets or gitleaks flags legitimate strings

**Solutions**:
```bash
# Add to baseline for detect-secrets
detect-secrets scan > .secrets.baseline

# Inline comment for specific false positives
password = "example_placeholder"  # pragma: allowlist secret

# Configure gitleaks allowlist
cat >> .gitleaks.toml << 'EOF'
[allowlist]
description = "Allowlist for false positives"
paths = [
    '''\.example$''',
    '''test/fixtures/'''
]
regexes = [
    '''password\s*=\s*[''"]example[''"]'''
]
EOF
```

#### Merge conflicts in .gitignore

**Issue**: Merging private-main into public-main creates .gitignore conflicts

**Solution**:
```bash
git checkout public-main
git merge --no-commit private-main

# Resolve by keeping public .gitignore
git checkout public-main -- .gitignore

# Review other changes
git status

git commit -m "Merged from private, kept public .gitignore"
```

#### Accidentally pushed secrets to public

**CRITICAL - Immediate response**:

```bash
# 1. REVOKE THE SECRET IMMEDIATELY
# Don't wait to clean history - secret is already compromised

# 2. Clean git history
pip install git-filter-repo
git filter-repo --path secrets/config.yml --invert-paths

# 3. Force push (requires admin)
git push --force --all origin

# 4. Notify all collaborators to re-clone
# Old clones contain the secret in history

# 5. Rotate all related credentials

# 6. Document incident

# 7. Update detection to prevent recurrence
```

### Security incident response plan

#### Detection

**Indicators of compromise**:
- GitHub secret scanning alert
- Third-party tool notification (GitGuardian, Snyk)
- Manual discovery during code review
- External security researcher report
- Unusual API usage patterns

#### Immediate response (within 1 hour)

1. **Confirm the exposure**
   - Which secret?
   - Which repository (private or public)?
   - When was it committed?
   - How many people have access?

2. **Revoke credentials immediately**
   - API keys: Revoke in service console
   - Database passwords: Rotate immediately
   - SSH keys: Remove from authorized_keys
   - OAuth tokens: Revoke application access
   - Certificates: Add to CRL

3. **Assess impact**
   - Was the repository public?
   - How long was secret exposed?
   - Any evidence of unauthorized access?
   - What data could be accessed with this secret?

#### Containment (within 4 hours)

1. **Remove secret from repository**
   ```bash
   git filter-repo --path secrets/leaked.yml --invert-paths
   git push --force --all
   ```

2. **Lock down affected systems**
   - Enable enhanced monitoring
   - Review access logs
   - Restrict access temporarily if needed

3. **Notify stakeholders**
   - Security team
   - System owners
   - Management
   - Customers (if their data at risk)

#### Recovery (within 24 hours)

1. **Verify cleanup**
   - All git clones updated
   - Secret removed from backups
   - Secret no longer appears in searches

2. **Update credentials everywhere**
   - All services using the secret
   - All deployment configurations
   - All team members

3. **Restore normal operations**
   - Monitor for any issues
   - Verify systems functioning correctly

#### Post-incident (within 1 week)

1. **Document incident**
   - Timeline
   - Root cause
   - Actions taken
   - Lessons learned

2. **Update preventive controls**
   - Add pattern to secret detection
   - Update training materials
   - Enhance monitoring

3. **Conduct retrospective**
   - What worked well?
   - What could be improved?
   - Update response plan

### Conclusion and key takeaways

Implementing a hybrid private/public repository system requires layered security, disciplined workflows, and robust automation. **The core principle: never rely on human vigilance alone**—mistakes will happen, so build systems that catch them.

**Essential components for success**:
- **Clear branch structure** with distinct .gitignore files per branch
- **Automated hooks** enforcing remote verification and secret detection
- **Multiple scanning tools** creating defense in depth (Gitleaks, TruffleHog, GitHub scanning)
- **CI/CD automation** for consistent sync processes
- **Branch protection** preventing direct pushes to critical branches
- **Regular audits** of access controls and security configurations

**Three key security principles**:
1. **Assume breach** - Any exposed secret is compromised immediately
2. **Defense in depth** - Multiple tools catch what individual tools miss
3. **Automation over education** - Tools enforce, training reinforces

**Start simple, iterate based on needs**. Begin with basic branch protection and pre-commit hooks, then layer in CI/CD automation and advanced scanning as the team matures. The Android team's recent shift to fully private development demonstrates that hybrid models can evolve—choose patterns that fit your specific needs rather than adopting complexity upfront.

**Most critical action**: Enable GitHub secret scanning with push protection today. This single feature blocks the most common and dangerous mistake—committing secrets to public repositories—before code ever leaves the developer's machine.
  

--
**Critical**
- Remember you goal: **set up a secure dual repository workflow for the browser SDK**
- Focus in the requirements in the scope  