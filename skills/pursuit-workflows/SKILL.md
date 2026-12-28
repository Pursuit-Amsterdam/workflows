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
for b in main develop; do git grep -nE 'Pursuit-Amsterdam/workflows/[^ ]+@' "origin/$b" -- .github; done
```

Zonder remote: `HEAD` in plaats van `origin/$b`.

| Gevonden, op een van beide branches | Stand | Lees alleen |
| --- | --- | --- |
| Geen aanroep | **opzetten** | `$WF/skills/pursuit-workflows/references/opzetten.md` |
| Een `.github/workflows/….yml@main` | **overzetten** | `$WF/skills/pursuit-workflows/references/overzetten.md` |
| Alleen `@v2`, of alleen losse actions op `@main` | **doorlichten** | `$WF/skills/pursuit-workflows/references/doorlichten.md` |

- Staat er bovenaan een workflow `# Stays on v1: <reason> (<yyyy-mm>)`? Vraag alleen of die reden nog klopt.
- Is de vraag wat er *kan*, of kom je uit `kwartaalonderhoud`? Dan wijzig je niets. Bij **opzetten** en **overzetten** meld je dan alleen de stand: dat is een eigen taak.

## 4. Controleer je aanroepen

`actionlint` kent de inputs van v2 pas als de aanroep lokaal is. Dit vindt een input die niet bestaat, een verplichte die ontbreekt en een fout type:

```bash
CHECK="$(mktemp -d)" && cp -R "$WF/.github" "$CHECK/" && git -C "$CHECK" init -q
for f in .github/workflows/*.yml; do
  sed 's#Pursuit-Amsterdam/workflows/\(.*\)@v2#./\1#' "$f" > "$CHECK/.github/workflows/caller-$(basename "$f")"
done
(cd "$CHECK" && actionlint -shellcheck= .github/workflows/caller-*.yml)
```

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
