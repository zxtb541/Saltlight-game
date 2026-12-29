# Decisions

Newest first. Each entry says what changed, why, and what was rejected.

## 2026-12-29: The collector's cut is in the prices

Zenon found it unpleasant when the collector came and took a pile of grain, and chose to have his cut inside every price instead.

- **One rule:** once he has been, every price has a part for him on top, 2 in 10 for each field and cow in his book after the first field. Nothing leaves the stores except to buy something. This replaces the bills, the switch for giving him grain, and the count of every harvest.
- **Growing the farm is what raises prices,** and leaving fields or cows out of the book brings them down at once.
- **He takes something only at the very end of a run,** when every field and cow is there. The next run begins from a bare field, so nobody plays on with the loss. Rejected: beginning the next run with something kept from the last, which Zenon said makes no sense.
- **Starting again makes things cheaper, not faster.** Known steps cost about a third. The 1.7 times speed of the second run is gone.
- **The first run shows a third cow it will not reach,** and the second run gets her for a third of the price.
- **The mill's switch and the dry summer are gone.** The switch only mattered for paying bills, and the dry summer was there to make a bill too big.

## 2026-12-29: Fields are plots you tap

Zenon played the farm. The core loop is fine; these are the changes that were asked for.

- **Every field shows its plots.** A tap plants a bare one, and a tap on a ripe one cuts it. A finger drawn across several does them all. This replaces the "Plant a handful" and "Work the fields" buttons.
- **Ripe crops wait until they are cut.** The wait is the growing, so plots have no cooldown of their own. The hand mill is the only button with one, so no other button can show it.
- **A tractor harvests, and a seed drill behind it plants.** It is one machine on one clock with two things to get for it. Rejected: a second machine with a clock of its own, which would be one more thing to watch and nothing more to decide.
- **Hands still beat the tractor,** because ripe crops wait for its next pass. Once the drill is on, one tap cuts and plants, so tapping always helps and is never needed.
- **The cows have their own page.** It says how many fields the herd eats and can turn a field to hay or back, so the trade is made where its price shows.
- **The collector first comes after the drill,** once the farm runs by itself.

## 2026-12-29: After two fresh reviews of the farm

- **Every line stays up long enough to read.** New ones wait their turn, and everything said so far opens with a tap.
- **A handful found when the store is empty goes straight into the ground.** Given as grain, it could be milled for free bread.
- **Changing a field keeps the wheat that is already growing in it,** so trying another split costs nothing.
- **Milk grows with the hay the cows get, and later steps cost milk as well as bread.** Before, one split was right for the whole run. Now the best split moves with whatever the next step needs.
- **Each cow and each improvement has to pay for itself.** A test plays the second run without each one and checks that it is slower. The third cow and the manure failed that at first.
- **Manure counts for as long as there is a hay field.** Tied to the hay in store, it switched on and off several times a second.

## 2026-12-29: The lamp became a farm

Zenon played the lamp prototype and found the first loop unclear, and the limits (a timed night, full stores) unwelcome. After a design discussion the game starts over as a farm with a mill. The old rules, the people, the tide and the ships are gone. The screen, sound, vibration, saves and tools stay.

- **Fields are what the player splits.** Each one grows wheat or hay, or rests. They come from clearing land, so nobody has to explain where they came from. Rejected: people as the thing you split.
- **Grain and seed are one pile,** because they trade one for one. A button to turn one into the other would be a tap with no choice in it.
- **Rest works across the whole farm:** one resting field keeps three wheat fields strong. Rejected: each field tiring by itself, which means a chore every minute and no new decision.
- **The barn is for animals.**
- **Amounts are vague words until the collector starts counting.**
- **Nothing moves while the app is closed.**

## 2026-12-29: The written words are kept out of this repository

The repository is public and the story is meant to be discovered. `src/lines.plain.ts` holds plain stand-ins with the same shape. If `src/lines.story.ts` is present it is used instead, and git ignores it.

## 2026-12-29: After the first review

A reviewer who had not seen the build found these. Each was fixed in the rule itself.

- Moving everyone off pressing while a hiring crew came in cost nothing. She now picks from everyone, by who is best at the job.
- A crew could take someone and give nothing back when the stores were empty. A crew that cannot trade now passes by.
- By night 5 there was too little left to spend on, so the split stopped mattering. The long house takes all three stocks and there is a reason to widen every store twice.
- Trading was worth less than the light it cost. Crews now ask for a tenth of a store and pay over half of one.
- A rule was one careless tap away. It now takes two.
- Conditions moved out of the tables into `src/moments.ts`, so they can use the same helpers as everything else.

## 2026-12-29: Hand work takes 30% longer

Zenon played the prototype and asked for longer waits on the buttons, 30% for now: 1.3 seconds in place of 1. The opening loop itself is being redesigned, so this figure is a stopgap.

## 2026-12-29: After the second review

- Once a ship has started in, the lamp holds bright until she lands or passes. It used to flicker when the light burned the oil she wanted.
- She can be turned away at any point.
- Every step that cannot be taken back (a rule, starting over) goes through one ask-twice helper that forgets after four seconds.

## 2026-12-29: The figures were set by playing, not by feel alone

Simulated players (in `test/players.ts`) played all five nights with the first set of figures, and every split of people gave nearly the same result. Four changes made choices count.

- **Works cost different stocks.** The sledge road is mostly oil, the net loft and larder mostly food, the rest mostly driftwood. Before, driftwood paid for everything, so one split was right all night.
- **Stores start small (60).** They fill in under a minute, so a split that is right for one work soon wastes something.
- **Huts get dearer slowly (20% each).** With steep costs, twice the driftwood bought almost nothing.
- **Counting first saves 30% of the oil, not 15%,** because 15% could not be noticed in a six-minute night. The second keeps the PRD's 25%.

Rejected: more kinds of work or more jobs to create variety. The nine systems were enough once their costs pulled in different directions.

## 2026-12-29: Choices where the PRD was silent

- **Building takes lit time, one work at a time.** Otherwise a player could bank the lamp, refill the stores and build forever without the tide moving.
- **People work at half pace in the dark.** Banking saves tide and costs real time. Rejected: full pace, which makes waiting in the dark the best way to play.
- **A brighter lamp brings more people per hour of tide but burns far more oil per person.** This is what the burn level buys.
- **Salt keeps a person at the job they had when the tide came.** They do the work of two at that job and of one anywhere else.
- **Habits rebuild the first half of last night's works,** in order and for free. What you build first is what you start with tomorrow.
- **Counting takes a few seconds for each step,** and is lost as soon as the counters leave. Otherwise one glance would be enough for the whole night.
- **Ships need a jetty,** then five seconds of bright light, and only come in if the village has what they want. Burning for one raises the lamp by itself and lowers it again.
- **Five crews.** Petrel brings food for driftwood, Gannet driftwood for food, Marigold oil for food. Sovereign (oil for driftwood) and Albion (driftwood for oil) pay a full store and, from night 5, leave with a person: whoever is best at pressing or gathering, wherever they are working that night. Sovereign already calls on night 4, when she takes nobody.
- **Hiring is never random.** The first time is a surprise, hinted at on her card. After that the card says it.
- **Good standing** means a crew was brought in the last time it called.
- **A rule stands until the tide,** so it cannot be switched on and off to dodge its cost.
- **Nights get longer** (about 3 to 6 minutes), because later nights hold more.
- **Nothing punishes a banked lamp or an empty larder for good.** Hungry people work slower. Nobody leaves over it.

## 2026-12-29: Two places where the PRD disagrees with itself

- **The first two rules.** The PRD's second rule only matters in the cold hours, which arrive on night 6. The prototype uses the first and third rules on its table, which both work on night 5.
- **The tide as a figure.** One table gives it to three counters, from night 3. Another holds it back to night 6. The prototype follows the counters.

## 2026-12-29: Stock, hand work and people share one row

The first layout had a strip of stores, a row of hand buttons and a list of jobs, and works were always below the fold. Now each stock is one row: the button works it by hand and shows how much there is and who is on it, with the job's minus and plus beside it. Nothing was removed.

## 2026-12-29: TypeScript, Vite and Vitest, with no interface library

- **TypeScript in its strictest mode** is mature, runs directly in a phone browser, and catches a missing case when a work, crew or rule is added.
- **Vite** turns it into three small files that work offline. **Vitest** runs the tests. **happy-dom** stands in for the browser in one of them.
- **No interface library.** The screen has a fixed set of parts that are built once and then only touched where something changed, which keeps it quick on a phone.
- Rejected: plain JavaScript in one file, as before (no type checks, and hard to test the rules apart from the screen). React or similar (a second copy of the screen in memory ten times a second, for no gain). A game engine such as Godot (a download of many megabytes before the first tap, for a game made of text and buttons).

## 2026-12-29: Rework in place, with separate saves

The rework replaces the old single `index.html` on this branch, and the old game stays in the history of `main`. It saves under new names, so it never touches saves from the live game. The offline cache only clears this game's own old caches, because other games share the same web address.
