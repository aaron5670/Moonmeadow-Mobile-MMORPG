# Moonfall — game design record

**Working title · 13 December 2026 · Decisions 1–23**

**Game language.** All player-facing content is in English, regardless of device language.

The initial interview is complete. See the [proposed first playable release](#mvp) for the next build target within The Moonmeadow Expedition.

Leave Moonmeadow because you saw something strange beyond the trees. Come home with a story, a new way to travel, or a discovery that changes what your neighbors can do tomorrow.

This is the design interview for an original, mobile-first, side-view pixel RPG MMO. The questions are paraphrased. Each **Decision** records the player's chosen direction and original option letter. **Proposals** preserve ideas from the discussion for later evaluation. Names, numerical values, priorities and example scenarios remain provisional.

**Playable today.** Moonmeadow supports multiplayer exploration, character customization, gathering, crafting, construction, wildlife and slime combat. Guests keep their inventory, equipment, XP and stat choices. Crystal Hollow is a shared underground expedition with Gloomwing, Shardback and Elder Bloom. Each guest can claim two unique equipment rewards. Mira, Bram and Elara offer a meadow survey and two dungeon quests. Their shops let players trade gathered goods for gold, buy potions, improve equipment and earn discounts through gifts. The trail leads west through Willowbrook to Lantern Walk and east to the dungeon gate. Players can start a personal homestead, grow carrots and pumpkins, pick seasonal fruit, decorate a yard, cook meals with temporary combat bonuses and sell produce in town. They can also raise hens and sheep, expand and furnish cottages, store supplies in private chests and explore friends’ public interiors. A private journal records progress and all three turn-ins earn a public star. The first classless progression path pairs swords and armor with Strength and Vitality upgrades. In Whispering Forest, players each rebuild their own bridge, earn Lumi’s trust, uncover a hidden Echo and call down a star. Defeating the Starwarden unlocks personal rewards at the impact site. See [the play guide](play-guide.md) for current balance and [architecture](architecture.md) for persistence and room boundaries.

## Find a decision

| Theme                   | Questions                                                               |
| ----------------------- | ----------------------------------------------------------------------- |
| World and progression   | [1. Premise](#q1) · [2. World](#q2) · [3. Progression](#q3)             |
| Risk and combat         | [4. Death](#q4) · [5. Combat](#q5) · [6. PvP](#q6)                      |
| Community and discovery | [7. Settlements](#q7) · [8. Economy](#q8) · [9. Secrets](#q9)           |
| Living world            | [10. Companions](#q10) · [11. Social play](#q11) · [12. Calendar](#q12) |
| Player expression       | [13. Crafting](#q13) · [14. Identity](#q14) · [15. Devices](#q15)       |
| Expeditions             | [16. Dungeons and endgame](#q16) · [17. Travel](#q17)                   |
| Fair play               | [18. Monetization](#q18)                                                |
| Universe                | [19. Home Worlds and interworld travel](#q19)                           |
| First adventure         | [20. Origins and onboarding](#q20)                                      |
| First milestone         | [21. The Moonmeadow Expedition](#q21)                                   |
| Art direction           | [22. Living enchanted pixel fantasy](#q22)                              |
| World generation        | [23. Geography, ecosystems and streaming](#q23)                         |

<a id="q1"></a>

## 1. What should players come here to experience?

**Decision E.** Combine Moonfall and Echoes. Adventure and exploration come first. Building, combat, crafting and quieter social play give people different reasons to head into the unknown and return home.

**Proposals.** Moonfall gives everyone a reason to look up when fragments fall from the sky. Echoes leave traces of what happened on the ground. A player following a strange light might find a ruin, see a memory of another traveler and bring a clue back to town. Use the moonlit meadow, warm lanterns and readable silhouettes of the prototype as a starting point for original pixel art.

<a id="q2"></a>

## 2. Which parts of the world should last, and which should change?

**Decision C.** Give players permanent settlements, an evolving wilderness and temporary Moon Realms. People can put down roots and still find surprises on familiar routes.

**Proposals.** Protect homes and community work during wilderness renewal. Let changing surface regions lead into underground depths. A falling fragment might open a procedurally generated Moon Realm with its own terrain, creatures and secrets. Define how explorers get home when a realm closes before introducing timed expeditions.

<a id="q3"></a>

## 3. How does an adventurer grow?

**Decision C.** Use classless progression, discoverable masteries, collectible relics and earned titles. Let players change direction as they discover new interests.

**Proposals.** Discover a mastery through play, combine it with equipment and use a relic to change how a familiar ability works. Try two active masteries and three equipped relics in a prototype. Titles can recognize exploration, craftsmanship and service to other players as well as combat.

<a id="q4"></a>

## 4. What happens when an expedition goes wrong?

**Decision C.** Use regional danger levels, expedition campsites, player rescues and the Echo System. A fallen adventurer can recover expedition loot from their Echo. Permanent equipment stays safe.

**Proposals.** Signal a rise in danger before players cross a boundary. Let a solo explorer return from camp to recover an Echo, or accept help from a nearby traveler. Decide how recovery works if a temporary realm closes or a phone disconnects. A recovery Echo and the historical memories in question 17 serve different purposes.

<a id="q5"></a>

## 5. What should combat feel like on a phone?

**Decision C.** Combine assisted action combat, equipment-based fighting styles, elemental interactions and intelligent creatures. Timing, movement and reading an opponent should matter on a small screen.

**Moonstep follow-up, 13 December 2026.** Keep Attack/J and the 600 ms rhythm. When a foe is just out of reach, the server moves the scout up to two tiles along safe ground. Two blue echoes mark the dash, and a confirmed hit produces one gold impact. Give close attacks distinct poses and enemies visible recoil. The scout stays at the landing point, remains vulnerable and can still dodge.

**Proposals.** Let targeting assistance handle precision while the player chooses position and timing. A creature might retreat from fire or change tactics when its surroundings freeze. Use clear anticipation poses and brief impact effects so a player can still see the next move in portrait mode.

<a id="q6"></a>

## 6. When can players compete with each other?

**Decision C.** Keep the shared world cooperative. Offer optional PvP through Eclipse Realms, guild competitions and friendly duels. Solo explorers can pursue the main adventure in peace.

**Proposals.** Show the stakes before someone opts into an Eclipse Realm. Limit risk to eligible expedition loot. Keep friendly duels low-stakes. Distinguish an optional competitive Eclipse Realm from an ordinary temporary Moon Realm at the entrance.

<a id="q7"></a>

## 7. What makes a settlement feel like home?

**Decision C.** Combine freeform construction, protected personal homes, player businesses, dynamic NPCs and community projects in living settlements.

**Housing follow-up, 13 December 2026.** Every player can create one home on its own map. Owners choose Public or Private, with Public selected by default. The pre-launch reset supersedes plot migration. See [Personal Homesteads](housing-plan.md) for travel, visits and scaling limits.

**Proposals.** Let residents build block by block and invite others to help. A community bridge could attract merchants, bring customers to a workshop and change where NPCs spend their day. Establish who can edit a home, shared street or public station before opening construction to others.

<a id="q8"></a>

## 8. How do trade and player-created work fit into an adventure?

**Decision C.** Support physical player shops, regional marketplaces, player-created quests, trade routes and items with meaningful histories.

**Proposals.** A merchant posts a delivery contract for materials from a distant valley. A traveler brings them home, a smith crafts a lantern and an explorer carries it on a famous expedition. Preserve the maker and significant events in the item's history. Give the local shop, regional market and physical journey distinct reasons to exist.

<a id="q9"></a>

## 9. How should players uncover the world's story?

**Decision C.** Use secrets, rumors, environmental storytelling, personal adventure journals and community-driven discoveries. Give curious players room to solve a mystery themselves.

**Proposals.** An illustrated journal can connect overheard clues, sketches and discoveries, with optional guidance. The Shattered Moon mystery could revolve around an ancient civilization and the possibility that the moon was a prison. A first journey might introduce a companion, a slime, a campsite and the first Moonfall. Leave the explanation open until the lore is agreed.

<a id="q10"></a>

## 10. How should companions grow alongside their adventurers?

**Decision C.** Give companions distinct personalities, friendship progression, evolution shaped by adventures and shared memories. Some can become mounts. Creature sanctuaries give them a home.

**Proposals.** A Moonfox named Lumi might remember the first cavern you explored together. A rescued caterpillar could grow into a luminous moth after weeks of traveling with you. Its ability to glide would turn a shared memory into a new route across the valley.

<a id="q11"></a>

## 11. How social should the MMO be?

**Decision C.** Encourage spontaneous cooperation, lasting friendships, guilds, social clubs and shared memories. Preserve the freedom to play solo.

**Proposals.** Two strangers help each other during a rescue and both keep a journal memory. They can part ways, become friends, join a cartography club or work together through a guild. Keep personal discovery possible for players who never join an organization.

<a id="q12"></a>

## 12. How does the world change over time?

**Decision C.** Give the world a shared calendar, regional weather, evolving seasons, magical moon phases and spectacular celestial phenomena.

**Proposals.** Test a 40-minute day and night cycle and seasons lasting seven real days. Rain might reveal tracks, a moon phase might awaken a shrine and a celestial event might open an unusual route. Repeat opportunities so players in different time zones can experience them. Keep shared event timing on the server.

<a id="q13"></a>

## 13. What makes crafting worth exploring?

**Decision C.** Combine discoverable crafting, meaningful material properties, customizable equipment, experimental alchemy, celestial crafting and historically significant items.

**Proposals.** Let a player experiment with a newly mined material, record a successful recipe and revisit it under a particular moon phase. Connect the finished object to the maker and expedition history described in question 8. The server validates gathering, building, ingredient use and results.

<a id="q14"></a>

## 14. How can players express who they are?

**Decision C.** Offer fully customizable adventurers, modular pixel art, discoverable fantasy characteristics, magical transformations, expressive animations and a permanent cosmetic wardrobe.

**Account setup, 13 December 2026.** The title screen offers guest play, registration, sign-in and continuation. Choose a unique username and appearance once, before entering the world. Guests can add a password later to keep their existing character across devices.

**Proposals.** Layer clothing and accessories on a common animation rig. Preserve recognizable silhouettes while running, jumping, riding and transforming. A discovery might unlock a luminous trait that remains available after changing equipment. Use original editable art and local PXL, Pixelcore and [PixelFX](https://patch-gg.github.io/pixelfx/) workflows under the project's offline asset rules.

<a id="q15"></a>

## 15. How should the same adventure work across screens?

**Decision C.** Support fully adaptive portrait and landscape play, minimalist contextual controls, dynamic camera behavior and seamless cross-platform progression.

**Mobile play follow-up, 13 December 2026.** Offer an installable web app with fullscreen play where supported. Keep the world visible during combat. Holding a direction and tapping Attack repeatedly must leave the browser zoom unchanged and the controls free of text selection.

**Proposals.** Give a climber more visibility above them and a runner more room ahead. Near a Moonstone, offer an interaction where a permanent extra button would otherwise occupy the screen. Preserve the player's activity through rotation. Continuing on another device requires persistent identity and saved progress, which requires linking the browser guest to a recoverable account.

<a id="q16"></a>

## 16. How should dungeons, bosses and endgame stay interesting?

**Decision C.** Combine living dungeons, handcrafted mysteries, procedural layouts, intelligent bosses, environmental puzzles and multiple rewarding endgame lifestyles.

**Proposals.** Keep clues authored and vary the routes between them. Preserve the relationships needed to solve each puzzle. Bosses could change tactics across phases and respond to the environment. Support solo and small-group expeditions, larger community events and an Endless Depths challenge with checkpoints.

**First dungeon concept — The Crystal Cathedral.** Beneath Moonmeadow, assemble five room types around a crystal puzzle, two creature types, a secret chamber and a sanctuary. The Resonant Guardian guards an exploration relic. Record the discovery in the journal. Check that each generated layout still lets a solo player reach and solve the mystery.

**Long-term play.** An explorer might chart the depths, a smith might create a celebrated heirloom, a merchant might establish a trade route and a researcher might document a rare evolution. Each deserves recognition in the community.

<a id="q17"></a>

## 17. How should travel and exploration work?

**Decision C.** Combine living transportation, discoverable traversal abilities, companion mounts, player-built infrastructure, magical Moonstones, dynamic encounters and Echoes of previous travelers.

The first journey should be memorable. Later journeys should let players use what they learned, built or befriended. This balances the convenience of traditional fast travel with the sense of distance and preparation of a physical expedition.

### Proposed map and traversal

Begin with an almost blank, hand-drawn map. Reveal mountains, forests, water, underground networks, ruins, settlements, anomalies, creature habitats and secret entrances. Players could annotate their maps, draw observations and sell selected discoveries as cartographers.

Revisit old places with grappling hooks, climbing gloves, gliders, spring boots, magical umbrellas, underwater gear, wall-running enchantments, short dashes or gravity relics. An island visible during the first hour might become reachable much later.

| Proposed mount | Route it opens                         |
| -------------- | -------------------------------------- |
| Moonfox        | Double jumps and hidden pathways       |
| Stonehorn      | Steep mountain faces                   |
| Giant Moonmoth | Glides across wide gaps                |
| Mossback       | High vertical leaps                    |
| Tidewalker     | Underwater passages                    |
| Emberdrake     | Volcanic ground                        |
| Spirit Stag    | Ancient spectral roads                 |
| Celestial Wyrm | Limited flight during celestial events |

### Proposed public routes and Moonways

- Build bridges, faster roads, minecart railways, elevators, rope crossings, harbors, airship towers and magical gateways. Protect essential public routes against obstruction or monopolization.
- A guild railway through a mountain could bring shops to its stations and turn an isolated village into a trading center.
- Restore ancient Moonstones through puzzles, shrine repairs, forgotten languages, community projects, moon phases or friendship with a guardian. Activated stones join the Moonway fast-travel network.
- A rare celestial alignment might add a mysterious destination to a familiar stone — _The City That Never Existed_.
- A later ocean expansion could include customizable ships as mobile homes, crews, companions, generated islands, floating markets, sunken cities, underwater temples, wrecks, giant peaceful creatures, ghost ships and islands revealed by weather.

### Proposed encounters and traveler Echoes

Weather, moon phases, regional history, previous actions and companion personalities could influence what happens along a road. Encounters might include a wandering merchant, a lost explorer, a door standing alone in a forest, a traveling circus, a migration, a broken caravan, a settlement behind a waterfall, glowing tracks, a falling chest or an NPC who remembers an earlier meeting.

An explorer sees a translucent traveler leap into a ravine. Following the Echo reveals a hidden lake. Other traces might preserve a campsite, a player message, a historic expedition, a community achievement or the explorer's own past. Let players choose which discoveries to share.

### Proposed mobile session examples

| Time available   | A satisfying stopping point                 |
| ---------------- | ------------------------------------------- |
| 2 minutes        | Visit a shop or tend to a companion         |
| 5 minutes        | Gather materials or investigate a rumor     |
| 10 minutes       | Explore a small cave or complete a contract |
| 20 minutes       | Finish a dungeon or discover a region       |
| 45 minutes       | Take part in a Moon Realm expedition        |
| Several sessions | Chart an unknown continent                  |

Campsites could let people resume long trips after interruptions. Decide how the server handles disconnects during danger and how a player returns if the realm expires.

### Proposed travel priorities

1. Start with a discovery map, traversal equipment, encounters and campsites.
2. Add Moonstones, companion mounts and traveler Echoes.
3. Expand into public transportation and cartography.
4. Explore ships, ocean expeditions, airships and floating continents in later expansions.

<a id="q18"></a>

## 18. How should the MMO fund development and remain fair?

**Decision C.** Make the full adventure free to play. Fund development through cosmetic purchases, an optional supporter membership and permanent adventure collections. Players can complete a collection at their own pace without a deadline. Spending must never confer a gameplay advantage, including through the player economy.

**Fair-play test.** Can paying help someone win a fight, progress faster, recover more cheaply, reach exclusive regions or acquire in-game wealth? If so, the offer fails. This rules out selling powerful equipment, abilities, experience boosts, resurrection, crafting resources or gameplay currency. A purchased mount appearance must leave its traversal abilities unchanged.

**Proposals.**

- Offer outfits, animated capes, emotes, decorative furniture, journal covers and companion appearances. Keep prestigious looks, titles and transformations earnable through play.
- Keep purchased cosmetics account-bound to prevent resale for in-game wealth. Check gifting and trading for indirect advantages.
- A Moonlight Supporter membership could include monthly cosmetics, profile decorations, outfit presets and a cosmetic currency allowance. Pricing and benefits remain open.
- A permanent collection such as _The Festival of Falling Stars_ could reward exploration challenges with celestial clothing, a shooting-star emote, constellation decorations, a luminous companion appearance and a journal theme. Keep challenges accessible when the festival ends.
- Avoid paid loot boxes, energy gates and forced advertisements.

<a id="q19"></a>

## 19. How should the MMO universe be structured?

**Decision C.** Connect persistent Home Worlds through interworld travel. Each world has an independent community and a historical chronicle. Shared Moon Realms bring travelers from different worlds together. New worlds emerge through events in the universe as the community grows. Players can put down roots in one place and still visit friends elsewhere.

### Proposed Home Worlds

Start with Moonmeadow. Each world could have a distinctive landscape, regional economy and mysteries, with enough variety for independent progression.

| World      | Landscape                                                  |
| ---------- | ---------------------------------------------------------- |
| Moonmeadow | Enchanted forests, valleys and ancient ruins               |
| Emberfall  | Volcanic mountains and underground kingdoms                |
| Frostveil  | Frozen oceans, northern lights and forgotten civilizations |
| Verdantia  | Giant creatures and living temples in dense jungles        |
| Aetheris   | Floating islands, celestial waterfalls and magical storms  |
| Duskhaven  | Perpetual twilight, wandering spirits and haunted castles  |

### Proposed connections and history

- Celestial Gates let travelers bring their character progression, companions, wardrobe, achievements and journal to another world. Decide which goods can cross, who may own land and how players can change their Home World. Protect regional economies and the fair-play commitments in question 18.
- Settlements keep evolving while residents are away. A returning player might find a new bakery and a restored fountain beside their protected home.
- A World Chronicle could record the first discovery of the Crystal Cathedral, the opening of a player-built railway or the Great Eclipse. Libraries, monuments and traveler Echoes could retell these events in the places where they happened.
- A black moon above several worlds could open portals to the same temporary realm. Visitors solve puzzles together and carry stories and artifacts home after it closes.
- Interworld festivals could feature building exhibitions, mount races, archaeology, cooperative restoration and optional PvP. Commemorate community achievements with banners, trophies and chronicle entries.
- A new star grows brighter over several days. When a gateway opens, the first settlers enter a new world and begin its chronicle. Tie openings to population demand so existing communities stay active.

### Proposed technical sequence

Begin with one persistent Home World on one server. Add connected Colyseus regions, settlements and dungeon rooms, then temporary Moon Realms. Test region transitions and measure capacity before distributing simulation across processes or machines. Later, connect additional Home Worlds and introduce shared events.

PostgreSQL stores the first meadow and guest accounts. Cross-process coordination, transfer rules, server capacity and rollout timing remain open.

<a id="q20"></a>

## 20. How should a player's first adventure begin?

**Decision C.** Open with falling stars and a personalized origin. Teach through the environment as players explore, meet their first companion and glimpse mysterious Echoes. Lead them seamlessly into the shared multiplayer world. The opening should give even a short first session a memorable discovery and a reason to return.

### Proposed first origin — The Falling Star

| Time to playtest | What the player experiences                                                                                                                                                                       |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0–1 minute       | A star shower lights up the forest. One fragment lands beyond the trees.                                                                                                                          |
| 1–3 minutes      | Customize an adventurer through their reflection in a pond. Offer a quick start and allow later changes.                                                                                          |
| 3–5 minutes      | Follow a butterfly or wander. A fallen trunk invites a jump, a glowing flower invites interaction and a sparkling mineral introduces gathering.                                                   |
| 5–8 minutes      | Find an injured creature near the fragment. Offer food, sit nearby or investigate first. Name the new friend and record the meeting in the journal.                                               |
| 8–12 minutes     | Touch the fragment. The forest falls silent and an ancient city appears among the trees. A spectral traveler asks, “You can see them too?” The vision fades, leaving an unresolved journal entry. |
| 12–15 minutes    | Follow warm lights into a settlement where other players are already active. Choose a lead such as investigating the Echo, crafting a lantern or helping with a community project.                |

### Proposed variations and mobile safeguards

- Start with one polished forest origin. Later possibilities include The Shipwreck, The Forgotten Ruins, The Winter Lantern, The Wandering Caravan and The Floating Garden. Home World, season, weather and terrain could shape the scene while preserving the same introductory skills.
- A player's actions could influence which creature approaches. Possible companions include Moonfox, Starbun, Duskwisp, Mossling, Emberling and Shadowkit. Keep every species discoverable later.
- Illustrate the journal's opening page with the adventurer and companion. Record the arrival date, first discovery, crafted item, friendship, settlement and first witnessed Moonfall as they happen.
- Let players skip cinematics, dismiss familiar hints, resume at checkpoints and meet friends without waiting through the full sequence. Durable checkpoints depend on saved progress.
- Use brief PixelFX trails, fragment glows and spectral ripples to draw attention. Check that the path and controls remain readable in both orientations.

<a id="q21"></a>

## 21. What should our first major playable milestone be?

**Decision C — The Moonmeadow Expedition.** Build a miniature version of the MMO in one region. Connect exploration, building, crafting, creatures, companions, multiplayer settlement life and the first shared Moonfall event. The aim is to find out whether these activities make a satisfying adventure together before expanding the universe.

### Proposed playtest

Give two friends 30–60 minutes to explore on their phones. They follow a trail into a cave, gather materials, craft a lantern and build a shelter. They meet a companion, help repair a village bridge and follow a falling star into the newly accessible area. A solo player can also complete the journey.

Watch whether players can find their next lead without instructions, see each other's contributions and describe a discovery they want to revisit. Check that both players see each other in the forest while their bridges and Starwarden fights progress independently.

### Proposed places and encounters

| Place             | Reason to visit                                   |
| ----------------- | ------------------------------------------------- |
| Moonlit Meadow    | Meet other adventurers and choose a direction     |
| Whispering Forest | Follow wildlife, gather plants and meet a Moonfox |
| Willowbrook       | Hear rumors, trade and help rebuild the bridge    |
| Silverstream Lake | Fish and explore the shoreline                    |
| Forgotten Mines   | Follow Lantern Beetles to minerals underground    |
| Echoing Ruins     | Solve an environmental mystery                    |
| Crystal Hollow    | Explore a small dungeon and encounter Elder Bloom |
| Moonstone Hill    | Witness a Moonfall and investigate the impact     |

- **Adventurer.** Try modular appearance, movement and gathering animations, health, equipment, persistent inventory and a personal journal.
- **Materials.** Gather wood, stone, plant fibers, copper, mushrooms, moonflowers, glowing crystals and moon fragments. Try recipes for tools, lights, campfires, furniture and shelter. The server validates harvesting, ownership, crafting and placement.
- **Wildlife.** Try Meadow Slimes, Lantern Beetles, Star Rabbits, Moonfoxes, Mossbacks, Cave Crawlers, Crystal Wisps and Elder Bloom. A Moonfox might investigate a hidden cache, react to nearby creatures and curl up beside the player's campfire as friendship grows.
- **Settlement.** Elara the herbalist, Bram the blacksmith, Mira the cartographer, Finn the fisherman and Orin the historian could offer leads. The bridge gives all residents a visible result of working together.
- **Atmosphere.** Explore layered landscapes, moving clouds, swaying plants, changing daylight, storms, fireflies, water splashes and campfire light. Keep terrain edges readable on small screens.
- **Moonfall.** Stars brighten, creatures stir and the Moonfox looks up. Everyone in the region sees a fragment fall. A temporary crystal formation attracts magical creatures. Touching the central crystal reveals an ancient Echo. The World Chronicle remembers the event.

### Proposed delivery order

The existing prototype covers movement, gravity, collisions and procedural tiles within a room. The remaining sequence is open for prioritization.

1. Establish the region's visual identity and character animation foundations.
2. Introduce persistent characters and world storage, then gathering, inventory, construction and crafting.
3. Add health, combat, creatures, lighting, weather and a day and night cycle.
4. Introduce Willowbrook, the Moonfox, Echoes and the journal.
5. Connect the shared Moonfall, a first dungeon and the opening adventure. Test each increment in multiplayer and both mobile orientations.

Proposed later work includes additional Home Worlds, interworld travel, large guilds, regional marketplaces, ships, airships, extensive companion evolution, competitive PvP, monetization and large-scale endgame content.

<a id="q22"></a>

## 22. What should Moonfall look and feel like?

**Decision C — Living enchanted pixel fantasy.** Combine colorful organic environments, expressive modular characters, layered parallax, cozy architecture, magical lighting and spectacular PixelFX effects. Moonmeadow should feel welcoming in daylight, mysterious after dark and extraordinary during a Moonfall. Players should still be able to read a ledge, a friend’s silhouette and a creature’s next move on a phone.

### Proposed visual language

- **Depth.** Move distant mountains slowly behind forest silhouettes, then nearer trees and ruins. Keep collision surfaces clear of foreground grass, vines and passing particles.
- **Terrain.** Vary grass edges, exposed roots, embedded stones, moss, mushrooms and cave walls. Preserve the editable grid and make the top of each platform easy to spot.
- **People.** Layer hair, clothing, scarves and equipment over a shared animation rig. Use breathing, eyes and posture to convey emotion. Align feet across frames and check silhouettes at native resolution.
- **Homes.** Mix timber, stone, flower boxes, signs and roof materials. At dusk, windows glow, chimney smoke catches the last sunlight and lanterns mark doorways.
- **Time.** Try peach mist at dawn, clear blue afternoons, gold at sunset, violet twilight and cool moonlight. Reserve the brightest celestial trails for a falling fragment.
- **Magic.** Distinguish mint lunar crescents from cyan Echo rings through shape and motion. Try orange sparks for fire, leaves for nature, foam for water, angular shards for ice, violet smoke for shadow, golden geometry for ancient magic and constellations for celestial events.
- **Interface.** Try translucent dark panels, pixel borders and warm text. Show actions when relevant, reduce clutter during quiet moments and explore a hideable HUD for photographs.

### Proposed art tests

The original [scout](../art/scout.px.js) used 16 × 17 pixels. The [modular atlas](../art/adventurers.px.js) uses 24 × 20 frames on the same 16-pixel grid. Compare it with a 24 × 32 animation frame in the same [meadow](../apps/client/src/landscape.ts). Check how much terrain remains visible in portrait and landscape. Keep the feet anchored and evaluate collision bounds separately from the artwork.

Other trial sizes in pixels include 16 × 16 for small creatures and inventory icons, 24 × 24 for companions, 32 × 32 for medium creatures and equipment previews, 64 × 64 for large creatures and 96 × 96 or larger for bosses.

| Candidate color | Hex       | Role                         |
| --------------- | --------- | ---------------------------- |
| Midnight Violet | `#211B3D` | Deep shadows and night skies |
| Twilight        | `#67559B` | Distant ridges               |
| Celestial Blue  | `#539CE8` | Water and celestial energy   |
| Moonmint        | `#75E6BD` | Magical discoveries          |
| Meadow Green    | `#62B76D` | Foliage                      |
| Starlight       | `#FFE9A6` | Moonlight and highlights     |
| Ember Gold      | `#FFAB57` | Lanterns and campfires       |
| Wildberry       | `#D96776` | Flowers and clothing accents |

Use the local art workflow in [AGENTS.md](../AGENTS.md). Compare an ordinary evening and a Moonfall in the same scene before standardizing colors, sprite dimensions or effect intensity.

<a id="q23"></a>

## 23. How should the world be generated?

**Decision C.** Combine procedural geography with handcrafted landmarks, living ecosystems, deep underground environments, rare discoveries, persistent player modifications and chunk-based world streaming. Give each Home World its own geography. Players in the same world must agree on terrain and shared changes, including when they arrive later.

### Proposed generation and persistence

1. Generate elevation, climate, biome transitions, geological layers, mineral veins, caves and water on the server. Place vegetation and wildlife according to local conditions.
2. Fit authored villages, cabins, observatories and ruins into the landscape. Vary their condition and inhabitants. Check safe spawns and reachable routes before admitting players.
3. Keep protected homes, public infrastructure and community projects safe during wilderness renewal. Let plants regrow, animals migrate and weather change habitats through scheduled regional updates.
4. Test 32 × 32 tile chunks on the existing 16-pixel grid. Store the seed, generator version and durable edits. Stream nearby terrain, simulate active areas and verify seams, reconnects and simultaneous edits. Measure mobile performance before settling on chunk size.

Start with meadow, forest and caves. Future regions could include mushroom groves, evergreen highlands, snowy peaks, dunes, swamps, volcanic valleys, coral coasts, blossom forests, crystal fields and Echo Wastes. Descend from roots and abandoned mines into underground cities, magma caverns, the abyss and a lunar core.

Rare landmark ideas include the Upside-Down Lake, Sleeping Colossus, Endless Library, Village Without Shadows and Starfall Garden. Offer discoverers a choice about appearing in the World Chronicle.

<a id="mvp"></a>

## Proposed first playable release — The Moonmeadow Expedition

Aim for a 10–15 minute adventure playable solo or in a shared region. Two players are the smallest cooperative test. Include groups of three, four and six and test a full room. This is a proposed first release within decision 21. The larger expedition remains the milestone.

**Prototype limits.** The current region has 512 × 128 tiles and 32 temporary session slots. A local SDK check verified distinct starting positions, matching overlapping chunks and synchronized movement for 32 clients. This does not establish sustained server capacity. Additional rooms remain separate. A browser guest can resume their appearance and grounded position. Rooms in one process share persisted terrain, lantern switches, harvests and placed objects. The backpack supports gathering, crafting tools and placing or retrieving banners, campfires and lanterns. Joining friends across instances and general terrain editing remain open.

1. **Find the cave.** Build a short trail from the meadow through a forest to a handcrafted cave entrance. Let players choose a lit path or a jumping shortcut. Make the destination readable on a phone in both orientations.
2. **Make something useful.** Gather wood, stone and crystals into a small inventory. Craft a lantern to reveal a hidden Echo or contribute materials to repair a shared footbridge. Let players finish both routes in either order. The server validates range and costs and awards each pickup once.
3. **Meet the Moonfox.** Follow its reactions to the Echo. Give it a simple follow behavior and let it point toward the falling star. Save companion progression for later.
4. **Witness Moonfall.** Both routes reach the same impact site. Everyone present sees the same falling star and can inspect the fragment for a journal entry. Let late arrivals investigate the aftermath.

**Playtest target.** A solo player can finish either route. Two players can choose different paths, reunite and see the same bridge and fragment. A reconnect restores inventory and journal progress. A late joiner sees the repaired bridge. Check that duplicate pickups, distant interactions and insufficient materials cannot grant rewards or change the world.

Defer the full biome catalog, ecological simulation, advanced construction, combat progression, bosses and additional worlds. Test chunk streaming separately as the map expands. Keep the initial release small enough to test whether players enjoy discovering something together.

## Whispering Forest — personal progression

**Decision.** Travelers share the forest and see each other moving through it. Each traveler must build all three sections of their own cedar bridge, ring their own bell and defeat their own Starwarden to claim a fragment. A new arrival starts at zero even if someone else has already crossed. This supersedes the shared bridge and shared fight proposals for Whispering Forest. Crystal Hollow remains cooperative.
