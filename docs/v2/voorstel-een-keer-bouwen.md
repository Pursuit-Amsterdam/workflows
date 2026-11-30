# Voorstel: één keer bouwen voor CI en CD

> Status: **notitie, niet uitgevoerd** (30 november 2026). Bas beslist of het door moet.

Nu bouwt elke omgeving zijn eigen image: `ci-images` op de PR (alleen laden, niet pushen), `cd-swarm` opnieuw per environment. Het idee: CI bouwt één keer, pusht met de SHA als tag, en CD hertagt dat image alleen. Aanleiding: trage CI in gp-container-tracking-webapp (zie het Asana-ticket "CI versnellen").

## Wat het oplevert

- Minder bouwminuten in CD: geen tweede build per environment.
- Wat getest is, is wat live gaat: dezelfde digest.

## Waarom het nu bewust anders is

- **Build-args per environment.** Een image met `build-args: public` krijgt de platte 1Password-velden van zijn environment mee (bijvoorbeeld `NEXT_PUBLIC_*`), en die zitten na de build vast in het image. Eén image voor alle omgevingen kan alleen als de app die waarden pas bij het starten leest.
- **Een PR-build is niet de commit die landt.** `ci-images` bouwt `refs/pull/<n>/merge`. Na de merge staat er een andere commit op `develop`. CI moet dan ook op de push naar `develop` bouwen en pushen, en CD moet op precies dat image wachten.
- **CI zou moeten kunnen pushen.** `ci-images` draait nu met `contents: read` en zonder secrets. Pushen vraagt `packages: write` op elke PR, ook van Dependabot (die krijgt geen schrijftoken), en een opruimbeleid voor de images van elke PR in GHCR.
- **De winst is kleiner dan hij lijkt.** `cd-swarm` bouwt met een gha-cache per image (`scope=<image>`). De cache van een PR ziet CD niet (GitHub scheidt caches per ref), maar die van de vorige deploy wel. Alleen de lagen die sinds de vorige deploy veranderd zijn, worden opnieuw gebouwd.

## Advies

Niet nu. Eerst meten hoe lang de build in `cd-swarm` duurt na een groene CI. Is dat meer dan een paar minuten, dan is de eerste stap een build bij de push naar `develop` die CD hergebruikt, alleen voor images zonder `build-args: public`.

De traagheid in gp-container-tracking-webapp zit in `web-e2e` (11–15 minuten), niet in de images; daarvoor is de action `changed-paths` (PR #170) de eerste stap.
