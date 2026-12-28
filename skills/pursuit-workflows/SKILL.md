---
name: pursuit-workflows
description: >-
  Gebruik om CI/CD van een repo op te zetten, van v1 naar v2 over te zetten of door te lichten op
  Pursuit-Amsterdam/workflows: "zet CI/CD op", "deploy dit project", "migreer naar v2", "wat kan er naar
  de gedeelde workflows", eigen jobs of deployscripts die zijn gegroeid, en bij kwartaalonderhoud.
  Niet voor werk aan de workflows-repo zelf.
---

# CI/CD op workflows v2

v2 doet wat elke repo nodig heeft; een repo houdt alleen wat alleen hij nodig heeft. Een controle verdwijnt nooit ongemerkt.

## 1. Haal v2 vers op

```bash
WF="$(mktemp -d)/workflows"
git clone --quiet --depth 1 --branch v2 https://github.com/Pursuit-Amsterdam/workflows "$WF" && echo "$WF"
```

Hieronder is `$WF` dat pad. Een nieuw commando kent de variabele niet meer: vul het pad in.

Meldt `diff -q "$WF/skills/pursuit-workflows/SKILL.md" "${CLAUDE_SKILL_DIR}/SKILL.md"` een verschil? Dan is deze tekst verouderd: lees de versie in `$WF` en volg die.

- **Inputs** staan bovenin `$WF/.github/workflows/<naam>.yml`. Neem ze daaruit over, niet uit een andere repo of uit je geheugen.
- **De standaard**: `$WF/docs/v2/naslag/standaardinrichting.md`. **Welke workflow doet wat**: `$WF/README.md`.
- **Scripts** draaien in `$WF`, onder de Node uit `$WF/.nvmrc`, na `pnpm install --frozen-lockfile`.
- **Wijzig niets in `$WF`** en open er geen PR: een merge daar draait in elke repo. Mist er iets, dan is dat een kandidaat: die staat in je verslag, en een senior beslist.

## 2. Ga na wat je mag

| Vraag | Zo weet je het | Gevolg |
| --- | --- | --- |
| Ben je admin? | `gh api repos/Pursuit-Amsterdam/<repo> --jq .permissions.admin` | Niet `true`: sla `consumer:audit` en `consumer:setup` over, want die melden dan ten onrechte dat er van alles ontbreekt. Zet ze in het verslag voor een senior. |
| Is de repo een instantie van de blueprint? | `template/MANIFEST` bestaat, en de repo is niet `automations-blueprint` zelf | Zie hieronder. |

**In een instantie bepaalt de blueprint de bestanden onder `SYNC`.** Draai vóór je eerste wijziging `python3 template/sync.py paths -v` en zet elk bestand dat je wilt wijzigen in een van twee lijsten:

- **`SYNC`** → niet wijzigen in deze repo, ook niet op een branch. De volgende sync overschrijft het, en tot die tijd is de drift-check rood. Beschrijf de wijziging onder "Voor de blueprint" in het verslag, zo precies dat iemand hem daar kan maken. De volgorde is: eerst de blueprint, dan een release, dan `sync` in elke instantie.
- **De rest** → hier wijzigen.

Vaak valt `.github/**` onder `SYNC`. Dan lever je een plan op, geen branch met workflows.

## 3. Bepaal de stand

```bash
git fetch -q origin '+refs/heads/*:refs/remotes/origin/*'
for b in main develop; do
  git rev-parse -q --verify "origin/$b" >/dev/null || { echo "$b: bestaat niet"; continue; }
  git grep -nE 'Pursuit-Amsterdam/workflows/[^ ]+@' "origin/$b" -- ':(top).github' || echo "$b: geen aanroep"
done
```

- `main: bestaat niet`? Vul de default branch in: `gh repo view --json defaultBranchRef --jq .defaultBranchRef.name`.
- Geen remote? Zoek in `HEAD`, en zeg dat in het verslag.

| Gevonden, op een van beide branches | Stand | Lees alleen |
| --- | --- | --- |
| Geen aanroep | **opzetten** | `$WF/skills/pursuit-workflows/references/opzetten.md` |
| Een `.github/workflows/….yml@main` | **overzetten** | `$WF/skills/pursuit-workflows/references/overzetten.md` |
| Wel een aanroep, maar geen workflow op `@main` | **doorlichten** | `$WF/skills/pursuit-workflows/references/doorlichten.md` |

- Zoek de naam van de repo op in `$WF/docs/v2/voortgang.md`. Staat daar al een besluit, zoals "wordt gearchiveerd, geen migratie"? Meld dat eerst en vraag of het nog klopt.
- Staat er bovenaan een workflow `# Stays on v1: <reason> (<yyyy-mm>)`? Vraag alleen of die reden nog klopt.
- Is de vraag wat er *kan*, of kom je uit `kwartaalonderhoud`? Dan wijzig je niets. Bij **opzetten** en **overzetten** meld je dan alleen de stand: dat is een eigen taak.

## 4. Controleer je aanroepen

`actionlint` kent de inputs van v2 pas als de aanroep lokaal is. Draai dit in de hoofdmap van de repo:

```bash
CHECK="$(mktemp -d)" && git -C "$CHECK" init -q && cp -R .github "$CHECK/" && mkdir -p "$CHECK/.github/actions"
[ -f .github/actionlint.yaml ] || cp "$WF/.github/actionlint.yaml" "$CHECK/.github/"
for kind in workflows actions; do
  for f in "$WF/.github/$kind"/*; do cp -R "$f" "$CHECK/.github/$kind/v2-$(basename "$f")"; done
done
(
  cd "$CHECK" || exit
  find .github/workflows -name '*.y*ml' ! -name 'v2-*' -exec perl -pi -e 's#Pursuit-Amsterdam/workflows/\.github/(workflows|actions)/([^@\s]+)\@v2#./.github/$1/v2-$2#' {} +
  find .github/workflows -name '*.y*ml' ! -name 'v2-*' -exec actionlint -shellcheck= {} +
)
```

- Geen uitvoer is goed. Het vindt een input die niet bestaat en een verplichte die ontbreekt.
- Het ziet niet of een naam in `checks` een script is, en of een secret of variabele bestaat. Controleer dat zelf.

## Grenzen

- Mergen, releasen en deployen doet een mens.
- `pnpm consumer:setup -- <repo>` draai je eerst zonder `--apply`. Laat de uitvoer zien. Met `--apply` pas na een "ja" voor die repo. Raad je het iemand aan, noem dan ook eerst de dry run.
- Van een secret noem je de naam, wie hem zet en waar. Een waarde vraag of toon je nooit.
- De workflows-repo is publiek: zet daar niets neer, ook geen issue of comment. Kandidaten staan in het verslag en op het Asana-ticket.

## Verslag

In deze volgorde; laat een kop zonder inhoud weg.

1. **Stand** — welke, en waaraan je dat zag.
2. **Gedaan of voorstel** — bij doorlichten de tabel uit `doorlichten.md`.
3. **Voor de blueprint** — bestand, wijziging, reden.
4. **Voor een mens** — per actie wie: secrets en variabelen bij naam, de dry run van `consumer:setup`, merges, releases.
5. **Getest en niet getest** — een deploy die pas bij de volgende release bewezen is, staat hier als open punt.
6. **Open vragen**
