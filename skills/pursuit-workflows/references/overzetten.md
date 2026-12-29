# Overzetten van v1 naar v2

De v1-aanroep is de bron. Lees eerst `SKILL.md`, en daarna het voorbeeld dat past in `$WF/docs/v2/naslag/migratievoorbeelden.md`: Next.js, Python, monorepo, Supabase of Swarm.

## Stappen

1. **Zet v1 naast v2.** Maak een tabel met elke input en elke eigen job van v1, en wat die in v2 wordt. Wat vervalt, staat er met de reden in.
   - Welke v1-input wat wordt: `$WF/docs/v2/naslag/ci.md` en `$WF/docs/v2/naslag/cd.md`.
   - De standaardwaarden van v1: `git -C "$WF" fetch -q --depth 1 origin main && git -C "$WF" show FETCH_HEAD:.github/workflows/<naam>.yml`. Een vlag die niet in de aanroep staat, kan in v1 wel aan zijn.
2. **Loop de tabellen hieronder na.** Elke rij die past, komt in de tabel of in het verslag.
3. **Draai elke check lokaal**, in een schone kloon. Reken op rood bij de eerste run: v1 sloeg soms checks over en was toch groen, en een CI die al een tijd rood was, verbergt wat er na de eerste fout komt.
4. **Lever in per branch.** `main` krijgt de workflowbestanden via `hotfix/*`, `develop` dezelfde via een `feature/*`-PR.
   - Bestanden die per branch verschillen (`package.json`, `turbo.json`, `.npmrc`) pas je op elke branch apart aan; kopieer ze niet van `develop` naar `main`.
   - Zet de volgorde in beide PR's: eerst `main`, kort daarna `develop`. Ertussen deployt een merge naar `develop` niets, of twee keer.
5. **Verandert de naam van een verplichte check?** De PR blijft dan op de oude naam wachten. Vlak vóór de merge draait een admin `pnpm consumer:setup -- <repo> --checks-from <PR-nummer>`, eerst als dry run. Dat geldt alleen voor de doelbranch van die PR: bij twee PR's dus twee keer. Uitleg: `$WF/docs/v2/naslag/uitrol-in-detail.md#job-ids`.
6. **Na de merge:** `pnpm consumer:setup -- <repo>` als dry run, en daarna doorlichten met `$WF/skills/pursuit-workflows/references/doorlichten.md`.

## Wat v1 anders deed

### CI

| v1 | v2 |
| --- | --- |
| `web-ci`: `run-lint`, `run-typecheck`, `run-test` en `run-build` staan standaard aan, `run-format` uit | `checks: lint typecheck test build`, met `format:check` als `run-format` aanstond. Alleen scripts die bestaan; een vlag zonder script noem je. |
| `backend-ci` zonder `run-python-checks: true` en zonder `run-supabase-test: true` | v1 draaide dan niets en slaagde. In v2 draaien de checks echt. |
| Een eigen `test-command`, `lint-command` of ander `*-command` | het commando, met zijn vlaggen, hoort in het script zelf |
| geen `test-command`: v1 draaide `test --passWithNoTests` | v2 draait het script zoals het is. Geen tests in de repo → `test` niet in `checks`. |
| `codegen` of `generate-*` in CI | v2 draait alleen scripts: laat `typecheck` of `build` de generator starten, of zet hem in `checks` |
| `onepassword_enabled` in CI | v2 laadt niets vanzelf. Faalt alleen `build` zonder die waarden → `build` uit `checks`, CD bouwt met de echte waarden. Hebben lint, typecheck of test ze nodig → `onepassword-vault` en `onepassword-item`, met `OP_SERVICE_ACCOUNT_TOKEN` op `integration`. |
| `run-supabase-test` | script `"dbtest": "supabase test db"`, `dbtest` in `checks`, `database: supabase`. Met turbo ook de roottask `"//#dbtest": { "cache": false }`. `seed: true` wordt `supabase-seed: true`. Geen pgTAP-tests → `dbtest` niet in `checks`, want een lege suite faalt. Bestaat `dbtest` al, controleer dan wat het doet. |
| Supabase CLI `latest` | exact vastgezet in `package.json`: `pnpm add -D -E supabase@latest`. `[local_smtp]` in `config.toml` vraagt 2.108.0 of nieuwer. |
| Twee CI-bestanden | één `ci.yml`, `name: Continuous Integration`, job `run-ci`. Voor Swarm `run-ci-images` als tweede job in hetzelfde bestand. |
| `node-version` | `.nvmrc` in `working-directory`; zonder dat bestand kiest v2 Node 22 |

### CD

| v1 | v2 |
| --- | --- |
| Een deployjob per environment | één `gate` en één `deploy` |
| Start op `push` of op een tag | staging na groene CI op `develop`; productie bij een **gepubliceerde GitHub Release**. Alleen een tag pushen doet niets meer: meld dat. |
| Staging zonder `develop` | `branch-targets: ""` en geen `workflow_run`. Meld dat staging vervalt. Wil het project staging: eerst een branch `develop` en in Vercel de custom environment `staging`, dan `branch-targets: develop=staging` en `workflow_run` op `develop`. |
| `onepassword_vault` en `onepassword_item` | variabelen `OP_VAULT` en `OP_ITEM` op de environment, **gezet vóór de merge**: zonder `OP_ITEM` deployt v2 zonder die waarden, en zonder foutmelding. Staat er al een andere waarde, dan overschrijf je die niet: meld het verschil. |
| `ssh-host`, `ssh-user` (vm-cd) | variabelen `VM_SSH_HOST` en `VM_SSH_USER` op de environment |
| `stack-name` (vm-cd) | geef de naam mee die nu draait. Zonder input wordt het `<repo>-<environment>`, en dan start er een tweede stack naast de eerste. |
| `codegen_command: pnpm run x` | `codegen: x`. CD draait daarna `typecheck`: dat script moet bestaan. |
| `use-custom-token` alleen in CD | ook in CI, zodra de repo een `@pursuit-amsterdam`-pakket gebruikt |
| `web-cd` naar iets anders dan staging of production | kent `cd-vercel` niet: handwerk |

### Repo

| Onderwerp | Wat mee moet |
| --- | --- |
| `check-pr` | eigen bestand, job `run-check-pr`, `types: [opened, synchronize, reopened, edited]`, zonder `branches:`, `head-ref` en `base-ref` |
| Dependabot | Per kwartaal, met één groep voor alles en zonder majors (`$WF/docs/v2/naslag/standaardinrichting.md`, rij "Dependabot"). `target-branch: develop` als die er is. Registry `https://npm.pkg.github.com` **zonder pad**, met `token: ${{ secrets.CUSTOM_GITHUB_TOKEN }}`; die ook als Dependabot-secret. Een npm-registry zonder token maakt het hele bestand ongeldig. |
| `.npmrc` | `registry=https://registry.npmjs.org/` erbij, anders vraagt Dependabot elk pakket eerst aan GitHub Packages. Een regel `_authToken=${…}` eruit: CI zet zijn eigen token, lokaal staat het in `~/.npmrc`. |
| CODEOWNERS | de `*`-regel en het seniorteam eruit; blijft er niets over, dan het bestand weg. Padregels voor anderen blijven staan: meld wie GitHub dan om een review vraagt. |
| `storybook-cd` | `cd-pages`, met `pages: write` en `id-token: write`; `node-version` vervalt |
| `package.json` | `packageManager` en een `pnpm-lock.yaml`, ook in een Python-map |
| Pakketten | `@pursuit-amsterdam/jest-config` 1.0.1 of nieuwer, met `@testing-library/jest-dom`; bij TypeScript 6 horen `jest` en `@testing-library/jest-dom` in `types` in `tsconfig.json` |
| Losse action die in `$WF/.github/actions` staat, zoals `setup-node-pnpm` | alleen de ref naar `@v2`; `@main` mag ook blijven. `run-codegen` heeft in v2 andere inputs. |
| `run-pnpm-build-test`, `run-python-checks`, `run-supabase-test` | bestaan niet in v2: scripts in `checks`, met `database: supabase` voor de databasetests |
| `deploy-supabase` | bestaat niet in v2: `$WF/.github/workflows/cd-supabase.yml` |
