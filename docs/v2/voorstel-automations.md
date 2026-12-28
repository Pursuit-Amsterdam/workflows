# Voorstel: de automations-familie op workflows v2

> Status: **voorstel, om te bespreken met Sam** (3 november 2026). Hoort bij [Task 29](implementatieplan.md#task-29-de-blueprint-familie-en-sluyter-op-v2-groep-c-handwerk-met-sam).
>
> **Bijgewerkt 14 december 2026.** Het gedeelde `CUSTOM_GITHUB_TOKEN` heeft de scope `repo` en leest dus ook de blueprint ([besluit](beslissingen.md#decided)). Deel 1 (een tweede token) vervalt. In bnext werken de drift-check en de spec-check.
>
> **Bijgewerkt 15 december 2026.** Alle vier de instanties nagelopen, ook schotpoort-automations (Tim, sinds 4 december 2026). Deel 3 is omgedraaid: de instantie bezit haar eigen CI en CD, niet de blueprint. Deel 6 is nieuw: de releaseregels van de blueprint botsen met v2.

De automations-repo's zijn geen gewone afnemers. Hun workflows komen uit een template, en twee repo's installeren code uit een andere private repo. Dit voorstel beschrijft hoe dat werkt, wat er nu misgaat, en hoe de familie op v2 komt zonder het template-model te breken.

## Hoe de familie werkt

automations-blueprint is geen package maar een volledige applicatie, die een instantie als broncode overneemt.

- **De template** is de hele blueprint-repo: FastAPI en Celery (`apps/backend`), een Next.js-dashboard (`apps/web`), Terraform (`infra/`), compose- en stackbestanden, `.github/**`, `docs/**`.
- **Een instantie** kopieert die broncode. `python template/sync.py sync --to <tag>` clonet de blueprint op een tag en overschrijft elk pad dat [`template/MANIFEST`](https://github.com/Pursuit-Amsterdam/automations-blueprint/blob/main/template/MANIFEST) als `sync` markeert. Een merge vindt niet plaats. `template/VERSION` legt de tag vast.
- **Eigen code** staat in de `instance/`-mappen; de sync raakt die niet aan. `review`-bestanden (`pyproject.toml`, `package.json`, `docker-stack.yml`, `.env.example`) blijven van de instantie; de sync toont alleen de diff.
- **`.github/**` valt onder `sync`.** De workflows van een instantie zijn dus van de blueprint. Deel 3 stelt voor dat om te draaien.
- **Drie eigen workflows** horen bij het model:
  - `template-drift.yml`: `sync.py check` bij elke PR. Rood als een `sync`-bestand lokaal is aangepast, verwijderd of toegevoegd.
  - `spec-check.yml`: `automations check-specs`. Controleert de `credential_fields` en `param_fields` van elke ingestor, processor, LLM-provider en storage-backend (dubbele keys, een credential met een `default`, een key die zowel credential als param is).
  - `blueprint-release.yml`: tagt en publiceert een release van de blueprint (deel 6). Sinds `v0.8.3` komt hij met de sync ook in elke instantie; daar slaan zijn jobs zichzelf over.

| Repo | Rol | `template/VERSION` | Stand |
| --- | --- | --- | --- |
| automations-blueprint | template | `v0.8.3`: een release volgt dit bestand (deel 6). Op 3 november bewust `v0.1.0` | laatste tag `v0.8.3` (14 december 2026; op 3 november `v0.5.0`) |
| bnext-automations | instantie | `v0.8.3` (op 3 november `v0.4.0`) | drift- en spec-check groen; `develop` sinds 15 december 2026 |
| schotpoort-automations | instantie, van Tim | `v0.7.1` | sinds 4 december 2026; drift-check rood door eigen wijzigingen |
| integrators-automations | instantie | `v0.6.2` | eigen releases in `VERSION`; deelt de git-geschiedenis met de blueprint; drift-check en web-CI rood (laatste run op `main` 19 oktober 2026) |
| gp-groot-automations | instantie (eerst voorloper) | `v0.7.0` | `template/VERSION` staat nu op de default branch; drift-check en web-CI rood (laatste run 7 december 2026) |
| sluyter-logistics-automations | los, geen instantie: één Python-app, geen `template/`, geen Turborepo, geen Swarm | geen | installeert web-essentials-py via een uv git-source; hoort hier alleen bij vanwege die private git-source |

### Wanneer de sync overschrijft

Uit [`template/sync.py`](https://github.com/Pursuit-Amsterdam/automations-blueprint/blob/main/template/sync.py):

- Alleen bij `sync.py sync --to <tag>`, met de hand. Geen workflow synct.
- De sync overschrijft alles wat de MANIFEST `sync` noemt. Hij weigert als de instantie drift heeft, tenzij met `--force`.
- `check` en `sync` lezen de MANIFEST van de **blueprint-tag**, niet die van de instantie. De MANIFEST is zelf ook `sync`.
- Een instantie kan dus niet zelf uitstappen. Zet ze lokaal `.github/**` op `ignore`, dan is dat drift, en de volgende sync leest de regels van de blueprint. Uitstappen gaat alleen via de MANIFEST van de blueprint.
- De MANIFEST kent drie standen. Regels gelden van boven naar beneden; de laatste die past wint.

| Stand | Wat de sync doet |
| --- | --- |
| `sync` | overschrijft het bestand; de drift-check telt het mee |
| `review` | laat het bestand van de instantie staan en toont de diff; ontbreekt het, dan kopieert hij het |
| `ignore`, of geen regel | kijkt er nooit naar |

## Wat de instanties nu draaien

Stand op 15 december 2026, van `main` en de instellingen op GitHub. Alleen bnext heeft een `develop`. Geen instantie heeft een extra workflow: alle vier hebben dezelfde bestanden in `.github/`, en dezelfde MANIFEST, `sync.py` en scripts in `package.json`. De afwijkingen zitten in de inhoud van de workflows, in waar secrets en variabelen staan, en in het stackbestand.

| | bnext | schotpoort | integrators | gp-groot |
| --- | --- | --- | --- | --- |
| Drift-check | groen | rood: eigen token-stap in `template-drift.yml`, een extra `apps/web/src/app/icon.svg` | rood: geen token | rood: geen token |
| Web-CI | groen | groen | rood: 401 op `@pursuit-amsterdam/eslint-config` | rood: dezelfde 401 |
| Python-checks | draaien niet | **draaien**: ruff en pytest tegen Postgres 16 | draaien niet | draaien niet |
| Vars en secrets | op de repo; daarnaast `VM_HOST`/`VM_USER`, en op `production` drie variabelen als secret | op de repo; environments leeg | alleen op `production`, met restanten `AZURE_*` en `NPM_TOKEN` | vars op de repo én `production`, secrets alleen op `production` |
| Eigen tags | `v0.9.0`–`v0.11.0` | `v0.3.x` | `v0.6.0`–`v0.6.2` | `v1.1.x` |

"Draaien niet": v1 `backend-ci` slaat zonder `run-python-checks: true` al zijn stappen over (zie de [auditbevindingen](naslag/auditbevindingen.md)).

Afwijkingen in de gesyncte workflows, ten opzichte van de eigen template-tag:

- **schotpoort `backend-ci.yml`:** `run-python-checks: true`, een tijdelijke Postgres (`postgres:16-alpine`, database `automations_test`) en `TEST_DATABASE_URL` in het testcommando. De enige instantie waar de backend-tests echt draaien. Dit zit niet in de blueprint.
- **integrators `cd.yml`:** een handmatige start met een keuze voor het environment, een tussenjob die `vars` binnen dat environment leest en doorgeeft, `environment:` als input naar `vm-cd`, en `secrets: inherit`.
- **gp-groot `cd.yml`:** `CUSTOM_GITHUB_TOKEN: ${{ secrets.NPM_TOKEN }}`, een andere secretnaam. Het origin-certificaat staat op de VM in `/etc/ssl/cf-origin`, niet in Key Vault.
- De rest zit sinds `v0.8.0` in de blueprint: Key Vault weg, `use-custom-token`, `migrate-env`, `NODE_AUTH_TOKEN` in `image-ci.yml`, `lint-command` in `web-ci.yml`.

Het stackbestand (`docker-stack.yml`, `review`) is van de instantie:

- integrators en gp-groot zetten de API op een eigen `API_HOST`.
- In bnext stuurt Traefik `/health` niet naar de API.
- gp-groot draait Traefik `v3.6` met `DOCKER_API_VERSION: 1.40` en een eigen subnet.
- schotpoort is gelijk aan de blueprint.

## Wat er nu misgaat

De runs van 16 tot en met 28 oktober 2026 in integrators en bnext lieten vijf problemen zien. De inventaris van 15 december voegt er twee toe (6 en 7).

1. **De drift-check heeft nog nooit gecontroleerd.** Elke run faalt op de clone, niet op drift:
   ```
   git clone of https://github.com/Pursuit-Amsterdam/automations-blueprint.git at v0.4.0 failed:
   fatal: could not read Username for 'https://github.com'
   ```
   De blueprint is privé, en `sync.py` clonet zonder token. De `GITHUB_TOKEN` van een instantie kan geen andere repo lezen.

   **Opgelost in bnext (14 december 2026).** `template-drift.yml` uit de blueprint zet git `url.insteadOf` met `CUSTOM_GITHUB_TOKEN`, en de check meldt `No drift: every template-owned file matches v0.8.1`. integrators (`v0.6.2`) en gp-groot (`v0.7.0`) hebben die stap nog niet; hun drift-check blijft rood tot een sync naar `v0.8.1` of later.
2. **integrators gebruikt `template/VERSION` voor de eigen releases.** `v0.6.1` en `v0.6.2` zijn releases van integrators; de blueprint heeft geen tag boven `v0.5.0` (`v0.6.0` is op 30 september 2026 verwijderd). Ook met een token faalt de check dus. "template v0.6.2" in Task 29 klopt daarom niet.

   **Stand 15 december 2026:** de blueprint heeft `v0.6.0` opnieuw (10 november), en daarna `v0.7.0` tot en met `v0.8.3`. `v0.6.2` bestaat er nog steeds niet. De `.github/` van integrators lijkt het meest op blueprint `v0.6.0`: alleen `cd.yml` en `image-ci.yml` wijken af. Of de rest daar ook op staat, laat `sync.py check --against v0.6.0` zien.
3. **bnext heeft geen spec-check.** Die kwam in `v0.5.0`, en bnext staat op `v0.4.0`. **Opgelost (14 december 2026):** bnext staat op `v0.8.1`, en spec-check is groen.
4. **Er is geen token dat een private repo mag lezen.** Op drie plekken is dat nodig:

   | Waar | Wat | Nu |
   | --- | --- | --- |
   | `sync.py check` in CI | de blueprint clonen | bnext: `CUSTOM_GITHUB_TOKEN`, groen; integrators en gp-groot: geen token, dus rood |
   | `uv sync` in CI | web-essentials-py als git-source | sluyter: een eigen repo-secret `CUSTOM_GITHUB_TOKEN` |
   | Docker-build | idem, via BuildKit-secret `GITHUB_TOKEN` en `git config url.insteadOf` | idem |

   ~~Het v2-`CUSTOM_GITHUB_TOKEN` helpt niet: dat is een klassieke PAT met alleen `packages:read`, en daarmee clone je geen repo.~~ **Bijgesteld (14 december 2026):** het helpt wel. Het gedeelde token is de PAT van Sam met `repo` en `read:packages` ([besluit](beslissingen.md#decided)), en daarmee clone je elke private repo van de org. Lokaal speelt het niet: daar gebruikt git de login van de developer.
5. **Rood blokkeert niets.** v2 verplicht alleen `run-ci / pipeline` (en `run-ci-images / pipeline`). Drift- en spec-check staan erbuiten, dus een rode drift-check valt niemand op.
6. **Drift in de workflows is de regel.** In 3 van de 4 instanties wijkt `cd.yml` af van de eigen template-tag, en telkens om een reden van die instantie zelf ([inventaris](#wat-de-instanties-nu-draaien)). Een fix in de workflows van een instantie is drift, of wacht op een release van de blueprint. integrators en gp-groot staan daardoor weken op rood: drift-check en web-CI, met een 401 omdat `CUSTOM_GITHUB_TOKEN` niet staat waar `web-ci` hem zoekt.
7. **Eén gesynct bestand kan de verschillen niet aan.**
   - `develop`, en dus staging en Dependabot naar `develop`, heeft alleen bnext.
   - `dependabot.yml` kent geen expressies, dus een `target-branch` voor één instantie gaat niet.
   - Een trigger zoals `workflow_run` op `develop` hangt ook niet aan `vars`.
   - De health-check verschilt per stack: een eigen `API_HOST`, of geen `/health`-route.

Verder: `cd.yml` op `main` van de blueprint gebruikt al `VM_SSH_*` (commit d22bba5), maar geeft nog `keyvault-name` en `AZURE_CREDENTIALS` mee. `vm-cd@main` en `cd-swarm@v2` kennen die niet. Key Vault blijft [buiten v2](implementatieplan.md#task-29-de-blueprint-familie-en-sluyter-op-v2-groep-c-handwerk-met-sam). **Opgelost in `v0.8.0`:** de Key Vault-inputs zijn uit `cd.yml`.

## Voorstel

Het voorstel bestaat uit zes delen. Deel 1 raakt ook andere repo's; deel 2 tot en met 6 gaan alleen over de familie.

### 1. Eén leestoken voor private repo's

**Vervallen (14 december 2026).** `CUSTOM_GITHUB_TOKEN` heeft `repo` en leest dus ook private repo's. v2 geeft hem al door aan `setup-python` (`github-token`, git `url.insteadOf` tijdens `uv sync`) en als BuildKit-secret `GITHUB_TOKEN` in `ci-images` en `cd-swarm`. Een tweede token is niet nodig. Hij mag wel meer dan lezen; een token die alleen leest staat [open](beslissingen.md#open). De tekst hieronder blijft als achtergrond.

Nodig is een token met alleen **Contents: read** op de repo's waarvan code wordt opgehaald: nu automations-blueprint en web-essentials-py.

| | Klassieke PAT + `repo` | Fine-grained PAT | GitHub App | Azure Artifacts |
| --- | --- | --- | --- | --- |
| Alleen lezen, alleen gekozen repo's | nee: schrijven op elke repo van het account | ja | ja | n.v.t. |
| Verloopt | ja | ja (hooguit een jaar) | nee: een token per run, 1 uur geldig | ja (PAT) |
| Hangt aan een persoon of account | ja | ja | nee | ja |
| Dekt de blueprint-clone | ja | ja | ja | **nee** |
| Wie maakt hem aan | team-account | team-account | een org-owner | zie [voorstel](voorstel-azure-artifacts.md) |

`CUSTOM_GITHUB_TOKEN` uitbreiden kan niet: fine-grained PAT's werken niet met GitHub Packages, en `repo` op de klassieke PAT is te ruim. Het wordt dus een tweede token, naast het package-token.

**Aanbeveling:** een GitHub App, bijvoorbeeld `pursuit-repo-read`, met alleen Contents en Metadata (lezen), geïnstalleerd op de gekozen repo's. Niet de audit-app (Task 24): die leest instellingen en secrets op alle repo's, en zijn sleutel hoort niet op `integration`, waar de CI van een PR draait. Een fine-grained PAT dient als tussenstap tot de App er is; die gebruikt dezelfde plekken.

Wat v2 erbij krijgt:

- `ci.yml`, `ci-images.yml` en `cd-swarm.yml`: een leestoken naast `use-custom-token`.
  - `setup-python` (`github-token`) en de BuildKit-secret `GITHUB_TOKEN` krijgen het leestoken. `NODE_AUTH_TOKEN` blijft `CUSTOM_GITHUB_TOKEN`.
  - Bij de App wordt het token in de job aangemaakt met `actions/create-github-app-token`; app-id en sleutel staan als secrets op de environments. Bij de PAT is het één secret.
  - De Dockerfile van sluyter leest al `id=GITHUB_TOKEN`, dus die past zonder wijziging.
- `setup-consumer` en de audit kennen het nieuwe secret: op `integration` en de deploy-environments zodra een repo een private git-source of een template-sync heeft.

### 2. De drift-check in de blueprint laten werken

Dit is werk voor Sam, in de blueprint.

- `sync.py` gebruikt een token uit de env als dat er is (bijvoorbeeld `GH_TOKEN` in de clone-URL, of `url.insteadOf` vóór de clone). Zonder token blijft het de git-login van de developer.
- `template-drift.yml` maakt het token aan (zie deel 1) en geeft het mee.
- integrators: `template/VERSION` terugzetten naar de blueprint-tag waar de template-bestanden echt op staan. Daarna levert `sync.py check` voor het eerst een echte lijst met drift.

### 3. De instantie bezit haar CI en CD

**Bijgesteld 15 december 2026.** Eerst stond hier: `.github/**` blijft `sync`, maar bevat alleen aanroepen van `@v2`. De inventaris laat zien dat dat niet werkt (problemen 6 en 7). Nu: de blueprint levert de workflows als startpunt, en de instantie bezit ze, net als `package.json` en `docker-stack.yml`.

Waarom:

- **De verschillen zijn echt.** De environment-keuze in integrators, het secret en het certificaat in gp-groot, de Postgres-tests in schotpoort, `develop` en staging in bnext. Eén gesynct bestand dwingt drift af, of het kleinste gemene veelvoud.
- **In v2 is de reden voor syncen weg.** De workflows zijn dunne aanroepen van `@v2`, dus een fix in v2 bereikt elke instantie zonder sync. Wat in het bestand overblijft, is configuratie van de instantie.
- **De drift-check wordt weer zinvol.** Zonder de workflows meet hij alleen template-code. Nu is elke workflow-fix drift, en kijkt niemand meer naar rood.
- **Een fix wacht niet op een release van de blueprint.** De 401 in integrators en gp-groot los je op in de repo zelf.
- **Het past bij v2.** `consumer:audit` en `consumer:setup` gaan ervan uit dat een repo zijn eigen workflows bezit. De skill `/pursuit-workflows` leest het `MANIFEST`: valt `.github/**` niet meer onder `SYNC`, dan wijzigt hij de workflows in de instantie zelf. De audit bewaakt de standaard, zoals bij elke andere afnemer; dat hoeft de sync niet te doen.

De MANIFEST van de blueprint, in plaats van `sync .github/**`:

```
review  .github/**
sync    .github/workflows/template-drift.yml
sync    .github/workflows/spec-check.yml
ignore  .github/workflows/blueprint-release.yml
```

- `review`, niet `ignore`: een nieuwe instantie krijgt de workflows als startpunt, en een sync toont wat de blueprint veranderde, zonder het bestand aan te raken. Nadeel: de sync toont die diff elke keer zolang het bestand van de instantie verschilt, ook als dat bewust is.
- `template-drift.yml` en `spec-check.yml` blijven `sync`: ze toetsen het template-contract. `spec-check.yml` tot hij een script onder `run-ci` wordt (deel 4).
- `blueprint-release.yml` hoort niet in een instantie (deel 6). Een sync verwijdert niets: een instantie die hem heeft, gooit hem eenmalig weg.

Wat de blueprint als startpunt levert, zoals het [Swarm-migratievoorbeeld](naslag/migratievoorbeelden.md#migration):

- `ci.yml` met `run-ci` (turbo, `database: postgres`, `redis`) en `run-ci-images`. `image-ci.yml`, `backend-ci.yml` en `web-ci.yml` verdwijnen.
  - De tests lezen `TEST_DATABASE_URL` met `postgresql+asyncpg://`, zoals schotpoort hem zet. `ci.yml` exporteert `DATABASE_URL` als `postgres://…`. De test-config of het `test`-script moet die omzetten.
- `cd.yml` met cd-gate en cd-swarm bij `release: published`, met dezelfde `migrate-*`-inputs. `health-url: https://${APP_HOST}/`: de frontend staat in alle vier de stacks op `APP_HOST`, de API niet.
- `check-pr.yml` op `@v2`, en een `dependabot.yml` zonder `target-branch`. Een instantie met `develop` zet die zelf.
- **Geen `CODEOWNERS`** ([Task 32](implementatieplan.md#task-32-geen-codeowners), 25 november 2026): de template levert er geen, en de sync zet er geen neer.

Eenmalig per instantie: een sync naar de eerste tag met deze MANIFEST. Een instantie met drift heeft `--force` nodig. Onder de nieuwe regels raakt dat haar `.github/` niet, maar wel andere drift. Loop die daarom eerst na: schotpoort heeft bijvoorbeeld een eigen `icon.svg` in een gesynct pad, en die blijft als drift staan tot hij verhuist.

### 4. Spec- en drift-check in de verplichte pipeline

Een check die niet verplicht is, gaat ongemerkt rood. Daarom gaan beide checks in de verplichte pipeline.

- **Spec-check** wordt een script in `apps/backend/package.json` (bijvoorbeeld `check:specs`, met de twee nepwaarden voor `ENCRYPTION_KEY1` en `JWT_SECRET_KEY` erin). `ci.yml` draait het via turbo, dus het valt onder `run-ci / pipeline`. `spec-check.yml` verdwijnt.
- **Drift-check** heeft `CUSTOM_GITHUB_TOKEN` nodig en draait daarom op `integration`. Twee mogelijkheden:
  - ook een script (`check:template`), als `ci.yml` `CUSTOM_GITHUB_TOKEN` ook aan de checks doorgeeft (nu alleen tijdens `uv sync`);
  - of `template-drift.yml` blijft, en `setup-consumer` zet hem als tweede verplichte check in de rulesets van instanties.

  Voorkeur: het script. Dan blijft er één verplichte check, zoals in elke andere repo.

### 5. `template/VERSION` alleen voor de template

`VERSION` betekent één ding: de blueprint-tag waarop de instantie staat. Zo bedoelt de blueprint het ook.

- Een release van een instantie loopt via v2 (deel 6). Die tag staat in de instantie, niet in `VERSION`.
- Een instantie die zelf `VERSION` ophoogt, breekt de drift-check (zie probleem 2).

### 6. Releases: één model, dat van v2

De familie heeft eigen releaseregels, en die botsen met v2.

Nu:

- **De blueprint** releaset met [`blueprint-release.yml`](https://github.com/Pursuit-Amsterdam/automations-blueprint/blob/main/.github/workflows/blueprint-release.yml) en een eigen ruleset:
  - Een PR van `release/vX.Y.Z` naar `main` moet `template/VERSION` op `vX.Y.Z` zetten. De check daarvoor is verplicht via de ruleset `main: release PRs must match template/VERSION`. Bij andere PR's slaat de job zichzelf over, en dat telt als geslaagd.
  - Na de merge tagt de workflow de mergecommit met de `GITHUB_TOKEN`, en publiceert hij de release. De PR-titel wordt de titel, de PR-tekst de notes. "Nobody tags by hand."
  - Meer bescherming heeft `main` van de blueprint niet: geen review, geen tag-ruleset.
- **De instanties** maken geen GitHub Releases. Een `v*`-tag gaat er met de hand in, en `cd.yml` deployt bij die push. bnext `v0.9.0`–`v0.11.0` (Sam, 11 december 2026), gp-groot `v1.1.x`, schotpoort `v0.3.x`. integrators zet de eigen versie ook in `VERSION` (probleem 2).
- Sinds `v0.8.3` synct `blueprint-release.yml` mee naar elke instantie. Daar slaan zijn jobs zichzelf over.

Waar het botst met v2:

- **De tag-ruleset.** In v2 maken alleen admins een `v*`-tag ([standaardinrichting](naslag/standaardinrichting.md)). `consumer:setup` zet die ruleset op elke repo met `production`, en de blueprint heeft een `cd.yml`. Daarna weigert GitHub de tag die `blueprint-release.yml` met de `GITHUB_TOKEN` pusht.
- **CD start op een release, niet op een tag.** v2-CD luistert naar `release: published`. Een losse tag deployt niets meer. De gewoonte in de instanties (tag pushen) moet dus veranderen in een release publiceren.
- **Een release van de `GITHUB_TOKEN` start geen workflow.** Voor de blueprint maakt dat niet uit, want die deployt niet. Maar het patroon werkt daarom niet in een instantie.

Voorstel:

- **Blueprint:** `blueprint-release.yml` maakt een draft-release in plaats van een tag, met de tag uit `VERSION` en titel en notes uit de PR. Een senior publiceert. Zo werkt `release-draft` in de pakketrepo's ook: een draft maakt geen tag, dus de tag-ruleset beslist wie publiceert. De check op `release/vX.Y.Z` en zijn ruleset blijven. `consumer:setup` laat een ruleset die niet van v2 is staan, en meldt hem.
- **Instantie:** `blueprint-release.yml` op `ignore` (deel 3), en eenmalig weg. Een senior publiceert een release met een nieuwe `v*`-tag in de instantie; cd-gate en cd-swarm nemen het over. Houdt de instantie haar versie bij in `package.json`, dan kan `release-draft` de draft klaarzetten; anders maakt de senior de release met de hand.
- **`release/*`-branches** mogen blijven: check-pr laat `release/*` naar `main` toe. In een repo met `develop` komt een `release/*`-branch van `develop`.

## Volgorde

De volgorde volgt uit de afhankelijkheden: eerst het token, dan v2, dan de blueprint, dan de instanties.

1. ~~**Handwerk:** het leestoken. De App via een org-owner (samen met het verzoek voor de audit-app), of eerst een fine-grained PAT. Waarde of sleutel in 1Password.~~ Vervallen: `CUSTOM_GITHUB_TOKEN` kan het al (14 december 2026).
2. ~~**v2:** het leestoken in `ci.yml`, `ci-images.yml` en `cd-swarm.yml`, plus `setup-consumer` en de audit. Met tests, en bewezen in een voorbeeldrepo met een private git-source.~~ Vervallen: v2 geeft `CUSTOM_GITHUB_TOKEN` al door aan `setup-python` en de Docker-build.
3. **Blueprint (Sam):**
   - klaar: `sync.py` met token (`template-drift.yml` geeft `CUSTOM_GITHUB_TOKEN` mee via `url.insteadOf`, `v0.8.1`), Key Vault-inputs uit `cd.yml` (`v0.8.0`)
   - de MANIFEST met `review .github/**` (deel 3)
   - de v2-workflows als startpunt (deel 3)
   - `blueprint-release.yml` met een draft (deel 6)
   - `check:specs` en `check:template` als scripts (deel 4)
   - daarna een nieuwe tag
4. **bnext:**
   - klaar: sync naar `v0.8.3`; rulesets op `develop`, `main` en de tags (15 december 2026)
   - sync naar de nieuwe tag
   - v2 in de eigen `.github/`: `/pursuit-workflows` zet de repo over; `ci.yml` en `cd.yml` van de blueprint als startpunt; Dependabot met `target-branch: develop`
   - `consumer:setup --apply`; secrets en variabelen naar de environments
   - eerste release door een senior
5. **schotpoort:** eerst de drift opruimen (`icon.svg`, `template-drift.yml`), dan dezelfde stappen als bnext. De Postgres-instellingen van `backend-ci.yml` gaan naar `ci.yml`.
6. **integrators:** eerst `VERSION` rechtzetten (deel 2), sync met `--force`, dan dezelfde stappen als bnext. De environment-keuze in `cd.yml` verdwijnt.
7. **gp-groot:** ~~pas na de merge van `port-to-blueprint`~~ is nu een instantie op `v0.7.0`. Sync met `--force`, `NPM_TOKEN` wordt `CUSTOM_GITHUB_TOKEN`, dan dezelfde stappen als bnext.
8. **sluyter:** `CUSTOM_GITHUB_TOKEN` in plaats van de eigen PAT, `release.yml` op `@v2`, plus `check-pr.yml` en `ci.yml`. Of via Azure Artifacts, als dat [voorstel](voorstel-azure-artifacts.md) wordt gekozen; de blueprint-clone heeft `CUSTOM_GITHUB_TOKEN` dan nog steeds nodig.

Reken op rode CI bij de eerste run van bnext, integrators en gp-groot: in v2 draaien `ruff` en `pytest` echt, en daar draaiden ze nooit. In schotpoort draaien ze al.

## Te beslissen

1. ~~Het leestoken: een GitHub App (aanbevolen) of een fine-grained PAT? Wie maakt hem aan?~~ Besloten (Bas, 14 december 2026): geen tweede token, voorlopig `CUSTOM_GITHUB_TOKEN`. Een token die alleen leest staat [open](beslissingen.md#open).
2. ~~De naam van het secret, of van de twee App-secrets.~~ Vervallen: `CUSTOM_GITHUB_TOKEN`.
3. ~~`CODEOWNERS` als `review` in het MANIFEST?~~ Vervallen: geen CODEOWNERS (Task 32).
4. Spec- en drift-check als scripts onder `run-ci / pipeline`, of drift als tweede verplichte check?
5. integrators: op welke blueprint-tag staan de template-bestanden echt?
6. web-essentials-py: git-source met `CUSTOM_GITHUB_TOKEN` (optie A van [Task 22e](implementatieplan.md#task-22e-web-essentials-py-op-v2-python-pakket)) of Azure Artifacts (optie C)?
7. `.github/**` van de instantie (`review`) of van de blueprint (`sync`)? Voorstel: `review` (deel 3). Een besluit voor Bas en Sam: de blueprint is van Sam.
8. De blueprint releaset via een draft die een senior publiceert, in plaats van een tag van de `GITHUB_TOKEN` (deel 6)?
9. bnext: staging op `develop`? `consumer:setup` maakt `staging` aan zodra `develop` bestaat. Een deploy daarheen vraagt een staging-VM.
10. integrators: mag de environment-keuze bij een handmatige start weg? In v2 deployt een handmatige start de nieuwste release naar productie.

## Bronnen

- [automations-blueprint: `docs/template.md`](https://github.com/Pursuit-Amsterdam/automations-blueprint/blob/main/docs/template.md): template tegenover instantie, sync, drift, codemods, de release van de blueprint
- [automations-blueprint: `template/MANIFEST`](https://github.com/Pursuit-Amsterdam/automations-blueprint/blob/main/template/MANIFEST) en [`template/sync.py`](https://github.com/Pursuit-Amsterdam/automations-blueprint/blob/main/template/sync.py)
- [automations-blueprint: `template-drift.yml`](https://github.com/Pursuit-Amsterdam/automations-blueprint/blob/main/.github/workflows/template-drift.yml), [`spec-check.yml`](https://github.com/Pursuit-Amsterdam/automations-blueprint/blob/main/.github/workflows/spec-check.yml) en [`blueprint-release.yml`](https://github.com/Pursuit-Amsterdam/automations-blueprint/blob/main/.github/workflows/blueprint-release.yml)
- [`release-draft.yml`](../../.github/workflows/release-draft.yml) in deze repo: een draft maakt geen tag
- [GitHub: een event van de `GITHUB_TOKEN` start geen nieuwe workflow-run](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow#triggering-a-workflow-from-a-workflow)
- [GitHub: Packages werkt alleen met een klassieke PAT](https://docs.github.com/en/packages/learn-github-packages/about-permissions-for-github-packages#about-scopes-and-permissions-for-package-registries)
- [`actions/create-github-app-token`](https://github.com/actions/create-github-app-token)

---

[← Implementatieplan](implementatieplan.md) · [Voortgang](voortgang.md)
