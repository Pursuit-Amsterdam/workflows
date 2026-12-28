# Doorlichten

De repo staat op v2. Vraag per eigen onderdeel: kan v2 dit inmiddels, en heeft een ander project hetzelfde? Lees eerst `SKILL.md`. Tot en met stap 3 is het leeswerk: je wijzigt niets, en je bouwt nog geen prototype. Het bewijs komt in stap 4.

## 1. Verzamel

In `$WF`:

```bash
pnpm consumer:inventory -- <repo>   # eigen jobs en deploybestanden, en of een job een verplichte check is
pnpm consumer:inventory > alle.txt  # alle repo's, ongeveer een halve minuut: wie heeft hetzelfde?
pnpm consumer:audit -- <repo>       # alleen als admin: afwijkingen van de standaard
```

- **Zoek daarna in `alle.txt`.** Een ronde over alle repo's kost ruim een tiende van je uurlimiet bij GitHub, dus draai hem één keer.
- **`could not be read` onderaan?** Dan klopt het aantal repo's niet. Meestal is het de uurlimiet van GitHub: draai het later opnieuw, en gebruik het getal tot die tijd niet.
- **Zegt de audit `on v1`, maar roept de repo alleen losse actions aan op `@main`?** Dan is er niets over te zetten: `setup-node-pnpm`, `run-docker-build-push` en `setup-version` zijn in v2 gelijk en mogen zo blijven.

Lees ook de handmatige stappen in README en runbooks. `consumer:inventory` herkent bestanden op hun pad; zoek zelf naar wat er nog meer deployt of bewaakt.

## 2. Beoordeel elk onderdeel op wat het doet, niet op de naam

Elke regel `job` en elke regel `file` uit `consumer:inventory` krijgt één rij en precies één uitkomst:

| Uitkomst | Wanneer | Actie |
| --- | --- | --- |
| **Vervangen** | v2 kan dit al. Ook als de stappen een script in `checks` kunnen worden: `$WF/.github/workflows/ci.yml` start de database en Redis, andere containers mag het script zelf starten | eigen PR in het project, zie stap 4 |
| **Kandidaat voor v2** | CI/CD, niet in v2, nodig in 2 of meer repo's | melden, een senior beslist en bouwt; het project houdt zijn job |
| **Laten staan** | alleen hier nodig, of v2 mist er iets voor | voor een job één regel erboven: `# Own job, not in workflows v2: <reason> (<yyyy-mm>)` |
| **Kandidaat voor een gedeeld image of pakket** | geen CI/CD maar een dienst die draait (zoals een back-up), in 2 of meer repo's | melden; hoort niet in v2 |

- Staat dat commentaar er al? Vraag alleen of de reden nog klopt.
- Noem het aantal repo's dat hetzelfde heeft, uit `consumer:inventory`. Zonder dat getal is het geen kandidaat.
- Staat hetzelfde twee keer in deze repo (per environment een job), zeg dan bij de uitkomst dat het er één kan worden.

## 3. Doe verslag

De tabel voor "Gedaan of voorstel":

| Onderdeel | Wat het controleert of doet | Uitkomst | Waarom, met de v2-input of het aantal repo's | Verplichte check? |
| --- | --- | --- | --- | --- |

Daaronder:

- **Niet verplicht:** elke eigen job die bij een PR draait en geen verplichte check is, met de vraag of dat klopt. Zo'n job kan rood staan terwijl de PR mergt.
- **Kandidaten:** per stuk de functie, de repo's en het principe uit `$WF/docs/v2/principes.md`. Ook op het Asana-ticket, als dat er is.

Vraag daarna wat er vervangen mag worden.

## 4. Vervang met bewijs, na een "ja"

In een eigen PR (`feature/workflows-v2-<jjjj-mm>`), nooit in een onderhouds-PR: anders is bij rood niet te zien wat de oorzaak is.

De PR-tekst heeft een tabel: elke controle uit de oude job, en welke stap in v2 hem nu doet. Ontbreekt er één, dan blijft de job.

| Soort job | Het bewijs |
| --- | --- |
| CI | de run van de PR zelf |
| CD, met `develop` | na de merge naar `develop` een handmatige start vanaf `develop` naar staging. Pas met die groene run gaat dezelfde wijziging via `hotfix/*` naar `main`. Mislukt hij, dan een revert op `develop`. |
| CD, alleen productie | de eerstvolgende release. Zeg dat in de PR en houd het punt open op het ticket. |

Verplichte checks:

- Vervalt er een verplichte check, of krijgt hij een andere naam? Zie `$WF/docs/v2/naslag/uitrol-in-detail.md#job-ids`.
- Een eigen job die zichzelf met `if:` overslaat, mag verplicht zijn: overgeslagen telt als geslaagd. Roept die job een gedeelde workflow aan, dan niet: de geneste check (`<job> / pipeline`) komt dan nooit.
