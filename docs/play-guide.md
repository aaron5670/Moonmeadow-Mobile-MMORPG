# Moonmeadow play guide

[Run the game locally](../README.md#run-locally) · [Controls](#controls) · [Farming](#farming-and-homesteads) · [Shops](#village-shops) · [Quests](#village-quests) · [Crystal Hollow](#crystal-hollow) · [The First Moonfall](#the-first-moonfall)

Moonmeadow is the first playable multiplayer region in this mobile pixel RPG. The game runs in English on all devices. To play together, open two different browser profiles. With PostgreSQL, a second tab in the same profile takes over the existing guest session.

The local preview is temporary. Restarting the server clears preview accounts, homes and progress. The save and account instructions below assume [PostgreSQL is connected](../README.md#save-progress-with-postgresql).

## Start an adventure

Choose **Play as guest** with just a username, **Create account** with a username and password, or **Sign in**. Choose your character before pressing **Start**. Your name and appearance are permanent. Names are unique across the game regardless of capitalization.

With PostgreSQL, choose **Continue** on the same browser to resume. Guests need the browser cookie, which expires after 90 days. Use **Game menu → Add password** before changing devices or clearing browser data. This keeps your character and progress. Passwords must be 12–128 characters. There is no password recovery. Signing in on another device replaces the previous session. Registered players can sign out from the game menu or title screen.

## Playing on a phone

Use the top-right icons for the map, journal, backpack and **Game menu**. Actions such as talking to a villager or tending your garden appear near the movement controls when you get close. The menu shows your position and how many players are in the room. When space is tight, check XP in **Backpack → Gear**. Healing controls appear when you take damage.

- **iPhone** — In the browser where you play, tap **Share → Add to Home Screen**. Enable **Open as Web App** if offered and tap **Add**. Launch Moonmeadow from its icon. If the share option is missing, Safari supports this flow. Switching browsers can start a different guest.
- **Android** — Choose **Game menu → Install Moonmeadow** when available, or use **Install app** or **Add to Home Screen** in the browser menu.
- **Fullscreen** — The installed app requests fullscreen and rotates with the device. Some systems retain the status bar or home indicator. Browsers that support fullscreen also offer **Game menu → Enter fullscreen**.

Playing requires an internet connection. If the installed game opens offline, reconnect and tap **Try again**. Keep the original browser data until you have verified your guest in the app.

## Controls

Tap or press a key to start the music. Open **Game menu → Audio** to adjust **Music** and **Sound effects** separately or choose **Mute all**. Your browser remembers the settings. The music changes as you descend into the caves or enter Crystal Hollow. Combat warnings also stay visible when you play silently.

Move with the arrow keys, A/D or the touch controls. Jump with ▲, Space, W or Up. Hold a direction as you jump.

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

## Crystal Hollow

Travel to **Crystal Hollow** east of spawn (X 4376). At the stone arch, tap **Crystal Hollow** or press **R**. Head right. Defeat Gloomwing, then walk to the first chest and tap **Open chest** or press **R**. Equip the Gloom shell in **Backpack → Gear** for 16 defense. The chest also awards 10 XP.

Shardback shows when to jump. Elder Bloom combines both attacks and speeds up at half health. Move out of the tall red area to escape roots. For a low red shockwave, wait for **Jump now!** before jumping. Attack from the ground between warnings.

The final chest awards 60 XP and Bloomthorn, a blade with 8 base damage. Each guest can collect each chest once. Choose **Return home** at the entrance or far end. Players in the same room share the fight. Encounters reset after 30 seconds without a living player in the dungeon or when the room closes. Fresh sessions resume from the last checkpoint outside.

## The First Moonfall

Choose **Map → Whispering Forest** from the surface. Tap the nearby action or press **R**. You can see other travelers in the forest. Each player builds their own bridge and fights their own Starwarden. Bring a weapon if you have one.

1. **Meet Lumi at the berry bush.** Share berries, then head right. The Moonfall page in your journal (**Q**) shows your bond with Lumi and the clues you’ve found.
2. **Rebuild the cedar bridge.** Follow the gold arrow to the logs. Tap **Pick up beam** or press **R**, then walk right to the first lantern and choose **Place beam**. Repeat until the bridge is complete. If you already have wood, you can choose **Use 1 wood** at the lantern or pick up a free beam instead. Your map shows how many of the three sections you have built. If you helped build the old shared bridge, your own sections count.
3. **Listen for an Echo.** Play with Lumi at the waterfall. Follow the fox east and jump onto the teal ledge. Listen to the Echo for a moon shard and a permanent **Bell Moonstone** shortcut on your map.
4. **Ring the star bell.** Your Starwarden appears after the shower. Only your attacks damage it, and its shockwaves can only hit you. Attack from close range and jump at **Jump now!** to dodge the shockwave. Heal between attacks. The guardian has 22 HP and retreats after two minutes if undefeated. You can ring the bell again after a retreat.
5. **Collect the fragment.** After you win, you have three minutes to reach the crystal east of the bell. Collect it before ending your session. Claim once per event for 15 gold, a moon shard and permanent access to the Starwarden mantle and Starbloom. The bell becomes available again when the glow fades.

Equip the mantle in **Backpack → Gear** for 10 defense. Bring two moon shards to the bell and choose **Craft Starlight**. To display the lamp and Starbloom, choose **Map → Return to Moonmeadow**, visit your homestead and open **Furniture** inside your cottage. Visitors can see both pieces.
