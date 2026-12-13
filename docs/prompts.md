# Werken met agents

Open de hele repository. Start Codex of Hermes in de projectroot. Cursor krijgt ook een vaste regel uit .cursor/rules/mobile-rpg.mdc. Gebruik de startprompt als een agent projectinstructies niet automatisch vindt.

Na `pnpm install --frozen-lockfile` en `pnpm skills:setup` zijn 40 skills lokaal beschikbaar. De drie eigen skills staan in de repository. De overige 37 komen uit de vastgezette Phaser-, PXL-, PixelFX-, Pixelcore- en Ultracite-versies. Agents kunnen de SKILL.md-bestanden rechtstreeks openen. Er zijn geen globale installs of MCP-sleutels nodig.

Hermes kan ook [externe skillmappen](https://hermes-agent.nousresearch.com/docs/user-guide/features/skills) scannen. Voeg alleen indien gewenst het absolute pad naar .agents/skills toe aan skills.external_dirs in je eigen Hermes-profiel. Houd de bestaande lijst intact. Dit is optioneel en maakt die skills breder zichtbaar. Rechtstreeks lezen vanuit de projectmap houdt ze projectspecifiek.

## Startprompt

> Read AGENTS.md and docs/architecture.md. Keep all game content in English, even when the prompt is in Dutch. Check git status and open only the relevant .agents/skills/<name>/SKILL.md files. My goal is [goal]. Acceptance criteria include [visible behavior] and [failure case]. Briefly describe which components own the change. Implement the smallest playable step, test it and report exact results. Preserve other work and use local tools only. Do not commit, push or deploy.

## Regressietest voor springen

> Gebruik rpg-feature en rpg-network. Controleer springen met de touchknop en spatie. De server bepaalt zwaartekracht, grondcontact en hoogte. Laat een tweede speler de volledige sprong zien. Een tweede sprong in de lucht en vervalste hoogtes mogen niets veranderen. Test twee clients, een late join en het loslaten van de knop. Behoud de horizontale besturing. Controleer beide schermstanden.

## Nieuwe pixelart

> Lees rpg-art-direction en pxl-pixel-art. Ontwerp drie originele 16×16 bosplanten voor Moonmeadow. Gebruik een gedeeld palet, een transparante achtergrond en een vast grondpunt. Laat de varianten naast de scout zien. Bewaar de PXL-bronnen onder art en maak de PNG's reproduceerbaar met pnpm generate:assets. Controleer op ware grootte en toon de preview. Geen externe modellen of API's.

## Effect toevoegen

> Gebruik rpg-art-direction en pixelfx. Ontwerp een korte, rustige reeks gouden lichtpuntjes bij het verschijnen van een speler. Bewaar bron, atlas, timing en pivot. Speel het effect per nieuw personage één keer af. Controleer dat een nieuwe state-patch het effect niet opnieuw start en dat een vertrekkende speler geen objecten achterlaat.

## Wereld en content

> Ontwerp één kleine, door een seed reproduceerbare boszone met 16×16 tegels. Leg vast wat de server moet weten voor botsingen en wat de client zelfstandig tekent. Bewijs dat twee clients dezelfde grond zien en dat decoratie geen botsingen verandert. Houd de huidige proefruimte bereikbaar. Geen database of nieuwe service zonder overleg.

## Onderzoek en review

> Doe een read-only review van [wijziging]. Volg een actie van touch tot server en terug naar de andere client. Controleer ongeldige invoer, dubbele beloningen, vertraging, disconnects, protocolcompatibiliteit, geheugengebruik en ontbrekende tests. Geef concrete bevindingen met bestand, regel, impact en reproductie. Scheid gemeten problemen van vermoedens.

## Overdracht

> Vat het werk samen voor de volgende agent. Noem doel, gewijzigd gedrag, relevante bestanden, gebruikte commando's, geverifieerde uitkomsten, open risico's en de eerstvolgende toetsbare stap. Laat secrets, interne logs en irrelevante context weg.
