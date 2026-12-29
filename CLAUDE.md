# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

A library of **reusable GitHub Actions composite actions and reusable workflows** for Pursuit-Amsterdam projects. Nothing here runs standalone — other repos consume it by pinning refs like `Pursuit-Amsterdam/workflows/.github/workflows/web-ci.yml@main` or `.../actions/setup-node-pnpm@main`. There is no application, no build, no package to install. The artifacts are the YAML files in `.github/`.

Consumer-facing usage (every input/output, examples) lives in `README.md` — keep it in sync when you change an action/workflow interface.

## Layout

- `.github/actions/<name>/action.yml` — composite actions, single responsibility each (changed-paths, setup-node-pnpm, setup-python, setup-onepassword, setup-services, setup-supabase, setup-version, run-codegen, run-translations, run-docker-build-push, run-image-smoke, deploy-vercel, deploy-swarm).
- `.github/workflows/<name>.yml` — `workflow_call` reusable workflows that compose those actions (ci, ci-images, check-pr, cd-gate, cd-vercel, cd-swarm, cd-supabase, cd-pages, cd-packages, release-draft, release-assets). `self-ci.yml` is this repo's own CI.
- `skills/pursuit-workflows/` — the Claude Code skill `/pursuit-workflows`, which sets up, migrates or reviews a consumer's CI/CD. People link the folder into `~/.claude/skills/`; there is no plugin or marketplace, on purpose. It copies no inputs and reads the rest of itself from a fresh clone of `v2`: paths to this repo are written `$WF/<path>`, and `tests/skill.test.ts` checks that they exist. **Changing an input, a script name or the standard setup → check `skills/pursuit-workflows/` in the same PR.**
- The v1 workflows and actions (web-ci, backend-ci, web-cd, vm-cd, storybook-cd, …) live only on `main`; v1 consumers pin `@main`.

Dependency direction: **workflows → composite actions → third-party actions**. Logic lives in the composite actions; workflows wire inputs/secrets and gate ordering (quality checks before deploy).

## Conventions that aren't obvious

- **Runner**: jobs use `blacksmith-4vcpu-ubuntu-2404` (a Blacksmith self-hosted runner), not `ubuntu-latest`. A job that only reads or decides and is done in seconds (`check-pr`, the gate, `validate`, `stack`, a `pipeline` that sums up other jobs) uses `blacksmith-2vcpu-ubuntu-2404`: Blacksmith bills per started minute and per vCPU. A new label also goes in `.github/actionlint.yaml`.
- **Secrets flow through 1Password**, not raw GH secrets. `setup-onepassword` pulls a vault item, masks the secret fields (`::add-mask::`, escaped, a multiline value line by line), writes every field to `$GITHUB_ENV` (multiline-safe via heredoc), and can additionally emit a NUL-delimited Vercel `--env` args file. Secret = every 1Password type except the plain ones (`STRING URL EMAIL PHONE DATE MONTH_YEAR MENU`); plain fields stay unmasked on purpose, because a masked short value (`WORKER_REPLICAS=3`) is redacted from every log line. Keep secret types masked when editing, and change that type list in both places: the action and `state()` in `scripts/lib/vaults.ts`.
- **`check-pr.sh` is a local mirror of the inline script in `check-pr.yml`.** Edit both together — `check-pr.sh` reads `HEAD`/`BASE`/`HAS_DEVELOP` from env, with defaults on its first three lines, so you can run it locally: `HEAD=feature/x BASE=v2 HAS_DEVELOP=false pnpm pr:check`. `tests/check-pr.test.ts` runs one table of head → base cases through both, so they cannot drift; add a case for every rule you touch.

## Branch & merge model (enforced by check-pr, and used in this repo)

Allowed heads: `main`, `develop`, `acceptance`, `hotfix/*`, `feature/*`, `release/*`, `dependabot/*`, `module-develop/*`, `module-feature/*`, and matching `revert-<n>-*`.

Merge rules: `feature/*` `dependabot/*` `module-develop/*` `main` → `develop`; `hotfix/*` `release/*` `develop` → `main`; `module-feature/*` → `module-develop/*`; `develop` → `release/*`; `develop` → `acceptance`. Stacked PRs (GitHub's stack feature targets the parent branch) are allowed same-prefix: `feature/*` → `feature/*`, `hotfix/*` → `hotfix/*`, `module-feature/*` → `module-feature/*`. In this repo, branch from `v2` (the default branch) and PR to `v2`: see *Working on `v2`*. A repo without `develop` (the config packages) also merges `feature/*` and `dependabot/*` into `main`; check-pr looks that up through the API, `check-pr.sh` has it as `HAS_DEVELOP`.

## Working on `v2`

- `v2` is the branch under development (see `docs/v2/`). Branch `feature/<topic>` from `v2` and open a PR to `v2`; `check-pr` allows `feature/*` and `hotfix/*` into `v*`.
- **A PR to `v2` needs a senior developer** (`@Pursuit-Amsterdam/senior-developers`, admin on the repo): a senior may merge their own PR (the ruleset on `v*` requires one review and lets repo admins bypass it on pull requests only); everyone else asks a senior for the review. That is an agreement: there is no CODEOWNERS (Task 32), so GitHub counts an approval from anyone with write. A green `pipeline` check is required for everyone. A merge to `v2` runs in every repo that calls these workflows.
- Tools you need locally: Node from `.nvmrc` (26; `nvm use`), `pnpm` (Node 25+ no longer ships corepack: install it once with `npm i -g pnpm` under that Node, or `brew install pnpm`; pnpm then switches to the version in `packageManager` itself), `actionlint`, `shellcheck`, and the GitHub CLI `gh` (logged in with access to the org) for the consumer scripts. On macOS: `brew install actionlint shellcheck gh`. Run `pnpm install` once: `typecheck` needs it for the scripts.
- The consumer scripts (`pnpm consumer:audit`, `consumer:inventory`, `consumer:setup`, and `vault:review`) are TypeScript in `scripts/<name>.ts`, run directly by Node (no build step); shared code lives in `scripts/lib/`. Node only strips types, so no enums or namespaces (`erasableSyntaxOnly`). They use the local `gh` login, or `GH_TOKEN`. `check-pr.sh` stays bash. All tests use `node:test`: the scripts' tests next to the code (`scripts/lib/*.test.ts`), the tests of the actions and workflows in `tests/` (they pull a step's `run:` out of the YAML and run it with bash against the fake CLIs in `tests/fakes/<suite>/`; `setup-consumer.test.ts` runs that whole script against a fake GitHub, `tests/github-fake.ts`).
- `pnpm check` (`lint`, `typecheck`, `test`) is exactly what CI runs; run it before you push. Script names follow `<area>:<action>`.

## Testing changes

- `pnpm test` runs every test; one file: `node --test tests/check-pr.test.ts`.
- Branch logic: `tests/check-pr.test.ts` (the whole table), or one case with `HEAD=… BASE=… HAS_DEVELOP=… pnpm pr:check`.
- Action/workflow YAML: `pnpm lint` (actionlint). Shell logic in a step gets a test in `tests/` when it decides something; otherwise rely on a consumer repo's CI against your branch ref.
