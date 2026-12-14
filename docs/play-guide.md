# Moonmeadow play guide

[Run the game locally](../README.md#run-locally) · [Controls](#controls) · [Farming](#farming-and-homesteads) · [Shops](#village-shops) · [Quests](#village-quests) · [Crystal Hollow](#crystal-hollow) · [The First Moonfall](#the-first-moonfall)

Moonmeadow is the first playable multiplayer region in this mobile pixel RPG. The game runs in English on all devices. To play together, open two different browser profiles. With PostgreSQL, a second tab in the same profile takes over the existing guest session.

The local preview is temporary. Restarting the server clears preview accounts, homes and progress. The save and account instructions below assume [PostgreSQL is connected](../README.md#save-progress-with-postgresql).

## Start an adventure

Choose **Play as guest** with just a username, **Create account** with a username and password, or **Sign in**. Choose your character before pressing **Start**. Your name and appearance are permanent. Names are unique across the game regardless of capitalization.

With PostgreSQL, choose **Continue** on the same browser to resume. Guests need the browser cookie, which expires after 90 days. Use **Game menu → Add password** before changing devices or clearing browser data. This keeps your character and progress. Passwords must be 12–128 characters. Signing in on another device replaces the previous session. Registered players can sign out from the game menu or title screen.

After creating an account or adding a password, open **Game menu → Recovery code**. Enter your password again and choose **Create new code**. Keep the code offline and private. You see it only once. Anyone with the code and username can change your password. Creating another code cancels the previous one. Use **Revoke code** to turn this option off.

If you forget your password, open **Sign in → Use recovery code** on a fresh browser profile. Enter your username, saved code and a new password. Resetting ends your other sessions and spends the code. Sign in normally, then create a fresh code. If the connection drops during reset, try signing in with the new password first. An unlinked guest cannot recover a lost browser cookie. Temporary preview accounts disappear when their server stops.

### The Falling Star

A star shines in the pond just right of the Moonmeadow trail sign. Jump beside it with **▲** or **Space**, then land and choose **Inspect reflection** or press **T**. Watch what Lumi does. You can use the travel map or meet friends immediately.

Choose **Skip** to save this step for later. Open **Journal (Q) → The Falling Star** to **Resume**, or **Replay** after the discovery. Existing adventurers can choose **Start** there. Use **Travel map → Moonmeadow** to return to the pond. Your village quests and forest rewards stay with you.

### Lumi at the pond

Stand beside the pond in Moonmeadow and open **Journal (Q) → Lumi**. You can do this even if you skipped the opening. **Offer food**, **Wait quietly** or **Inspect the reflection**. Lumi remembers your first choice even if you replay the opening. No food from your bag is needed.

Return to the pond for a familiar greeting. Follow the silver prints east and ask Mira about the map. Read the figure’s question again under **Lumi**. Your choice is private. Nearby adventurers see Lumi hop with a heart. This leaves your Whispering Forest bond and shards unchanged.

## Playing on a phone

Use the top-right icons for the map, journal, backpack and **Game menu**. Actions such as talking to a villager or tending your garden appear near the movement controls when you get close. The menu shows your position and how many players are in the room. When space is tight, check XP in **Backpack → Gear**. Healing controls appear when you take damage.

- **iPhone** — In the browser where you play, tap **Share → Add to Home Screen**. Enable **Open as Web App** if offered and tap **Add**. Launch Moonmeadow from its icon. If the share option is missing, Safari supports this flow. Switching browsers can start a different guest.
- **Android** — Choose **Game menu → Install Moonmeadow** when available, or use **Install app** or **Add to Home Screen** in the browser menu.
- **Fullscreen** — The installed app requests fullscreen and rotates with the device. Some systems retain the status bar or home indicator. Browsers that support fullscreen also offer **Game menu → Enter fullscreen**.

Playing requires an internet connection. If the installed game opens offline, reconnect and tap **Try again**. Keep the original browser data until you have verified your guest in the app.

## Controls

Tap or press a key to start the music. Open **Game menu → Audio** to adjust **Music** and **Sound effects** separately or choose **Mute all**. Your browser remembers the settings. The music changes as you descend into the caves or enter Crystal Hollow. Combat warnings also stay visible when you play silently.

Move with the arrow keys, A/D or the touch controls. Jump with ▲, Space, W or Up. Hold a direction as you jump.

When another player is within ten tiles in the same space, tap **•••** or press **V**. Choose **Help here** (1), **On my way** (2) or **Thanks** (3). Your name and signal appear for up to three seconds. Wait three seconds before sending another. **Mute incoming signals** hides other players’ signals on this browser. You can still send your own.

Choose **Game menu → Players** to block someone nearby or the owner of the home you are visiting. Tap **Refresh players** for a fresh list. Blocking stops signals and visits both ways, removes both home pins and returns the affected visitor to Willowbrook. Other guests stay. You can still see each other in public and work on shared goals. Only you see your **Blocked** list. Select **Unblock** there to remove your block. Old pins, friendships and travel passes stay gone. A block set by the other player still applies.

In the **synthetic local test** only, open **Players → Reports and mutes** within five minutes of a received signal or chat message. Pick a reason and select **Report** for a private receipt. Reports go to a local tester. **Mute** hides future signals and messages from that sender for you alone. **Unmute** restores delivery. A reviewer can restrict sending for up to 15 minutes. Affected players can select **Appeal** once. Choose **Refresh players** to check the outcome. Restarting the test server clears all cases and mutes.

If the synthetic chat test is enabled, choose **Game menu → Chat (C)** or press **C**. Use invented messages only. **Local** reaches nearby players within ten tiles in your current space. **Party** reaches current members across rooms. Choose the audience before typing. Switching clears the draft. Tap **Send** or press Enter. Messages are limited to 160 characters and five attempts per four seconds. Tap **Review** beside a received message to report it or mute its sender. Travel or disconnect clears the chat window. Public chat is closed.

In **Players**, choose **Add friend** beside a nearby player. Open **Players** to accept or decline within a minute. Asking each other makes you friends. Your list can hold 50 friends. Friends can see when you are online. **Hide online status** turns this off in both directions. Hidden or offline friends appear as **Unavailable**. **Remove** ends the friendship and stops updates. It leaves any home pins and current party in place.

Choose **Meet** beside an online friend to invite them to a party, even from a different meadow or a private home. Both of you must share online status. Once they accept, the leader can propose a trip. A friend cannot see your location through this list or enter a private home.

In **Players**, choose **Invite** beside a nearby name. Tap **Party invite** to accept or decline within 30 seconds. A party holds up to four people. The leader (★) can invite more players or **Disband**. Use **Ready** to tell your party you’re prepared. Tap **Not ready** to change your mind. Only party members see the list and readiness. You can still play every public encounter solo.

To regroup after a home visit, the leader can propose **Lantern Walk** in **Players**. This brings everyone to the same meadow. If you’re on Moonstone Hill, stand at the return gate first. For **Moonstone Hill**, everyone must reach the lookout across the finished Willowbrook crossing, even if you are in different meadows.

Open **Party trip** and check the destination. Everyone, including the leader, has 30 seconds to choose **Confirm trip**. **Ready** alone never moves you. Choose **Decline trip** or **Cancel trip** to stop the group before departure. If someone drops out or there are too few seats, wait together and propose a new trip. Parties cannot enter private homes together.

Use **Leave party** to go solo. Blocking a party member also makes you leave. If the leader leaves, the earliest remaining member leads. A party ends when only one person remains. A short reconnect keeps your place for up to 12 seconds. Playing on a new device ends your previous membership.

Jump onto the first terrace east of spawn to find a pink slime. When **!** appears, jump or move away to dodge. Tap **Attack** or press **J** on the ground. Within two tiles, you strike in place. From just beyond two tiles up to four tiles, **Moonstep** carries you up to two tiles toward a foe on clear, level ground. Two blue echoes mark the path. A gold burst confirms contact. You stay where you land and can still take damage. Jump during the dash to cancel it. Either attack takes 0.6 seconds to recharge.

Three unarmed hits at level one defeat a pink slime. The closest grounded player within two tiles automatically collects its crystal and 10 XP. Slimes return after 18 seconds.

Tap **+ Heal** or press **H** for up to 40 HP every eight seconds. At zero HP you return to spawn after three seconds with full health and keep your items and XP. Health lasts for the session. XP and crystals are saved with your guest.

Open **Backpack → Gear** to craft an Oak sword from one wood or a Woven vest from one plant fiber. Tap **Equip** to wear it. You have one weapon slot and one armor slot. Swapping gear keeps the previous item. Gear and stat choices persist with your guest.

Your first 10 XP takes you to level 2. Each level up to 10 earns one permanent choice of **Strength** (+1 damage) or **Vitality** (+15 maximum HP). Look for purple crowned slimes on the eastern trail near X 4600. They have 12 HP, deal 32 damage before armor and drop one Moon core and 30 XP. Combine a core with a crystal for a Moon sword or with stone for Scale armor.

A full day and night lasts 40 minutes. Watch for drifting pollen in daylight and fireflies after sunset, when lanterns and campfires glow brighter. Look for hares and moths among the trees. Lumi, your moon fox, follows you. Stand still and tap Lumi or press **F** to pet the fox.

Stand near a plant, tree, loose stone or cave crystal. Tap **Gather** and then **Pick up**, or press **E** twice. Anyone nearby can collect the drop. The first player to pick it up gets the material. Tap a collected material or press **1–4** to inspect a stack. Empty shortcuts are hidden. On very small landscape screens, use **Backpack → Materials**. Press **I** to open your backpack and **Esc** to close it.

Open **Backpack → Crafting**. Gather one plant fiber for a banner or two for a gathering basket. The basket doubles plant fiber pickups and the stone axe doubles wood pickups. Both work automatically. Craft a campfire from wood and stone or a moon lantern from wood and crystal. Choose **Place here** on grass or an empty cave floor. Step aside to see what you built. Stand on your own item and open your backpack to pack it up.

Walk up to a lantern and tap **Turn off** or **Turn on**. Other players see the change, which persists across restarts. The map spans 512 × 128 tiles. To explore underground, head right from spawn, jump onto the first terrace and follow the path to the glowing pillar at X 4440. Keep moving until you land on the first lower platform. Alternate left and right to descend. Jump diagonally to climb back up.

## Finding your way

From west to east the trail runs through the **Lantern Walk**, **Willowbrook**, **Moonmeadow** and the **Crystal Hollow** entrance. The meadow sign marks spawn. Tap it or the map icon, or press **M** while standing on the surface. The map shows your current area and takes you to the farm, any shop door, the meadow or the dungeon entrance. Leave buildings and the dungeon before travelling.

## Willowbrook crossing

Choose **Willowbrook crossing** on the map to check shared progress and travel to the lantern. Walk left to a tree, **Gather wood**, then **Pick up wood**. Return to the lantern and choose **Fit 1 wood** or press **R**. Each section costs one wood. You can build all three yourself or share the work with other players across meadows. When the crossing opens, walk right to see the fallen star from the lookout. Your own Whispering Forest bridge remains a separate journey.

At the lookout, choose **Moonstone Hill** or press **R**. Up to eight players from different meadows can meet here with Lumi. If all seats are taken, wait at the lookout and try again. To leave, stand by the glowing gate on the left and choose **Return to Willowbrook** or press **R**. You arrive at Lantern Walk.

### Call the shared Starwarden

On the map, the open Willowbrook crossing shows the current phase on Moonstone Hill. Walk right from the hill gate to the bell and choose **Ring hill bell** or press **R**. Travelers have four seconds to gather and two seconds to watch a star fall east of the bell. You can also join a battle already underway.

Walk toward the guardian and tap **Attack** or press **J**. Everyone on the hill shares the health bar. Watch the floor and jump when **Jump now!** appears, or step outside the marked strip. The guardian retreats after two minutes or if everyone falls. After a victory or retreat, the bell becomes available again in ten seconds. This fight is separate from the personal forest quest and grants no gold or equipment.

You can also help without attacking. Walk left from the bell and choose **Light beacon** or press **R**. The mint strip between the bell and the guardian protects anyone standing inside it for one wave. Light the beacon again after each wave. **Credited** means your help or hit counted for this run.

Each victory leaves a dated story in **Quest journal → Chronicle** in the meadow and lights a star by Lantern Walk. If you helped, choose **Claim journal seal** there, even after reconnecting. Every victory can earn one cosmetic seal. Seals give no combat bonus.

## Farming and homesteads

Open **Map** with **M** or use **G** at the Lantern Walk gate west of Willowbrook. Choose **Start my homestead**. **Public** lets people visit even when you're away. Choose **Private** before **Create and travel** to keep your home to yourself from the start. Every player can have one home. Use **My homestead** to return with Lumi.

1. Stand near your cottage and choose **Tend farm** or press **G**. Only you can change your garden and decorations.
2. In **Garden**, plant free seeds and water each bed once. Carrots take 8 seconds and pumpkins 18 seconds, even while offline. Each harvest yields two. The tree grows a fruit every minute. Each 40-minute game day brings a new season, with spring cherries, summer peaches, autumn apples and winter pears.
3. In **Workshop**, spend one wood on a bench or one fiber on a planter. Pack up and place either again for free. Use **Backpack → Crafting** to place items such as a banner beyond the cottage and garden.
4. In **Kitchen**, cook a carrot into soup for +2 ATK or a pumpkin and any fruit into a tart for +4 DEF. Eat at your farm. Each meal lasts two minutes in the current session. Only one can be active at a time.
5. Open **Map → Return to Willowbrook**. Use **Map** again to visit Mira or Elara. Enter the shop and sell carrots for 2 gold, pumpkins for 5 or orchard fruit for 4 each.

### Inside your cottage

Tap the cottage or choose **Map → Enter cottage** near the house. You arrive in the Hearth with Lumi. Walk and jump as you do outdoors. Tap the door, choose **Cottage rooms** or press **G** to open the room menu.

- **Rooms** lets you build a Sunroom for two carrots, then a Loft for two pumpkins. Choose a room to visit it or **Leave cottage** to return to the garden.
- **Furniture** lets you choose one of four spots, then place a sofa, bookcase, fern, bed, tea table or lampstand. Replace pieces or clear a spot for free.
- **Finishes** changes the wall and floor independently in each room. The preview shows the saved choices.
- **Chest** opens that room’s private storage. Store and take materials, potions, meals or produce one at a time. Each chest holds up to 99 of each eligible item. You can also tap the chest.

### Raising animals

Choose **Tend farm → Animals** to adopt a hen and a sheep for free. Feed the hen one carrot for an egg in 12 seconds. Feed the sheep one pumpkin for wool in 20 seconds. Collect each product before feeding again. Animals finish their meal even when everyone leaves. Mira and Elara pay 5 gold for an egg and 9 for wool.

### Visiting a neighbor

Choose **Visit homes** to browse, search for an exact player name, try **Random** or open **Favorites**. Pin up to six public homes to see them first on Lantern Walk. Tap a lantern on the trail to visit its owner. The lights mark homes you can visit, even when nobody is there. Up to seven visitors can share a home with its owner.

As a visitor, tap the cottage or choose **Map → Enter cottage**. Use **Cottage rooms** to explore all built rooms. You can see decorating changes as they happen. Only the owner can edit rooms, open chests or care for animals. Choose **Return to Willowbrook** to leave. At your own cottage, open **Map → Home settings** to choose a pumpkin, cherry or spire lantern. Choose **Make private → Confirm** to send visitors back to town and remove the home from listings and favorites. **Make public** opens it again.

## Village shops

Gather and pick up plant fiber near X 4104. Travel to Willowbrook’s Moon Market. Tap **Talk · Mira** or press **T**, choose **Enter Moon Market** and tap the shop button or press **B**. Sell the fiber for 3 gold. Walk around inside, then choose **Leave** or press **X** with the shop menu closed. You return to your original position. Press **Q** to open the journal.

| Villager | Shop           | Offers                              | Preferred gift |
| -------- | -------------- | ----------------------------------- | -------------- |
| Mira     | Moon Market    | Fiber, wood, stone and crystals     | Fiber          |
| Bram     | Ember Forge    | Wood, stone and equipment upgrades  | Stone          |
| Elara    | Dew Apothecary | Fiber, crystals and healing potions | Fiber          |

The Backpack shows your saved gold and potions. Each trade moves one item. Give a villager three gifts to become close friends and save 1 gold on each purchase or upgrade there. Selling prices stay fixed.

- Equip a sword or armor before visiting Bram. Each of three permanent ranks adds 1 ATK to all equipped swords or 2 DEF to all equipped armor. The two tracks cost 12, 24 and 36 gold each before discounts.
- Buy a potion for 4 gold. When hurt, tap the bottle or press **P** to restore up to 55 HP. Potions have a four-second cooldown separate from **Heal**.

## Village quests

Open **Journal** (book icon on small screens, **Q** on keyboard). Tap a villager or press **T** near them to talk. Accept a quest, check progress in the journal and return to the same villager when the marker changes to **?**.

- **Mira** works at Moon Market. Return to Moonmeadow and visit both gold diamonds by the trail sign for **15 XP**.
- **Bram** runs Ember Forge. Show him the Gloom shell for **25 XP**.
- **Elara** runs Dew Apothecary. After the final chest, leave the dungeon and bring her Bloomthorn for **60 XP**.

Equipped and previously collected relics count and stay yours. Each reward is permanent for your saved guest and can be claimed once. All three earn a gold star beside your name, visible to other players.

### Mira’s map

After claiming Mira’s survey reward, open **Journal → Mira’s map**. Travel to Moonmeadow, walk east past the pond and follow the arrow above Lumi to the east stone. Stand there and open the map again. Compare the three shapes with the ones in the water. Tap the missing landmark or use **Tab** and **Enter**. Try again if Mira gives you a hint.

Read the discovery anywhere under **Journal → Map clue**. The map is yours even if you skipped the opening or finished the survey long ago. It adds a lead without awarding the survey XP again.

### Bram’s bell

After claiming **A lighter shield**, stand beside Bram at Ember Forge and open **Journal → Bram’s bell**. The Gloom shell can stay equipped. Match its three symbols from left to right with taps or **Tab** and **Enter**. There is no timer. Sound is optional. On a wrong note, try the whole pattern again. Closing the page or reconnecting clears an unfinished attempt.

The forge bell answers for nearby players. **Journal → Bell clue** keeps your discovery. You can solve the bell before or after Mira’s map, even if you finished Bram’s quest long ago. You keep the shell and the original reward.

### Elara’s compass

After defeating Elder Bloom, stand by the roots. Tap **Silver sprout** or press **T**, then **Examine sprout**. If the group has left, bring Bloomthorn to the surface entrance of Crystal Hollow and choose **Silver pollen** instead. You can keep Bloomthorn equipped. The pollen also shows first-time visitors where to look.

Finish **The last bloom** and stand beside Elara. Open **Journal → Elara’s sprout** and choose **By the window** or **In the garden**. Close the journal to see where the sprout points. **Compass clue** keeps your discovery. This is your own choice and uses no farm space.

### The lost shore

Find the **Map clue**, **Bell clue** and **Compass clue** in any order. Choose **Map → Willowbrook crossing**. At the worksite lantern, tap **Examine sand** or press **T**, then choose **Combine clues**. If the hill guardian has fallen, the light from Lantern Walk reveals the trail. Otherwise you can follow the sand yourself, even before anyone builds the crossing.

Open **Journal → The lost shore** to reread your discovery and find the next destination. Visit Mira, Bram and Elara again to hear their replies. Sunken Quay is a lead for a future expedition. It is not yet a map route.

## Crystal Hollow

Travel to **Crystal Hollow** east of spawn (X 4376). At the stone arch, tap **Crystal Hollow** or press **R**. Head right. Defeat Gloomwing, then walk to the first chest and tap **Open chest** or press **R**. Equip the Gloom shell in **Backpack → Gear** for 16 defense. The chest also awards 10 XP.

Shardback shows when to jump. Elder Bloom combines both attacks and speeds up at half health. Move out of the tall red area to escape roots. For a low red shockwave, wait for **Jump now!** before jumping. Attack from the ground between warnings.

The final chest awards 60 XP and Bloomthorn, a blade with 8 base damage. Each guest can collect each chest once. Choose **Return home** at the entrance or far end. Players in the same room share the fight. Encounters reset after 30 seconds without a living player in the dungeon or when the room closes. Fresh sessions resume from the last checkpoint outside.

## The First Moonfall

Choose **Map → Whispering Forest** from the surface. Tap the nearby action or press **R**. You can see other travelers in the forest. Each player builds their own bridge and fights their own Starwarden. Bring a weapon if you have one.

1. **Meet Lumi at the berry bush.** Share berries, then head right. The Moonfall page in your journal (**Q**) shows your bond with Lumi and the clues you’ve found.
2. **Rebuild the cedar bridge.** Follow the gold arrow to the logs. Tap **Pick up beam** or press **R**, then walk right to the first lantern and choose **Place beam**. Repeat until the bridge is complete. If you already have wood, you can choose **Use 1 wood** at the lantern or pick up a free beam instead. Your map shows how many of the three sections you have built. If you helped build the old shared bridge, your own sections count.
3. **Choose your path.** After finishing your bridge, you can walk east straight to the bell. For a shortcut, listen for an Echo. Play with Lumi at the waterfall. Follow the fox east and jump onto the teal ledge. Listen to the Echo for a moon shard and a permanent **Bell Moonstone** shortcut on your map.
4. **Ring the star bell.** Your Starwarden appears after the shower. Only your attacks damage it, and its shockwaves can only hit you. Attack from close range and jump at **Jump now!** to dodge the shockwave. Heal between attacks. The guardian has 22 HP and retreats after two minutes if undefeated. You can ring the bell again after a retreat.
5. **Collect the fragment.** After you win, you have three minutes to reach the crystal east of the bell. Collect it before ending your session. Claim once per event for 15 gold, a moon shard and permanent access to the Starwarden mantle and Starbloom. The bell becomes available again when the glow fades.

Equip the mantle in **Backpack → Gear** for 10 defense. Bring two moon shards to the bell and choose **Craft Starlight**. To display the lamp and Starbloom, choose **Map → Return to Moonmeadow**, visit your homestead and open **Furniture** inside your cottage. Visitors can see both pieces.
