# Overzetten van v1 naar v2

De v1-aanroep is de bron. Lees eerst `SKILL.md`, en daarna het voorbeeld dat past in `$WF/docs/v2/naslag/migratievoorbeelden.md`: Next.js, Python, monorepo, Supabase of Swarm.

## Stappen

1. **Zet v1 naast v2.** Maak een tabel met elke input en elke eigen job van v1, en wat die in v2 wordt. Wat vervalt, staat er met de reden in. De v1-inputs staan in `git -C "$WF" fetch -q --depth 1 origin main && git -C "$WF" show FETCH_HEAD:.github/workflows/<naam>.yml`.
2. **Loop de kennistabel hieronder na.** Elke rij die past, komt in de tabel of in het verslag.
3. **Draai elke check lokaal**, in een schone kloon. v1 sloeg soms checks over en was toch groen; reken op rood bij de eerste run.
4. **Lever in per branch.** `develop` krijgt een `feature/*`-PR, `main` dezelfde workflowbestanden via `hotfix/*`. Bestanden die per branch verschillen (`package.json`, `turbo.json`, `.npmrc`) pas je op elke branch apart aan; kopieer ze niet van `develop` naar `main`.
5. **Verandert de naam van een verplichte check?** De PR blijft dan op de oude naam wachten. Vlak vóór de merge draait een admin `pnpm consumer:setup -- <repo> --checks-from <PR-nummer>`, eerst als dry run. Uitleg: `$WF/docs/v2/naslag/uitrol-in-detail.md#job-ids`.
6. **Na de merge:** `pnpm consumer:setup -- <repo>` als dry run, en daarna doorlichten met `$WF/skills/pursuit-workflows/references/doorlichten.md`.

## Wat v1 anders deed

### CI

| v1 | v2 |
| --- | --- |
| `web-ci`: `run-lint`, `run-typecheck`, `run-test` en `run-build` staan standaard aan, `run-format` uit | `checks: lint typecheck test build`, met `format:check` als `run-format` aanstond. Alleen scripts die bestaan; een vlag zonder script noem je. |
| `backend-ci` zonder `run-python-checks: true` | v1 draaide dan niets en slaagde. In v2 draaien de checks echt. |
| `test-command` met vlaggen | de vlaggen horen in het script `test` |
| geen `test-command`: v1 draaide `test --passWithNoTests` | v2 draait het script zoals het is. Geen tests in de repo → `test` niet in `checks`. |
| `codegen` of `generate-*` in CI | v2 draait alleen scripts: laat `typecheck` of `build` de generator starten, of zet hem in `checks` |
| `onepassword_enabled` in CI | v2 laadt niets vanzelf. Faalt alleen `build` zonder die waarden → `build` uit `checks`, CD bouwt met de echte waarden. Hebben lint, typecheck of test ze nodig → `onepassword-vault` en `onepassword-item`, met `OP_SERVICE_ACCOUNT_TOKEN` op `integration`. |
| `run-supabase-test` | script `"dbtest": "supabase test db"`, `dbtest` in `checks`, `database: supabase`. Met turbo ook de roottask `"//#dbtest": { "cache": false }`. `seed: true` wordt `supabase-seed: true`. |
| Supabase CLI `latest` | exact vastgezet in `package.json`: `pnpm add -D -E supabase@latest`. `[local_smtp]` in `config.toml` vraagt 2.108.0 of nieuwer. |
| Twee CI-bestanden | één `ci.yml`, `name: Continuous Integration`, job `run-ci`. Voor Swarm `run-ci-images` als tweede job in hetzelfde bestand. |
| `node-version` | `.nvmrc`; zonder dat bestand kiest v2 Node 22 |

### CD

| v1 | v2 |
| --- | --- |
| Een deployjob per environment | één `gate` en één `deploy` |
| Start op `push` of op een tag | staging na groene CI op `develop`; productie bij een **gepubliceerde GitHub Release**. Alleen een tag pushen doet niets meer: meld dat. |
| Staging zonder `develop` | die draaide in de praktijk nooit: `branch-targets: ""` en geen `workflow_run` |
| `onepassword_vault` en `onepassword_item` | variabelen `OP_VAULT` en `OP_ITEM` op de environment |
| `ssh-host`, `ssh-user` (vm-cd) | variabelen `VM_SSH_HOST` en `VM_SSH_USER` op de environment |
| `stack-name` (vm-cd) | geef de naam mee die nu draait. Zonder input wordt het `<repo>-<environment>`, en dan start er een tweede stack naast de eerste. |
| `codegen_command: pnpm run x` | `codegen: x` |
| `use-custom-token` alleen in CD | ook in CI, zodra de repo een `@pursuit-amsterdam`-pakket gebruikt |
| `web-cd` naar iets anders dan staging of production | kent `cd-vercel` niet: handwerk |

### Repo

| Onderwerp | Wat mee moet |
| --- | --- |
| `check-pr` | eigen bestand, job `run-check-pr`, `types: [opened, synchronize, reopened, edited]`, zonder `branches:`, `head-ref` en `base-ref` |
| Dependabot | `target-branch: develop` als die er is. Registry `https://npm.pkg.github.com` **zonder pad**, met `token: ${{ secrets.CUSTOM_GITHUB_TOKEN }}`; die ook als Dependabot-secret. Een npm-registry zonder token maakt het hele bestand ongeldig. |
| `.npmrc` | `registry=https://registry.npmjs.org/` erbij, anders vraagt Dependabot elk pakket eerst aan GitHub Packages. Een regel `_authToken=${…}` eruit: CI zet zijn eigen token, lokaal staat het in `~/.npmrc`. |
| CODEOWNERS | de `*`-regel en het seniorteam eruit; blijft er niets over, dan het bestand weg |
| `storybook-cd` | `cd-pages`, met `pages: write` en `id-token: write`; `node-version` vervalt |
| `package.json` | `packageManager` en een `pnpm-lock.yaml`, ook in een Python-map |
| Pakketten | `@pursuit-amsterdam/jest-config` 1.0.1 of nieuwer, met `@testing-library/jest-dom`; bij TypeScript 6 horen `jest` en `@testing-library/jest-dom` in `types` in `tsconfig.json` |
| Losse action op `@main` | naar `@v2` |
