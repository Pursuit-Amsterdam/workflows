# Opzetten

Een repo zonder aanroep van v2. Lees eerst `SKILL.md`.

1. **Stel vast wat het project is:** runtimes, database, en waar het draait. Vraag alleen wat de repo niet zegt.
2. **Kies het voorbeeld:**

   | Project | Begin met |
   | --- | --- |
   | Next.js op Vercel, nog geen code | een nieuwe repo vanaf `template-nextjs-vercel` |
   | Bestaande Next.js-app op Vercel | de drie bestanden in `$WF/README.md`, kop "De drie bestanden" |
   | Python, Swarm, Supabase, monorepo | `$WF/docs/v2/naslag/migratievoorbeelden.md` |
   | Pakket of statische site | `$WF/.github/workflows/cd-packages.yml` of `$WF/.github/workflows/cd-pages.yml` |
   | v2 kent het doel niet (PHP-hosting, Azure App Service) | alleen `ci.yml` en `check-pr.yml`; CD blijft eigen en is een kandidaat, zie `$WF/skills/pursuit-workflows/references/doorlichten.md` |

3. **Kies de checks.** Elke naam in `checks` is een script uit `package.json`. Draai ze eerst in een schone kloon met `pnpm install --frozen-lockfile`: een check die alleen slaagt door bestanden die lokaal al gegenereerd waren, faalt in CI. Een check die de repo niet heeft, komt er niet in; noem hem in het verslag.
4. **Vul de repo aan** volgens de rijen "Scripts en versies", "Dependabot" en "Base images" van `$WF/docs/v2/naslag/standaardinrichting.md`.
5. **Lever het in.** CD leest `cd.yml` van de default branch, dus:
   - met `develop`: een `feature/*`-PR naar `develop`, en dezelfde workflowbestanden met een `hotfix/*`-PR naar `main`;
   - zonder `develop`: één PR naar `main`.
6. **Na de merge:** `pnpm consumer:setup -- <repo>` als dry run, dan de secrets en variabelen.
7. **Klaar** als `pnpm consumer:audit -- <repo>` alleen nog dit meldt: waarden die een mens zet, open Dependabot-alerts, en directe admins (voor een senior).
