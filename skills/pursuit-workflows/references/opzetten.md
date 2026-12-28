# Opzetten

Een repo zonder aanroep van v2. Lees eerst `SKILL.md`.

1. **Stel vast wat het project is:** runtimes, database, en waar het draait. Vraag alleen wat de repo niet zegt.
2. **Kijk wat er al is.** `consumer:inventory` zegt over zo'n repo alleen "calls nothing", dus lees `.github/workflows` zelf.
   - Maak een tabel met elke bestaande controle en elke deploy, en wat die in v2 wordt: een naam in `checks`, een input, of een eigen job.
   - Een oud bestand gaat pas weg als elke controle eruit een plek heeft. Wat v2 niet kan, blijft een eigen job, met de regel commentaar uit `$WF/skills/pursuit-workflows/references/doorlichten.md`.
   - Deployt er al iets buiten GitHub Actions om, zoals de Git-koppeling van Vercel? Meld het: naast `cd.yml` zijn dat twee deploys.
3. **Kies het voorbeeld:**

   | Project | Begin met |
   | --- | --- |
   | Next.js op Vercel, nog geen code | een nieuwe repo vanaf `template-nextjs-vercel` |
   | Bestaande Next.js-app op Vercel | de drie bestanden in `$WF/README.md`, kop "De drie bestanden" |
   | Python, Swarm, Supabase, monorepo | `$WF/docs/v2/naslag/migratievoorbeelden.md` |
   | Pakket of statische site | `$WF/.github/workflows/cd-packages.yml` of `$WF/.github/workflows/cd-pages.yml` |
   | v2 kent het doel niet (PHP-hosting, Azure App Service) | alleen `ci.yml` en `check-pr.yml`; CD blijft eigen en is een kandidaat, zie `$WF/skills/pursuit-workflows/references/doorlichten.md` |

   Pas het voorbeeld aan:
   - `use-custom-token: true` alleen met een `@pursuit-amsterdam`-pakket, en dan in CI én CD;
   - zonder `develop`: `develop` uit `ci.yml`, geen `workflow_run`, en `branch-targets: ""`;
   - `health-path` op een Vercel-project met Deployment Protection vraagt `VERCEL_AUTOMATION_BYPASS_SECRET`.
4. **Kies de checks.** Elke naam in `checks` is een script uit `package.json`. Draai ze eerst in een schone kloon met `pnpm install --frozen-lockfile`: een check die alleen slaagt door bestanden die lokaal al gegenereerd waren, faalt in CI. Een check die de repo niet heeft, komt er niet in; noem hem in het verslag.
5. **Vul de repo aan** volgens `$WF/docs/v2/naslag/standaardinrichting.md`, rijen "Scripts en versies", "Dependabot" en "Base images".
6. **Lever het in.** CD leest `cd.yml` van de default branch, dus:
   - met `develop`: een `hotfix/*`-PR naar `main` en een `feature/*`-PR naar `develop`, met dezelfde workflowbestanden. Zet de volgorde in beide PR's: eerst `main`, kort daarna `develop`. Ertussen deployt een merge naar `develop` niets.
   - zonder `develop`: één PR naar `main`.
7. **Na de merge:** `pnpm consumer:setup -- <repo>` als dry run, dan de secrets en variabelen.
8. **Klaar** als `pnpm consumer:audit -- <repo>` alleen nog dit meldt: waarden die een mens zet, open Dependabot-alerts, en directe admins (voor een senior).
