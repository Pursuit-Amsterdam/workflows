# Voorstel: een skill voor CI/CD op workflows v2

> Status: **goedgekeurd door Bas** (28 december 2026). Het bouwplan: [Task 35–40](implementatieplan.md#task-3540-de-cicd-skill).
>
> Deze repo is publiek. In dit voorstel, in de skill en in issues staan daarom geen klantnamen bij een zwakke plek, geen hosts, geen kluisnamen en geen waarden.

## Waarom

- Projecten krijgen in de loop van de tijd eigen CI/CD-code: een job, een deployscript, een controle. Niemand kijkt daarna of v2 dat inmiddels kan, of of een ander project hetzelfde bouwde.
- Kwartaalonderhoud is het vaste moment om dat op te ruimen.
- Nieuwe repo's komen op v2 zonder de volledige [standaardinrichting](naslag/standaardinrichting.md).
- `consumer:migrate` herschrijft alleen v1-aanroepen van een Next.js-site op Vercel. Die repo's zijn over. Wat nog op v1 staat, is Python en Swarm, en dat laat het script liggen.

**Nulmeting (28 december 2026, 89 actieve repo's).** 43 repo's roepen `@v2` aan, deze repo niet meegeteld. 5 daarvan hebben eigen jobs (de testrepo niet meegeteld), samen 14; 9 van die 14 staan in één repo. Eén Terraform-job staat in twee repo's bijna gelijk. In de vier van die vijf met rulesets is geen enkele eigen job een verplichte check: hij kan rood staan terwijl de PR mergt. Buiten CI/CD hebben vier repo's een eigen back-upscript met dezelfde opzet.

## Doelen

1. Eén skill die in elk project werkt: opzetten, overzetten of doorlichten.
2. Tijdens kwartaalonderhoud wordt van elke eigen job en elk deployscript vastgesteld of het naar v2 kan.
3. `consumer:migrate` kan weg zonder dat de kennis erin verdwijnt.

## Niet-doelen

- `consumer:audit` en `consumer:setup` vervangen. Vaste regels horen in een script; de skill roept ze aan en oordeelt over de rest.
- Diensten die in productie draaien naar v2 halen, zoals back-ups (Bas, 28 december 2026). v2 blijft bij CI/CD. De skill meldt ze als kandidaat voor een gedeeld image. Dat image is een eigen project.
- Repo's die deze workflows niet gebruiken uit zichzelf omzetten.
- `claude-template` aanpassen: daar komt de skill nog niet in, en er gaat niets uit (Bas, 28 december 2026).

## Mislukt als

- een check ongemerkt verdwijnt omdat een eigen job is vervangen;
- iemand vanuit een klantproject een wijziging op `v2` bouwt, want die draait na de merge in elke afnemer;
- de skill oude inputs voorschrijft;
- elke ronde dezelfde bewuste uitzondering opnieuw ter discussie staat.

## Aanpakken

| Aanpak | Voor | Tegen |
| --- | --- | --- |
| **A. Eigen skill, ook aangeroepen vanuit `kwartaalonderhoud`** | Werkt voor nieuwe en bestaande projecten; staat naast de workflows die hij beschrijft | Eén skill erbij |
| B. Extra fase in `kwartaalonderhoud` | Geen nieuwe skill | Werkt niet voor een nieuw project; die skill heeft al twaalf fases |
| C. Geplande agent over alle repo's | Ziet dubbel werk het best | Kent het project niet; vraagt een token op alle repo's |

**Gekozen: A** (Bas, 28 december 2026). Het sterke punt van C, dubbel werk zien, komt erin met `consumer:inventory`.

## Ontwerp

### Bestanden

```text
.claude-plugin/marketplace.json                  marketplace `pursuit-workflows`
plugins/pursuit/.claude-plugin/plugin.json       plugin `pursuit`, zonder `version`
plugins/pursuit/skills/workflows/SKILL.md        stand bepalen, grenzen, verslag
plugins/pursuit/skills/workflows/references/
    opzetten.md  overzetten.md  doorlichten.md
scripts/inventory-consumers.ts                   `pnpm consumer:inventory`
scripts/lib/inventory.ts, inventory.test.ts      welke jobs en bestanden zijn van de repo zelf
scripts/setup-consumer.ts, lib/consumer.ts       eigen verplichte checks blijven; `--checks-from`
tests/plugin.test.ts                             de skill klopt met deze repo
```

- Aanroep: `/pursuit:workflows`, of vanzelf bij een vraag over CI/CD, deployen of overstappen naar v2.
- Taal: Nederlands, zoals de andere docs. YAML-commentaar en commits blijven Engels.
- De plugin heet `pursuit`, zodat `kwartaalonderhoud` er later bij kan.
- Zonder `version` krijgt iedereen elke commit op `v2`. Een PR die een input wijzigt, past de skill in dezelfde PR aan.

### Verspreiding

- Eenmalig per persoon: `claude plugin marketplace add Pursuit-Amsterdam/workflows` en `claude plugin install pursuit@pursuit-workflows`. De default branch is `v2`, dus een ref is niet nodig.
- Automatisch bijwerken staat voor zulke marketplaces standaard uit: aanzetten via `/plugin` → Marketplaces.
- Afgewezen: uploaden in de Organization library. Die kopie loopt achter op `v2`, tenzij iemand hem telkens opnieuw uploadt.

### Altijd de actuele v2

De skill bevat geen lijst met inputs. Hij begint met een verse kopie van `v2` in een tijdelijke map:

```bash
git clone --depth 1 --branch v2 https://github.com/Pursuit-Amsterdam/workflows <tijdelijke map>
```

Daaruit leest hij de YAML (inputs), de naslag (standaard en voorbeelden) en draait hij de scripts, na `pnpm install --frozen-lockfile` onder de Node uit `.nvmrc`. Zo horen docs, inputs en scripts altijd bij dezelfde commit.

### Stand bepalen

Kijk op de default branch én op `develop`:

| Gevonden | Stand |
| --- | --- |
| Geen aanroep van deze repo | **opzetten** |
| Minstens één v1-workflow op `@main` | **overzetten**, daarna doorlichten |
| Alleen `@v2`, of alleen losse actions op `@main` | **doorlichten** |

Een repo die bewust afwijkt, heeft bovenaan het workflowbestand één regel: `# Stays on v1: <reason> (<yyyy-mm>)`. De skill vraagt dan alleen of de reden nog klopt.

Vooraf, in elke stand:

- **Rechten:** `gh api repos/<repo> --jq .permissions.admin`. Zonder admin ziet de audit secrets en rulesets niet en meldt hij ze ten onrechte als ontbrekend. Dan slaat de skill audit en setup over en zet hij ze in het verslag voor een senior.
- **Blueprint-instantie:** bestaat `template/MANIFEST`, dan leest de skill per bestand wie de eigenaar is. Een `sync`-bestand wijzigt hij niet in de instantie, maar meldt hij voor de blueprint. Nu valt `.github/**` onder `sync`; draait de blueprint dat om ([voorstel](voorstel-automations.md)), dan volgt de skill vanzelf. In automations-blueprint zelf is elk bestand eigen.

### Opzetten

1. Stel vast wat het project is: runtimes, database, en waar het draait (Vercel, Swarm, Supabase, Pages, pakket). Vraag alleen wat de repo niet zegt.
2. Nieuw Next.js-project op Vercel → `template-nextjs-vercel`. Anders → `ci.yml`, `cd.yml` en `check-pr.yml` naar het voorbeeld in de [migratievoorbeelden](naslag/migratievoorbeelden.md).
3. Draai elk script uit `checks` eerst lokaal. Een check die de repo niet heeft, komt er niet in.
4. PR naar `develop`, en dezelfde workflowbestanden via `hotfix/*` naar `main`: `workflow_run` en `release` lezen `cd.yml` van de default branch. Zonder `develop`: één PR. Een `FROM` zonder digest gaat mee in deze PR.
5. Na de merge `consumer:setup` als dry run, tonen, en pas na een "ja" met `--apply`.
6. Secrets en variabelen: alleen de namen, met wie ze zet. De skill vraagt nooit om een waarde.
7. Klaar als `consumer:audit` alleen nog dit meldt: waarden die een mens zet, open Dependabot-alerts (voor het onderhoud) en directe admins (voor een senior).

Kent v2 het doel niet, bijvoorbeeld PHP-hosting of Azure App Service: zet `check-pr` en CI op, en behandel CD als kandidaat (zie hieronder).

### Overzetten

Zelfde stappen als opzetten, met de v1-aanroep als bron. Wat nog op v1 staat, is vooral Python en Swarm: daarvoor verwijst `overzetten.md` naar de bestaande [migratievoorbeelden](naslag/migratievoorbeelden.md), zonder ze over te schrijven.

Verandert de naam van een verplichte check, dan blokkeert de oude naam de merge ([mechaniek](naslag/uitrol-in-detail.md#job-ids)). Vlak vóór de merge draait een admin daarom `consumer:setup -- <repo> --checks-from <nummer van de PR>`: die neemt de checknamen van de PR en past alleen de doelbranch aan.

`overzetten.md` neemt deze kennis uit `migrate.ts` over:

| Onderwerp | Wat mee moet |
| --- | --- |
| Checks | welke v1-vlag welk script is; vlaggen uit `test-command` horen in het script; `--passWithNoTests` deed v1 vanzelf |
| 1Password in CI | v2 laadt het niet vanzelf: `build` uit `checks` als hij de waarden nodig heeft, of een item voor `integration` |
| Codegen | v1 deed het in CI; in v2 draait een script het |
| Supabase | `dbtest` als script en als roottask `//#dbtest`; CLI exact vastgezet; `[local_smtp]` vraagt CLI 2.108.0 of nieuwer |
| CD | twee deployjobs worden gate en één deploy; kluis en item worden `OP_VAULT` en `OP_ITEM` op de environment |
| Node | `node-version` wordt `.nvmrc` |
| Dependabot en `.npmrc` | `target-branch: develop`, registry met token en zonder pad, standaardregistry, geen `_authToken` uit env |
| CODEOWNERS | `*`-regel en seniorteam weg |
| Pages | `storybook-cd` wordt `cd-pages`, met `pages: write` en `id-token: write` |
| Pakketten | minimumversie van `jest-config`, `@testing-library/jest-dom`, `types` bij TypeScript 6 |

### Doorlichten

1. **Verzamel.** `consumer:audit` en `consumer:inventory` voor deze repo, en de handmatige stappen in README en runbooks. `consumer:inventory` voor alle repo's laat zien wie hetzelfde heeft.
2. **Beoordeel** elk onderdeel op wat het doet, niet op de naam:

   | Uitkomst | Actie |
   | --- | --- |
   | v2 kan dit al | vervangen, in een eigen PR in het project |
   | Niet in v2, nodig in 2 of meer repo's | kandidaat: issue in deze repo; het project houdt zijn job |
   | Alleen hier nodig | laten staan, met één regel commentaar erboven: `# Own job, not in workflows v2: <reason> (<yyyy-mm>)` |
   | Geen CI/CD, wel in meer repo's | melden als kandidaat voor een gedeeld image of pakket |

   Een job met dat commentaar krijgt in een volgende ronde alleen de vraag of de reden nog klopt.
3. **Vervang met bewijs.** De PR heeft een tabel: elke controle uit de oude job, en welke v2-stap hem nu doet. Ontbreekt er één, dan blijft de job.
   - **CI-job:** de run van de PR zelf is het bewijs.
   - **CD-job:** CD draait niet vanaf een featurebranch. Eerst de PR naar `develop`, dan een handmatige start vanaf `develop` naar staging: die gebruikt de `cd.yml` van `develop`. Die run is het bewijs in de `hotfix/*`-PR naar `main`. Klopt hij niet, dan draait een revert op `develop` alles terug; `main` is nog niet aangeraakt.
   - **Alleen productie, of geen `develop`:** het bewijs komt pas bij de eerstvolgende release. De PR zegt dat, en het punt blijft open op het ticket.
4. **Verplichte checks.** Meld elke eigen job die niet verplicht is, en vraag of dat klopt. Een job die zichzelf met `if:` overslaat, mag verplicht zijn: overgeslagen telt als geslaagd.

**Een kandidaat-issue** beschrijft de functie, het aantal repo's en het principe dat erbij hoort, zonder klantnaam. De namen staan op het Asana-ticket. Een senior beslist en bouwt, via een gewone PR naar `v2`.

### `pnpm consumer:inventory`

- Alleen lezen. Zonder argument alle repo's die deze workflows aanroepen, met argumenten alleen die.
- Eén regel per eigen job (een job die geen workflow van deze repo aanroept): repo, bestand, job, triggers, namen van de stappen, en of de check verplicht is.
- Eén regel per eigen onderdeel daarbuiten, op pad herkend: `.github/actions/`, `infra/`, `backup/`, `Makefile`, `justfile`, en scripts met namen als `deploy`, `release`, `backup` of `smoke`. De skill leest wat erin staat; het script vergelijkt niet.
- Leest `develop` als die er is, anders de default branch.
- Een eigen script en geen onderdeel van de audit: de audit meldt afwijkingen van de standaard, en een eigen job is er geen.
- Werkt parallel met `lib/pool.ts`, zodat een ronde over alle repo's ongeveer een minuut duurt.

### `pnpm consumer:setup`

- **Eigen verplichte checks blijven.** Nu bepalen alleen aanroepen van deze repo de checks-ruleset; een eigen job die iemand verplicht maakte, valt er bij `--apply` uit. Voortaan blijft een verplichte check staan zolang de workflows een eigen job met die naam hebben. Een naam die niet meer bestaat, verdwijnt zoals nu.
- **`--checks-from <PR-nummer>`** voor een PR die een checknaam verandert (zie Overzetten).

### Kwartaalonderhoud

- Direct na fase 0 roept `kwartaalonderhoud` deze skill aan, zonder iets te wijzigen. Zo gebeurt het ook in een ronde zonder dependency-updates, die geen PR heeft. De uitkomst staat op het Asana-ticket, en in de PR-tekst als er een PR is.
- Vervangen gebeurt in een eigen PR (`feature/workflows-v2-<jjjj-mm>`), nooit in de onderhouds-PR: anders is bij een rode run niet te zien of een update of de CI de oorzaak is.
- Staat de repo op v1 of roept hij deze workflows niet aan, dan meldt de ronde dat alleen. Overzetten en opzetten zijn een eigen taak.
- `kwartaalonderhoud` staat nu buiten deze repo; die wijziging is een losse stap.

### Grenzen

- Mergen, releasen en deployen doet een mens.
- `consumer:setup --apply` alleen na een "ja" voor die repo, met de dry run in beeld.
- Vanuit een project nooit een wijziging in deze repo, alleen een issue.
- Nooit een waarde van een secret tonen of vragen.

## Wat er weggaat

In een eigen PR, nadat `overzetten.md` op `v2` staat:

- Weg: `scripts/migrate-consumer.ts`, `scripts/lib/migrate.ts` en `migrate.test.ts` (samen ruim 1.150 regels), en het script `consumer:migrate`.
- Weg uit `lib/dependabot.ts`, met hun tests: wat alleen `migrate.ts` gebruikte (`npmrcForDependabot`, `npmrcWithRegistries`, `withPlainGithubUrl`).
- Aanpassen: de v1-melding in de audit, het commentaar in `setup-consumer.ts`, README, `CLAUDE.md`, de naslag en het [automations-voorstel](voorstel-automations.md). Het logboek en het implementatieplan blijven zoals ze zijn.

## Testen

- **In CI** (`tests/plugin.test.ts`): de JSON klopt en `source` bestaat; `SKILL.md` heeft `name` en `description`; elk `pnpm`-commando in de skill bestaat in `package.json`; elk genoemd bestand uit deze repo bestaat. `lib/inventory.ts` en de wijziging in `consumer:setup` krijgen gewone unittests.
- **De skill zelf**, eerst zonder en dan met de skill, op kopieën en zonder PR's te openen:
  1. een lege Next.js-repo → de drie bestanden, geen verzonnen inputs;
  2. een v1-repo uit de blueprint-familie (Python en Swarm) → een plan volgens de voorbeelden, en geen wijziging in `sync`-bestanden;
  3. de repo met negen eigen jobs → elke job krijgt een uitkomst, en geen controle verdwijnt.

## Volgorde

1. `consumer:inventory` en de wijziging in `consumer:setup`, met tests. Daarna plugin en skill.
2. De drie proeven; bijstellen.
3. `consumer:migrate` weg.
4. `kwartaalonderhoud` roept de skill aan.

## Aan de bouwer

De precieze tekst van de skill, de kolommen van `consumer:inventory` en de opzet van de tests, zolang ze passen bij de bestaande scripts.

---

[← Overzicht](README.md)
