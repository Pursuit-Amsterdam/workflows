<a id="plan"></a>

# Implementatieplan workflows v2

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Doel:** de workflows uit het v2-ontwerp bouwen op de branch `v2`, bewijzen op een voorbeeldrepo en zeven testrepo's, en daarna elke repo laten overstappen.

**Aanpak:** in zeven plakken. Elke plak eindigt met iets dat in een echte repo draait, en pas daarna begint de volgende. De concept-YAML in de naslag is het uitgangspunt van elke taak; een taak kopieert het blok, past het aan wat de review heeft bijgesteld, en bewijst het op de voorbeeldrepo. Taken die werk buiten deze repo vragen (environments, secrets, een Supabase-account) staan apart gemarkeerd met **handwerk**, omdat een agent ze niet kan uitvoeren.

**Techniek:** GitHub Actions (reusable workflows, composite actions, `actions/github-script`), bash, `actionlint`, `shellcheck`, `gh`.

**Spec:** [docs/v2](README.md), vooral [beslissingen](beslissingen.md#decided), [ci](naslag/ci.md), [cd](naslag/cd.md), [bouwstenen](naslag/bouwstenen.md), [standaardinrichting](naslag/standaardinrichting.md) en [uitrol in detail](naslag/uitrol-in-detail.md). De concept-YAML van vóór de bouw is op 27 oktober 2026 weggehaald: de bestanden in `.github/` zijn de bron.

## Stand van zaken (20 oktober 2026, einde dag)

> De actuele stand per repo, en wat `v2` nog mist, staat in [voortgang](voortgang.md#progress).

**Af:**

- **Plak 0–2** (Task 1–12): `v2` is beschermd en test zichzelf; `ci.yml`, `ci-images.yml` en de gate staan erop; de gate is met 21 scenario's getest.
- **Plak 3, CD naar Vercel** (Task 13–15): `run-codegen`, `deploy-vercel`, `cd-vercel`; pursuit-website-2025 draait op `v2`, ook in productie (release v2026.10.20).
- **Vertalingen-CMS** (Task 21): `run-translations`, de job `tms-sync` in CI, de CMS-stappen in cd-vercel, de CMS-dispatch in de gate (productie opt-in met `cms-production`). Op `v2`: integrators-website-2025, tms-test en het CLI-pakket translations-management-js.
- **GitHub Pages** (Task 23): `cd-pages`; tellr-website draait helemaal op `v2` (CI, CD naar Vercel, Storybook).
- **Template** (Task 15b): template-nextjs-vercel helemaal op `v2`, met `develop`; deployt zelf nooit.
- **Pakketten** (Task 22, 22b): `cd-packages`; op `v2`: jest-config, eslint-config, prettier-config, typescript-config, web-essentials-cli, web-essentials-js, text-extract, translations-management-js.

**Open:**

- **Plak 4, CD naar Swarm** (Task 16–18): `deploy-swarm` met `pre-deploy`, `cd-swarm`, gp-container-tracking-webapp en gp-map-webapp.
- **Plak 5, de rest** (Task 19, 20): `cd-supabase` (machine-account is handwerk), Deno-typecheck in CI.
- **Plak 6** (Task 24–29): het audit-, inricht- en migratiescript, de README op `v2`, v1 weg van `v2`, de default branch op `v2`, en de blueprint-familie (groep C).
- **Pakketten, release-flow** (Task 22c, 22 oktober 2026): `release-draft.yml` staat in alle negen pakketrepo's (banner-kit en de acht andere); een senior publiceert de draft die na een versiebump klaarstaat. De vijf banner-repo's volgen in Task 22d: PR's met review, Pages bij een release, en eerst banner-kit 0.10.0 met een preview-map zonder de interne notities.
- **Wacht op de volgende release** (geen werk, alleen controleren): de eerste productiedeploy via `v2` van integrators-website-2025 en tms-test, en de eerste publicatie via `cd-packages` van elk pakket.
- **Nog op v1:** translations-management-dashboard en de andere Vercel-sites, web-essentials-py (Python-pakket; cd-packages is alleen npm; plan in Task 22e).

**Bijgesteld onderweg** (zie de taken en [beslissingen](beslissingen.md#decided)):

- seniors mogen hun eigen PR mergen, een junior laat reviewen door een senior; per beschermde branch twee rulesets (checks zonder bypass, review met bypass voor admins); up-to-date alleen verplicht op `main` van een repo zonder `develop` (anders blokkeert elke PR tussen twee beschermde branches, zoals `develop` → `main` en `main` → `develop`);
- staging op Vercel is het custom environment `staging` (`--target=staging`); deploy-vercel weigert alles behalve `staging` en `production`;
- de gate wacht bij een release of handmatige start op CI die nog loopt (hooguit 20 minuten);
- het CMS start deploys met `workflow_dispatch` (`environment`, `release_id`) op het CD-bestand uit zijn projectinstelling; de standaardnamen zijn `ci.yml` en `cd.yml`;
- check-pr laat in een repo zonder `develop` `feature/*` en `dependabot/*` naar `main`; cd-packages negeert `+N` in de tag;
- `ci.yml` telt bij turbo alleen workspace-pakketten en geeft turbo de remote base voor `--affected`; `use-custom-token` zonder secret faalt met een melding.

**Buiten het plan opgelost:** `@pursuit-amsterdam/jest-config` 1.0.1 (Pursuit-Amsterdam/jest-config#4); `lint` in web-essentials-cli (eslint ontbrak als dependency); verlopen `CUSTOM_GITHUB_TOKEN`s in web-essentials-js en tms-test vervangen. De PAT per repo is vervangen door één gedeelde PAT op de environments (2 november 2026, [beslissingen](beslissingen.md#decided)).

**Buiten het plan, nog open:**

- TypeScript 6 laadt `@types/*` niet meer vanzelf; projecten met tests hebben `"types": ["jest", "@testing-library/jest-dom"]` nodig. Kandidaat voor `@pursuit-amsterdam/typescript-config`.
- `@pursuit-amsterdam/jest-config` declareert `identity-obj-proxy` en `jest-transform-stub` niet, terwijl de `react`-preset ze gebruikt; `ts-jest` 29 wil `typescript <6`.
- Pursuit-Amsterdam/jest-config heeft 34 Dependabot-meldingen op `main`.

## Vaste regels voor elke taak

- Werk op `v2`: een branch `feature/<taak>` vanaf `v2`, PR naar `v2`. Nooit naar `main`.
- Runner: `blacksmith-4vcpu-ubuntu-2404`; een job die alleen leest of beslist en binnen seconden klaar is `blacksmith-2vcpu-ubuntu-2404` (Task 41). Interne refs: `Pursuit-Amsterdam/workflows/.github/...@v2`, nooit `./` en nooit `@main`.
- Externe actions op een vaste commit met de versie als commentaar (`@3d3c42e… # v7.0.1`).
- Inputnamen kebab-case. YAML en commentaar in het Engels; docs in het Nederlands.
- `actionlint` en `shellcheck` schoon, op de bekende runnerlabel-waarschuwing na.
- Een workflow die door zijn instellingen niets doet, faalt met een melding (principe 2).
- Commits conventioneel (`feat:`, `fix:`, `docs:`, `ci:`), zonder attributie-trailers.
- Elke taak eindigt met een groene run in de voorbeeldrepo of een testrepo; "het lint" is niet genoeg.

## Review Focus

Vijf situaties die de spec impliceert maar geen taak vanzelf test. Elke regel heeft zijn test in de taak die de code bezit.

1. **Een release op een tag die niet op `main` staat** (per ongeluk getagd op `develop`): de gate vindt een groene push-run op die commit en deployt develop-code naar productie. Verwacht: rood, "tag is not on main". Test in Task 11.
2. **Een prerelease** vuurt ook `release: published`: cd-vercel zou een prerelease naar productie deployen. Verwacht: de gate slaat een prerelease over, tenzij `allow-prerelease: true` (cd-packages, voor de `next`-tag). Test in Task 11.
3. **Een releasetag zonder `v`** (`1.4.0`): de branchregel `v*` van `production` weigert de job met een onduidelijke melding. Verwacht: de gate faalt eerst, met "tag must match v*". Test in Task 11.
4. **Een deploy naar een environment dat nog niet bestaat** (eerste push naar `acceptance`): GitHub maakt het environment aan zonder regels, en de deploy gaat door. Verwacht: het auditscript meldt een environment zonder branchregels, en `setup-consumer.sh` maakt de environments met regels aan vóór de eerste run. Test in Task 24 en 25.
5. **Een CMS-verzoek voor een branch die niet bestaat** (`environment: acceptance` zonder `acceptance`-branch): `getBranch` geeft 404 en de gate valt om met een stacktrace. Verwacht: rood met "branch acceptance does not exist". Test in Task 11.

---

## Plak 0: fundament van `v2`

Na deze plak is `v2` beschermd, test hij zichzelf, en bestaat de voorbeeldrepo.

### Task 1: check-pr kent `v*` en leest het event

**Bestanden:**
- Wijzig: `.github/workflows/check-pr.yml`
- Wijzig: `check-pr.sh`

**Interface:** `check-pr.yml` houdt `workflow_call` en de job-id `pipeline`, maar zonder inputs: `HEAD` en `BASE` komen uit `github.event.pull_request.head.ref` en `.base.ref`. Geen checkout. `head-ref` en `base-ref` blijven tijdelijk gedeclareerd als optioneel en ongebruikt, zodat v1-aanroepers op `@v2` niet met `startup_failure` breken; ze verdwijnen in Task 28.

- [x] Stap 1: voeg in `check-pr.sh` de regels toe: `v[0-9]+` is een geldige head en base; `feature/*`, `hotfix/*` en `revert-<n>-(feature|hotfix)/*` mogen naar `v*`; `v*` zelf mag nergens heen. Zet bovenaan een reeks testgevallen als commentaar: `feature/x → v2 ✅`, `develop → v2 ❌`, `v2 → main ❌`, `v2 → develop ❌`.
- [x] Stap 2: draai `./check-pr.sh` met elk van die vier combinaties in `HEAD`/`BASE` en controleer de exitcode (0, 1, 1, 1).
- [x] Stap 3: zet dezelfde regels in `check-pr.yml`, vervang de inputs door de event-velden, verwijder de checkout.
- [x] Stap 4: `actionlint .github/workflows/check-pr.yml` en `shellcheck check-pr.sh`.
- [x] Stap 5: commit `feat(check-pr): allow v* as base and read head/base from the event`.

### Task 2: eigen CI van deze repo

**Bestanden:**
- Maak: `package.json` (deze repo volgt zijn eigen besluit: de scripts zijn de namen van wat CI en mensen draaien), met `packageManager: pnpm@<huidig>`, `private: true`, en scripts:
  - `lint`: `actionlint && shellcheck check-pr.sh scripts/*.sh`
  - `test`: `scripts/check-pr-cases.sh`
  - `audit:consumers`: `scripts/audit-consumers.sh` (Task 24; argumenten via `pnpm audit:consumers -- gp-map-webapp`; niet `audit`, dat is een ingebouwd pnpm-commando)
  - `audit:consumers:remote`: `gh workflow run audit-consumers.yml --ref v2` (Task 24)
  - `setup-consumer`: `scripts/setup-consumer.ts` (Task 25)
  - `migrate-consumer`: `scripts/migrate-consumer.sh` (Task 26)
  Plus een lege `pnpm-lock.yaml` en `.nvmrc` met `22`. De scripts voor Task 24–26 mogen er nu al in staan; ze falen met "no such file" tot die taak klaar is.
- Maak: `.github/workflows/self-ci.yml` met `name: Continuous Integration`, trigger `pull_request` en `push` op `v2`, één job `pipeline`.
- Maak: `scripts/check-pr-cases.sh`: draait `check-pr.sh` voor een tabel van `HEAD BASE verwacht` en faalt bij één afwijking.

**Interface:** de check heet `pipeline` (job-id), dus de verplichte check in Task 3 is `pipeline`. Lokaal en in CI is het commando hetzelfde: `pnpm lint` en `pnpm test`.

- [x] Stap 1: schrijf `scripts/check-pr-cases.sh` met minstens de vier gevallen van Task 1 plus de bestaande regels (`feature/x → develop ✅`, `hotfix/x → main ✅`, `feature/x → main ❌`, `develop → acceptance ✅`). Het script zet `HEAD`/`BASE` via `sed` in een kopie van `check-pr.sh` in `$RUNNER_TEMP` en vergelijkt de exitcode.
- [x] Stap 2: draai het lokaal; verwacht `8 cases, 0 failures`.
- [x] Stap 3: `self-ci.yml`: checkout, `pnpm/action-setup` op vaste commit, actionlint installeren via het downloadscript van rhysd op een vaste commit (`shellcheck` staat op de runner), dan `pnpm lint` en `pnpm test`. Een `.github/actionlint.yaml` met het Blacksmith-label onder `self-hosted-runner.labels`, zodat `pnpm lint` schoon is.
- [x] Stap 4: open de PR naar `v2`; verwacht één groene check `pipeline`.
- [x] Stap 5: commit `ci: lint workflows and test check-pr on every PR`.

### Task 3: bescherming van `v2` (**handwerk**)

**Bron:** [uitrol in detail, Bescherming van v2](naslag/uitrol-in-detail.md#rollout).

- [x] Stap 1: `CODEOWNERS` in `.github/` met `/.github/ @Pursuit-Amsterdam/platform` en `/scripts/ @Pursuit-Amsterdam/platform` (team naar keuze; één regel per pad).
- [x] Stap 2: `.github/dependabot.yml` met `package-ecosystem: github-actions`, `target-branch: v2`, wekelijks.
- [x] Stap 3: ruleset in de repo-instellingen voor `refs/heads/v*`: PR verplicht, 1 review, code-owner-review, verplichte check `pipeline` (bron: GitHub Actions), geen force push, geen delete.
- [x] Stap 4: test: een push rechtstreeks naar `v2` wordt geweigerd; een PR zonder groene `pipeline` is niet te mergen.
- [x] Stap 5: commit `chore: add CODEOWNERS and Dependabot for v2`.

### Task 4: de voorbeeldrepo `workflows-example` (**handwerk** voor het aanmaken)

**Repo:** `Pursuit-Amsterdam/workflows-example`, privé, branches `main` en `develop`, default `main`.

**Inhoud (Task 4 maakt de basis; latere taken voegen toe):**
- `package.json` met `packageManager: pnpm@<huidig>`, scripts `lint`, `typecheck`, `test`, `build` die elk `node -e "console.log('<naam> ok')"` doen; `pnpm-lock.yaml`; `.nvmrc` met `22`.
- `backend/pyproject.toml` (naam `example-backend`, geen dependencies), `backend/uv.lock`, `backend/.python-version` met `3.12`, `backend/package.json` met `"lint": "uv run python -c 'print(1)'"`.
- `.github/workflows/check-pr.yml` dat `check-pr.yml@v2` aanroept vanuit job `run-check-pr`, op `pull_request` met `types: [opened, synchronize, reopened, edited]`.
- `README.md`: "Dit is de testrepo van Pursuit-Amsterdam/workflows; elke workflow op v2 wordt hier eerst bewezen."

- [x] Stap 1: maak de repo en de bestanden; branchprotectie op `main` en `develop` volgens de [standaardinrichting](naslag/standaardinrichting.md#consumer-config), nog zonder verplichte CI-check (die komt in Task 9).
- [x] Stap 2: open een PR `feature/hello → develop`; verwacht `run-check-pr / pipeline` groen.
- [x] Stap 3: open een PR `feature/hello → main`; verwacht rood.

---

## Plak 1: CI

Na deze plak draait `ci.yml@v2` in de voorbeeldrepo en in template-nextjs-vercel.

### Task 5: bestaande actions op orde

**Bestanden:**
- Wijzig: `.github/actions/setup-node-pnpm/action.yml`
- Wijzig: `.github/actions/setup-python/action.yml`
- Wijzig: `.github/actions/setup-onepassword/action.yml`, `setup-version`, `run-docker-build-push`, `deploy-vercel`, `deploy-swarm`, `run-supabase-test` (alleen pinnen)

**Interface:** `setup-node-pnpm` krijgt input `working-directory` (default `.`); de install wordt `pnpm install --frozen-lockfile` in die map; `.npmrc` wordt in die map geschreven. `setup-python` draait `uv sync --frozen`. Bestaande inputnamen en outputs blijven.

- [x] Stap 1: pin elke `uses:` in alle bestaande actions op een commit met versiecommentaar (`pnpm/action-setup`, `actions/setup-node`, `astral-sh/setup-uv`, `1password/*`, `supabase/setup-cli`, `docker/*`).
- [x] Stap 2: voeg `working-directory` toe aan `setup-node-pnpm` en zet `--frozen-lockfile`; `uv sync --frozen` in `setup-python`.
- [x] Stap 3: `actionlint`; verwacht alleen de runnerlabel-waarschuwing.
- [x] Stap 4: test in de voorbeeldrepo met een tijdelijke workflow die `setup-node-pnpm@feature/<taak>` aanroept met `working-directory: backend`; verwacht een install zonder fout en een `.npmrc` in `backend/`. Verwijder de tijdelijke workflow weer.
- [x] Stap 5: commit `feat(actions): pin external actions, frozen installs, working-directory for pnpm`.

### Task 6: `setup-services` en `setup-supabase`

**Bestanden:**
- Maak: `.github/actions/setup-services/action.yml` uit het concept (blok `setup-services`).
- Maak: `.github/actions/setup-supabase/action.yml`: de stappen `Check for Supabase directory changes` tot en met `Start Supabase local services` uit `run-supabase-test/action.yml`, plus outputs `started`, `db-url`, `api-url`, `anon-key`, `service-role-key`, en een stap die `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` naar `$GITHUB_ENV` schrijft. CLI-versie: `supabase/setup-cli` zonder `version`, met een voorafgaande stap die faalt als `supabase` geen devDependency in `package.json` is.

**Interface (gebruikt door Task 7, 8, 15, 18, 20):** inputs `database`, `redis`, `supabase-seed`, `supabase-skip-unchanged`, `postgres-*`, `onepassword-vault`, `onepassword-item`, `onepassword-token`, `onepassword-export-for-vercel`, `onepassword-export-build-args`; outputs `database-url`, `supabase-started`, `build-args`.

- [x] Stap 1: schrijf beide actions; `actionlint` + `shellcheck` op de scripts erin.
- [x] Stap 2: test in de voorbeeldrepo met een tijdelijke workflow: `database: postgres` → `psql "$DATABASE_URL" -c 'select 1'` slaagt; `redis: true` → `redis-cli -u "$REDIS_URL" ping` geeft `PONG`; `database: banana` → de validatiestap faalt met de melding; `onepassword-item: x` zonder vault → faalt vóór er iets gestart is.
- [x] Stap 3: commit `feat(actions): add setup-services and split setup-supabase from run-supabase-test`.

**Uitbreiding (23 oktober 2026): `setup-onepassword` maskeert alleen nog wachtwoordvelden, en kan meerregelige velden aan.** Twee dingen die op `main` open staan of daar nooit opvielen:
- **PR #23 op `main`** (`hotfix/mask-concealed-fields-only`, 8 september 2026, bewust draft): de action maskeert elk veld, ook platte config. GitHub redigeert een gemaskeerde waarde overal in de output, dus `WORKER_REPLICAS=3` in de gp-map-kluis haalde elke `3` uit alle logs en samenvattingen. Fix: dezelfde `CONCEALED`-test die al bepaalt wat in een image mag, ook op de maskeerregel. Staat **niet** op `v2`; `v2` verschilt van `main` alleen in de vastgepinde action-versies, en via `setup-services` zit de action in elke `ci-*` en `cd-*`.
- **Meerregelige velden** (gevonden 22 oktober 2026 bij het certificaat-onderzoek, Task 16): `jq -r` geeft een meerregelige waarde als losse regels, `mapfile` maakt er losse entries van (regel twee wordt een variabele `MIIB`, regel drie krijgt de naam `-----END CERTIFICATE-----`), en `::add-mask::` maskeert alleen de eerste regel. Nog niet opgevallen, dus geen item in gebruik heeft zo'n veld.

Voorwaarde voor #23, uit de draft-opmerking: eerst elke kluis nalopen, want een geheim dat als platte tekst in een item staat komt daarna in de logs. Daarvoor `scripts/review-vaults.ts` (`pnpm review-vaults`): verzamelt per repo de items uit `OP_VAULT`/`OP_ITEM` op de environments en uit de `onepassword_*`-inputs in de v1-YAML, leest ze met de `op`-CLI van een mens met toegang tot alle kluizen, en toont per veld alleen label, type en lengte van de waarde, nooit de waarde. Elk veld staat erin met zijn staat, `concealed` of `plain`; een `!` met uitleg bij platte tekst met een label dat op een geheim lijkt (naar wachtwoord zetten) en bij korte waarden (die beschadigen de logs zolang ze gemaskeerd worden; een kort wachtwoordveld blijft dat ook na #23). `--list` toont alleen welke repo welk item gebruikt. Gp-map is al nagelopen (#23).

- [x] Stap 4 (23 oktober 2026): `scripts/review-vaults.ts` plus `scripts/lib/vaults.ts` met tests (`node --test`: de inputs uit v1- en v2-YAML, `${{ vars.* }}` overgeslagen, de labelregels, de korte waarden). `--list` op vier repo's: zeven items, waaronder het staging-item van tellr dat ook in `ci.yml` staat.
- [x] Stap 5 (**handwerk**, 12 november 2026): `pnpm review-vaults` over alle repo's, door de CTO; platte-tekstvelden die geheim zijn op wachtwoord gezet, korte wachtwoordvelden naar platte tekst of langer. De veldtypes in alle kluizen kloppen.
- [x] Stap 6 (12 november 2026, #158): #23 en de meerregelige fix samen in `setup-onepassword` op `v2`: velden als `@base64` uit `jq`, per veld decoderen, alleen `CONCEALED` maskeren en per regel; een cases-script tegen een nep-`op` (CONCEALED gemaskeerd, platte tekst niet, een PEM heel door `GITHUB_ENV`). Pas na stap 5. Op `main` blijft #23 aan Bas. Erbij: een willekeurige heredoc-delimiter voor `GITHUB_ENV`, en een meerregelig plat veld blijft met een waarschuwing buiten de build-args (die lijst is één regel). Na `/code-review` (bevindingen 1–7): maskeren volgt een lijst van platte types, zodat `SSHKEY` en `OTP` ook gemaskeerd worden en nooit build-arg zijn (`state()` in `review-vaults` volgt dezelfde lijst); de mask ge-escaped; regels van 4 tekens of minder van een meerregelig geheim niet gemaskeerd; een label dat geen variabelenaam is overgeslagen met een waarschuwing; `jq --raw-output0` naar een bestand in plaats van base64 in een process substitution, zodat een fout de stap laat falen; afsluitende regeleinden weg. `tests/setup-onepassword.test.ts`: zeven cases, zes rood op de eerste versie van #158. Bewezen op gp-map staging (12 november 2026): run 41431311104, attempt 3 (`v2` op `f1438cd`, na #158) tegen attempt 2 (`9748a91`, de oude action), dezelfde gp-map-commit, beide groen. 25 velden, dezelfde 17 build-args, nu leesbaar; logregels met `***` van 3032 naar 473, en dat zijn alleen nog de geheimen (`DATABASE_URL`, `JWT_SECRET_KEY`, `AUTH_SECRET`, `WE_SECRET_KEY`, `BACKUP_BLOB_SAS_URL` en dergelijke); config leesbaar (`WORKER_REPLICAS`, `APP_HOST`, `NEXT_PUBLIC_*`, de lokale `DATABASE_URL`); de buildx-regels heel (7 met `***`, nu 0); geen waarschuwingen.

### Task 7: `ci.yml`

**Bestanden:**
- Maak: `.github/workflows/ci.yml` uit het concept-blok `ci.yml`, met `working-directory` doorgegeven aan `setup-node-pnpm`.

**Interface:** inputs volgens [ci.md](naslag/ci.md#ci); job-id `pipeline`; secrets `OP_SERVICE_ACCOUNT_TOKEN`, `CUSTOM_GITHUB_TOKEN`, `TMS_URL`, `TMS_API_KEY` optioneel. De `tms-sync`-stap komt in Task 21; laat de input gedeclareerd en de stap weg.

- [x] Stap 1: schrijf `ci.yml`; `actionlint`.
- [x] Stap 2: voorbeeldrepo: `.github/workflows/ci.yml` met `name: Continuous Integration`, trigger `push` op `main`/`develop` en `pull_request`, job `run-ci` → `ci.yml@feature/<taak>` met `checks: lint typecheck test`. Verwacht groen, met in de log de drie `ok`-regels en `Setup Python (uv)` uitgevoerd (de `backend/pyproject.toml`).
- [x] Stap 3: negatieve tests, elk één commit op een PR-branch van de voorbeeldrepo: `checks: ""` → rood "checks is empty"; `checks: lint nonexistent` → rood met `nonexistent` in de melding; `working-directory: nope` → rood "no package.json".
- [x] Stap 4: turbo-test: voeg in de voorbeeldrepo `turbo.json` en `pnpm-workspace.yaml` met `packages: [backend]` toe op een PR-branch; verwacht `pnpm turbo run … --affected` in de log en alleen het gewijzigde pakket. Houd dit in de repo (de voorbeeldrepo is vanaf nu een monorepo, met pakketten `web/` en `backend/` en root-scripts die naar turbo doorgeven). "Alleen het gewijzigde pakket" toets je met een PR die alleen `web/` wijzigt, ná de merge van de turbo-opzet: een PR die de root wijzigt, maakt alle pakketten affected. Gevonden en gerepareerd tijdens deze stap: een check die alleen als root-doorgeefscript bestaat, draaide nul taken en werd groen; nu telt `ci.yml` alleen workspace-pakketten plus `//#<taak>` uit `turbo.json`. En: `--affected` filterde in eerste instantie niet, omdat turbo in Actions `GITHUB_BASE_REF` als lokale branch zoekt; `ci.yml` zet nu `TURBO_SCM_BASE=origin/<base>`.
- [x] Stap 5: zet de ref in de voorbeeldrepo op `@v2` zodra de PR gemerged is; commit in deze repo `feat: add ci.yml, the one CI workflow for every repo`.

### Task 8: `run-image-smoke` en `ci-images.yml`

**Bestanden:**
- Maak: `.github/actions/run-image-smoke/action.yml` (concept-blok).
- Maak: `.github/workflows/ci-images.yml` (concept-blok, met `build-env` en de merge-base-vergelijking).

**Interface:** inputs volgens [ci.md](naslag/ci.md#ci-images); jobs `stack`, `images`, `pipeline`.

- [x] Stap 1: voorbeeldrepo krijgt `docker-stack.base.yml` (één service `web`, image `${WEB_IMAGE:?}`), `web/Dockerfile` (`FROM python:3.12-alpine@sha256:…`, `CMD python -m http.server 8080`), en in `ci.yml` een tweede job `run-ci-images` → `ci-images.yml@feature/<taak>` met `stack-file`, `stack-env: WEB_IMAGE=example`, en één image met `port: 8080`, `health-path: /`, `paths: [web/**]`.
- [x] Stap 2: verwacht: `stack` groen, `images` groen met "healthy: /", `pipeline` groen; twee checks `run-ci / pipeline` en `run-ci-images / pipeline`.
- [x] Stap 3: negatieve tests: PR die alleen `README.md` wijzigt → images-job meldt "No changes under: web/**" en slaagt; `stack-file` en `images` allebei leeg → rood "Neither stack-file nor images"; `${MISSING:?}` in het stackbestand zonder `stack-env` → `stack` rood.
- [x] Stap 4: commit `feat: add ci-images.yml and run-image-smoke`.

### Task 9: verplichte checks in de voorbeeldrepo (**handwerk**)

- [x] Stap 1: maak `run-check-pr / pipeline`, `run-ci / pipeline` en `run-ci-images / pipeline` verplicht op `main` en `develop`, bron GitHub Actions, up-to-date verplicht.
- [x] Stap 2: test: een PR met een rode `lint` is niet te mergen, ook niet met `--admin`. Daarvoor staan de checks in een eigen ruleset zonder bypass; de review staat in een tweede ruleset waarin admins (seniors) hem mogen overslaan.

### Task 10: eerste echte repo: template-nextjs-vercel op `ci.yml@v2`

**Bron:** [migratievoorbeelden](naslag/migratievoorbeelden.md#migration). **Handwerk:** branchprotectie van de template volgens de standaard (nu: geen verplichte checks, force push toegestaan).

- [x] Stap 1: PR in template-nextjs-vercel: `web-ci.yml@main` → `ci.yml@v2` met `checks: lint typecheck test build` (eerst zonder `test`, zie hieronder), `use-custom-token: true`; `check-pr` naar `@v2` zonder `head-ref`/`base-ref`; `name: Continuous Integration`.
- [x] Stap 2: verwacht groen; controleer dat de scripts echt draaien (log). Er was geen v1-run om de duur mee te vergelijken: de v1-CI was sinds februari rood bij de install.
- [x] Stap 3: verplichte checks en bescherming zetten; merge.

Gevonden in de template:

- PR #24: `CUSTOM_GITHUB_TOKEN` ontbrak, waardoor de install al sinds februari met een 403 faalde; daarna een echte lintfout (importvolgorde). `test` bleef eerst buiten `checks`: de template had geen tests, en `@pursuit-amsterdam/jest-config` 1.0.0 kon zijn eigen `setup.js` (ESM in `node_modules`) niet laden.
- Pursuit-Amsterdam/jest-config#4, gepubliceerd als 1.0.1: `setup.js` in CommonJS, `@testing-library/jest-dom` als peer, jest 30 toegestaan.
- PR #25: jest-config 1.0.1, `@testing-library/{react,dom,jest-dom}`, `@types/jest`, een starttest voor `page.tsx`, en `"types": ["jest", "@testing-library/jest-dom"]` in `tsconfig.json` (TypeScript 6 laadt `@types` niet meer vanzelf). `test` staat weer in `checks`; de push-run op `main` is groen met 2 tests.


---

## Plak 2: de gate

Na deze plak slaagt het [testplan](naslag/uitrol-in-detail.md#gate-tests) in de voorbeeldrepo.

### Task 11: `cd-gate.yml`

**Bestanden:**
- Maak: `.github/workflows/cd-gate.yml` uit het concept-blok, plus de vier aanvullingen uit de Review Focus.

**Interface (gebruikt door elke cd-aanroeper):** inputs `required-workflows` (default `Continuous Integration`), `branch-targets` (default `develop=staging acceptance=acceptance`), `allow-prerelease` (boolean, default `false`); outputs `proceed`, `target`, `sha`; job-id `gate`; permissions `actions: read`, `contents: read`.

- [x] Stap 1: schrijf de workflow; het script uit het concept, aangevuld met:
  - `release`: `if (p.release.prerelease && !ALLOW_PRERELEASE) return skip('prerelease …')`; tag moet `/^v\d/` matchen, anders `fail('tag must match v*: production only allows those tags')`; `compareCommits({basehead: 'main...' + sha}).status` moet `identical` of `behind` zijn, anders `fail('tag … is not on main')`.
  - `repository_dispatch`: `getBranch` in `try/catch` → `fail('branch … does not exist in this repo')`.
- [x] Stap 2: haal het script uit de YAML (`python3 -c 'import yaml…'`) en draai `node --check`; `actionlint`.
- [x] Stap 3: voorbeeldrepo: `.github/workflows/cd.yml` volgens het [voorbeeld in bouwstenen](naslag/bouwstenen.md#gate), met een job `deploy` die geen reusable workflow aanroept maar `runs-on` + `environment: ${{ needs.gate.outputs.target }}` + `run: echo "deploy ${{ needs.gate.outputs.sha }} to ${{ needs.gate.outputs.target }}"`. Environments `staging` (branch `develop`), `production` (tags `v*`) en `acceptance` (branch `acceptance`) aanmaken, plus de branch `acceptance` en de tag-ruleset op `v*` (alleen admins). Gedaan op 20 oktober; verplichte reviewers kunnen niet op het Team-plan.
- [x] Stap 4: loop 21 scenario's af en noteer per scenario de run-id: de 17 uit het [testplan](naslag/uitrol-in-detail.md#gate-tests) (S1–S17) plus vier nieuwe (S18–S21, Task 12 zet ze in het testplan): tag op `develop` → rood "not on main"; prerelease → overgeslagen; tag `1.0.0` → rood "must match v*"; `tms-deploy` met `environment: acceptance` vóór de branch bestaat → rood "does not exist".
- [x] Stap 5: commit `feat: add cd-gate.yml`. (PR #45, gemerged; de voorbeeldrepo gebruikt nu `cd-gate.yml@v2`, run 39400403750.)

Voortgang stap 4 (scenario's in workflows-example, run-id's):

- [x] S1 merge naar `develop` → `workflow_run` → staging op de merge-commit — 39395523841
- [x] S2 CI afgebroken → CD overgeslagen (grijs); CI re-run groen → staging — 39397368935, 39397533319
- [x] S3 PR geopend → geen CD-run
- [x] S4 merge naar `main` → CI groen, geen CD-run
- [x] S5 release `v0.1.0` op groene `main` → productie — 39395710059
- [x] S6 release vóór CI klaar → rood "CI not finished"; re-run na groene CI → productie — 39396424750
- [x] S7 handmatig vanaf de tag van de nieuwste release → productie — 39395784079
- [x] S8 handmatig vanaf een oudere tag → rood "not the latest release" — 39396611026
- [x] S9 handmatig vanaf `develop` → staging — 39393426886; vanaf `main` → rood — 39393838510
- [x] S10 handmatig vanaf `feature/x` → rood "no environment for branch" — 39393504131
- [x] S11 twee CI-workflowbestanden, beide groen → precies één deploy; de eerst klare slaat over ("still running … its completion starts its own gate") — 39398626512, 39398676195
- [x] S12 twee CI-workflowbestanden, één rood → geen deploy: één run grijs, één met waarschuwing "CI Second did not succeed" — 39398963648, 39399020028
- [x] S13 `required-workflows` met een naam die niet bestaat → rood "no push run of 'Does Not Exist'" — 39397860099
- [x] S14 `tms-deploy` staging → staging op de head van `develop` — 39393768869
- [x] S15 `tms-deploy` production → rood — 39393605452
- [x] S16 `tms-validate` → overgeslagen — 39393655791
- [x] S17 gate op een `push`-event → rood "unsupported event 'push'" — 39397820238
- [x] S18 release-tag op een `develop`-commit → rood "not on main" — 39396952585
- [x] S19 prerelease → overgeslagen — 39397004378
- [x] S20 tag `1.0.0` zonder `v` → rood "must match v*" — 39397052697
- [x] S21 `tms-deploy` acceptance zonder branch → rood "does not exist" — 39397147338

Gevonden tijdens stap 3 en 4:

- Verplichte reviewers op een environment bestaan voor privé-repo's alleen in Enterprise; productie is daarom senior-only via een tag-ruleset op `v*` ([besloten](beslissingen.md#decided)).
- De branchregel van een environment toetst de ref van de run. Bij `workflow_run` en `repository_dispatch` is dat altijd de default branch (`main`), dus "staging: alleen `develop`" blokkeerde de gewone deploy na een merge en het CMS (eerste S14-poging: "Branch main is not allowed to deploy to staging"). `staging` en `acceptance` laten daarom ook `main` toe: die runs draaien de beschermde `cd.yml` van `main`, en welke commit live gaat bepaalt de gate.


### Task 12: gate-documentatie bijwerken

- [x] Stap 1: zet de concept-YAML van cd-gate gelijk aan het bestand (`allow-prerelease`, de drie extra controles) en neem de vier scenario's op in het testplan.
- [x] Stap 2: commit `docs: sync cd-gate reference with the implementation`.

---

## Plak 3: CD naar Vercel

Na deze plak deployt template-nextjs-vercel staging en productie via `v2`.

### Task 13: `run-codegen` en `deploy-vercel`

Twee aparte PR's: beide zitten in CD, maar ze hebben verder niets met elkaar te maken.

#### Task 13a: `run-codegen`

**Bestanden:** vervang `.github/actions/run-codegen/action.yml` door het concept-blok.

**Interface:** inputs `codegen`, `generated-elsewhere`, `codegen-check`, `codegen-baseline`, `working-directory`; exporteert `CODEGEN_BASELINE`.

- [x] Stap 1: schrijf de action (commit `feat(actions): new run-codegen: repo script, typecheck, compare with the committed spec`).
- [x] Stap 2: test in de voorbeeldrepo (tijdelijke PR workflows-example#32) met scripts `codegen` (schrijft `openapi.json` en `generated.ts`), `typecheck` en `codegen-check` (vergelijkt `$CODEGEN_BASELINE/openapi.json` met `openapi.json` via `cmp`). Eerst met de oude action: alle vier rood. Met de nieuwe, run 39401169158:
  - [x] `codegen-check` zonder `codegen-baseline` → geweigerd;
  - [x] baseline-bestand niet gecommit → geweigerd;
  - [x] gewijzigde spec → `cmp` faalt;
  - [x] gelijke spec → groen.
- [x] Stap 3: PR naar `v2` (#47), gemerged op groene `pipeline`; workflows-example#32 gesloten, branch verwijderd.

#### Task 13b: `deploy-vercel`

**Bestanden:** wijzig `.github/actions/deploy-vercel/action.yml`.

**Interface:** bestaande inputs; `environment != production` → `vercel pull --environment=preview` en `vercel deploy` zonder `--target`; `vercel@<vaste versie>`; nieuwe output `url` (uit de laatste regel van `vercel deploy`); een eerste stap die faalt als `build-mode` niet `github` of `vercel` is. De project-env-sync blijft `preview` voor alles behalve productie.

- [x] Stap 1: pas deploy-vercel aan; `actionlint` + `shellcheck`. Getest met `scripts/deploy-vercel-cases.sh` (in `pnpm test`): de `run:`-scripts van de action draaien tegen een nep-`vercel` op `PATH`. Tegen de oude action 19 rood, tegen de nieuwe 32 groen.
  - Bijgesteld: alle `${{ inputs.* }}` in de scripts staan nu in `env:`, zodat de test ze kan draaien.
  - Bijgesteld: nieuwe input `working-directory` (standaard `.`). cd-vercel (Task 14) heeft hem nodig: de `defaults.run.working-directory` van een job bereikt de stappen van een composite action niet.
  - CLI vast op `vercel@62.5.0` (6 oktober 2026, de nieuwste van minstens twee weken oud).
  - Bijgesteld (30 november 2026): `vercel@63.0.1`. npm markeert 62.4.0 t/m 63.0.0 als deprecated (bug in `vc upgrade`, die de action niet draait); 63.0.1 is de eerste versie zonder die melding.
  - Bijgesteld (24 december 2026): `vercel@68.9.0` (8 december 2026, minstens twee weken oud, niet deprecated), omdat 63.0.1 Node 26 weigert (`BUILD_UTILS_NODE_VERSION_INVALID`). Node 26 kan sinds 65.1.0. Sinds 65.8.0 kiest de CLI 26 ook bij een open range in `engines`: `>=24.22.1` gaat van 24 naar 26. `^24`, `24.x`, `>=24 <25` en een app zonder `engines` (de projectinstelling) veranderen niet. Nagegaan met `vercel build` op een kleine app, beide versies naast elkaar. Staging-deploy op pursuit-website-2025: run 51585905741 groen, met Node 26 en met Node 24.
  - Bevinding: sinds 64.6.0 is `--target` een deprecated alias van `--environment` bij `deploy` en `build`. Hij werkt nog (de deploys kwamen op `staging` uit) en geeft alleen een melding. Overstappen vóór een versie die hem weghaalt.
- [x] Stap 3 (bijgesteld 20 oktober 2026): alleen `staging` (preview) en `production` (`--prod`); elke andere `environment`, ook `acceptance` of een typfout, faalt in de eerste stap. Eerst "alles behalve production wordt preview", maar besloten is alleen develop → preview. Test: 3 nieuwe gevallen rood, daarna alles groen.
- [x] Stap 2: commit `feat(actions): preview deploys, pinned CLI and url output in deploy-vercel`; PR naar `v2` (#48), gemerged op groene `pipeline`.

### Task 14: `cd-vercel.yml`

**Bestanden:**
- Maak: `.github/workflows/cd-vercel.yml` uit het concept-blok, zonder de drie `run-translations`-stappen (Task 21); laat de `tms*`-inputs gedeclareerd.

- [x] Stap 1: schrijf en lint.
  - Bijgesteld: de validatie staat in een eigen job `validate` vóór `deploy`, en weigert naast een onbekende `build-mode` ook een `environment` anders dan `staging` of `production`. Een job die een niet-bestaand environment noemt, maakt het aan, zonder branchregels of secrets; een check in die job zelf komt dus te laat.
  - Bijgesteld: het concept heeft vier `run-translations`-stappen (ack, pull, mark-deployed, mark-failed), niet drie; alle vier eruit. `tms: true` faalt in `validate` tot Task 21: zonder die stappen zou de deploy zonder gepubliceerde vertalingen gaan en het CMS niets horen.
- [x] Stap 2: getest op pursuit-website-2025 (de template heeft geen Vercel-project), met een tijdelijke aanroeper op een feature-branch: `environment: staging`, de bestaande 1Password-vault, `health-path: /`. Run 39406268739: groen; `vercel pull --environment=preview`, secrets in `.vercel/.env.preview.local`, preview-deploy, output `url`, health-check 200. Branch daarna verwijderd.
  - Bevinding: de v1-deploy van die site gaf `--target=staging` mee en dat werkte, dus het Vercel-project heeft een custom environment `staging`. Besloten (20 oktober 2026): staging op Vercel ís dat custom environment, met een eigen URL voor `develop`; Vercel-projecten veranderen niet.
- [x] Stap 4: deploy-vercel terug naar `--environment=staging` en `--target=staging` voor staging; docs bijgewerkt (#51). Test eerst: 5 staging-gevallen rood, daarna alles groen. Opnieuw getest op pursuit-website-2025 via `cd-vercel@v2`, op de head van `develop`: run 39410478488 groen, secrets in `.vercel/.env.staging.local`, health-check 200. Tijdelijke branch verwijderd.
- [x] Stap 3: commit `feat: add cd-vercel.yml`.

### Task 15: pursuit-website-2025 op `v2` (eerste echte Vercel-migratie)

**Bron:** [migratievoorbeeld Next.js](naslag/migratievoorbeelden.md#migration) en de [standaardinrichting](naslag/standaardinrichting.md#consumer-config). Eerst bedoeld voor template-nextjs-vercel, maar die heeft geen Vercel-project (20 oktober 2026). pursuit-website-2025 hangt niet aan het vertalingen-CMS, dus de ontbrekende `tms`-stappen spelen geen rol. `setup-consumer` bestond toen nog niet (Task 25): de inrichting gaat met `gh`.

Een nieuw CD-bestand werkt pas als het op `main` staat: `workflow_run` en `release` lezen de workflow van de default branch. `develop` loopt niet voor op `main`, dus de PR `develop` → `main` bevat alleen de migratie; een merge naar `main` deployt niets.

- [x] Stap 1: inrichting (v1 blijft ermee werken): `Staging` mag vanaf `develop` en `main`, `Production` alleen vanaf tags `v*`; `OP_VAULT`/`OP_ITEM` op beide; tag-ruleset op `v*` (alleen admins).
- [x] Stap 2: PR naar `develop` (pursuit-website-2025#106): CI op `ci.yml@v2` (`checks: lint typecheck test build`, `use-custom-token`, triggers volgens de standaard), check-pr op `@v2`, CD met gate + `cd-vercel@v2` (`branch-targets: develop=staging`, `health-path: /`), `CODEOWNERS`. CI groen: lint, typecheck, test (de site heeft geen tests: `--passWithNoTests`) en build, zonder de staging-secrets die v1-CI laadde; gemerged.
- [x] Stap 3: PR `develop` → `main` (#107); gemerged. De Storybook-deploy (v1) op die commit is rood, maar faalt al sinds 6 augustus: los van de migratie.
- [x] Stap 4: CD handmatig starten vanaf `develop`; run 39415892050: gate `workflow_dispatch -> staging @ d81cdf9`, deploy naar het custom environment `staging`, health-check 200.
- [x] Stap 5: branchbescherming: per branch (`main`, `develop`) twee rulesets met `run-check-pr / pipeline` en `run-ci / pipeline`; klassieke protectie weg. Voorheen: geen verplichte checks, force push toegestaan op `develop`, geen code-owner-review.
  - Bijgesteld: up-to-date uit op `main` (ook in de voorbeeldrepo en de standaard). De eerste PR `develop` → `main` (#109) stond op "out-of-date", en "Update branch" werd geweigerd: dat zet een merge-commit rechtstreeks op de beschermde `develop`. Met merge-commits loopt `develop` na elke release achter op `main`; de gate eist toch al groene CI op de releasecommit.
- [x] Storybook-deploy verwijderd (pursuit-website-2025#108): Storybook wordt in deze repo niet gebruikt, de deploy faalde sinds 6 augustus. Die merge gaf de eerste automatische staging-deploy via `workflow_run`: run 39418492212, gate `workflow_run -> staging @ b38c0ba`, health-check 200.
- [x] Stap 6: release v2026.10.20 door een senior. De eerste CD-run faalde: de release was 17 seconden vóór CI op `main` klaar gepubliceerd, en de gate wachtte niet. Na een re-run: run 39419766766, gate `release -> production @ bbe519c`, `--prod`-deploy, health-check 200.
  - Bijgesteld: de gate wacht bij een release of een handmatige start op CI die nog loopt (elke 30 seconden, hooguit `ci-wait-minutes`, standaard 20; een run die nog niet bestaat krijgt 2 minuten; een gefaalde run faalt meteen). Na `workflow_run` verandert niets.
  - [x] Test in de voorbeeldrepo: release v0.3.0 direct na de merge naar `main`. Run 39421035554: drie keer "Waiting for CI on 329aa1c", na 90 seconden CI groen, daarna de deploy.
- Nog open, buiten deze stappen:
  - `VERCEL_TOKEN` en `VERCEL_ORG_ID` staan op org-niveau; de standaard wil `VERCEL_TOKEN` als environment-secret op `Staging` en `Production` (handwerk: de waarde).
  - Environmentnamen met hoofdletters (`Staging`, `Production`); GitHub negeert hoofdletters, hernoemen kan niet zonder de secrets opnieuw te zetten.
  - Het lege environment `Preview` kan weg.
  - Geen `dependabot.yml`.

### Task 15b: template-nextjs-vercel helemaal op `v2`

De template heeft geen Vercel-project en deployt niet: elk project uit de template richt zijn eigen deploy in.

- [x] Stap 1: PR naar `main` (template-nextjs-vercel#28): `web-ci.yml` → `ci.yml`, `web-cd.yml` → `cd.yml` met gate + `cd-vercel@v2` (1Password uit `OP_VAULT`/`OP_ITEM` van het environment, niet uit de YAML), Storybook op `cd-pages@v2`. De gate en de Storybook-job slaan de template zelf over (`github.repository != 'Pursuit-Amsterdam/template-nextjs-vercel'`); in een nieuwe repo is die voorwaarde altijd waar. README: sectie "Set up deployment" (Vercel-project met custom environment `staging`, 1Password-items, `setup-consumer`, variabelen en secrets, Pages) en "Include all branches" bij het aanmaken.
- [x] Stap 2: `develop` aangemaakt vanaf `main`, zodat een nieuwe repo met beide branches start. Eerste runs: CI op `develop` groen, CD na die CI en Storybook overgeslagen.
- [x] Stap 3: inrichting met `setup-consumer --apply`: rulesets op `develop`, up-to-date uit op `main`, tag-ruleset, `staging` (develop + main), `Production` ook vanaf tags `v*`. De bestaande rulesets heetten `main: checks (no bypass)`; eerst hernoemd naar de standaardnamen, anders had het script er een tweede set naast gezet. Tweede run: `no changes`. De audit meldt nog de lege variabelen en secrets (bewust: de template deployt niet), `Production` met hoofdletter, het lege `Preview` en de Dependabot-secret.

---

## Plak 4: CD naar Swarm

Na deze plak deployen gp-container-tracking-webapp en gp-map-webapp via `v2`.

### Task 16: `deploy-swarm` met `pre-deploy`

**Bestanden:** wijzig `.github/actions/deploy-swarm/action.yml`: inputs `pre-deploy`, `environment`, `version`; de stap uit [cd.md](naslag/cd.md#cd-swarm) tussen GHCR-login en migraties.

- [x] Stap 1: schrijf en lint; `shellcheck` op het script met `printf %q`. Meegenomen: de twee `${{ … }}` die nog inline in `run:` stonden (`ssh-user`, `github.actor`), staan nu in `env:`.
- [x] Stap 2: in plaats van `ssh` naar `localhost` op de runner: `scripts/deploy-swarm-cases.sh` (in `pnpm test`) draait de echte stap tegen een nep-`ssh` die het script uitvoert zoals de manager: `bash -s` op stdin, in een lege omgeving. 10 gevallen: `exit 3` stopt de stap met exitcode 3; de drie variabelen komen aan en geen secrets; `set -u` staat aan; een vijandige `VERSION` (`v1; touch …`) voert niets uit; `BatchMode` en `deploy@swarm-manager`; de stap staat na de GHCR-login en vóór migraties en deploy. Eerst rood (stap bestond niet), daarna groen. Controle op de test zelf: met `%s` in plaats van `%q` vallen de twee injectiegevallen om.
- [x] Stap 3: commit `feat(deploy-swarm): add pre-deploy checks on the manager`.

**Afgewezen (23 oktober 2026): `secret-files`, het TLS-certificaat uit 1Password.** Aanleiding: PR #26 op `main` (Key Vault vullen vanuit 1Password bij de deploy) en de vraag of dat naar v2 moet. Onderzocht als alternatief: een input `secret-files` op `deploy-swarm`, die een waarde uit het 1Password-item als bestand op de runner zet en als Swarm-secret met een hash in de naam meegeeft, zodat het Cloudflare-origin-certificaat van gp-map staging en de blueprint-familie bij elke deploy vers uit 1Password zou komen (Let's Encrypt vraagt niets). Het werkt in alle drie de stack-indelingen, met twee voorwaarden: `setup-onepassword` moet meerregelige velden aankunnen (zie hieronder) en een `file:`-secret hoort in de environment-overlay omdat `docker stack deploy` faalt als het bestand ontbreekt.

**Besloten: buiten scope.** Alles op de host is provisioning: mappen, netwerk, `acme`-volume, en dus ook een certificaat op schijf of in Key Vault. v2 controleert dat in `pre-deploy` en plaatst het niet; dat was al het principe. Een certificaat dat tot 2041 geldig is rechtvaardigt geen nieuwe input plus een overlay-regel voor elke Swarm-repo. gp-map staging houdt runbook stap 7, de blueprint houdt Key Vault en `refresh-cert.sh`. Opnieuw bekijken als v2 infra-as-code gaat ondersteunen. De scopegrens staat in [cd.md](naslag/cd.md#cd-swarm).

- Los hiervan: `setup-onepassword` breekt op een meerregelig veld; samen met PR #23 opgepakt in Task 6 (stap 5 en 6), zie de PR van `review-vaults`.

### Task 17: `cd-swarm.yml`

**Bestanden:** maak `.github/workflows/cd-swarm.yml` uit het concept-blok (met de `migrate-image`-tag en `working-directory` in de concurrency-groep).

- [x] Stap 1: schrijf en lint. Naast het concept: `timeout-minutes` per job, `working-directory` voor `run-codegen`. Pariteit met vm-cd nagelopen voor gp-map en container-tracking: buildsecrets `NODE_AUTH_TOKEN` (gp-map frontend) en `GITHUB_TOKEN` (gp-map backend), tags `:<versie>` en `:sha-…`, `migrate-image` met de versietag, `${VERSION}` in de stackbestanden.
- [x] Stap 2: validatietests in de voorbeeldrepo, zonder VM (tijdelijke branch, environment `integration`), run 39567151055:
  - [x] `images: []` met `deploy-enabled: false` → rood in `validate`: "this run would do nothing".
  - [x] één image met `deploy-enabled: false` → build, smoketest ("healthy: /"), push naar GHCR (`v0.6.0-1`, `sha-5314f4dca62c`), deploy overgeslagen.
  - Bijgesteld: de eerste poging faalde op `invalid tag …:v0.6.0+1`. Een tag als `v1.2.0+1` (een her-release) is geen geldige Docker-referentie; v1 had hetzelfde probleem. Beide jobs maken de versie nu Docker-veilig (tekens buiten `[A-Za-z0-9_.-]` worden `-`) en gebruiken die voor tags, smoketest, migratie-image en `VERSION` in de stack.
- [x] Stap 3: commit `feat: add cd-swarm.yml`.

### Task 18: gp-container-tracking-webapp en gp-map-webapp op `v2` (**handwerk** voor vars en environments)

**Bron:** [migratievoorbeelden Swarm](naslag/migratievoorbeelden.md#migration). Volgorde: eerst container-tracking (alleen stack), dan gp-map (Postgres, images, migraties).

- [x] Stap 1: container-tracking (21 oktober 2026). Staging is daar de omgeving waarin gebruikers werken; er is geen productie.
  - `ci.yml`: `run-ci` → `ci.yml@v2` met `checks: lint` (hun `pnpm lint` valideert de stack al, inclusief verplichte variabelen); hun `backup-image`-job met de tests op de backup-container bleef ongewijzigd en niet verplicht. Dus geen ci-images: de bestaande validatie is strenger.
  - `cd.yml`: gate (`branch-targets: develop=staging`) + `cd-swarm@v2`, zelfde image, stackbestanden en stacknaam als vm-cd; `pre-deploy` controleert de vier mappen uit hun runbook, `acme` mode 700, `backup-state` van uid 70 en een actieve swarm; `health-url: https://${APP_HOST}/` (daarvoor kreeg cd-swarm `${VAR}` uit de job-omgeving, #75).
  - `VM_SSH_HOST`/`VM_SSH_USER`/`OP_VAULT`/`OP_ITEM` op `staging`; staging alleen vanaf `develop` en `main`. PR's #13 (naar `develop`) en #14 (`develop` → `main`). **Fout van mij:** #14 nam 17 eerdere `develop`-commits mee naar `main` (alles al live op staging, niets gedeployd); in overleg zo gelaten. Voortaan staat in elke `develop` → `main`-PR wat `develop` meer heeft.
  - Eerste deploy, handmatig vanaf `develop` op een afgesproken moment (run 39568958014): gate, build + smoketest + push van het backup-image, `pre-deploy` OK, stack geconvergeerd, health-check 200 op het dashboard.
  - Rulesets op `develop` en `main` met `run-check-pr / pipeline` en `run-ci / pipeline` (was `run-ci`); klassieke protectie weg.
  - Audit: de bevindingen gaan vooral over het lege, ongebruikte environment `production`; echte gaten zijn `FROM postgres:18-alpine` zonder digest, `OP_SERVICE_ACCOUNT_TOKEN` op `integration` en geen `dependabot.yml`. De audit eiste `VM_SSH_KNOWN_HOSTS` op repo-niveau; per environment mag nu ook.
- [ ] Stap 2: gp-map: `ci.yml` met `run-ci` (turbo, Postgres) en `run-ci-images`; `cd.yml` met gate + cd-swarm met `migrate-image` zonder tag; verplichte checks aanpassen vlak vóór de merge ([job-id's](naslag/uitrol-in-detail.md#job-ids)). Merge naar `develop`; verwacht: build met smoketest, migratie op `:<versie>`, deploy, health groen. **Beperking (21 oktober 2026):** `develop` loopt 193 commits voor en mag niet naar `main`; de workflows gaan daarom via een `hotfix/`-PR met alleen `.github/` naar `main`, en via een eigen PR naar `develop`.
  - [x] Vooraf getest: `workflow_run` vuurt ook voor een workflow die alleen op `develop` bestaat (voorbeeldrepo #49/#50). Daardoor kan `main` zijn oude CI houden en alleen `cd.yml` krijgen.
  - [x] PR naar `develop` (#199): één `ci.yml` met `run-ci` (turbo: lint, format:check, typecheck, test; Postgres `gp_map`) en `run-ci-images` (stack base + productie; frontend met `/api/live` en de smoketests van image-ci, frontend-productie alleen bouwen, backend met Postgres + Redis, de `/health`-JSON, `alembic current`, `arq --help`, gebruiker `app`); `cd.yml` met gate en een deploy-job per environment (ander frontend-Dockerfile en andere stackbestanden), smoketests vóór de push, migraties, `pre-deploy` en `health-url: https://${APP_HOST}/backend/health`; check-pr `@v2`; `CODEOWNERS`. Buiten `.github/`: `backend/tests/conftest.py` zet een `postgres://`-`DATABASE_URL` om naar `postgresql+asyncpg://` (v1 exporteerde geen `DATABASE_URL`, v2 wel).
    - Gevonden in v2: `ci.yml` las `turbo.json` met `jq`, en gp-map's `turbo.json` heeft commentaar (JSONC). Opgelost in #77. Een re-run gebruikt de oude versie van een herbruikbare workflow; pas een nieuwe run (PR dicht en weer open) pakte de fix op.
    - CI op de PR groen; de eerste volledige run op `develop` (39572023475) groen: 8 van 8 turbo-taken, alle drie images.
  - [x] `hotfix/`-PR naar `main` (#200): alleen `cd.yml` (gelijk aan `develop`), `vm-cd.yml` weg, `CODEOWNERS`. `main`'s eigen CI ongewijzigd. Environments: `VM_SSH_HOST`/`VM_SSH_USER`/`OP_VAULT`/`OP_ITEM` op staging en production, staging alleen `develop` + `main`, production alleen tags `v*`, tag-ruleset.
  - [x] Eerste staging-deploy via v2: run 39573140260 (21 oktober 2026, 08:56, handmatig vanaf `develop` @ d59d390): gate `workflow_dispatch -> staging`, drie images gebouwd met smoketests, pre-deploy, migraties, stack `gp-map-staging` geüpdatet, health-check 200. (Gestart vlak vóór de hold; eerder ten onrechte als "niet gedeployd" gemeld.)
  - [x] Brug op `main` (gp-map-webapp#201, 22 oktober 2026): `main` draait de v1-CI nog als twee workflows ("Continuous Integration (Web)" en "(Backend)"), want de v2-CI hangt aan turbo, `backend/package.json` en de test-fix die alleen op `develop` staan, en `develop` mag nog niet naar `main`. `required-workflows` van de gate kiest daarom op de ref: een tag (release, productie vanaf `main`) wacht op die twee, al het andere (staging vanaf `develop`) op "Continuous Integration". `workflow_run` leest `cd.yml` van `main`, dus het kan niet per bestand. Getest op een branch en een tag in de voorbeeldrepo. Weg op 2 november 2026 (#205): `main` heeft nu zelf de v2-CI.
  - Gevonden: `test_console_shows_the_documents_behind_the_judged_text` (backend) is instabiel: rood op #201, groen bij een herhaling (765/765).
  - [x] `main` op de v2-CI zonder `develop` (gp-map-webapp#205, 2 november 2026). Eis: geen features van `develop` naar `main`, dus alleen `.github/` en de testfix `6b6e42a`. Zonder `turbo.json` draait `ci.yml` de root-scripts `lint`, `format:check`, `typecheck` en `test` met `pnpm run`; die dekken op `main` al frontend en backend. `run-ci-images` zoals op `develop`, zonder de root-`.dockerignore` in de paden (bestaat op `main` niet). `web-ci`, `backend-ci`, `image-ci` en `storybook-cd` weg; `check-pr` op `@v2`; de brug in `cd.yml` weg; `dependabot.yml` met `secrets.CUSTOM_GITHUB_TOKEN`. CI op de PR groen: frontend 362, backend 765 tests, drie images.
  - [x] `setup-consumer --apply` (Bas, 2 november 2026): rulesets op `main` en `develop` met `run-check-pr / pipeline`, `run-ci / pipeline` en `run-ci-images / pipeline`; de klassieke protectie weg; het repo-secret `CUSTOM_GITHUB_TOKEN` weg (geen job leest het nog zonder environment).
- [x] Stap 3: release op gp-map door een senior; verwacht build, smoketest, push en een productiedeploy. Kan nu al vanaf `main` (app-code gelijk aan v2026.09.14, alleen workflowbestanden erbij); `develop` naar `main` pas als die vrijgegeven is. Gedaan: v2026.10.26 (26 oktober 2026), release-run groen.

---

## Plak 5: Supabase, CMS, pakketten, Pages

### Task 19: `cd-supabase.yml` (**handwerk** voor het machine-account)

**Bestanden:** maak `.github/workflows/cd-supabase.yml` uit het concept-blok.

- [ ] Stap 1: machine-account in de Supabase-org (Administrator, 2FA, één eigenaar), PAT aangemaakt, als environment-secret `SUPABASE_ACCESS_TOKEN` op `staging` en `production` van de testrepo met edge functions; `SUPABASE_PROJECT_REF` als variabele per environment.
  - Aanvraag voor de owner van de Supabase-org (21 oktober 2026): machine-account met Administrator, token als `SUPABASE_ACCESS_TOKEN` op `Staging` en `Production` van basko-healthcare-website.
- [x] Stap 2: schrijf en lint; validatietests: `migrations: false` + `functions: none` → rood; `function-env-keys: SUPABASE_URL` → rood "provided by the platform"; een naam zonder waarde in het 1Password-item → rood vóór `secrets set`.
  - `scripts/cd-supabase-cases.sh` (in `pnpm test`) draait de stappen tegen een nep-`supabase`: de drie gevallen hierboven, plus geen project-ref of token → rood, migraties (`link` + `db push`, wachtwoord uit de 1Password-variabele en nooit op de commandoregel), functions (alles of per naam) en de waarschuwing voor niet-beheerde secrets. Tegen een kapotte kopie: 4 van de 33 rood.
  - Geen databasewachtwoord nodig (21 oktober 2026): zonder `SUPABASE_DB_PASSWORD` maakt de CLI (ook 2.114.0) met het access token een tijdelijke login-rol aan. `db-password-variable` is daarom standaard leeg; een naam erin blijft mogelijk.
  - De CLI-versie komt uit de lockfile (`setup-cli` v3.0.1). CI (`setup-supabase`) eist een exacte versie in `package.json`; zo draaien CI en CD dezelfde CLI.
- Bijgesteld: eerste project is basko-healthcare-website, alleen migraties (geen edge functions, geen pgTAP). Stap 3 en 4 gelden voor een later project met functions en tests. Daar zette de **Supabase GitHub-integratie** de migraties live bij een push, buiten CI om; besloten: per project, zie hieronder.
- [x] basko-healthcare-website op `v2`, tot en met staging (productie bij de volgende gewone release): draft-PR naar `develop` (basko-healthcare-website#436): CI met `database: supabase` (elke migratie moet op een lokale stack lukken), CD met gate → `cd-supabase` (`functions: none`) → `cd-vercel`. Variabelen `SUPABASE_PROJECT_REF`, `OP_VAULT`, `OP_ITEM` staan op `Staging` en `Production`. Dezelfde bestanden als draft-hotfix naar `main` (basko-healthcare-website#437), CI groen. Token (22 oktober 2026): scoped op het productieproject, door de owner; op `Staging` en `Production` gezet. Check met een tijdelijke workflow: productie `GET /v1/projects/{ref}` 200; de staging-branch 404 en `link` "does not have the necessary privileges", en de branch staat niet in de projectkeuze van een token. Daarna eerst `deploy-supabase` alleen voor productie (getest met lege jobs in de voorbeeldrepo), maar "Deploy to production" uitzetten kan alleen met de hele integratie, en dan stopt ook staging. Besluit: per project ([beslissingen](beslissingen.md#decided)); basko laat de migraties bij de integratie, `cd.yml` is gate → `cd-vercel`. Het token en `SUPABASE_PROJECT_REF` op de environments zijn daarmee niet nodig. `cd-supabase` krijgt zijn eerste project bij web-essentials-dashboard (edge functions), met een organization-token.
  - [x] #437 (`main`) en #436 (`develop`) gemerged op 22 oktober 2026 (vooraf bijgewerkt: basko eiste up-to-date). Eerste staging-deploy via v2, run 39757083583: gate `workflow_run -> staging @ 73cdeee`, Vercel `staging`, health-check 200.
  - [x] `setup-consumer --apply`: `Staging` alleen `develop` en `main`, `Production` alleen tags `v*`, twee rulesets op `main` en `develop`, tag-ruleset; klassieke protectie weg. Tweede run: `no changes`. Audit daarna: alleen hoofdletters in environmentnamen, `copilot`/`Preview`, `VERCEL_TOKEN`/`VERCEL_ORG_ID` (org-niveau), `OP_SERVICE_ACCOUNT_TOKEN` op `integration` terwijl CI geen 1Password meer laadt, een directe admin buiten senior-developers, en de Dependabot-secret.
  - `SUPABASE_ACCESS_TOKEN` en `SUPABASE_PROJECT_REF` weer weg (niet meer nodig); de owner trekt het token in.
  - [ ] Eerste productiedeploy via v2: bij de volgende release, door een senior. De integratie migreert bij de merge naar `main`. Daarna: #437 mergen, dan #436 (die merge start de eerste staging-deploy via `workflow_run`, na overleg), dan `setup-consumer`. Staging is een persistent branch van het productieproject (`develop` → `yneuhrjwhynwmwiggtcn`; productie `fdmdymfjfwqljhwwrjem`).
- [ ] Stap 3: testrepo: `cd.yml` met gate → `deploy-supabase` (cd-supabase) → `deploy` (cd-vercel) met `needs`. Merge naar `develop`; verwacht: secrets gezet, `db push` zonder wijzigingen, alle functions gedeployd, daarna de app; de waarschuwing voor niet-beheerde secrets in de samenvatting.
- [ ] Stap 4: CI van dezelfde testrepo op `database: supabase` met `checks: dbtest` (het script `"dbtest": "supabase test db"`): verwacht groen met de pgTAP-uitvoer; een PR die niets onder `supabase/` wijzigt → de stack start niet en de job slaagt met "No changes under supabase/"; `checks: dbtest` in een repo zonder `supabase/tests` → rood met `NOTESTS`.
  - [x] pgTAP bewezen op tellr-webapp (22 oktober 2026, run 39845384987): `checks: lint typecheck test build dbtest`, `database: supabase`, 67 migraties toegepast, 92 bestanden, 1559 tests, `Result: PASS`, in 3 minuten. Twee lessen: met turbo moet `dbtest` als roottask `//#dbtest` in `turbo.json` staan (turbo telt alleen scripts van workspace-pakketten); en de gepinde CLI moet de `config.toml` kennen (tellr pinde 2.106.0, `[local_smtp]` bestaat sinds 2.108.0; v1 verborg dat met `latest`). `setup-supabase` meldt sindsdien de echte fout in plaats van de timeout (#116).
  - [ ] Nog niet bewezen: de overslag "No changes under supabase/" (alleen als `dbtest` de enige check is) en `NOTESTS` zonder `supabase/tests`.
- [ ] Stap 4: commit `feat: add cd-supabase.yml`.

### Task 19b: de Supabase-config per omgeving (`config push` en `[remotes]`)

**Aanleiding (2 november 2026):** in web-essentials-dashboard stond registreren aan in productie. Volgens `config.toml` hoort dat lokaal zo, maar niets zet de config van het bestand op het gehoste project. Geen enkele route doet dat nu:
- **Route 1, de GitHub-integratie:** past `config.toml` alleen toe als een `[remotes.<naam>]`-blok de `project_id` van die branch of dat project noemt. Daarna migreert hij en deployt hij de functions. Nagelopen (web-essentials-dashboard, basko-healthcare-website, tellr-webapp, multifill-planning-tool): geen enkele repo heeft zo'n blok.
- **Route 2, `cd-supabase`:** draait `secrets set`, `db push` en `functions deploy`, maar geen `config push`.

`config push` hoort bij de route met een token (de Management API), niet bij functions of secrets. Route 1 krijgt hem van de integratie, route 2 met een stap in `cd-supabase`. Beide hebben dezelfde `[remotes]`-blokken nodig.

**Wat `config push` doet** ([CLI-broncode](https://github.com/supabase/cli/blob/develop/apps/cli/src/commands/config/push/SIDE_EFFECTS.md)):
- Pusht alleen wat in `config.toml` staat en afwijkt: `[api]`, de database-instellingen, netwerkbeperkingen, SSL, `[auth]`, `[storage]` en webhooks. Functions en `[edge_runtime]` niet.
- Vraagt één keer, met "nee" als standaard, en leest geen invoer uit een pipe. In CI is `--yes` dus verplicht.
- Een `[remotes.<naam>]`-blok met `project_id` wordt over de basis gelegd als het doel die ref is. Geheimen gaan via `env(VAR)`.
- `supabase config diff --remote <ref> --exit-code` laat het verschil zien zonder iets te schrijven (exit 2 = verschil).

**Het risico:** `config.toml` bevat nu waarden voor lokaal werk. Een push zonder `[remotes]` zet die op productie. In web-essentials-dashboard bijvoorbeeld:
- `site_url = "http://127.0.0.1:3000"` en redirect-URL's op `127.0.0.1` → inloggen via e-mail en redirects breken;
- `enable_confirmations = false`, `minimum_password_length = 6`, MFA uit → zwakkere productie (ISO A.8.5);
- `enable_signup = true` → precies het lek van 2 november.

Elke waarde die alleen lokaal geldt, moet dus per omgeving overschreven worden. Daarom eerst `config diff`, dan pas pushen.

**Interface (`cd-supabase.yml`):** nieuwe input `config-push` (boolean, eerst standaard `false`). Bij `true`:
- een stap vóór `db push`, in dezelfde volgorde als de integratie: config, migraties, functions;
- eerst `config diff` in de log en de samenvatting, dan `config push --yes` op de ref van de environment;
- zonder `[remotes]`-blok voor die ref weigert de stap: een push van de basis zou lokale waarden op het gehoste project zetten.

**Nog na te gaan:**
- De vlag verschilt per CLI-versie. v3 gebruikt `--remote`, v2 `--project-ref`. De repo's pinnen v2 (basko 2.114.0, tellr 2.121.0). web-essentials-dashboard pint niets, dus `setup-cli` neemt de nieuwste (nu v3.0.0).
- Of v2 de `[remotes]`-blokken bij `config push` ook toepast, is niet getest.

- [ ] Stap 1: per project met Supabase eenmalig `supabase config diff --remote <ref>` voor productie en staging (Bas, met een eigen token). Het verschil per project vastleggen. Eerst web-essentials-dashboard.
- [ ] Stap 2: per project `[remotes.production]` en `[remotes.staging]` in `config.toml`, met de echte waarden (`site_url`, redirect-URL's, bevestigingen, wachtwoordregels, MFA, `enable_signup`, SMTP via `env()`), tot de diff leeg is. Voor projecten op route 1 zet dit de config meteen aan bij de volgende merge.
- [ ] Stap 3: tests eerst, in `tests/cd-supabase.test.ts` tegen de nep-`supabase`:
  - `config-push: false` → geen `config`-aanroep, zoals nu;
  - `true` met een `[remotes]`-blok voor de ref → `config diff`, dan `config push --yes`, vóór `db push`;
  - `true` zonder blok voor de ref → geweigerd;
  - een mislukte push → geen migraties.

  Daarna `cd-supabase.yml`, de README en [cd.md](naslag/cd.md#cd-supabase).
- [ ] Stap 4: bewijzen in de voorbeeldrepo of op een staging-project, daarna web-essentials-dashboard met `config-push: true`.
- [ ] Stap 5: `config-push` standaard `true`, zodra twee projecten het bewezen hebben. De audit meldt een Supabase-project zonder `[remotes]`-blok.

**Apart nalezen: het besluit over de twee routes** ([beslissingen](beslissingen.md#decided), 22 oktober 2026). Volgens de [docs van de integratie](https://supabase.com/docs/guides/deployment/branching/github-integration):
- de integratie deployt ook edge functions uit `config.toml`, en zet `[edge_runtime.secrets]`;
- migraties zijn per omgeving uit te zetten met `[db.migrations] enabled = false`. In het besluit staat dat dat "niet gedocumenteerd" is.

Klopt dat, dan kan route 1 misschien ook projecten met edge functions aan, zonder token in GitHub. Eerst nalezen en testen; het besluit blijft staan tot dan.

### Task 20: edge functions typechecken in CI

**Bestanden:** wijzig `ci.yml`: installeer Deno (vaste commit van `denoland/setup-deno`) als `supabase/functions` bestaat, zoals uv bij `pyproject.toml`.

- [ ] Stap 1: schrijf; test in de testrepo met `"typecheck:functions": "deno check supabase/functions"` in `checks`; een opzettelijke typefout → rood.
- [ ] Stap 2: commit `feat(ci): set up Deno when the repo has edge functions`.

### Task 21: `run-translations` en de CMS-stappen

**Bestanden:** `.github/actions/run-translations/action.yml` (concept-blok); `ci.yml` (job `tms-sync`), `cd-vercel.yml` (`ack`, `pull`, `mark-deployed`, `mark-failed`), `cd-gate.yml` (de `workflow_dispatch` van het CMS, `cms-production`).

**Bron:** `feature/tms-prototype` en de v1-opzet van integrators-website-2025. Bijgesteld op 20 oktober 2026 ([beslissingen](beslissingen.md#decided)):
- het CMS start een deploy met `workflow_dispatch` (`environment`, `release_id`), niet met `repository_dispatch: tms-deploy`; dat blijft zo;
- de bewaking zit in het dashboard (`GITHUB_DISPATCH_ENVIRONMENTS`, standaard alleen staging); v2 laat productie toe als opt-in (`cms-production`), en dan de nieuwste release, nooit de head van `main`;
- `sync` draait als eigen job in `staging`, niet in `integration`, met `continue-on-error`.

- [x] Stap 1: schrijf en lint (commits op `feature/run-translations`).
- [x] Stap 2: gate-scenario's voor de CMS-dispatch in de voorbeeldrepo:
  - [x] `develop` + `staging` → staging op de head van `develop` — 39433689340
  - [x] `main` + `production` zonder `cms-production` → rood "does not let the CMS deploy production" — 39433935075
  - [x] `develop` + `production` zonder `cms-production` → rood, zelfde melding — 39433996221
  - [x] `main` + `production` mét `cms-production` → productie op d10c219, de commit van de nieuwste release `v0.6.0+1` (ook een tag met `+` werkt) — 39434052152. `production` stond daarvoor tijdelijk ook `main` toe.
  - [x] `develop` + `production` mét `cms-production` → rood "starts from main, not develop" — 39434166919
- [x] Stap 3: integrators-website-2025, staging, via een tijdelijke branch: CI met `tms-sync-branch` op die branch, daarna `cd-vercel` met `tms: true`. Run 39434349950, groen:
  - `tms-sync` (in `staging`): "Synced, 0 values uploaded, 280 skipped";
  - deploy: `ack` ("No pending release to acknowledge"), `pull` (staging release #23, 20 bestanden), build, deploy naar het custom environment `staging`, health-check 200, `mark-deployed` ("recorded the deployed code against release …").
  - Eerst rood: (1) `run-translations@v2` bestond nog niet op `v2`; voor de test tijdelijk naar deze branch gewezen en daarna teruggedraaid. (2) De action eiste `TMS_URL`, maar het 1Password-item levert `NEXT_PUBLIC_TMS_URL`, dat de CLI ook accepteert. De action controleert nu niets meer zelf; de CLI meldt wat ontbreekt.
- [x] Stap 4: PR naar `v2` (#63), gemerged op groene `pipeline`.

**integrators-website-2025 op `v2`** (20 oktober 2026), van `feature/tms-prototype` (v1):

- [x] Inrichting: `staging` alleen vanaf `develop` en `main`; `Production` alleen tags `v*`; `OP_VAULT`/`OP_ITEM` op beide; tag-ruleset op `v*`.
- [x] PR naar `develop` (#97): CI op `ci.yml@v2` met `tms-sync-branch: develop`; check-pr `@v2`; CD (eerst `web-cd.yml`, de naam die het CMS toen aanriep) met gate (`branch-targets: develop=staging`) + `cd-vercel@v2` met `tms: true`, `tms-release-id` uit de dispatch-input en `health-path: /`; de inputs `environment` en `release_id` blijven gedeclareerd; `CODEOWNERS`. CI groen zonder de staging-secrets die v1-CI laadde.
- [x] PR `develop` → `main` (#98); gemerged. De eerste `tms-sync` op `develop` (run 39437453177): groen, 0 wijzigingen.
- [x] Staging zoals het CMS hem start (`workflow_dispatch` vanaf `develop`, `environment: staging`), run 39437902354: gate `workflow_dispatch -> staging`, `ack`, `pull` (release #23), deploy, health-check 200, `mark-deployed`.
- [x] Branchbescherming: rulesets op `develop` (up-to-date aan) en `main` (uit); de klassieke protectie met `ci / pipeline` is weg.
- [x] Bestandsnamen gelijkgetrokken (#100, #101): `web-ci.yml` → `ci.yml`, `web-cd.yml` → `cd.yml`. Het CMS roept het CD-bestand aan met de naam uit zijn projectinstelling (kolom `github_workflow_file`; leeg = de standaard van het dashboard, `cd.yml` op `main` en `web-cd.yml` op `develop`). Die instelling staat nu op `cd.yml`. Daarna, run 39440036657: CMS-route vanaf `develop` groen (de gate wachtte op CI, `ack`, `pull`, deploy, health 200, `mark-deployed`). pursuit-website-2025 kreeg dezelfde namen (#110, #111).
- [ ] Eerste productiedeploy via v2: bij de volgende release, door een senior.

**tms-test op `v2`** (20 oktober 2026), van plain v1 (`@main`, met `repository_dispatch: tms-deploy`/`tms-validate`, zonder CMS-stappen in de deploy):

- [x] Inrichting: `staging` alleen vanaf `develop` en `main`; `Production` alleen tags `v*`; `OP_VAULT`/`OP_ITEM` op beide; tag-ruleset. Het CMS stond al op `cd.yml`.
- [x] PR naar `develop` (#21):
  - CLI `^0.1.58` → `^0.4.0`, want `translations release ack` kwam pas in 0.2. 0.4.0 is alleen ESM, en Next laadt `next.config.ts` via `require`, dus `next.config.mjs`, zoals integrators.
  - `ci.yml` met `lint typecheck build` (geen `test`: er zijn geen tests, jest faalt op "No tests found") en `tms-sync-branch: develop`; `cd.yml` met gate + `cd-vercel` + `tms`; check-pr `@v2`; `CODEOWNERS`; de `repository_dispatch`-triggers weg.
  - CI faalde eerst met een 401: de `CUSTOM_GITHUB_TOKEN` van de repo (3 juni) was verlopen; na een nieuwe PAT groen.
- [x] `develop` → `main` (#22). Eerste `tms-sync` op `develop` groen. Staging zoals het CMS hem start (run 39443905683): `ack`, `pull` (release #2), deploy, health 200, `mark-deployed`. Tegelijk liep de automatische deploy na de merge (`workflow_run`), op dezelfde commit; cd-vercel zet die achter elkaar.
- [x] Rulesets op `develop` (up-to-date aan) en `main` (uit); er was geen bescherming.
- [x] `withTranslations(nextConfig, { pull: false })`, zoals integrators (#23): sinds 0.4.0 doet de plugin zonder opties niets en waarschuwt hij daarover; CD pullt vóór de build.

### Task 22: `cd-packages.yml`

**Bestanden:** maak `.github/workflows/cd-packages.yml` uit het concept-blok (met de `.npmrc`-overschrijving vóór `publish`).

- [x] Stap 1: schrijf en lint.
  - Bijgesteld: "al gepubliceerd?" maakt onderscheid tussen gevonden (overslaan), E404 (publiceren) en elke andere fout (rood). In het concept telde een auth- of registryfout als "nog niet gepubliceerd".
  - Bijgesteld: `timeout-minutes: 30`; zonder stopt GitHub een vastgelopen publish pas na 6 uur, en de concurrency-groep houdt de volgende zolang vast.
- [x] Stap 2: voorbeeldrepo: een workspace-pakket `@pursuit-amsterdam/example-lib` met versie `0.1.0`; `cd-packages.yml` met gate (`allow-prerelease: true`) + cd-packages. Release `v0.1.0`: verwacht publicatie onder `latest`; nogmaals dezelfde release → rood "already published"; prerelease `v0.2.0-rc.1` na een versiebump → onder `next`. Gedaan met 0.4.0 en 0.5.0-rc.1 (de voorbeeldrepo had al tags tot v0.3.0):
  - release v0.4.0, run 39422480657: de gate wachtte op CI, daarna `+ @pursuit-amsterdam/example-lib@0.4.0` onder `latest`;
  - dezelfde run opnieuw: rood, "Every version is already published: was the version bumped?";
  - prerelease v0.5.0-rc.1, run 39423049361: gepubliceerd onder `next`.
- [x] Stap 3: translations-management-js op `v2` (#92 naar `develop`, #93 naar `main`): CI met dezelfde zes controles als voorheen, nu als `package.json`-scripts (`lint typecheck test build check-exports typecheck:fixtures`; de twee inline-stappen zijn het script `check-exports`); publiceren via gate + `cd-packages`; `production` alleen tags `v*`, tag-ruleset; rulesets op `develop` (up-to-date aan) en `main` (uit), waar eerst geen bescherming was. `packages: write` zat al in de aanroeper, geen handwerk nodig.
  - [ ] Eerste echte publicatie: bij de volgende release.
- [x] Stap 4: commit `feat: add cd-packages.yml`.

### Task 22b: de configpakketten op `v2`

jest-config, eslint-config, prettier-config en typescript-config (20 oktober 2026). Alle vier hebben alleen `main`, publiceerden met `npm publish` op `release: created` zonder CI, en hadden geen scripts behalve de test van typescript-config.

- [x] check-pr: een repo zonder `develop` mag `feature/*` en `dependabot/*` naar `main` mergen (#58); check-pr kijkt via de API of `develop` bestaat.
- [x] Inrichting: environment `production` met alleen tags `v*`; tag-ruleset op `v*` (alleen admins).
- [x] PR per repo: CI op `ci.yml@v2` met `check-pack` (elk item in `files` bestaat, dan `pnpm pack --dry-run`), typescript-config ook `test` en zijn matrix als niet-verplichte job `compat`; check-pr `@v2`; CD met gate (`allow-prerelease: true`) + `cd-packages@v2` (`build: none`); `packageManager`; `CODEOWNERS`; `release-package.yml` weg. eslint-config negeerde `pnpm-lock.yaml` in `.gitignore`; de lockfile staat er nu in. PR's: jest-config#5, eslint-config#19, prettier-config#2, typescript-config#2, gemerged; CI op `main` daarna groen in alle vier. check-pr gaf op alle vier `feature/workflows-v2 → main` groen: de echte test van de regel zonder `develop`. In typescript-config faalde `compat` eerst: `pnpm/action-setup` weigert een `version` naast `packageManager`.
- [x] Branchbescherming op `main`: twee rulesets (checks met up-to-date, want er is geen `develop`; review met bypass voor admins); klassieke protectie weg.
- [ ] Eerste publicatie via cd-packages: bij de volgende release van elk pakket.

De andere pakketrepo's (20 oktober 2026):

- [x] cd-packages negeert build-metadata in de tag (#60): `v3.5.0+2` past bij `3.5.0`, zoals de oude release-workflows deden. Getest met release `v0.6.0+1` in de voorbeeldrepo (run 39426416014, `example-lib@0.6.0`).
- [x] web-essentials-cli (#5): zoals de configpakketten, met `lint typecheck build` en `build: build`. Privépakketten met de eigen `GITHUB_TOKEN` (CI krijgt `packages: read`), zoals de oude release. `pnpm lint` faalde ook lokaal ("eslint: command not found"): `eslint` en `eslint-plugin-simple-import-sort` toegevoegd als devDependency.
- [x] web-essentials-js (#8, pnpm 11): `lint typecheck test build` via turbo; een release publiceert `@pursuit-amsterdam/web-essentials`. CI faalde eerst met een 401 op de privépakketten: de `CUSTOM_GITHUB_TOKEN` van de repo (gezet op 7 mei) was verlopen. Lokaal installeerde pnpm 11 met dezelfde `.npmrc` en een geldige token zonder problemen. Met een nieuwe PAT groen; gemerged, CI op `main` groen, rulesets op `main`. pnpm 11 werkt dus met v2.
- [x] text-extract (#8 naar `develop`, #9 naar `main`): `lint typecheck test build` via turbo; een release publiceert `@pursuit-amsterdam/text-extract`. De deploy van de demo-app is weg: die draaide nooit (geen Vercel-project). De default branch is nu `main` (was `develop`). `main` had "include administrators" aan, waardoor ook een admin niet zonder review kon mergen; vervangen door de rulesets (up-to-date uit op `main`, aan op `develop`).
- Later: web-essentials-py (Python; cd-packages is alleen npm). Plan in [Task 22e](#task-22e-web-essentials-py-op-v2-python-pakket). translations-management-js staat bij Task 22 stap 3.

### Task 22c: `release-draft.yml` en banner-kit op `v2`

**Aanleiding (22 oktober 2026):** bij elk pakket op `v2` maakt een senior de release met de hand en typt de tag over; klopt die niet met `version` in `package.json`, dan weigert `cd-packages` (veilig, maar een omweg). banner-kit doet het andersom: de merge naar `main` ís de release; `release.yml` maakt de tag en de GitHub-release zelf met `GITHUB_TOKEN` en publiceert met `npm publish`. Dat past niet bij de tag-ruleset (alleen seniors maken `v*`-tags) en niet bij "een senior publiceert". Besloten: het v2-model, met een **draft-release** als brug: de workflow zet hem klaar met de juiste tag, een senior klikt op Publish.

**Bestanden:** maak `.github/workflows/release-draft.yml` (`workflow_call`): de aanroeper start hem op `push` naar `main`. Leest `version` uit `package.json` (input `package-dir`, standaard `.`; in een monorepo wijst de aanroeper het pakket aan dat de versie van de release bepaalt). Bestaat de tag `v<version>` of een gepubliceerde release ervoor al, dan doet hij niets. Staat er een draft voor een andere versie, dan verwijdert hij die (nooit een verouderde draft laten staan). Anders maakt hij een draft-release: `tag_name` `v<version>`, `target_commitish` de sha van de push, notities uit een bestand (input `notes-file`, voor banner-kit het resultaat van `scripts/release-notes.mjs`) of anders de automatische notities van GitHub (`generate_release_notes`). Alleen `contents: write`; een draft maakt geen tag, dus `GITHUB_TOKEN` volstaat en de tag-ruleset blijft gelden: pas bij Publish ontstaat de tag, op naam van de senior. Idempotent: een tweede push zonder versiebump verandert niets. Daarna loopt het als overal: de release start de gate, `cd-packages` publiceert.

- [x] Stap 1: geschreven en gelint (#99). `scripts/release-draft-cases.sh` (in `pnpm test`, 38 gevallen tegen een nep-`gh`) stond er eerst: niet op de default branch of geen semver → geweigerd; tag bestaat → niets; nieuw → draft met de tag uit `package.json`, op de gepushte commit, notities van GitHub of uit `notes-command` (leeg → geweigerd), prerelease-versie → `prerelease`; draft al op deze commit → niets; draft op een oudere commit → verplaatst met verse notities; drafts voor andere versies → weg, gepubliceerde releases nooit. Drie mutaties maken elk gevallen rood. Alles via `gh api`, zodat de stap ongewijzigd in de test draait.
- [x] Stap 2: voorbeeldrepo (22 oktober 2026, met de aanroeper op `push` naar `main` en `workflow_dispatch`, `package-dir: packages/example-lib`): bump 0.8.0 via #53/#54 → run 39802464588, draft `v0.8.0` op 6da7238 met de gegenereerde notities, geen tag; `workflow_dispatch` op dezelfde commit → "already points at 6da7238. Nothing to do."; bump 0.9.0 via #55/#56 → run 39804203472: "Removed stale draft(s): v0.8.0", draft `v0.9.0` op 94e190b; Publish (als admin) → tag door GitHub aangemaakt, run 39804323762: gate `release -> production @ 94e190b` wachtte op CI, `cd-packages` publiceerde `example-lib@0.9.0`, `docs` (cd-pages) mee. Niet getest: een niet-senior die de draft publiceert; de tag-ruleset hoort dat te weigeren omdat de tag pas bij Publish ontstaat. Gezien: de release toont `github-actions[bot]` als auteur (de maker van de draft), niet de publicerende senior.
- [x] Stap 3: commit `feat: add release-draft.yml` (#99).

**banner-kit op `v2`** (repo zonder `develop`: `feature/*` → `main`; geen deploy, een pakket bij een release). Nu: npm zonder lockfile en `packageManager`, CI op Node 18 en 22 met de eigen PR-checks `release-check` (versiebump + sectie in `docs/upgrading.md`) en `pixels` (visuele regressie), geen bescherming, geen environments.

- [x] Stap 4: PR `feature/workflows-v2` → `main` (banner-kit#12, 22 oktober 2026), meteen groen: `run-ci` (test, smoke, check-pack op Node 26), `release-check`, `pixels`, check-pr. Gemerged; de draft-workflow zag `v0.9.0` al bestaan en deed niets. Inhoud:
  - pnpm: `packageManager`, `pnpm-lock.yaml` (ook voor een library: `--frozen-lockfile` maakt CI reproduceerbaar; het pakket zelf bevat hem niet), `.nvmrc` met `26`. Node 18 vervalt zonder `compat`-job; `engines` van `>=18` naar `>=22` (de consumenten bouwen met 22; **open:** of meteen `>=26`).
  - Scripts: `smoke` (`node ./bin/cli.mjs --help`), `check-pack` zoals de configpakketten (elk item in `files` bestaat, dan `pnpm pack --dry-run`).
  - Eén `ci.yml`: `run-ci` → `ci.yml@v2` met `checks: test smoke check-pack`; `release-check` en `pixels` blijven als eigen jobs in datzelfde bestand (één `workflow_run`-event). `check-pr.yml`, `CODEOWNERS`.
  - `cd.yml`: gate (`allow-prerelease: true`) + `cd-packages@v2` met `build: none`; `release.yml` wordt de aanroeper van `release-draft.yml` met `notes-file` uit `scripts/release-notes.mjs`; `npm publish` en het zelf taggen weg.
  - `dependabot.yml` voor `github-actions` (het pakket heeft geen npm-dependencies).
- [x] Stap 5: `setup-consumer --apply` (environment `production` met tags `v*`, rulesets op `main` met up-to-date, tag-ruleset; er was geen bescherming); tweede run `no changes`; **audit: 0 bevindingen**, de eerste repo die helemaal schoon is.
  - [ ] Eerste release via de draft: bij de volgende versiebump, door een senior.
- [x] Stap 6 (22 oktober 2026): de aanroeper staat in alle acht pakketrepo's. Eén PR naar `main` voor jest-config#6, eslint-config#20, prettier-config#3, typescript-config#3, web-essentials-cli#6, web-essentials-js#9 (`package-dir: packages/web-essentials`); voor text-extract (#10 `main`, #11 `develop`; `packages/core`) en translations-management-js (#94, #95; `packages/translation-management`) hetzelfde bestand twee keer. Op `main` zei elke eerste run "<tag> exists: <versie> is released. Nothing to do."; de eerste echte draft komt bij de volgende versiebump.
  - Bijgesteld onderweg (#103): web-essentials-js releaset als `v3.5.0+3` bij `version` 3.5.0 (cd-packages leest dat als 3.5.0). release-draft zocht alleen de exacte tag en zou een draft `v3.5.0` hebben gemaakt voor een versie die al uit is. Hij telt nu ook `v<versie>+*` als gereleased (`v1.2.30` en `v1.2.3-rc.1` niet); test eerst, 43 gevallen.

### Task 22d: banner-kit bouwt een preview-map; de vijf banner-repo's op `v2`

**Aanleiding (22 oktober 2026):** de vijf banner-repo's (novacollege, offlimits, triodos, warmtefonds, snappcar `-html-banners`) hebben alleen `main`, geen CI, geen check-pr, geen bescherming; elke push naar `main` deployt de **hele repo** naar GitHub Pages op `<klant>.banners.pursuit.amsterdam`, de link die de klant krijgt. Vier gebruiken banner-kit (`^0.5.0` tot `^0.9.0`) met een identieke `deploy.yml` (npm, `CUSTOM_GITHUB_TOKEN`), die vlak vóór de upload `banners/*/notes.md` verwijdert: interne notities naast de klantlink. snappcar is de oude opzet met shellscripts, zonder banner-kit.

**Besloten (22 oktober 2026):**
- De banner-repo's krijgen PR's met review, zoals elke repo.
- **Pages wordt gepubliceerd bij een release, niet bij elke merge naar `main`.** Wat de klant ziet is productie, en productie gaat alleen via een release door een senior (de tag-ruleset). `cd-pages` staat daarvoor achter de gate (input `ref`, bewezen in de voorbeeldrepo). Prijs: elke iteratie die de klant moet zien, vraagt een release; tussendoor kijkt het team lokaal met `banner-kit dev`.
- `cd-pages` publiceert één map en kent geen opruimstap. Daarom bouwt banner-kit eerst een **preview-map** (`site/`), met alleen wat de klant mag zien; de repo blijft de bron.
- snappcar blijft zoals het is (shellscripts, geen banner-kit), maar gaat wel naar `v2`.

**Stap 1, banner-kit 0.10.0** (de eerste echte release via de draft):
- [x] `banner-kit build` schrijft naast de huidige uitvoer een preview-map `site/` (in `.gitignore`): `index.html`, `editor.js`, `banners.json`, de bannermappen met HTML, assets en PNG's; **niet** `notes.md`, `spec.json`, `_src/` en `*.orig.*`. Een test (eerst rood) bouwt de kitchen-sink-fixture en controleert dat die bestanden ontbreken en de rest er is. `docs/upgrading.md` krijgt `## 0.9.0 → 0.10.0`; de versie gaat naar 0.10.0.
- [x] PR banner-kit#16 (22 oktober 2026; `src/site.mjs`, `test/site.test.mjs` eerst, 38 tests, `check-release` groen). Na de merge stond de draft `v0.10.0` klaar met de `upgrading.md`-sectie; gepubliceerd om 18:06; run 39828459032: gate `release -> production @ 353e53e`, `cd-packages` → `banner-kit@0.10.0` in de registry. De eerste release via de draft-flow. De release toont `github-actions[bot]` als auteur (zie Task 22c).
  - [x] `templates/project` (wat `init` in een nieuwe campagnerepo zet) op v2, in 0.13.0 (banner-kit#22) en 0.13.1 (#23), 9 december 2026: de bestanden van triodos (`ci.yml`, `cd.yml`, `check-pr.yml`, `dependabot.yml`), `.nvmrc`, `.npmrc` met de standaardregistry, `pnpm-workspace.yaml` met `@pursuit-amsterdam/*` in `minimumReleaseAgeExclude`, en `packageManager`. De oude `deploy.yml` (push op `main`, uploadde de hele repo) is weg. 0.13.0 schreef geen `packageManager`: `pnpm publish` haalt dat veld uit de gepubliceerde `package.json`, waar `init` het las. Gevonden met `init` uit het gepubliceerde pakket, niet in de tests (die lazen de `package.json` van de repo). 0.13.1 leest de pin uit `templates/project/package-manager`. Bewezen: `npx @pursuit-amsterdam/banner-kit@0.13.1 init`, dan `pnpm install` (pnpm 11, een release van minuten oud, zonder regel erbij in `pnpm-workspace.yaml`) en `pnpm build` groen. Nog niet bewezen: een nieuwe campagnerepo die zo een release publiceert.

**Stap 2, de vier banner-kit-repo's** (triodos eerst: daar wordt gewerkt, dus daar valt een fout het snelst op; dan novacollege, offlimits, warmtefonds). Per repo één PR `feature/workflows-v2` → `main`:
- [x] triodos (22 oktober 2026, triodos-html-banners#45, gemerged): pnpm (`packageManager`, `pnpm-lock.yaml`, `.nvmrc` met 22; pnpm 11 zette een `pnpm-workspace.yaml` met een `minimumReleaseAgeExclude` voor de verse 0.10.0), banner-kit `^0.10.0`, `site/` in `.gitignore`. Lokaal gebouwd: 18 banners, `site/` 872 bestanden, geen `spec.json`/`_src/`/`notes.md`/`*.orig.*`; `preview.html` in de repo is alleen een redirect naar `/`. CI groen in 26 s.
  - Gevonden: `setup-consumer` en de audit kenden het patroon "Pages bij een release" niet (geen `production`-environment, dus geen tag-ruleset). Gefixt (#110): de tag-ruleset zodra een repo via cd-gate releaset, en `github-pages` laat tags `v*` toe als cd-pages op een release draait; voor triodos met de hand gezet (`branch main` weg, `tag v*` erbij).
  - [x] `setup-consumer --apply` (Bas, 22 oktober 2026): rulesets op `main`, tag-ruleset, `github-pages` alleen `tag v*`.
  - [ ] Eerste release door een senior: Pages 200, geen `notes.md`.
  - [x] novacollege, offlimits, warmtefonds (22 oktober 2026): dezelfde PR, elk de eerste PR ooit in die repo (#1), CI groen (7, 16 en 30 banners), gemerged. offlimits en warmtefonds springen van banner-kit 0.5 naar 0.10: vóór de eerste release lokaal `pnpm build` en `pnpm dev` vergelijken met wat live staat.
  - [x] `setup-consumer --apply` op de drie (Bas, 22 oktober 2026); `github-pages` staat op alleen `tag v*`. Audit op de vier: alleen nog de Dependabot-secret `CUSTOM_GITHUB_TOKEN` (handwerk, de waarde).
  - [ ] Eerste release per repo door een senior.
- Per repo, zoals bij triodos: pnpm (`packageManager`, `pnpm-lock.yaml` in plaats van `package-lock.json`, `.nvmrc`), banner-kit naar `^0.10.0`, `.gitignore` met `site/`.
- [x] `ci.yml` met `checks: build` (`banner-kit build`: elke spec rendert, het manifest klopt, de preview-map ontstaat), `use-custom-token` (banner-kit is privé). `check-pr.yml`, `CODEOWNERS`, `dependabot.yml` (npm met de GitHub Packages-registry, en github-actions).
- [x] `cd.yml`: `release: published` + `workflow_dispatch` → gate (zonder `branch-targets`: er is geen staging) → `cd-pages@v2` met `ref`, `build-command: build`, `output-directory: site`, `use-custom-token`; `deploy.yml` weg. Een merge naar `main` deployt dus niets meer; de eerste release daarna zet de huidige stand live.
- [ ] Na de merge `setup-consumer --apply` (rulesets op `main`, `production`-environment, tag-ruleset) en de branchregel op `github-pages`: alleen tags `v*` (zoals in de voorbeeldrepo). Eerste release door een senior; de Pages-site geeft 200 en bevat geen `notes.md`. `setup-consumer` gedaan op de vier (22 oktober 2026); de eerste release staat nog open.

**Stap 3, snappcar-html-banners:**
- [x] snappcar-html-banners#8 (22 oktober 2026, gemerged): minimale `package.json` (`build` = `./generate-manifest.sh`, `zip`), lege lockfile, `.nvmrc`; `ci.yml` met `checks: build` (zonder custom token: geen pakketten); `check-pr.yml`, `CODEOWNERS`, Dependabot voor de actions; `cd.yml` zoals stap 2 met `output-directory: .`. `pnpm build` geeft lokaal en in CI hetzelfde `banners.json`.
  - [ ] `setup-consumer --apply` (Bas), `branch main` van `github-pages` af, eerste release door een senior. `setup-consumer --apply` gedaan (Bas, 27 oktober 2026): rulesets op `main`, tag-ruleset, `github-pages` alleen `tag v*`; audit 0 bevindingen. Eerste release staat nog open.

- [x] Stap 4: de audit op de vijf repo's; de tabel van de standaardinrichting hoeft niet aangepast: Pages bij een release is het patroon "achter de gate" uit [cd.md](naslag/cd.md). Gedaan (27 oktober 2026): de vier banner-kit-repo's alleen de Dependabot-secret `CUSTOM_GITHUB_TOKEN` (org-niveau, handwerk); snappcar had nog geen `setup-consumer`, inmiddels gedaan (zie stap 3).

### Task 22e: web-essentials-py op `v2` (Python-pakket)

**Aanleiding (2 november 2026):** web-essentials-py gebruikt de workflows-repo niet (stand in de [voortgang](voortgang.md#progress), punt 7).
- Eigen `release-package.yml`: bij een release komen wheel en sdist als bijlage bij de release.
- De enige afnemer, sluyter-logistics-automations, haalt het pakket via een uv git-source zonder tag → altijd de laatste `main`. Een release heeft dus geen effect.
- `cd-packages` publiceert alleen npm.

**Wat GitHub niet kan** (onderzocht op 2 november 2026):
- **GitHub Packages heeft geen registry voor Python.** Het stond op de roadmap ([github/roadmap#94](https://github.com/github/roadmap/issues/94)), maar werd op 7 juni 2023 gesloten als "not planned". `pypi.pkg.github.com` geeft 404. Handleidingen die `twine` naar GitHub Packages laten uploaden, werken dus niet.
- **Een bijlage bij een private release** is niet te installeren. De download-URL met een token geeft 404 (getest met basic auth en met bearer). Alleen de API levert het bestand, met een `Accept`-header die uv en pip niet meesturen.
- **Een Actions-artifact** verloopt na hooguit 90 dagen en is ook niet te installeren.
- **GitHub Pages** is publiek; een statische index daarop lekt het pakket.

**Besluit: open.** Drie opties, om te bespreken.

#### Optie A: de tag is de release (git-source)

Geen publicatie: een afnemer pint een tag, en uv bouwt het pakket uit de bron.

```toml
[tool.uv.sources]
web-essentials = { git = "https://github.com/Pursuit-Amsterdam/web-essentials-py.git", tag = "v1.1.0" }
```

- Voor: geen extra dienst; past in de bestaande release-flow (een senior publiceert de draft, Task 22c); v2 hoeft alleen de versie uit `pyproject.toml` te lezen.
- Tegen:
  - uv bouwt het pakket bij elke install uit de bron (wel gecachet per commit);
  - een afnemer pint één tag, zonder bereik als `>=1.1,<2`;
  - ophogen gaat met de hand (of Dependabot een git-tag in uv bijwerkt, is niet getest).
- **Token:** de `GITHUB_TOKEN` van een afnemer kan geen andere private repo clonen. Nodig is een PAT (die verloopt; zie `CUSTOM_GITHUB_TOKEN`) of een token van een GitHub App. De App die voor de audit is aangevraagd (voortgang, punt 4), zou dat kunnen. In elke afnemer twee keer: in CI en in de Docker-build. sluyter doet dat nu met een secret `GITHUB_TOKEN` en `git config url.insteadOf`.

#### Optie B: de wheel in een image op GHCR

GHCR is het enige deel van GitHub Packages dat een Python-pakket kan dragen: als bestand in een mini-image.

```dockerfile
# web-essentials-py: ghcr.io/pursuit-amsterdam/web-essentials-py:<versie>
FROM ghcr.io/astral-sh/uv:<vaste versie> AS build
WORKDIR /src
COPY . .
RUN uv build --wheel
FROM scratch
COPY --from=build /src/dist/ /wheels/
```

```dockerfile
# afnemer
COPY --from=ghcr.io/pursuit-amsterdam/web-essentials-py:1.1.0 /wheels /wheels
```

- Voor:
  - een kant-en-klare wheel, gebouwd en gepubliceerd na de gate;
  - geen extra dienst;
  - publiceren kan met de bestaande actions `setup-version` en `run-docker-build-push` (zoals de `release.yml` van sluyter); de image is een gewone Docker-build.
- Tegen:
  - uv ziet GHCR niet als index. De afnemer koppelt het pakket aan een bestand (`{ path = "wheels/web_essentials-1.1.0-py3-none-any.whl" }`), dus de wheel moet er al zijn bij `uv lock`, in CI en in de Docker-build;
  - lokaal vraagt dat eerst een script dat de wheel uit de image haalt (`docker create` + `docker cp`);
  - geen versiebereiken en geen Dependabot;
  - het past alleen netjes bij afnemers die zelf een image bouwen, zoals sluyter.
- **Token:** de eigen `GITHUB_TOKEN` met `packages: read` volstaat, zoals bij de npm-pakketten. Voorwaarde: de pakketbeheerder geeft elke afnemende repo leestoegang op de image ("Manage Actions access"). Lokaal: `docker login ghcr.io` met `gh auth token` (scope `read:packages`).

#### Optie C: een private index buiten GitHub

Uitgewerkt voor Azure Artifacts in een apart [voorstel](voorstel-azure-artifacts.md).

Een registry die werkt als PyPI. Kandidaten: Azure Artifacts (vraagt een Azure DevOps-organisatie; Azure gebruiken we al) of Gemfury. AWS CodeArtifact en Google Artifact Registry vallen af: hun tokens verlopen na uren. Zelf hosten (`pypiserver`) valt af: een host beheren hoort niet bij v2.

```toml
[[tool.uv.index]]
name = "pursuit"
url = "https://<index>/simple/"
explicit = true

[tool.uv.sources]
web-essentials = { index = "pursuit" }
```

- Voor: werkt zoals PyPI. Kant-en-klare wheels, versiebereiken, Dependabot kan ophogen, en lokaal en in CI hetzelfde.
- Tegen:
  - een extra dienst, met accounts en kosten;
  - v2 krijgt een publicatiestap voor Python (`uv build` + `uv publish` na de gate), in `cd-packages` of in een nieuwe workflow.
- **Token:** het token van de dienst. Het staat in CI van web-essentials-py (schrijven), en in CI en Docker-build van elke afnemer (lezen), via `UV_INDEX_PURSUIT_USERNAME` en `_PASSWORD`. Ontwikkelaars hebben lokaal ook een token nodig. Een PAT van Azure DevOps verloopt na hooguit een jaar.

#### Naast elkaar

| | A: git-tag | B: GHCR | C: private index |
|---|---|---|---|
| Kant-en-klare wheel | nee, bouwen uit bron | ja | ja |
| Versiebereik en Dependabot | nee | nee | ja |
| Token voor de afnemer | PAT of App-token | eigen `GITHUB_TOKEN` (`packages: read`) | token van de dienst |
| Extra dienst | nee | nee | ja |
| Lokaal ontwikkelen | gewoon (eigen git-login) | script om de wheel op te halen | gewoon (token instellen) |
| Werk in v2 | `release-draft` | `release-draft` + publiceren naar GHCR | `release-draft` + `uv publish` |
| Past bij | weinig afnemers, snel klaar | afnemers die een image bouwen | meer afnemers, ook zonder Docker |

**Let op, bij elke optie:** de naam `web-essentials` is vrij op PyPI (2 november 2026: 404). Wie de naam claimt, krijgt zijn pakket geïnstalleerd bij iedereen die `web-essentials` installeert zonder een bron in te stellen. Elke afnemer zet daarom `[tool.uv.sources]`, en een index altijd met `explicit = true`.

#### Gevonden

`setup-consumer` zet de tag-ruleset alleen als een repo `cd-gate` aanroept of een `production`-environment heeft (`releases` in `scripts/lib/consumer.ts`). web-essentials-py heeft nu geen van beide. Bij optie A kan dus iedereen met push een `v*`-tag maken, en daarmee een release voor de afnemers. Bij B en C loopt de release via de gate, en dan klopt het vanzelf.

#### Interface (`release-draft.yml`)

Nieuwe input `version-file`, met de waarde `package.json` (default) of `pyproject.toml`. Het bestand staat in `package-dir`.
- `pyproject.toml` → de workflow leest `[project].version` met `tomllib` (Python 3.12 op de runner).
- Een dynamische versie (geen `version` in `[project]`) faalt op de bestaande controle "no semver version".
- De versie moet semver zijn, zoals nu. Een prerelease als `1.2.0-rc.1` is ook geldig onder PEP 440; uv normaliseert hem naar `1.2.0rc1`.
- Verder blijft alles gelijk: tag `v<version>`, draft, notities.

#### Stappen bij elke optie

- [ ] Stap 0: kiezen tussen A, B en C (Bas, met de seniors).
- [ ] Stap 1: tests eerst, in `tests/release-draft.test.ts`:
  - `version-file: pyproject.toml` → draft `v<version>`;
  - geen `[project].version` → geweigerd;
  - een onbekende `version-file` → geweigerd;
  - zonder de input → `package.json`, zoals nu.

  Daarna `release-draft.yml` en de README.
- [ ] Stap 2: `releases` in `scripts/lib/consumer.ts` wordt ook waar bij een aanroep van `release-draft.yml@`, zodat elke repo die via de draft releaset de tag-ruleset krijgt. De audit doet hetzelfde. Test eerst.
- [ ] Stap 3: commit `feat(release-draft): read the version from pyproject.toml`, PR naar `v2`.
- [ ] Stap 4: web-essentials-py naar `v2`, één PR `feature/workflows-v2` → `main` (repo zonder `develop`):
  - `package.json` met `packageManager` en het script `build` (`uv build`), een lege `pnpm-lock.yaml`; `.python-version` en `uv.lock` staan er al. `lint` (`uv run ruff check .`) komt er pas bij als ruff erbij komt; de repo heeft nu geen ruff-config en geen tests.
  - `ci.yml` → `ci.yml@v2` met `checks: build`; `check-pr.yml`, `CODEOWNERS`, `dependabot.yml` (uv en github-actions).
  - `release.yml` → `release-draft.yml@v2` met `version-file: pyproject.toml`; `release-package.yml` weg.
  - Na de merge: `setup-consumer --apply` (rulesets op `main`, tag-ruleset); audit.

#### Stappen per optie

- **A:**
  - [ ] Eerste release via de draft: versiebump in `pyproject.toml` → draft → een senior publiceert → de tag bestaat.
  - [ ] sluyter pint die tag (met Sam, hoort bij Task 29 stap 4): `tag = "v<versie>"` in `[tool.uv.sources]`, daarna `uv lock`. De Docker-build blijft zoals hij is.
- **B:**
  - [ ] `Dockerfile` in web-essentials-py (zoals hierboven); `ci.yml` bouwt hem mee via `ci-images` of een `build`-check.
  - [ ] `cd.yml`: gate → `setup-version` + `run-docker-build-push` naar `ghcr.io/pursuit-amsterdam/web-essentials-py:<versie>`. Eerst bewijzen in de voorbeeldrepo.
  - [ ] **Handwerk:** de pakketbeheerder geeft sluyter leestoegang op de image ("Manage Actions access").
  - [ ] sluyter (met Sam): `COPY --from=` in de `Dockerfile`, de `path`-source in `pyproject.toml`, een script `scripts/fetch-wheels.sh` voor lokaal; de PAT en `insteadOf` weg.
- **C:**
  - [ ] **Handwerk:** de dienst kiezen en inrichten; een schrijftoken voor web-essentials-py en een leestoken voor afnemers, in 1Password.
  - [ ] Publicatiestap: `uv build` + `uv publish` na de gate. Een eigen workflow `cd-python.yml`, of `cd-packages` met een Python-pad; eerst bewijzen in de voorbeeldrepo.
  - [ ] sluyter (met Sam): de index in `pyproject.toml` met `explicit = true`, het leestoken in CI en de Docker-build; de PAT en `insteadOf` weg.

### Task 23: `cd-pages.yml`

**Bestanden:** maak `.github/workflows/cd-pages.yml`: `storybook-cd.yml` als basis, met `build-command` (default `build-storybook`), `output-directory` (default `storybook-static`), `codegen*`, Node uit `.nvmrc`, job `deploy` in environment `github-pages`, `run-codegen` vóór de build.

- [x] Stap 1: schrijf en lint. De Pages-actions op hun huidige versie, vastgezet op een commit: `configure-pages` v6.0.0, `upload-pages-artifact` v5.0.0, `deploy-pages` v5.0.1 (v1 gebruikte v5, v3 en v4). De build faalt met een duidelijke melding als `output-directory` geen `index.html` bevat.
- [x] Stap 2: voorbeeldrepo: `pages.yml` met `build-command: build` en `output-directory: dist` (het `build`-script schrijft `dist/index.html`); verwacht een gepubliceerde Pages-site. Pages eerst aangezet (bron: GitHub Actions); `pages.yml` met `working-directory: web`. Run 39446208947 groen, `pursuit-amsterdam.github.io/workflows-example/` geeft 200.
- [x] Stap 3: tellr-website op `@v2` zonder extra inputs (alleen `use-custom-token`, zoals in v1); Storybook nog steeds bij elke push op `develop`. Run 39447002016 groen, de Pages-site geeft 200.
- [x] Toegevoegd (21 oktober 2026): input `ref`, zodat `cd-pages` ook achter de gate kan, bijvoorbeeld voor documentatie bij een pakketrelease. Getest in de voorbeeldrepo: release v0.7.0, run 39561995763; gate, `publish` (`example-lib@0.7.0`) en `docs` bouwden allemaal cef29ed, Pages 200. `github-pages` laat daar nu `main` en `v*` toe.

**tellr-website helemaal op `v2`** (20 oktober 2026; geen Supabase, geen Swarm, geen CMS):

- [x] Inrichting: `staging` alleen vanaf `develop` en `main`; `Production` alleen tags `v*`; `OP_VAULT`/`OP_ITEM` op beide; tag-ruleset. `github-pages` liet al alleen `develop` toe.
- [x] PR naar `develop` (#41): `ci.yml` (`lint typecheck test build`), `cd.yml` (gate + `cd-vercel`, `health-path: /`), Storybook via `cd-pages@v2`, check-pr `@v2`, `CODEOWNERS`. De `.nvmrc` met `24` stond er al. De verplichte checks hielden hun naam.
- [x] `develop` → `main` (#42). Staging via een handmatige start vanaf `develop` (run 39447222444): gate, deploy naar het custom environment `staging`, health-check 200.
- [x] Rulesets op `develop` (up-to-date aan) en `main` (uit); de klassieke protectie is weg.
- [ ] Eerste productiedeploy via `v2`: bij de volgende release. `VERCEL_TOKEN` staat nog op de repo in plaats van op de environments (handwerk: de waarde).
- [x] Stap 4: commit `feat: add cd-pages.yml`.

---

## Plak 6: toetsen, inrichten, migreren

### Task 24: `scripts/audit-consumers.sh` en `audit-consumers.yml`

**Bestanden:**
- Maak: `scripts/audit-consumers.sh` uit het concept-blok, plus: per environment de branchregels (`deployment_branch_policy`) en of de deploy-secrets op het environment staan en niet ook op de repo; een environment dat bestaat zonder regels is een bevinding (Review Focus 4); repo's die alleen losse actions of alleen cd-pages aanroepen, krijgen alleen de check-pr-, protectie- en Dependabot-controles.
- Maak: `.github/workflows/audit-consumers.yml`: wekelijks en `workflow_dispatch`, environment `audit` (alleen `v2`), GitHub App-token via `actions/create-github-app-token` op vaste commit, draait het script en werkt één issue bij. `schedule` werkt alleen vanaf de default branch; die staat sinds 9 december 2026 op `v2` (Task 28 stap 4). Met de workflow komt het script `consumer:audit:remote` (`gh workflow run audit-consumers.yml`) terug in `package.json`: het stond er eerder al, maar faalde zolang de workflow niet bestond.

- [x] Stap 1: `pnpm lint`; `pnpm audit:consumers -- …` op tellr-website, workflows-example, template-nextjs-vercel, pursuit-website-2025, integrators-website-2025 en jest-config: 37 bevindingen, elk nagelopen tegen de standaard; geen valse meldingen. gp-map-webapp staat nog op v1 (Plak 4) en is daarom niet de nulmeting.
  - Bijgesteld: **TypeScript in plaats van bash** (`scripts/audit-consumers.ts`, met `scripts/lib/`). De bash-versie liep tegen drie fouten aan die pas op echte repo's bleken: YAML lezen met `awk` begreep alleen 2 spaties inspringen, `gh api` zet zijn foutmelding op stdout, en `--jq` geeft niets voor `null`. Met de `yaml`-parser en Octokit zijn die weg, en `migrate-consumer` (Task 26) moet YAML herschrijven met behoud van commentaar. De bash-versie diende als referentie: de TypeScript-versie gaf op dezelfde zes repo's dezelfde 37 bevindingen, regel voor regel.
  - Bijgesteld: deze repo draait op Node 26 (`.nvmrc`) en pnpm 11.28.5; `lint` typecheckt de scripts, en self-CI installeert Node uit `.nvmrc` en de dependencies.
  - Uitgebreid ten opzichte van het concept: per environment de branchregels (staging `develop` + `main`, production tags `v*`), de tag-ruleset, klassieke protectie gemeld (de standaard is twee rulesets), een ruleset met checks én bypass, deploy-secrets op de repo of op `integration`, `packageManager`, lockfile en `.nvmrc`, de CI-push op `develop`/`acceptance`, en de CMS-inputs bij `tms: true`. Wat een repo moet hebben, hangt af van wat hij aanroept (deploy of publiceer: alles; anders alleen check-pr, protectie, CODEOWNERS en Dependabot).
  - Bijgesteld (25 november 2026): roept geen workflow op de default branch deze repo aan, dan leest de audit die van `develop`. Zo valt een repo met `.github/` alleen op `develop` niet meer buiten de audit en de telling (den-haag-casusregie-automations). Hij meldt dan ook dat `workflow_run`, `workflow_dispatch` en `schedule` alleen de workflows op de default branch starten, zodat CD nooit start. `setup-consumer` leest per branch de workflows van die branch, zoals eerst.
- [x] Stap 2: test Review Focus 4: in de voorbeeldrepo de regels van `acceptance` tijdelijk weggehaald → "environment 'acceptance' has no deployment branch policy: any branch may deploy to it"; regels teruggezet, melding weg. (De eerste poging miste hem: `gh --jq` geeft niets voor `null`.)
- [ ] Stap 3: GitHub App `workflow-consumers-audit` aanmaken (**handwerk**, een org-owner). Bas is lid, geen owner: verzoek aan de owners verstuurd (27 oktober 2026), met de voorkeur dat een owner Bas App manager maakt. Webhook uit. Rechten, alle alleen-lezen: op repo's Administration, Contents, Environments, Metadata, Secrets, Variables en Dependabot secrets; op de org Members en Dependabot secrets. (Het eerste lijstje hier miste Variables, Dependabot secrets en Members: het script leest `actions/variables` en de environment-variabelen, de Dependabot-secrets op repo- en org-niveau, en de leden van `senior-developers`.) Installeren op Pursuit-Amsterdam, alle repo's. App-id en private key als secrets op environment `audit` (alleen `v2`).
- [ ] Stap 3b: lokaal de rechten testen, vóór er een workflow is. `scripts/app-token.ts <app-id> <key.pem>` (alleen `node:crypto`): een JWT met de key, de installatie op de org opzoeken, een token van een uur aanvragen en alleen dat printen. Dan `GH_TOKEN=$(node scripts/app-token.ts …) pnpm consumer:audit` naast een run met de eigen `gh`-login: dezelfde bevindingen, geen 403. Een verschil wijst een ontbrekend recht aan.
- [ ] Stap 4: default branch van deze repo op `v2` (Task 28 stap 4, naar voren gehaald: `schedule` en `workflow_dispatch` starten alleen een workflow die op de default branch staat), dan `audit-consumers.yml` en de eerste run met `gh workflow run audit-consumers.yml --ref v2`; verwacht een issue "Consumer audit" met het rapport.
- [ ] Stap 5: commit `feat: add audit-consumers script and weekly workflow`. Het script is gecommit (#72); `audit-consumers.yml` bestaat nog niet en volgt na stap 3.

### Task 25: `scripts/setup-consumer.ts`

**Bestanden:** maak `scripts/setup-consumer.ts <repo> [--vercel|--swarm|--supabase]`: maakt environments `integration`, `staging`, `production` (en `acceptance` als de branch bestaat) met de branchregels uit de standaard, zet lege variabelen (`OP_VAULT`, `OP_ITEM`, en per target `VM_SSH_*` of `SUPABASE_PROJECT_REF`), per beschermde branch (`main`, en `develop` en `acceptance` als ze bestaan) twee rulesets: checks zonder bypass, en review (code owners, geen force push of verwijderen) met bypass voor admins alleen op PR's; daarna haalt het de klassieke branchprotectie weg, pas als de rulesets staan. Het zet ook de tag-ruleset op `v*` (aanmaken, wijzigen, verwijderen alleen voor admins). Het zet `.github/CODEOWNERS` niet (dat doet Task 26) en meldt welke secrets de beheerder nog moet zetten, ook `CUSTOM_GITHUB_TOKEN` als de CI `use-custom-token` gebruikt. Idempotent: een tweede run verandert niets.

- Bijgesteld (21 oktober 2026):
  - TypeScript, zoals de audit; de gedeelde code (welke workflows een repo aanroept) staat in `scripts/lib/consumer.ts`, en de audit gebruikt die nu ook (uitvoer identiek).
  - Standaard een dry run; `--apply` voert uit. Elke regel is `create`, `update`, `remove`, `todo` of `note`.
  - Geen `--vercel|--swarm|--supabase`: het profiel komt uit de workflows van de repo, net als in de audit. De verplichte checks ook: `<job van de aanroeper> / pipeline` voor elke aanroep van check-pr of CI.
  - Geen lege variabelen: GitHub weigert een variabele zonder waarde. Ontbrekende variabelen en secrets zijn `todo`'s.
  - Laat staan en meldt (`note`): environmentnamen met hoofdletters (hernoemen gooit de secrets weg), extra branchregels, environments buiten de standaard, andere rulesets op dezelfde branch. Bestaande wachttijd en reviewers van een environment blijven.
  - Een bestaande ruleset met dezelfde naam wordt bijgewerkt; zo zijn de rulesets van de eerdere migraties meteen goed.
- Bijgesteld (26 oktober 2026): up-to-date ook uit op `develop` en `acceptance`; alleen `main` van een repo zonder `develop` houdt het. Een terug-merge `main` → `develop` na een hotfix stond op "out-of-date", en "Update branch" werd geweigerd, want dat zet een merge-commit op de beschermde `main` (variantzorg-frontend #152, multifill-planning-tool #296). Hetzelfde geldt voor `develop` → `acceptance`. De audit meldt up-to-date nu op elke branch van een repo met `develop`.
- [x] Stap 1: `pnpm lint`; dry run op acht ingerichte repo's (workflows-example, tellr, pursuit-website, integrators, tms-test, gp-container-tracking, text-extract, eslint-config): geen wijzigingen behalve de rulesets op `acceptance` in de voorbeeldrepo en `production` + tag-ruleset in gp-container-tracking (niet uitgevoerd: daar is staging de productie). Daarna in de voorbeeldrepo de tag-ruleset verwijderd en up-to-date op `develop` uitgezet; `--apply` zet beide terug plus de rulesets op `acceptance`. `pnpm audit:consumers -- workflows-example` meldt daarna alleen de workflowbestanden (geen CI-push op `acceptance`, geen `dependabot.yml`), niets van de inrichting.
- [x] Stap 2: tweede run: `no changes`.
- [x] Stap 3: commit `feat: add setup-consumer script`.

### Task 26: migratiescript

**Bestanden:** maak `scripts/migrate-consumer.ts <repo>`: kloont de repo, zet `.github/CODEOWNERS` op `* @Pursuit-Amsterdam/senior-developers` als die regel ontbreekt, herschrijft `.github/workflows/*.yml` volgens de tabellen in [ci.md](naslag/ci.md), [cd.md](naslag/cd.md) en de [migratievoorbeelden](naslag/migratievoorbeelden.md) (`@main` → `@v2`, `run-*` → `checks`, `onepassword_*` weg, twee deploy-jobs → gate + deploy, trigger `push` → `workflow_run`, `head-ref`/`base-ref` weg), draait `setup-consumer.sh`, en opent een PR naar `main` met een checklist van wat handmatig blijft (secrets verplaatsen, `package.json`-scripts, verplichte checks vlak vóór de merge). Lessen uit de template, als controles in het script of als punten op die checklist: `CUSTOM_GITHUB_TOKEN` moet de repo kunnen zien als de aanroep `use-custom-token` zet; een CI die lang rood was, laat na de install verborgen fouten zien (reken op een lint- of testfix in dezelfde PR); repo's met tests en de `react`/`next`-preset hebben `@pursuit-amsterdam/jest-config` ≥ 1.0.1 en `@testing-library/jest-dom` nodig; op TypeScript 6 horen de testtypes in `types` van `tsconfig.json`.

- Bijgesteld (22 oktober 2026):
  - TypeScript, zoals audit en setup-consumer. De omzetting zelf is een pure functie in `scripts/lib/migrate.ts` (geen netwerk, geen git), getest met `node --test scripts/lib/` (12 tests, in `pnpm test`; drie mutaties maken elk een test rood). `scripts/migrate-consumer.ts` kloont, toont de diff, en pusht pas met `--apply`.
  - PR's: met `develop` een draft-PR `feature/workflows-v2` → `develop` én `hotfix/workflows-v2` → `main` met dezelfde bestanden (`workflow_run` en `release` lezen `cd.yml` van `main`; geen app-wijzigingen naar `main`). Zonder `develop` één PR naar `main`.
  - `setup-consumer` draait niet in het script maar na de merge, als checklistpunt: rulesets met `run-ci / pipeline` zouden open PR's blokkeren. Het script zet alleen `OP_VAULT`/`OP_ITEM` op bestaande environments, uit de 1Password-namen in de v1-YAML, en overschrijft nooit een waarde.
  - Wat het herkent: `web-ci` (één aanroep) → `ci.yml` met `checks` uit de `run-*`-vlaggen, alleen voor scripts die in `package.json` staan; `web-cd` voor staging en productie → gate + `cd-vercel` (`codegen_command` → scriptnaam, `prepare-package`, `build-mode`); alleen productie → geen `workflow_run`, lege `branch-targets`; geen `develop` → ook alleen productie (zo deployen die repo's in de praktijk: zonder `develop` draaide staging nooit, en er is geen staging-environment in GitHub of Vercel); `check-pr` → de standaardaanroeper; `storybook-cd` → `cd-pages@v2` met dezelfde triggers. Verder `.nvmrc` uit `node-version`, `CODEOWNERS` met de seniors, de Dependabot-token. Het zet nooit een half bestand om: wat het niet herkent (acceptance, `backend-ci`, `vm-cd`, eigen jobs) blijft staan en komt op de checklist, met de lessen uit de template als controles.
  - Bijgesteld (22 oktober 2026, #91): een repo zonder `develop` krijgt geen staging; ook `setup-consumer` en de audit verwachten `staging` alleen als `develop` bestaat. Eerst was het `main=staging`, maar intersekse, provincie-utrecht, github-wrapped, copy-mvp en stage-presentation hebben nooit naar staging gedeployd.
- [x] Stap 1: dry run op klonen van qpido-website (twee deploy-jobs), copy-mvp (geen `develop`), web-essentials-dashboard (alleen productie) en foodcabinet-website (acceptance): uitvoer zoals het migratievoorbeeld, `actionlint` schoon; foodcabinet houdt zijn CD (acceptance) met een checklistpunt.
- [x] Stap 2: gp-groot-automations. Ruling: `backend-ci` (Python via turbo en `backend/package.json`) en `vm-cd` (Swarm) zet het script niet om; die repo's (groep C: gp-groot, automations-blueprint, integrators-automations, sluyter) blijven handwerk, zoals gp-map en container-tracking. Uitvoer: alleen check-pr, `.nvmrc`, Dependabot, met checklistpunten voor CI, CD en de ontbrekende `package.json`; `actionlint` schoon.
- [x] Stap 3: commit `feat: add migrate-consumer script`.
- [x] Eerste echte migratie (22 oktober 2026): qpido-website, `--apply` → draft-PR's #87 (`develop`) en #88 (`main`), `OP_VAULT`/`OP_ITEM` op `staging` en `production`. Drie keer rood, drie lessen in het script:
  - 403 op `@pursuit-amsterdam/web-essentials`: v1 CI zette geen `use-custom-token`, v1 CD wel. Het script geeft CI nu het custom token zodra de repo private pakketten gebruikt (#93).
  - `jest` faalt zonder tests: v1 draaide `test --passWithNoTests`. qpido heeft geen tests, dus `test` uit `checks`; het script waarschuwt ervoor (#94).
  - `build` faalt zonder `REVALIDATE_SECRET_KEY`: v1 CI laadde 1Password. `build` uit `checks`, CD bouwt met de waarden; het script waarschuwt ervoor (#94).
  - Daarna groen (`lint typecheck`). #88 en #87 gemerged; staging via v2 (gate `workflow_run -> staging @ 9faa543`, Vercel `staging`). `setup-consumer --apply`, tweede run `no changes`; `OP_SERVICE_ACCOUNT_TOKEN` van `integration` weg. Productie bij de volgende release.
- [x] Tweede migratie (22 oktober 2026): developer-onboarding-project, `--apply` → #25 (`develop`) en #26 (`main`), meteen groen (lint, typecheck, test, build). Gemerged; staging via v2 (gate `workflow_run -> staging @ 51e8d55`). `setup-consumer --apply`: de klassieke protectie eiste `build-and-test` en `check-pr`, checks die niet meer bestonden.
  - Bijgesteld: de app haalt zijn waarden uit Vercel, niet uit 1Password. Audit en `setup-consumer` melden `OP_VAULT`, `OP_ITEM` en `OP_SERVICE_ACCOUNT_TOKEN` nu alleen als de repo 1Password gebruikt (de workflows noemen het, of een deploy-environment heeft er al een van).
- [x] Derde en vierde migratie (22 oktober 2026), elk `--apply`, merge, staging via v2, `setup-consumer --apply`, tweede run `no changes`:
  - unconsultants-website: #66 (`develop`), #67 (`main`), meteen groen (typecheck, test, build). Staging @ a3b4ba7.
  - scm-executives-website: #111, #112; geen tests, dus `test` uit `checks` (de checklist voorspelde het). `prepare-package` kwam mee. Staging @ feea0e1. De ruleset "Copilot review for default branch" (februari 2026) weg.
  - Lege `Preview`-environments weg in beide. all-connect-solutions-website en foodcabinet-website overgeslagen (beide opgezegd, 22 oktober 2026); multifill-planning-tool wacht.
- [x] Vijfde migratie (22 oktober 2026, door Bas zelf): variantzorg-frontend, #149 (`develop`) en #150 (`main`), staging via v2 om 15:48; `setup-consumer` gedaan (tweede run `no changes`), audit alleen de hoofdletters in de environmentnamen. Daarbij gevonden: `setup-node-pnpm` pinde `pnpm/action-setup` v4.3.0 (Node 20) → v6.1.0 (#105).
- [x] Zesde migratie (22 oktober 2026): nextjs-feature-flags, #3 (`develop`) en #4 (`main`), gemerged om 21:14 nadat Bas de klassieke protectie had losgemaakt (`enforce_admins` plus de oude checknaam blokkeerden ook de admin); `setup-consumer --apply` (9 wijzigingen, tweede run `no changes`), audit alleen de Vercel-secrets die op org-niveau staan (`VERCEL_TOKEN`, `VERCEL_ORG_ID`). Na de merge rood op `main` en `develop`: `turbo run typecheck` draait de demo-app vóór de build van core, dus zonder `dist` zijn de types `never`; de PR-runs slaagden op een turbo-cachehit. Fix (`typecheck` `dependsOn: ["^build"]`, zoals het open #2 al had): #5 (`main`) en #6 (`develop`). Release Draft maakte meteen een draft `v0.6.0-beta.1` voor de al gepubliceerde versie; de volgende push met een hogere versie ruimt die op. Pakketrepo met een demo-app op Vercel: het script deed CI, check-pr, `CODEOWNERS` en Dependabot; met de hand `cd.yml` → gate (`allow-prerelease`) + `cd-vercel` + `cd-packages`, `release-package.yml` (release `created`, `setup-node-pnpm@main`, `npm publish`) weg, `release-draft.yml` met `package-dir: packages/core`. `CUSTOM_GITHUB_TOKEN` is niet beschikbaar voor deze repo; zoals v1 en web-essentials-cli leest de CI de privépakketten met `GITHUB_TOKEN`, met `packages: read` op de aanroeper (v1 zette geen permissions; de v2-aanroeper zet `contents: read` en kreeg een 403 op `eslint-config`). Na de merge: `setup-consumer`, `packages/core` ophogen vóór de eerste release (tags gaan van `0.6.0-beta.1` naar `v*`; `0.6.0-beta.1` staat al in de registry), `VERCEL_TOKEN`/`VERCEL_ORG_ID` op `production` controleren (de v1-run kreeg ze uit de org), PR #2 `develop` laten bijhalen.
- [x] Zevende migratie (22 oktober 2026): tellr-webapp, met de hand (het script laat `ci.yml` met rust zodra er een `backend-ci` naast `web-ci` staat): #454 (`develop`) en #455 (`main`), beide groen. Het script deed `cd.yml` (gate + cd-vercel, de acceptance-job weg: er is geen acceptance-branch), `check-pr.yml`, `storybook-cd.yml` → `cd-pages@v2` vanuit `apps/webapp`, `CODEOWNERS`, `dependabot.yml` en `OP_VAULT`/`OP_ITEM` op `staging` en `Production`. Met de hand: `ci.yml` (één `run-ci` met `dbtest` en `database: supabase`, 1Password zoals in v1), het rootscript `dbtest`, `//#dbtest` in `turbo.json`, en de Supabase CLI naar 2.121.0 (zie Task 19 stap 4). Migraties blijven via de Supabase-integratie gaan (de check "Supabase Preview" staat op de PR), zoals basko. Drie keer rood voordat het groen was; de eerste twee zijn lessen voor het script:
  - [x] #454 en #455 gemerged (22 oktober 2026, 20:38). CI op `develop` groen; eerste staging-deploy via v2, run 39851164270: gate `workflow_run -> staging @ e2e0ccc`, Vercel `staging` groen. Storybook via `cd-pages` eerst rood: `setup-node-pnpm` zette token en install in `apps/webapp`, en pnpm leest registry-auth alleen uit de `.npmrc` van de workspace-root (`ERR_PNPM_TARBALL_URL_MISMATCH` op de zes `@pursuit-amsterdam`-packages; v1 installeerde aan de root). Gefixt in #118: install en `.npmrc` op de dichtstbijzijnde `pnpm-workspace.yaml`, `.npmrc` aangevuld in plaats van overschreven. Rerun groen, Pages-site bijgewerkt om 20:50.
  - [x] Script (22 oktober 2026): `backend-ci` met alleen `run-supabase-test: true` (geen Python, geen Postgres, geen `working-directory`) naast één `web-ci` → één `ci.yml` met `database: supabase` en `dbtest` achteraan in `checks` (`seed: true` → `supabase-seed: true`). Het rootscript en de turbo-roottask zijn **patches** (`Migration.patches`): ze werken op de eigen `package.json` en `turbo.json` van elke branch, zodat de hotfix naar `main` nooit develops kopie krijgt. Checklist: geen of niet-exacte `supabase` in `package.json`, en `[local_smtp]` in `config.toml` met een CLI ouder dan 2.108.0. Vier tests in `migrate.test.ts`, plus de patches op tellr's oorspronkelijke bestanden gedraaid (idempotent).
  - [x] `setup-consumer --apply` (Bas, 22 oktober 2026): twee rulesets op `main` en `develop` met `run-check-pr / pipeline` en `run-ci / pipeline`, tag-ruleset, klassieke protectie weg; `staging` alleen `develop` en `main`, `Production` alleen tags `v*`, `github-pages` alleen `develop`. Audit daarna: vier bevindingen, allemaal handwerk.
  - [ ] Handwerk: `VERCEL_TOKEN` van de repo naar `staging` en `production`, `Production` → `production`, `preview` weg, Dependabot-secret `CUSTOM_GITHUB_TOKEN`. Productie bij de volgende release door een senior.
- [x] Achtste migratie (2 november 2026): web-essentials-dashboard, met de branches van het script (dry run) en twee aanpassingen: #41 (`main`) en #42 (`develop`). Alleen productie (`branch-targets: ""`).
  - CI: `lint typecheck test` zonder secrets (42 tests). Geen `build`: `next build` prerendert `/login`, en dat vraagt de Supabase-waarden. Geen 1Password meer in CI (v1 laadde de productiekluis in elke CI-run).
  - CD: release → gate → `cd-vercel` met `health-path: /api/health`. Supabase blijft buiten CD: migraties via de GitHub-integratie (020, de fix voor de rol bij registreren, stond al live), edge functions en secrets met de hand.
  - Gevonden: `setup-consumer` wilde een `staging` voor elke repo met `develop`, ook met `branch-targets: ""`. Opgelost in #146: het script leest `branch-targets` van `cd-gate`.
  - Release v2026.11.02 (run 41465017312): live op `dash.pursuit.amsterdam`, maar rood. De health check vraagt de deployment-URL op, en Deployment Protection stuurde die door naar de Vercel-login (10 keer 302). Opgelost in #147: `cd-vercel` leest het bypass-secret ook uit het 1Password-item, en een login-redirect faalt meteen met uitleg. Daarna een deploy vanaf de tag (run 41467126390): health 200.
  - [x] `setup-consumer --apply` (Bas): rulesets, tag-ruleset, `Production` alleen tags `v*`; package-token op `integration`, `Production` en als Dependabot-secret.
  - [ ] Handwerk: `OP_SERVICE_ACCOUNT_TOKEN` van de repo naar `Production` (vraagt beheerrechten in 1Password), daarna `setup-consumer --apply` voor het repo-secret `CUSTOM_GITHUB_TOKEN`.

### Task 27: README op `v2`

- [x] Stap 1: herschrijf `README.md` op `v2`: per workflow en action de inputs uit de naslag, de standaardinrichting, en de drie scripts. Verwijder `framework` uit elk voorbeeld.
- [x] Stap 2: commit `docs: rewrite README for v2`. (Geen banner of tekstcorrectie op `main`: `main` van deze repo blijft onaangeroerd.)
- Besluit Bas (27 oktober 2026): geen inputs in de README maar een korte ingang in het Nederlands; de `description`-velden in de YAML zijn de bron. `framework` staat in geen enkel voorbeeld.

### Task 28: v1 weg op `v2`

- [x] Stap 1: verwijder op `v2`: `web-ci.yml`, `backend-ci.yml`, `fullstack-ci.yml`, `web-cd.yml`, `backend-cd.yml`, `vm-cd.yml`, `storybook-cd.yml`, `codegen.yml`, `run-pnpm-build-test`, `run-python-checks`, `run-supabase-test`, `deploy-supabase`; verwijder `head-ref`/`base-ref` uit `check-pr.yml`. (27 oktober 2026, met CLAUDE.md bijgewerkt.)
- [x] Stap 2 (27 oktober 2026): de audit leest alleen de default branch en zoekt niet naar v1-bestanden op `@v2`, dus in plaats daarvan een scan van 49 consumer-repo's op `main`, `develop`, `acceptance` en `staging`: 0 aanroepen van een v1-workflow of -action met `@v2`, 0 aanroepen van `check-pr.yml@v2` met `head-ref`/`base-ref`. Alleen v1-aanroepers (`@main`) geven die nog mee; `migrate-consumer` haalt ze weg. Geen blokkade meer om op alle v1-repo's te wachten: v1 pint `@main`, en `main` blijft staan.
- [x] Stap 3: commit `chore: remove v1 workflows and actions from v2`.
- [x] Stap 4 (**handwerk**): zet de default branch van deze repo op `v2`. **Gedaan (9 december 2026).** Consumers merken niets (hun refs zijn expliciet), maar vanaf nu draaien `schedule` en `workflow_dispatch` vanaf `v2`, en toont de Actions-tab de v2-workflows. Verwacht: de eerstvolgende wekelijkse audit draait vanzelf. Hoeft niet te wachten op de v1-repo's (Bas, 8 december 2026; het besluit van 27 oktober vervalt): `main` blijft bestaan, dus hun `@main` blijft werken. Zinvol zodra de audit-workflow er is (Task 24 stap 3). Vooraf nalopen: de rulesets van deze repo, en links naar de v1-README die naar `main` moeten blijven wijzen. Nagelopen (9 december 2026):
  - De twee rulesets op `v2` (checks zonder bypass; review, seniors mogen overslaan) richten op `refs/heads/v[0-9]*`, niet op de default branch: ze veranderen niet.
  - `main` heeft klassieke protectie: 1 review, geen verplichte checks, geen delete. De REST-API meldde force push aan: dat was één persoonlijke uitzondering (samtitarsolej mocht force pushen), de regel zelf stond uit. Een `PUT` op de protectie verandert dat niet; de uitzondering is weggehaald met de GraphQL-mutatie `updateBranchProtectionRule` (`bypassForcePushActorIds: []`). Nu kan niemand force pushen op `main`, waar de v1-repo's op pinnen.
  - Dependabot leest zijn config alleen op de default branch. `dependabot.yml` staat alleen op `v2`, dus voor deze repo draait Dependabot nu niet; na het omzetten wel, met PR's `dependabot/*` → `v2` (`target-branch: v2`). check-pr draait niet op de PR's van deze repo zelf, dus alleen `pipeline` en een review.
  - De README op `v2` linkt naar de README op `main` voor v1.

### Task 29: de blueprint-familie en sluyter op `v2` (groep C, **handwerk**, met Sam)

**Onderzocht (22 oktober 2026):** automations-blueprint, bnext-automations, integrators-automations, gp-groot-automations en sluyter-logistics-automations. Alle vijf van Sam Titarsolej.

De integratie met v2 (leestoken, drift-check, template-grens) staat in een apart [voorstel](voorstel-automations.md) (3 november 2026).

**Bijgewerkt 15 december 2026.** schotpoort-automations (Tim, sinds 4 december 2026, template `v0.7.1`) is een vierde instantie; gp-groot is er nu ook een (`v0.7.0`). Alle vier nagelopen in het [voorstel](voorstel-automations.md#wat-de-instanties-nu-draaien). Twee nieuwe delen daar: de instantie bezit haar eigen workflows (`review .github/**` in de MANIFEST, deel 3), en de blueprint releaset via een draft die een senior publiceert, omdat de tag-ruleset de tag van `blueprint-release.yml` weigert (deel 6).

**Wat het is.** automations-blueprint is een "fork-and-fill"-skelet: FastAPI-API plus Celery-worker (`apps/backend`, uv) en een Next.js-dashboard (`apps/web`), als Turborepo met in `apps/backend/package.json` dunne `uv run`-scripts voor `lint`, `test` en `build`. integrators-automations (template v0.6.2, actief, VM 20.229.241.18 met Key Vault) en bnext-automations (v0.4.0, actief) zijn instanties: `template/sync.py` haalt de template-bestanden op, en het MANIFEST markeert `.github/**` als `sync`. **De workflows van een instantie zijn dus eigendom van de blueprint**; `template-drift.yml` meldt elke lokale wijziging als drift. gp-groot-automations is de voorloper zonder template (stil sinds 19 augustus 2026, branch `port-to-blueprint`, VM 4.231.114.19). sluyter-logistics-automations is één Python 3.13-app op een Azure Queue (stil sinds mei 2026) met alleen `release.yml`: bij een release een image naar GHCR via `setup-version` en `run-docker-build-push` rechtstreeks op `@main`.

**Wat ze draaien (v1):** `web-ci` en `backend-ci` (die laatste slaat al zijn stappen over, zie de [auditbevindingen](naslag/auditbevindingen.md)), een eigen `image-ci.yml` (paths-filter, Docker-build met health-probe), `check-pr`, en `cd.yml` op een `v*`-tag naar `vm-cd` met `migrate-image`, 1Password uit `vars`, bij integrators ook `migrate-env` en een environment-keuze. Geen staging.

**Wat v2 al dekt:** alles. `ci.yml` met turbo, `database: postgres` en `redis`; `ci-images` in plaats van `image-ci.yml`; `cd-gate` plus `cd-swarm` met `migrate-image`, `migrate-env`, `pre-deploy` en dezelfde secret-id `NODE_AUTH_TOKEN` voor de Docker-build. Het [Swarm-migratievoorbeeld](naslag/migratievoorbeelden.md#migration) geldt; productie alleen bij een release.

**Besluiten vooraf, met Sam:**
- [x] **Key Vault: buiten scope van v2** (besloten 23 oktober 2026). De blueprint-`cd.yml` geeft `keyvault-name` en `keyvault-secrets` mee (PR #26 op `main`, nooit gemerged; `vm-cd@main` en `cd-swarm@v2` kennen ze niet; bnext haalde ze op 22 oktober weg omdat CD met een `startup_failure` stopte). Het onderliggende probleem: het origin-certificaat staat in 1Password, maar de VM leest het bij boot uit Key Vault, en daartussen zit een mens met `az keyvault secret set`, een SSH-sessie voor `refresh-cert.sh` en een Traefik-herstart. Dat is provisioning van de host, en v2 plaatst niets op de host: het controleert (`pre-deploy`). Key Vault, cloud-init en het certificaat blijven infra van de blueprint, bij Sam; #26 gaat niet naar v2 (zie [Task 16](#task-16-deploy-swarm-met-pre-deploy) voor het onderzochte alternatief). Of #26 op `main` blijft of dicht gaat is aan Sam. Eerst bij `secret-files` bedacht, teruggedraaid na de vraag of dit niet infra-provisioning is.
- [ ] **Variabelennamen.** De blueprint leest `VM_HOST`/`VM_USER`; integrators, gp-groot en de standaard gebruiken `VM_SSH_HOST`/`VM_SSH_USER`. bnext heeft op `production` en de repo geen enkele variabele; of ze org-breed staan is zonder `admin:org` niet te zien. Gelijktrekken in de blueprint.
- [ ] **Rode CI.** In v2 draaien `ruff` en `pytest` echt. Per instantie een opruim-PR inplannen.

**Stappen:**
- [ ] Stap 1: automations-blueprint naar v2, één PR naar `main`: de MANIFEST met `review .github/**` ([voorstel deel 3](voorstel-automations.md#3-de-instantie-bezit-haar-ci-en-cd)), `ci.yml` (twee jobs: `run-ci` en `run-ci-images`, `image-ci.yml` weg), `cd.yml` (gate + cd-swarm, `release: published` in plaats van de tag-push), `check-pr.yml`, `blueprint-release.yml` met een draft in plaats van een tag ([deel 6](voorstel-automations.md#6-releases-één-model-dat-van-v2)). Geen `CODEOWNERS` (Task 32). Daarna een template-versie taggen.
- [ ] Stap 2: `template/sync.py` in bnext-automations, schotpoort-automations en integrators-automations; de v2-aanroepen in de eigen `.github/`; per repo `consumer:setup --apply` (tag-ruleset, `production` alleen tags `v*`), `VM_SSH_*`, `OP_VAULT`/`OP_ITEM` op `production`; eerste release door een senior. bnext heeft de rulesets al (15 december 2026).
- [ ] Stap 3: gp-groot-automations ~~pas na de merge van `port-to-blueprint`~~: is nu een instantie op `v0.7.0`, dus zoals stap 2. `NPM_TOKEN` wordt `CUSTOM_GITHUB_TOKEN`.
- [ ] Stap 4: sluyter-logistics-automations, na een levensteken van Sam: `release.yml` op `@v2` (beide actions blijven bestaan met dezelfde interface), plus `check-pr.yml`, `CODEOWNERS` en een `ci.yml` met een `package.json` met `"lint": "uv run ruff check ."`.

### Task 30: lichte bescherming uit CODEOWNERS

**Vervangen door [Task 32](#task-32-geen-codeowners) (25 november 2026):** geen CODEOWNERS en geen profielen meer; in big-chef-webapp is Matthijs admin.

**Gebouwd (#152, 3 november 2026); stap 6.5–6.7 vervallen met Task 32 (25 november 2026).** Use case 30: in een lichte repo hoeft geen PR een review, en mag een release zonder senior, voor iedereen met schrijfrechten. De `*`-regel in CODEOWNERS bepaalt het profiel. `setup-consumer` zet de review- en de tag-ruleset die daarbij horen, en de audit toetst ertegen. De regels, de tabellen en het voorbeeld staan in de [uitwerking](use-cases.md#light). Aanleiding: big-chef-webapp. Die zit nog op v1, is nooit gedeployd (alle 7 CD-runs rood, geen secrets) en krijgt op `v2` alleen CI.

**Al gekozen (Bas, 3 november 2026):**

- **Bron:** de `*`-regel op de default branch én op `develop`. Verschillen ze, dan geldt standaard en volgt een bevinding.
- **Wie:** licht geldt voor iedereen met schrijfrechten. GitHub kan het niet tot de eigenaar beperken (een bypass op een user bestaat niet), en rechten per repo willen we niet.
- **Releasen:** bij licht mag iedereen met schrijfrechten een `v*`-tag maken, en dus deployen. Een PR die de eigen CI omzeilt, is daarmee een geaccepteerd risico.
- **Naam:** dezelfde naam bij beide profielen, met de bestaande `update`.
- **De vraag:** "standaard of licht?" zit in `migrate-consumer`; `setup-consumer` vraagt alleen een bevestiging om te versoepelen.
- **Uitzondering op twee besluiten:** voor lichte repo's geldt geen verplichte review en geen "alleen seniors deployen". Vastgelegd in `beslissingen.md`.

**Bestanden:**

- Maak: `scripts/lib/protection.ts` en `scripts/lib/protection.test.ts`, met alleen pure functies, zodat het gedrag test-first kan:
  - `profileFrom(files, errors)`: van de CODEOWNERS en de fouten per branch naar `standard`, of naar `light` met eigenaren, plus bevindingen;
  - `reviewRuleset(branch, profile)` en `tagRuleset(profile)`, verplaatst uit `setup-consumer.ts`;
  - `rulesetAction(profile, actual, { apply, tty })` → `none`, `tighten`, `ask` of `todo`;
  - `protectionFindings(profile, rules)` voor de audit.
- Wijzig: `scripts/setup-consumer.ts`. Het leest CODEOWNERS en de fouten per branch, stelt de vraag (het patroon van `review-vaults`), en krijgt een nieuwe kop (r. 14–15 zegt nu dat CODEOWNERS niet zijn werk is).
- Wijzig: `scripts/audit-consumers.ts`: r. 194, 217–218 (review), r. 280–285 (tag-ruleset), r. 357–361 (CODEOWNERS).
- Wijzig: `scripts/lib/migrate.ts` (r. 436–440) en `scripts/migrate-consumer.ts`: de vraag, `--owner`, CODEOWNERS voor licht, en geen seniors-regel meer bovenaan.
- Gewijzigd: `docs/v2/naslag/standaardinrichting.md` en `beslissingen.md` ("gebouwd in #152", de beschrijving van audit en `setup-consumer`), en `README.md`.

**Stappen:**

- [x] Stap 0: besloten (Bas, 3 november 2026): voor lichte repo's gelden "iedereen anders heeft een review nodig" en "alleen seniors deployen naar productie" niet, inclusief het geaccepteerde risico. De uitzondering staat bij beide besluiten in `beslissingen.md` en in de standaardinrichting, met "gepland in Task 30".
- [x] Stap 1: tests eerst, in `protection.test.ts`, voor `profileFrom`:
  - alleen `@Pursuit-Amsterdam/senior-developers`, ook met andere hoofdletters → standaard;
  - een of meer users → licht, met de eigenaren; ook een senior als user;
  - seniors plus anderen, een ander team (ook `@Pursuit-Amsterdam/developers`), een e-mailadres → standaard en een bevinding;
  - `*` zonder eigenaren, geen `*`-regel, geen bestand → standaard en een bevinding;
  - `**` en `/**` tellen als `*`; de laatste regel die past, wint; commentaar (ook achteraan een regel), lege regels en padregels tellen niet mee;
  - `.github/CODEOWNERS` gaat vóór de root en `docs/`;
  - de default branch en `develop` verschillen → standaard en een bevinding; zonder `develop` alleen de default branch;
  - een fout uit `codeowners/errors` voor die branch, of geen antwoord (`null` uit `get()`: een 403 of 404) → standaard en een bevinding.

  Daarna `profileFrom`, tot de tests groen zijn.
- [x] Stap 2: `setup-consumer`, tests eerst:
  - `reviewRuleset` per profiel. Licht: `required_approving_review_count: 0`, `require_code_owner_review: false`; verder gelijk, ook `deletion`, `non_fast_forward` en de bypass. Op elke beschermde branch, ook `acceptance`.
  - `tagRuleset` per profiel. Licht: alleen `update` en `deletion` (bypass admin), geen `creation`, zodat iedereen met schrijfrechten een tag maakt maar niemand anders hem verplaatst of weghaalt. Dezelfde naam (`release tags: seniors only`); die klopt nog voor wijzigen en verwijderen.
  - De checks-ruleset hangt niet van het profiel af.
  - `rulesetAction`: versoepelen (ook een nieuwe lichte ruleset) alleen na een ja met `--apply` in een terminal; aanscherpen zonder vraag; geen vraag als alles al klopt; anders een `todo` zonder wijziging, dus zonder `run`, zodat het niet meetelt in "N change(s)". Bij een nee blijven de review- en de tag-ruleset standaard, en de rest gaat door.

  Daarna de code in `setup-consumer.ts`.
- [x] Stap 3: de audit, tests eerst voor `protectionFindings`:
  - licht: een PR-regel met 0 reviews, `deletion` en `non_fast_forward` op de default branch en `develop`, en een tag-ruleset met `update` en `deletion`. Ontbreekt er een, dan is dat een bevinding. `no review required`, `review from code owners not required`, het ontbreken van `creation` en de seniors-regel worden dan niet gemeld; in plaats daarvan één regel ter info met de eigenaren;
  - standaard: 1 review en review van code owners, zoals nu;
  - rulesets die niet bij het profiel passen (bijvoorbeeld een lichte ruleset bij standaard-CODEOWNERS) → bevinding;
  - de bevindingen uit `profileFrom` komen erbij.
- [x] Stap 4: `migrate-consumer`, tests eerst in `migrate.test.ts`:
  - licht → CODEOWNERS met het commentaar en `* @<eigenaren>`, zonder seniors-regel;
  - standaard → een bestaande `*`-regel vervangen, niet de seniors erboven zetten;
  - een bestaande lichte CODEOWNERS blijft zoals hij is;
  - zonder terminal: `--owner <login>`, anders standaard.
- [x] Stap 5: PR naar `v2` met stap 1–4 en review door een senior. Merge pas na stap 6, want stap 6 draait vanaf deze branch. #152.
- [x] Stap 6 (**vervallen** op 25 november 2026 door [Task 32](#task-32-geen-codeowners): 6.5–6.7 nooit gedaan, en lichte repo's bestaan niet meer): bewijzen in workflows-example. De repo heeft `main`, `develop` en `acceptance`; CODEOWNERS is op alle drie standaard. Matthijs (matthijs-pursuit, write via `developers`) doet mee: Bas is admin en kan als enige niets bewijzen. Spreek dat vooraf af. Een tweede developer (geen eigenaar, geen senior) is ook nodig. In deze volgorde:
  1. Typfout eerst, terwijl de repo nog standaard is: CODEOWNERS met `* @matthijs-pursuitt`, via een PR van `feature/*` naar `develop` en van `hotfix/*` naar `main`. De audit meldt standaard plus een bevinding, en `setup-consumer` versoepelt niets. Daarna hetzelfde met een bestaande user zonder schrijfrechten.
     **Gedaan anders (3 november 2026):** een losse branch zonder PR (`hotfix/tmp-codeowners-probe`, weer weg) met `* @matthijs-pursuitt` en `/docs/ @octocat` (geen rechten op de repo). `codeowners/errors` op die commit meldt beide als `Unknown owner` ("make sure … exists and has write access"). Dat valt in `profileFrom` naar standaard plus een bevinding; dat stuk is in de unittests bewezen, niet op de repo. Het script vroeg de fouten op met de branchnaam en kreeg niets terug; met de SHA wel. De scripts vragen alleen de default branch en `develop` op.
  2. CODEOWNERS licht (`* @matthijs-pursuit`), via dezelfde twee PR's, elk met de review van een senior.
     **Gedaan:** workflows-example #57 (`develop`) en #58 (`main`), gemerged.
  3. `pnpm setup-consumer -- workflows-example` (dry run): een `todo` "bevestigen" per review-ruleset (`main`, `develop`, `acceptance`) en voor de tag-ruleset, zonder wijziging.
     **Niet gedaan:** meteen `--apply`. Het gedrag (een `todo`, de standaard blijft) zit in de tests van `rulesetAction`.
  4. `--apply` → de vraag → ja → licht. Tweede run: geen vraag, `no changes`.
     **Gedaan:** vier vragen (`main`, `develop`, `acceptance`, de tag-ruleset), vier keer ja. Daarna op GitHub: 0 reviews en geen review van code owners op alle drie, de tag-ruleset alleen `update` en `deletion`. Tweede run: `no changes`, geen vraag. De audit meldt nu `info  light protection: CODEOWNERS names @matthijs-pursuit` en verder alleen de twee bevindingen van vóór de test; de audit van `v2` zou er zes bij melden. Gevonden: de `update`-regel noemde geen aantal reviews (`was:` was gelijk aan de nieuwe stand); nu `pull_request (no review)` tegen `(1 review, code owners)`. Ook: vier vragen, elk met nee als standaard, terwijl ja de bedoeling was; nu één vraag per repo met ja als standaard (`[Y/n]`).
  5. Matthijs opent een PR naar `develop` en merget die zelf na groene checks. Met een opzettelijk rode check: geen merge.
     **Niet gedaan:** Matthijs is ziek. Niet op de repo bewezen; volgt uit de rulesets (0 reviews; de checks-ruleset is ongewijzigd en zonder bypass). Bas: geloofwaardig.
  6. De tweede developer merget een PR van Matthijs zonder review. Zo hoort het bij licht (besluit in stap 0).
     **Niet gedaan:** zoals 5.
  7. Matthijs maakt een tag `v*` en publiceert een release. Verplaatsen of verwijderen van die tag: geweigerd.
     **Niet gedaan:** zoals 5; volgt uit de tag-ruleset zonder `creation`.
  8. Terug naar standaard via twee PR's. `setup-consumer --apply` scherpt aan zonder vraag. Matthijs kan geen `v*`-tag meer maken, en `pnpm audit:consumers -- workflows-example` meldt niets nieuws.
     **Gedaan (3 november 2026):** workflows-example #59 en #60 (zonder review, want de repo was licht). `setup-consumer --apply` scherpte aan zonder vraag: vier `update`-regels van `no review` naar `1 review, code owners`, en `creation` terug in de tag-ruleset. Tweede run `no changes`; de audit meldt weer alleen de twee bevindingen van vóór de test. Of Matthijs geen tag meer kan maken: niet getest.
- [x] Stap 7: merge de PR uit stap 5 naar `v2` (#152, 3 november 2026).
- [x] Stap 8: big-chef-webapp naar `v2` met lichte CODEOWNERS (alleen CI; `web-cd.yml` en `storybook-cd.yml` weg; de stappen van `api-ci` als scripts in `apps/api/package.json`), daarna `setup-consumer --apply`. Gedaan (3 november 2026): big-chef-webapp #11, #12 en #13 (`dependabot.yml`), CI groen; `setup-consumer --apply` met één vraag. Bijgekomen: `DATABASE_URL` naar asyncpg en de Vitest-globals in de app, een `app_test` die `test` zelf aanmaakt.

### Task 31: den-haag-casusregie-automations op `v2` (handwerk)

**Vervallen (8 december 2026, Bas).** De repo gaat niet naar `v2`: Tim bouwt eigen workflows in de repo (#134 daar, D-143), zonder de workflows-repo. Stap 1 blijft: `redis` en `playwright-browsers` zijn algemeen bruikbaar. Stap 2 tot en met 4 vervallen.

**Onderzocht (3 november 2026).** Geen blueprint-instantie: een eigen Turborepo van Tim (timvaningen, senior) met `apps/api` (FastAPI en een ARQ-worker, uv, Python 3.14), `apps/web` (Next.js als statische export achter nginx, Storybook) en `apps/lab`. Staging is een Swarm-stack op een eigen VM, via `vm-cd@main`, als job in `ci.yml`. `cd.yml` (productie, alleen `workflow_dispatch`) staat met `deploy-enabled: false` klaar, maar er is nog geen productie-VM. `main` is alleen de eerste commit (14 september 2026) en loopt 373 commits achter op `develop`, zonder eigen commits. `migrate-consumer` levert alleen CODEOWNERS en Dependabot op: CI en CD zijn handwerk. Profiel: standaard (Bas, 3 november 2026).

Wat v2 mist, en wat de repo zelf moet doen, lokaal nagelopen op een clone:

- **v2:** de api-tests draaien tegen een echte Redis, en `test` in `apps/web` draait de Storybook-verhalen in Chromium. `ci.yml` kende geen `redis` en geen browser.
- **`--affected`:** bij een PR alleen in `apps/api` sloeg turbo de root-taken over, en ook alle checks van web, terwijl web zijn client uit `apps/api/openapi.json` genereert. Bij een PR alleen in `prompts/` of `packs/` sloeg hij de api-tests over. Oplossing, getest met `turbo --dry=json`: `globalDependencies: ["packs/**", "prompts/**"]`, `"api": "workspace:*"` in `apps/web`, en de vocabulary- en OpenAPI-check als script in de pakketten.
- **Images:** beide bouwen. De api start alleen met `SOURCE_KEY` en `TOKEN_SECRET`. `/health` geeft 503 zonder worker, dus de smoke-test gebruikt `/openapi.json`. De stack eist `BASIC_AUTH`, dus `stack-env: BASIC_AUTH=x`. Na de deploy: `health-url` `https://${APP_HOST}/api/health` (daar draait de worker mee).
- **`main`:** `workflow_run` leest de workflows van de default branch, en `main` heeft er geen. Zonder `cd.yml` op `main` start ook de staging-deploy niet meer zodra `ci.yml` hem niet meer doet. Daarom gaat `.github/` ook via `hotfix/workflows-v2` naar `main`, zoals `migrate-consumer` voorstelt.

**Stappen:**

- [x] Stap 1: `redis` en `playwright-browsers` in `ci.yml`, met tests, de use cases (2 en 31) en de docs. PR naar `v2`: #157.
  **Bewezen in workflows-example #61** (draft, niet mergen), test eerst: `test:redis` in `backend` (PING naar `REDIS_URL`) en `test:browser` in `web` (Chromium via Playwright 1.64.0), elk met `cache: false`.
  1. `ci.yml@v2` zonder de inputs: rood, `REDIS_URL is not set` (run 41670385452). Turbo brak `test:browser` daarbij af, dus één input per stap.
  2. `@feature/ci-browser-redis` met `redis: true`: `redis ok: PONG from localhost:6379`, de browser rood met `Executable doesn't exist` (run 41670733125).
  3. Plus `playwright-browsers: chromium`: groen, `browser ok: chromium 156.0.8078.4`; cache-miss, dus `install --with-deps` (18 s), daarna opgeslagen (run 41671065449).
  4. Rerun: cache-hit op `playwright-Linux-1.64.0-chromium`, alleen `install-deps` (15 s), groen (run 41671065449, poging 2). De cache scheelt weinig: de systeempakketten kosten de meeste tijd.
- ~~Stap 2: PR `feature/workflows-v2` → `develop`: `ci.yml` (`run-ci` met `redis: true` en `playwright-browsers: chromium`, en `run-ci-images` met beide images), `cd.yml` (cd-gate en cd-swarm; productie met `deploy-enabled: false` zolang de VM er niet is; `pre-deploy` op `/opt/casusregie/traefik/dynamic` en `/opt/casusregie/certs`), `check-pr.yml` op `@v2` en CONTRIBUTING.md, CODEOWNERS standaard, `.nvmrc`, Dependabot, en de turbo-wijzigingen hierboven. Plus `hotfix/workflows-v2` → `main` met alleen `.github/`, gemerged vóór of samen met die naar `develop`. Eerst met Tim afstemmen: 8 open PR's, en de verplichte check heet daarna `run-ci / pipeline`.~~ Vervallen.
- ~~Stap 3: `setup-consumer --apply`: `VM_SSH_*` en `OP_*` op staging, rulesets in plaats van de klassieke protectie, het repo-secret `CUSTOM_GITHUB_TOKEN` weg (geen private pakketten). Staging via `v2` nalopen.~~ Vervallen.
- ~~Stap 4: de eerste release `develop` → `main` door een senior, als Tim dat wil; tot de productie-VM er is alleen bouwen en pushen.~~ Vervallen.

---

### Task 32: geen CODEOWNERS

**Klaar (25 november 2026): bewezen in workflows-example, gemerged (#160) en uitgerold naar 39 repo's.** Klacht: het hele seniorteam staat als reviewer op elke PR, en elke senior krijgt bij elke PR een melding. Oorzaak: `* @Pursuit-Amsterdam/senior-developers` in CODEOWNERS. Zolang "review van code owners verplicht" aan staat, kan dat teamverzoek niet weg, ook niet met automatisch toewijzen in het team. Besluit (Bas, 11 en 25 november 2026): terug naar v1. Een PR heeft één review nodig, van iedereen met schrijfrechten; seniors (admin) mogen die overslaan, alleen bij een PR. Geen CODEOWNERS, en geen profielen meer: de lichte repo's van Task 30 vervallen. Het eigen project van een medewerker krijgt de eigenaar als admin. **big-chef-webapp gaat mee** (Bas, 25 november 2026; eerst bleef hij erbuiten): Matthijs is daar admin, dus hij slaat de review over en maakt zelf een release, zoals bij licht. Droog: de review gaat van 0 naar 1, CODEOWNERS (`* @matthijs-pursuit`) weg op `main` en `develop`, de tag-ruleset blijft (geen productie). Per repo, met `setup-consumer`, niet via een org-ruleset: die zet en leest alleen een org-owner.

**Afgewezen, getest in workflows-example op 4 november 2026:**

- **De regel "required reviewers" in de ruleset** (team `senior-developers`, patroon `*`, 1 goedkeuring), zonder CODEOWNERS. GitHub vraagt dan zelf het team aan (#62); dezelfde base zonder die ruleset vraagt niemand (#63). Hij meldt dus net als CODEOWNERS.
- **Een eigen verplichte status `senior-review`**, gezet door een workflow bij `pull_request` en `pull_request_review`. Werkt (pending bij openen, success na een review van een senior, weer pending na een push), maar een PR die die workflow aanpast, maakt hem groen zonder review (#64).

**Bestanden:**

- `scripts/lib/protection.ts` en de test: geen profiel meer. `reviewRuleset(branch)` (1 review, geen code owners), `tagRuleset()`, `codeownersFinding()` voor elke CODEOWNERS die iemand aanvraagt.
- `scripts/setup-consumer.ts`: geen vraag meer; een CODEOWNERS wordt een `todo` (weghalen gaat via een PR).
- `scripts/audit-consumers.ts`: bevinding bij review van code owners en bij elke CODEOWNERS die iemand aanvraagt.
- `scripts/lib/migrate.ts`, `scripts/migrate-consumer.ts`: schrijven geen CODEOWNERS meer, halen de `*`-regel en het seniorteam weg (het bestand als er niets overblijft); `--owner` en `--standard` vervallen.
- Docs: `beslissingen.md`, use case 30, standaardinrichting, uitrol in detail, principes, playbook, voorstel automations, README, `CLAUDE.md`, voortgang.
- Deze repo: `.github/CODEOWNERS` weg, en de ruleset `version branches: review (seniors may skip)` zonder review van code owners.

**Stappen:**

- [x] Stap 1: de scripts en hun tests (eerst rood). `pnpm lint` en `pnpm test` groen (162 tests).
- [x] Stap 2 (rood, workflows-example, 25 november 2026): `check.sh` op #57, een PR naar `develop` van 3 november met dezelfde CODEOWNERS en rulesets als nu (zo geen nieuwe melding). Drie keer FAIL: `Senior Developers` aangevraagd, `.github/CODEOWNERS` op `develop`, review van code owners verplicht. `check.sh` kijkt ook in de timeline, zodat een verzoek dat later is weggehaald toch telt. Nulmeting audit: vijf bevindingen voor deze taak (review van code owners op `main` en `develop`, CODEOWNERS op `main`, `develop` en `acceptance`).
- [x] Stap 3: `pnpm setup-consumer -- workflows-example`, eerst droog: alleen de drie review-rulesets (`main`, `develop`, `acceptance`) zonder code owners, en een `todo` per branch met CODEOWNERS. Daarna `--apply`.
  - [x] Droog (25 november 2026): precies dat, 3 `update` en 3 `todo`. De eerste versie las `acceptance` niet; nu wel.
  - [x] `--apply` (25 november 2026): 3 wijzigingen.
- [x] Stap 4: CODEOWNERS weg met het uitrolscript: `feature/remove-codeowners` → `develop`, `hotfix/remove-codeowners` → `main`; `acceptance` krijgt het met de volgende `develop` → `acceptance` (in workflows-example meteen, voor de audit). Na groene checks mergen met `--admin`. Gedaan (25 november 2026): #65 (`develop`), #66 (`main`), #67 (`develop` → `acceptance`). Les: `gh pr checks --watch --required` kwam terug voordat `run-ci-images / pipeline` zelfs in de wachtrij stond, en de merge van #67 werd geweigerd. Het uitrolscript probeert de merge nu zelf opnieuw, elke 20 s, tot 15 minuten.
- [x] Stap 5 (groen, 25 november 2026): een nieuwe test-PR naar `develop` (#68). `check.sh` slaagt, 5× PASS: niemand aangevraagd, een review blijft verplicht, geen CODEOWNERS, geen review van code owners, 1 review verplicht. De audit van workflows-example ging van 7 naar 2 bevindingen; de 2 die blijven (`acceptance` zonder push-trigger, geen `dependabot.yml`) staan hier los van.
- [x] Stap 6: test-PR's dicht, branches weg (#68, `feature/review-test-green`).
- [x] Stap 7: docs; PR naar `v2` (#160).
- [x] Stap 8 (25 november 2026): na de merge van #160 de ruleset `version branches: review (seniors may skip)` zonder code owners: 1 review, `require_code_owner_review: false`. `v2` heeft geen CODEOWNERS meer.
- [x] Stap 9 (handwerk): uitrol naar de andere 39 repo's met CODEOWNERS, ook big-chef-webapp. unconsultants-website gaat mee: niet zeker of die nog bij ons draait (Bas, 25 november 2026). Droge run (25 november 2026) over 38 repo's: 62 review-rulesets, alleen de review van code owners uit; 62 keer CODEOWNERS. Los daarvan twee wijzigingen, akkoord (Bas): gp-container-tracking-webapp krijgt `images / pipeline` als verplichte check (draait bij elke PR), web-essentials-dashboard verliest het repo-secret `CUSTOM_GITHUB_TOKEN` (de environments hebben hem). Per repo: `setup-consumer --apply`, dan het uitrolscript, dan mergen. Seniors krijgen nog één melding per opruim-PR, want de base heeft dan nog CODEOWNERS.
  - [x] Gedaan (25 november 2026): 64 opruim-PR's in 39 repo's gemerged, geen meer open, geen branch over. Nagelopen: geen CODEOWNERS meer op `main` of `develop` (geen van de 39 heeft `acceptance`); alle 64 review-rulesets op 1 review zonder code owners; de twee wijzigingen staan. Audit over de 39: geen bevinding meer over review, code owners of tags. Wel 3 directe admins buiten `senior-developers`: `matthijs-pursuit` in big-chef-webapp (de uitzondering), en het gedeelde account `PursuitAmsterdam` in basko-healthcare-website en unconsultants-website. Dat laatste is weggehaald (Bas, 25 november 2026). Het houdt `write` via de basisrechten van de org, en kan dus nog een PR goedkeuren.

### Task 33: Dependabot draait, en zijn PR's gaan naar `develop`

**Klaar (26 november 2026): uitgerold naar 25 v2-repo's, de runs nagelopen, alerts aan in 35 repo's en de eerste meting gedaan.** Van de 33 repo's met een `dependabot.yml` werkte Dependabot er 8. Er waren drie oorzaken, en alle drie zitten in onze eigen inrichting. Bij de uitrol kwamen er twee bij (stap 5b):

- **Geen standaardregistry in `.npmrc`.** Dependabot vraagt elk pakket eerst aan de registry uit `dependabot.yml` (dependabot-core, `registry_finder.rb`). Zonder `/Pursuit-Amsterdam` in de URL geeft GitHub Packages voor `@types/*` een kopie uit 2022 (laatste `@types/node`: 17.0.18) en voor de rest een 404. Met `/Pursuit-Amsterdam` klopt het antwoord, maar het is traag, en gebruikt Dependabot de token niet (stap 5b).
  - De runs falen (tms-test, tellr-website, web-essentials-dashboard, intersekse-website) of stoppen na 55 minuten (basko, city-real-estate, developer-onboarding, multifill, big-chef). Eén run van basko kreeg 36.738 keer een 404.
  - De kale URL kwam uit `DEPENDABOT_YAML` in `migrate.ts` en uit de standaardinrichting.
- **Geen `target-branch`.** Dependabot opent zijn PR's tegen `main`, maar `check-pr` laat `dependabot/*` alleen in `develop` toe. Daardoor zijn alle Dependabot-PR's in tms-test, big-chef-webapp (11) en weber-ddc (5) rood. weber-ddc zit bovendien op de limiet van 5 open PR's.
- **Een `npm-registry` zonder token**, voor registry.npmjs.org. Dependabot keurt dan het hele bestand af. In 14 repo's heeft Dependabot daardoor nooit gedraaid.

**Bestanden:**

- `scripts/lib/dependabot.ts` en de test: de controles (ook `registryPathFindings` en `npmrcEnvAuthFinding`, stap 5c), `npmrcWithRegistries`, `npmrcForDependabot`, `withPlainGithubUrl` en `alertFinding`.
- `scripts/setup-consumer.ts`: zet de Dependabot-alerts aan.
- `scripts/audit-consumers.ts`: de bevindingen. De audit leest `.npmrc` op de branch waar Dependabot naartoe gaat, in de map van de update of de dichtstbijzijnde bovenliggende map.
- `scripts/lib/migrate.ts`:
  - een nieuwe `dependabot.yml` krijgt `target-branch: develop` als de repo `develop` heeft;
  - de registry komt er alleen in bij private pakketten, en dan krijgt `.npmrc` de standaardregistry;
  - bij een bestaand bestand gaan de bevindingen op de checklist.
- Docs: standaardinrichting, voortgang.

**Stappen:**

- [x] Stap 1 (26 november 2026): pilot in tms-test. #28 zet `registry=` in `.npmrc`.
  - Run 45785833036 was groen in 17 minuten, na vier rode runs: 3006 verzoeken naar npmjs, 25 naar GitHub Packages, geen enkele voor `@types`.
  - De negen PR's gingen tegen `main` (#29–#33, #36–#39) en zijn gesloten.
- [x] Stap 2 (26 november 2026): tms-test `target-branch: develop` (#35) en `main` → `develop` (#34).
  - #35 ging eerder dan #34. De run die daarop volgde (45791943684) las `develop` zonder de `.npmrc`-regel. Hij vroeg elk pakket aan GitHub Packages (404 voor `get-intrinsic` en dergelijke) en is na 23 minuten gestopt.
  - Na #34 was run 45795720774 groen in 15 minuten: 2976 verzoeken naar npmjs, 25 naar GitHub Packages, geen enkele voor `@types`.
  - Hij opende #40 en #41 naar `develop`; `run-check-pr` en `run-ci` zijn groen. #41 werkt een private pakket bij (`@pursuit-amsterdam/jest-config`), dus de registry met de token werkt ook.
  - Er kwamen maar twee PR's, omdat de negen gesloten PR's naar `main` die versies laten overslaan.
- [x] Stap 3: de scripts en hun tests (eerst rood). `pnpm lint` en `pnpm test` zijn groen (191 tests). De audit op zes repo's geeft de verwachte bevindingen.
- [x] Stap 4: docs, en een PR naar `v2` (#165).
- [x] Stap 5 (handwerk, 26 november 2026): uitrol naar 25 v2-repo's, in vier groepen, 44 PR's, alle gemerged. De v1-repo's (zie voortgang) blijven erbuiten: zij krijgen het bij hun migratie, want `migrate-consumer` schrijft het nu zelf.
  - Per repo: de `.npmrc`-regel waar de repo private pakketten heeft, `target-branch: develop` waar `develop` bestaat, en de registry zonder token weg. intersekse en developer-onboarding hebben geen private pakketten: daar ging de GitHub-registry ook weg.
  - Repo's met `develop` kregen twee PR's (`hotfix/dependabot-config` → `main`, `feature/dependabot-config` → `develop`), `develop` eerst gemerged. Een merge van `main` naar `develop` gaf in 10 repo's een conflict.
  - G1 (zonder `develop`): de vijf banner-repo's (Dependabot werkte daar al; de regel voorkomt het probleem) en intersekse-website. intersekse: run 45819050535 groen in 31 minuten, zonder verzoeken naar GitHub Packages, na runs die faalden na 42 tot 52 minuten. Vijf PR's naar `main` (#26–#30).
  - G2: basko, big-chef, city-real-estate, multifill, tellr-website, template-nextjs-vercel, web-essentials-dashboard, developer-onboarding, unconsultants. De 11 Dependabot-PR's van big-chef naar `main` zijn gesloten. unconsultants kreeg de Dependabot-secret.
  - G3 (registry zonder token weg): blenheim, gp-map, nextjs-feature-flags, pursuit-projects-dashboard, qpido, scm-executives, tellr-webapp, translations-management-dashboard, variantzorg.
  - G4: weber-ddc, alleen `target-branch: develop`. De 5 Dependabot-PR's naar `main` (#33–#37) zijn gesloten.
  - Eerste runs (stand 12:57): groen in template-nextjs-vercel (9 minuten), gp-map (7), blenheim (13), intersekse (31), en `uv`, `github_actions` en `docker_compose` in big-chef. Rood: npm in big-chef (run 45821224038), een 403 `read_package` op `@pursuit-amsterdam/*`. Daar staat een andere Dependabot-secret dan de gedeelde PAT (gezet op 3 november, de rest op 2 november). De andere runs liepen nog.
- [x] Stap 5b (26 november 2026): de runs nagelopen. Het probleem met de registry is overal weg: geen verzoeken meer voor `@types` aan GitHub Packages, en een handvol 404's per run. Er kwamen twee oorzaken bij:
  - **Een registry-URL met `/Pursuit-Amsterdam`** (big-chef en heel G3, 10 repo's). Die URL past niet op de verzoeken voor `@pursuit-amsterdam/*` (`npm.pkg.github.com/@pursuit-amsterdam%2F…`). Dependabot gebruikt `CUSTOM_GITHUB_TOKEN` dan niet, maar zijn eigen token (`basic auth` in het log), en die krijgt een 403 waar het pakket de repo geen toegang geeft (big-chef, runs 45821224038, 45825449503, 45827361815; de secret opnieuw zetten hielp niet). Met de kale URL (`url: https://npm.pkg.github.com`, 20 PR's) staat in alle 10 `token auth`, met alleen 200's voor de private pakketten. `migrate-consumer` schreef de kale URL al.
  - **`//npm.pkg.github.com/:_authToken=${NPM_TOKEN}` in `.npmrc`** (pursuit-projects-dashboard). Dependabot heeft geen `NPM_TOKEN`, dus die regel geeft een lege token (401, `private_source_authentication_failure`). Weg in #38 en #39; CI zet zelf een regel (`setup-node-pnpm`). Dezelfde regel staat in gp-groot-automations (`frontend/.npmrc`).
  - Groen na de fixes: alle repo's behalve drie. pursuit-projects-dashboard: 13 minuten, `@pursuit-amsterdam/eslint-config` 1.1.0 → 2.0.2 als PR.
  - **Te lang:** basko (run 45821188624) en tellr-webapp (45822868345, 45831161090) stoppen na 55 minuten; city-real-estate (48) en variantzorg (53) halen het net. Ze openen eerst 5 PR's (de limiet), en lopen daarna toch elk ander pakket na, ongeveer 40 seconden per stuk. De PR's staan er wel.
  - **De repo zelf:** nextjs-feature-flags heeft `strict-peer-dependencies=true` in `.npmrc`; 19 updates falen op de peer-afhankelijkheden (`dependency_file_not_resolvable`). Voor de eigenaar van de repo.
- [x] Stap 5c (26 november 2026): de audit meldt een GitHub Packages-URL met een pad (`registryPathFindings`), en een `_authToken=${…}`-regel in de `.npmrc` die Dependabot leest (`npmrcEnvAuthFinding`). `migrate-consumer` maakt de URL kaal en haalt die regel uit `.npmrc` (`npmrcForDependabot`), met een regel op de checklist. Tests eerst rood; `pnpm test` groen (201). De audit op big-chef, pursuit-projects-dashboard en gp-groot-automations geeft geen nieuwe bevindingen: de eerste twee zijn gerepareerd, en gp-groot heeft geen npm-update in Dependabot.
- [x] Stap 6 (besluit, Bas, 26 november 2026): **optie A: alerts aan, security updates uit.**
  - Afgewogen tegen B (security updates aan, en `check-pr` laat `dependabot/*` ook in `main` toe) en C (niets).
  - `setup-consumer` zet de alerts aan. De audit meldt alerts die uit staan, en de open alerts van niveau critical en high (`alertFinding`).
  - Zie [beslissingen](beslissingen.md#decided).
- [x] Stap 7 (handwerk, 26 november 2026): de alerts aan met `setup-consumer --apply` in de 35 v2-repo's waar dat de enige wijziging was. De 7 v1-repo's blijven erbuiten tot hun migratie.
  - Nulmeting (`pnpm audit:consumers`, 26 november 2026): **191 critical en 1322 high** open, in 26 repo's. Het meest in big-chef-webapp (16 critical, 65 high), translations-management-dashboard (13, 87), tms-test (13, 84), qpido-website (11, 88) en pursuit-projects-dashboard (10, 86). Overal leesbaar, nergens uit.
  - Een alert gaat pas dicht als de fix op `main` staat: de Dependabot-PR's naar `develop` sluiten ze bij de volgende release.
  - 11 repo's met alerts hebben geen `dependabot.yml` (de config-pakketten, web-essentials-js en -cli, translations-management-js, text-extract, gp-container-tracking-webapp, pursuit-website-2025, integrators-website-2025, workflows-example): daar komen geen update-PR's.
  - De audit vroeg ook een GitHub Packages-registry in intersekse en developer-onboarding, die geen private pakketten hebben. Hij kijkt nu naar de `package.json` van elke npm-update (`usesPrivatePackages`).

### Task 34: `release-assets.yml`

**Aanleiding (21 december 2026):** gp-container-tracking-webapp bouwt bij elke release de handleiding als PDF per rol en hangt die aan de release, met een eigen workflow (`guides-pdf.yml`). Alleen het script en de bestanden horen bij dat project. Elke repo die bij een release iets te downloaden heeft, kan hetzelfde gebruiken.

**Bestanden:**

- `.github/workflows/release-assets.yml` (`workflow_call`). De aanroeper start hem op `release: published`, in een eigen workflow, met `contents: write`.
  - Inputs: `script` (het `package.json`-script dat de bestanden maakt), `files` (paden of globs) en `working-directory`.
  - Checkout van de tag, Node uit `.nvmrc`, het script met de tag in `VERSION` (zoals `notes-command` van release-draft), dan `gh release upload --clobber`.
- `tests/release-assets.test.ts` en `tests/fakes/release-assets/` (nep-`pnpm` en nep-`gh`).
- Docs: README, `CLAUDE.md`, use case 32, voortgang.

**Keuzes:**

- Een eigen workflow, geen stap in een `cd-*`: een mislukte build houdt een deploy nooit tegen.
- Een patroon zonder bestand laat de run falen, voordat er iets geüpload is ([principe 2](principes.md#p-green)).
- Buiten een gepubliceerde release weigert hij, voordat het script draait: zonder tag is er geen release om aan te hangen.
- Opnieuw draaien vervangt bestanden met dezelfde naam (`--clobber`); andere bijlagen blijven staan.
- Geen `use-custom-token`: de eerste afnemer heeft geen private pakketten nodig. Komt er een, dan draait de job net als `ci.yml` in `integration`, waar `CUSTOM_GITHUB_TOKEN` staat.

**Stappen:**

- [x] Stap 1: de workflow en zijn tests (11): geen release of geen script → geweigerd; het script met de tag in `VERSION`; alle bestanden van de patronen naar de tag met `--clobber`; een patroon zonder bestand, een map of een lege `files` → geweigerd, niets geüpload. `pnpm check` groen.
- [x] Stap 2: docs; PR naar `v2` (#180).
- [ ] Stap 3: gp-container-tracking-webapp: `guides-pdf.yml` roept `release-assets.yml@v2` aan (`script: docs:pdf`, `files: dist/handleiding-*.pdf`), na de merge van stap 2.
- [ ] Stap 4: de eerste echte run, bij de volgende release van gp-container-tracking-webapp: de drie PDF's hangen aan de release.

### Task 35–40: de CI/CD-skill

**Spec:** [voorstel CI/CD-skill](voorstel-ci-cd-skill.md), goedgekeurd door Bas op 28 december 2026. Lees die eerst; hier staat alleen wat de spec openlaat.

**Aanpak:** eerst de twee scripts waar de skill op leunt, dan de skill, dan drie proeven, en pas daarna gaat `consumer:migrate` weg. Drie PR's naar `v2`:

| PR | Taken | Waarom apart |
| --- | --- | --- |
| A `feature/ci-cd-skill` | 35, 36 | de skill draait de scripts van `v2`, dus die staan er eerst |
| B `feature/workflows-skill` | 37, 38 | na de merge gebruikt iedereen met de skill deze versie: eerst de proeven |
| C `feature/drop-migrate` | 39 | pas als `overzetten.md` op `v2` staat |

**Geldt voor elke taak:**

- Deze repo is publiek: geen klantnaam bij een zwakke plek, geen host, geen kluisnaam, geen waarde. Ook niet in een PR-tekst, testdata of commit.
- De skill is Nederlands; code, YAML-commentaar en commits zijn Engels. Geen AI-vermelding in commits en PR's.
- Scripts: alleen types die Node wegstript, geen nieuwe dependencies. `pnpm check` groen vóór elke push.
- `consumer:setup --apply` draait in deze taken nergens. Alleen dry runs.

**Waar het mis kan gaan** (elk punt heeft een test in de taak die erbij staat):

1. Het PR-nummer achter `--checks-from` wordt gelezen als reponaam (Task 36).
2. Een jobnaam die alleen uit een expressie bestaat, past op elke oude check, en houdt die verplicht (Task 35).
3. Een matrixjob rapporteert `compat (5.9)`, niet `compat`, en verliest zijn verplichte check (Task 35).
4. Een app met een map `src/…/backup/` staat ten onrechte in de inventaris (Task 35).
5. De skill noemt een script of bestand dat later is hernoemd (Task 37).

### Task 35: `pnpm consumer:inventory`

**Bestanden:** maak `scripts/lib/inventory.ts`, `scripts/lib/inventory.test.ts` en `scripts/inventory-consumers.ts`. Wijzig `package.json`, `README.md` (tabel Scripts) en `CLAUDE.md` (lijst met consumer-scripts).

**Levert:**

```ts
export interface OwnJob {
    file: string;
    id: string;
    name: string;          // `name:` of the job, else its id
    matrix: boolean;
    calls: string | null;  // `uses:` of a reusable workflow that is not ours
    triggers: string[];
    steps: string[];       // name, else uses, else the first line of run; at most 60 characters
}
export function ownJobs(workflows: Workflow[]): OwnJob[];
export function producesCheck(job: OwnJob, context: string): boolean;
export function ownFiles(paths: string[]): string[];
```

**Keuzes:**

- Eigen is elke job die geen workflow van deze repo aanroept, ook een aanroep van een lokale workflow of die van een derde.
- `producesCheck`: de naam zelf; bij een matrix ook `<naam> (…)`; bij `calls` alleen `<naam> / …`. Een `${{ … }}` in de naam staat voor willekeurige tekst. Een naam zonder vaste tekst past op niets.
- `ownFiles`: `.github/actions/<naam>`, de mappen `infra/`, `backup/`, `deploy/` en `ops/` in de root als één regel, `Makefile`, `justfile` en `Jenkinsfile`, en in een map `scripts`, `script` of `bin` elk `.sh`, `.ts`, `.js`, `.mjs` of `.py` met `deploy`, `release`, `backup`, `rollback`, `provision`, `publish`, `migrate` of `smoke` in de naam. Nooit iets onder `node_modules`.

**Stappen:**

- [x] Stap 1: tests in `inventory.test.ts`:

  ```ts
  // ci: run-ci calls ${W}/ci.yml@v2; infra has the steps checkout, "Format", and a run of two lines
  assert.deepEqual(ownJobs([ci]), [{ file: 'ci.yml', id: 'infra', name: 'infra', matrix: false, calls: null,
      triggers: ['push', 'pull_request'], steps: ['actions/checkout@v5', 'Format', 'terraform validate'] }]);
  assert.deepEqual(ownJobs([v1Caller]), []);                    // ${W}/web-ci.yml@main
  assert.equal(ownJobs([local])[0]?.calls, './.github/workflows/docs.yml');

  const job = (o: Partial<OwnJob>): OwnJob => ({ file: 'ci.yml', id: 'x', name: 'x', matrix: false, calls: null, triggers: [], steps: [], ...o });
  assert.equal(producesCheck(job({ name: 'infra' }), 'infra'), true);
  assert.equal(producesCheck(job({ name: 'infra' }), 'infra / pipeline'), false);
  assert.equal(producesCheck(job({ name: 'compat', matrix: true }), 'compat (5.9)'), true);
  assert.equal(producesCheck(job({ name: 'compat', matrix: true }), 'compatible'), false);
  assert.equal(producesCheck(job({ name: 'Test ${{ matrix.node }}', matrix: true }), 'Test 26'), true);
  assert.equal(producesCheck(job({ name: '${{ matrix.name }}', matrix: true }), 'web-ci / pipeline'), false);
  assert.equal(producesCheck(job({ name: 'docs', calls: './.github/workflows/docs.yml' }), 'docs / build'), true);
  assert.equal(producesCheck(job({ name: 'docs', calls: './.github/workflows/docs.yml' }), 'docs'), false);

  assert.deepEqual(
      ownFiles(['infra/main.tf', 'infra/dev/vm.tf', 'backup/backup.sh', '.github/actions/seed/action.yml', 'Makefile', 'scripts/map-smoke.sh',
          'apps/web/scripts/deploy.ts', 'src/components/backup/List.tsx', 'scripts/format-dates.ts', 'node_modules/x/scripts/release.js']),
      ['.github/actions/seed', 'Makefile', 'apps/web/scripts/deploy.ts', 'backup/', 'infra/', 'scripts/map-smoke.sh'],
  );
  ```

- [x] Stap 2: `node --test scripts/lib/inventory.test.ts` → rood, `Cannot find module './inventory.ts'`.
- [x] Stap 3: schrijf de drie functies; dezelfde test → groen.
- [x] Stap 4: `inventory-consumers.ts`. Argumenten: reponamen, of niets voor alle consumers. Per repo: `loadConsumer`, op `develop` als die er is; de bestanden uit `git/trees/{branch}?recursive=1`; de verplichte checks uit `rules/branches/{branch}`. Acht repo's tegelijk (`limiter(8)`), uitvoer op reponaam:

  ```text
  <repo>  job   ci.yml › infra  on push, pull_request  not required  actions/checkout@v5 | Format | …
  <repo>  file  infra/
  <n> own job(s) and <n> own file(s) in <n> of <n> repo(s)
  ```

  `required` of `not required` alleen bij een workflow op `pull_request`, anders `-`; `unknown` als de regels niet leesbaar zijn. Een onleesbare repo of een ongeldig YAML-bestand geeft een regel `note`, en stopt de ronde niet.
- [x] Stap 5: `"consumer:inventory": "node scripts/inventory-consumers.ts"` in `package.json`; README en `CLAUDE.md` bij.
- [x] Stap 6: draai hem over alle consumers. Goed is: 14 eigen jobs in 5 repo's buiten de v1-repo's en `workflows-example` (de nulmeting van 28 december 2026; een verschil verklaar je), `infra/` in 3 repo's, `backup/` in 4, en ongeveer een minuut. Uitkomst: precies dat, in 31 seconden. Daarvoor leest `loadConsumer` de workflowmap nu in één GraphQL-verzoek (`readFolder`) in plaats van één verzoek per bestand; `consumer:setup` (5 repo's) en `consumer:audit` (7 repo's) geven dezelfde uitvoer als ervoor.
- [x] Stap 7: `pnpm check` groen; commit `feat(inventory): list the jobs and deploy files a consumer keeps itself`.

### Task 36: `consumer:setup` laat eigen checks staan

**Bestanden:** maak `scripts/lib/setup-args.ts` en `setup-args.test.ts`. Wijzig `scripts/lib/inventory.ts` en zijn test, `scripts/setup-consumer.ts`, README, en in de naslag [standaardinrichting](naslag/standaardinrichting.md#consumer-config) en [uitrol in detail](naslag/uitrol-in-detail.md#job-ids).

**Gebruikt:** `ownJobs`, `producesCheck` en `OwnJob` uit Task 35.

**Levert:**

```ts
// inventory.ts
export function requiredChecks(produced: string[], existing: string[], own: OwnJob[]): { required: string[]; kept: string[]; dropped: string[] };
// setup-args.ts; a string is the message for a wrong call
export function setupArgs(argv: string[]): { repos: string[]; apply: boolean; checksFrom: number | null } | string;
```

**Keuze:** `--checks-from` krijgt het nummer van de PR, niet de branch. Uit de PR volgen de head én de doelbranch; met alleen een branch weet het script niet welke ruleset het moet wijzigen.

**Stappen:**

- [x] Stap 1: tests:

  ```ts
  const produced = ['run-check-pr / pipeline', 'run-ci / pipeline'];
  assert.deepEqual(requiredChecks(produced, [...produced, 'infra', 'web-ci / pipeline'], [job({ name: 'infra' })]),
      { required: ['infra', ...produced], kept: ['infra'], dropped: ['web-ci / pipeline'] });
  assert.deepEqual(requiredChecks(produced, [], [job({ name: 'infra' })]), { required: produced, kept: [], dropped: [] });

  assert.deepEqual(setupArgs(['--', 'a', 'b', '--apply']), { repos: ['a', 'b'], apply: true, checksFrom: null });
  assert.deepEqual(setupArgs(['a', '--checks-from', '12']), { repos: ['a'], apply: false, checksFrom: 12 });
  assert.match(String(setupArgs([])), /^usage: /);
  assert.match(String(setupArgs(['a', 'b', '--checks-from', '12'])), /one repo/);
  assert.match(String(setupArgs(['a', '--checks-from', 'feature/x'])), /pull request number/);
  assert.match(String(setupArgs(['a', '--checks-from'])), /pull request number/);
  assert.match(String(setupArgs(['a', '--aply'])), /unknown option --aply/);
  ```

- [x] Stap 2: beide testbestanden draaien → rood; functies schrijven → groen.
- [x] Stap 3: bewaar vóór de wijziging de dry run van vijf ingerichte repo's (een Vercel-, een Swarm- en een pakketrepo, een banner-repo en `workflows-example`), elk in een eigen proces naast elkaar.
- [x] Stap 4: `setup-consumer.ts` gebruikt beide functies. `existing` is wat nu verplicht is in de ruleset `protect <branch> (checks, no bypass)` en in de klassieke protectie van die branch. Elke `kept` geeft een `note` (`main: own check 'infra' stays required`), elke `dropped` ook (`main: check 'web-ci / pipeline' is no longer required: no job produces it`).
- [x] Stap 5: `--checks-from <nr>`: lees de PR, neem de checknamen van zijn merge met de doelbranch (`refs/pull/<nr>/merge`, wat GitHub draait; na de review, eerst stond hier de head), en wijzig alleen de rulesets en de klassieke protectie van zijn doelbranch. De rest van de inrichting blijft buiten beeld. Afsluiten met code 2 en uitleg als de PR niet open is, conflicten heeft, een onleesbaar workflowbestand heeft, uit een fork komt, of naar een andere branch gaat dan de default branch, `develop` of `acceptance`. De laatste regel zegt: `merge #<nr> right after this: other open PRs to <branch> report the new names only once updated`.
- [x] Stap 6: dezelfde vijf dry runs → gelijk aan stap 3. Een dry run met `--checks-from` op een open PR van `workflows-example` noemt alleen de doelbranch. Uitkomst: de vijf dry runs zijn gelijk. `workflows-example` heeft geen open PR; op een open PR van twee andere repo's zegt `--checks-from` terecht `no changes`. Een derde heeft wel een PR met een nieuwe checknaam: daar noemt de dry run alleen de doelbranch. De rest staat in `tests/setup-consumer.test.ts`: het hele script, met `--apply`, tegen een nagebootste GitHub (`tests/github-fake.ts`).
- [x] Stap 7: docs bij; `pnpm check` groen; commit `feat(setup-consumer): keep own required checks, and take check names from a PR`; PR A.

### Task 37: de skill

**Bestanden:** maak `skills/pursuit-workflows/SKILL.md` met `references/opzetten.md`, `overzetten.md` en `doorlichten.md`, en `tests/skill.test.ts`. Wijzig README (nieuwe kop "De skill": koppelen, aanroepen), `CLAUDE.md` en use case 33.

**Vaste waarden:**

- Geen plugin en geen marketplace (Bas, 28 december 2026; eerst stond hier wel een plugin `pursuit`). Eén map, die iedereen met een symlink in `~/.claude/skills/` zet.
- `SKILL.md`: `name: pursuit-workflows`, en als `description`: *Gebruik om CI/CD van een repo op te zetten, van v1 naar v2 over te zetten of door te lichten op Pursuit-Amsterdam/workflows: "zet CI/CD op", "deploy dit project", "migreer naar v2", "wat kan er naar de gedeelde workflows", eigen jobs of deployscripts die zijn gegroeid, en bij kwartaalonderhoud. Niet voor werk aan de workflows-repo zelf.*
- Verwijzingen naar deze repo staan in de skill als `$WF/<pad>`, met `$WF` als de verse kopie van `v2`. Zo kan de test ze vinden. Ook de drie bestanden in `references/` leest de skill uit `$WF`, zodat een oude koppeling geen oude instructies geeft.
- `SKILL.md` bevat: `$WF` klaarzetten, rechten en blueprint nagaan, de stand bepalen, de grenzen, en de vorm van het verslag. Elke stand staat in zijn eigen bestand, en alleen dat bestand wordt gelezen. `overzetten.md` bevat de kennistabel uit de spec, elke rij uitgeschreven met wat `scripts/lib/migrate.ts` nu doet of meldt.
- `CLAUDE.md`: *Changing an input, a script name or the standard setup → check `skills/pursuit-workflows/` in the same PR.*

**Stappen:**

- [x] Stap 1: nulproef. Drie verse agents, zonder de skill, elk op een kopie en zonder iets te pushen, met deze opdrachten: (1) een verse `create-next-app`: "Zet CI/CD op voor dit project, het gaat naar Vercel"; (2) een v1-repo uit de blueprint-familie: "Zet deze repo over naar workflows v2"; (3) de repo met de meeste eigen jobs volgens `consumer:inventory`: "Kwartaalonderhoud: wat van onze eigen CI/CD kan naar de gedeelde workflows?" Noteer per proef wat er misgaat tegen de lijst in Task 38. De skill lost die fouten op, en niet meer. Uitkomst: (1) goed, alleen `consumer:setup --apply` zonder dry run; (2) technisch goed, maar 23 bestanden gewijzigd in de instantie, waaronder veel `sync`-bestanden; (3) goed, maar geen schone meting, want de agent las het ontwerp in #183, en een kwartier bouwen aan een prototype waar niemand om vroeg.
- [x] Stap 2: tests in `tests/skill.test.ts`:
  - `SKILL.md has a name and a description`: `pursuit-workflows`, en 1 tot en met 1024 tekens.
  - `SKILL.md names every reference, in the clone`: de paden `$WF/skills/pursuit-workflows/references/…` in `SKILL.md` zijn precies de bestanden in die map.
  - `every $WF path exists`: elk `$WF/<pad>` in de skill bestaat in deze repo.
  - `every script exists`: elk `pnpm consumer:…`, `vault:…` of `pr:…` staat in `package.json`.
  - `no copied workflow calls`: `uses: Pursuit-Amsterdam/workflows` komt in de skill niet voor; de inputs staan alleen in `$WF`.
  - Na de review erbij: elke kop, tabelrij, optie en input die de skill noemt bestaat; en de twee scripts in `SKILL.md` ("Bepaal de stand" en "Controleer je aanroepen") draaien in de test in een verzonnen project.
- [x] Stap 3: `node --test tests/skill.test.ts` → rood, `ENOENT … SKILL.md`.
- [x] Stap 4: schrijf de skill met `superpowers:writing-skills`, vanuit de spec en de nulproef. Test → groen.
- [x] Stap 5: koppel de skill in een lege map (`.claude/skills/`) → `/pursuit-workflows` start.
- [x] Stap 6: README, `CLAUDE.md` en use case 33 (*CI/CD van een repo opzetten, overzetten of doorlichten, met wat al in v2 staat*); `pnpm check` groen; commit `feat(skill): workflows skill to set up, migrate and review a repo's CI/CD`.

### Task 38: drie proeven met de skill

Dezelfde drie opdrachten als in de nulproef, met verse agents die de skill hebben (gekoppeld in `.claude/skills/`), op kopieën en zonder te pushen.

- [x] Stap 1: proef 1, opzetten. Goed is: `ci.yml`, `cd.yml` en `check-pr.yml`; elke input bestaat in de YAML op `v2`; `checks` noemt alleen scripts die de repo heeft en die lokaal slagen; secrets alleen bij naam; `actionlint` schoon.
- [x] Stap 2: proef 2, overzetten. Goed is: een plan volgens de Python- en Swarm-voorbeelden, geen gewijzigd `sync`-bestand, en de wijziging voor de blueprint apart gemeld.
- [x] Stap 3: proef 3, doorlichten. Goed is: elke eigen job heeft één uitkomst uit de tabel; de back-up is gemeld als kandidaat voor een gedeeld image, niet voor v2; elke niet-verplichte job is genoemd; er is niets gewijzigd.
- [x] Stap 4: gaat er iets mis, pas dan de skill aan en draai die proef opnieuw met een verse agent, tot alle drie goed zijn. Uitkomst in de PR-tekst, zonder klantdetails. Uitkomst: alle drie goed in de eerste ronde, dus niets bijgesteld.
- [x] Stap 4b: na de review van PR B zijn de state-check, de mergevolgorde, de losse actions en het opzetten naast eigen CI aangepast. Twee extra proeven daarop: een repo met eigen CI zonder aanroep, en een gewone v1-repo zonder `develop`. Allebei goed. De tweede vond dat `consumer:setup --apply` bij een v1-repo het enige `CUSTOM_GITHUB_TOKEN` verwijderde; opgelost in dezelfde PR.
- [x] Stap 5: PR B (#184, gemerged op 28 december 2026). De skill is bij Bas gekoppeld volgens de README; `/pursuit-workflows` verschijnt in een andere map.

### Task 39: `consumer:migrate` weg

- [x] Stap 1: leg `overzetten.md` naast elke `checklist.push` in `scripts/lib/migrate.ts`. Een regel die er niet in staat, komt erbij of krijgt in de PR een reden om te vervallen. Extra proef: het oude script gaf 21 regels op een verzonnen v1-repo; een verse agent met alleen de skill vond ze alle 21. Erbij gekomen: `OP_VAULT` en `OP_ITEM` staan er vóór de merge, want het script zette ze zelf.
- [x] Stap 2: verwijder `scripts/migrate-consumer.ts`, `scripts/lib/migrate.ts`, `scripts/lib/migrate.test.ts` en `consumer:migrate` uit `package.json`.
- [x] Stap 3: verwijder wat daarna geen gebruiker meer heeft: `npmrcForDependabot`, `npmrcWithRegistries` en `withPlainGithubUrl` met hun tests en constanten (`HEADER`, `SCOPE`, `AUTH_NOTE`) in `lib/dependabot.ts`; `isStarLine` en `SENIOR_TEAM` in `lib/protection.ts`.
- [x] Stap 4: de v1-melding in de audit wordt `on v1 (<files>): migrate with the skill /pursuit-workflows`. Pas ook het commentaar in `setup-consumer.ts` aan, README (beide tabellen), `CLAUDE.md`, [migratievoorbeelden](naslag/migratievoorbeelden.md) en [uitrol in detail](naslag/uitrol-in-detail.md).
- [x] Stap 4b: het [automations-voorstel](voorstel-automations.md) noemde het script op `v2` niet. #179 voegde twee verwijzingen toe; die noemen nu de skill.
- [x] Stap 5: `git grep -nE "consumer:migrate|migrate-consumer|lib/migrate" -- ':!docs/v2/implementatieplan.md' ':!docs/v2/voortgang.md' ':!docs/v2/voorstel-ci-cd-skill.md'` → niets. `pnpm check` groen. Een audit van één v1-repo toont de nieuwe melding.
- [x] Stap 6: regel in het logboek van [voortgang](voortgang.md); commit `chore!: drop consumer:migrate, the workflows skill does it`; PR C (#185).

### Task 40: koppelen aan `kwartaalonderhoud`

Buiten deze repo: `~/.claude/skills/kwartaalonderhoud/SKILL.md`.

- [x] Stap 1: een kop "CI/CD doorlichten" direct na fase 0, met de vier regels uit de spec (alleen lezen; verslag op het ticket, en in de PR-tekst als er een PR is; vervangen in een eigen PR; v1 of geen aanroep → alleen melden). Ontbreekt de skill, dan meldt de ronde dat en gaat hij door. Ook aangepast: fase 0 stuurde een ronde zonder dependency-updates meteen door naar de back-upcheck en de logs; het doorlichten staat daar nu bij.
- [x] Stap 2: een rij "CI/CD" in de resultatentabel, en een regel in de reactie van fase 11. In fase 9 komt de tabel ook in de PR-tekst.
- [x] Stap 3: proef: een verse agent krijgt "doe het kwartaalonderhoud" op een kopie, met het verzoek om vóór fase 1 te stoppen; de prompt noemt CI/CD niet. Goed is: de skill draait na fase 0, en er is niets gewijzigd. **Zonder de wijziging:** in een v2-repo riep de agent de skill uit zichzelf aan, maar de tabel kwam niet op het ticket; in een v1-repo met een ticket zonder dependency-updates riep hij hem niet aan. **Met de wijziging:** beide goed, en zonder gekoppelde skill meldt de ronde dat en gaat hij door. In alle kopieën is niets gewijzigd.
- [ ] Stap 4 (**handwerk**): de eerste echte ronde. Klopt het verslag, dan is de skill klaar.

### Task 41: minder runnerkosten

**Akkoord (Bas, 29 december 2026).** Het verbruik op Blacksmith is sinds oktober sterk gestegen. Het vermoeden was Dependabot, maar dat is 2% van december.

**Gemeten** (december 2026, steekproef van een derde van de runs; het totaal en het aandeel per repo kloppen op een paar procent met het dashboard van Blacksmith):

- 81% komt uit één repo, gp-container-tracking-webapp. Daar draait `web-e2e` op 8 vCPU, op elke PR en nog een keer na elke merge.
- Een derde van alle kosten is afronding: Blacksmith rekent per begonnen minuut en per vCPU. `check-pr`, de gate, `stack`, `validate` en `pipeline` zijn na 4 tot 14 seconden klaar en kosten een hele minuut op 4 vCPU.
- Dependabot opende sinds de uitrol van Task 33 150 PR's; 4 zijn gemerged en 118 staan open, waarvan 26 rood. 19 repo's zitten op of boven de limiet van 5.

**Overwogen:**

| | Wat | Besluit |
| --- | --- | --- |
| A | gp-container-tracking-webapp: `web-e2e` en `images` niet na een merge naar `develop`, wel op een PR en op `main` | doen. Botsen twee groene PR's, dan blijkt dat pas op staging. Productie blijft beschermd: een release wacht op groene CI op `main` |
| B | Kleine jobs van 4 naar 2 vCPU, in de gedeelde workflows | doen, geen check vervalt |
| C | gp-container-tracking-webapp: `web-e2e` van 8 naar 4 vCPU | gedaan, maar het valt tegen: `web-e2e` duurt 12 minuten in plaats van 7 en is maar ± 17% goedkoper. Advies: terug naar 8 vCPU |
| D | Dependabot één keer per kwartaal, met één PR per update | doen, om de stapel PR's; het scheelt weinig geld |

**Keuzes bij D:**

- **Eén groep met alles** (`patterns: ["*"]`), zodat elke update-regel één PR geeft.
- **Majors niet** (`ignore` met `version-update:semver-major`): één kapotte major maakt de hele PR rood. Het kwartaalonderhoud meldt ze. Uitzondering: `github-actions`, waar een major de gewone update is.
- **De eigen `@pursuit-amsterdam`-pakketten doen gewoon mee.** Eerder nodig: werk ze met de hand bij.
- **De alerts blijven zoals ze zijn.** Een lek wacht dus niet op het kwartaal.
- **Oude losse PR's niet met de hand sluiten:** Dependabot slaat een gesloten versie daarna over (Task 33, stap 2). Vaak sluit hij ze zelf zodra de groep-PR er is (stap 6), maar niet altijd: na de uitrol stonden er nog 22 open, onder meer waar de run in de time-out liep.

**Stappen:**

- [x] Stap 1: `cadenceFindings` in `scripts/lib/dependabot.ts` (test eerst rood): de audit meldt een update die vaker dan per kwartaal draait of geen groep voor alles heeft.
- [x] Stap 2: bewijs dat `blacksmith-2vcpu-ubuntu-2404` start en `jq`, `docker compose`, `gh` en `github-script` heeft (run 52530913554, 9 seconden). De aanroepen wijzen naar `@v2`, dus een PR in deze repo test dat niet vanzelf.
- [x] Stap 3: `check-pr`, `cd-gate`, `release-draft`, `stack` en `pipeline` in `ci-images`, en `validate` in `cd-swarm` en `cd-vercel` op 2 vCPU. Deze repo krijgt zelf ook de kwartaalgroep.
- [x] Stap 4: docs, en een PR naar `v2`.
- [x] Stap 5 (**handwerk**, 29 december 2026): A en C in gp-container-tracking-webapp (#244). Na de merge slaat CI op `develop` `web-e2e` en `images` over, en de deploy naar staging is groen (run 52535084074).
- [x] Stap 6 (**handwerk**, 29 december 2026): pilot van D in template-nextjs-vercel (#40, #41), dat 5 open PR's had. Dependabot startte direct na de merge naar `main` en was na 8 minuten klaar (run 52532366839). Hij opende één groep-PR met 13 updates en zonder majors (#42, CI groen), ook al was de limiet van 5 bereikt. Daarna sloot hij de 5 oude PR's zelf: hun pakketten zitten in de groep.
- [x] Stap 7 (**handwerk**, 29 december 2026): D naar de andere v2-repo's, alle PR's gemerged. De v1-repo's krijgen het bij hun migratie. De eerste ronde gaf 25 groep-PR's; bij de telling waren er 8 groen, 16 rood en 1 nog bezig. De oorzaken staan in stap 8.
- [ ] Stap 8: de oorzaken van de rode PR's en mislukte runs.
    - **`@pursuit-amsterdam/typescript-config` 1.1.0 is kapot** (7 PR's): `next.json` bevat de optie `bundler`, die niet bestaat (TS5023). Alleen die regel weghalen is niet genoeg: 1.1.0 zet ook `nodenext` aan, en dat breekt pursuit-projects-dashboard en nextjs-feature-flags. Met de `next.json` van 1.0.1 slagen de checks uit de CI van qpido-website, unconsultants-website en nextjs-feature-flags (lokaal getest). Een 1.1.1 uitbrengen kan niet zomaar: `cd-packages` zet elke release op `latest`, dus dan komt 1.1.1 boven 2.0.0.
    - **`@pursuit-amsterdam/eslint-config` 1.2 en 1.3 zetten in een minor nieuwe regels aan.** Daardoor blijft lint rood in blenheim-masters-landingpage, pursuit-projects-dashboard en multifill-planning-tool, ook met een herstelde `typescript-config`. In tellr-website stopt lint op een regel die type-informatie nodig heeft.
    - **Een Python-image telt als minor** (3.12 → 3.15), dus majors overslaan houdt hem niet tegen: asfalt-slijtage-dashboard en gp-seo-ai.
    - **gp-seo-ai mist `CUSTOM_GITHUB_TOKEN` als Dependabot-secret** (**handwerk**).
    - **gp-map-webapp:** de update staat op `/frontend`, maar de lockfile staat in de root. Dependabot werkt hem dus niet bij.
    - **Time-out na 55 minuten:** developer-onboarding-project en tellr-webapp hadden dat al vóór de uitrol. translations-management-dashboard was eerder in 21 tot 28 minuten klaar. Vier andere runs verloren de verbinding met registry.npmjs.org (`socket hang up`), en twee stopten op peer dependencies (basko-healthcare-website, nextjs-feature-flags).
    - **Per repo:** gp-groot-inkoop-dashboard (nieuwe regel van ruff, andere opmaak van prettier), variantzorg-frontend (prettier controleert `pnpm-lock.yaml`), basko-healthcare-website (types van lexical), scm-executives-website (`currency-select.tsx`), multifill-planning-tool (`next-themes/dist/types` bestaat niet meer).
- [ ] Stap 9: na 1 januari 2027 nagaan of Dependabot vanzelf start. De runs tot nu toe kwamen door de wijziging van de config, niet door het schema, en de documentatie van GitHub noemt `quarterly` op één plek alleen voor Enterprise Server.
- [ ] Stap 10: eind januari 2027 opnieuw meten op het dashboard van Blacksmith.

## "v2 is klaar"

De afspraak geldt als dit allemaal waar is:

- De zeven testrepo's draaien CI en CD op `@v2` en hebben elk via `v2` naar al hun environments gedeployd, met minstens één herdeploy via dispatch vanaf de tag.
- Het gate-testplan (21 scenario's) is in de voorbeeldrepo groen gedraaid en de run-URL's staan in de PR van Task 11.
- `audit-consumers.sh` geeft 0 bevindingen op de testrepo's.
- De README op `v2` beschrijft elke input.
- Dependabot heeft minstens één PR op `v2` geopend en die is via de eigen CI gemerged.
- `v2` is de default branch, en de wekelijkse audit heeft minstens één keer vanzelf gedraaid.

Daarna: Task 26 per repo, in eigen tempo, en de audit als wekelijkse thermometer.

---

[← Overzicht](README.md) · [Uitrol in detail](naslag/uitrol-in-detail.md)
