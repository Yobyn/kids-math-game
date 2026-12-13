# Where the game stands, and what a finished product still needs

A working note for whoever (or whatever) picks this up next. The improvement
routine reads this before each run, picks from it, and updates it afterwards.

Last surveyed: 2026-09-23. Four things landed that day: an audit of this
whole file, the coin-picking question, the result screen's own memory, and
the first load being cut by 85 kB.
Every claim here was checked against the code that day and every number in it
re-measured — sixteen runs had written into this file and none had ever gone
back. What that cost is recorded under "What the audit found", at the end.

## What works today

- Login and registration against a small Express backend, JWT in `localStorage`.
- Grade (1-10) and difficulty (easy/medium/hard) selection, both reachable by
  keyboard and sized for small hands.
- Ten-question rounds, with a bonus for streaks and two attempts per question.
  Groep 3 and 4 (grades 1 and 2) are asked what a Dutch school sets them at
  that moment of the school year (docs/CURRICULUM-NL.md); grades 3 and up
  still get the old `+ - × ÷` scaled by grade and difficulty, until their
  groep is built. Signs are written as in class: × and : (÷ in English).
- Touch number pad on phones and tablets, so the OS keyboard never covers the
  question. Haptics on key press and on answers.
- A wrong answer shows the correct one with effort-focused encouragement.
- Money is a taught strand, not a themed sum: coins and notes on the table to
  count from grade 1, combining coins into an amount, totals and change, and
  the decimal €.p form from grade 4 — with a decimal point on the keypad to
  type it. Money questions carry their own worked line. From grade 2 a child
  is also asked to PUT COINS DOWN to make an amount, tapping them from a
  tray, where any combination that comes to the amount is right.
- English, Dutch and Spanish, chosen in the header and remembered between
  visits.
- Installs to a home screen (manifest, maskable icons, standalone display) and
  keeps working offline through a versioned service worker.
- Rounds are remembered (last 20, in `localStorage`), and the result screen
  shows a personal best — beaten, or quietly displayed when it was not.
- A question missed twice comes back two questions later in the same round,
  once, the way a flashcard goes back a few cards from the front — and is
  kept for a LATER DAY, where it returns near the start of a round (never
  first). Never the same day it was missed: see spacing, below.
- A round track: one pip per question, lit in the ring's colours as the child
  goes through them, beside the score. The end of a round is a reward screen: the
  child's own character in the ring, up to three drawn stars, praise for the
  work, and tiles of what they did (how many right, the XP it paid, and a
  new best only when it was one). It shows no percentage and no score table.
- A child picks their own sounds from the header: Chimes, Marimba, Retro,
  Bubbles or Space, or none (which turns haptics off too). Each set has a
  sound for a right answer, a gentle try-again, a key press, each star as it
  lands, and the end of a round. Remembered between sessions.
- Drifting math symbols behind every screen; everything motion-related
  respects `prefers-reduced-motion` — in CSS now, with no animation
  framework in the bundle at all.
- The screens that are not the game — the character, progress, the
  scrapbook, the grown-ups' screen and registration — are fetched when a
  child opens them. The game itself is in the first load, so nothing is ever
  waited for between one question and the next.
- A round survives being interrupted: it is written down after every
  question and whenever the page goes away, and offered back — never
  restored silently — for four hours. So does the END of a round: a result
  the child never got to see is shown again, and offered from the grade
  screen, without paying for the round twice. Until questions run 32 that
  only held for a reload: back onto the result in the same session paid
  the round again. Now a round is paid once whichever way the child comes
  back, and the wait after a last miss never moves a child who has already
  seen the result.
- Fits a phone on its side, a large tablet, and a device with a notch;
  pinch zoom works.
- A new version never takes over unannounced: it waits, the child is told
  between rounds, and nothing changes until they say yes.
- A book of what actually happened, at `/scrapbook`: the events a child was
  here for, the things they won and the day each arrived, their best round
  and the earliest one still remembered — newest first, with nothing to
  complete and no count of what is left.
- The character has a face of its own: six skin tones, four face shapes, four
  eye shapes, four mouths, nine hair styles and three hair textures that
  compose with all of them, plus hair and eye colour. The page is three
  sections a child moves between rather than one long scroll. It is drawn
  from an SVG sprite, shaded, and the hair is fitted to every face shape.
- On the dressing-up screen the character is 3D: a toon-shaded boy or girl
  about seven heads tall (the boy from Yobyn's reference), on a glowing stand
  that a child drags round, or turns with two buttons, to see from every
  side. The camera closes in on the head while a face or hair is being
  chosen. Every face, hair style, texture, hat, pair of glasses and top is
  built to fit, and tested on every combination, on both figures.
- The particle field answers a tap: a small burst of its particles under the
  finger, apart from the full-field surge that a correct answer earns.
- 1,497 unit tests, 200 build-script tests and 39 server tests, run on every
  PR by GitHub Actions alongside the build.
- THE UNIT SUITE RUNS TWICE: once on the machine's own clock and once with
  `Date` moved on more than a year (`npm run test:future`). A test that writes
  today's date down passes on the day it is written and fails weeks later on a
  branch nobody has touched — which is not hypothetical, see the audit.
- 91.8% of statements covered (85.5% of branches).

## What school asks (Yobyn, 2026-10-06)

"The look and feel looks good, now we need to focus on the questions them
self and the level of the questions, they need what is actually asked in
school." He chose the Dutch basisschool, groep 3 to 8, all of it. The map and
the build order are in **docs/CURRICULUM-NL.md**: grade N is groep N + 2, the
difficulty is the moment in the school year (easy the start, medium the
middle, hard the end), one groep per run.

- **Groep 3 and 4, the plain sums: DONE (2026-10-06).**
  `src/app/teaching/school/groep.ts` (lazy, in the round's chunk) makes each
  topic the way it is taught: within 10 with small numbers, the teens without
  and then through the ten, doubles, jumps of ten; T±T, TE±E, TE±T, TE±TE and
  hundreds; the tables of 1, 2, 5 and 10 and then 3 and 4, and dividing that
  comes out. A round mixes the topics of its moment, the new ones twice as
  often as the ones they build on. Before this a grade-1 child was only ever
  asked to add within 10 and met × in grade 5 and ÷ in grade 7, two and four
  years after school teaches them. In Dutch the grade cards now say Groep 3
  ... Groep 8, Klas 1 ... Klas 4; "Groep 1" had told a Dutch child the sums
  were for four-year-olds. The sign on the question is × and : (÷ in
  English) and a real minus, where the screen used to show `*` and `/`.
  The tests hold the curriculum's facts, not the code's: "without crossing
  the ten" keeps the ones under ten, "through the ten" goes past it, the
  tables are only the set for that moment, every answer is whole and never
  below nought. They found one slip on the way: TE − TE through the ten was
  making "80 − 24", a round ten, not two two-digit numbers.
  Mutation sweep: 55 mutants over the generators, the groep names and the
  sign, 53 killed. The first pass left six alive and each became a test
  (a sum that lands on the ten is not "without crossing", sharing out by 1,
  new topics outweighing what they build on, the badge number). The other
  two were bounds tighter than school's own (23 + 16, 52 − 47), so the code
  took the mutant.
- **The written forms of groep 3 and 4: DONE (2026-10-06).** The sums
  the workbook writes another way than "7 + 5 = ?": aanvullen (7 + ? = 10)
  from the middle of groep 3; splitsen (8 = 5 + ?), dubbel 7 and de helft
  van 16 to 20 at its end, revisited at the start of groep 4; dubbel and
  helft to 100 at the end of groep 4. The answer box sits where the "?" is.
  A question carries its form (question/sum-form.ts) but keeps the sum
  whose answer is asked (7 + ? = 10 is kept as 10 - 7, de helft van 16 as
  16 : 2), so marking did not change at all; the form only says how it is
  written, and travels with the question through a saved round, a fact
  missed for another day (whose identity includes it: knowing 10 - 7 is
  not knowing 7 + ? = 10) and the replay of either. After two tries the
  child sees the fact the form is taught through: 10 - 7 = 3 for
  aanvullen, 7 + 7 = 14 for dubbel, 8 + 8 = 16 for a half. The tests read
  every generated sum back as it is written, put the answer in the box
  and check the sum is then true (and not with one more). On a 320px phone
  "de helft van" broke over three lines beside the sum; the words are one
  phrase now, a little quieter than the numbers.
  Mutation sweep: 33 mutants, 32 killed first time; the one that lived (the
  grown-ups' list losing a form's worked line) has its test now.
  Not yet: aanvullen tot 20 and to the next ten (34 + ? = 40), splitsen
  above 10.
- **Groep 5, the first half: DONE (2026-10-06).** Grade 3 is groep 5 now.
  The start of the year is groep 4's end; the middle brings the tables of
  6, 7, 8 and 9 and sharing out within them (all ten known), + and - to
  1000 without going through a ten or a hundred (340 + 250, 563 - 30),
  times a ten (7 × 20) and a third, a quarter or a fifth of an amount (a
  new written form, ⅓ van 27, kept as 27 : 3); the end brings + and - to
  1000 through a ten or a hundred (458 + 189, 823 - 684) and a ten-and-ones
  times a digit (4 × 21). The tests read every sum's columns to check it
  does or does not go through a ten, and caught one slip on the way:
  turning 4 × 50 into 4 × 51 went past the cap of 200. The fraction is set
  as big as the numbers; at first it was part of the small word "¼ van",
  so the one thing the sum is about read smallest on the card.
  Mutation sweep: 25 mutants, 23 killed. Of the two that lived, one was a
  real gap (a "¼ van" question in a round put down halfway would have come
  back as a plain 20 : 4; every form the topics make is now read back in a
  test) and one was a rule that changed nothing (no round hundreds in a sum
  to 1000; 340 + 200 is a fine sum), so the rule went.
  STILL TO DO for groep 5: dividing with a remainder (23 : 4 = 5 rest ?)
  and measures (3 m = ? cm, 2 uur = ? minuten), each a form of its own.
- **Groep 5, the second half: DONE (2026-10-06). Groep 5 is complete.** At
  the end of the year: dividing with a remainder, 19 : 3 = 6 rest ?, the
  whole part on the card and the box for what is left over (the one sum
  with a sign of its own, %, since no other sum's answer is a remainder;
  worked as 3 × 6 = 18 → 19 − 18 = 1), and measures into a smaller unit,
  3 m = ? cm, 2 km = ? m, 4 kg = ? g, 2 uur = ? minuten, the unit after
  the box as in the workbook (kept as 3 × 100; worked as 1 m = 100 cm →
  3 × 100 = 300). Units are symbols; hours and minutes are words in all
  three languages, and English writes the remainder 25 ÷ 6 = 4 r ?.
  Everything fits a 320px phone. Mutation sweep: 21 mutants, 21 killed.
  Not yet: measures the other way (300 cm = ? m), litres.
- **Groep 6, the first half: DONE (2026-10-06).** Grade 4 is groep 6 now.
  The start of the year is groep 5's end. The middle: +/− to 10 000 in
  columns (2345 + 1678, 5003 − 2468: two four-figure numbers, something
  carried or borrowed, `carries` reading four columns), a two-figure number
  times a table up to 600 (25 × 8) and sharing out past the tables (96 : 4,
  150 : 6, whole, between 10 and 50). The end: TE × TE (23 × 14) and
  rounding to tens and hundreds, a written form with its own sign ≈ under
  the heading "Rond af op tientallen" (on a line of its own: after the sum
  it ran 38px off a 320px card), a 5 going up. The worked line now splits a
  two-figure number in tens and ones (26 × 10 = 260 → 26 × 4 = 104 →
  260 + 104 = 364), shares out a handy part first (120 ÷ 4 = 30 → 20 ÷ 4 =
  5 → 30 + 5 = 35) and rounds by the figure after the place (7394: 9 ≥ 5 →
  7400). The question card now wraps rather than overflowing, and on
  phones up to 360px its sides and gaps are a little narrower, so 4518 +
  1467 = stays on one line; no card of groep 3–6 wraps or overflows at 320
  or 360px in nl/en/es. Mutation sweep: 46 mutants, 46 killed.
- **Groep 6, fractions and area: DONE (2026-10-07).** In the middle of the
  year, more than one part of an amount (¾ van 20, ⅖ van 35, ⅞ van 40: a
  fraction in its simplest form, of an amount that shares out whole, each
  part 2 to 10) and the same fraction over a bigger denominator (½ = ?/8,
  ¾ = ?/12, up to 20). At the end, the area of a rectangle under the
  heading "Oppervlakte van de rechthoek": 6 m × 4 m = ? m², whole metres,
  longer than wide. A sum keeps two numbers, so the number under a
  fraction's line lives in the form's name (van-4, gelijk-4); ¾ van 20 is
  kept as 5 × 3 and ¾ = ?/12 as 3 × 3, so marking stays one
  multiplication. Worked as 20 : 4 = 5 → 3 × 5 = 15 and 4 × 3 = 12 →
  3 × 3 = 9. The end of groep 6 keeps practising everything new in its
  middle. Every card fits a 320px phone on one row in nl/en/es
  (11 m × 9 m = ? m² the widest). Mutation sweep: 32 mutants, 29 killed
  at once; two survivors (¾ van 4, a part of one; the end of the year
  dropping ½ = ?/8) each got a test, and one is equivalent (a fallback
  denominator for a form name without a number, which none is).
- **Groep 6, decimals: DONE (2026-10-07). Groep 6 is complete.** At the
  end of the year, adding and taking away tenths: 0,3 + 0,4, 1,5 + 2,7,
  2,4 − 0,8, below 10, never a whole number in the sum. Kept as whole
  tenths (3 + 4), so nothing is a float on the way: a typed "0,7", "0.7"
  or ".7" is read as 7 tenths and "0,75" as no number of tenths at all.
  Written as the child's school writes it: 0,7 in Dutch and Spanish, 0.7
  in English, on the card, in the box as it is typed, in the answer given
  after two tries and in the worked line (15 + 27 = 42 → 1,5 + 2,7 = 4,2);
  the keypad's decimal key shows a comma there. A box that takes a decimal
  is now a text box: a number box empties itself on "0." halfway through
  typing 0,7, which had been blanking the decimal money answers too (€3.40
  typed as 3, point: an empty box). The card's box rules were written for
  number boxes, so they now match its one input whatever its type (the
  text box had fallen back to the browser's width and wrapped below the
  sum). Mutation sweep: 31 mutants, 28 killed at once; two
  survivors got tests (the keypad showing a comma in English; the
  grown-ups' plan working 2,4 − 0,8 as an adding) and one was a guard that
  decided nothing, so it went.
  Money still writes €3.40 with a point in Dutch; a Dutch school writes
  €3,40. A follow-up, with the money strand's own words.
- **Groep 7, its whole numbers: DONE (2026-10-07).** Grade 5 is groep 7
  now. The start of the year is groep 6's end. The middle: numbers to a
  million rounded to thousands under "Rond af op duizendtallen"
  (345 678 ≈ ?, never already a thousand, the answer within the keypad's
  six figures), three figures times two in columns (124 × 36), a
  staartdeling by two figures that comes out whole (864 : 24), and 50%,
  25% and 10% of an amount (25% van 60, kept as 60 : 4, worked as
  25% = ¼ → 60 : 4 = 15). Numbers from 10 000 up are printed as a workbook
  prints them, the thousands set apart by a narrow space (345 678), on the
  card, in the answer given after two tries and in the rounding line;
  four figures stay together. Every card fits a 320px phone on one row in
  nl/en/es. The end of the year practises the middle's new topics until
  its own (ratios, the metric system, a decimal times a whole number,
  discount) are built. Mutation sweep: 30 mutants, 29 killed; the survivor
  caps a staartdeling's answer at 40 rather than 60, a choice of range no
  curriculum fact decides.
- **Groep 7, decimals: DONE (2026-10-07).** In the middle of the year, a
  comma number times 10, 100 or 1000 (4,5 × 10, 3,45 × 100) and a whole or
  comma number shared by them (72 : 100 = 0,72, 4,5 : 10 = 0,45, never more
  than three figures after the comma). At the end, a comma number times a
  whole one (2,5 × 4; 1,25 × 8 = 10, a quarter or three quarters times 4
  or 8) and the metric system with a comma (2,5 km = ? m, 3,5 kg = ? g,
  1,5 l = ? dl, 4,5 m = ? cm); the end now has its own new topics and keeps
  practising the middle's. The tenths of groep 6 became a general rule: a
  comma sum is kept as whole numbers counted in tenths, hundredths or
  thousandths (forms komma-2, komma-3 and the comma measures; `placesOf`
  says which), written by `decimal` (345 hundredths as 3,45, 34500 as 345)
  and read back by `typedDecimal` ("0,72" or "0.72"; nothing finer than
  the sum counts in). Worked lines count in the number's own unit
  (25 × 4 = 100 → 2,5 × 4 = 10) or read a share back as the times it
  undoes (0,72 × 100 = 72 → 72 : 100 = 0,72). Every card fits a 320px
  phone on one row in nl/en/es; typed on the keypad the box shows "0,"
  after 0 and the comma. Mutation sweep: 33 mutants, 28 killed at once;
  the five survivors each got a test (only one figure after the comma in
  3,45 × 100; two in a number shared by 100; ,50 and × 3 among the
  quarters of 1,25 × 8; and the comma key offered only on tenths, which
  would have left 72 : 100 untypeable).
- **Groep 7, fractions, ratios and discount: DONE (2026-10-07). GROEP 7 IS
  COMPLETE.** The middle of the year adds fractions with the same
  denominator added and taken away (2/8 + 3/8 = ?/8, the box the new
  numerator over the same denominator, kept as 2 + 3; the answer a part of
  a whole, never nothing and never a whole) and a fraction written as a
  decimal (¾ = ?, answered 0,75 with the comma key; halves, quarters,
  fifths and a tenth, kept as 25 × 3 in hundredths). The end adds a ratio
  worked through the price of one ("3 pakken kosten €6" as the heading,
  7 pakken = €? under it, kept as 7 × 2, worked 6 : 3 = 2 → 7 × 2 = 14)
  and a discount ("20% korting: wat betaal je?" over €45 → €?, 10/20/25/50%
  of a whole-euro price from €20 to €200 that comes out whole, kept as
  45 − 9, worked 45 : 5 = 9 → 45 − 9 = 36), and keeps practising the
  middle's new topics. Words "packs/cost/off: what do you pay?" in nl, en
  and es. Same-denominator fractions keep one figure under the line
  (4, 5, 6, 8): with tenths or twelfths, 7/12 + 4/12 = ? / 12 wrapped onto
  two lines of a 320px phone; they come when a fraction is drawn over its
  line. A discount is worked in two steps so the line fits a phone. Every
  card fits a 320px phone on one row in nl/en/es. Mutation sweep: 45
  mutants, 43 killed at once; the two survivors each got a test (prices
  that vary as a shop's do, not only €100 and €200; a fraction taken away
  written with a minus for the grown-ups); six more on the code changed
  after it, all killed.
- **Bonus game, step A: DONE (2026-10-09).** Yobyn: "a side bouncing ball
  game for bonus points once they have completed a round of questions",
  Pong style, "keep the particles effect of the game". `/bonus` is its own
  lazy screen (bonus/): a ball bounces off the walls and the top, the child
  slides a paddle along the bottom with a finger or the arrow keys, every
  bounce off the paddle is a point, and it ends on a miss or after 30
  seconds with "Goed gespeeld!" and the points. The rules are in
  bonus/pong.ts, free of the DOM (bounce angle by where the ball meets the
  paddle, up to 60°; 6% faster per hit up to 2.2× the start; physics in
  steps of at most 1/240 s, so a fast ball never passes through the
  paddle). The board is see-through over the particle field and sized to
  the height left on the screen; a hit swells the field and throws the tap
  sparks from where the ball struck (FieldPulseService), the ball and
  paddle are drawn in the field's colours, the ball with a short tail.
  Under reduced motion the ball is slower and has no tail. Words in nl, en
  and es.
- **Bonus game, step B: DONE (2026-10-09).** A finished round leaves one
  ball game (`ProgressService.grantBonus`; a round left half way never
  reaches the result, so it earns none, and two rounds in a row still
  leave one). The result screen offers it as "🏓 Balspel" while it is
  there; Start spends it, so leaving half way does not buy another go;
  opening it without one goes back to the grade screen. As it ends it pays
  two XP per bounce, at most `BONUS_XP_CAP` (10 since 2026-10-10; was 5), in levels/level-curve.ts:
  half the least any round pays, so the sums stay the way to climb.
  Opening it lets the round's score go first, so coming back to the result
  screen cannot bank the round twice. It is called "Balspel", not "bonus",
  because the result screen keeps its rule against test words.
- **Bonus game, step C: DONE (2026-10-10). THE BALL GAME IS COMPLETE.** A
  paddle hit blips softly through the child's own sound set (`playTap`;
  nothing when sound is off). The middle of the paddle is drawn in the
  colour of the top the child's character wears, the colour they picked
  for it or its own (bonus/paddle-colour.ts; the field's colours end to end
  without one). The end swells the whole field (`pulse(1)`) and throws
  sparks from six places round the ball, with the correct-answer sound
  when the ball was kept up at least once.
- **Each character levels on its own (2026-10-10).** Yobyn: "when you level
  you only level that avatar, because if you switch now you can have all
  unlocked". Experience is kept per family (levels/family-xp.ts, stored as
  `familyXp:<owner>`): a round and the ball game pay the character being
  played, and its stage, level and wardrobe come from its own experience.
  A family never played starts at stage 1. The one shared number from before
  goes, once, to the character the child had then, so nobody's character
  shrinks; a synced copy from an older device is read the same way. Two
  devices take the higher per family; a guest signing up adds per family.
- **Quicker climbs (2026-10-10).** Yobyn: "can we increase the XP so it a bit
  easier to lvl so users unlock things quicker?", now each character climbs
  on its own. A round pays twice what it did (20 for finishing, 4 per right
  answer) and the ball game 2 per bounce up to 10. The ladder is unchanged,
  so nobody's level moves on the day. With good rounds (8 of 10): level 5 in
  5 rounds, stage 2 (level 10) in about 21, stage 3 (level 15) in about 41,
  roughly half as many as before.
- **Ball game: the speed ends it, not a clock (2026-10-10).** Yobyn: "remove
  the time keep it in the back for 5min don't show it and make it so that the
  ball speed increases overtime". No clock on screen. The ball's speed comes
  from the time played (`speedAt` in bonus/pong.ts): it doubles every 45 s
  (60 s under reduced motion) up to 24 times the start, about 12 board
  heights a second, reached after about 3.5 minutes. The five minutes are a
  hidden backstop. Measured: a paddle following the ball a fifth of a second
  late missed at 56 s; one following instantly, at 208 s on the top speed.
- **A second bonus game, Springbal (2026-10-10).** Yobyn: "another where the
  two ball games will be randomly selected ... a ball that rolls horizontally
  over the screen and the user needs to bounce the ball to avoid obstacles,
  obstacles placed randomly on the ground, in the middle of the air and at
  the top"; then "rather not increase the speed but have an end flag, after
  random time between 20 secs and 2 min". A finished round now earns ONE of
  the two games, picked at random and kept with it (bonus/bonus-games.ts;
  a bonus stored before this reads as the paddle game). The result button
  says which: 🏓 Balspel or 🏀 Springbal. Springbal (`/bonus/jump`, rules in
  bonus/jumper.ts, free of the DOM): the ball rolls at one steady speed; a
  tap, Space or the up arrow bounces it, always as high. Ground blocks must
  be bounced over; blocks in the middle of the air and hanging from the top
  are rolled under, and a bounce runs into them. Every block passed is a
  point, paid like the paddle game's. There is always a whole bounce of
  space between blocks, so a perfect player can always get through (a test
  plays one to the latest flag). The finish flag comes in at a random moment
  between 20 s and 2 minutes; reaching it ends the game with "Je hebt de
  vlag gehaald!", a crash before it with "Goed gespeeld!". The paddle game
  keeps its speed-up.
- **Groep 8, the start and the middle: DONE (2026-10-10, night run step D).**
  B = groep 7's end. M = any percentage of an amount through 10%, 5% or 1%
  (`procent-via-*`), what percentage (`welk-procent`), bigger fractions of
  amounts, scale (`schaal-*`) and the mean (`gemiddelde-3/4`, the list made
  from total and count by `meanList`). Every new card measured on one line
  at 320 and 360px in nl, en and es. See docs/CURRICULUM-NL.md, build
  order 6.
- **Groep 8, the end: DONE, GROEP 8 COMPLETE AND UNLOCKED (2026-10-10, night
  run step E).** Volume (`inhoud-*`), litres (`m3-l`, `l-cm3`), time spans
  (`tijdsduur`), speed (`snelheid`) and temperatures below nought
  (`temperatuur-op/af`). `LAST_READY_GRADE` is 6: groep 3 to 8 are open,
  klas 1–4 still locked. Next: step F (money only where it is taught: a
  groep 8 round at the end of the year still asks coin questions).
- **Money only where it is taught: DONE (2026-10-11, night run step F).**
  The money strand (coins, totals, change) is asked in groep 3 to 6 only
  (`teachesMoney`, `LAST_MONEY_GRADE` 4 in teaching/money.ts). From groep 7
  money is the setting of korting and pakken sums. Measured in the browser:
  a groep 8 round, 0 money questions in 200; groep 6, 46 in 200. Next: G,
  klas 1, starting with the klas 1–4 plan for Yobyn.
- **Klas 1–4 plan written (2026-10-11, night run step G, part 1).** In
  docs/CURRICULUM-NL.md, by moment, for HAVO/VWO (assumed: Yobyn has not
  named another stream). Sent to Yobyn before building on it; the next run
  builds klas 1 from it unless he changes it.
- **Klas 1: DONE AND UNLOCKED (2026-10-12, night run step G).** Numbers below
  nought (`negatief`), the order of operations (`voorrang-*`, `haakjes-*`),
  unlike fractions (`ongelijk-*`), a fraction times a number (`keer-*`),
  formulas (`formule-*`) and rounding to one decimal (`afronden-decimaal`).
  `LAST_READY_GRADE` is 7: groep 3 to 8 and klas 1 are open. A wrong answer
  below nought is shown with a real minus (−5). Next: step H, klas 2.
- **Klas 2: DONE AND UNLOCKED (2026-10-12, night run step H).** Powers
  (`macht-*`), roots (`wortel`), equations (`vergelijking-*`), brackets
  filled in (`invullen-*`), a percentage on or off (`toename-*`,
  `afname-*`), Pythagoras (`pythagoras-*`) and triangles (`driehoek`).
  `LAST_READY_GRADE` is 8: groep 3 to 8 and klas 1 and 2 are open. Next:
  step I, klas 3 and 4.
- **Klas 3 and 4: DONE, EVERY YEAR OPEN (2026-10-13, night run step I).**
  Klas 3: equations with brackets and on both sides, powers below nought,
  scientific notation, a growth factor, x² = 49. Klas 4: quadratics by
  factorising, growth over two steps, roots made simpler, sin/cos/tan with
  nice ratios, formulas rearranged, percentages over two steps.
  `LAST_READY_GRADE` is 10: nothing is locked. The grade screen's lock stays
  (`readyUpTo`), tested with a lower value. The old generic generator is
  removed: Yobyn's "Klas 4 Uitdaging is asking me 12 / 4" can no longer
  happen, and a test says so. Next: the routine's last part, one small
  phone improvement at a time.
- **Phone improvement 1: the ball game and Play Again apart (2026-10-13).**
  The game walked through as a child at 320, 360 and 390 wide in nl, en and
  es; most of what showed up is already in an open PR (the header in a
  round #88, Check Answer on a short phone #89, the progress gutter #93,
  the climbs #102). Not covered by any: at the end of a round the ball-game
  button and Play Again touched, 0px apart at every phone width and in
  every language, each as wide as its own words (on a tablet, side by side
  with nothing between). A thumb on the seam started a new round instead
  of the game just earned. They now share a width (16rem) with 16px
  between them, one over the other on every screen.
- **Phone improvement 2: the whole bonus board on a short phone
  (2026-10-13).** Both ball games looked at on 320 × 568 (iPhone SE size),
  360 × 640 and 390 × 844 in nl, en and es. On the shortest, the header and
  the score left 246px for a board that is never under 280px, so its bottom,
  where the paddle slides and Springbal rolls, ran 20px past the screen; a
  drag on the board cannot scroll (it steers), so a child could not bring it
  up mid-game. Now Start scrolls the page just far enough to show the whole
  board and a 16px margin, never pushing its top off (`bonus/board-view.ts`);
  the score stays in view above it. On taller phones it moves 2px at most.
- **The games, more and better (Yobyn, 2026-10-13): "for the next few days
  focus on adding one game and improving the game play of the games and the
  look and feel."** The plan, one step a run (twice a day now): J a third
  game, K its polish, L the three games' shared look (how-to-play pictures,
  3-2-1, a floating +1, each game's best), M Balspel's play, N Springbal's,
  O a look of its own for each.
- **J. Ballonnen, the third bonus game: DONE (2026-10-13).** Balloons float
  up from the bottom of the board and a tap pops one for a point (a tap
  counts a little outside it: a finger is not a pin). One that floats off the
  top is missed; three hearts fade as they go, and the third ends the game.
  Otherwise its finish comes at a random 20 s–2 min like Springbal's flag:
  no more balloons come and it ends when the last has gone, with no clock
  shown. They rise at one steady speed all game (about 3.5 s across), and
  come more often as it goes, from one every 1.4 s to one every 0.6 s after
  a minute, never faster. Rules in `bonus/balloons.ts` (DOM-free, tested);
  the screen at `/bonus/balloons` in the bonus chunk, with the particle field
  through the board, a pop swelling it and sparking where the balloon was.
  One of three games now offered at random after a round (🎈, "Ballonnen" /
  "Balloons" / "Globos"); XP like the others, capped. Calm under reduced
  motion: slower, fewer, no sway. Next: K, the balloons drawn as balloons
  and a pop that bursts.
- **K. Ballonnen polished: DONE (2026-10-14).** The balloons are drawn as
  balloons: skin lit from the top left in the field's colour where they
  are, a shine, a knot, and a string that trails the sway. A pop bursts the
  balloon into eight curled pieces that fly out, slow, drop a little and
  fade in under half a second (`bonus/pop-burst.ts`, DOM-free, tested; none
  under reduced motion), with a soft falling pop in each of the five sound
  sets (`pop` in sound/sound-sets.ts: shorter and quieter than a right
  answer, louder than a key press, silent with no sound). The end is the
  biggest of the three games: two rings of sparks, and every balloon still
  up bursts with its own spark, so the end card no longer sits over frozen
  balloons. Next: L, the three games' shared look.
- **L. The three games' shared look and feel: DONE (2026-10-14).** Each
  start card shows how to play as a small moving picture above the words
  (`bonus/how-to-play.component.ts`: the ball dropping onto the sliding
  paddle, the ball hopping a block, a balloon rising to a tapping finger;
  still under reduced motion). Start counts 3-2-1 big over the board before
  anything moves: the ball stays put (the paddle can already be placed), a
  tap does not bounce, no balloon comes. Every point floats a "+1" up from
  where it was scored and fades (only fades under reduced motion). The end
  card shows that game's best so far for this child, and "🏆 Nieuw record!"
  with a pop when the game just played beat an earlier best (the first game
  sets a best, it beats none). Shared rules in `bonus/game-feel.ts`, bests
  in `bonus/bonus-best.ts`, both in the bonus chunk; the progress service
  only names the child's key (`ownerKey`). Cards now sit in the middle of
  the board so the taller start card fits a 282px board. Next: M, Balspel's
  play.
- **M. Balspel's play: DONE (2026-10-15).** Played first on a 360px phone
  with a finger that follows the ball a beat late: the paddle jumped to the
  finger, up to 76px in one frame; the first ball appeared in mid-air; a
  wall bounce left no mark. Now the paddle glides to the finger (most of the
  way in 0.04 s, never faster than 4 board widths a second: 22px a frame at
  most, quick enough for any ball; the arrow keys still put it straight
  there). During the 3-2-1 the ball waits on the middle of the paddle and
  moves with it, and is served up from there at 20°–40° as the count ends.
  A wall or the top glows where the ball strikes it, fading in 0.35 s (not
  under reduced motion; no sound or field pulse, which stay for points).
  Where the ball lands on the paddle still steers it. It still speeds up
  until lightning, and the five minutes stay hidden. Next: N, Springbal's
  play.
- **N. Springbal's play: DONE (2026-10-15).** Played first on a 360px
  phone, bouncing over what is on the ground: every obstacle the same plain
  bar, an empty sky, nothing to reach for, only things to avoid, and no
  weight to a landing. Now a star hangs in every second gap, at the ball's
  middle at the top of a bounce (`makeStar`, `STAR_EVERY` in jumper.ts): a
  bounce whose top comes at it, or a little early or late, takes it for a
  point with a chime, a +1 and sparks; a rolling ball never does. The
  obstacles look like what they are: a block on the ground (a lid, brick
  lines), a cloud in the middle of the air, a lamp hanging from the top (a
  cord out of a bounce's reach, the shade and a glowing bulb at the bottom
  of its box); each fills the box it can be struck in. The ball squashes
  for a moment as it lands (not under reduced motion). Played with a child
  bouncing over the ground blocks and up to the stars: 16 of 16 stars, 48
  points against 27 before, to the flag. A landing was missed on some board
  heights (the last step before it ended within half a pixel of the
  ground); it is now said on every height from 280 to 480px, tested frame
  by frame. The steady speed and the random flag stay. Next: O, a look of
  its own for each game.
- **O. A look of its own for each game: DONE (2026-10-16).** Each board
  now has a faint background, drawn on the see-through canvas so the
  particle field still shows through (`bonus/backdrops.ts`, DOM-free,
  tested; drawn in drawing.ts at 12–18% opacity): Balspel a court marked
  out (an inset outline, a half-way line, a centre circle); Springbal two
  rows of far-off hills that slide by slower than the obstacles, the far
  row slowest, repeating without a seam; Ballonnen four soft clouds
  drifting across and coming round again. Under reduced motion the hills
  and clouds stand still. The three balls are one family now: the same
  shine (`drawShine`), the trails they had, and the same squash
  (`squashScale` in game-feel.ts), which Balspel's ball now gets off the
  paddle as Springbal's does on landing. This ends the planned steps (J–O);
  from here each run plays all three on a phone and picks one game-play or
  look-and-feel improvement.
- **After O, run 1: one point is a point (2026-10-16).** All three games
  played to the end at 320, 360 and 390px in nl, en and es (27 games). A
  child who scored one point read "1 bonuspunten", "1 bonus points", "1
  puntos extra" on every end card. It now says "1 bonuspunt", "1 bonus
  point", "1 punto extra" (`bonus-point-won`); 0 and 2 or more stay plural.
- **After O, run 2: a balloon getting away is seen (2026-10-17).** Playing
  Ballonnen on a 360px phone: a balloon floating off the top cost a heart
  with nothing on the board to say so, and the heart above it faded
  quietly, easy to miss mid-game. Now where it left glows at the top edge
  in its colour with an arrow pointing out, fading in 0.9 s
  (`ESCAPE_LIFE`), and the heart it cost swells, wobbles and drops into
  its faded place (`.just-lost`; still under reduced motion).
- **After O, run 3: the board gets the header's room (2026-10-17).** Playing
  all three at 320 and 360px, the app header was 205px: greeting, three
  flags and sign-in, on two rows. At 320x568 every board was squeezed to
  its 280px minimum and still ran off the bottom, so the page scrolled the
  header away. During a bonus game the header is now the one row a round
  already has (`AppComponent.inPlay`, `.in-play`): the character and the
  sound button, 76px. Measured: at 320x568 the boards are 375 (Balspel),
  317 (Springbal) and 360px (Ballonnen) tall, all on screen. At 360x640
  Balspel went from 318 to 447 and Ballonnen from 318 to 410. The result
  screen and a phone on its side are unchanged.
- **After O, run 4: Springbal answers a thumb anywhere (2026-10-18).** All
  three played at 320, 360 and 390px in nl, en and es (27 games, no
  errors). Springbal is about square, so on a phone held upright its board
  ends 200–270px above the bottom of the screen, where a thumb rests one-
  handed, and a tap there did nothing: the ball rolled into the block. Now
  a tap anywhere on the screen bounces the ball
  (`JumpComponent.onPointerDown` on the window, in place of the canvas's
  own handler). A tap on a button, a link or the header still belongs to
  that control, so the sound button opens its picker without a bounce.
- **After O, run 5: a gold star balloon in Ballonnen (2026-10-18).** All
  three played at 320, 360 and 390px in nl, en and es (27 games, no
  errors), and Ballonnen once more by hand, popping each balloon half way
  up. Every balloon looked alike and was worth one point, so a long game
  had nothing to look out for. Now every eighth balloon (`STAR_EVERY`) is
  gold with a white star on it, the gold of Springbal's stars, and worth
  three (`STAR_POINTS`). It rises at the same steady speed as the rest,
  and getting away costs a heart like any other. Popped, it floats "+3",
  bursts into gold pieces and chimes like a Springbal star instead of the
  soft pop. The star outline is now one shared helper (`starPath` in
  drawing.ts) for both games. The XP cap is unchanged.
- **After O, run 6: more sky in Ballonnen (2026-10-19).** All three played
  at 320, 360 and 390px in nl, en and es (27 games, no errors). Ballonnen's
  board was at most 1.25 times as tall as wide, so it left 150px (360x740)
  to 218px (390x844) of empty screen below it. It may now be as tall as
  Balspel's, 1.6 times its width (`BOARD_SHAPE`), when the phone has the
  room. Measured: 360x740 410→525px, 390x844 448→573, 360x640 410→447,
  320x568 360→375; a phone on its side is unchanged. A balloon still takes
  the same time to cross the board (`RISE`), so the game is no harder.
- **After O, run 7: Start on screen with the phone on its side (2026-10-19).**
  All three played at 320, 360 and 390px in nl, en and es (27 games, no
  errors), and on their sides at 740x360 and 844x390. Held sideways, the
  board (never under 280px) runs past the screen, and the start card's
  Start button with it. Measured: at 740x360 it sat at 348–396px, 12px of
  it showing; at 640x360 and 568x320 it was wholly below the screen. A
  child had to find it by scrolling. Each game now brings the whole board
  up as it opens (`showWholeBoard` in `ngAfterViewInit`), as it already
  did at Start. Measured after: Start at 249–297px of 360 (640 and 740
  wide), 209–257 of 320, and 279–327 of 390, all three games. Upright
  phones whose board fits are left where they are.
- **After O, run 8: Balspel steers from a thumb below the board (2026-10-20).**
  All three played at 320, 360 and 390px in nl, en and es (27 games, no
  errors). Balspel's paddle followed only a finger on the board. On a
  phone held upright the board ends 40–90px above the bottom of the
  screen, and a thumb down there, under the paddle where it does not hide
  it, did nothing. Measured with real touch events at 390x844: a thumb
  sliding from left to right below the board left the paddle where it was.
  Now a finger anywhere off the board steers once the game is on
  (`BonusComponent.onPagePointer`). The page holds still under it while
  the game is on (`touch-action: none` on the page), so the slide is not
  taken as a scroll, and lets go at the end or when the screen is left.
  Buttons, links and the header keep their own presses, and a mouse steers
  off the board only with its button held. After: the paddle follows the
  thumb to where it stops, at 320, 360 and 390 wide.
- **After O, run 9: the bonus games buzz like a round does (2026-10-20).**
  All three played at 320, 360 and 390px in nl, en and es (27 games, no
  errors). A round ticks the phone for every key and pulses it for a right
  answer, but the three bonus games never buzzed at all. Now each point
  ticks it (`POINT_BUZZ`, 10ms, a key's): a Balspel bounce, a Springbal
  block or star, a balloon popped. A game with points ends on a right
  answer's double pulse (`END_BUZZ`). A balloon getting away is a soft
  40ms nudge (`MISS_BUZZ`), gentler than a wrong answer's 120ms. All of it
  goes through `SoundService.vibrate`, so nothing buzzes when the child has
  turned sound off. Checked by recording `navigator.vibrate` through whole
  games on a 360px phone, with sound on and off.
- **After O, run 10: a 3-2-1 after leaving mid-game (2026-10-21).** All
  three played at 320, 360 and 390px in nl, en and es (27 games, no
  errors). A child who left a game half way (another app, a notification,
  the screen locking) came back to it already moving, before they had
  looked. The frame clamp kept the game from jumping ahead, but nothing
  waited for the child. Now leaving gives the 3-2-1 again
  (`onVisibilityChange` in each game, on `document:visibilitychange`), and
  nothing moves until it is over. Balspel's ball waits on the paddle and is
  served again at the speed it had reached. Its trail is cleared so no
  streak is drawn. Springbal's world and Ballonnen's balloons hold still,
  and a tap in the count does nothing, as at Start. Before Start and after
  the end, leaving changes nothing.
- **After O, run 11: a 3-2-1 you can hear (2026-10-21).** All three played
  at 320, 360 and 390px in nl, en and es (27 games, no errors), and once at
  360px with reduced motion on. Every game starts with the 3-2-1, and since
  run 10 resumes with it too, but the count was a silent number that just
  changed. Now each number pops in (`.bonus-count`, a fresh element per
  number, so the animation plays again) with a soft tick, and play begins
  on a chime (`soundCount` in game-feel.ts: `playTap`, then `playStar(0)`).
  Under reduced motion the numbers do not pop, but the sounds stay. Sound
  follows the child's setting as ever. Checked on a 360px phone: Balspel
  and Ballonnen each heard tick, tick, tick, chime.
- **After O, run 12: Springbal wider where there is room (2026-10-22).** All
  three played at 320, 360 and 390px in nl, en and es (27 games, no
  errors), and on laptop screens (1280x720 to 1920x1080), as Yobyn's
  children play on his PC. All three boards were at most 480px wide. That
  suits upright Balspel and Ballonnen, but Springbal runs sideways and saw
  little of what was coming, on a laptop and on a phone held sideways
  alike. Its page may now be 760px wide (`.bonus-wide`). Its speed is in
  board widths a second (jumper.ts), so it plays the same, just bigger.
  Measured: 740x360 480x280→708x280, 844x390 →760x280, 1366x768
  480x528→760x575. Upright phones are unchanged, and Start stays on screen.
- **After O, run 13: three hearts in Springbal (2026-10-22).** All three
  played at 320, 360 and 390px in nl, en and es (27 games, no errors).
  Springbal ended at the first obstacle run into: every run scored 1 to 4,
  and the finish flag (20 s to 2 min away) was hardly ever reached. It now
  has Ballonnen's three hearts (`BUMPS_ALLOWED` in jumper.ts). Running into
  an obstacle costs one, and the ball rolls on through it. That obstacle is
  drawn faded (`HIT_FADE`) and scores nothing. The heart drops in the bar
  as in Ballonnen, and the field and the phone get a soft nudge
  (`BUMP_PULSE`, `MISS_BUZZ`). The third bump ends the run. The steady
  speed and the random flag are unchanged. Played after: the same 9
  Springbal runs that had all ended within 18 s, 6 of them still going at
  18 s.
- **After O, run 14: three hearts in Balspel too (2026-10-23).** All three
  played at 320, 360 and 390px in nl, en and es (27 games, no errors).
  After run 13 Balspel was the only game where one slip ended everything.
  A missed ball now costs one of three hearts (`MISSES_ALLOWED` in
  pong.ts). The heart drops as in the other two, the field and the phone
  get a soft nudge (`LOST_BALL_PULSE`, `MISS_BUZZ`), and the ball waits on
  the paddle through another 3-2-1. It is then served again at the speed
  it had reached, so it is still the speed that ends the game (Yobyn: "the
  user should fail on the speed not the time"), now at the third miss. The
  hidden 5-minute backstop is unchanged.
- **After O, run 15: "New best!" the moment it happens (2026-10-23).** All
  three played at 320, 360 and 390px in nl, en and es (27 games, no
  errors). Beating a best was only found out on the end card, after the
  game. Now the moment the score passes this child's best (`passesBest`
  in game-feel.ts, against `bonusBest` read at Start), "🏆 Nieuw record!"
  pops in on the board for 1.6 s (`.bonus-record`). It comes with a chime
  (`playStar(3)`), a swell of the field (`RECORD_PULSE`) and a right
  answer's double buzz. It comes once per game, in all three games,
  praising the game as the end card does. In a first game there is no best
  to pass, so there is no moment. Under reduced motion it does not pop.
- **After O, run 16: the last heart beats (2026-10-24).** All three played
  at 320, 360 and 390px in nl, en and es (27 games, no errors). Since runs
  13 and 14 all three games have three hearts, but nothing showed when a
  child was down to the last one. Now the last heart left beats gently
  (`.bonus-heart.last`, a double pulse every 1.1 s), the same in all three
  games. Under reduced motion it holds still.
- **The old phone-fit drafts, checked against today's game (2026-10-17).**
  Yobyn asked for the 21 drafts left open by the paused routine (#74–#125)
  to be kept if they still make the game better and closed if not. All 21
  were merged onto today's main, tested together (2214 specs, test:future,
  test:scripts, production build) and compared with main at 360x640 and
  320x568. Twenty are kept, and their own notes are in this file. Together
  they put Check Answer on screen on a 360x640 phone, where it was below
  the fold. They also put the title screen's languages on one row, fit all
  three climbs and six groups on screen, add page gutters and 48px sign-up
  targets, and stand ¾ = ?/12 as a fraction. #118 (keypad minus only on
  request) is closed: nothing asks for the minus, so it would have taken
  the key away from the klas 1–4 sums that have negative answers.
- **Years not built yet are locked (2026-10-09).** Yobyn: klas 4
  Uitdaging asked 12 : 4. Groep 8 and klas 1–4 still had the old generic
  sums, so their cards on the grade screen are locked ("🔒 Komt eraan",
  dimmed, not choosable, never offered to carry on in or suggested).
  `levels/school-year.ts` `LAST_READY_GRADE` says which are open;
  groep.spec.ts fails unless it matches exactly the grades whose sums are
  built, so building a year means unlocking it in the same change.
- **Verhaaltjessommen, part 1: groep 3 and 4 (2026-10-24).** Yobyn: focus
  on the questions asked to the kids. From the middle of groep 3 to the end
  of groep 4 about one sum in five is told as a short story with a picture
  ("🐦 Er zitten 7 vogels in de boom. Er komen er 5 bij. Hoeveel vogels
  zitten er nu in de boom?"), in nl, en and es. There are 13 stories
  (`teaching/school/story.ts`): four for adding, four for taking away, three
  for groups of, and two for sharing out. They use twelve first names,
  never two the same in one story, and "1 vogel" or "7 vogels" as each
  language says it. The story is still its sum: same numbers, same answer,
  and only the answer box shows. A story only takes a sum it can hold: no
  bus of 90 children, nothing written another way, nothing in hundreds. A
  round never tells the same story twice. After two misses the worked line
  starts with the sum ("7 + 5 = 12 → 7 + 3 = 10 → 10 + 2 = 12"). A missed
  story is saved as the plain sum, and a saved round tells the same story
  again (`question/story-pick.ts`). At 320x568 a story puts Check Answer
  28px higher than a plain sum does.
- **Verhaaltjessommen, part 2: groep 5 and 6 (2026-10-25).** About one
  sum in five is now told as a story through groep 6 too. There are 22 new
  stories, 35 in all:
  - the tables and bigger times sums: rows of chairs in the hall, zoo
    tickets, pages a day;
  - sharing out past the tables: tournament teams, jumble-sale euros;
  - sharing with something left over: eggs in boxes, groups in the PE
    lesson, sweets between friends. The answer is the remainder;
  - adding and taking away within 1000 and 10 000: saving up, a bike, a
    book's pages, the library, a stadium, steps;
  - measures (springtouw m→cm, wandelen km→m, meel kg→g, schoolreis
    uur→min);
  - a part of an amount said as a word ("Een kwart van hen heeft een
    hond");
  - area: the vegetable garden, a tiled floor.

  A story takes a written form only when it is made for it
  (`forms`). A measure or a part says only the first number, because
  100 cm in a metre is what is asked (`onlyFirst`). After two tries, the
  worked line writes the story's sum as the workbook does: "23 : 4 = 5 rest
  3 → 4 × 5 = 20 → 23 − 20 = 3", "3 m = 300 cm", "¼ van 20 = 5". Two
  groep 4–5 wordings are fixed: 7 : 1 was told as "verdeelt 7 knikkers
  eerlijk over 1 kinderen", and 8 × 1 as "8 zakjes met elk 1 snoepje". Not
  told as stories: a double, a half, rounding, tenths, and fractions as
  such (breuk-van, gelijke breuken).
- **Look and feel, run 41: Kikkersprong step 3b, Springen shows how
  before Start (2026-12-13).** Whole rounds were played as a child at base
  e2fbb90, through the result screen's "🐸 Kikkersprong" to the end card,
  in groep 4 (Springen) and groep 3 (mode A) at 360x740 nl, 320x568 en,
  390x844 es and 320x568 es, with a probe at 568x320. Springen was a still
  picture before Start, while mode A's frog showed how; the card spoke of
  "de knoppen" while no key was on screen; and the first task was 24 to 27
  taps of ±1 (28 → 55 was 27) for 1 point and "Het kan ook in 6
  sprongen": the ten-hop the game is for was met only after a task was
  spent. Now, before Start, Springen's own frog shows how on step 2b's
  timeline, silent and for the eyes only:
  - two key faces, 48 × 30 with a bold 16px face, the keys' own reading
    face (`--surface-read`, `--text-read`), sit in the empty sky at
    `max(8, lineY − 112)` (38–68 at 320x568, 8–38 at 568x320), each
    straight above the key with that face after Start (`pillX`, the keys'
    row worked as frog-jump.css lays it: 42 to 246 at 320x568, 84 to 396 at
    568x320). Forward they are "+1 +10", back "−10 −1", in line order;
  - at 0.8 s step 2b's 👆 comes under the ten's face, its tip at the face's
    foot; at 1.2 s the face presses (`--surface-read-press` and
    scale(.94)); at 1.6 s it comes up, the finger and the bubble go and the
    frog hops a ten with the key's own hop (420 ms, 36px); at 2.02 s it
    lands with step 2a's two rings, the trail's arc (lift 18) and the
    bubble's number, with no sound. The same with the one's face at 3.0,
    3.4 and 3.8 s (300 ms, 16px, lift 6), down at 4.1 s; the rings are
    gone at 4.72 s, and at 5.2 s the finger rests under the ten's face. The
    frog stays on its second landing with its two arcs until Start;
  - the hops (`showingHops`, pure, in frog.component.ts) are a ten and a
    one toward the number asked (28 → 55 by 38 and 39, 79 → 52 by 69 and
    68), and the other way when the two numbers are 11 apart (38 → 49 by
    28 and 27), so the showing never lands on the number or plays its
    fewest way. The brief's rule could not hold for one kind of first task:
    from 91 to 99 with the number 11 back (95 → 84), the other way passes
    100 (105, 106) and leaves the line. There, about 8 first tasks in 1000,
    the ten goes toward the number and the one back (95 → 84 by 85 and 86,
    faces "−10 +1"): inside the line, never on 84 and not the fewest way;
  - the game is untouched: `game`, `frogMark`, `jumpHops`, the points and
    the track keep their values, the showing's bubble is `aria-hidden`, so
    no live region a screen reader hears changes, and the board stays a
    named picture;
  - at Start the faces, the finger and the arcs go at once. A frog drawn
    away hops home in one hop of ten's time and height (420 ms, 36px),
    silent with no rings, its bubble back at the touchdown. The keys are
    not dimmed meanwhile and take a press from the later of Start + 400 ms
    and that touchdown (no hop at 419 ms, a hop at 420). Started before
    1.6 s, the frog is home and 3a's 400 ms holds. The first task is
    scored as if there had been no showing;
  - under reduced motion only the resting picture: the two faces and the
    finger under the ten's, the frog at home, nothing moving and no hop
    at Start. A second opening starts the showing afresh, and a resize
    before Start moves the faces to the new keys and keeps the frog and
    its arcs on their marks.

  No new words (the card's "met de knoppen" is now true), no new sound
  event or SoundService method, and no new .ts file: main.js is byte for
  byte as before (main.9572eff309aa616a75f5.js, 315.99 kB) and the first
  load stays 360.19 kB. The faces' fills and press are four rules in
  frog-jump.css, tokens only (checked by hand with the theme test's own
  pattern): 1,239 bytes compiled, was 879, under the brief's 1,400.
  frog.component.css is byte for byte as before (3,886 bytes compiled);
  sizes, anchors and `rx` are attributes in the template. The bonus chunk
  is 122.08 kB, was 119.68. Mode A's showing, its specs, the other three
  games, bonus-words.ts, language.service.ts, frog-hop.ts and the shell's
  CSS are unchanged. Specs, written first and run red on main with a
  signatures-only `showingHops` (29 of 193 failed; the three that passed,
  Start at 0 and 1.2 s and the first task's score, were each then failed
  by a mutant), hold:
  - the way over 1000 first tasks: inside the line and 0 to 100, never on
    the number, toward it unless 11 apart, and the 91 to 99 case;
  - the timeline to the millisecond, the faces' fill, press and order,
    the bubble's numbers and its `aria-hidden`, the arcs' paths, the SVG
    still from 4.8 s to 60 s but for the finger at 5.2 s, and two arcs
    from 4.1 s; 79 → 52, 38 → 49 and 95 → 84 at rest;
  - no SoundService method, buzz or pulse for 60 s, the game and score
    unchanged, and no new words in a live region;
  - Start at rest, in either hop and with the rings out: the hop home,
    the keys at opacity 1 and enabled, no hop at 419 ms and one at 420;
    Start at 0 and 1.2 s as 3a; the first task's star and points;
  - the faces within 1px over their keys, the finger within 8px across
    and its top 6px above to 2px below its face's foot, everything inside
    the board and 4px clear of the bubble, frog, goal ring, tens and card
    at 320x568, 360x740, 390x844 and 568x320 in nl, en and es; the finger
    4px clear of the bubble in 1000 first tasks at 568x320; a resize
    before Start; reduced motion.

  One existing spec changed on purpose: 3a's "comes for groep 4 at
  random() 0.49" lost "no showing" from its title, and its "nothing moves
  for 6 s" block became the showing's checks. One import line was extended
  in each spec file.

  Next, a step per run: 2c, turning the phone in Balspel, Springbal and
  Ballonnen, is **waiting for Yobyn**, whose standing rule is that those
  three games stay as they are unless a maths change needs it. The
  question for him: "After a turn before Start, Start sits below the
  screen in Balspel, Springbal and Ballonnen, and after a turn mid-game
  Ballonnen's taps land off the balloons. Fix it in those three games
  (their component files and specs only), or leave them as they are?";
  3c, Springen for groep 5 and 6: ±100 keys (groep 5, lines to 1000) and
  ±1000 (groep 6, to 10 000), the keys in two rows of three at 320px; 4,
  Kikkerklok (mode C), the clock as a pond, bringing the mode choice on
  the start card for a groep with more than one mode and replacing 3a's
  random pick (Yobyn may prefer alternating until then, a one-line change
  of the pick); 5, challenge for the older groeps (an empty line with only
  its ends written, scored by closeness; klassen −100 to 100, hundredths,
  simple fractions); 6, polish: a layout for a phone on its side
  (Springen's goal number sits under the start card at 568x320, as the
  line's numbers nearly do in mode A), the grown-ups' screen, an
  accessibility pass, the track ring moving on early, whether a tap before
  Start replays the showing, "het getal" in the card's words. Left for a
  later run: F1 (Start pressed while the showing's frog is in the air
  drops it about 33px in one frame; in Springen too, between 1.6 and 2.02 s
  and between 3.8 and 4.1 s); the height-only resize before Start that
  pulls the page down once; the 👆's box on iOS and Android (at 568x320 the
  resting finger is 4.8px above the bubble in Chromium's emoji font, 4
  asked, and its top 5px above its face's foot, 6 allowed); the end marks
  at 24px, not 22px; the result screen's "one of two" comment;
  frog.component.css's 114 bytes of room under the house line; the theme
  test (scripts/theme-tokens.test.js) reads frog.component.* by name and
  not frog-jump.css, though that file uses tokens only (checked by hand
  with the test's own pattern); move Springen's rules to frog-jump.ts (the
  saved version) in the first run that changes main.js anyway; the frog
  standing on the goal hides 56–66% of the dashed fewest way's last arc
  (the frog could step aside, or the way could be drawn above it); and
  the test-order flake older than these runs (language.service.spec.ts:202,
  seeds 74888 and 32029).
- **Questions, run 37: a staartdeling worked in haps, as groep 7 shares
  out in columns (2026-12-12).** Rounds were played as a child on a phone
  (groep 3 M, groep 4 M, groep 6 E, groep 7 M, groep 8 B and klas 1 M at
  320, 360 and 390px in nl, en and es, groep 7 M and groep 8 B with every
  question missed twice), and 300 sums per moment were sampled from groep 3
  to klas 4. A staartdeling was worked "720 : 24 = 30 → 144 : 24 = 6 → 30
  + 6 = 36": a division by 24 explained by two divisions by 24, neither a
  table fact, and the 144 (864 − 720) never shown. With a 1 in the ones it
  shared a number by itself, "480 : 24 = 20 → 24 : 24 = 1 → 20 + 1 = 21".
  That was every staartdeling the generator can make (35 divisors × 44
  answers, 1540 sums): 11.9% of groep 7 M's sums, 6.2% of 7 E's and 8.3%
  of 8 B's. Now (worked-step.ts, `division`, only for a divisor of 10 or
  more) it is worked in haps, as kolomsgewijs delen is written in the
  schrift: the tens hap, what is left, the ones hap, the haps added. "30 ×
  24 = 720 → 864 − 720 = 144 → 6 × 24 = 144 → 30 + 6 = 36". A 1 in the
  ones is one group more, as in run 17: what is left is the divisor
  itself and no "1 × 24" is said, "20 × 24 = 480 → 504 − 480 = 24 → 20 + 1
  = 21". Every step is a multiplication by a whole ten or one figure, or a
  subtraction from the sum's own number; a line has 4 parts, or 3 with a 1
  in the ones, of at most 17 characters, the same in nl, en and es. A
  story keeps its sum in front ("864 : 24 = 36 →", "864 ÷ 24 = 36 →" in
  en); the line itself never divides. The grown-ups' plan carries the new
  line.

  Nothing else moved. Groep 6's "96 : 4" (one figure) and a round answer
  ("480 : 24" as 24 × 20) are as they were. The run 35 fingerprint of
  every worked line, groep 3 to klas 4, every moment and topic, in nl, en
  and es (42 000 rows), differs in 383 rows, all of them `staartdeling`
  (`delen-groter`'s 359 rows are byte for byte as before). The fingerprint
  on the card, every line composed after two misses, bare and told as up to
  three fitting stories (22 560 rows), differs in 237 rows, all of them
  `staartdeling`. Specs, written first and run red on main (5 failed), pin
  the brief's six sums, read all 1540 sums and the draws of groep 7 M, 7 E
  and 8 B by the brief's rules (true, from the sum and the haps said, the
  biggest tens hap first, ending on the answer), and hold the three cards
  in nl, en and es and the plan's line. A new pin keeps 252 : 6, 480 : 24
  and 30 : 10 as they were; nine mutants (the minus dropped, "1 × d", the
  tens hap always ten, ÷ in either step, the haps added in the wrong order
  or not at the end, the branch widened to one figure, a false step) are
  all caught. Measured after two real misses beside main, in px from the
  top of the screen: Next does not move at 320x568 (515–562, or 513–560
  with the easier offer, in nl, en and es, bare or story), 360x740 or
  390x844, nor at 568x320 on a bare card (264–312, or 304–352 with the offer) or a
  story card without the offer. A story card at 568x320 with the offer
  open takes one row more: Next is 21px lower (325–373, was 304–352), the
  offer's buttons at 251–299, where run 36 had its story cards; the offer
  is answered first. No words, no CSS; worked-step.ts is in lazy chunks,
  and the first load stays 360.19 kB. Left for a later run: speed's hidden
  half hour for 2,5, 3,5 and 4,5 hours (one step in the `snelheid` case,
  the next natural run); discount's "20% = ⅕" step; story lines that open
  on the answer in every other form (percentages, volume, measures, speed,
  `negatief`); money (groep 6 E asked "how many 2c make 4c", "5c × 7",
  cents written "c", piles of five coins or more with no line); te × te
  near a ten; the halves of groep 3 E and groep 4 B that end on the
  question's number; `inhoud-2`; groep 3 E's bridge from the smaller
  number; "1 + 6 = 6 + 1 → 6 + 1 = 7"; doubles of 2 and 3 counted on;
  "1/6 = 1/6"; the area line; `procent-stappen` and "50 → 60: groeifactor
  = ?"; the hyphen minus in the grown-ups' plan's lines (the new line has
  one "-" there, as `tot-1000-over`'s lines do); at 320px the plan wraps a
  line inside a step, as it prints `worked` as one string (run 31; a
  little more often now, as the staartdeling line is one step longer); at
  568x320 with the easier offer open on a bare card, Next 32px below the
  screen until the offer is answered; the test-order flake
  (language.service.spec.ts:202, seeds 74888 and 32029); groep 6's
  `delen-groter`, whose 96 − 80 is still unspoken; and `deel-bussen`
  telling 2891 children on one school trip (its `most` is 3000), for a
  story-range run.
- **Look and feel, run 40: Kikkersprong step 3a, Springen for groep 4
  (2026-12-12).** Three groep 4 games in a row were played as a child at
  base 99fe3a2. A groep 4 line has nine unwritten marks for ten numbers,
  so the game was used up within two games: game 2 asked 20 three times
  and 90 twice, and all three ended on 33 points with nothing new. The
  skill groep 4 practises most on the line (38 + 27 as jumps of ten and
  then ones, or past and back) was not in the game: the jumps were the
  frog's, never the child's. Now, for game band 2 only (groep 4 on its
  normal and hard climbs, and groep 5's warm-up), half of the Kikkersprong
  games are Springen, picked once as the game opens (`random() < 0.5`):
  - "Spring van 38 naar 65": the frog sits on the first number with its
    number in the bubble, and the second is under the line with step 1's
    beating ring on it, from before Start. There is no showing before
    Start in Springen (that is 3b), and the start card has its own words
    ("Spring met de knoppen naar het getal. Kortste weg: een ster!", in
    nl, en and es). Start spends the bonus once and brings the keys and
    the chip, with no hop. The keys take presses 400 ms after Start, so a
    double tap on Start, whose second tap lands where +1 now is, does not
    hop (review round 1). The board is a named picture, not a slider,
    and a tap or a slide on it does nothing;
  - the line runs to scale over whole tens round both numbers and a ten
    more, inside 0 to 100, at most 60 (4px a number at 320), and is laid
    as a `FrogLine`, so the resize rules work as they are. Only the tens
    (written) and the fives are marked. At the next task the frog keeps
    its number, the line is laid again, and the frog slides there with
    no hop;
  - four `<button>`s at the board's foot, "−10 −1 +1 +10" in line order,
    56px tall and a quarter of the board less the gaps wide, at most 96
    (60 at 320x568, 77.5 at 390x844, 96 at 568x320). They sit at 306–362,
    397–453 and 212–268 of the board, all on screen and at least 8px
    clear of the goal number, the written tens and "Nieuw record". A key
    whose hop would leave the line is disabled, and all four are from the
    reach until the next task;
  - a press is a hop: ±1 in 300 ms with a 16px arc, ±10 in 420 ms with
    36px. Each touchdown gives one plop, step 2a's two rings, the frog's
    number in the bubble ("Hier is 48" to a screen reader), and a thin arc
    above the line (`--accent-blue-text`) from where it started. One press
    made in the air waits for the touchdown; any more are dropped, and a
    waiting press is dropped when the touchdown is on the number;
  - the first touchdown on the number brings step 2a's fly, tongue and
    chime (at 210 ms), the buzz, the pulse and the mid-game record rule.
    In the fewest hops it scores as a right answer, with "⭐ +n" and a ⭐
    for the track's dot, and the next task comes at 0.8 s. In more hops
    it scores 1 point, the streak starts afresh, and the dot is green.
    From 0.8 s the chip says "Het kan ook in 6 sprongen" and the fewest
    way is drawn dashed in `--good-on-dark` in place of the child's trail;
    the next task comes at 2.4 s. There is never a miss: no missed chip,
    chevron, "hoort hier" or grey dot;
  - the tasks: both numbers in 11 to 99 and never a ten, 11 to 29 apart
    but never 20, forward or back, each starting where the frog stands.
    The fewest hops are tens + min(ones, 11 − ones). The fewest way is the
    tens first, then the ones, or a ten past and the ones back (38 → 65
    is 6, and so is 38 → 54). A task whose fewest way would leave 0 to
    100 (71 → 97) is refused. Ten tasks a game, the shared end card ("✓ 10
    getallen gevonden"), and one `frog` best for both modes (most 44 in
    both);
  - under reduced motion the frog is on its mark at once, with no arc,
    squash or rings, so no press waits. The trail and the dashed way are
    drawn still, and a pressed key does not shrink (bound on the key, as
    2a binds the fly's).

  Springen's rules (`playsJumps`, `firstJump`, `nextJump`, `fairJump`,
  `jumpLine`, `fewest`, `fewestWay`, `onJump`, `jumpGame`, `reach`) are
  pure functions in frog.component.ts, not in a frog-jump.ts as the brief
  planned. webpack names a joined module by every file in it, so any new
  .ts file in the bonus chunk renames the chunk and its root module. That
  changes the two ids main.js holds for the lazy `bonus` route
  (`C.e(227).then(C.bind(C,2227))` became `551`/`7551`): same size, but
  not the same bytes. With the rules in the component, main.js is byte
  for byte as before and the first load stays 360.19 kB. Their specs are
  in frog-jump.spec.ts. The rules for the keys, trail, way and the ⭐ dot
  are in a new frog-jump.css, a fourth `styleUrls` entry: 879 bytes
  compiled. Angular 12 checks `anyComponentStyle` per file, as the brief
  said: a 1.3 kB probe file showed no budget line, a 4.3 kB one got a
  warning line of its own naming frog-jump.css, and the frog's four files
  together compile to over 10 kB with no error.
  frog.component.css is byte for byte as before (3,886 bytes compiled). Three
  words, `frog-jump-how`, `frog-jump-ask` ({a} is written into the words
  before the {n} split) and `frog-jump-fewer`, are in bonus-words.ts and,
  as type names only, in language.service.ts's `TranslationKeys`, as step 1
  did for the frog's words. No sound event and no SoundService method were
  added. The other three games, the shell's CSS, `how-to-play.*`,
  board-view.ts, game-feel.ts, sound/*, bonus-games.ts, bonus-offer.ts,
  bonus.module.ts, frog-hop.ts and its spec are unchanged. Specs, written
  first and run red on main (41 of 160 with a signatures-only stub; the
  four that a stub's 0 → 0 tasks let pass were each then failed by a
  mutant), hold:
  - the pick over 1000 openings at every grade with and without the
    warm-up, at 0.49 and never at 0.5;
  - the tasks over 1000 games of ten: the number rules, each task from
    the last one's number, the line's ends and width, and `fewest`
    against a breadth-first search inside the line. The fewest way shown
    has exactly that many hops, ends on the number and stays on the line;
  - the keys' order, size, place and clearances at 320x568, 390x844 and
    568x320, the start card's words on two lines and its top at least 8px
    below the goal number, and the disabled states, and a double tap on
    Start taking no hop, to the millisecond (399 and 400), with motion
    and without;
  - each hop's number, time, arc and plop, the bubble's words in nl, en
    and es, the trail's path and colour, three presses in one hop giving
    two hops (the first press in the air waits), and a press dropped at
    the number;
  - the reach in the fewest hops and in more, to the millisecond (210,
    800 and 2400), with the dashed way's ends within 1px, and never a
    miss; ten tasks to "✓ 10" and the best kept as `frog`;
  - the words in nl, en and es, and reduced motion.

  No existing frog spec changed (one import line was extended).

  Next, a step per run: 2c, turning the phone in Balspel, Springbal and
  Ballonnen, is **waiting for Yobyn**, whose standing rule is that those
  three games stay as they are unless a maths change needs it. The
  question for him: "After a turn before Start, Start sits below the
  screen in Balspel, Springbal and Ballonnen, and after a turn mid-game
  Ballonnen's taps land off the balloons. Fix it in those three games
  (their component files and specs only), or leave them as they are?";
  3b, Springen's own showing before Start (the 👆 on +10, one hop of ten,
  one of one, at rest by 5 s, as in 2b); 3c, Springen for groep 5 and 6:
  ±100 keys (groep 5, lines to 1000) and ±1000 (groep 6, to 10 000), the
  keys in two rows of three at 320px; 4, Kikkerklok (mode C), the clock as
  a pond, bringing the mode choice on the start card for a groep with
  more than one mode and replacing 3a's random pick (Yobyn may prefer
  alternating until then, a one-line change of the pick); 5, challenge
  for the older groeps (an empty line with only its ends written, scored
  by closeness; klassen −100 to 100, hundredths, simple fractions); 6,
  polish: a layout for a phone on its side (Springen's goal number sits
  under the start card at 568x320, as the line's numbers nearly do in
  mode A), the grown-ups' screen, an accessibility pass, the track ring
  moving on early, whether a tap before Start replays the showing, "het
  getal" in the card's words. Left for a later run: F1 (Start pressed
  while the showing's frog is in the air drops it about 33px in one
  frame); the height-only resize before Start that pulls the page down
  once; the 👆's box on iOS and Android; the end marks at 24px, not 22px;
  the result screen's "one of two" comment; frog.component.css's 114
  bytes of room under the house line; the theme test
  (scripts/theme-tokens.test.js) reads frog.component.* by name and not
  frog-jump.css, though that file uses tokens only (checked by hand with
  the test's own pattern); move Springen's rules to frog-jump.ts (the
  saved version) in the first run that changes main.js anyway; the frog
  standing on the goal hides 56–66% of the dashed fewest way's last arc
  (the frog could step aside, or the way could be drawn above it); and
  the test-order flake older than these runs (language.service.spec.ts:202,
  seeds 74888 and 32029).
- **Questions, run 36: time spans and temperatures worked on the line,
  the stops and then the jumps (2026-12-11).** Rounds were played as a
  child on a phone (groep 4 M, groep 6 E, groep 8 E, klas 1 B and klas 2 M
  at 320, 360 and 390px in nl, en and es, three of them with every question
  missed twice), and 300 sums per moment were sampled from groep 3 to klas
  4. A time span was worked "9:55 → 10:00 = 5 → 10:00 → 12:15 = 135 → 5 +
  135 = 140" and a temperature "−3° → 0° = 3 → 0° → 5° = 5 → 3 + 5 = 8".
  The arrow meant "then" between the steps and "from … to" inside one, and
  the card splits a line at every arrow (`workedSteps`), so the child read
  the parts "→ 10:00 = 5", "→ 12:15 = 135" and "→ 0° = 3": a time or a
  temperature that "is" a number. That was every line of the two topics,
  23.7% of groep 8 E's sums and 22.1% of klas 1 B's. The time span also
  hid a whole hour inside one jump in 65% of them ("10:00 → 12:15 = 135"),
  the very step where a child counts an hour as 100. Now (written-form.ts,
  the `tijdsduur` and `temperatuur-op/af` cases) the line is drawn as the
  tijdlijn and the thermometer are in class: first the stops, the start,
  each whole hour (or nought) and the end, then the jumps between them
  added in the same order, a whole hour a jump of 60: "9:55 → 10:00 →
  11:00 → 12:00 → 12:15 → 5 + 60 + 60 + 15 = 140", "−3° → 0° → 5° → 3 + 5
  = 8". No part says a time or degrees "=" a number. A line has 4, 5 or 6
  parts of at most 23 characters, the same in nl, en and es. A story whose
  line walks its own sum no longer gets that sum in front: a story sum
  written A → B = N is left out when the line starts on A, passes B and
  ends on N (question.component.ts, one more `saysSum` case, `walksSum`).
  So the bus story on 8:35 → 10:10 is "8:35 → 9:00 → 10:00 → 10:10 → 25 +
  60 + 10 = 95", not "8:35 → 10:10 = 95 → 8:35 → 9:00 = 25 → …". The
  grown-ups' plan carries the new lines.

  Nothing else moved. The run 35 fingerprint of every worked line, groep 3
  to klas 4, every moment and topic, in nl, en and es (42 000 rows), was
  taken before and after: the 727 rows that differ are all the rows of
  `tijdsduur`, `temperatuur-op` and `temperatuur-af`. The fingerprint on
  the card, every line composed after two misses, bare and told as up to
  three fitting stories (22 560 rows), differs in 675 rows, all of those
  three forms. `snelheid`, `klok`, `negatief` (whose story line still opens
  on its sum) and the 11 310 other story rows are byte for byte as before.
  A broader rule, any line that ends on the story's answer, changed 6063
  other card rows and failed three story specs. Specs, written first and
  run red on main (9 failed), hold the brief's 9 sums and 4 stories word
  for word. They read all 1089 time spans and 360 temperatures the
  generator can make, in nl, en and es, as the time line, the thermometer,
  true sums of whole numbers and parts short enough for a phone. They tell
  each of them as every fitting story (8694 cards) and check the bare
  9:55 → 12:15 card's `.worked-part`s; a spec with stand-in lines keeps
  the sum in front of a line that does not start on A, pass B and end on N.
  The two rule specs and the pinned
  lines in written-form, the card and the plan were moved to the new line,
  not weakened. Measured after two real misses beside main, in px from the
  top of the screen: on a bare card Next does not move (513–560 at
  320x568 in nl, en and es with the longest line, 9:05 → 12:55, in 3 rows;
  625–672 at 360x740 and 626–673 at 390x844, 3 rows where there were 2;
  264–312 at 568x320). Story cards lose one or two rows: at 568x320 with
  the easier offer open Next is 21px higher for the bus (304–352, was
  325–373) and for the temperature (283–331, was 304–352). No words, no
  CSS; both files are in lazy chunks, main.js is byte for byte as before
  and the first load stays 360.19 kB. Left for a later run: speed's hidden
  half hour for 2,5, 3,5 and 4,5 hours ("2 × 100 = 200 → 200 + 50 = 250",
  where a teacher writes "100 : 2 = 50" between, one step in the
  `snelheid` case and the next natural run); discount's "20% = ⅕" step;
  the halves of groep 3 E and groep 4 B that end on the question's number;
  `inhoud-2` told as an aquarium 2 cm long; story lines that open on the
  answer in every other form (percentages, volume, measures, speed,
  `negatief`); money piles of five coins or more, "5c × 7" and cents
  written "c"; te × te near a ten; groep 3 E's bridge from the smaller
  number; "1 + 6 = 6 + 1 → 6 + 1 = 7"; doubles of 2 and 3 counted on;
  "1/6 = 1/6"; the area line; `procent-stappen` and "50 → 60: groeifactor
  = ?"; the hyphen minus in the grown-ups' plan's lines; at 568x320 with
  the easier offer open on a bare card, Next 32px below the screen until
  the offer is answered; and the test-order flake
  (language.service.spec.ts:202, seeds 74888 and 32029).
- **Look and feel, run 39: Kikkersprong step 2b, the frog shows how
  (2026-12-11).** The start of all four bonus games was played as a child
  with finger taps, from the result screen's button to the first number
  found (the frog in nl, en and es at 320x568, 390x844 and 568x320, and
  turned before Start; Balspel, Springbal and Ballonnen at 320x568 and
  390x844, turned). The other three cards open with a small moving picture
  of the game; the frog's had only words ("Tik op de lijn waar het getal
  hoort"), and nothing on its board moved before Start, so a groep 3 child
  who cannot read yet learnt the game from the first tap. The planned 3rem
  picture in the card fits 320x568 by 3px and 568x320 not at all, and would
  put a second, drawn frog on a second line right under the real one. And a
  phone turned before Start left Start below the screen in all four games
  (the frog's at 365–413 of a 320px screen). Now, in frog.component.* only:
  - before Start the real frog shows how on the child's own line, using
    the empty sky: at 800 ms a 👆 (an aria-hidden SVG `<text>`, font-size 20
    and `text-anchor` as attributes, no CSS rule) appears just under a mark
    A, at 1200 ms the aim's ring and arrow press on it, at 1600 ms they go
    and the frog hops there with step 1's hop and lands with step 2a's two
    rings and no sound; from 3000 ms the same to B; from 5200 ms the finger
    and ring rest, still, on A until Start, the frog on B. The last movement
    ends before 5 s. A is round(0.3 × steps) and B round(0.7 × steps) (6
    and 14 on 0 to 20, 3 and 7 on a line of ten), each one mark nearer the
    middle when it is the first number asked, so never home, an end, a
    written mark or the answer (`demoMarks`, `DEMO_*` in
    frog.component.ts). It never calls a SoundService method, buzzes or
    pulses, and never changes the game, `frogMark` or `aim`: the frog, the
    ring and the finger are drawn from their own `drawnMark`, `demoAim` and
    `finger`, so the slider still says the frog's home number and reads
    "0 10 20", and taps before Start still do nothing. A second opening
    starts it afresh, never twice over. Under reduced motion only the
    resting picture is shown, with the frog at home;
  - Start takes the finger and ring away at once and, when the frog is
    drawn away from home (on A or B), hops it home with the same hop from
    where it is drawn, silent and with no rings, the board
    taking no press until it is down (at most 464 ms); with the frog
    already home (Start before 1.6 s, or under reduced motion) nothing
    hops. The first number, the chip, the bonus spent once and the scroll
    are as in step 1;
  - a resize before Start now also brings the board, and Start, on screen
    (`showWholeBoard`, scrolling only down, only when the board's foot and
    its 16px are below the screen, never past its top), as the game
    opening sideways already did;
  - one width function, `max(240, the board's width)` (`FROG_LEAST_WIDTH`),
    serves `fit()` and the mid-game resize check, so on a board narrower
    than 240px a height-only resize (a URL bar folding away) no longer
    refits the line mid-game.

  No words, no CSS, no sound event and no SoundService method were added.
  frog.component.css is byte for byte as before (3,886 bytes compiled, no
  budget line); main.js is byte for byte as before and the first load
  stays 360.19 kB. The other three games, the shell's CSS, `how-to-play.*`,
  board-view.ts, game-feel.ts, bonus-words.ts, sound/*, frog-hop.ts and
  its spec are unchanged. Specs, written first and run red on main (27 of
  93, with `demoMarks` stubbed to compile), hold the timeline to the
  millisecond (finger, ring, hop with `hopTime` and `arc`, rings within 1px
  of the mark, the rest, and the board's drawing unchanged second by second
  to 60 s, one hop at a time though opened twice); A and B over 1000 games
  a grade, groep 3 to klas 4, with and without the warm-up; every
  SoundService method, the pulse, the game, `frogMark`, `aim`, the points,
  the track and `aria-valuetext` through the whole showing, and a tap and a
  slide before Start; the slider read as "0 10 20"; the finger's box inside
  the board, 1 to 6px under the line, its foot at or above lineY+27, within
  8px of its mark and clear of every written number and of the start card,
  at 320x568, 390x844 and 568x320 in nl, en and es on 0 to 20, −10 to 10
  and 0 to 10 000, with each first number that moves a mark; Start's hop
  home at rest, with the rings spreading and with the ring on B, and in
  the air only for where it ends, its time and its arc, not where it
  starts (no sound, no ring, busy until touchdown, then the first press
  lands as in step 1, and nothing of the showing comes back in the 60 s
  after) and no hop at 0 and 1200 ms; reduced motion; the turn
  before Start from 320x568 and 390x844 and back in nl, en and es, and the
  scroll's amount with a stubbed board; a height-only resize of −56 and
  +56 mid-game on a 288px board and on one narrower than 240px (red on
  main); and the shared width. No existing frog spec changed.

  Next, a step per run: 2c, turning the phone in the other three games:
  Balspel, Springbal and Ballonnen bring the board and Start on screen on
  a resize before Start, as the frog now does, and Ballonnen refits on a
  width change mid-game so taps land where the balloons are drawn, as the
  frog does since run 37 (bonus.component.ts, jump.component.ts,
  balloons.component.ts and their specs only); 3, Springen (mode B):
  "Spring van 38 naar 65" with jump buttons +10, +1, −10, −1 (+100 from
  groep 5) on the empty line, a gold fly for the fewest hops, groep 4 to 6;
  4, Kikkerklok (mode C): the clock face as a pond with lily pads on the
  hours, the hands dragged to the time asked (question/clock-face.ts), a
  mode choice on the start card for groep 3 to 5, 24-hour times and "how
  many minutes later" from groep 6; 5, challenge for the older groeps: an
  empty line with only its ends written, scored by how close the landing
  is, and for the klassen −100 to 100 in tens, hundredths and simple
  fractions, with a fly that moves now and then, calm and never a fail; 6,
  polish: a layout made for a phone on its side (at 568x320 the start card
  meets the line's numbers), the grown-ups' screen counting the numbers
  found, an accessibility pass (the bubble's `role="status"` kept in the
  DOM, and a way to cancel an aim by sliding off the board), the track's
  ring moving on before the next number is asked, and, new this run,
  whether a tap on the board before Start should play the showing again,
  and the card's words naming "het getal" before any number is shown. Left
  for a later run: frog.component.css still has 114 bytes of room under the
  house line of 4,000; the 👆's box differs a little between Android's and
  iOS's emoji (font-size 18 is the fallback if one runs taller); the end
  marks sit 24px in, not 22px; the result screen's comment still says "one
  of two" games; klas 2 to 4 play easy lines until step 5; Start pressed
  while the showing's frog is in the air (1.6 to 2.0 s, 3.8 to 4.25 s)
  drops it about 33px to the line in one frame before its hop home
  (during the first hop the slide home also ends before the arc, a short
  bounce on the spot),
  because `spring()` bumps `hops` and the arc starts afresh (QA run 39,
  F1): letting the showing's hop land and then hopping home is proven to
  fix it, but keeps the board busy for up to about 0.9 s, not the brief's
  500 ms; before Start a resize that changes only the height (the URL bar
  coming back on a phone on its side after a scroll up) pulls the page
  back down once through `showWholeBoard`, which scrolling only when
  `boardWidth()` changed would stop, Yobyn to decide; and the test-order
  flake older than this run (language.service.spec.ts:202 and seed
  74888).
- **Questions, run 35: a sum within 10 counted in jumps of one on the
  number line, as groep 3 counts it (2026-12-10).** Rounds were played as a
  child on a phone (groep 3 B and M, groep 4, 5 and 6, klas 1, at 320, 360
  and 390px in nl, en and es, every even question missed twice), and 20 000
  sums per moment were drawn for groep 3 to 6. In groep 3 a sum within 10
  missed twice got the answer and nothing else: every plain sum of groep 3 B,
  46% of groep 3 M's ("2 + 5", "10 − 4", "3 − 1" were played), with 380px
  of empty card down to Next. That was the quiet rule of runs 14 and 20,
  "single figures within 10" left quiet because "the method would just be
  the answer again". It holds for one more and one less, but not for 2 + 5,
  which groep 3 counts on from the 5, in the jumps the same round's number
  line cards already write. This run overturns that rule. Now
  (worked-step.ts, a within-10 branch in `addition` and in `subtraction`)
  the sums are worked as groep 3 is taught to count them, in jumps of one:
  - on from the bigger number: "2 + 5 = 5 + 2 → 5 + 1 + 1 = 7", "6 + 3"
    as "6 + 1 + 1 + 1 = 9";
  - back a little, when what is taken is 3 at most and no more than what
    is left: "8 − 1 − 1 − 1 = 5", "10 − 1 − 1 = 8";
  - otherwise up from the smaller (aanvullen): "5 + 2 = 7 → 7 − 5 = 2",
    "4 + 6 = 10 → 10 − 4 = 6".

  Exactly 24 of the 90 stay quiet: one more (x + 1 with the 1 second),
  one less (x − 1) and the facts known by their shape, 4 + 4, 4 + 5, 4 + 6
  and 5 + 5. Three jumps at most (`MOST_JUMPS`, which can drop to two if a
  school would rather move to the structures sooner); two steps at most, of
  18 characters at most; every number 1 to 10. The lines are for whole
  numbers only: a jump of one is not counted in halves, so "2.5 + 1.5"
  stays quiet, as it was (review). The lines are the same in
  nl, en and es, with the card's "−". Told as a story, a line that opens on
  the story's own sum no longer gets that sum in front: the stickers story
  on 2 + 5 is "2 + 5 = 5 + 2 → 5 + 1 + 1 = 7", not "2 + 5 = 7 → 2 + 5 =
  5 + 2 → …" (question.component.ts, one more `saysSum` case). The brief
  expected no other line to open on its story's sum, but the fingerprint
  found klas 1 and 2's `negatief` stories do ("12 − 15 = 12 + −15 → …"):
  the brief's check had looked for "12 − 15 = = ", the card's "=" twice,
  and so found none. So a written form's line keeps the story's sum in
  front, as before, and a spec holds it. The grown-ups' plan carries the
  new lines ("2 + 3 = 3 + 2 → 3 + 1 + 1 = 5").

  Nothing else moved. A seeded fingerprint of every worked line, groep 3 to
  klas 4, every moment and every topic, in nl, en and es (42 000 rows), was
  taken before and after: the 1146 rows that differ are all plain sums of
  `plus-tot-10-klein`, `min-tot-10-klein`, `plus-tot-10`, `min-tot-10` and
  `dubbel-tot-10`, quiet before. A second fingerprint was taken on the card
  itself, with every line composed after two real misses, bare and told as
  up to three fitting stories, 22 560 rows. The 1224 rows that differ are
  all in those five topics, and no line says its sum twice. Specs, written
  first and run red on main (8 failed), hold the brief's 13 card examples
  and 4 story examples word for word in nl, en and es. They sweep all 90
  sums and 1500 drawn ones by the rules above, and check the bare 3 + 4 in
  its two `.worked-part`s and the plan's 2 + 3. The global sweep "never
  prints a sum that does not hold" now reads a step as a chain, left to
  right, with a sum allowed on the right ("2 + 5 = 5 + 2"). It refuses a
  chain that mixes + with ×, and still catches a false step: three mutants
  (a false swap, a false count-up, one jump short) each failed it. The
  three specs that pinned the old quiet now pin 9 + 1, 6 + 1, 7 − 1, 4 + 5
  and 5 + 5 (worked-step), 4 + 5 (card) and 4 + 5 (plan). Measured after
  two real misses on groep 3 M rounds, beside main, in px from the top of
  the screen: at 320x568 the widest line, "3 + 4 = 4 + 3 → 4 + 1 + 1 + 1 =
  7", takes two rows (96 and 148px) and Next does not move (508–555 in nl,
  en and es; 514–561 with the easier offer open, on screen). At 568x320 the
  line is one row and Next is on screen (266–314, was 267–315). With the
  offer open on a bare card, Next is at 283–331, 11px of its 48 below the
  screen (on main, with no line, 267–315). "Nee, ga door" stays whole at
  209–257, and after either button Next is on screen at 203–251. That is
  where a story card with a line already stands: 281–329 on main and now.
  No words, no CSS; worked-step.ts and the composer are in the lazy question
  chunk, main.js is byte for byte as before and the first load stays
  360.19 kB. Left for a later run: doubles of 2 and 3 counted on
  ("3 + 1 + 1 + 1 = 6") rather than said as a double;
  "1 + 6 = 6 + 1 → 6 + 1 = 7", the swap as asked, whose second step is the
  one more that is otherwise kept quiet (a teacher may rather have
  "1 + 6 = 6 + 1" alone); groep 3 E's bridge from the smaller number
  ("3 + 9" as "3 + 7 = 10 → 10 + 2 = 12", where a teacher starts at 9);
  klas 1 and 2's `negatief` story line that opens on
  its own sum after the sum itself; pictures after two misses (dots, a
  rekenrek, a drawn number line with arcs), a design run that needs CSS;
  money piles of five coins or more and "5c × 7" in that order; cents
  written "c"; te × te near a ten; the measure story and other story lines
  that open on the answer; the area line and "1/6 = 1/6"; `procent-stappen`
  and the growth factor asked the other way round; the coin purse emptied
  after a first miss; the hyphen minus in the grown-ups' plan's lines; at
  568x320 with the easier offer open, Next 11px below the screen until the
  offer is answered; and the test-order flake older than this run
  (language.service.spec.ts:202 and seed 74888).
- **Look and feel, run 38: Kikkersprong step 2a, the landing
  (2026-12-10).** Seven whole games of Kikkersprong were played as a child
  (nl 320x568 groep 3, es 320x568 klas 2, nl 320x568 under reduced motion,
  en 390x844 klas 1, nl 390x844 groep 4, es 568x320 groep 5 with a best of
  6, en 568x320 groep 3 warm-up with a best of 4), all ten numbers each,
  frame by frame after a landing. All seven were right in their sums, but the
  frog, the game's only character, did nothing when its number was found:
  the reward was a green chip and a faint "+2". A landing had no sound but
  a key's tick on a miss, the best was passed mid-game (at number 3 and
  number 2) with nothing said until the end card, and the chevron after a
  first miss was a 22px "‹" whose stroke is about 5x9px. The plan's step 2
  ("feel") is split in two, and this is 2a. Now, in frog.component.* only:
  - every landing, the frog's own hop after a second miss too, plays the
    existing `playPop` once at touchdown, in place of `playTap` (the game no
    longer ticks), and two rings (16x5, `--accent-blue-text`) spread from
    the mark on the line and fade over 500 ms, the second 120 ms later,
    under the frog and not in it, gone by 620 ms;
  - a number found, first or second try, brings a fly (`--text`) level with
    the frog's eyes on the side facing the line's middle, so it is never cut
    off at an end; the frog's tongue (`--accent-magenta-text`) reaches it
    at 210 ms and pulls it in by 420 ms. The fly stays fully seen until the
    catch and fades only as it is pulled in. The chime, `playStar(min(4,
    streak))`, moved from touchdown to the catch; the points, "+n", chip,
    number under the line, buzz and field pulse stay at touchdown, and the
    next number still comes at 0.8 s;
  - passing the best kept from earlier games shows the other three games'
    "🏆 Nieuw record!" / "🏆 New best!" / "🏆 ¡Nuevo récord!" at the catch,
    for 1.6 s, once a game, with their chime, swell and buzz, below the
    line (`lineY + 58`, under the found number) where the shell's 16% would
    run into the frog's chip; never with no best, and never on the tenth
    number, which the end card already celebrates;
  - the chevron is a solid 9x14 triangle at eye height, 20px out from the
    frog, its tip towards the number, 4px above the tallest mark;
  - under reduced motion there is no ripple, and the fly and tongue are
    shown still, the tongue touching the fly, for 420 ms; sounds and
    timings are the same.

  No words, no sound event and no `SoundService` method were added. main.js
  is byte for byte as before and the first load stays 360.19 kB; the frog in
  main.js is still only the id in the pick. frog.component.css compiles to
  3,886 bytes (was 3,360; under the 4,000 the brief set and no budget line):
  the chevron's text rules went, the tongue scales rather than dashing, the
  fly's fill is on its group, and the wings' opacity, the second ring's
  delay and the fly and tongue held still under reduced motion
  (`[style.animation]` bound from `calm`) are in the template. frog-hop.ts,
  the other three games, the shell's CSS, how-to-play, game-feel.ts,
  bonus-words.ts and sound/* are unchanged. Specs, written first and run red
  on main (23 of 62; the fly's opacity spec, added after review, ran red on
  the first version), hold the plop once at each of the four kinds of
  landing and never a tick, none for a release on the frog's own mark; the
  rings' centre within 1px of the mark on the line, their 120 ms lag and
  their going; the fly and tongue only on a found number, towards the middle
  and on the board at both ends of the line at 320x568, 390x844 and 568x320;
  the fly's drawn opacity, 1 from its pop-in to the catch and under 0.1 as
  it is swallowed, read with its animation paused at those moments; the
  chime at 210 ms and not before, up to 4; the record once, at the catch,
  for 1.6 s, in nl, en and es, below the found number and clear of the chip,
  the frog, the "+n" and the fly at the three sizes, and not on the tenth;
  the triangle's shape, size, side, colour and clearances; the slider still
  read as "0 10 20"; and reduced motion. Existing specs changed only where
  the brief said: `playTap` to `playPop` on a miss, `playStar` checked after
  the catch (also under reduced motion), and the chevron's side in place of
  its "›" and "‹".

  Next, a step per run: 2b, the start: a moving how-to-play picture of the
  frog on the start card that fits 320x568 without covering the line's
  written numbers (55px of room; a 3rem picture, or beside the words at
  568), with the turn before Start that leaves Start below the screen in all
  four games brought on screen again on a resize, as the frog does mid-game,
  and the two spec-only leftovers (a height-only resize never refits; the
  width check matched to `fit()`'s 240px least board); 3, Springen (mode B):
  "Spring van 38 naar 65" with jump buttons +10, +1, −10, −1 (+100 from
  groep 5) on the empty line, a gold fly for the fewest hops, groep 4 to 6;
  4, Kikkerklok (mode C): the clock face as a pond with lily pads on the
  hours, the hands dragged to the time asked (question/clock-face.ts), a
  mode choice on the start card for groep 3 to 5, 24-hour times and "how
  many minutes later" from groep 6; 5, challenge for the older groeps: an
  empty line with only its ends written, scored by how close the landing is,
  and for the klassen −100 to 100 in tens, hundredths and simple fractions,
  with a fly that moves to a new number now and then, calm and never a fail;
  6, polish: a layout made for a phone on its side, the grown-ups' screen
  counting the numbers found, an accessibility pass (the bubble's
  `role="status"` kept in the DOM with its text changed, and a way to cancel
  an aim by sliding off the board), and the track's ring moving on before
  the next number is asked. Left for a later run: frog.component.css has 114
  bytes of room under the house line of 4,000 bytes, and 210 under Angular's
  4 kB warning, which is 4,096 bytes, so 2b's CSS must fit in that or make
  room first; on a phone on its side the start card covers the line (Start
  and Verder are on screen); klas 2 to 4 play easy lines until step 5; the
  line's end marks sit 24px in from the board's edges, not 22px; the result
  screen's comment still says "one of two" games; Balspel, Springbal and
  Ballonnen still refit only before Start, so after a turn Ballonnen loses
  taps; and a test-order flake older than this run (since 2026-11-09):
  language.service.spec.ts:202 leaves `language=nl` in localStorage, so with
  seed 74888 "CoinPickerComponent writes the total the way the band writes
  amounts" fails; the fix is `afterEach(() => localStorage.clear())` in
  that describe, or `localStorage.clear()` in the CoinPicker `beforeEach`.
- **Questions, run 34: growth over two steps worked as two growth steps,
  each the klas 3 way, the second part of the new amount (2026-12-09).**
  Rounds were played as a child on a phone (groep 4, groep 6, klas 1, klas
  2 and klas 4 at 320, 360 and 390px in nl, en and es, klas 4 M with every
  question missed twice), sums were drawn at every moment from groep 3 to
  klas 4 (6598 distinct), and every sum the `groei-twee-stappen` topic can
  make (45: 1,1² 1,2² 1,5² 0,9² 0,8² on 100 to 900) was listed in nl, en
  and es with its line now and the line proposed. Growth over two steps
  (klas 4 M, 29% of its sums, and E, 11%) was worked after two misses as
  "1,2 × 1,2 = 1,44 → 800 × 1,44 = 1152": every one of the 45 ended on a
  product such as 8 × 144 or 9 × 225 with the comma hidden, harder than
  the question, and never said what the factor stands for, while run 33's
  one-step factor, three cards away in the same round, now does. School
  works "800 × 1,2²" with a table, 800 → 960 → 1152, each arrow × 1,2 and
  each a klas 3 growth step. Now (written-form.ts, `klas34WorkedStep`, the
  `groei-2` branch only) the line is five steps: the factor read as 100%
  and the part on top or off, that part of the amount, the first year,
  that part of the new amount, and the second year ending on the answer:
  - "1,2 = 100% + 20% → 20% van 800 = 160 → 800 + 160 = 960 → 20% van 960
    = 192 → 960 + 192 = 1152";
  - "0,8 = 100% − 20% → 20% van 900 = 180 → 900 − 180 = 720 → 20% van 720
    = 144 → 720 − 144 = 576";
  - "1.2 = 100% + 20% → 20% of 500 = 100 → 500 + 100 = 600 → 20% of 600 =
    120 → 600 + 120 = 720" in English, "1,5 = 100% + 50% → 50% de 800 =
    400 → 800 + 400 = 1200 → 50% de 1200 = 600 → 1200 + 600 = 1800" in
    Spanish, through the existing `StepWords.of`.

  The second part is taken of 960, not of 800 again, so the line shows why
  the answer is 1152 and not 800 + 40% = 1120. The factor is written as
  the card writes it, the minus a real one, each step at most 18
  characters (182 of 221px at 320px, one step a row; at 360, 390 and
  568x320 two short steps sometimes share a row, and in en at 568x320 29
  of the 45 lines take three rows). There is no ×, no ² and no comma
  after the factor. The card, the answer, the box, the marking, the
  generator and the grown-ups' plan's question ("800 × 1,2²") and answer
  are unchanged; the plan shows the new Dutch line. Every other form's
  line, run 33's one-step factor too, is byte for byte as before (a seeded
  fingerprint of every year's and every topic's draws, 42 000 rows in nl,
  en and es, before and after: the 421 rows that differ are all
  `groei-2`). The box grows from 80px to 143px in portrait (two rows to
  five), and at 568x320 from 59px (one row) to 143px in nl and es, 101px
  for en's three-row lines. Measured after two real misses on a real
  `groei-2` card, beside main, in px from the top of the screen: on a
  typed card in portrait Next does not move (508–555 at 320x568, 598–645
  at 360x740 and 390x844) and `focusNext()` needs no scroll. With the
  easier offer open at 320x568, `focusNext()` now scrolls 61px in nl and
  79px in en and es (before none in nl, 16px in en and es) and Next lands
  516–563 on a 568px screen, on screen; at 360x740 and 390x844 Next is
  lower and on screen, 637–684 in nl, 616–663 in en and 634–681 in es. At
  568x320 without the offer, `focusNext()` scrolls 160px in nl and es,
  118px for en's three-row lines (before 76px), and Next is on screen,
  266–314. At 568x320 with the offer open, `focusNext()` scrolls 186px and
  stops with the verdict 8px from the top. The offer's own buttons ("Ja,
  makkelijker", "Nee, ga door") now sit at 293–341, cut 21px of their 48
  below the screen (before whole, 209–257) but still readable and
  tappable. Next, 367–415, is wholly below the screen (before 11px below);
  after "Nee, ga door" or "Ja, makkelijker" it lands on screen at 248–296.
  That is run 33's note, a little further down; no CSS was added
  (question.component.css is over its 4 kB warning). Specs read back every
  step of all 45 sums in nl, en and es and hold the brief's 13 examples
  word for word. The expectation that pinned the old line now pins the new
  one. No words were added; written-form.ts is lazy and the first load
  stays 360.19 kB. Done here: growth over two steps, left by questions run
  33. Left for a later run: `procent-stappen` ("1,25 × 0,75 = 0,9375", the
  step from "+25%" to "1,25" and the product hidden), a different card
  that needs its own design and maybe a new set of factors; "50 → 60:
  groeifactor = ?" and doubling times ("verdubbelt elke 3 jaar"), which
  the generator never asks; the generator's set of factors and amounts for
  `groei-2`, unchanged; a measure story's line that opens on the answer
  ("9 km = 9000 m → 1 km = 1000 m → 9 × 1000 = 9000", where a teacher
  writes "1 km = 1000 m → 9 × 1000 = 9000 → 9 km = 9000 m"), new; the
  low-groep money items, "1/6 = 1/6" as a step, the area line that repeats
  the question, te-keer-te near a ten, cents written "c", the 1.5 s the
  last sum's line is on screen (now five steps; QA saw one go before it
  could be read), and the answer box's screen-reader name; focus once the
  easier offer is answered, which goes to the page and not to Next (on
  main too); and at 568x320 with the easier offer open, the offer's
  buttons cut 21px of 48 and Next wholly below the screen until the offer
  is answered.
- **Look and feel, run 37: Kikkersprong, the number line as a bonus game,
  step 1 (2026-12-09).** Yobyn decided on 2026-12-07 on a new, separate
  bonus game for the number line, and later for setting the clock, beside
  Balspel, Springbal and Ballonnen, lazy-loaded and built a step per run.
  The three games were played as a child (nl 320x568, en 390x844, es
  568x320): all three are reflex games about sums, and none asks where a
  number lives. On the round's placing card a child missed twice was shown
  where they had put the arrow but not which number that was, and on a
  −10 to 10 line two arrows a mark apart ran into each other. Now a
  finished round offers one of FOUR games, a quarter each: 🐸 Kikkersprong
  / Frog Hop / Salto de rana (`/bonus/frog`, frog.component.ts, rules in
  frog-hop.ts). A frog sits on the left end of one number line, the line
  the round draws for the child's groep (0 to 20 for groep 3, 0 to 10 on
  its warm-up, which no round asks; the tens and one ten for groep 4; to
  1000 and one hundred for groep 5; to 10 000 and one thousand for groep
  6; tenths for groep 7 and 8, with a groep 6 line for groep 7; −10 to 10
  for klas 1; −10 to 10 or tenths for klas 2 to 4; the warm-up plays last
  year's line). Ten numbers are asked, "Spring naar 13", the number at
  1.75rem in the shared chip. The child presses anywhere on the board below
  the chip, slides and lets go: a ring snaps to the nearest mark, its number
  never shown before the landing (a screen reader hears it: the board is a
  slider, ←/→ and Enter or Space), and the frog hops there (380–500 ms, an
  arc of 24–56px, a squash). The number first time scores as the other
  games do (2, 3, 4, 5 in a row) with a chime and its number under the
  line; a first miss shows the number landed on in a bubble above the frog
  and a chevron towards the one asked, with only a soft tap (no hearts, no
  buzz); a second miss shows the right mark beating with its number below
  the line, "13 hoort hier", with the same soft tap (the brief names no
  sound there), and the frog hops there by itself; found on
  the second try scores 1. The landed number is above the frog and the
  right one below the line, so the two never meet. A hop track of ten dots
  stands in the hearts' place. The start card sits at the board's foot,
  under the line and the frog, with no 3-2-1; Start spends the bonus, and
  without one the game sends the child to the grades. The end card is the
  shared one: "🐸 Goed gesprongen!", the points, "✓ 8 getallen gevonden",
  the XP paid once, and the best kept as `frog` with the other games'
  bests. Under reduced motion the frog is on the new mark at once, with
  the same feedback. Every colour is a token. Turning the phone mid-game
  refits the board when its width changes and brings it on screen again
  (review: the line was letterboxed, so at 568 a tap on 5 landed on 7
  and the bubble stood 72px off the mark tapped); a height-only resize,
  a URL bar folding away, never moves the line. The chevron is hidden
  from a screen reader.

  The first load had 3 bytes of room: the result button's routes, icons and
  names moved unchanged from bonus-games.ts (which ProgressService carries
  into the first load) to a new bonus/bonus-offer.ts that only the result
  screen imports, and the frog's name went to play-words.ts. The first load
  went from 360.47 kB to 360.19 kB (main.js −285 bytes); the only frog in
  main.js is the id in the pick. The bonus chunk grows by about 25 kB (the
  shell's shared CSS is copied into each game). frog.component.css is
  3.3 kB compiled. Balspel, Springbal and Ballonnen are unchanged but for
  coming up 1 in 4 instead of 1 in 3; the round's number-line card is
  unchanged. Specs hold the pick at 0, 0.25, 0.5 and 0.75; the result
  button in nl, en and es for all four games; 1000 games per grade 1 to 10,
  with and without the warm-up, each line equal to the round's line for that
  groep and every one of them played, every number asked on a mark, never a
  written one, never where the frog sits, never twice in a row, written as
  the round writes it ("−4", "3,7", "3.7", "10 000"), and right only when
  the mark's value is the number asked; tap, slide and keyboard; the
  aimed number never on screen; scoring, the bubble, the chevron, the
  second miss, the end after exactly ten numbers; reduced motion; and the
  sizes at 320, 360, 390 and 568x320, and a turn mid-game both ways, the
  taps aimed at the marks as drawn. Existing specs changed only for the
  fourth game: the result spec draws Springbal with 0.25, not 0.5, and its
  names list has the frog; progress.service.spec.ts picks among four games;
  screen-words.spec.ts holds FrogComponent.

  Next, a step per run (the whole game's plan, design brief 37): 2, feel:
  a moving how-to-play picture of the frog on the start card, a fly the
  frog catches with its tongue on a right landing, ripples on landing, a
  soft hop sound, and the mid-game "Nieuw record!" the other three have;
  3, Springen (mode B): "Spring van 38 naar 65" with jump buttons +10, +1,
  −10, −1 (+100 from groep 5) on the empty number line, a gold fly for the
  fewest hops, groep 4 to 6; 4, Kikkerklok (mode C): the clock face as a
  pond with lily pads on the hours, the hands dragged to the time asked
  (question/clock-face.ts), the rounds' steps for groep 3 to 5, 24-hour
  times and "how many minutes later" from groep 6, and a mode choice on the
  start card for a groep with both; 5, challenge for the older groeps: an
  empty line with only its ends written, scored by how close the landing
  is, and for the klassen −100 to 100 in tens, hundredths and simple
  fractions on the line, with a fly that moves now and then; 6, polish: a
  layout made for a phone on its side, the grown-ups' screen counting the
  numbers found, and an accessibility pass. Left for a later run: on a
  phone on its side the start card covers the line (Start and Verder are
  on screen); klas 2 to 4 play easy lines until step 5; the track's ring
  moves to the next dot as a number is settled, before it is asked; the
  line's end marks sit 24px in from the board's edges, not the brief's
  22px, to leave "10 000" room at 320; the result screen's comment still
  says "one of two" games; Balspel, Springbal and Ballonnen still refit
  only before Start, so after a turn Ballonnen loses taps; a turn before
  Start leaves Start below the screen in all four games (no scroll to the
  board before Start); and no spec yet holds that a height-only resize
  never refits, nor matches the width check to the 240px least board.
- **Questions, run 33: a growth factor worked as 100% and the part on
  top or off, as klas 2 works "€80 + 15%" (2026-12-08).** Rounds were
  played as a child on a phone from groep 3 to klas 4 at 320, 360 and
  390px in nl, en and es, sums were drawn at every moment from groep 3
  to klas 4 (6557 distinct), and every sum the `groeifactor` topic can
  make (110: eleven factors on 100 to 1000) was listed with its line now
  and the line proposed. The growth factor (klas 3 E, klas 4 B and M)
  was worked after two misses through 1%: "900 × 1,15" as "1% van 900 =
  9 → 115 × 9 = 1035", "500 × 0,8" as "1% van 500 = 5 → 80 × 5 = 400".
  That is the question again with the comma moved, harder than the
  question, and it never says what the factor stands for: 100% and 15%
  on top. On 100 it took another route ("1,03 = 103% → 103% van 100 =
  103"). Klas 3 brings the factor in from the percentage (100% + 15% =
  115%, groeifactor 1,15), and the teacher works it without a calculator
  the klas 2 way. Now (written-form.ts, `klas34WorkedStep`, one
  `groeifactor` branch for every amount, 100 too) the line is three
  steps: the factor read as 100% and the part on top or off, that part
  of the amount, and the amount with it added or taken off:
  - "1,15 = 100% + 15% → 15% van 900 = 135 → 900 + 135 = 1035";
  - "0,8 = 100% − 20% → 20% van 500 = 100 → 500 − 100 = 400";
  - "1,03 = 100% + 3% → 3% van 100 = 3 → 100 + 3 = 103";
  - "1.15 = 100% + 15% → 15% of 1000 = 150 → 1000 + 150 = 1150" in
    English, "1,25 = 100% + 25% → 25% de 1000 = 250 → 1000 + 250 =
    1250" in Spanish, through the existing `StepWords.of`.

  The factor is written as the card writes it, the minus a real one,
  each step at most 18 characters (182 of 221px at 320px, one row each;
  the box grows by one row). Next does not move on a typed card; with
  the easier offer open it sits 21–24px lower, and at 568x320 it is
  below the screen until the offer is answered, where before it was
  partly cut. There is no × in the line. The card, the answer, the box,
  the marking, the generator and the grown-ups' plan's question and
  answer are unchanged; the plan shows the new Dutch line. Every other
  form's line is byte for byte as before (a seeded fingerprint of every
  year's and every topic's draws, in nl, en and es, before and after:
  only `groeifactor` lines differ). Specs hold all 110 sums in nl, en
  and es, each step read back by the spec itself: three steps of at most
  18 characters, no ×, no : and no 1%; the factor as the card writes it
  is 100% with the part on top (+) or off (−) and 100 ± the part is the
  factor; that part of the amount in the child's own word, a whole
  number; the amount with it on or off, true, ending on the answer as
  the card marks it; no number past the amount or the answer; and the
  brief's 13 examples word for word. The six expectations that pinned
  the old lines now pin the new one. No CSS and no words;
  written-form.ts is lazy and the first load stays 360.47 kB. Done here:
  the growth factor through 1%, left by questions runs 26, 29, 30 and 31
  and look-and-feel run 31. Left for a later run: growth over two steps
  (`groei-2`, klas 4 M and E, "800 × 1,2² → … → 800 × 1,44 = 1152", next
  in line for the klas; it could be worked twice the way this run works
  one step); "50 → 60: groeifactor = ?", which school asks and the
  generator never does; `procent-stappen` ("1,1 × 0,9 = 0,99"),
  unchanged; the low-groep money items (piles of five or more coins with
  no line, "10c × 4" in that order, cents written "c" and read "2 c",
  the groep 5 bridge through the next ten cents, the coin purse emptied
  after a first miss); "1/6 = 1/6" as a step, the area line that repeats
  the question, te-keer-te near a ten (34 × 29 through 34 × 9, not 34 ×
  30 − 34), and the 1.5 s the last sum's line is on screen; the
  generator's set of factors and amounts, unchanged; and Next with the
  easier offer open, now 21–24px lower under the third row and at
  568x320 below the screen until "Nee, ga door" (before it was partly
  cut).
- **Look and feel, run 36: the game speaks the child's language to a
  screen reader too (2026-12-08).** Yobyn decided on 2026-12-07 that the
  page's language and every word a screen reader reads follow the
  language the child chose, and allowed about 0.3 kB more in the first
  load for this run only. Whole rounds were played as a child on a phone
  (nl groep 3 and es 1º at 320x568 and 390x844, nl klas 2, es 2º de ESO,
  en groep 3), with a clock to read, a clock to set, coins and a decimal
  box in nl, en and es, recording the page's `lang` and the screen
  reader's view of every screen. `<html lang>` said "en" on every screen
  in every language, after a switch and after a reload, so VoiceOver and
  TalkBack read Dutch and Spanish sums in an English voice. Among the
  words read were English ones never translated: the character was "Your
  character" everywhere (the grade screen's button read "Your character
  Jouw figuur", the result's "Your character Doe het aan"), the keypad
  was "Number pad" with "delete", "minus", "point" and "comma", and the
  stars were "2 / 3 ★", "two slash three black star", at the moment of
  reward. Now:
  - the page's `lang` is the chosen language from the first screen, on
    every switch and after a reload (language.service.ts, its
    constructor); index.html keeps `lang="en"` for the moment before the
    app starts, and with nothing stored it stays "en";
  - the character is named with the first load's own word, "Jouw figuur"
    / "Tu personaje" / "Your character" (avatar.component.ts and .html),
    and follows a switch;
  - each language button carries its own `lang` (`en`, `nl`, `es`), so
    "English", "Nederlands" and "Español" are each read in their own
    voice;
  - the keypad's group and its keys are read in the child's words:
    "Cijfertoetsen" / "Teclado de números" / "Number pad", "wissen" /
    "borrar" / "delete", "min" / "menos" / "minus", "punt" / "punto" /
    "point", "komma" / "coma" / "comma" (play-words.ts, which the keypad
    now adds as it opens; `keyLabel()` gives the word's key, a digit
    itself);
  - the stars are counted in words, "2 van de 3 sterren" / "2 de 3
    estrellas" / "2 of 3 stars", on the result's star row
    (`stars-of-three`, play-words.ts) and the progress screen's best
    (`best-stars-of-three`, progress-words.ts: no two lazy screens share
    a key);
  - the character inside the grade screen's button and the result's
    try-on button is hidden from a screen reader, as the button already
    says its name: "Jouw figuur", "Doe het aan". The title, result and
    progress heroes keep their name: there they are the picture on the
    page.

  English reads as before but for the stars ("2 of 3 stars") and the two
  buttons, which lose their "Your character" prefix. Nothing on screen
  changes: the grade, climb, a question before and after two misses, the
  result, progress and character screens are pixel-identical to main at
  320x568 and 390x844 in nl, en and es (the title screen's form moves a
  pixel or two between two shots of main itself). Played after the
  change in nl, es and en: `lang` right on every screen, after a switch
  on the character screen and after a reload; no "Your character",
  "Number pad", "delete", "minus", "point", "comma" or "/ 3 ★" read in nl
  or es; no errors. Specs hold the page's `lang` at start for a stored
  nl, es and en, "en" with nothing stored, and after a switch; the
  character's name in nl, es and en, as a drawing and as a still, after
  a switch; each
  language button's `lang` in every page language; the keypad's group
  and keys in nl, es and en with their faces unchanged, and following a
  switch mid-round; the minus in a Dutch round as "min", and in en and
  es; the comma key in a Dutch decimal round as "komma", its box still
  text; the stars in nl, es and en on both screens; the two buttons'
  pictures hidden and their names exactly their words. The specs that
  pinned "delete", "minus" and "point" keep their English values and
  gain nl and es; screen-words.spec.ts adds the keypad (and the progress
  screen's own words) to the screens that bring their words. test.ts
  puts the page's `lang` back to "en" after every spec. No CSS; the first
  load goes from 360.34 kB to 360.47 kB (main.js +135 bytes).
  Done here: the screen-reader words in English left by runs 30 to 34.
  Left for a later run: the game's name "Math Game" in nl and es (the
  page title, the title screen's heading, the manifest and the
  home-screen name; read in a Dutch voice now, "Mat Gaam"): a name or a
  phrase is Yobyn's decision, and translating it costs first-load bytes
  that need their own allowance; the answer box has no name and is read
  as "?"; the character screen's swatches share one name per row ("Huid"
  six times, "Oogkleur" four times); a month shown in the browser's
  language, not the child's (`toLocaleDateString(undefined, …)` in
  avatar-chooser.component.ts and scrapbook.component.ts); the score and
  streak chips' `aria-label` on a plain `span`, which many screen readers
  ignore; the coins to use read as the child's own ("Jouw munten 10c",
  the tray's `money-purse` word); and "2c" read as "2 c" (for the
  learning designer). On a real
  phone the progress screen's earned names may now hyphenate by their
  own language's rules (`hyphens: auto`), the intended effect of a right
  `lang`.
- **Questions, run 32: one round, counted once (2026-12-07).** Yobyn
  picked D1 from test report 32. Rounds were played as a child on a phone
  at 320x568, with touch taps, in nl, en and es, from groep 3, groep 6
  and klas 2 to 4. A finished round was paid again by any second visit to
  the result in the same session. Back from "Hoe ver je al bent" or the
  character, the browser back or Android's back gesture onto the result
  gave the XP twice (112 for a 9 of 10 instead of 56), 2 rounds and 20
  sums on the progress screen, the round's own 90% as "your best", and a
  false "Niveau omhoog!" with a Ronde bril the child never earned. The
  score stood in the ScoreService until a bonus game or "Opnieuw spelen"
  let it go, and every visit to the result banked what stood. After a
  last sum missed twice, the question screen's 1.5 s timer outlived the
  screen too: a child who tapped Next and went on to the progress screen,
  the character or a bonus game was pulled back to /result half a second
  later, out of the game, and "Opnieuw spelen" then a groep landed back on
  the grades. Now:
  - the result screen lets the round go the moment it is paid
    (result.component.ts, the end of `bankRound`), as `openBonus()`
    already did, so a later visit in the same session shows the saved
    result, as a reload does: the same stars, tiles, level-up note and
    prize, with nothing added and no keep offer;
  - the 1.5 s timer opens the result only for a round still waiting for
    it (question.component.ts, `isGameComplete()`), so once Next has
    opened the result it does nothing. A child who waits still gets the
    result 1.5 s after the second miss, and a child who leaves during the
    wait (Terug, the header's character, browser back) still gets the
    round's result, once, as before.

  Played after the change at 320x568 and 360x640: Next and then "Hoe
  ver je al bent", the character, the bonus game or "Opnieuw spelen" and
  a groep stay
  where the child tapped; back onto the result from the progress screen
  or the character shows the round again with 56 or 60 XP, 1 round and
  1 history entry; the wait and Terug during the wait reach /result at
  1.87 s and 1.93 s, as on main; no console errors. Specs play it with
  the real ScoreService, not a spy on `getFinalScore`: a second result
  screen in the same session awards nothing (1 history entry, the XP
  once, 1 round, the same level, items and bonus game) and shows the
  saved result; leaving by the progress screen, the character, the keep
  offer or the bonus game and coming back twice pays once; "your best" is
  the best of the other rounds, also on the round shown again; and after
  a last miss, no /result once the result has banked the round or a new
  round has started, /result at 1500 ms for a child who waits, and once
  for a child who leaves during the wait. The result screen's timeline is
  not touched. No CSS and no words; the first load stays 360.34 kB. Left
  for a later run: banking a finished round without the result screen,
  so a child who leaves during the 1.5 s wait could stay where they went
  (it needs the bank in a service); what browser back from the result
  does (it starts a new round at the same groep); the 1.5 s itself, as
  the worked line of a last sum missed twice is on screen only that long
  where sums 1 to 9 wait for Next; a stored `previousBest` of none read
  back as 0 (`parseResult`), so a round shown again says best 0, not
  none (not on screen today); and the question screen's `watchScore()`
  subscriptions, never let go; and a guest's unplayed bonus game and
  saved result are not moved into the new account at sign-up. A child
  who leaves during the wait and starts a new round within 1.5 s loses
  the waiting round, as on main, but is no longer sent to an empty
  result and on to the grades.
- **Look and feel, run 35: the round track stays in view (2026-12-07).**
  Whole rounds were played as a child on a phone, nine from groep 3 to
  klas 3 at 320, 360 and 390px in nl, en and es, with no errors, and
  where the round track stands as each new question arrives was measured
  at 320x568, 360x640, 390x844 and on a phone on its side (640x360,
  568x320). Run 18's rule only ever moved the page down: once a tall card
  came (a story, coins to count, a number line, the easier offer), the
  page stayed 89 to 241px down for the rest of the round, even on a plain
  "12 − 1 =" that needed 25px. On a 320 by 568 phone the ten pips, the ✦
  and the 🔥 were above the screen on most of a groep 3 to 6 round (groep
  3 en: whole on 0 of 10 questions), and at 640x360 a klas 2 round never
  showed the whole track. Check Answer started anywhere from y = 401 to
  517. Now each new question gets the least scroll its own card needs, up
  as well as down (question.component.ts, `showCheck`):
  - Check Answer ends 8px above the screen's foot, never past the top of
    the card, as in run 18; when the card fits, the page goes to the top
    or stays there, and when it already stands where the card needs it,
    the page is not touched;
  - the keys count with the button: on a phone on its side they stand
    beside the box and reach lower than Check, and counting only Check
    cut off their bottom row (0, −, ⌫);
  - still once a question, instantly, in the frame the card changes: a
    key, a first miss or a child's own scroll does not move it;
  - Check Answer is measured at its own size: it pops in from 80%
    (styles.css, `pop-in`) and was read on the pop's first frame, so run
    18's rule left it 4 to 5px low (564 of 568, 357 of 360).

  Played after the change: at 320x568 a plain sum lands at 26px with the
  whole track on screen and Check's foot at 559, a coin count at 130px
  with Check there too and the track partly off; at 640x360 and 568x320
  the lower of the keys and Check ends at 351 and 311, every key whole; at
  390x844 the page never moves. Measured with the designer's mock: Check
  at 513–560, where Next was; the whole track shows on 4–9 of 10 questions
  in groep 3 to klas 1 rounds against 0–5 before, at 360x640 groep 5 on 8
  of 10 against 2, and at 640x360 klas 2 on 10 of 10 against 0, the keypad
  whole. 390x844 does not change. A quick second tap on Next lands on the
  new card's Check, as it mostly did before: where the box is empty it
  shakes and costs no try, but a clock to set starts at 12:00, so its box
  is never empty, and the tap checks 12:00 and costs a try (both as
  before). Specs hold a tall card then a plain one coming back up to the
  plain one's own scroll, Check's foot at 8px above the screen's (caught
  mid-pop too), the box never above 8px, the keys whole when they reach
  lower than Check, a fitting card back at the top, no scroll when none
  is needed, one move a question, and the empty Check after a double tap
  on Next; run 18's specs pass as written. No CSS and no words; the first
  load stays 360.34 kB. Seen and left for a later run: tall cards
  (stories, coins, clocks, the easier offer open) keep the box-top cap, so
  their track can stay partly off; a card taller than the screen lands
  with the box at 8px and Check partly or wholly below the screen, as the
  brief intends (the sum before the button); a double tap on Next onto a
  clock to set costs a try, as before; on a phone on its side a right
  answer moves the page 14–21px through `focusNext()`, more often now that
  the card lands at the foot, and Next has the same pop-in, so measure it
  then; the sum is barely bigger than the keys and the typed
  answer smaller (28px against 25.6px keys and a 24px box, all in
  question.component.css, over its warning); after two misses the card has
  a tall empty middle (run 31's hidden keys keeping their room, on
  purpose); a first miss on "put coins down" empties the purse, a question
  for a learning brief; Next with the easier offer at 320x568 or 640x360,
  and Next moving 76–78px on hands-on second misses; the grown-ups' plan's
  wrap; the lone words ("wat je nu / leert" at 320 nl) and `--edge-read`.
  Still waiting: the double tap on Check on a second try that skips the
  answer.
- **Questions, run 31: change counted up from the price, ending on the
  change (2026-12-06).** Rounds were played as a child on a phone, five
  from groep 3 to klas 3 at 320, 360 and 390px in nl, en and es, with no
  errors; sums were drawn at every moment from groep 3 to klas 4 (6539
  distinct), and every change sum groep 5 and 6 can make (109 and 356)
  was listed in nl, en and es with its line now and the line proposed.
  After two misses a change question in groep 5 showed the answer and no
  line at all ("€3 en 35c → €4", "Het antwoord is 65c."), and so did a
  third of groep 6's ("€3,35 → €4", "€2 → €5"); the rest stopped on what
  was paid, not the change: "€3,75 + 25c = €4 → €4 + €1 = €5" under "Het
  antwoord is €1,25", the child left to add 25c + €1 alone. School
  teaches change by counting up from the price (aanvullen), the jumps
  added at the end. Now (money.ts, `countUp`) every change question has
  a line, in the card's own notation and words:
  - a price in whole euros, or paying with the next euro, is one jump,
    and that jump is the change: "€3 en 35c + 65c = €4", "85c + 15c =
    €1", "€4 + €6 = €10", "€3,35 + 65c = €4";
  - otherwise to the next euro, then whole euros to what was paid, and
    the jumps added: "€3,75 + 25c = €4 → €4 + €1 = €5 → 25c + €1 =
    €1,25", "10c + 90c = €1 → €1 + €4 = €5 → 90c + €4 = €4,90", "€3.75
    + 25c = €4 → … = €1.25" in English.

  The card, the answer, the box, the marking and the summary are
  unchanged; the grown-ups' plan shows the new line for a change fact
  missed from now on, but wraps it at 320px (below); count, make, pick
  and total keep their lines byte for byte, as does every line outside
  money (the same seeded draws before and after: only change lines
  moved). A round put
  down before, or a change fact missed before, keeps the line it was
  made with until it is asked fresh. Specs hold all 1395 change sums in
  nl, en and es, each amount read back by the spec in the band's own
  notation: a line for every one, every step a true `a + b = c`, the
  first on the price as the card writes it, a whole-euro price in one
  jump, else to the next euro and then whole euros to what was paid,
  one jump being the change and two added in order to end on it, at
  most 3 steps of at most 21 characters ("€1 and 10c + 90c = €2"); the
  brief's 12 examples word for word; and a fingerprint of the seeded
  money draws and of every change sum but its line, taken before. "Ends
  every line on the answer it is explaining" holds for change now: a
  line ends on the change, or in one jump adds it. No CSS and no words;
  money.ts stays in the round's lazy chunk and the first load stays
  360.34 kB. Left for a later run: the bridge through the next ten
  cents in groep 5 (too wide in English at 320px until amounts below the
  decimal band are written narrower), totals worked from the smaller
  amount, "10c × 4 = 40c", piles of more than four coins with no line,
  cents written "c" in nl and es, and the growth factor through 1% (next
  in line for the klas). Seen and left too: with "Wil je de rest wat
  makkelijker?" open at 320x568 (groep 5, nl), Next stands 120px above
  where Check was, as it already did on 563454b; and at 320px the
  grown-ups' plan wraps a three-step change line inside a step ("€3,75 +
  25c = €4 → €4 + €1 =" / "€5 → 25c + €1 = €1,25"), as it prints
  `worked` as one string, not in the card's rows a step. The plan
  printed it so before; this run's longer change lines make it show. A
  later run could give the plan the card's step rows.
- **Look and feel, run 34: the answer on its own line, the comfort on
  the next (2026-12-06).** Whole rounds were played as a child on a
  phone, five from groep 3 to klas 2 at 320, 360 and 390px in nl, en
  and es, with no errors, and then questions missed twice at nine sizes
  and languages, the phone on its side among them. After two misses the
  red message gave the answer and the encouragement as one run of text,
  balanced, so the break fell inside the encouragement: "The answer is
  14. Good try / — you'll get the next one!", "The answer is 0.07. Good /
  try —", "La respuesta es 6. ¡Buen / intento, la próxima te saldrá!",
  "Het antwoord is 7. Goed / geprobeerd —". Only Dutch at 320 broke as
  it should. Now the answer sentence ends its own line on the bold
  answer, and the encouragement is a line of its own under it
  (question.component.ts, `feedbackParts` gives the answer, its full
  stop and the encouragement as parts of their own; the template puts
  the last in a plain `div`, a block of itself, so no CSS). The words
  keep their phrases with no-break spaces (play-words.ts, `good-try`):
  the dash never starts a line, and "you'll get", "¡Buen intento" and
  "la próxima" are not split. At 320: "The answer is 4." / "Good try —
  you'll get" / "the next one!", "La respuesta es 80." / "¡Buen
  intento," / "la próxima te saldrá!"; from 360 the encouragement is one
  line in en and es; Dutch at 320 is as it was, the same three lines
  and 85px. The space after the full stop stays, so the message reads
  aloud as before, word for word, one announcement. The message grows
  one line only where the encouragement needs two (320 en and es, 390
  nl in a klas card); it sits in the keys' room, so on typed questions
  Next stays where Check was, and with the easier offer at 320x568 Next
  stays on screen.
  A first miss and a right answer's praise are one plain message, as
  before. A spec holds, for a sum, a money question and a story in nl,
  en and es: the encouragement in a block of its own below the line
  with the bold answer, the text before it exactly "The answer is X.",
  the message's text the feedback word for word; the words with plain
  spaces for no-break ones as they were, the kept phrases, no " —". No
  CSS; the first load stays 360.34 kB. Seen and left for a later run: a
  word alone on its last line at 320px on the climb, result and progress
  screens, the screen-reader words in English, the plain box's own edge
  (`--edge-read` on white), and the phone-on-its-side issues. Large
  text: at 150–200% device text size "Goed / geprobeerd" and "Good /
  try" still split; no-break spaces there were tried and make the
  message wider than the screen, so they were not added. At 320px with
  200% text the kept phrases "geprobeerd —" and "¡Buen intento," push
  the red message about 25px past the card's edge in nl and es. Older
  Safari, without `text-wrap: balance`, can leave a word alone on the
  last line ("te / saldrá!", "the next / one!"). On the hands-on
  questions (coins, clock, number line) Next moves 76–78px down where
  the message gains a line, against 55px before: run 31's "Next stays
  where Check was" never held there. Also seen, and already on main: a
  quick double tap on Check on the second try skips the answer, as Next
  appears under the finger; and on a phone on its side (640x360) with
  the easier offer, Next's bottom is 5px off screen.
- **Questions, run 30: tenths added and taken away on the number line
  (2026-12-05).** Sums were drawn at every moment from groep 3 to klas 4
  (6582 distinct), and every sum the `tienden` topic can make (5985) was
  listed with its line now and the line proposed. Adding and taking away
  tenths (groep 6 E, 7 B, 7 M) was worked after two misses through whole
  tenths: "46 + 48 = 94 → 4,6 + 4,8 = 9,4". That times 10 without saying
  so, works a sum as hard as the question that it never shows, repeats
  the question as its second step, and never shows the moment the tenths
  pass a whole, where children write 4,6 + 4,8 = 8,14 and 8,6 − 2,9 =
  6,3. A groep-6 class works it on the number line (rijgen), the method
  the game's own whole-number lines use from groep 4 ("79 + 10 = 89 → 89
  + 7 = 96"). Now (written-form.ts, `formWorkedStep`, `tienden`) the
  wholes jump first, the tenths after, bridged over the whole they pass:
  - "4,6 + 4 = 8,6 → 8,6 + 0,4 = 9 → 9 + 0,4 = 9,4", "8,2 − 4 = 4,2 →
    4,2 − 0,2 = 4 → 4 − 0,7 = 3,3", "4,8 + 0,2 = 5 → 5 + 0,7 = 5,7",
    "9,4 − 6 = 3,4 → 3,4 − 0,4 = 3";
  - with no wholes to jump and no whole passed, the tenths first and the
    whole after, as groep 4's "4 + 2 = 6 → 30 + 6": "0,9 − 0,1 = 0,8 → 8
    + 0,8 = 8,8"; 4,3 − 0,3 splits the number, "4,3 = 4 + 0,3 → 4,3 −
    0,3 = 4", so it has a line of its own and never falls back to one on
    the kept tenths (43 − 3);
  - two numbers under one that stay under or land on one are still
    counted in tenths, as the idea is first met: "3 + 4 = 7 → 0,3 + 0,4 =
    0,7", unchanged.

  Every number is written as the card writes it, "4.6 + 4 = 8.6 → …" in
  English, the minus a real one, 2 or 3 steps and at most 45 characters,
  wrapped on a 320px phone between its steps, never inside one. The answer, the card, the
  box and the marking are unchanged; the grown-ups' plan shows the same
  line. Every other form's line is byte for byte as before (the
  designer's sampler run before and after with the same draws). Specs
  hold all 5985 sums with a comma and a point, each step read back in
  tenths by the spec itself: every step true (the split too), the end on
  the answer, the wholes first exactly when the second number has any, no
  number jumped with both a whole and a tenth, a bridge exactly when the
  tenths pass a whole with the next step from that whole, no number past
  9,9 but the 10 of "3 + 7 = 10", only the card's sign; and the brief's
  examples word for word. No first-load change: the line is in
  written-form.ts, which is lazy. Left for a later run: the growth factor
  through 1% (next in line), the area line that repeats the question,
  "1/4 = 1/4" as a step, te-keer-te from × 20, and the welk-procent line.
- **Look and feel, run 33: a second try starts in a clean box
  (2026-12-05).** Whole rounds were played as a child on a phone, four
  from groep 3 to klas 2 at 320, 360 and 390px in nl, en and es, with no
  errors, and then a first miss followed by the second try in groep 4,
  groep 7 and klas 1. A first miss empties the box and frames it red
  with a pink fill, the verdict on the try that missed; but the box kept
  that frame while the child typed the next try, so "68 − 50 = [7]",
  "34 − 2 × 5 = [7]" and a story's box showed the new answer in red
  before Check, as if it were already wrong. Now the box is red after a
  first miss only while it is empty (question.component.html, the
  answer box's `incorrect` also asks for an empty `userAnswer`): the
  first key, a figure or the minus, or a typed figure, and the box is
  the plain box of a first try, `--edge-read` round the white, with the
  blue focus ring under a hardware keyboard; the red fades out on the
  box's own 0.3s transition, and only colours change, so nothing on the
  card moves. Deleted back to empty, the box is red again: the same
  state as right after the miss. The miss message stays in its red chip,
  word for word, until Check; it is the one signal that is not colour. A
  second Check is unchanged: right is the green box and the praise,
  wrong is the answer given in the box's own colours (run 6) with the
  worked line and the keys aside (run 31). Every form with the box gets
  it the same way (sums, stories, money with its "c" or "€", the box
  over a fraction's line, klas equations, a clock read); the hands-on
  forms have no red box. A spec holds, for a sum, a money question and
  a story, through the keypad in nl, en and es and through a typed
  figure: the empty box red (`--bad`, `--bad-read-surface`), the box
  after one key or figure without `incorrect` and in a first try's
  colours, the focus ring, the message unchanged, red again when deleted
  to empty, the box, keys, message and Check in their places, and both
  second Checks. A minus typed alone on a hardware keyboard into a
  number box is no number yet to the browser, so that box stays red
  until a figure follows. No CSS, TS or words; the first load stays
  360.34 kB. Seen and left for a later run: the miss message's "Good /
  try" split over two lines in en and es, the screen-reader words in
  English (next in line, needing first-load room agreed), a word alone
  on its last line at 320px, a right answer's praise far below the sum,
  the plain box's own edge (`--edge-read` on white is about 1.6:1, under
  the 3:1 a control's edge needs; a token in src/styles.css, so every
  box), and a lone space typed into a text box, which Check reads as 0
  and so costs a try.
- **Questions, run 29: rounded to one decimal, written with one decimal
  (2026-12-04).** Sums were drawn at every moment from groep 3 to klas 4
  (6512 distinct), every sum the two topics that round to one decimal can
  make was listed with its line and its answer, and five cards were looked
  at on a 320px phone in nl, en and es. One rounding in ten came out on a
  whole number, and the game wrote it as one: "Rond af op 1 decimaal 24,98
  ≈ ?" was answered "Het antwoord is 25" over "24,98: 8 ≥ 5 → 25", and a
  right "25" stayed "25" in the green box. School writes 25,0: the nought
  is what says "to one decimal", and 25 is the answer to rounding to a
  whole number. Nothing showed the carry over the comma either, where
  children write 24,10. Pythagoras to one decimal had the same fault
  ("√145 = 12,04… → 12") and hid the deciding figure when it was a
  nought ("√13 = 3,6… → 3,6"). The cause was `decimal()`, which drops
  trailing noughts, rightly for "2,5 + 2,5 = 5" and every other comma
  sum. Now (written-form.ts, `oneDecimal` and `twoDecimals` beside it,
  and `roundsToOneDecimal`) the two forms `afronden-decimaal`
  (klas 1 E, klas 2 B) and `schuine-zijde` (klas 3 E) write:
  - the answer with exactly one figure after the sign, in the box after
    two misses, the message and the part said louder, and the grown-ups'
    plan: "Het antwoord is 25,0.", "The answer is 25.0.", "La respuesta
    es 25,0.";
  - the line ending on it, the carry a step of its own exactly when the
    first decimal is a 9 that goes up: "24,98: 8 ≥ 5 → 24,9 + 0,1 =
    25,0", "9,96: 6 ≥ 5 → 9,9 + 0,1 = 10,0", "25,03: 3 < 5 → 25,0";
  - the root with both its figures: "8² + 9² = 64 + 81 = 145 → √145 =
    12,04… → 12,0", "√13 = 3,60… → 3,6".

  Marking is unchanged: 25, 25,0, 25,00 and 25.0 are right, as school
  would not mark a missing nought wrong; 24,10, 24,9 and 25,1 are wrong.
  After a right answer the box reads back as school writes it, "25"
  typed shows 25,0, as a typed 345 shows 3:45 on a clock; while typing
  and after one miss it keeps what was typed. `decimal()` is unchanged,
  and every other topic's line and answer are byte for byte as before
  (the designer's sampler run before and after). Specs hold all 2610
  roundings and all 32 Pythagoras sums with a comma and a point: one
  figure after the sign, equal to the sum rounded to a tenth; the line's
  shape, every step true, the carry exactly for x,95 to x,99; at most 32
  and 46 characters. No first-load change: `roundsToOneDecimal` lives in
  written-form.ts, as sum-form.ts is in the first load and put 70 bytes
  on it. Left for a later run: groep
  6's tenths through whole tenths ("48 + 9 = 57 → 4,8 + 0,9 = 5,7", next
  in line), the growth factor through 1%, the area line that repeats the
  question, "5/8 = 5/8" as a step, and 21 × 19 from 21 × 20.
- **Look and feel, run 32: the prize comes into view
  (2026-12-04).** Whole rounds were played as a child on a phone, five
  from groep 3 to klas 4 at 320, 360 and 390px in nl, en and es, with no
  errors. On a 320x568 phone a first round levels up and wins the Pet,
  but the result screen came to rest on the stars, the character and the
  numbers, with "Niveau omhoog! Je hebt verdiend: Pet" and its sticker
  42 to 144px below the bottom edge; at 360x740 only a 14px sliver of it
  showed. The sticker, the picture meant to tell a child who cannot yet
  read "verdiend" what they won, was the part they could not see, and it
  was met in passing on the way down to Play again. Now, 400 ms after the
  stars, the tiles and the level bar have all landed (the later of
  `revealTimeline(...).done` and the bar's 800ms, so a round with no
  stars that crosses a level still waits for the bar), the page glides
  once, just far enough for the lower of the level-up and event notes to
  end 16px above the screen's bottom (round-card.ts, `prizeScroll`;
  result.component.ts,
  `bringPrizeIntoView`). It never goes so far that the heading loses its
  top, never back up, and not at all when the note is in view or there is
  none: at 320x568 nl it moves about 168px and the character, the
  heading, the tiles, the level and the whole note are on screen, the
  stars gone off the top after they have landed; at 390x844 it does not
  move. On a phone on its side the brief guessed it would fall at most 5px
  short; at 640x360 it moves 136px from the top, held by the heading's
  cap: with a one-line heading the ring's top loses about 3px and the
  note's bottom about 8px of its padding; with a two-line heading (0 or 1
  star) the note ends about 30px below the edge, so the lower third of
  the sticker stays out of view; still far better than before, when none
  of the prize was in view. A round shown again that was never seen gets
  the same. Under
  reduced motion the same move is made on the first tick, with no glide.
  A tap, a touch, a wheel or a key before the moment, all listened for
  passively on the window (never 'scroll', which the router's arrival
  and the glide itself would trip), and nothing moves; leaving the screen
  calls it off. Focus stays and nothing is announced. A spec holds the
  distance (in view, below, capped at the heading, never below 0) and, on
  a fake clock with the notes placed by hand so no font counts: one
  smooth move at the reveal's end plus 400ms, or at the bar's end plus
  400ms on a level-up with no stars, to the lower of two notes;
  none in view, with no prize, after each of the four inputs or after
  leaving; the listeners passive and removed; 'auto' at once under
  reduced motion; and the same for a round shown again. No CSS, HTML or
  words; the first load stays 360.34 kB. Seen and left for a later run:
  a right answer's praise far below the sum (run 31 kept the dimmed keys
  on purpose), a word alone on its last line at 320px, the tall empty
  middle after two misses on a short sum, and the keypad's, the
  character's and the page's screen-reader words in English (next in
  line).
- **Questions, run 28: the clock said as the child says it
  (2026-12-03).** Sums were drawn at nine moments from groep 3 to klas 1,
  every time the four clock topics ask was listed with its line, and
  three clocks were looked at after two misses on a 320px phone. Every
  clock line counted the big hand's fives: "6 × 5 = 30 → 8:30" at the end
  of groep 3, before the tables; "12 → 8:00", a bare number; "1 × 5 = 5",
  "11 × 5 = 55", a fact outside the tables; and "0 × 5 + 3 = 3 → 4:03",
  also under "The answer is 4:03" in English. None of them said "half 9"
  or "kwart voor 4", and that is where children go wrong: half 9 typed as
  9:30, kwart voor 4 as 4:45. Now (written-form.ts, `saidTime`, used by
  `formWorkedStep` for `klok` and `klok-zet`) the line is the time as
  the child says it in class, the sum from the number said to the
  minutes when that number is not them, then the digital time, in the
  child's own language (`StepWords.language`, Dutch when not given):
  - "half 9 → 8:30", "kwart voor 4 → 60 − 15 = 45 → 3:45", "10 voor half
    4 → 30 − 10 = 20 → 3:20", "7 over half 4 → 30 + 7 = 37 → 3:37", "3
    over 4 → 4:03";
  - "half past 8 → 8:30", "quarter to 4 → 60 − 15 = 45 → 3:45", "23
    minutes to 4 → 60 − 23 = 37 → 3:37", "3 minutes past 4 → 4:03"
    ("minutes" only for a minute that is not a five);
  - "las 8 y media → 8:30", "la 1 menos cuarto → 60 − 15 = 45 → 12:45".

  The same line for a clock read and a clock set. The longest is "las 11
  menos cuarto → 60 − 15 = 45 → 10:45" (42 characters, no step over 20),
  two lines at 320px. A spec holds every time the four topics ask, both
  forms, in nl, en and es with a comma and a point: it ends on the
  answer the card gives; read back per language it is the time asked
  ("half" is the next hour in Dutch and this one in English); no ×, no :
  but the time's, no bare number; a middle step exactly when the number
  said is not the minutes, true and whole; each language's own words, "la
  1" and "1 minute"; at most 42 characters. The brief's table is held
  word for word in nl, en and es. The grown-ups' plan keeps the Dutch
  line, as its "van" is Dutch today. No first-load change. Left for a
  later run: groep 6's tenths ("19 + 49 = 68 → 1,9 + 4,9 = 6,8"), the
  area line that repeats the question, rounding to one decimal dropping
  the nought (next in line), and 21 × 19 worked from 21 × 20.
- **Look and feel, run 31: the keypad steps aside for the answer
  (2026-12-03).** Whole rounds were played as a child on a phone, six
  from groep 3 to klas 4 at 320, 360 and 390px in nl, en and es, with no
  errors. After two misses the worked line explained a picture the child
  could no longer see: on a 320px phone the page scrolled 92px to bring
  Next on screen, so "Welk getal hoort bij de pijl?", the line and its
  arrow went off the top while "100 − 10 − 10 − 10 = 70" stood under 232px
  of dimmed keys that did nothing more. On every phone those keys split
  the box with its answer from the way to it. Now, once the answer is
  given on a keypad question, the keys are hidden (`visibility: hidden`,
  so no finger and no screen reader finds them) and keep their room, and
  upright the verdict, the worked line and the easier offer take it, 22px
  under the sum. Next clears the hidden keys and stands where Check was
  (within 3px), so the page does not move: at 320px the question, the
  line, the box, the answer, the way to it and Next are all on the
  screen. Taller words push Next down under them, and focusNext works as
  before. The keys are a float that takes no width (keypad.component.css,
  `:host(.aside)`); a phone on its side and a large tablet hide them and
  keep their column, as the answer already sits by the sum there. A
  right answer, a first miss and the questions answered by hand (the
  arrow put on a line, the clock set, coins put down) are as before. A
  spec draws the card at 320, 360, 390 and 768px in nl, en and es, for
  a sum, a money question and a story: keys hidden and out of reach, the
  answer within 24px of the sum and inside the keys' room, the worked
  line full width, Next within 4px of Check, and the offer under the
  words with Next under it. No new words. question.component.css was
  over its warning, so the new rules are paid for by one 600px block
  instead of two, shorter selectors with the same reach and a rule
  shared: compiled 4.78 kB → 4.77 kB, pixel for pixel as before
  everywhere else. The shorter `.currency` no longer outweighed fit.css's
  1.75rem for € and c on a phone on its side, a rule there that had
  never taken; that rule is gone, so they stay 2rem (a spec holds 32px)
  and the first load goes from 360.38 kB to 360.34 kB. Seen and left for a
  later run: a word alone on its last line at 320px, the result screen's
  reward below the fold at 320px, the keypad's and character's
  screen-reader labels in English, and klas 4's "400 × 1.15" worked
  through 1% (for the learning designer).
- **Questions, run 27: the number line worked as the jumps along it
  (2026-12-02).** Sums were drawn at nine moments from groep 3 to klas 1,
  with the line each shows after two tries, and four questions looked at
  on a 320px phone. After two misses on a line of tens, hundreds,
  thousands or tenths the line was "100 − 3 × 10 = 70": read left to
  right, as every child does before klas 1, that is 970, with a × groep 3
  has not learnt (tables start at groep 4) and a comma number times a
  whole one groep 6 has not met. In English the tenths line wrote "4 − 3 ×
  0,1 = 3,7" under "The answer is 3.7". Now (written-form.ts, the
  `getallenlijn-*` case of `dutchWorkedStep`) the line is the jumps from
  the nearest number on the line, one streepje each, as the workbook draws
  the arcs:
  - "100 − 10 − 10 − 10 = 70", "0 + 100 + 100 = 200", "10 000 − 1000 −
    1000 = 8000";
  - "4 − 0,1 − 0,1 − 0,1 = 3,7", and "4 − 0.1 − 0.1 − 0.1 = 3.7" in
    English, in the card's own decimal sign;
  - a line of ones unchanged: "50 − 3 = 47", "0 − 3 = −3".

  The arrow put on the line gives the line its read form gives. At most
  five jumps ("0 + 1000 + 1000 + 1000 + 1000 + 1000 = 5000"), two lines at
  320px. A spec holds every sum every number-line topic makes, with a
  comma and a point: one step with no × or :, true read left to right,
  from the nearest number on the line, ending on the answer as the card
  writes it, each jump the line's step and all one way, one to five of
  them, a line of ones as before, only the card's decimal sign, and the
  same line for the arrow put on it. The grown-ups' plan shows the new
  line too. No first-load change. Seen and left for a later run: the
  clock's "6 × 5 = 30 → 1:30" in groep 3 and "0 × 5 + 4 = 4", groep 6's
  "17 + 18 = 35 → 1,7 + 1,8 = 3,5", rounding to one decimal dropping the
  nought, and the area line that repeats the question.
- **Look and feel, run 30: what was won, shown where it is said
  (2026-12-02).** Whole rounds were played as a child on a phone, six
  from groep 3 to klas 3 at 320, 360 and 390px in nl, en and es, with no
  errors. A round that levels up said "Je hebt
  verdiend: Pet" in words only, and a child of six who cannot yet read
  "verdiend" did not know what they had won. Now each line of the
  level-up note has a sticker on the left: the kid hero wearing the
  thing (a top on the whole character), or a pet, a bag or shoes as the
  thing itself (🐱), in a 48px ring of its own colour on
  `--surface-read`, hidden from a screen reader. It is the same picture
  as its tile on the progress screen: both, and "Put it on", now draw it
  with `heroWearing` (avatar/item-icons.ts). The name is in bold, and the
  sentence is unchanged in every language. A spec holds the cap on the
  kid hero, a pet by itself, the sentence in en, nl and es, and the
  longest names ("Camiseta de estrella", "Zapatillas con luz") beside an
  unsqueezed ring at 320px. result.component.css was over its warning,
  so the new rules are paid for by sharing what the two ways on, and the
  two prize notes, repeated, and by one reduced-motion block: compiled
  4.47 kB → 4.42 kB, with the screen pixel for pixel as before on a
  round that does not level up. First load unchanged. Seen and left for
  a later run: after two misses the dimmed keypad pushes the worked line
  below the fold at 320px; cents written "c" in nl and es (for the
  learning designer); a word alone on its last line at 320px; and the
  keypad's and character's screen-reader labels in English.
- **Questions, run 26: a comma number times a table, and times or
  shared by 10, split into its places (2026-12-01).** Sums were drawn at
  eight moments from groep 4 to klas 3, with the line each shows after
  two tries. Groep 7's "2,75 × 8" was worked as "275 × 8 = 2200 → 2,75 ×
  8 = 22", through a harder sum with a hidden : 100; "6,91 × 10" as "691
  × 10 = 6910 → 6,91 × 10 = 69,1", the detour run 22 took away from 100
  and 1000; and "9,8 : 10" as "0,98 × 10 = 9,8 → 9,8 : 10 = 0,98",
  starting from the answer. Now (written-form.ts, `commaTimesSteps` and
  `commaShareSteps`):
  - the whole and the tenths: "6 × 6 = 36 → 0,9 × 6 = 5,4 → 36 + 5,4 =
    41,4"; a one is one group more, "0,1 × 6 = 0,6 → 6 + 0,6 = 6,6";
  - quarters, from four of them making 1: "4 × 4 = 16 → 0,25 × 4 = 1 →
    16 + 1 = 17", and ,75 as nearly the next whole, "3 × 8 = 24 → 0,25 ×
    8 = 2 → 24 − 2 = 22"; "0,25 × 4" is "0,25 = ¼ → 4 : 4 = 1";
  - times 10 a step for each figure: "6 × 10 = 60 → 0,9 × 10 = 9 → 0,01 ×
    10 = 0,1 → 60 + 9 + 0,1 = 69,1";
  - shared by 10 the same: "20 : 10 = 2 → 6 : 10 = 0,6 → 2 + 0,6 = 2,6";
    a single figure as tenths, "1 : 10 = 0,1 → 7 × 0,1 = 0,7".

  Times and shared by 100 and 1000 keep run 22's line. A spec holds every
  sum the two topics make, with a comma and a point: never empty, each
  step true, every times or shared step a single figure by 2 to 10 (the
  quarter facts and 7 × 0,1 apart), nothing times 1, never from the answer
  or the number without its comma, the last step only what was said
  before, at most four steps, ending on the answer. No first-load change.
  Seen and left for a later run: rounding to one decimal drops a nought
  (9,02 → 9, √145 → 12), the clock's "1 × 5 = 5 → 8:05", and the growth
  factor through 1% where the handy percentages would do.
- **The delivery team (2026-12-01).** Yobyn: "We need to add to the
  scheduler an agent that thinks like a game designer and give that
  instructions to the coder; each step in the delivery cycle needs to be
  professional in their field and think like it." Each night run is now
  delivered by roles, each with its own brief in .claude/agents/: a game
  designer (01:00) or a Dutch maths teacher and learning designer (22:00)
  plays the game and writes ONE brief with acceptance criteria; a
  developer builds it test first; an independent QA tester verifies it on
  phones in three languages; a code reviewer reviews the diff; the run
  itself, as delivery lead, opens the PR, waits for CI, merges and
  reports. See .claude/agents/README.md.
- **Look and feel, run 29: Put it on shows it on (2026-12-01).** Whole
  rounds were played as a child on a phone: groep 5 at 320px in en,
  groep 3 at 360px in nl, klas 4 at 390px in es, with no errors. A round
  that levels up says "You unlocked the Cap" and offers "Put it on", but
  the character on that button was the character as it was: the cap was
  only a word. Now the button's character already wears what was just won
  (`tryOn` on the result screen; the kid hero, whose wardrobe it is, as on
  the progress screen). A pet, a bag or shoes, hardly seen on a 32px head
  and shoulders, shows as the thing itself (🐱). Tried on, not put on: the
  character is unchanged until the child chooses. No CSS added (the
  result screen's is over its warning); first load unchanged.
- **Questions, run 25: the tables of 6 to 9 worked as groep 5 learns them
  (2026-11-30).** Rounds were played as a child in groep 3, groep 5 and
  klas 2 (the generator's sums at each moment, with their worked lines).
  Groep 5's tables of 6 to 9 were worked after two tries through the fives
  with the rest added in one go: "8 × 9" as "8 × 5 = 40 → 40 + 32 = 72",
  the 32 being 8 × 4, a second times sum hidden inside the adding. And
  10 × 7 went through the fives, though ten times is a nought. Now
  (worked-step.ts):
  - a nine from ten times, one less: "8 × 10 = 80 → 80 − 8 = 72",
    "10 × 8 = 80 → 80 − 8 = 72" for 9 × 8;
  - a seven or eight from the fives, the rest said as the fact it is:
    "7 × 5 = 35 → 7 × 3 = 21 → 35 + 21 = 56";
  - a six stays one more: "7 × 5 = 35 → 35 + 7 = 42";
  - ten times has no line, as 6 × 10 had none.

  A spec holds every fact of the tables of 6 to 9: each step true, every
  times sum from a table already known (2, 3, 5 or 10), every number added
  or taken away one said before, ending on the answer. A division is read
  back as its times fact, unchanged. No first-load change.
- **Look and feel, run 28: the right answer said louder (2026-11-30).**
  Whole rounds were played as a child on a phone: groep 3 at 320px in es,
  groep 6 at 390px in nl, klas 3 at 360px in en, with no errors. After
  two tries the game gives the answer away, but "La respuesta es 14.
  ¡Buen intento, la próxima te saldrá!" was one size and one weight: the
  14, the one thing to take from the question, sat in the middle of the
  sentence like any other word. Now the answer is bold and 30% larger
  than the words round it (`feedbackParts` on the question; the message
  reads word for word as before, for a screen reader too). A right
  answer's praise keeps its size. question.component.css paid for it:
  `background: transparent` (a div's own) and a second 480px block went,
  so it is 21 bytes smaller than before. First load unchanged.
- **Questions, run 24: a percentage worked through the handy ones
  (2026-11-29).** Rounds were played as a child in groep 4, groep 6 and
  klas 1 (the generator's sums at each moment, with their worked lines).
  Groep 8's "65% van 280" was worked after two tries as "5% van 280 = 14
  → 13 × 14 = 182", and "42% van 700" as "1% van 700 = 7 → 42 × 7 = 294":
  a last step harder than the question. School builds a percentage from
  the handy ones, and now so does the line (written-form.ts,
  `percentSteps`):
  - 65% van 280: "50% van 280 = 140 → 10% van 280 = 28 → 5% van 280 = 14
    → 140 + 28 + 14 = 182";
  - 42% van 700: "40% van 700 = 280 → 2% van 700 = 14 → 280 + 14 = 294";
  - 45% as 50% less 5%, 49% as 50% less 1%, 95% and 90% as all of it less
    5% or 10%, 35% as 25% and 10%, 75% as 50% and 25%.

  30%, 40% and 2% to 9% keep their table fact (3 × 46, 4 × 7). A spec
  holds every percentage groep 8 is asked: each part a handy one and
  true, the parts making the percentage, ending on the answer, at most
  four steps, and never two numbers of two figures times each other. The
  grown-ups' plan shows the same line. No first-load change.
- **Look and feel, run 27: what was earned as a sticker book (2026-11-29).**
  Whole rounds were played as a child on a phone: groep 4 at 320px in nl,
  groep 8 at 390px in en, klas 2 at 360px in es, with no errors. On the
  progress screen, the things earned were chips as wide as their words:
  on a 320px phone "Tovenaarshoed" or "Gestreept shirt" stood alone on
  its row, so twenty things made a long column down the screen. They are
  now tiles of one width, the picture (larger, 48px) above its name,
  three to a row on a 320px phone and on a 390px one. A long name breaks
  in the child's own language ("Tovenaars-hoed"): the list carries the
  game's language. A spec holds a 320px screen to three or more tiles a
  row, of one width, each name under its picture and inside its tile.
  Only the progress screen's own CSS changed; first load unchanged.
- **Questions, run 23: a second story for groep 8 and klas 2 (2026-11-28).**
  Run 21 counted the stories that fit each sum up to groep 8's middle;
  carried on to klas 2, it found volume, temperatures below nought, prices
  going up or down and Pythagoras with one story each, and which
  percentage with its test story only for 50 sums or fewer. Six new
  stories, in nl, en and es, each telling exactly its sum's numbers
  (story.ts):
  - volume: how much water an aquarium holds;
  - temperature: the valley and the mountain top, colder up there or
    warmer down there;
  - a price up or down: a swimming pass next year, a bike in the sale;
  - which percentage: the children going on the school trip;
  - Pythagoras: how long a kite's tight string is.

  Every one fits a 320px phone with Check Answer on screen. The spec that
  wants two stories per topic now holds these five topics too. No
  first-load change (stories live in the round's chunk).
- **Look and feel, run 26: the line says its number (2026-11-28).** Whole
  rounds were played as a child on a phone: groep 3 at 360px in es, groep
  6 at 390px in nl, klas 2 at 320px in en, with no errors. Once a number
  line was answered, the number stood only in the box under it, and the
  line itself never said it: right or given after two tries, nothing
  joined "47" in the box to the arrow above. Now, once answered, the line
  says the number beside its arrow in the right answer's green, as large
  as the line's own numbers (`said` on number-line.component, `lineSaid`
  on the question); read or placed, with the school's comma or point.
  Near the right end it stands on the arrow's left, so "10 000"'s
  neighbour stays inside the drawing. Its own CSS; the question card's is
  unchanged; first load unchanged.
- **Questions, run 22: times and shared by 100 or 1000 a ten at a time
  (2026-11-27).** Noticed in last night's look-and-feel round: after two
  tries, 3,45 × 100 was worked as "345 × 100 = 34500 → 3,45 × 100 = 345",
  and 72 : 100 as "0,72 × 100 = 72 → 72 : 100 = 0,72": a detour through
  a sum harder than the one asked. Groep 7 learns that times 10 moves
  every figure a place along, so times 100 is that twice (written-form.ts):
  - 3,45 × 100: "3,45 × 10 = 34,5 → 34,5 × 10 = 345";
  - 2,4 × 1000: "2,4 × 10 = 24 → 24 × 10 = 240 → 240 × 10 = 2400";
  - 72 : 100: "72 : 10 = 7,2 → 7,2 : 10 = 0,72".

  Times or shared by 10 is the one step and keeps its line, as does a
  comma number times a table (2,5 × 4). A spec holds every such sum groep
  7 is asked to a step per nought, each true, ending on the answer. The
  grown-ups' plan shows the same line. No first-load change.
- **Look and feel, run 25: a right answer said louder (2026-11-27).**
  Whole rounds were played as a child on a phone: groep 4 at 320px in nl,
  groep 7 at 390px in en, klas 3 at 360px in es, with no errors. A right
  answer was a small pale chip under the keypad ("✓ Well worked out!"),
  where a miss filled the card's width in two lines: the game said less
  for a right answer than for a wrong one. The praise is now bold and
  1.3rem (a miss's words are 1.05rem on a phone), in the same green. With
  its bonus points it takes two lines on a 320px phone, and Next stays on
  screen. question.component.css paid for it by writing its transitions
  as `0.3s` (all and ease are the defaults): the same size as before. The
  first load is unchanged. (The worked line it noticed for 5,29 × 100 is
  questions run 22.)
- **Questions, run 21: a second story where there was one (2026-11-26).**
  Counting the stories that fit each sum, at every moment that tells one,
  found groep 3 and 4 with four per kind of sum but groep 5 to 8 with one
  for each measure (3 m = ? cm, 7 km, 8 kg, 8 uur), one for a percentage
  (25% van 120), one for a scale, one for taking away within 10 000, and
  one or two for a part of an amount. A round never tells a story twice,
  so such a topic was told once a round at most, and always in the same
  words ("Het springtouw van Sam is 3 meter lang"). Eight new stories, in
  nl, en and es, each telling exactly its sum's numbers (story.ts):
  - measures: the school corridor in metres, cycling to Grandma's in
    kilometres, a crate of apples in kilos, a swimming party in hours;
  - a part: a third of the marbles are blue;
  - a percentage: the seats taken in a theatre;
  - a scale: the cycle path on the park map;
  - within 10 000: the pieces of a jigsaw still to put in.

  Every one fits a 320px phone with Check Answer on screen. A spec now holds
  two stories at least for every sum of those topics. Still one story:
  volume, temperature and Pythagoras (groep 8, klas 2), for a later run.
- **Look and feel, run 24: a missed arrow stays on the line (2026-11-26).**
  Whole rounds were played as a child on a phone: groep 3 at 390px in en,
  groep 5 at 320px in es, klas 1 at 360px in nl, with the new clocks to
  set and lines to place among them, and no errors. When a number was put
  on the line in the wrong place twice, the arrow jumped to where it goes
  and the child's own arrow was gone: put on 200 for 210, there was no
  seeing how far off it had been. Now the child's arrow stays where it was
  put, pale (the reading colour's dim, at 0.6), drawn under the arrow where
  the number goes (`missed` on number-line.component, `lineMissed` on the
  question). Only once the answer is given, and only when it was off. Its
  own component CSS; the question card's is unchanged; first load unchanged.
- **Questions, run 20: the tables of 2 and 5 worked as groep 4 learns
  them (2026-11-25).** A sweep of every topic for sums with no worked line
  after two tries found groep 4's new tables silent: "6 × 5", "7 × 2"
  (all of tafels-1-2-5-10, most of tafels-1-5-10), on the old rule that
  twos and fives "need no talking through". These are the tables groep 4
  is learning, by two ways school teaches them (worked-step.ts):
  - the table of 2 as a double: "7 + 7 = 14";
  - the table of 5 as half of the table of 10: "6 × 10 = 60 → 60 : 2 = 30"
    (÷ in English).

  One time and ten times stay quiet (the line would be the answer again).
  The other tables keep their lines. The sweep's other silent ones are
  silent on purpose: single figures within 10, a sum ending on a whole ten
  (13 − 3), and a table fact with a 1, which a round never asks from groep
  5 (`tableWithOne`). A spec holds every 2 and 5 fact groep 4 is asked to a
  true line ending on its answer. No first-load change.
- **Waar hoort 47? The number line the other way round (2026-11-25).**
  Yobyn: "The getallenlijn, can that be a game". Half of every number line
  (`LINE_PLACE_SHARE`, same topics and groeps, 3 to klas 1) is now asked
  the other way round: "Waar hoort 47?" over a line with no arrow. A tap
  puts the arrow on the nearest mark, a drag moves it along, the arrow keys
  move it a mark at a time (the line is a slider for a screen reader). No
  box and no keypad; Check asks for the arrow first, then reads the number
  at its mark (3.7 for tenths, −6 below nought). The arrow stays for a
  second try; after two it stands where the number goes, with the worked
  line. Forms `getallenlijn-zet-*` (`lineFormOf` gives the line drawn); the
  read line's own component, with `placing`, in the round's lazy chunk.
  First load +75 bytes for the seven form names.
- **Zet de klok: the hands dragged into place (2026-11-25).** Yobyn:
  "telling time, moving the clock hand in the right position". Half the
  clock questions (`CLOCK_SET_SHARE`, same topics and groeps) now ask
  "Zet de klok op 3:45" over a bigger clock whose hands are dragged:
  a finger takes the nearer hand; the long hand snaps to the five minutes
  (every minute in groep 5), the short hand to the hour, creeping on with
  the minutes. Each hand is a slider for the arrow keys and a screen
  reader. No box and no keypad; Check reads the hands as 345 and marks it
  as a typed time. The hands start at 12:00 (never the time asked), stay
  put for a second try, and show the time asked after two, with the worked
  line "9 × 5 = 45 → 3:45". Form `klok-zet`; pure geometry in clock-face.ts
  (angleAt, minutesAt, hoursAt, nearerHand). Its own component and CSS in
  the round's lazy chunk; first load +9 bytes for the form name.
- **Look and feel, run 23: units read as maths (2026-11-25).** Whole
  rounds were played as a child on a phone: groep 4 at 360px in es, groep
  8 at 320px in en, klas 2 at 390px in nl, with no errors. In a measure
  sum the units were as small and pale as "de helft van": in "9,1 l = ?
  dl" and "2 cm = ? m" the l, dl, cm and m (what the sum is about) were
  the hardest thing on the card to read. Units, €, %, × and the letters of
  a klas sum (x =, a =, b =) are now their own kind of part, a symbol
  (written-form.ts), drawn bold in the reading colour at 0.8 of the
  numbers. Words said round a sum ("dubbel", "de helft van", "van", hours
  and minutes) stay small. A spec holds every form's units to symbols; a
  card spec holds a unit bold and larger than a word. question.component
  .css merged its repeated rules to pay for the new one: 8 bytes smaller
  than before. The first load is unchanged.
- **Questions, run 19: doubles and halves to 100 worked in tens and ones
  (2026-11-24).** About 150 questions were drawn as a child in groep 5 and
  7 and klas 3 and 4. The worked line for a double or a half only checked
  the answer: "dubbel 39" gave "39 + 39 = 78", "de helft van 56" gave
  "28 + 28 = 56". Neither shows a child who missed it twice how to get
  there. Groep 4 and 5 split the number (written-form.ts):
  - dubbel 39: "30 + 30 = 60 → 9 + 9 = 18 → 60 + 18 = 78";
  - de helft van 56: the most tens that come in twos, and the rest under
    20: "40 : 2 = 20 → 16 : 2 = 8 → 20 + 8 = 28"; 30 as "20 : 2 = 10 →
    10 : 2 = 5 → 10 + 5 = 15".

  Groep 3's doubles and halves to 20, and a whole number of tens (dubbel
  40, de helft van 60), keep the fact itself ("30 + 30 = 60"). A spec holds
  every double and half groep 4 and 5 are asked to true steps ending on the
  answer. The card's signs apply: ÷ in English. No first-load change.
- **Look and feel, run 22: what was earned, shown on the child
  (2026-11-24).** Whole rounds were played as a child on a phone: groep 3
  at 320px in nl, groep 6 at 360px in en, klas 1 at 390px in es (grade →
  climb → ten questions with two wrong → result → progress), with no
  errors. Under "Wat je hebt verdiend" on the progress screen each thing
  was a coloured dot and a word: "Pet" said nothing of the cap the child
  had just won. Each is now drawn as the dressing-up screen draws it, on
  the child's own character with their face and hair (the kid hero, who
  wears the wardrobe, whatever character plays): the cap on the head, a
  shirt on the shoulders; a pet, a bag or shoes by itself (item-icons.ts).
  Each picture is ringed in the item's colour, and the word stays beside
  it. Flat 2D drawings, so a long list costs no 3D renders. The progress
  CSS swapped the dot for the ring (no budget change); the first load is
  unchanged.
- **Questions, run 18: sums that do not cross the ten get their worked
  line (2026-11-23).** About 150 questions were drawn as a child in groep 3,
  4, 6 and 8 and klas 1 and 2, with each one's story and worked line. Groep
  3 and 4's sums that stay inside the ten said nothing after two wrong
  tries, on the old rule that "not crossing the ten needs no step": 19 − 2,
  34 + 2, 37 + 3, and the jumps of ten 67 + 10, 77 − 10, 45 + 30. That is
  the same kind of rule run 14 overturned for round numbers. They now show
  what school shows (worked-step.ts):
  - only the ones change: "9 − 2 = 7 → 10 + 7 = 17", "4 + 2 = 6 → 30 + 6
    = 36", landing on the ten "7 + 3 = 10 → 30 + 10 = 40";
  - a jump of tens, the ones carried along: "60 + 10 = 70 → 70 + 7 = 77",
    "70 − 10 = 60 → 60 + 7 = 67".

  Still quiet: a sum that ends on the ten or on its ones (17 − 7, 37 − 30),
  single digits within 10, and numbers of a hundred or more (563 − 30 stays
  one step, as run 15 decided). A spec holds every such sum of groep 3 and
  4 to a line of two true steps ending on its answer; fewer than 1 in 5 stay
  quiet. No first-load change.
- **De getallenlijn (2026-11-23).** Yobyn: "We need to implement
  https://nl.wikipedia.org/wiki/Getallenlijn as well". A new kind of
  question, groep 3 to klas 1 (docs/CURRICULUM-NL.md, item 10): a drawn
  number line with an arrow at one mark, "Welk getal hoort bij de pijl?",
  the answer typed on the keypad. Forms `getallenlijn-20`, `-1`, `-10`,
  `-100`, `-1000`, `-tiende` and `-negatief` (sum-form.ts), kept as the
  left end + how far along; drawn by `number-line.component.ts` from
  `numberLine()` in written-form.ts; eight topics in groep.ts, from 0 to
  20 in groep 3 to −10 to 10 in klas 1. The worked line after two tries
  counts from the nearest number on the line. The grown-ups' plan shows
  the line's ends ("📏 40 … 50") and the number. The form names are read
  back from saved rounds, so they are in the first load: 130 bytes
  (360.24 kB). Not yet: placing a given number on the line (tapping where
  47 goes), an empty line for jumps (lege getallenlijn), fractions on it.
- **Avatar graphics, 4: movement and expression (2026-11-17).** The last
  of Yobyn's four parts. Standing on its stage a character breathed and
  blinked, facing dead ahead; a wave was a greeting from the shoulder up.
  Now, on the chooser's 3D stage (the timing in motion.ts, applied in
  rig.ts, each a pure function of time with its own tests):
  - **a glance**: now and then the head, with the hair, hat and glasses
    on it, turns about 7° to one side with a small tilt, rests, and comes
    back; the next time it looks the other way (`glance`, first after
    `GLANCE_FIRST` 5 s, then `GLANCE_GAP` 6.5 s ± 2 apart). Creatures turn
    their head the same way;
  - **a hop for joy** with the wave for something new: two little jumps,
    the second lower, landed while the hand is still up (`hop`,
    `HOP_HEIGHT` 0.5). Everything standing on the stand leaves it
    together; the stand, its shadow and the pet stay (`STAYS_DOWN`);
  - **a tap says hello**: a tap on the character (let go within `TAP_MS`
    and `TAP_SLOP` of where it began) gives the wave and the hop; a drag
    still turns it (`greet()` in avatar-stage.component.ts).
  None of it moves under reduced motion, and the kept stills are the
  rest pose, so `STILL_VERSION` stays. Left for later, if wanted: a
  change of face (a wider smile on the hop), and the pet joining in.
- **Avatar graphics, 3: the creatures, and a pizza that is a wedge
  (2026-11-16).** The third of Yobyn's four parts. All five creature
  families were rendered at each stage from the front, the side and the
  back. The dragon, the robot, the bear and the alien hold up from every
  side and were left as they are (the new light and shadow of part 2 are
  theirs too). The pizza did not: half a unit thick on a slice four
  wide, it was a board from the side, with its cape leaning on it like a
  second board. Now (pizza.ts):
  - the slice is `THICK` 0.9 with fuller rounding, a deep-dish wedge,
    under a fatter roll of crust; its outline is as wide as it was, so
    the cape still shows either side;
  - it is in layers, as a slice is from the side: a baked base behind
    (`pizza-base`), the dough, and cheese over the whole front, its edge
    showing all round;
  - the cape hangs close behind the base (`CAPE_GAP`) and nearly
    straight down (`CAPE_SWING` 0.08 of a radian; it was 0.25).

  The kept pictures are re-drawn (`STILL_VERSION` 15). Tests hold the
  slice's thickness against its width, each layer's place and colour,
  and how near the cape hangs.
- **Avatar graphics, 2: softer light, a rim, a shadow underfoot and
  sharper pictures (2026-11-16).** The second of Yobyn's four parts, for
  every character at once (toon.ts):
  - The four bands of light were four greys read one texel each, so each
    band ended in a jagged stair-step across a cheek. The ramp is 128
    texels now with a soft edge between bands (`rampColour`), the shade
    leans to the stage's violet and the highlight is a little warm
    (`BANDS`).
  - A rim of light round every part, brightest where the surface turns
    away from the eye (`RIM`, `addRim`): it lifts a character off the
    dark stage and one part off the part behind it. It is written into
    three.js's own toon shader; a test fails if a new three.js words
    that shader differently, and another compiles it in a real WebGL
    context.
  - A soft shadow on the stand under every character, dark in the middle
    and gone at the rim (`pedestal-shadow`): the feet no longer float on
    a lit plate.
  - The small pictures (header, result, progress) are drawn at up to
    three device pixels to one (`MAX_STILL_RATIO`); they stopped at two,
    so on most phones they were stretched half as big again. The kept
    pictures are re-drawn (`STILL_VERSION` 14).
- **Avatar graphics, 1: the kid hero's clothes, arms, hands and hair
  (2026-11-16).** Yobyn: "We need to work on the graphics of the avatar",
  and of four parts offered (the kid hero, shading and sharpness, the
  creatures, movement and expression) he chose all four. This is the
  first. Every character was rendered from three sides first; the kid
  hero, the one every child starts as, had four things wrong:
  - The trousers were a tan between two of the skin tones, so the legs
    read as bare. They are jeans now, a light denim (`TROUSERS`) that is
    no skin tone and none of the tops' colours, with lighter turn-ups at
    the ankle (none inside a boot).
  - The arms were as sturdy as the body: two bolsters held away from it.
    `STYLE.arm` (0.78) slims them; the shoulders and the backpack's
    straps follow by construction.
  - The hands were thinner than their own cuffs, a knob on the end of
    each sleeve. They are mittens sized by the hand's length (`HAND`,
    `STYLE.hand` 1.3): as thick as the wrist from the front, broader from
    the side, with a thumb that stands clear.
  - Every cut but long hair ended in a straight line halfway down the
    back of the head, bare skin below it. Each now comes down to a
    rounded nape (`nape` in `HAIR`, head-surface.ts): full across the
    middle of the back, gone before the ears.

  The kept pictures are re-drawn (`STILL_VERSION` 13). Tests hold the
  jeans' colour against every skin tone and top, the turn-ups, the
  hands' size in every top, the arms' radii and the nape on every cut.
  Next: shading and sharpness, then the creatures, then movement.
- **Look and feel, run 21: one round, one answer, in the singular
  (2026-11-16).** Rounds were played in groep 3 (es), groep 7 (nl) and
  klas 3 (en), at 320, 360 and 390px, with no errors. After a child's
  first round the progress screen said "1 rondes gespeeld", "1 rounds
  finished" and "1 rondas jugadas", and a round with one answer right
  would end on "1 goede antwoorden". One is now said in the singular on
  both screens, in every language: "1 ronde gespeeld", "1 vraag
  beantwoord", "1 goed antwoord"; "1 round finished", "1 answer right";
  "1 ronda jugada", "1 respuesta correcta". Two and up, and nought, stay
  as they were. The words are in each screen's own lazy words file (no
  two screens share a key, so the progress screen's is
  'answer-right-in-all'); nothing new is in the first load.
- **Questions, run 17: a 1 in the ones is one group more, never a step
  times 1 (2026-11-15).** Rounds were played as a child in groep 3 (nl),
  groep 7 (en) and klas 2 (es), with no errors. A scan of every topic's
  worked lines found a step that multiplies by 1 in four topics of groep 5
  to 7 (TE × E, TE × TE, a bigger number × E, cijferend ×): "6 × 11" was
  "6 × 10 = 60 → 6 × 1 = 6 → 60 + 6 = 66", and "291 × 31" had "291 × 1 =
  291". Run 5 kept the written forms from multiplying by 1, but not the
  plain sums. A 1 in the ones is now one group more:
  - "4 × 21": "4 × 20 = 80 → 80 + 4 = 84";
  - "51 × 7": "50 × 7 = 350 → 350 + 7 = 357";
  - "291 × 31": "291 × 30 = 8730 → 8730 + 291 = 9021".

  Another figure in the ones keeps its own step, as before. A spec holds
  2400 drawn sums of the four topics to steps that are true, end on the
  answer and never multiply by 1. Sharing out ("155 : 5" as "150 : 5 = 30
  → 5 : 5 = 1 → 30 + 1") was left as it is: there the 1 is the answer to
  a step, not a step that says nothing.
- **Look and feel, run 20: no minus key where no answer is below nought
  (2026-11-14).** Rounds were played in groep 3 and 6 and in klas 1, at
  320, 360 and 390px in nl, en and es, with no errors. Every keypad had a
  − key, on a groep 3 sum and under a clock too. The key is a toggle, so
  one stray tap made a right 13 a wrong −13, and groep 3 to 8 never
  answer below nought. Their keypad now leaves the key out and its place
  open, so 0 stays under 8 as on a telephone. Klas 1 and up keep the key
  on every question: it goes by the year and not by the answer, so it
  never tells the sign. A sum from below nought that comes back in a
  lower year's round keeps the key too. A spec draws 120 questions for
  each climb of groep 3 to 8 and finds none that needs the key.
- **Questions, run 16: "which percentage" worked out through a handy part
  (2026-11-13).** Rounds were played as a child in groep 4 (nl), groep 7
  (en), groep 8 (nl) and klas 3 (es), with no errors. A scan of every
  topic's worked lines found groep 8's "57 van 190 = ? %" worked as "57 ×
  100 = 5700 → 5700 : 190 = 30": true, but its second step is a sharing
  as hard as the question. It is now worked through a handy part of the
  whole, the biggest of a quarter, a fifth, 10% and 5% that the
  percentage is a whole number of:
  - "57 van 190": "10% van 190 = 19 → 57 : 19 = 3 → 3 × 10% = 30%";
  - "72 van 96": "25% van 96 = 24 → 72 : 24 = 3 → 3 × 25% = 75%";
  - "18 van 72", where the part is the handy part itself: "72 : 4 = 18 →
    25%";
  - "3 van 20", where 5% is 1: "5% van 20 = 1 → 3 × 5% = 15%", with no
    sharing by 1.

  The line says "of" and "de" in English and Spanish, as the card does. A
  spec holds all 800 drawn sums to a line of whole numbers, none bigger
  than the whole, that is true at every step and ends on the percentage.
- **Look and feel, run 19: a clock question and Check Answer on one small
  screen (2026-11-13).** Rounds were played in groep 4 and 3 and in klas 1
  and 4, at 320, 360 and 390px in nl, en and es, with no errors. Run 18
  left one case open: a clock question's card was 590px on a 320 by 568
  phone, so with the page come up to the card's top, Check Answer still
  ended 13px under the screen. The clock took 141px of the card, with
  20px of air above and below it. On a screen under 600 high the clock
  is now 134px and stands 8px into that air on each side (12px left), so
  it takes 22px less. Check Answer ends at 560 there, 8px inside the
  screen. A taller phone keeps the clock it had (158px at 360, 170px at
  390). Only the clock's own CSS changed; a spec renders it in a 320 by
  568 frame and in three taller ones.
- **Questions, run 15: a bigger number taken a place at a time
  (2026-11-12).** Rounds were played as a child in groep 3 (nl), groep 5
  (en), groep 6 (nl) and klas 1 (es), with no errors. A groep 5 round
  asked "465 − 140", "594 − 290" and "655 − 340", and none had a worked
  line after two tries: only a second number with tens and ones was split.
  A sum that did get one took all but the ones in a single step: "725 −
  534" was "725 − 530 = 195 → 195 − 4 = 191", a first step as hard as the
  sum. The second number is now taken a place at a time, as school strings
  it on the number line (rijgen):
  - "829 + 140": "829 + 100 = 929 → 929 + 40 = 969";
  - "725 − 534": "725 − 500 = 225 → 225 − 30 = 195 → 195 − 4 = 191";
  - within 10 000 the thousands come first: "7025 − 4000 = 3025 → 3025 −
    700 = 2325 → 2325 − 70 = 2255".

  Two figures are tens and ones as before. A second number of one place
  ("148 + 600", "563 − 30") is one step and still says nothing. A spec
  holds every sum of groep 5's and 6's three topics to a line that is
  true, starts at the first number, ends on the answer, and adds or takes
  one place in each step.
- **Look and feel, run 18: a new question brings Check Answer on screen
  (2026-11-12).** Rounds were played in groep 5 and 7 and in klas 2 and 3,
  at 320, 360 and 390px in nl, en and es, with no errors. On a 320 by 568
  phone a round opened with Check Answer cut off: it ended 17px under the
  screen on a plain sum, and 40 to 56px under on a money question, so the
  button could not be read. The page only moved once Next took the focus.
  Now each new question brings Check Answer on screen with it:
  - the page comes up only as far as the button needs;
  - it never passes the top of the card, so the sum is seen before the
    button;
  - it moves once for a question, so a child who scrolls back up is not
    pulled down again.

  On 320 by 568, Check Answer now ends at 564 on a plain sum and 560 on a
  money question. A clock question's card is taller than that screen, so
  its button still ends 13px under it. 360 and 390 phones already fitted
  and do not move. No CSS changed; the first load is unchanged.
- **Questions, run 14: whole tens and hundreds worked out from the small
  sum inside them (2026-11-11).** Rounds were played as a child in groep 4
  (nl), groep 6 and 8 (en) and klas 2 and 4 (es), with no errors. The scan
  for sums with no worked line after two tries found three kinds that said
  nothing, on the old rule that "round numbers need no step":
  - tens in groep 4: "2 + 6 = 8 → 20 + 60 = 80";
  - hundreds in groep 4 and 5: "8 − 3 = 5 → 800 − 300 = 500";
  - times a ten in groep 5: "4 × 7 = 28 → 4 × 70 = 280".

  This is how school teaches them: so many tens or hundreds, and a table
  fact with its nought. Ten times itself (7 × 10), a hundred and tens
  (200 + 30) and a number taken from itself still say nothing. Told as a
  story, the line no longer says the story's sum twice when the step ends
  on it (this also shortens a sharing story's line). A spec holds every
  such sum groep 4 and 5 are asked to a line that is true, ends on the
  answer and starts from a sum of single figures.
- **Games with sums, 3: Balspel is "aim for the answer" (2026-11-11).** A
  sum stands above the board, in the title's place from Start (through the
  3-2-1 too, so there is time to read it). Three tiles with numbers lie
  along the top of the board: the sum's answer and two wrong numbers.
  - The ball leaves the paddle to the left off its left, to the right off
    its right, so the paddle is what is aimed with. The answer's tile struck
    scores 2 on top of the bounces, and one more for each answer in a row up
    to 5; the sum stands answered in green for a moment, the tiles rest, and
    the next sum comes.
  - A wrong number's tile only dims, with a soft tick: nothing lost, no
    heart, only the run of answers starts again. A dimmed tile is a plain
    wall after that.
  - Every bounce is still a point and the ball still speeds up, so keeping
    it up and aiming it are both worth it. The end card says how many sums
    were answered; the best is kept with the other sums games' (bonusBestSums).
  - The start card says to aim at the answer, and its picture shows the
    tiles and a sum. All three bonus games are now played with sums of the
    child's own year (game-sums.ts).
- **Games with sums, 2: Springbal is "bounce up to the answer"
  (2026-11-11).** A sum stands above the board, in the title's place while
  the game is on, so it never covers a star or a block. The stars carry
  numbers, one in every gap (it was every second gap): the sum's answer or a
  wrong number, the answer among every two.
  - A bounce takes a star, so the choice is to bounce or to roll on under
    it. The answer taken scores 2, and one more for each answer in a row
    (up to 5), with a chime a step higher each time. The sum shows answered
    in green and the next one comes.
  - A wrong number taken only fizzles out in a grey ring: no point, no
    heart, no buzz. The row of right ones starts again.
  - A star rolled under costs nothing, the answer too: it comes again.
  - A star still on its way when its sum is answered turns into a plain
    one, a point for taking it.
  - A star with a number is twice as big (22px), its number dark on a pale
    disc, so it can be read as it comes.
  - The blocks, the hearts and the flag are as they were, and the end card
    says how many sums were answered.

  The sums are the same as Ballonnen's (game-sums.ts), by the year and
  climb of the round that earned the game. A spec plays a whole run to the
  flag bouncing only for the answers and the blocks on the ground, without
  a bump. Balspel is next.
- **Games with sums, 1: Ballonnen is "pop the answer" (2026-11-10).** Yobyn:
  "enhance the gaming and bring maths into the games, go above and beyond
  make it fun and engaging". A sum stands at the top of the board and the
  balloons carry numbers, three to a sum, one of them its answer.
  - Popping the answer scores 2, and one more for each right one in a row
    (up to 5), with a chime a step higher each time. Its whole bunch pops
    with it, the sum shows answered in green ("7 + 5 = 12"), and the next
    sum comes.
  - A wrong number tapped only fizzles out, small and grey: no point, no
    heart, no buzz. The row of right ones starts again.
  - A wrong number may float away. The answer floating away costs the
    heart, and the sum at the top says what it was.
  - A gold star balloon has no number and is only a treat: 3 points, and
    nothing lost when it goes.
  - With numbers to read, balloons are bigger and rise more slowly (five
    seconds up the board, not three and a half).
  - The end card says how many sums were answered ("3 sommen goed").

  The sums (bonus/game-sums.ts) are the facts each year knows by heart, by
  the year and climb of the round that earned the game: to 10 in groep 3,
  through the ten and the first tables in groep 4, the tables in groep 5
  to 8, below nought and squares in klas 1 and 2, roots and powers in klas
  3 and 4. The warm-up climb plays last year's. The wrong numbers are
  slips, not guesses: one off, a ten off, the sign the wrong way round.
  The games' bests are kept apart from the bests before the sums
  (`bonusBestSums`), which scored differently. Springbal and Balspel are
  next.
- **Questions, run 13: the tables of 3 and 4 worked out from the table of 2
  (2026-11-10).** Rounds were played as a child in groep 3 (nl), groep 5
  (en) and klas 3 (es), with no errors. The scan for sums with no worked
  line after two tries found the tables of 3 and 4 with none. Groep 4
  learns them at its end and groep 5 revisits them, but only the tables of
  6 to 9 were worked out (through the fives). They are now worked out from
  the table of 2:
  - three times is twice and one more: "7 × 2 = 14 → 14 + 7 = 21";
  - four times is twice doubled: "6 × 2 = 12 → 12 + 12 = 24".

  Ten times (a nought) and once still need no step, and the tables of 2, 5
  and 10 stay quiet as before. A spec holds every fact of those tables that
  groep 4 and 5 are asked to a worked line, and the existing one holds
  every step true.
- **Look and feel, run 17: a worked line in the card's own signs
  (2026-11-10).** Rounds were played in groep 4, groep 6 and klas 3, at
  320, 360 and 390px in nl, en and es, with no errors. A worked line wrote
  its signs differently from the card above it:
  - The plain sums' lines wrote a minus as a hyphen: "43 - 3 = 40" under
    "43 − 7".
  - Table divisions wrote ÷ in every language: "42 ÷ 6 = 7" under a Dutch
    or Spanish "42 : 6".
  - The written forms wrote : in every language: "16 : 4 = 4" under an
    English card that writes ÷.

  The worked line now takes the card's signs (`inCardSigns`): − for a
  minus, and : in Dutch and Spanish or ÷ in English for sharing. A spec
  plays 240 questions missed twice, across four years in each language,
  and finds no hyphen and no other language's sign. This was a component
  change, with no CSS.
- **Questions, run 12: groep 4's sums through the ten get their worked line
  (2026-11-09).** Rounds were played as a child in groep 3 (nl), groep 4
  (en) and klas 2 (es), with no errors. A scan of every topic for sums with
  no worked line after two tries found groep 4's crossing sums ("te-e-over":
  59 + 5, 37 + 7, 43 − 7) with none at all. The bridge through the ten was
  written only for single digits (8 + 7 → 8 + 2 = 10 → 10 + 5), and a
  two-figure number with a one fell through. That bridge is the method
  groep 4 is taught for exactly these sums. They now get it:
  - "59 + 1 = 60 → 60 + 4 = 64";
  - "43 - 3 = 40 → 40 - 4 = 36";
  - from a whole ten, "10 - 7 = 3 → 30 + 3 = 33".

  Landing on the ten (37 + 3) or not reaching it (34 + 2) still needs no
  step. A spec holds every te-e-over sum to a worked line, and the existing
  one holds every step true. Seen for later: a plain sum's worked line
  writes its minus as "-" where the card writes "−" (DONE, look and feel
  run 17).
- **Look and feel, run 16: the title screen welcomes a Dutch child in Dutch
  (2026-11-09).** Rounds were played in groep 3, groep 8 and klas 4, at
  320, 360 and 390px in nl, en and es, with no errors. The first words a
  Dutch child reads, under the game's name, were "Laten we wat wiskunde
  leren!". That is "let's learn some math" put word for word into Dutch,
  and groep 3 to 8 call it rekenen. It is now "Laten we gaan rekenen!".
  English and Spanish are unchanged, and "Math Game" stays the game's name
  (GAME_NAME, the page title). A spec holds the Dutch line. It is one
  word string; the first load went from 360.12 to 360.11 kB.
- **Questions, run 11: no table fact with a 1 in it from groep 5
  (2026-11-08).** Rounds were played as a child in groep 4 (nl), groep 5
  (en), groep 7 (es) and klas 1 (nl), with no errors. Groep 5 starts by
  revisiting groep 4's tables, and drew "4 × 1", "1 × 3" and "4 : 4" from
  them. That was 0,7 of every ten questions at its start, 0,4 in its middle
  and 0,2 at the start of groep 6 (the tables of 6 to 9 gave "1 × 7" and
  "9 : 9"). Those are groep 4's to learn, and it still asks them there.
  From groep 5 on, a table topic that draws one draws again from the same
  topic, so every topic keeps its weight (`tableWithOne` in `schoolSum`).
  A spec draws 3000 sums for each moment of groep 5 and 6 and finds none;
  another checks groep 4 still asks the table of 1.
- **Look and feel, run 15: the way back and the way on in plain words
  (2026-11-08).** Rounds were played in groep 3 and 4 and in klas 2 and 4,
  at 320, 360 and 390px in nl, en and es, with no errors. Every round ends
  with "Opnieuw Spelen", capitalised mid-phrase. The way back from a
  question, the progress page and the adults' page read "Terug naar groep
  selectie" (a Dutch word split in two), "Back to Grade Selection" in
  title case, and "Volver a elegir curso". They are now "Opnieuw spelen"
  and "Play again", and "Kies een andere groep", "Pick another grade" and
  "Elige otro curso". These are in the grade screen's own voice ("Kies je
  groep", "Pick your grade", "Elige tu curso"), which is where the button
  goes. Words only: the first load went from 360.13 to 360.12 kB.
- **Questions, run 10: money spread through a round (2026-11-07).** Rounds
  were played as a child in groep 3 (en), groep 5 (nl) and klas 2 (es),
  with no errors. Each question was money with a flat 1 in 4, so rounds
  came out uneven. Some had none, and about one in thirteen had five or
  more: a groep 3 round asked "How much money is this?" at questions 2, 4,
  6, 8 and 9. In 600 questions running, 35 money questions followed
  another. Money now never comes twice running and at most three in ten
  questions (`moneyLately`). A third of the questions that may be money
  are, which keeps it about one in four. A spec draws 600 questions running
  in groep 3, 4 and 6 and finds none twice running, none more than three in
  ten, and a share between 18% and 32%.
- **Look and feel, run 14: the climb screen says which part of the year it
  asks (2026-11-07).** Rounds were played in groep 3 and 4 and in klas 3
  and 4, at 320, 360 and 390px in nl, en and es, with no errors. The three
  climbs still described the old generic sums: "Basic operations with
  small numbers", "Mixed operations with larger numbers", "Complex problems
  with multiple steps" ("Basis bewerkingen met kleine getallen"). Since the
  curriculum, a climb is the start, middle or end of the school year
  (CURRICULUM-NL.md), so a klas 4 child's warm-up was neither basic nor
  small. They now say so:
  - "The start of the year: what you already know";
  - "The middle of the year: what you are learning now";
  - "The end of the year: the newest sums".

  In Dutch they read "Het begin van het jaar: wat je al kent", "Midden in
  het jaar: wat je nu leert" and "Het eind van het jaar: de nieuwste
  sommen". In Spanish: "El principio del curso: lo que ya sabes", "La mitad
  del curso: lo que aprendes ahora" and "El final del curso: lo más nuevo".
  The cards keep their place: the third still ends at 559 on a 320 by 568
  phone. Seen for later: the title screen says "Laten we wat wiskunde
  leren!", where groep 3 to 8 do rekenen (DONE, run 16), and keeps "Math
  Game" in every language.
- **Questions, run 9: an amount written with a comma in Dutch and Spanish
  (2026-11-06).** Rounds were played as a child in groep 3 and 6 (nl) and
  klas 1 (es), with no errors. The money strand wrote every amount with a
  point in every language: "Het antwoord is €2.02", a "." key, and "2.02"
  in the box. Dutch and Spanish schools write €2,02, and every other sum
  in the game already wrote 0,7 there. Now amounts in Dutch and Spanish
  are written with a comma: the question, the message, the worked line,
  the box, the "so far" of the coins put down, and the keypad's key ("," in
  place of "."). English keeps €2.02. "2,02" typed on a keyboard is marked
  right, as "2.02" is (`MoneyWords.point`, `moneyAnswerMatches`).
- **Look and feel, run 13: a money question shows its answer after two
  tries too (2026-11-06).** Rounds were played in groep 3 and 5 and in
  klas 2 and 4, at 320, 360 and 390px in nl, en and es, with no errors.
  Since run 6 a sum's box holds the answer once it is given, in the box's
  own colours. A money question was left out: after two tries "2c 2c 2c =
  [7] c" stood in red, and the right amount was only in the message below.
  The box now holds the amount, with its unit still round the box: "6 c",
  "€ 3.40", and "3" for how many 20c coins make 60c. The red goes. Coins
  put down have no box and are unchanged, and the answer kept is still
  what was typed. This was a component change, with no CSS. Seen for later:
  - DONE (run 9): the money strand writes amounts with a point in Dutch
    and Spanish too ("€3.40", where school writes €3,40).
  - DONE (run 10): a groep 3 round at the start of the year asked "How
    much money is this?" five times in ten.
- **Questions, run 8: never the same sum twice in a round (2026-11-05).**
  Rounds were played as a child in groep 4 (nl), groep 6 (en) and klas 3
  (es), with no errors. Klas 3 asked "(−3)⁴" at question 5 after a right
  answer at question 1. Nothing kept a round's sums apart; only stories
  were. 2000 rounds of ten for each moment had a sum twice in 60% of groep
  3's first rounds, 44% of its middle, 27–38% of klas 3 and 4's, and 2–10%
  elsewhere. The question card now remembers the last nine sums and money
  questions it asked, and draws again, at most 20 times, when a draw is one
  of them. A missed fact asked back on purpose comes by its own way and is
  not held back. A spec draws 300 questions running in groep 3 (easy and
  medium), klas 3 and klas 4, and finds no ten running with one twice.
- **Look and feel, run 12: the Spanish grade screen names a Spanish school
  year (2026-11-05).** Rounds were played in groep 3 and 4 and in klas 1
  and 4, at 320, 360 and 390px in nl, en and es, with no errors. The grade
  screen asked "Seleccione Grado", the formal usted where every other
  screen says tú ("Elige tu subida"). Its cards read "Grado 1" to "Grado
  10", a year no Spanish child is in. Primaria is six years from age 6 and
  ESO four from 12, the same years as groep 3 to 8 and klas 1 to 4. The
  cards now read "1º de Primaria" to "6º de Primaria" and "1º de ESO" to
  "4º de ESO", with their number in the badge, as the Dutch cards show
  groep and klas (`spanishYear`, school-year.ts). "Sigue en 2º de Primaria"
  offers the last one back. The heading is "Elige tu curso", and "Pick your
  grade" and "Kies je groep" follow the climb screen's voice too. The way
  back is "Volver a elegir curso". The cards keep their 113px height at 320
  wide. The game's own grade, 1 to 10, is unchanged.
- **Questions, run 7: no money question whose answer is in the question
  (2026-11-04).** Rounds were played as a child in groep 3 (nl), groep 5
  (en) and klas 2 (es), with no errors. Groep 5 was asked "How many €1
  coins make €5?", and the same question could ask "Hoeveel munten van 1c
  maken 7c?" of groep 4 to 6. The answer is the number in the question,
  with nothing to count in steps, and the question is there to teach skip
  counting. It now never asks it of the 1c or the €1: "Hoeveel munten van
  €2 maken €8?", "How many 2c coins make 18c?", "¿Cuántas monedas de 50c
  hacen €2?". A spec holds every grade's make-an-amount questions to an
  answer that is not written in the amount. Counting a pile of 1c coins in
  groep 3 is unchanged.
- **Look and feel, run 11: a big number after two tries written as the box
  writes it (2026-11-04).** Rounds were played in groep 4 and 5 and klas 3,
  at 320, 360 and 390px in nl, en and es, with no errors. After two tries
  at "9,3 · 10⁵ =" the box held "930 000", but the message said "Het
  antwoord is 930000" and the worked line "9,3 × 100000 = 930000". A
  decimal form's answer was never grouped, and neither were the worked
  line's big numbers. Now the message and the worked line set the
  thousands apart from five figures with the same narrow space: "930 000",
  "9,3 × 100 000 = 930 000", "4.7 × 10 000 = 47 000". Four figures stay
  together (4200), and figures after the comma are left as they are
  (0,005). This was a component change (`longGrouped`), with no CSS. Seen
  for later: the Spanish grade screen says "Seleccione Grado", formal,
  where every other screen says tú ("Elige tu subida").
- **Questions, run 6: a worked line in the child's own words (2026-11-03).**
  Rounds were played as a child in groep 3 (nl), groep 6 (en) and klas 4
  (es), with no errors. A scan of every topic's worked lines for words
  found two that were Dutch in every language. Every percentage line said
  "van": "10% van 460 = 46", "1% van 200 = 2", "15% van 80 = 12". Factorising
  said "of": "x = 4 of x = 7", which in English reads as the wrong word.
  They now say the card's own "of" ("10% of 460", "10% de 460") and a new
  "or" ("x = 4 or x = 7", "x = 4 o x = 7"; `sum-or` in play-words.ts,
  lazy). Dutch is unchanged, and so is the adults' practice plan. A spec
  holds every topic's English and Spanish worked lines to no "van", "rest",
  "keer", "uur", or "of" between two answers.
- **Look and feel, run 10: a pile of coins and Check Answer on one phone
  screen (2026-11-03).** Rounds were played in groep 3 and 4 and in klas 2,
  at 320, 360 and 390px in nl, en and es, with no errors. "Hoeveel geld is
  dit?" drew every coin at 60px. Nine coins (5c 5c 2c 2c 2c 2c 1c 1c 1c)
  took three rows, so Check Answer ended 273px below a 320 by 568 screen
  and 197px below 360 by 740. Six notes and coins put it 25px below 390 by
  844. On a phone, a pile a child only reads is now drawn at 40px, every
  piece alike, notes at 56 by 34. Nine coins lie in two rows. Coins a child
  taps keep 56px. The space round the 60px held open for feedback is 4px
  above and 8px over Check Answer on every screen. It was 16px and 32px
  above 700 tall, and fit.css's two rules for under 700 tall were the same
  value, so they are gone. Check Answer comes up 102px at 320, 138px at
  360, and 70px at 390, which brings it on screen there. Nine coins on the
  smaller two still need a short scroll. question.component.css went from
  4.81 to 4.81 kB (2 bytes less), and the first load from 360.27 to 360.14
  kB.
- **Questions, run 5: no worked line multiplies by 1 (2026-11-02).** Rounds
  were played as a child in groep 3, groep 6 and klas 3 (nl, en, es), with
  no errors. A scan of every topic's worked lines found three steps that
  times by 1 and say nothing: schaal 1 : 100 ("1 cm = 1 m → 12 × 1 = 12"),
  a growth factor on 100 ("1% van 100 = 1 → 103 × 1 = 103") and an hour
  and a half ("1 × 60 = 60 → 60 + 30 = 90"). They are now "1 cm = 1 m →
  12 cm = 12 m", "1,03 = 103% → 103% van 100 = 103" and "60 : 2 = 30 → 60
  + 30 = 90". A spec holds every topic's worked line to never multiplying
  by 1 (a fact's own 1, as in 1 × 5 on the clock or ⅓'s 1 × 3, stays).
  Seen while playing, for a later run: an English or Spanish worked line
  still says "van" ("1% van 200 = 2").
- **Look and feel, run 9: all three climbs on the smallest phone
  (2026-11-02).** Rounds were played in a low groep and a klas at 320, 360 and
  390 in nl, en and es. On a 320 by 568 phone the "Kies je klim" screen
  ended its third card, Uitdaging, 46 to 70px below the screen, so a child
  there never saw it was on offer. Below 360 wide the climb drawing is now
  64px (was 84), and on a screen under 600 tall the heading is smaller and
  the cards tighter, still 96px each: the third card now ends at 559. 360
  and 390 phones are unchanged. A spec renders the screen in a 320 by 568
  frame and one at 360 and 390.
- **Questions, run 4: a negative-number line says its answer once
  (2026-11-01).** Klas 1's + and − below nought always ended with "→" and
  the answer: "−7 + 14" was worked as "14 − 7 = 7 → 7", and "−3 − −5" as
  "… → 5 − 3 = 2 → 2". The last step is now there only when it brings the
  minus ("−8 + 3": "8 − 3 = 5 → −5"), so an answer above nought is said
  once. × and : keep their sign rule ("− × − = +"). A spec holds every
  topic's worked line to never ending with its answer twice running.
- **Look and feel, run 8: no word left hanging in a message (2026-11-01).**
  Rounds were played in groep 3 and 4, groep 8 and klas 3, at 320, 360
  and 390px in nl, en and es, with no errors. On a small phone the "try
  again" and "the answer is" messages broke with one word left over on its
  own line: "probeer nog een / keer!" and "de volgende lukt / je!" (an
  18px last line), and in Spanish "inténtalo de / nuevo". The message now
  evens out its lines (`text-wrap: balance`): "Niet helemaal goed, /
  probeer nog een keer!", "Het antwoord is 16. / Goed geprobeerd — / de
  volgende lukt je!". The bytes came from merging the two rules each for
  Check, Next and the way back, one of which repeated `border: none`.
  question.component.css went from 4.86 to 4.81 kB, and the buttons look
  the same.
- **Questions, run 3: no story tells the table of 1 (2026-10-31).** Rounds
  were played as a child in groep 4, groep 7 and klas 3. The egg-box story
  could tell 7 × 1 as "En cada caja hay 1 huevo", and 1 × 6 as "Er staat 1
  doosje op tafel". Three of the times stories already refused that; the
  egg-box story did not. Now every times story that tells a plain sum
  needs at least two groups with at least two in each (story.ts `tells`),
  and 7 × 1 and 1 × 6 are asked as plain sums. A measure, an area or a
  ratio says its numbers otherwise and keeps them.
- **Look and feel, run 7: a settled answer stays at full strength
  (2026-10-31).** Rounds were played in groep 3 and 4, klas 1 and klas 3,
  at 320, 360 and 390px in nl, en and es, with no errors. Once a question
  was settled, the box was `disabled`, and the browser greys a disabled
  box's text: rgb(84, 84, 84) where it was black. The number that mattered
  most was the faintest on the card: the "10" the child just got right,
  and the answer given after two tries. The box is now `readonly` once
  settled instead, so it still can't be typed over, but the number stays
  black. The green fill of a right answer is unchanged, and the next
  question can be typed in on a keyboard again. This was a template
  change, with no CSS.
- **Questions, run 2: the answer said as the card writes it (2026-10-30).**
  After two tries the line that gives the answer said only what goes in
  the box. For "9/10 − 3/10 = ?/10" it said "Het antwoord is 6", and for
  "3 m = ? cm" it said "300". It said "25" for "18 van 72 = ?%", "14" for
  "€?" and "5" for "√50 = ?√2". It now says the answer with what the card
  writes round the box (`answerSaid`): 6/10, 5/6, 9/12, 300 cm, 24 m², 25%,
  €14, €36 and 5√2. A fraction bar, a root or a percent sign holds on to
  the number, and a unit stands a space away. Where the box is in the
  middle of the sum (7 + ? = 10) the answer is the number alone. The box
  still holds only what goes in it. Money questions are unchanged.
- **Look and feel, run 6: the card shows the right fact after two tries
  (2026-10-30).** Rounds were played in groep 3 and 4, groep 5, groep 8,
  and klas 1 and 3, at 320, 360 and 390px in nl, en and es, with no
  errors. After two misses the box kept what was typed, in red. The card
  read "19 − 3 = 7" in its biggest type, and the answer, 16, was only in
  the small message below. Now the box holds the answer once it is given
  (`answerGiven`), in the box's own colours: "19 − 3 = 16", "(7 + 8) × 3 =
  45", a clock's "3:45", and as the card writes it, −5, 0,7 and 244 000.
  The answer kept is still what was typed, and it was not right. A money
  question keeps what was typed, since it writes its own answer with its
  units round the box. This was a template and component change, with no
  CSS.
- **Questions, run 1: no sharing by 1 in an equation's worked line
  (2026-10-29).** Rounds were played as a child in groep 3, groep 6,
  klas 2 and klas 3. A scan of every topic's worked lines, 300 sums each,
  looked for steps that say nothing. The clearest were the equations with
  one x. In klas 2 a quarter of "x + 6 = 9" are worked as "9 − 6 = 3 →
  3 : 1 = 3", and in klas 3 "4x = 3x + 9" as "4x − 3x = x → 9 : 1 = 9".
  Sharing by 1 teaches nothing, and a child may think a step was missed.
  They are now "9 − 6 = 3" and "4x − 3x = x → x = 9". A spec holds every
  topic's worked line to never sharing by 1. Left as they are: the split
  times sums ("2 × 1 = 2" inside 2 × 51), which are a true part of the
  split.
- **Look and feel, run 5: a big answer written as the card writes it
  (2026-10-29).** Rounds were played in groep 4, groep 7 and 8, and klas 1
  and 3, at 320, 360 and 390px in nl, en and es, with no errors. At groep
  7's "Rond af op duizendtallen: 244 065 ≈ ?", the child's 244000 filled
  the 90px box edge to edge, ungrouped, beside a card that writes
  "244 065". On the keypad the box now writes a typed number as the card
  does. From five figures the thousands are set apart by the same narrow
  space (`grouped`): "244 000", "23 863". The box grows to hold them
  (min-width in ch, set from the template, so no CSS was added). Four
  figures stay together, 7935, in a number box. The answer kept and
  marked is still "244000". `boxIsText` gathers when the box has to be a
  text box: a comma, a clock's colon, a −, or a space between the
  thousands.
- **The "Not yet" gaps (step T, 2026-10-28).**
  - Groep 4: aanvullen tot 20 (13 + ? = 20 and through the ten, 8 + ? =
    15) and splitsen above 10 (15 = 8 + ?) in the middle of the year, and
    on to the next ten (34 + ? = 40) at its end. All are in the forms
    groep 3 already had.
  - Groep 7: tenths and twelfths, "7/12 + 4/12 =". The box now stands over
    the 12, as ¾ = ?/12 already did, so the sum fits a 320px phone.
  - Groep 8 E: unlike denominators, "1/2 + 1/3 = ?/6", as klas 1 then keeps
    asking them.
  - Klas 3 E: the long side to one decimal, "a = 3 b = 5 ≈ ?" → 5,8, typed
    with the comma. Only short sides 2 to 9 whose long side is not whole,
    and whose a² + b² no other pair makes, so the sides are read back from
    the kept sum (`ROUNDED_SIDES`, `roundedSides`). Writing the tests found
    a double rounding: √68 = 8,246 kept rounded as 8,25 rounded on to 8,3.
    It is now cut off at the hundredths, so it rounds once, to 8,2. Worked
    as "3² + 5² = 9 + 25 = 34 → √34 = 5,83… → 5,8".

  Still "Not yet" in CURRICULUM-NL.md: mixed numbers, measures the other
  way (300 cm = ? m), estimating, and doubling times (klas 4).
- **Look and feel, run 4: the minus is a minus (2026-10-28).** Rounds were
  played in groep 3 to 5, groep 8, and klas 1 and 3, at 320, 360 and 390px
  in nl, en and es, with no errors. Klas 1 types answers below nought all
  the time (−18 : 2 = −9), but its minus key showed a short hyphen "-" at
  9px wide, next to sums written with "−". A screen reader said it as
  "hyphen". The box showed "-9". The key is now drawn "−" (15px, as wide
  as a digit) and says "minus" (answer-entry.ts `keyFace`, `keyLabel`). On
  the keypad the box shows "−9" too. It is only shown there, never typed
  in, so it turns into a text box while a minus is in it (`typedMinus`).
  The answer kept and marked is still "-9", and typing on a keyboard is
  unchanged.
- **Klokkijken, groep 3 to 5 (2026-10-27).** A drawn clock, in the
  card's own reading colours (`question/clock-face.component.ts`, in the
  round's lazy module). It has twelve numbers, a mark for every minute, a
  short thick hour hand that creeps on between the hours, and a long
  magenta minute hand. The clock stands beside the answer box under
  "Hoe laat is het?". Side by side, a clock question puts Check Answer
  where a money question has it. Below it, it was 190px further down on a
  360px phone. The child types the time on the keypad, 3, 4, 5, and the
  box writes it 3:45. It is kept as 300 + 45 (form `klok`), so marking, a
  saved round, a missed fact and the practice plan work as for any sum,
  and 15:45 counts too.
  - Groep 3 E: whole and half hours.
  - Groep 4 M: kwart over and kwart voor.
  - Groep 4 E: every five minutes.
  - Groep 5 M: to the minute.

  After two tries the answer is given as 3:45, worked from the big hand:
  "9 × 5 = 45 → 3:45". The grown-ups' plan says "🕒 3:45": a clock to
  set and read together. A clock is never told as a story.
- **Look and feel, run 3: brackets on their numbers (2026-10-27).** Rounds
  were played in groep 3 and 4, groep 7 and 8, and klas 1 and 3, at 320,
  360 and 390px in nl, en and es, with no errors. Klas 1's bracket sums
  were drawn "( 9 + 4 ) × 3": each bracket was a sign of its own, a flex
  gap away and coloured as a sign. Klas 2's "3 ( x + 4 )" had a small grey
  x. Each bracket now holds on to its number, "(9 + 4) × 3" and "3(x + 4)",
  as the workbook prints them and as the grown-ups' practice plan already
  wrote them. This is a change in written-form.ts (`opens`, `closes`) with
  no CSS. Noted for a 22:00 run: an equation with x on its own worked as
  "24 − 12 = 12 → 12 : 1 = 12", where the second step says nothing.
- **Verhaaltjessommen, part 3: groep 7 to klas 2 (2026-10-26).** About one
  sum in five is now told as a story from the middle of groep 3 through
  klas 2. There are 27 new stories, 62 in all:
  - cijferend vermenigvuldigen and the staartdeling: crates at the market,
    concert tickets, buses for a school trip, a sticker book;
  - percentages: children who come by bike, money spent on a present,
    medals at sports day;
  - discounts: a coat in the sale, skates;
  - ratio tables: cartons of juice, notebooks;
  - what percentage: sums right on a test, winning raffle tickets;
  - scale: a playground on a map;
  - the mean: basketball points, rain;
  - volume: a box;
  - time spans: a bus, a museum;
  - speed: a train, a car;
  - temperatures below nought;
  - prices up and down: a theme park ticket, a games console;
  - Pythagoras: walking across a field.

  These stories say what the written form shows the child, not the
  stored sum: "20% korting op €45" for 45 − 9, "8:35 en 10:10" for 610 −
  515 (`asWritten`). story.spec.ts holds every such story to the figures
  of the form's own layout (`sumLayout`), so the story can never say the
  answer or a number the form does not show. Only a temperature may come
  out below nought (`negative`), and the child types −5 with the minus
  key. A story can carry a bound of its own (`fits`): no test has 200
  sums. Klas 1's end (brackets, the order of operations, fractions)
  and klas 3 and 4 tell none. After two tries, the worked line writes
  the story's sum as the form does, with an = where the form asks with a
  heading: "8:35 → 10:10 = 95 → …".
- **Look and feel, run 2: a klas equation is what you see first (2026-10-26).**
  Rounds were played in groep 3 and 4, groep 8, and klas 1 and 3, at 320,
  360 and 390px in nl, en and es, with no errors. In klas 2–4 the equation a
  child solves ("3(x + 4) = 21", "x² − 17x + 72 = 0", "a = 3 × b + 4",
  "A = l × b, A = 36", "x = 2") was drawn as a caption: 0.6em and grey, the
  smallest thing on the card. It is now a `given`, a part kind of its own
  in written-form.ts. It sits on its own line, bold, in the reading colour,
  at 0.9em, and is never broken. On a 320px phone it is 25px instead of
  17px, and Check Answer moves down by 8px. The longest, "x² − 17x + 72 =
  0", is 177px of the card's 254px. Instructions in words ("Rond af op
  tientallen", "Oppervlakte van de rechthoek") stay small captions. The
  bytes came from two hover colours on Check and Next that the gradient
  covers, and from a transform transition on the card that nothing used.
  question.component.css went from 4.87 to 4.86 kB.
- **Look and feel, run 1: a right answer feels like one (2026-10-25).**
  Whole rounds were played as a child (grade, climb, ten questions with
  some wrong, then result and progress) in groep 3, groep 4 and klas 1, at
  320, 360 and 390px in nl, en and es. There were no errors and no sideways
  scroll. The weakest moment was a right answer. A wrong one got a whole
  sentence, but a right one got only a small "Goed" pill. Now a right
  answer gets a ✓, a short pop (`pop-in`, held still under reduced motion),
  and one of four phrases per language. Each phrase praises the sum, never
  the child ("Goed gerekend!", "Klopt helemaal!", "Spot on!", "¡Bien
  calculado!"), and the same phrase never comes twice in a row. The words
  live in play-words.ts (lazy). The unused `'correct'` key left the first
  load, and an unused `@keyframes pulse` left question.component.css.
- **Next:** the 22:00 runs play rounds as a child in a low groep, a middle
  groep and a klas, and pick one improvement to the questions each time.
  On the list from the scan:
  - DONE (run 5): "1 cm = 1 m → 3 × 1 = 3" at schaal 1 : 100 and
    "1% van 100 = 1 → 102 × 1 = 102" for a growth factor on 100;
  - DONE (run 6): "van" in an English or Spanish worked line ("1% van 200 =
    2");

- Money is still its own strand and still comes up at every grade; in
  groep 3–4 that is right (geld tot 20 and tot 100 are taught then).

## Product direction (Yobyn, 2026-09-21)

Bigger than single roadmap items — these shape several of them, so read this
before planning work under "Keeping a child coming back".

**Play first, account later.** A child should be able to open the game and
play a full round without logging in. An account is only needed to *keep*
things: progress, levels and unlocked rewards. That inverts today's flow,
where `AuthGuard` sends everyone to a login screen before they can do
anything. A guest's progress should be held locally and, when they sign up,
carried into the account rather than thrown away.

**Levels, not just scores.** Rounds earn progress toward levels. Every level
unlocks a reward, so there is always a next thing close enough to want.

**An avatar you dress up.** The reward at each level is clothing or an item
for a character the child owns. That is the spine of the reward system: the
avatar is where a child sees their own history.

**Special events unlock special items.** Seasonal or one-off events grant
clothes and items obtainable no other way, which is what makes them worth
coming back for.

Sequencing note: guest play comes first — it is the gate everything else sits
behind, and it is the one that decides whether a child ever reaches the
rewards at all. Levels next, since the avatar is meaningless without them.
Events last, as they need levels, an avatar wardrobe and a notion of time.

Two cautions worth carrying into the design. Rewards are motivating when they
are earned and specific, and become noise when they are constant — a reward
at every level only works if the levels themselves take real practice. And an
avatar means per-child data: guest state in `localStorage`, account state on
a backend that currently keeps its users in memory (see Code health).

## The avatar in 3D (Yobyn, 2026-09-25)

**THE AVATAR IS 100% OF THE FOCUS NOW.** Yobyn's words: "the avatar will be
the motivator for the kids to come back and do more, the avatar should be in
3D, you should be able to rotate around your avatar and view it from all
angles ... make sure all combos work, I want to see screenshots as you
improve the avatar." Every run under this heading ships an avatar
improvement, checks it on every combination, and sends Yobyn screenshots
from several angles.

**A 3D CHARACTER YOU CAN TURN ROUND — DONE (2026-09-25).** The dressing-up
screen's stage is a 3D character now, built with three.js (r128) and drawn
in the game's look: toon shading in four soft bands, a dark violet outline
round every part, and a glowing stand ringed in the particle field's blue
and magenta. A child drags it round, or presses ↺ and ↻ (each press turns it
an eighth, eased). It spins once, all the way round, when the screen opens,
so it is obvious straight away that it turns. Under reduced motion every
turn is instant and there is no opening spin.

How it fits every combination, BY CONSTRUCTION rather than by tuning:

- `avatar3d/head-surface.ts` is the head as arithmetic, DOM-free and free of
  three.js: one surface per face shape (round, a longer oval, a
  superellipsoid square, a heart that tapers to the chin). Eyes, brows,
  mouth, nose and ears are placed ON that surface, so they sit on every face.
- Hair is a shell grown out of the same surface. Each of the nine styles is
  a line of numbers (thickness, hairline front and back, fringe, sideburns,
  curl puffs). The shell is a grid that runs from the crown to EXACTLY the
  hairline all the way round, and one more row tucks the edge into the
  scalp, so there is no ragged edge and no open shelf under a big afro.
  Curls are round puffs laid out on an even Fibonacci spread over the head;
  laid out by angle they bunched into spikes at the crown.
- Hats that cover the head press the hair flat under a fixed height, curls
  and all, and the hat's own shell stands clear of that height, so no hair
  can poke through any hat. A crown is worn IN the hair: it finds where the
  top of this hair is and sits there, high on an afro and low on a buzz cut.
- Glasses sit in front of where the eyes are on THIS face, and their arms
  run back along the outside of whatever is on the side of the head. Goggles
  have a strap all the way round.
- The camera backs off only when something is taller than usual (a wizard's
  hat, an afro), so everything is always in view and ordinary outfits do not
  jump about.

Every item has a 3D look: cap (peak and button), beanie (cuff), bobble hat
(white cuff, fluffy bobble), wizard hat (wide brim, gold band, stars, a tip
that flops back), crown (five points, gems); round glasses, shades,
goggles, pumpkin spooky glasses; striped top, star tee, flower tee, and a
hoodie with a hood, drawstrings and a pocket. Long hair falls down the back
past the shoulders; braids, locs and the bun are their own parts.

Where WebGL is missing the stage shows the 2D character as before. The 2D
character is still what the header, the result screen and the progress
screen draw.

COST: nothing on the first load. three.js is only in the lazy dressing-up
chunk (548 kB raw, 141 kB gzipped); the first load went from 495.12 kB to
495.14 kB (the two turn-button labels in three languages). Karma now runs
Chrome with SwiftShader (`--use-angle=swiftshader`), so the 3D tests run the
real renderer rather than only the fallback.

Tests: `head-surface.spec.ts` (every face × style × texture: hair never
inside the head, never over the brows or eyes, pressed flat under a hat),
`build-avatar.spec.ts` (all 36 face and style pairs built and measured;
every hat on every face and style checked for poke-through; every wardrobe
item on every face; glasses frames and arms outside the head; the crown
seated in the hair; the wizard's cone clear of the head; the avatar object
unchanged by building, so saved characters round-trip) and
`avatar-stage.component.spec.ts` (fallback, framing, turning). 1,389 unit
tests in all. The mutation sweep killed 17 of 17: sideburns, fringe clamp,
hat cap, hat clearance, cone clearance, crown seat, lens offset, framing,
turn accumulation, bun under a hat, crown normals and more.

**A BODY IN PROPORTION — DONE (2026-09-25).** Yobyn: "I'm not a fan of the
shoulders and the body should be bigger, more in proportion with the head."
The first body was a short barrel with a flared ledge at the top and arms
stuck to its sides; the head was about 60% of the character's height. Now
the body is a little taller than the head (the head is about 45%):

- The torso is taller and wider, fullest at the chest, then one long soft
  slope over the shoulders to the collar. A test holds it to that: no
  point above the chest is wider than the point below it, so a ledge
  cannot come back.
- The arms hang from round shoulder caps in the sleeve colour, swung a
  little away from the body, with a cuff at the wrist; a test keeps the
  whole hand clear of the torso and hips.
- There are hips in the trousers and longer legs.
- All the proportions are in one `BODY` table in `build-avatar.ts`, and the
  head's height is derived from it, so the chin always rests on the collar
  (tested on every face shape).
- Stripes, the star and flower decals, and the hoodie's hood, drawstrings
  and pocket are placed from the torso's own outline (`torsoRadius`), so
  they sit on it at any size.
- The camera's usual distance moved back to fit the taller character
  wearing a cap.

Two test-suite fixes came with it. The routing test that really opens
`/avatar` left the screen open, so its WebGL stage kept drawing into later
tests, and the full run sometimes ended early with no failure reported. The
test now closes what it opens, and the stage hands its GL context back
(`forceContextLoss`) and stops drawing when destroyed. Separately, the fit
tests called `expect` once per vertex, millions of times. That could stall
the browser past Karma's 30-second limit, so each check now asserts once on
the list of misses. Before these fixes 2 of 6 full runs ended early; after,
8 of 8 were complete and green. 1,401 unit tests.

**A BOY FROM YOBYN'S REFERENCE, AND A GIRL — DONE (2026-09-25).** Yobyn
asked for the img2threejs skill ("image to three.js",
https://github.com/img2threejs/img2threejs, Apache-2.0) and sent a
reference image "for the male character": a teenage game character in a
hoodie, cargo trousers and sneakers, standing in an A-pose about 7.3 heads
tall. He chose a Boy/Girl choice with a girl built the same way until he
sends her reference.

How img2threejs was used. Its method was followed; its code was not run
(the sandbox refused to execute third-party scripts, rightly):
- a proportion table in head heights, read off the reference, before any
  geometry (`avatar3d/figure.ts`, which quotes it);
- build in passes: blockout, then proportions and bulk, then the face,
  then clothing detail;
- after each pass, the reference side by side with the model at 0°, 90°,
  180° and 270° (its "turntable, not one frame" gate), naming what is wrong
  and fixing that, not the whole thing.
Pass 1 got the proportions right but the arms, hands, chest and legs thin.
Pass 2 fixed those; the close-up then showed a long neck, a hood only at
the back where the reference wraps it round, and bowl hair where the
reference sweeps up. Pass 3 fixed those.

What changed:
- **Two figures** (`figure.ts`): the boy, 7.3 heads, broad shoulders, as
  measured; the girl, 7.1 heads, with narrower shoulders, a narrower waist,
  wider hips and a softer, narrower head. Each is one table of numbers,
  and the tests hold both to their own rules.
- **The head is narrowed like a real one**, taller than wide and less deep
  than wide. The head, hair, hat and glasses all share one position and one
  scale, so everything built to fit the head in its own space still fits,
  on both figures, with no fit rule changed.
- **A realistic face**: smaller almond eyes with a dark upper lid line, a
  nose with a bridge and nostrils, a smaller mouth set lower, stronger
  brows for the boy, and lashes and lighter brows for the girl.
- **Clothes from the reference**: cargo trousers with pockets and a belt,
  and sneakers with white soles and laces, on everyone. Tops are long
  sleeves with ribbed cuffs, or short sleeves with bare arms for the tees.
  The hoodie is now the reference's: blue (the 2D drawing too), a hood
  rolled round the neck and open in a V, drawstrings with metal tips, a
  pouch pocket, and a red shirt showing at the collar and wrists. The
  reference's "Property of ESU" lettering is someone else's (a comic
  university), so it was left off.
- **Short hair gets a quiff**, swept up over the forehead like the reference.
- **Long hair falls past the shoulders** and lies on the back. It is pushed
  clear of the torso wherever it would go through it; braids stop at the
  jaw. Tested on both figures.
- **Boy or Girl** sits above the dressing-up tabs, as a picture and a word
  each. A character saved before there was a choice is a boy. It is free,
  like the rest of how a child looks.
- **The camera follows what is being chosen.** It closes in on the head for
  "Your face" and "Your hair" (at seven heads tall, a face seen head to
  toe on a phone is too small to see an eye change) and pulls back to the
  whole figure for "Things to wear", eased, and at once under reduced motion.

Tests: `figure.spec.ts` (the boy's landmarks against the reference, the
girl's differences, both figures' arms clear of the chest all the way
down, chest depth). The build and stage specs cover heads tall, the chin
on the collar, no ledge at the shoulders, hands clear, hair never inside
the body, each top's cut, the hoodie's parts, trousers, shoes and stripes,
the head and everything on it sharing one transform, the focus and its
easing, and the Boy/Girl row. 1,497 unit tests. The mutation sweep caught
14 of 16 at first. The two misses were real gaps, now closed with tests:
arms hanging straight down would sink into the chest, and a torso could be
made flat as a board.

**THE 3D CHARACTER ON EVERY SCREEN — DONE (2026-09-25).** The header, the
end of a round, the progress ring and the scrapbook drew the flat 2D
character while the dressing-up screen had the 3D one: two different
characters. Now every screen shows the 3D character, as a picture.

- One offscreen three.js renderer (`avatar3d/still-renderer.ts`) draws a
  picture of the character, a little turned so it reads as 3D even small,
  in the stage's light and outline, on a see-through background. A
  portrait is the head and whatever is on it, from just below the chin
  (measured from the chin, so long hair down the back does not shrink the
  face); the
  full framing (the progress ring) is head to belt, out to the shoulders,
  because a seven-heads-tall figure in a small circle is a matchstick.
- three.js is still never in the first load. The renderer is fetched the
  first time a picture is wanted; until it is ready, and wherever there is
  no WebGL, the 2D drawing stands in. Nothing waits for it.
- Pictures are kept: in memory for the visit, and the eight newest in the
  browser (`avatarStills`), so on the next visit the header shows the 3D
  character at once with nothing fetched. A full store just keeps fewer.
  The key is the whole outfit, the framing and the pixel size, plus
  `STILL_VERSION` — BUMP IT whenever the 3D look changes, or screens will
  show a picture of the old one.
- Each outfit is drawn once. A picture that could not be made
  is not asked for again on every redraw (a page that hands over a new
  object for the same character each redraw would otherwise loop).
- The dressing-up screen's swatches stay 2D (`look="flat"`): a row of
  twenty 3D pictures would be twenty renders for a thumbnail.

Bundle: the eager part is only "read a kept picture" (`AvatarStillService`)
and the header's swap; making and keeping pictures is its own lazy chunk
(`avatar/still-queue.ts`). To pay for it, the scrapbook's book-building
code left the first load (`scrapbook/earned.ts` holds the two readers the
progress service needs) and the season names moved to the scrapbook's
words. Net +1.3 kB (486.81 → 488.07 kB). THAT IS A DEBT: the next run that
touches the first load pays it back.

Tests: `avatar-still.service.spec.ts` (keys, sizes, keeping and dropping,
a picture kept again counted as newest, a junk store replaced, one render
per outfit, no WebGL, the picture code not loading, a failed render,
turned off), the component's 3D swap (2D until ready, a kept picture at once, a
slow answer for an old outfit ignored, the same outfit not asked twice,
flat), `still-renderer.spec.ts` (framing, the stand out of frame, camera
distance, and a real render: a PNG, clear corners, the character in the
middle), and the chooser's swatches staying flat on every tab. Other screens'
unit tests run with pictures off (`src/test.ts`). 1,535 unit tests.
The mutation sweep caught 24 of 32 at first. Of the 8 survivors, 3 were
code that did nothing and is gone (a render queue, when a render is one
synchronous call and cannot overlap; a second catch; taking the stand
out of a picture it was never in), and 5 were gaps, now closed with the
tests above. A re-run of all 8 catches every one.

**THE CHARACTER IS ALIVE — DONE (2026-09-26).** On the dressing-up screen
the character stood as still as a shop dummy. Now it moves the way a
person standing still does, and says hello to what it is given:

- It breathes: every four seconds the head, and everything on it, rises a
  little and the arms ease out and back.
- It blinks, at uneven gaps of two to five seconds; blinks on the dot look
  mechanical. Not in the first moment on screen.
  At the bottom of a blink the eye is drawn as a soft dark line curving
  down, in place of the eye pressed flat, which on a phone read as white
  flecks (nightly run, 2026-09-26, with before and after screenshots). The
  line undoes the press on itself so it keeps its shape (`rig.ts`,
  `openEyes`; tested in `rig.spec.ts` on both figures).
- It waves when a hat, glasses or a top goes on that was not on before:
  the right arm comes up level with the shoulder, the forearm points up,
  the hand rocks three times, and the arm comes back down. Not for a new
  face or hair, not for taking something off, and not on arrival (the
  arrival already has its full turn).
- At the end of a round it hops for joy, twice, from its feet, as the
  round's tune plays after the stars (the result screen's picture, in CSS).
- Everywhere else the picture stays still, on purpose: a character that
  moves in the header while a child works out a sum pulls the eye off the
  sum.

None of it runs under reduced motion: the stage stands still and draws
nothing it does not need to, and the hop is off.

How: the arms turn at the shoulder and bend at the elbow now
(`build-avatar.ts`: an `arm-rig` joint at the shoulder holding the upper
arm and a `forearm-rig` joint at the elbow holding the forearm, cuff and
hand). At rest every part is exactly where it was built, so every fit
test and every still picture is unchanged. `avatar3d/motion.ts` is the
timing as pure numbers; `avatar3d/rig.ts` puts them on a model. The stage
draws breathing at no more than 30 frames a second (a wave, a turn or a
glide at full speed), only on the dressing-up screen, and never after it
closes. The loop is off in other screens' unit tests (`src/test.ts`,
`AvatarStageComponent.alive`), as the stills are.

Bundle: the hop is a few hundred bytes of CSS in the first load. Paid for,
and some of #69's debt with it: the helpers only the dressing-up and
grown-ups' screens ask moved next to them (`avatar/wardrobe-lookups.ts`,
`events/next-opening.ts`, `teaching/learned-since.ts`), and `topColour`,
which nothing called, is gone. 488.07 → 487.86 kB. THE DEBT IS NOW 1.05 kB
(486.81 before #69).

Tests: `motion.spec.ts` (a breath's shape and rate; blinks rare, full,
uneven, not at arrival, shutting faster than opening; a wave's rest at
both ends, height, smoothness, three swings, forearm up and never across
the face; what earns a wave), `rig.spec.ts` (on both figures: the joints
found, the character exactly as built at rest and after `rest()`, the
head and everything on it rising together, eyes shut to a line and open
again, the waving hand above the shoulder with the other by the hips,
and no hand or forearm ever in the head or across the body through a
whole wave, even under an afro and a wizard's hat), the stage (breathing
frame after frame, still under reduced motion or switched off, a wave for
something new and not for a new face or on arrival, the arm back down
after, 30 frames a second standing and full speed waving, no drawing
after closing), the hop on the avatar and on the result screen, and none
under reduced motion. 1,570 unit tests. The mutation sweep caught 32 of 36
at first. One survivor cannot be caught: it only changes the wave's
boundary check to one that gives the same answer. The other three were
gaps, now closed: blinks only ever later than usual, never sooner; an arm
moving at full speed from the start instead of easing; eyes squashed to
nothing instead of the lid's line. A re-run catches all three.

On the way, a test that had been failing now and then was made reliable:
the result screen's level-bar test let the round's tune fetch the sound
engine inside `fakeAsync`, whose chunk loader leaves a timer behind the
first time only, so the test failed or passed with the random order. It
is silent now. And CI found a second one, older than this change: the
header's sound-picker test failed when the first test in the random order
only injected a service. TestBed then throws away Angular's queue of
modules waiting to give their components their scope, so the picker,
created from its lazy chunk outside TestBed, had no *ngFor. `src/test.ts`
now gives every module its scope once all specs are loaded (the built app
is compiled ahead of time and never had the queue), and prints the random
seed, so an order-only failure can be run again in exactly that order.

**PETS TO EARN — DONE (2026-09-26).** Every hat, pair of glasses and top
was won by level 12, and children keep climbing long after that with
nothing new to want. Now there are pets: a kitten at level 14, a puppy at
17 and a baby dragon at 21, further apart than the clothes, because a
companion is worth waiting for.

- A pet is a wardrobe slot like the others (`pet` on the character,
  `PET_ITEMS` in `avatar-model.ts`), earned and checked the same way: a
  pet above the child's level comes off, and a character saved before
  pets has none.
- In 3D (`avatar3d/pets.ts`) each pet sits on its own small stand beside
  the character's, on the side away from the waving arm, a little turned
  towards the character. Built from round shapes in the toon look, drawn
  larger than life, up to about the knee, because at a real kitten's size
  a phone shows a few pixels.
- It wags its tail in bursts, as pets do, rather than all the time; the
  dragon flaps its wings slowly as well (`motion.ts`, `rig.ts`). The
  character waves hello to a new pet.
- The chooser has a Pets row, and the scrapbook shows a pet won. Both show
  the pet by itself (`avatar/pet-icons.ts`): a head-and-shoulders picture
  of the character looks the same with a pet as without.
- With a pet out, the stage backs off just enough to keep the pet's stand
  in view all the way round (`bodyFraming`): turned towards the camera,
  the stand is the nearest thing, and a near thing looks lower. Without a
  pet nothing moves.
- The flat 2D drawing never shows a pet, and the pictures on other screens
  do not either (the stand is outside both framings); both are tested.

Bundle: THE DEBT IS PAID, many times over. Angular's forms were in the
first load for four two-way bindings on two screens: the title screen's
form and the question screen's answer box. They are plain value and input
bindings now (the form says `novalidate` itself, which FormsModule used to
add, and stops the page reloading on submit); the lazy register and
grown-ups screens import FormsModule themselves. Checked in a browser too:
bad fields are marked, submit stays on the page, typed answers (money ones
as well) are read and marked, and the box empties for the next question.
First load 487.86 → 459.20 kB, back under the 460 kB warning.

Tests: `pets.spec.ts` (a 3D pet for every pet in the wardrobe; none for no
pet; each its own shape and colour, with a tail, and wings on the dragon;
looking forward; on its stand, stands apart, up to the knee; never
touching the character, on both figures in four outfits, standing,
breathing and through a whole wave; in view all the way round at three
screen shapes, measured on the real stand rim, not a box round it; not in
the other screens' pictures; wagging and flapping, mirrored wings, and
back exactly at rest), the tail and wing timing in `motion.spec.ts`, the
model (kept once won, none for old saves, pets after all the clothes), the
chooser's Pets row and the scrapbook's pet, and the title screen and
answer box without FormsModule (typed in, shown back, sent without a
reload). 1,591 unit tests.

On the way, a test from #70 was taking over six seconds: it counted 120
frames, each really drawn in software WebGL, and a test browser that
busy misses Karma's ping and disconnects (one run did). It counts the
draws without drawing them now; no test takes over 1.5 seconds.

The mutation sweep caught 27 of 33 at first (a container restart cut it
in two; it was resumed from where it stopped). The survivors: the stage
had two ways of backing off for a pet and either alone was enough, so
one is gone; the tail's first-second guard was dead and is gone; the
pet's side, the tail at rest, and the typed title-screen fields, its
submit and the answer box had no test, and have one now. A re-run
catches every one.


**IN BETWEEN CHIBI AND REALISTIC — DONE (2026-09-26).** Yobyn, with a
screenshot of the first 3D character beside the flat one: "The characters
needs to be in between what we had and what we have now." What we had was
chibi, about 2.5 heads tall, all head and eyes; what we had now was his
reference measured as it is, 7.3 heads. The character is now 4.3 heads
tall, the middle of the two as a ratio (the square root of their
product), not as a difference.

- A head 1.55 times the measured size, on a body 0.82 times as tall and
  1.1 times as sturdy (`figure.ts`: `STYLE`, `stylise`). The measured
  figures stay as they were (`MEASURED`), still held to the reference by
  their tests; the stylised ones are made from them, so the look can be
  moved either way by changing three numbers and nothing needs refitting.
- A friendlier face: eyes 1.18 times bigger (as big as fits inside a round
  lens), irises about a third bigger (kept inside the white of even the
  narrowest eye), and a smaller nose (`EYE_SIZE`, `IRIS`, `NOSE_SIZE` in
  `build-avatar.ts`).
- Hair, hats and glasses share the head's transform and fit by
  construction. What did not fit was fixed at its root: braids hang only
  as far as the figure lets them before the body (`braidEnd`), the
  stripes spread over the torso's own height, and thicker arms move the
  shoulder out rather than into the chest. Pets are a little smaller, still
  up to the knee. `STILL_VERSION` 3, so no screen shows the old figure.

Tests: the stylised figure is between 4 and 4.7 heads tall, bigger-headed
and shorter than measured by exactly the style's numbers, chin still on
the collar, shoulders out by the arm's extra thickness, and the measured
figure exactly when nothing is stylised; every fit test (hair, hats,
glasses, braids, arms, the wave, pets, stills) runs on it, and the face:
eyes bigger but inside a round lens, a big iris inside the white of every
eye shape, a smaller nose. 1,599 unit tests.

The mutation sweep (cut in two by a container restart, and finished
afterwards) caught 14 of 22 at first. The survivors were gaps: the neck,
hands and feet in `stylise`, and the eye, iris and nose sizes had no test;
they have one now, and a re-run catches them all. One survivor stays, by
design: `STILL_VERSION` is a number bumped by hand when the look changes,
and a test could only pin today's value.

**SMALLER AGAIN, AND STANDING RELAXED — DONE (2026-09-26).** Yobyn: "The
poster does not look great, and lets make them smaller again like the
original look more, the pet can stay the same size - pet will be a bit
smalle as avatar which is perfect." Read as the posture: the reference's
A-pose (arms held out stiffly, elbows locked) looked like a mannequin.

- About 3.3 heads tall (was 4.3), nearer the original chibi's 2.5: `STYLE`
  is now head 1.8, body 0.66, build 1.15.
- A relaxed stance: the arms hang nearer the body (`armSwing` 0.24) with
  the elbows soft, bent a little forward (`elbowBend` 0.35, on the forearm
  joint). The waving elbow straightens as the arm comes up and softens
  again after (`rig.ts`), so the wave looks the same as before.
- `clearOfChest` (`figure.ts`) replaces the rule of thumb that moved the
  shoulder out by the arm's extra thickness: it moves the shoulder out
  exactly as far as the arm needs to clear the chest, whatever the style.
- Pets are the size they were, so they are now a bit smaller than the
  character: 20 to 40 per cent of its height.
- The stage's usual distance and height are retuned for the shorter
  figure (`BASE_DISTANCE` 28.5, `BASE_CENTRE` 6.2). `STILL_VERSION` 4.

Tests: 3 to 3.7 heads tall; arms nearer the body than measured and elbows
bent 0.2 to 0.6; hands in front of the elbows; the waving elbow half
straight halfway up, straight at the top, soft again after; a shoulder
squeezed in comes back with the arm exactly the clearance from the chest;
the usual view shows the ordinary character whole with near-equal room
above and below; pets 20 to 40 per cent of the character's height. And a
test now ties `STILL_VERSION` to `STYLE`, so changing the look without
bumping it fails. 1,604 unit tests.

The mutation sweep caught 16 of 19 at first. The three survivors were
gaps: moving the shoulder only half as far as needed, the stage's usual
height, and the still version. Each has a test now, and a re-run catches
all 19.

**SOMETHING FOR THE BACK — DONE (2026-09-26).** A new `back` slot with
a backpack (level 11, the one early level that won nothing) and a cape
(level 19, between the puppy and the dragon): a reason to turn the
character round.

- Neither is fitted by hand. Everything on the character but its arms is
  sampled, triangle by triangle, into a map of how far back it reaches
  (`BackMap` in `avatar3d/back-items.ts`). The bag sits against the
  furthest point behind it, up to the top of its handle, so long hair or a
  hood lies under it. The cape hangs from the collar to the calves, clear
  of the furthest point above each row: it falls from the shoulder blades,
  a hood or hair, never tucks in at the waist, and stays further back
  than an arm reaches.
- An arm turns at the shoulder about z, which keeps every point's depth,
  so how far back the arms reach is measured as they hang
  (`aroundCharacter` in build-avatar.ts), and a test holds it through a
  whole wave.
- The straps follow the outline of the body and what is worn on it over
  each shoulder, pulled taut (`taut`) across the dip between a hood's roll
  and the chest, and inside where an arm turns. Hair falls over them.
- Chooser: an "On your back" row with icon swatches, as pets have
  (`avatar/item-icons.ts`, was pet-icons.ts); the scrapbook shows a won
  backpack or cape by its icon. A new back item earns a wave. Saves from
  before have nothing on the back. Named in English, Dutch and Spanish.
- A rebuild with a backpack takes about 28 ms more, with a cape about 14.
  The first load grew 0.34 kB, to 459.54 kB, for the item names.

Tests: every figure × hair style × top keeps the bag and cape clear of
everything behind them by room for both outlines (a check with its own,
plainer map); the straps keep that room from what they go over, stay
taut, come over the shoulder front and back, and stay under the chin;
hair never changes where the straps go; the bag and cape stay behind the
arms and the straps inside them through a whole wave; the cape falls
further back down its middle, and stays behind the arms with nothing
else to clear; neither item is in the pictures on other screens. Every
pet and back item has its own icon, and every item is named in every
language. 1,633 unit tests.

The mutation sweep caught 25 of 34 at first. The survivors were gaps: the
tests measured clearance by the item's own gap, not a fixed room; the
straps' gap, tautness and thickness side; the cape's arm rule and running
maximum; the arm measurement; the icon fallback (dead, removed); a Dutch
item name. One margin, `ARM_TIP_BACK`, turned out to be dead once
measured (an arm never reaches further back waving than hanging) and was
removed. A re-run catches all of them.

**SHOES — DONE (2026-09-27).** A new `shoes` slot: high-tops (13), boots
(16) and light-up trainers (20), filling three of the levels between the
pets that won nothing (only 15 and 18 of 2–21 now win nothing). Nothing
won is the sneakers everyone had, exactly as before.

- Every shoe is built on the figure's own foot, flat on the stand
  (`avatar3d/shoes.ts`). The high-tops' collar and a boot's shaft come up
  the leg round the trousers, along the leg's own slant.
- The legs stand a fifth of a head apart, too close for a tube round the
  full hem: two collars and their rims met in the middle. So the trousers
  tuck in: inside a collar the leg narrows to `TUCKED` (0.78) of the hem,
  tapering back over `TAPER` above it (`legRadius`), and the collar is
  that plus `SHOE_GAP`. The leg is built from the same function, so the
  two fit on both figures by construction. Tucked in, a collar is narrower
  than the foot it stands on.
- The light-up soles are unlit, so they read as light, and glow up and
  down (`glow` in motion.ts, on the sole's colour in rig.ts); `rest()`
  puts them back exactly as built.
- The lower leg's radii and length are shared (`lowerLegRadii`,
  `legRadiusAlong`, `legLength`, `KNEE_FORWARD` in figure.ts).
- Chooser: a Shoes row in "Things to wear". What a character has rather
  than wears — what's on its back, and pets — moves to a fourth section,
  Extras, so every section stays a handful of rows; the tabs are two by
  two. Both earned sections show the whole figure and what comes next.
- The first load had to pay for the item names: the Skin and Glasses
  headings moved to the chooser's own words, and `normaliseAvatar` reads
  every slot in one loop (`ITEM_SLOTS`). **459.96 kB: 0.04 kB under the
  warning.** The next eager change must save first.

Tests: every pair stands flat on the stand and inside it, on both
figures; the two shoes of a pair keep room between them; the trousers
tuck in and widen back exactly over the taper; every collar and rim keeps
room for both outlines from the leg in it, measured as true distance in
the leg's own cross-section; a collar reaches down to its sole and no
wider; the cape clears boots and high-tops; shoes are not in the stills;
the glow is full at first, dimmest halfway, back at rest; the sneakers
and the hem flare are as they were; every slot is read on a saved
character. 1,651 unit tests.

The mutation sweep caught 25 of 30 at first. The survivors: a collar
standing on its sole and the hem flare had no test, and Extras showing
the whole figure and the next unlock had none; they do now. The foot
widening under a collar was dead once the trousers tucked in, and was
removed. One is equivalent: the knee's small forward offset changes the
leg's length by 0.0003 units.

**A COLOUR FOR THE TOP, AND A SIGN-IN FIX — DONE (2026-09-27).**

- A "Top colour" row in "Things to wear", next to the tops: the top's own
  colour first (marked ↺), then eight plain colours. Any top takes it,
  the starting shirt too; the hood, cuffs, hem and pocket follow as
  shades of it, and stripes and the star keep their own. The palette and
  the check against it live in `avatar/top-colours.ts`, used only by the
  lazy dressing-up screen and 3D character; the saved character carries
  `topColour` as saved, and one not on offer is ignored where the top is
  drawn. A test keeps every colour on offer clearly apart, by eye, from
  the others and from every top's own (the first palette had a sky blue a
  whisker from the hoodie's).
- The fix that paid for it, and mattered more: the HTTP interceptor used a
  stale second AuthService (`src/app/auth.service.ts`) that read the token
  once when the app opened, and set it over the one progress sync sets
  itself. After one child signed out and another signed in without a
  reload, the second child's progress synced to the first child's
  account. Every request that needs a token sets its own, so the
  interceptor and the stale service are gone (Yobyn chose this). A test
  signs Sam in, syncs, signs out, signs Kim in and syncs again with every
  provider the app installs. The first load dropped 1.43 kB, to
  **458.59 kB**.

Tests: 1,659 unit tests. The mutation sweep caught all 11 of 11.

**FAMILIES THAT GROW — STARTED (Yobyn, 2026-09-27).** Yobyn: "Each
character family has 3 visual stages that change as the player advances
tiers, so the avatar visibly grows with the kid's skill." Families:
Creatures (egg → baby dragon; young dragon, small wings; full dragon with
glow), Robots (round bot; adds arms and antenna; mech with jetpack),
Animals (plain animal in hoodie; gear for its hobby; pro with trophy),
Space (alien in a pod; ray gun and boots; captain with ship behind), Kid
heroes (beginner, trained, legend outfit with cape), Silly objects (plain
pizza slice; with cape; super pizza, extra toppings). Evolution is
automatic, a child can switch back to an earlier stage, and an evolution
plays a short celebration (about 3 s) the next time the avatar screen
opens.

Done in this first part:
- Tiers group levels: 1–4, 5–9, 10–14, 15–19, 20+ (`TIER_STARTS`,
  `tierForLevel`; the game had levels, not tiers, so this was chosen).
  Stage 1 is tiers 1–2, stage 2 tier 3, stage 3 tiers 4–5
  (`stageForLevel`).
- The avatar has `family` ('kid' — the character so far — or 'creature')
  and `stage` + `stagePinned`. The stage is re-resolved from the level on
  every load and after every round; a pinned earlier stage stays, a later
  one is never kept.
- Creatures in 3D (`avatar3d/creatures.ts`), alive through the rig as it
  was (blink, breath, tail, wings, a pulsing halo), on a stand of radius
  3.1, framed by its own head or whole in the stills.
- Dressing-up screen: "Be a" (kid hero or dragon) at the top; a dragon
  shows "Your dragon grows" with its three stages instead of face, hair
  and clothes. The screen re-reads the character on opening and adopts it
  as saved after every choice.
- First load 459.04 kB. 1,679 unit tests. The sweep caught 16 of 19 at
  first; the gaps got tests and two dead guards went.

**THE EVOLUTION CELEBRATION — DONE (Yobyn, 2026-09-27).** "An evolution
plays a short celebration (about 3 seconds) the next time the avatar
screen opens."
- `avatar/evolution.ts` remembers, per child (`evolution-seen:<owner>`)
  and per family, the last stage the character was seen at, and says
  which stage it grew from since. Never on the first look, never for a
  family just picked, never for a stage the child chose to go back to,
  and not for the kid hero (`FAMILIES_THAT_GROW` is `['creature']`; add
  'kid' once its outfits differ by stage).
- The stage (`evolveFrom` input, `motion.ts` `evolution`): for 1 s the
  old stage shivers in a gathering light; at 1 s the new stage swaps in
  under the flash at 70% size, pops a little past full size by 1.6 s and
  turns round once; over at 3 s. The flash is an additive sprite
  (`burstTexture`). Played once.
- The dressing-up screen: "Your dragon grew!" / "Je draak is gegroeid!" /
  "¡Tu dragón creció!" with sparkles for 3 s, a status for screen
  readers, and the round-done sound. Reduced motion: the new stage at
  once, and the words without movement.
- A bug found on the way: the stage's head close-up measured a freshly
  built model before its world positions were worked out, leaving a
  creature's own scale out. `view()` now works them out first.
- First load unchanged at 459.04 kB. 1,706 unit tests. The mutation sweep
  caught 45 of 48 at first. The three that lived got tests: no second
  camera look at the swap (which led to the head framing fix above), a
  stored stage that is only a string like '1', and a dragon picked again
  after growing while the child was a kid hero. The sweep now runs from a
  scratch git worktree, so the working tree is never left with a mutant in
  it.

**THE KID HERO GROWS — DONE (Yobyn, 2026-09-27).** "Kid heroes: beginner
outfit / trained outfit / legend outfit with cape."
- The child's own face, hair and clothes stay theirs at every stage. The
  stages add hero gear over them, where nothing else is worn
  (`avatar3d/hero-gear.ts`):
  - Beginner: their own clothes.
  - Trained: a hero belt (taller, a little lower than the trousers' own)
    with a star on a round buckle, and a wristband on each forearm just
    above the hand, over the sleeve or the bare arm, moving with it.
  - Legend: belt, buckle and wristbands in gold, the star shining (unlit),
    and a cape in the hero colour when the back slot is empty. A backpack
    or the child's own cape wins over it.
  - The hero colour is red, or blue on a red, orange or pink top.
- The dressing-up screen shows the kid's stages ("Your hero grows":
  Beginner / Trained / Legend). 'kid' is in `FAMILIES_THAT_GROW`: "Your
  hero got stronger!", with the whole hero on screen while it plays.
- The celebration now grows everything on the stand but the stand and
  the pet, positions and sizes together, so a kid's head stays on its
  body. The words sit above the character, clear of a cap.
- `STILL_VERSION` 5. First load unchanged at 459.04 kB. 1,722 unit tests.
  The mutation sweep caught 29 of 37 at first; all eight that lived got
  tests: the hero belt shows as a broad band under the hem; the plate is
  silver, then gold; the star is on the front of its plate; a wristband
  covers only the last third of the forearm and is clear of the hand; the
  belt wraps the body at every height it covers, and a wristband clears
  the arm's outline as well as the arm (both found by casting rays at the
  real surface, since a straight limb has no vertices in between).
- Asked of Yobyn: whether the beginner stage should have a visible item of
  its own (it is the child's own clothes now).

**THE KID HERO, ROUND LIKE THE DRAGON — DONE (Yobyn, 2026-09-28).** "The
dragon graphics look good and rounded but not happy with the Kid Hero
graphics." Side by side, the dragon is a big round head on one round body
with stubby limbs and a friendly face; the kid was tall, boxy (straight
bands, a shoulder ledge, box pockets) with a realistic face. Now:
- Chibi proportions, about 2.4 heads tall (`STYLE` head 2.4, body 0.52,
  build 1.45, `round: true`).
- The torso is one egg (`eggProfile`): widest at the tummy (`TUMMY_AT`),
  rounding over the shoulders into the neck, sampled round the curve so
  neither end is a shelf; the arms join it at its side (`SHOULDER_SET`).
- The head sits on the body with no neck showing: `seatedFigure(avatar)`
  seats each face shape by its own chin on the collar; hair, hats, glasses
  and the stills use it.
- The dragon's face: taller eyes, bigger irises, two shines, a button nose,
  rosy cheeks, softer brows.
- Round elbows and knees, mitten hands, no box pockets on the legs; a
  snug hood roll, strings hanging straight clear of the round chest, the
  pouch pocket curved round the tummy.
- Kept fitting: the stand reaches past the hands, a pet stands further
  out, a cape starts on the shoulders and its clasps sit behind long hair,
  a boot's shaft starts clear of the sole on a slanted leg, the camera is
  retuned. `STILL_VERSION` 6. First load unchanged at 459.04 kB.
- Found on the way: a hoodie string between two points on a round chest
  cut into it in the middle; it now hangs straight, clear of the fullest
  point. 1,730 unit tests. The mutation sweep caught 27 of 37 at first:
  the tests that lived compared values with the constants that made them;
  they now hold the design (tummy height and fullness, every point on the
  egg's curve, tall eyes mostly iris, a button nose, elbows as wide as the
  arm, a snug hood, a cape that starts on the shoulders), and all nine are
  caught. The shoulder's first place never mattered and went. Found with
  them: on a tummy wider than the shoulders, an arm must hang out beside it;
  the puffy shoulder ball bridges the gap.

**ROBOTS — DONE (Yobyn, 2026-09-27: "round bot / adds arms and antenna /
mech with jetpack").** `avatar3d/robots.ts`, in the dragon's soft round
shapes: stage 1 a round bot (one ball that is all head, on two little
feet); stage 2 a robot (a round body, arms with claw hands, legs, an
antenna with a light); stage 3 a mech (chunkier, shoulder pads, fists, a
glowing chest core, a jetpack with flames). A screen face on every stage:
glowing eyes with a shine, a smile, pink cheeks. Named the way the dragon
is (`creature`, `creature-head`, `eye`, `creature-glow`), so the stand,
the rig (blink, breath, the lights pulse), the stills and the celebration
all work unchanged; `buildAvatar` builds every non-kid family on the
creature stand. Words: Robot, "Your robot grows", Round bot / Robot /
Mech, "Your robot powered up!" (NL/ES too). Light has no ink line round
it. First load 459.05 kB. 1,740 unit tests. The mutation sweep caught 29
of 30; the one that lived (a flame pointing up) got a test that each flame
points down, away from its nozzle.

**ANIMALS — DONE (Yobyn, 2026-09-27: "plain animal in hoodie / adds gear
for its hobby / pro version with trophy").** A bear cub whose hobby is
football (`avatar3d/animals.ts`), in the dragon's round shapes: stage 1 a
cub in a hoodie (hood behind its neck, strings, a pocket), round ears, a
muzzle and button nose, rosy cheeks; stage 2 a footballer (a sweatband,
football boots with a stripe, a ball at its feet on the stand); stage 3 a
champion holding a gold trophy in both paws, a sparkle on it. Named as the
dragon is, with its tail a `pet-tail` so it wags. "Be a: Bear" (🐻), Cub /
Footballer / Champion, "Your bear levelled up!" (NL/ES). Yobyn was asked
whether a bear playing football is right. First load 459.06 kB. 1,751 unit
tests. The mutation sweep caught 28 of 29; the one that lived (the champion's sleeves left hanging at its sides while its paws hold the trophy) got a test that keeps each paw on the end of its own sleeve.

**SPACE — DONE (Yobyn, 2026-09-27: "alien in pod / adds ray gun and boots /
alien captain with ship behind").** A little green alien (`avatar3d/space.ts`)
with the dragon's face (big eyes that blink, rosy cheeks, a smile) and two
antennae whose tips glow: stage 1 sits in a round pod under a see-through
glass dome, the pod's lights round its side; stage 2 has climbed out in a
purple space suit with red space boots, holding a ray gun up in its right
hand, a light at its tip; stage 3 is the captain, in a captain's cap with a
gold star (its antennae poke out of the top), gold on its shoulders, and its
flying saucer hovering over its shoulder behind it. The glass has no ink line
(one would fill it in). "Be a: Alien" (👽), Pod / Space ranger / Captain,
"Your alien levelled up!" (NL/ES). Built in the first of the runs that now fire every 2 hours (Yobyn,
2026-10-05). First load 459.07 kB. 1,767 unit tests. The mutation sweep caught 37 of 39; the two that lived (the smile pushed inside the head; the sleeves left hanging straight down while the hand holds the ray gun up) got tests: the smile sits on the front of the face, and each sleeve runs along its arm to its own hand.

**SILLY OBJECTS — DONE (Yobyn, 2026-09-27: "plain pizza slice / pizza with a
cape / super pizza with extra toppings").** A slice of pizza (`avatar3d/pizza.ts`)
standing on little legs in blue sneakers, point down and crust on top, with
the dragon's face in the cheese, cheese dripping over its edges, arms out of
its sides and white gloves: stage 1 plain cheese; stage 2 pepperoni and a red
cape with gold clasps; stage 3 the super pizza, with extra toppings (olives,
mushrooms, basil), a gold trim round the cape's edge and two sparkles above
its crust. The toppings sit flat on the cheese, on the slice and off its
face. Its face and crust are a `creature-face`, which a portrait frames in
place of the head when a family has one (the pizza's head is the whole
slice). "Be a: Pizza" (🍕), Slice / Caped pizza / Super pizza, "Your pizza
levelled up!" (NL/ES). Every family Yobyn asked for is built. First load
459.08 kB. 1,781 unit tests. The mutation sweep caught 38 of 41; the three that lived (a mushroom moved onto its face, between the smile and a cheek; its arms floated off its sides; the cheese drips and arms pushed out into the air) got tests: toppings stay off the whole face, each arm starts on the slice, and each drip sits on the slice's edge.

**THE FULL DRAGON'S HALO FITS — DONE.** On a 360-wide phone the halo was
8.3 units either side of the middle against 6.9 the stage shows, so its
light was cut off at both sides. The halo is smaller now, its bright ring
moved out towards its edge, so the ring still runs just round the wingtips
and from the feet to over the horns while all of it is on the stage, the
dragon as big as ever. On a narrower screen the stage already steps back
for the dragon's height far enough for all of the glow too (tested from a
tablet down to a 180-wide stage); a step back for the glow itself was tried
and taken out again, as the mutation sweep showed it never changed
anything. `STILL_VERSION` 7, so saved pictures of the dragon are drawn
again. 1,784 unit tests. The mutation sweep caught 9 of 15: two lived on a
test glow reaching as far up as down (now one reaches further each way),
and four lived in the glow step-back, which was taken out.

**THE KID HERO'S EGG — DONE (Yobyn, 2026-10-05: "maybe an egg that
hatches as the rank up — closed eggs that hatch into a random pet and grows
up").** A Beginner has a closed egg in a little nest on the pet's stand,
speckled in the colour of what is inside, rocking now and then; a Trained
hero's egg has hatched, the pet small and sitting in the bottom half of its
shell with the top half tipped over beside it; a Legend's pet is grown up,
as big as a pet won in the wardrobe. The pet (`hatchling`: kitten, puppy or
dragon) is picked at random per child (`hatchlingFor(owner)`, the same child
always the same pet) and kept once saved. A pet the child has won and
chosen takes its place. The celebration hatches it: the egg turns into the
pet under the flash. The pet's stand is a little smaller and nearer
(`PET_STAND_RADIUS` 1.35, `PET_STAND_GAP` 0.5), and the grown dragon pet's
tail curls up behind it (it used to curl out sideways, and its spade was
the first thing off the edge) with its wings folded back a little: the
pet and its stand were cut off at the side of a 390 and a 360 wide phone
beside an ordinary-height kid. The in-view test never saw it: it tried only
a tall look (a wizard hat, which steps the camera back), screen shapes 0.8,
1 and 1.5, and a box round the pet; it now tries an ordinary look too, the
stages of a 390, a 360 and a 320 wide phone, and points of the pet's own
shape (135 misses with the old stand and tail, none now). First load
459.38 kB (`hatchlingFor` is in the first load, for the service). 1,796
unit tests. The mutation sweep caught 25 of 27; the two that lived were in
a step back for the pet's width, which measured in the browser was never
needed once the stand was nearer, so it was taken out.

YOBYN (2026-10-05) also said: robots perfect; the bear playing football
awesome; the alien and the pizza awesome; and "Kid hero needs more graphics
the posture is not perfect".

**THE KID HERO'S POSTURE, STEP 1 — DONE (Yobyn, 2026-10-05: "the posture is
not perfect").** It stood like a doll, feet pressed together and arms
hanging dead straight. The feet now stand a little apart (`Style.stance`
0.4 of the hips' width, each leg leaning out from its hip, the knee
halfway) and the elbows bend softly (`elbowBend` 0.55); the arms stay in
by the body (swung out further, they read as the stiff A-pose again).
`STILL_VERSION` 8. 1,797 unit tests. The mutation sweep caught 8 of 8
(the softer elbow only by the STYLE/STILL_VERSION pin). Before/after
shots sent to Yobyn, asking whether this is the direction.

**THE KID HERO'S POSTURE, STEP 2: THE SHOULDERS — DONE.** The chibi kid's
thick arms hung from the measured shoulder height, so the round top of each
arm stood about 0.4 above the collar, beside the chin, and the shoulder ball
was 8% fuller than its sleeve: the sleeve tops ballooned. Now the shoulder
joint comes down until the top of the arm sits under the collar
(`SHOULDER_TUCK` 0.3 of an arm's radius), so the shoulders slope down from
the neck; the upper arm and forearm shorten alike, so the hands still hang
at the hips; and the shoulder's round top is no fuller than the sleeve.
What was placed by the shoulder joint and belongs to the chest is now
placed by the collar: the stripes, and the tee's star or flower. The
straps lie nearer the neck than the arm (which hangs a little further out, past the tummy) and come down the front
to the armpit. The kid's stand follows the hands, which moved out 0.05, so
the pet's stand comes 0.05 nearer (`PET_STAND_GAP` 0.45) and the pet stays
in view on a 320-wide phone. `STILL_VERSION` 9, pinned with SHOULDER_TUCK.
1,802 unit tests. The mutation sweep caught 13 of 16. Of the three that
lived, a guard that never ran was taken out, the strap's centre went back
to how it was (not needed once the strap lies nearer the neck), and the
tee's print got a test of its own (up on the chest, clear of the
neckline).

**THE KID HERO'S FINISH, STEP 1: CLEAN JOINTS — DONE.** Close up, every
joint was frayed: the shoulder cap, the elbow ball and the knee ball were
each as wide as the tube they met, so their facets and the tube's crossed
back and forth in a ragged band, a sawtooth round each knee. `limb()` can
now round either end in its own surface (a dome as wide as the tube there,
`DOME_STEPS` round). The sleeve's top is its shoulder; the upper arm comes
round past the elbow and the forearm starts rounded inside it,
`ELBOW_INSIDE` (0.94) slimmer, clear by more than either surface's facets
stray, so they never cross and the bend stays covered; the thigh comes
round past the knee. The separate balls are gone; every fit test passed as
it was. `STILL_VERSION` 10. 1,802 unit tests. The mutation sweep caught 10
of 12: domes coarse enough for the upper arm's facets to cut inside the
forearm's round now fail a test that checks it facet by facet, and the
wristband takes the forearm's own radius instead of repeating its numbers.

**THE KID HERO'S FINISH, STEP 2: CHUNKY, BRIGHT SHOES — DONE.** Next to the
bear's boots and the robot's feet the kid's shoes were small, dark and half
hidden: a slate upper, laces under the trouser hem, a toe cap lying on the
toe box in a ragged white smear, and boots the trousers' own brown. Every
pair is now `CHUNK` (1.15) bigger round than the foot on a thicker sole (a
third of the shoe's height or more); the sneakers everyone starts with are
bright blue (`SNEAKER`, the pizza's sneakers) with round white laces lying
on the toe box in front of the trousers and a toe cap reaching just past
it; the boots are a deep chocolate, clear of the tan trousers. The full
still (head to hips) leaves the shoes out, so a chunky toe cannot set how
deep the picture is. `STILL_VERSION` 11. 1,805 unit tests. The mutation
sweep caught 9 of 11: a longer toe box held nothing and looked no better,
so it went; the thick sole got a test of its own.

**THE KID HERO'S FINISH, STEP 3: THE TOPS — DONE.** The tees, the striped
top and the plain one were a plain egg with a thin wire of a neckline,
sleeves that just stopped, and a flower print that read as a pink blob.
Now, as on a ringer tee: a thick rolled crew collar (`COLLAR_BAND`) where
the neck meets the body, in a trim that always shows (`ringerTrim`: white,
or dark on a light top), the long sleeves' cuffs in it too; a hem band in
the trim round each short sleeve's end, clear of the sleeve; a patch pocket
lying on the plain top's chest; a yellow middle in the flower. The hoodie
is as it was. `STILL_VERSION` 12. 1,810 unit tests. The mutation sweep
caught 12 of 14: a hem moved up the sleeve and a collar lifted up the neck
both passed, so the hem is now held at the sleeve's end along the arm and
the collar round the join of neck and body.

WHAT IS NEXT, in the order the runs should take them:

1. **The kid hero: more graphics, and the rest of the posture** (Yobyn,
   2026-10-05). Feet apart and soft elbows are done (step 1), the
   shoulders slope (step 2), the joints are clean, the shoes are chunky
   and bright and the tops are finished. Next: a little life in the stance (a slight head tilt; weight on one leg would break the mirror
   the fit tests rely on, so only if it can be done safely), and more
   finish to the dragon's and the robots' level (fabric folds and small
   details), with
   before and after shots for Yobyn. His answer to steps 1 and 2 comes first.
2. **Every family is built.** Go on below.
3. **Better materials.** Hair strands or clumps rather than one smooth
   shell for the straight styles; fabric folds; a soft contact shadow on the
   stand.
4. **Offline — DONE (nightly run, 2026-09-27).** It was worse than this
   item said. The worker precached `index.html` and a few assets, and
   cached bundles only when the page next asked for them. The first visit's
   own bundles (main, runtime, polyfills, styles) were fetched before the
   worker existed. So a child who opened the game once and then went
   offline got a BLANK PAGE once the browser's HTTP cache let go of those
   bundles. Now `scripts/stamp-service-worker.js` writes every built file
   (all scripts and stylesheets, lazy chunks included, plus the manifest
   and favicon) into the worker's precache list at build time, sorted so
   the same build gives the same worker bytes. It fails the build if the
   marker is missing. Checked in a real browser with the server switched
   off, because Playwright's offline switch does not reach a service worker
   and made the old worker look fine: before, blank; after, the grade
   screen and the 3D dressing-up screen both work, on a screen never
   opened while online. About 1.2 MB raw is fetched once at install.

## Art direction (Yobyn, 2026-09-23)

Every item under "Product direction" has shipped. Seventeen runs built
behaviour and proved it with tests, and nobody once asked whether the result
looked good. It does not. **Look and feel is the priority now**, and this
section is the brief.

Yobyn's words, with two screenshots: the character should "look more like an
indie game, a lot more graphics", and "the hair does not sit great". And:
"I love the background, the particles — if we can incorporate throughout the
game as a theme and also make it interactive when clicking buttons."

**THE PARTICLE FIELD IS THE THEME.** It is the one piece of art in this game
anyone has praised, so it is what the rest of the look should be built out
from. Most of the machinery already exists and a run should read it before
designing anything: `particles/particle-field.ts` is DOM-free maths (a ring
of points, blue `#3880ff` through magenta `#d633eb` by angle, a pulse spent
within ~450ms), `particles.component.ts` draws it on a canvas outside
Angular's zone with `mix-blend-mode: screen`, and `<app-particles>` is
rendered once at the root — so the field is ALREADY behind every screen.
`FieldPulseService` is already the decoupled hook: anything can call
`pulse(0..1)` without knowing particles exist.

So "throughout the game as a theme" is **not about the backdrop**, which is
everywhere already. It is about everything drawn ON TOP of it.

**DONE (2026-09-23): THE THEME REACHES EVERY SCREEN, AND A TEST KEEPS IT
THERE.** Measuring first changed the job. The brief above said to *derive* a
palette from the field — but one already existed. `src/styles.css` had dark
surface tokens whose accents were the field's exact blue and magenta. The
theme had been DESIGNED and then only half ADOPTED: six stylesheets used the
tokens, fourteen ignored them, and between them they hard-coded 73 light
fills. That is why a phone showed white forms on a starfield. Building a new
palette would have duplicated one that was right all along.

So the work was to finish the migration, and then make it impossible to
un-finish. `scripts/theme-tokens.test.js` reads the REAL stylesheets and
fails if any component hard-codes a light background or dark text — the only
way the next run cannot quietly reintroduce a white card. It also holds every
text/surface pair the tokens define to WCAG AA, so "prettier must never mean
harder to read" is now a test rather than a promise.

**Two surface families, named so the choice is not re-argued every run.**
CHROME — headers, selection cards, panels, the score bar, the result screen —
is dark (`--surface`, `--surface-raised`). READING FACES — the question card,
the answer box, the keypad, where a child SOLVES something — stay light,
because dark text on a light face is the most legible thing there is and the
sum outranks the theme. But light no longer means the raw `#ffffff` they all
used: `--surface-read` is tinted toward the field's violet, so it belongs to
the field instead of glaring against it. The grade cards used to be kept
light too, on the reasoning that "they carry the words a child reads". That
reasoning is about legibility, which the test now proves directly, and what a
grade card carries is a label to tap, not a sum to solve.

The header was a 92%-opaque blue-to-purple slab from an earlier design that
hid the field on every screen, edged in a cyan the field does not have. It is
frosted glass over the field now, edged with the ring itself.

**THE SUM FAILED ACCESSIBILITY, AND NOBODY KNEW.** Found while moving the
question card onto its tokens: the operator was orange at 3.16:1 and the
equals sign green at **2.78:1 — below WCAG AA even as large text**, on the
most important line in the game. It is written in the ring's two ends now,
blue numbers and a magenta operator, each deepened until it clears AA, and a
test pins all three. The field's own magenta is only 3.9:1 as text on a light
face, so it could not simply be reused; a test records that too, so nobody
"simplifies" back to it.

**The theme guard caught a bug of mine from the same day.** The "copy on the
account" panel added to the grown-ups' screen by the progress-sync run was a
white box on a dark page, and its "Deleted" confirmation was dark green
`#1f6b3a` on a dark panel — nearly invisible. Both fixed. That is the
argument for the guard.

The question card is still the largest light area on screen, on purpose;
that is the reading-face rule working, not something left undone.

**THE FIELD ANSWERS A TAP — DONE (2026-09-24).** A tap on a button now
scatters a few of the field's particles where the finger is: twelve sparks
and a contact ring, in the ring's own colour at the bearing of the tap, gone
in 300ms. Tap the left of the screen and the burst is blue, tap the other
end and it is magenta, because it is the ring behind it thrown up by the
finger.

**It overturns an earlier decision, and says so.** `field-pulse.service.ts`
used to carry the note "Deliberately not fired on every tap: a celebration
for a trivial action stops meaning anything." That note is gone and its
reasoning is kept, because it is why a tap is NOT a small pulse. There are
TWO VOCABULARIES: `pulse()` still swells the whole ring for a correct answer
(0.5), a streak (0.85) or a finished round (1.0), for ~450ms. `tap()` is a
separate channel that never reaches the ring: it is local and over in 300ms.
A test holds each to its channel, and one holds the burst to well under the
surge's life. Frames of a tap alone next to a tap plus a correct-answer surge
were read side by side: the tap stays under the finger, the surge lights the
whole ring. The timing follows Material Design's motion guidance (platform
documentation): mobile transitions "typically occur over 300ms", with small
areas shorter and large full-screen ones longer.

How it is built, and why:

- **It is a layer of its own, ABOVE the game.** The backdrop sits under every
  surface, so a burst drawn there was hidden by the very key that was
  pressed. The keypad's light panel hides the field completely. The tap
  layer (`particles/tap-sparks.component.ts`) is `position: fixed`, takes no
  pointer events and is `aria-hidden`.
- **A global rule had pushed it under everything.** `app-root > *` in
  `styles.css` sets `z-index: 1` on every screen, and it outranks a
  component's own `:host` style. The layer's unit spec could not see that,
  because it renders the component outside `app-root`.
  `scripts/layers.test.js` now reads the real stylesheets: the tap layer
  must be above every z-index in `src/`, and the global rule must leave both
  layers alone.
- **Buttons report where they were touched; the field does not listen.** A
  single `pointerdown` listener on the document (capture, passive, outside
  Angular's zone) finds the control that was tapped (`button`, a link,
  `role="button"` or `"tab"`) and calls `FieldPulseService.tap(x, y)`. A
  disabled or `aria-disabled` control gets no answer, so a locked wardrobe
  item stays quiet. A keyboard or switch press (a click with no pointer)
  gets the same burst from the middle of the control.
- **Bounded.** `particles/tap-burst.ts` is DOM-free: a pool of 6 bursts × 12
  sparks, allocated once. A new tap replaces the oldest burst, so a child
  mashing the keypad cannot grow anything (a test taps 500 times). The
  animation loop runs only while a burst is alive and stops with the last
  one, so the layer costs nothing at rest. Frame time while tapping a key
  every 60ms stayed at p95 16.7ms, before and after (headless Chromium).
- **Reduced motion means off.** Under `prefers-reduced-motion` the layer is
  never even fetched.
- **It is not in the first load.** Nothing can be tapped before something is
  drawn, so `AppComponent` loads the layer with a dynamic import after the
  first screen. Eagerly, it cost 4.58 kB of initial bundle, more than half
  the headroom that was left. Lazily, the first load grows 0.94 kB and the
  layer is its own 4.7 kB chunk. If that chunk cannot be fetched (offline
  before it was ever cached), the game is the same, only quieter.

Tests: `tap-burst.spec.ts`, `tap-sparks.component.spec.ts`, and additions to
the field-pulse, particles and app specs (1,253 unit tests in all), plus
`scripts/layers.test.js`. A mutation sweep caught all 19 deliberate
breakages. Two gaps were found and closed along the way: the reduced-motion
specs stubbed `matchMedia` to say yes to ANY query, so asking the wrong
question passed. The stub now answers only the real one.

STILL OPEN: the burst has only been seen in Chromium (Safari is untested,
as for the character). On the dark chrome it is quieter than on the light
keypad, because the ring's blue end is close to the surface's navy. It
reads, but a brighter core for dark surfaces is a small follow-up if Yobyn
wants more.

**PICK YOUR CLIMB — DONE (2026-09-25).** The difficulty screen was the last
one still looking as it did before the art direction: three plain cards
headed "Level 1", "Level 2" and "Level 3", with 🌟, 🌟🌟 and 🌟🌟🌟, and top
edges in green, yellow and red.

Three things were wrong with it. The first was a bug: the theme migration
gave these cards the ring's colours through `--level-colour`, but older
`nth-child` rules hard-coding a traffic light had higher specificity, so the
traffic light always won and the palette never showed. The second was the
stars: stars are what a round EARNS, so three of them on the hardest card
read as "the best result" rather than "the biggest climb". The third was the
word "Level", which is the character's level everywhere else.

It is "Pick your climb" now. Each card draws its climb in its own ring
colour (blue, violet, magenta): a low hill, two rising hills, and a tall
peak with a flag. They are named Warm-up, A step further and Challenge, and
the descriptions stay for the grown-ups reading over a shoulder. The
suggestion that marks a card is untouched. On a phone each card lies on its
side, the climb beside its words, so all three fit without scrolling.

The shapes are arithmetic in `difficulty-select/climb.ts`, DOM-free: taller
peaks for harder climbs, one, two and three of them, a flag only on the
hardest, and every hump kept inside its drawing.

IT PAID FOR ITSELF, as the first load now has to. The screen is eager, and
there was 4.74 kB of room. Six translation keys nothing used were deleted
from all three languages (`start`, `incorrect`, `correct-answer`,
`money-another-way`, `ok`, `enter-email`). The progress page's own
landscape rules moved out of the global `fit.css` into its lazy stylesheet
(`:host-context`), because every rule in `fit.css` ships in everyone's first
load, whichever screen it is for. Net, the first load went DOWN 0.14 kB, to
495.12 kB, with the new screen in it.

Tests: `climb.spec.ts` and three new difficulty tests (1,326 unit tests in
all). A mutation sweep caught 9 of 10 breakages at first. The miss was a
real gap and is closed: the bounds test checked where humps sat across the
drawing but not how high they rose, so a peak asked to be twice the height
escaped the top unnoticed.

**HOW FAR YOU HAVE COME, REDRAWN — DONE (2026-09-25).** A fresh sweep put
the progress screen and the difficulty screen at the bottom. The progress
screen was taken because it also broke two of the game's own rules, and
because it is a lazy route, so redrawing it costs none of the first load's
last 4.96 kB.

It showed "80% Your best so far", a percentage on a child's screen, and
"Things you have earned: 5 / 13", an "out of" that turns the wardrobe into a
set to complete. Both were deliberate once. The best was allowed because a
best only rises, and the count was written before the scrapbook entry that
says, with Habgood and Ainsworth behind it, "IT IS NOT A SET TO COMPLETE".
Both are reversed, for reasons the earlier decisions did not have in front
of them: accuracy has since been moved to the grown-ups' screen and taken
off the reward screen, so a percentage here was the last one left in front
of a child; and the collection count contradicted the scrapbook's own rule.

Now: the child's character, dressed in what they wear, stands in the
`.field-ring` with the level badge on it and a bar filling towards the next
level (XP only rises, so it only fills). The counts are tiles edged and
numbered in the ring's colours for their places. The best round is its
STARS, the one judgement a child already knows from the end of a round, and
a best of no stars shows no tile at all ("your best: nothing" is not for a
child). The things earned are shown with a swatch of their own colour, and
no total. In landscape the page went from 2.1 screenfuls to 1.59.

The rules are in `progress/progress-card.ts`, DOM-free. The screen still
never draws a line of scores over time, and every number still only rises;
the existing tests for both stand, rewritten to read stars. A mutation sweep
caught 10 of 12 breakages at first. The two it missed were real gaps and
are closed now: lighting all three stars passed because the only best-round
test used a three-star round, and swapping a tile's label passed because no
test read labels. 1,316 unit tests in all. The first load moved 0.22 kB
(the page's landscape rules live in the global `fit.css`; the page itself
is lazy).

**THE LOGIN SCREEN IS A TITLE SCREEN — DONE (2026-09-24).** Every other
screen had had its pass, and the first one a child sees was still a form
headed "Login": no name, no character, and "Play without an account", the
one button most children need, below the username and password fields.

It opens now with the game's name as a wordmark in the field's blue
running into its magenta, the tagline ("Let's learn some math!"), and the
child's own character in the ring, as on the reward screen, with + − × ÷ =
and a 7 circling it in the ring's colours. They bob gently, and are still
under reduced motion. Below that, "Play without an account" is the biggest
button on the screen: a full-width gradient pill. Signing in sits beneath,
in a quieter card, and its button is outlined so the two never compete.
Nothing about signing in, registering or resetting a password changed:
the fields, toggles and flows are all where the tests expect them. It is
not hidden behind an extra tap either. In landscape the title and Play sit
on the left and the card on the right.

The orbit is arithmetic in `login/title-orbit.ts`, DOM-free: symbols evenly
round the ring, on one circle, none on top of the character's head, and
each coloured with the same `stepColour` as the grade cards and the round
track. The hero is its own component (`login/title-hero.component.*`).
The separate `/register` page was left alone: nothing in the app links to
it, because registering happens on this screen's own toggle. It is a
candidate for deletion, not for a redesign.

Found on the way: the inputs had no `box-sizing`, so at 100% width plus
padding they ran past the right edge of the card. A test now keeps them
inside it.

In landscape the screen went from 1.6 screenfuls to 1.04 at 844x390, with
both Play and the sign-in button above the fold (at 390x844, 844x390,
740x360 and 820x1180). The ring around the character is now one global
class, `.field-ring`, shared with the reward screen instead of copied into
both. Tests: `title-hero.spec.ts` and four new login tests (1,305 unit tests
in all). A mutation sweep caught all 13 breakages. The first load grew 3.52
kB, to 495.04 kB. That is the hero's own template, styles and code on the
one screen that must be in the first load, and the ring's de-duplication
won back 0.2 kB of it.

The game's name is still "Math Game", taken from `index.html` and the
manifest. A real name is Yobyn's call, not a run's, and changing it is one
constant (`GAME_NAME`).

**THE QUESTION SCREEN'S HEADER IS A ROUND TRACK — DONE (2026-09-24).** The
next sweep of every screen put it first. It is the one strip a child looks at
on every question, and it said "Score: 0" and "Question 1 of 10", an "out of"
in front of them the whole round, over a thin grey bar. On the first question
of every round that bar was completely empty and looked broken.

It is now one strip: a pip per question, each in the ring's colour at its
step (the first question the field's blue, the last its magenta, using the
same `stepColour` as the grade cards), and beside it the score and, from three
in a row, the streak. Pips for questions the child has been through fill in
and glow; the one they are on is taller and ringed in its own colour; the
rest wait dim. In landscape it is a single short row, which gives height
back to the question.

It deliberately does NOT show which answers were right. A row of ticks and
crosses would be a running tally of mistakes on the one screen where a child
is working, so every question done lights the same way. "Question 5 of 10"
is still there for assistive tech, as the progress bar's label, and nowhere
a child reads it.

The rules are in `question/round-track.ts`, DOM-free: which pips are done,
current or ahead, their colours, and the question a child is on. The strip
is its own component (`question/round-track.component.*`), because
`question.component.css` was 0.77 kB from its 6 kB error budget. Moving the
header out of it took that stylesheet from 5.23 kB to 4.09 kB. A spec caught a real layout bug on the
way: the new element was inline by default, so the strip shrank to its
contents, 474px narrower than the card beneath it.

Tests: `round-track.spec.ts` plus the question screen's own (1,289 unit tests
in all). A mutation sweep caught 10 of 13 breakages. The other three were
equivalent: a redundant clamp, `display: inline` on a flex item (which is
blockified anyway), and a hard-coded 10 where the round is always 10. The
first load grew 0.87 kB, to 491.52 kB.

**ONE ROW OF HEADER DURING A ROUND, ON A PHONE — DONE (2026-10-05).** On a
phone held upright the app header wrapped to two rows: the character, the
greeting and the sound button, then the language and sign-in buttons. That
took 153px (205px at 320 wide), and measured at 360x740, Check Answer was
below the fold on every question. While a question is on screen
(`AppComponent.inRound`), a phone now gets one row with just the character
and the sound button, 76px high. The language and sign-in buttons come back
between rounds. Neither is something a child needs halfway through a sum.

Measured after: Check Answer sits at 666px of 740 and 681px of 844. At
320x568 the whole keypad, 0 included, is now on screen, but Check Answer
still is not (681px of 568). The card's own padding and the round track are
the next places to find height for that size.

**CHECK ANSWER ON SCREEN ON AN IPHONE SE — DONE (2026-10-05).** On a phone
held upright and 700px tall or less (an iPhone SE is 667, many Androids 640),
Check Answer ended at 758px, so a child scrolled to hand in every answer.
`fit.css` now tightens the question screen at that height: less padding
round the card, smaller gaps above and below the keypad, and keys of 52px
instead of 56 (still above the 48px floor). The 60px held open for feedback
stays, so the card does not jump. Measured with the same question: at
375x667 Check Answer went from 758 to 662, on screen. At 360x640 and 320x568
it is still below the fold (662 and 714) until the one-row round header
(the draft before this one) lands as well. Phones on their side and tablets
are untouched.

**THE TITLE SCREEN'S LANGUAGES ON ONE ROW — DONE (2026-10-05).** On a
phone held upright the three language buttons did not fit on one row, even
at 390 wide, so Español sat alone under English and Nederlands: 112px of
lopsided buttons at the top of the first screen a child sees. Each now takes
a third of the row with its flag over its name (all three fit down to 320
wide, the smallest 91px by 54), which brings "Play without an account" up
42px. Header and landscape unchanged. Found on the way: the selector's
"login screen" colours are keyed on `.login-container`, which the title
screen redesign moved the selector out of, so they never apply. Left as is
here; it is a colour choice for Yobyn, not a fit fix.

**A GUTTER ROUND THE CARD ON "HOW FAR YOU HAVE COME", THE GROWN-UPS PAGE
AND SIGN-UP — DONE (2026-10-06).** On a phone these three cards ran edge to
edge (0px either side at 320, 360 and 390 wide), so their rounded corners
and border went off the screen, while the grade, difficulty and question
screens keep 12-16px. They now keep 16px. Tablets and landscape are
unchanged. The dressing-up screen's card does the same and is left for the
avatar work, which is changing that screen all the time.

**CHECK ANSWER STAYS PUT WHEN "TRY AGAIN" APPEARS — DONE (2026-10-06).**
The question card holds 60px open for feedback so the card does not jump,
but on a phone the "try again" message wrapped to two lines at 1.25rem and
came out 70px tall (93px in Dutch at 320 wide). So Check Answer moved down
10-33px just as the child went to tap it again. On a phone the message is
now 1.05rem with a little less padding, and two lines fit in 58px: measured
in English, Dutch and Spanish at 320, 360 and 390 wide, the button no longer
moves. The answer-and-method message after a second miss can still be
taller, but by then the button has become Next anyway.

**"CONTROLEER ANTWOORD" ON ONE LINE — DONE (2026-10-06).** On a 320-wide
phone in Dutch, Check Answer wrapped onto two lines and grew from 47px to
70px, pushing it 23px further down. On a phone the button is already the
card's full width, so its side padding came down from 2rem to 1rem; it is
one line, 47px, in all three languages at 320, 360 and 390 wide. There is
no unit test: karma's narrowest window (about 485px) is wider than the
480px layout where the button goes full width, so it cannot wrap there.

**THE END-OF-ROUND BUTTONS LINE UP — DONE (2026-10-06).** "How far you have come" and "Your character" were each as wide as their own words, so the two stacked buttons sat about 30px apart in width, and a different amount in every language. They now share one width (up to 15rem), so they read as a pair under Play Again.

**ALL THREE CLIMBS FIT ON A SMALL PHONE — DONE (2026-10-06).** The climb cards' 96px minimum was measured from the content box, so it came on top of the padding and border and made every card 125px. The third climb ended 99px below a 360x640 screen and 20px below a 375x667 one. On phones the minimum now counts from the card's edge, and the gap above the title is gone, so the cards are 108px and all three end on screen at both sizes. At 320x568 the last one still needs a short scroll.

**MORE GROUPS ON A PHONE'S FIRST SCREEN — DONE (2026-10-06).** The group cards had the same content-box minimum as the climbs: each was 128px instead of 96px, and a 360x640 or 375x667 phone showed 4 of the 10 groups. On phones the minimum now counts from the card's edge and the gap above the title is gone, so the cards are 113px and those phones show 6. A 390x844 phone shows all 10.

**THE SIGN-UP SCREEN IS TAPPABLE — DONE (2026-10-06).** Its two targets were the only ones left under the size the rest of the game holds to: the Sign up button was 42px tall and "Already have an account? Log in" was a bare 17px line of text. Both are now 48px. The screen had no spec at all; it has one now.

**A PHONE NO LONGER CHANGES A CHILD'S NAME — DONE (2026-10-06).** Names are matched exactly at sign-in, and a phone keyboard capitalises and autocorrects a plain text box by itself: "sam" signed up on a laptop became "Sam" on the phone, and the sign-in failed. The name fields on the sign-in and sign-up screens now ask the keyboard for no capital, no correction and no spellcheck, and every field says what it is (name, current or new password, email), so a phone can fill in or offer to save a password.

**THE WORKED LINE WRAPS AT ITS ARROW — DONE (2026-10-06).** On a 320px phone
the "one way to do it" line under a given-away answer broke inside a step:
"47 + 30 = 77 → 77 + 8 =" on one line and a lone "85" on the next, which reads
as a sum with no answer. The line is now a wrapping row of its steps
(`workedSteps`), so it breaks only at the arrow: "47 + 30 = 77" over
"→ 77 + 8 = 85". Wider phones still show it on one line. Test: the question
screen's "wraps the worked line between its steps, never inside one".

**¼ VAN 20, READABLE ON A PHONE — DONE (2026-10-06).** Groep 5's "¼ van 20"
drew the fraction as one glyph at the size of the numbers, which puts its own
1 and 4 at about half their size: small enough on a phone that a child has to
lean in to tell ¼ from ⅕. A fraction is now its own part (`kind: 'fraction'`
in written-form.ts), drawn half as large again, so its digits sit close to the
20's size. "⅕ van 50 =" still fits on one line at 320px in all three
languages. Test: "draws ¼ large enough that its digits read beside the 20".

**THE ANSWER STAYS ON SCREEN WHEN NEXT GETS FOCUS — DONE (2026-10-06).** After
a second miss the game focuses Next, and the browser centred it on the
screen. On a phone held sideways (740x360), with the easier offer between
them, that pushed "the answer is 85" off the top: the child saw the method
and the offer, but not the answer. Next is now focused without that scroll,
and the page moves only as far as Next needs, never past the top of the
verdict. Upright phones keep the whole verdict, method, offer and Next on
screen. Tests: the question screen's "bringing Next into view".

**THE GRADE SCREEN'S WAYS OFF LINE UP SIDEWAYS — DONE (2026-10-07).** On a
phone held sideways, "your character" and "for grown-ups" sit side by side
(src/fit.css). They were lined up by baseline, and the character button's
first item is its drawing, so "for grown-ups" hung 17px below the middle of
the button next to it. Both are now centred on one line. Test: the grade
screen's "lines up your character and for grown-ups on a phone held sideways".

**¾ = ?/12 IS WRITTEN AS A FRACTION — DONE (2026-10-07).** The box for the
  new numerator stood on one line with "/ 12" after it, which reads as a
  division to a child who has only ever seen fractions stacked. The box now
  stands over the 12 with a fraction bar between them. `over` on the sum's
  layout (written-form.ts) marks it; the slash stays in the page for a
  screen reader and is drawn as the bar.

**THE COMMA KEY IS BIG ENOUGH TO FIND — DONE (2026-10-08).** Groep 7 types
  ¾ = 0,75, and the keypad's comma was drawn at a digit's size: a few pixels
  of ink at the bottom of a key, easy to miss on a phone. It is drawn at
  2.8rem now (2rem on a phone held sideways, where fit.css sets the keys'
  size), and the point on the English money keypad with it.

**THE PHONE'S OWN BAR IS THE GAME'S COLOUR — DONE (2026-10-09).** theme-color
  and the manifest still carried the old look: a bright blue #0984e3 status
  and address bar on Android above a page that is now night-dark, and a pale
  cyan splash before the installed game appeared. Both are #0b0a18 now, the
  page background in styles.css, and scripts/index-html.test.js holds the
  three to one colour.

**THE END OF A ROUND IS A REWARD, NOT A REPORT — DONE (2026-09-24).** With
the character and the tap done, every screen was screenshotted in portrait
and landscape and read side by side. The weakest was the result screen,
which a child sees after EVERY round. It read as a test result: "Quiz
Complete!", then a table of Correct 8/10, Accuracy 80% and "Total Score
with Bonus", a flat "Great job!" box, and text-glyph stars. After a round
that fell short it also said "Your best: 90%", quietly. The grown-ups'
screen had already been given accuracy, as "everything the child's own
progress screen deliberately leaves out". The result screen had simply
never been brought into line.

Now, from the top: the child's own character, large, inside a ring in the
field's colours; three drawn SVG stars arcing over it, faceted gold when
earned and an outline when not; a headline praising the work; and tiles for
what the child did, which are how many they got right, the XP it paid, and a
"best round yet" tile only when it was one. The level bar, level-up,
unlocks, event item and the three buttons are unchanged. In landscape the
buttons sit beside the card, all above the fold.

The rules live in `result/round-card.ts`, DOM-free: stars, the headline for
each star count, which tiles show, and the reveal order (stars one by one,
then the tiles, over in 1.5s at most, all at once under reduced motion). The
buttons work from the first frame; nothing waits for the reveal.

**The research is Gunderson et al. 2013 (Child Development, developmental
psychology; read on PMC).** Praise of a young child's effort and process
("good job trying") predicted, years later, the belief that ability grows
with effort. So the headline names the work ("Brilliant work!", "Great
work!", "Good work — keep going!"), never the child, and a round with no
stars says "You kept going — that counts!" instead of the old "Keep
practicing!". Tests hold every language to it: no headline labels the
child, and the no-star one never reads as failing.

This overturns one earlier decision, on purpose: the "old best, shown
quietly when this round fell short" test now asserts the opposite. That
line put a gap between this round and a better one in front of the child
at the moment of reward. The best is still on the progress screen, as a
number that only rises. Eight copy keys the old report used are deleted in
all three languages (`quiz-complete`, `your-score`, `percentage`,
`total-score`, and the four old messages), rather than left for someone to
reassemble.

Tests: `round-card.spec.ts` and a new block in `result.component.spec.ts`
(1,274 unit tests in all). A mutation sweep caught all 13 deliberate
breakages, including bringing back "Quiz Complete!", the quiet old best,
"Keep practicing!" for no stars, and a headline that calls the child smart.
The initial bundle went DOWN 2.00 kB to 490.65 kB.

Still not done here: there is no bespoke "celebrating" pose. The character
is the same portrait used everywhere, and a raised-arms pose would need new
body parts in the sprite generator.

**THE CHARACTER IS REDRAWN, AND THE HAIR SITS ON THE HEAD — DONE
(2026-09-23).** The problem was structural: hair paths were keyed only by
hair style and face paths only by face shape, as absolute coordinates over
the same box, so the hair was the same shape whatever face was under it. Of
36 face x hair combinations only `round` had ever been tuned; on `square`
and `heart` the hair floated or cut in, and the afro was a floating arch.

The art now lives in an SVG sprite, `src/assets/avatar/parts.svg`, drawn by
a script rather than by hand. The component places parts from it with
`<use href="assets/avatar/parts.svg#id">`, and the child's colours reach
those parts as CSS custom properties (`--skin`, `--hair`, `--eye`, and a
shade and a light for each). The sprite never contains a child's colour, and
a test makes sure of that.

- `scripts/avatar-art/geometry.js` is the shared head: an outline function
  per face shape. Hair is an offset shell around that outline, closed by a
  hairline pinned to it, so it fits every face BY CONSTRUCTION instead of by
  tuning. Ears, eyes, brows, hat brims and glasses arms are all placed
  against the same outline.
- `scripts/avatar-art/build-sprite.js` draws the parts and writes the
  sprite. There are 122 parts: every hair style per face shape, and every hat
  and pair of glasses per face shape. The art has depth now: a shade band,
  a highlight and a rim line on the hair, shading on the face, a
  two-colour eye with two glints, and folds on the tops.
- Two levels of detail. Under 64px (`SMALL_BELOW`) the strands, curls and
  second glint switch off and the lines get heavier, so the 44px header
  portrait and the chooser tiles read as a face rather than a smudge.
- A hat worn over the head clips the hair above its brim (`HAT_LINE` per
  face), so it sits ON the head instead of on top of the hair. The crown
  does not clip, because it sits in the hair.
- `scripts/avatar-art.test.js` (172 tests) proves each of the 36
  combinations is seated: the hair covers the scalp with no gap, keeps clear
  of the eyes and brows, and its hairline ends on the face outline. It also
  checks that the sprite on disk matches its generator, that every part the
  app can ask for exists, and that the sprite is precached. A mutation sweep
  caught all 16 deliberate breakages. One of them was the old bug,
  round-face hair on every face, which fails 59 tests.

Saved characters are unchanged: the model's fields and palettes are the
same, only how they are drawn moved. Identity is still free at level 1.

The sprite is 189.3 kB, or 42.6 kB gzipped. It is fetched once and is not in
the JS bundle. Moving the drawing data out of the JS SHRANK the initial
bundle by 3.24 kB, to 491.71 kB. The service worker precaches the sprite. It was
checked offline against a production build, and the character draws.

**Known limits, stated plainly.** External `<use>`, custom properties
inheriting into it, and the hat clip were verified in Chromium ONLY. Safari
is the one most likely to differ, and it is what an iPad runs. Checking a
real iPad is the next thing a person with one should do. The drawing is also
limited by what a generator of curves can do: it is a clean, shaded
cartoon, not hand-painted indie art. A future run that wants more should add
detail to the parts in `build-sprite.js` (the geometry tests will say if a
change breaks the fit), not go back to editing path strings in TypeScript.

Traps met on the way, so nobody meets them twice: two `style` attributes on
one element make the XML invalid, and the browser then drops the WHOLE
sprite silently. The number packer has to track whether the LAST number had
a decimal point, or "1.5", "-2", ".4" packs to "1.5-2.4" and draws shards.
The sprite and its generator must be changed together, and the test fails
if they are not.

**THE GRADE SCREEN WAS TEN IDENTICAL CARDS — DONE (2026-09-23).** Each was
the same white box with the same 📚 emoji, told apart only by a rainbow
stripe that meant nothing. Now each grade is a point on the particle ring:
`theme/palette.ts` walks from the field's blue (grade 1, `#3880ff`) to its
magenta (grade 10, `#d633eb`), using the SAME colour function the field
draws with (`fieldColour`, exported from `particle-field.ts` for this), so
the grades are literally on the ring behind them rather than lookalikes. A
glowing numbered badge in that colour replaced the emoji. The difficulty
screen was meant to walk the same ring in three steps, so an ordered choice
looks like one everywhere in the game. It did not, until 2026-09-25: older
rules hard-coding a traffic light outranked it (see "PICK YOUR CLIMB").

The copy is fixed in all three languages: it rendered "Maths for 1 students"
— counting children rather than naming a year group — and now reads "Maths
for grade 1" / "Wiskunde voor groep 1" / "Matemáticas para el grado 1". The
two keys that built the broken sentence, `mathematics-for` and `students`,
are deleted rather than left for someone to reassemble.

Still outstanding: the card does not say what is IN each grade. That needs
the question generator's content per grade written down in one place, which
it is not — money is the only strand with explicit bands — so writing ten
descriptions per language now would mean guessing, and a wrong one is worse
than none.

**What does not bend for any of this.** Prettier must never mean harder to
read: question and answer surfaces stay high-contrast, and a decorative
change that costs contrast is not an improvement. Do not darken the card or
keypad faces. Everything that moves respects `prefers-reduced-motion`, and
for tap feedback that means OFF, not smaller. Decoration may not eat a 44px
touch target. Nothing interrupts a question — a burst under a keypad key is
fine, a full-screen surge mid-question is not. Identity is never earned and
never locked: skin, face, hair and their colours stay free at level 1 however
the art changes. Per-tap work must be bounded, so a child mashing the keypad
cannot allocate without limit.

**And art costs bytes.** The initial bundle has **4.88 kB** of headroom
(495.12 kB against a 500 kB error budget, measured 2026-09-25 after "pick
your climb", which paid for itself and freed 0.14 kB net; RULES FOR A LAZY
SCREEN DO NOT BELONG IN `fit.css`, which ships in everyone's first load —
put them in the screen's own stylesheet with `:host-context`. The progress
screen's redraw before it cost 0.22 kB of global layout; the title
screen before it cost 3.52 kB; the round track before it cost 0.87 kB and the
result screen freed 2.00 kB. THE NEXT EAGER CHANGE HAS TO PAY FOR ITSELF:
measure first with `mapsize.js` and move something out of the first load. The tap layer
before it cost 0.94 kB because the layer itself is lazy; eagerly it would
have cost 4.58 kB). `result.component.css` is 4.50 kB against a 6 kB ERROR. A DECORATION NOBODY CAN USE BEFORE THE FIRST
SCREEN DOES NOT BELONG IN THE FIRST LOAD: load it after, as `loadTapLayer`
in `app.component.ts` does. Images do not count
against that budget, but they still cost a download: the sprite is 42.6 kB
gzipped. The particle field is eager, so anything added there lands in the
first load. `question.component.css` is 4.09 kB against a 6 kB ERROR (was 5.23 before
the round track moved the header out).

CORRECTION to what this section said this morning: deleting the dead code
does NOT pay for anything. `src/app/app/`, `translation-keys.ts`,
profile-creation and `pokemon.service` are imported by nothing, so webpack
already tree-shakes them out of the bundle — removing them saves ZERO bytes.
It is worth doing for clarity, not for budget. What actually frees room is
something that IS in the first load, measured first with `mapsize.js`. Never
raise the budget.

**How to know whether any of this worked.** A green suite has never once told
anyone this game is ugly. Screenshot before, screenshot after, and read both
images. For the character, render a contact sheet of many combinations at
once — one avatar in isolation hides exactly the fitting problem Yobyn saw.
For motion, take a burst of frames a few milliseconds apart and read them in
order; a single screenshot cannot show whether a tap did anything.

## Outstanding — roughly in the order a real product would need them

### Content and teaching
- **Money is a taught strand now, and it follows the published progression.**
  It used to be one shape of question per band in whole euros: add two prices
  from grade 2, work out change from grade 4, and nothing else ever. No
  coins, no cents, no decimals, and no worked line at all.
  THE PROGRESSION IS NOT A GUESS. The national curriculum programmes of study
  for mathematics, and the teaching-for-mastery material built on them, set
  it out: Years 1-2 recognise the coins and combine them to make an amount,
  with pounds and pence kept SEPARATE and deliberately no decimal point;
  Year 3 adds and subtracts mixed units and gives change, still recorded
  separately, with the pence part never reaching 100; Year 4 is where the
  decimal £.p form is introduced formally. Practitioner guidance on counting
  coins adds the prerequisite — a mixed pile rests on SKIP COUNTING, so a
  child meets one denomination before two and two before a handful.
  So `src/app/teaching/money.ts` holds a band per grade, five question shapes
  (count a pile, make an amount from one coin, PUT COINS DOWN to make an
  amount, total two prices, give change), and the rule that decides how an
  amount is written. Grade 1 gets
  one denomination and nothing else; grade 2 gets a second and "how many 20c
  coins make €1"; grade 3 gets mixed units, totals and change written as
  "€4 and 15c"; grade 4 writes "€4.15".
  THE ONE RULE THAT SHAPES THE TYPED SHAPES: below the decimal band every
  TYPED answer must be a whole number in ONE unit — so many cents, or so many
  euros, never "3 euros 40". That is the curriculum's own separation rule
  rather than a workaround, and questions are BUILT to satisfy it rather than
  generated and rejected. The unit sits on the answer box (`c` after, or `€`
  in front), so a child is never left guessing whether 75 or 0.75 is wanted.
  THE PICKING SHAPE IS EXEMPT, and that is the point of it rather than a
  loophole: nothing is typed, so nothing has to be typeable. "Put down coins
  to make €1 and 26c" is a question the answer box could not ask at all
  below grade 4, and it is exactly the mixed-unit recording Year 3 does. A
  test asserts such questions really are generated, so the new shape cannot
  quietly decay into a second way of entering what the box already accepted.
  The keypad grew a decimal point for the bands that need one — the minus
  key swapped for it rather than a thirteenth key added, because no money
  answer here is ever negative and a thirteenth key narrows all the others on
  a phone. 3.4 and 3.40 both count, and the comparison is done in whole cents
  so no float ever decides whether a child was right.
  MONEY QUESTIONS HAVE A WORKED LINE NOW, which this roadmap recorded as
  missing: a counted pile is added up one piece at a time, and change is
  counted UP from the price to what was handed over, which is how it is
  taught. Every printed line is read back as arithmetic by the tests.
  Coins are drawn all the same size on purpose. Children read value off size,
  and the real euro set does not even agree with that — a 5c coin is
  physically larger than a 10c. Colour and the printed value separate them,
  and the €1 and €2 are drawn the way round they really are.
  A CHILD PUTS COINS DOWN NOW — the shape this file called "the one practical
  shape the curriculum names that a number pad cannot express". From grade 2,
  a question asks for an amount and gives a tray to tap from, a purse that
  fills, and a running total. `src/app/teaching/coin-pick.ts` is DOM-free and
  holds the rules; `src/app/money/coin-picker.component.*` draws it.
  ANY COMBINATION THAT COMES TO THE AMOUNT IS RIGHT, which is the whole
  design rather than a leniency. The Year 2 objective, in the curriculum's
  own words, is to "combine amounts to make a particular value" and to "find
  different combinations of coins that equal the same amounts of money", so a
  child who makes 75c as 50+20+5 and one who makes it as 20+20+20+10+5 have
  both done exactly what was asked. Marking one canonical set right would
  teach the opposite of the objective.
  THE FEWEST-COINS VERSION IS THE WORKED LINE, NOT THE MARK SCHEME. The NCETM
  unit does raise fewest coins — "what do the children notice about making
  88p in the fewest number of coins?" — as something to notice. So it is what
  the screen shows after two honest attempts, along the same rule every other
  worked line follows, and never what decides whether a child was right.
  NO COUNT OF COINS APPEARS ANYWHERE, deliberately: a count invites hunting
  for a shorter answer, which is a different lesson from the one being
  taught. A test pins that too.
  An amount one coin makes on its own is never asked. Two 10s make 20c and
  20c is a coin, so a child could have answered by finding the single 20 and
  combined nothing; those roll again. The tray also leaves out any coin
  bigger than the amount, which could never be part of a right answer.
  THE SAME UNIT TEST CANNOT SEE A BORDER THAT IS INVISIBLE. The empty purse
  was first drawn with a white dashed edge copied from a rule written for a
  dark surface — on the white question card it simply was not there, and
  every test passed. A browser found it in one screenshot. It is dark now,
  and a test reads the computed border's luminance against the card.
  STILL OPEN: the pieces are drawn, not photographed, so a child does not
  meet the real faces; nothing adapts the currency — see Reach, below; and
  the picking screen is 1.44 screenfuls in landscape against the typed
  screen's 1.24, so "Check Answer" sits just below the fold there.
- **Difficulty advises, and stops short of adapting.** Rounds now record the
  setting they were played at, and the difficulty screen marks a card when
  recent play says the child is on the wrong rung: two rounds at 85% or better
  suggests a step up, two at 50% or worse a step down, one step only, and
  nothing at all for the wide middle in between. The child still chooses —
  every card stays exactly as choosable, because a system that overrules what
  a child picked produces the frustration adapting was meant to prevent.
  The rules are in `src/app/levels/difficulty-tuner.ts`, DOM-free and tested.
  A ROUND NOW ADAPTS TOO, AND IT ASKS BEFORE IT DOES. After three questions
  wrong in a row — with at least three left to play, and only where there is
  a rung below the one being played — the game puts one question on the
  screen: "Would you like the rest a bit easier?" Yes drops the remaining
  questions one rung; no changes nothing. It is asked once a round at most,
  whichever way it is answered.
  THE OBVIOUS DESIGN WAS TO DO IT SILENTLY, and the research says not to. The
  85% rule (Wilson et al., Nature Communications 2019) does say a child far
  below the sweet spot is close to the worst place to learn, so something
  should give. But quietly easing the remaining questions is rubber-banding,
  and the games literature is consistent that it backfires: players notice
  difficulty being adjusted for them even when nobody tells them, and once
  noticed it makes the rest of the win feel unearned — it takes away the
  sense of having overcome something, which is what a struggling child has
  least of. The remedy that work converges on is visibility, not better
  concealment. It would also break this game's own rule, that it advises and
  never overrules: a silent mid-round change is overruling, invisibly.
  Because the switch is announced and chosen, the child knows exactly which
  questions were easier, and nothing after it is quietly discounted.
  A round that changed part way through is recorded with NO difficulty at
  all (`EASED_KEY` in `src/app/levels/in-round-tuner.ts`), because it cannot
  answer "how hard was it" and must not become evidence about which rung the
  child belongs on. The child's stored choice is left alone: the offer is
  about the rest of this round, not about what they play next.
  GRADE IS REVISITED NOW TOO, and three decisions in
  `src/app/levels/grade-tuner.ts` are worth keeping straight.
  It only ever points UP. A grade is a school year, so telling a child to go
  down one is a statement about them rather than about the questions — and it
  is not needed, because the difficulty ladder already handles "this is too
  hard" without touching the grade, and asks rather than tells. Up and down
  look symmetrical and are not. A sweep asserts no history at any grade and
  any score can ever produce a downward suggestion.
  It WAITS FOR THE DIFFICULTY LADDER TO RUN OUT: grade and difficulty are two
  dials on the same thing, and the cheaper, safer one comes first. Only three
  rounds at the TOP rung, all at 90% or better, mark the next grade's card —
  a higher bar and more rounds than a difficulty step, because moving a whole
  year is a bigger claim. The card is marked and given a line; every other
  card stays exactly as choosable.
  It DOES NOT MEASURE SPEED, which is the obvious way to tell "knows it" from
  "got there eventually". Boaler's Fluency Without Fear reports that for
  roughly a third of students the onset of timed testing is where maths
  anxiety begins, and Beilock's imaging work finds time pressure blocks the
  working memory the facts are held in, so a child under the clock cannot
  reach facts they know. The evidence is contested — there are no clean
  experiments proving timed tests cause anxiety — but either way a timer buys
  a better signal with exactly the thing this game exists to avoid. Accuracy
  over several rounds is noisier and is the right trade.
  DELIBERATELY NOT BUILT: a mid-round "shall we make it harder" to mirror the
  easier offer. It looks like the symmetric case and is not. The downward
  offer exists because drowning is harmful right now; interrupting a child who
  is doing well, to ask whether they would like to do worse, turns a good run
  into a decision they can regret — and a child who says yes and then slips
  has spoilt their own round by choosing. The upward nudge belongs between
  rounds, where nothing is at stake, and that is where it now is.
  What is still missing: the suggestion is read from the grade last played, so
  a child who has never finished a round sees nothing, which is right; but a
  child who switches grades often will keep resetting the three-round window.
- **Spacing is measured in days now, and the intervals are EQUAL.** A missed
  fact used to come back "next round" — a month later, or ninety seconds
  later if the child kept playing. Ninety seconds later is massed practice,
  which is the one thing the spacing literature is unambiguous about. A fact
  is now due a day after it was missed, so a child playing five rounds in one
  sitting meets it in none of them and meets it tomorrow. Answered right on
  three separate days, it is learned and leaves the queue; missed again, it
  goes back to the beginning.
  THE ROADMAP USED TO ASK FOR EXPANDING INTERVALS — a day, then three, then a
  week — which is what every flashcard app builds. The evidence does not
  support the complexity. Karpicke and Roediger (Psychonomic Bulletin &
  Review, 2014) compared expanding against equal-interval retrieval over the
  long term and found no reliable advantage for expanding; Logan and Balota
  (2008) found the expanding advantage appears during the learning session
  and is gone after a day, with expanded items at a DISADVANTAGE for younger
  learners. What the meta-analytic work does support is the absolute gap:
  spacing beats massing, and the size of the lag does the work, not the shape
  of the ladder. So the ladder is flat and the gap is the feature.
  `src/app/teaching/review-schedule.ts` is DOM-free and tested against any
  date. A fact stored before any of this existed reads as due now, which is
  the truth about it.
  A visible consequence, and a deliberate one: a single sitting now contains
  far less review than it used to. Rounds two through five of an afternoon
  are all new questions. The work moved to tomorrow.
  The grown-ups' screen says how far each fact has got ("Right so far: 1 / 3")
  and how many are waiting for their day, which is the closest thing there is
  to "did last week's three stick".
  What is missing: the within-round replay is untouched and still immediate —
  a fact missed twice comes back two questions later in the same round, which
  is retrieval practice rather than spacing and belongs where it is. There is
  also no sense of a fact being harder than another: every fact gets the same
  gap and the same three reviews, which is exactly the simplification the
  evidence licenses but would be worth revisiting if a child ends up stuck on
  one fact forever.
- **Division can produce awkward questions** — it guarantees whole answers but
  not sensible ones for the grade.
- **A missed fact is now shown worked out, not just answered.** After two
  honest attempts the game gives the answer as before, and under it one line
  of method: 8 + 7 as `8 + 2 = 10 → 10 + 5 = 15`, subtraction bridging back
  down, multiplication leaning on the five times table, division read back as
  the multiplication behind it. Arithmetic and an arrow, so it needs no
  translating.
  It is deliberately never available on demand and never shown before a child
  has tried: worked examples cut cognitive load and teach more than an answer
  alone, but they also invite overreliance and stop being read when they are
  always there. This appears only at the moment the answer was going to be
  given away regardless. `src/app/teaching/worked-step.ts` is DOM-free, and
  the tests read every printed step back as arithmetic rather than checking
  its wording.
  What is missing: facts whose method is just the answer again get no line,
  which is right, but it meant the youngest players (whose sums never cross
  ten) rarely saw one; since 2026-12-10 (questions run 35) groep 3's sums
  within 10 are counted in jumps of one, and only one more, one less and
  the facts known by their shape stay quiet. Money questions used to get
  none at all; they now carry their own, built where the question is (see
  Money, above).

### Keeping a child coming back

**SOUNDS A CHILD PICKS — DONE (2026-09-25).** Yobyn: "Please can you update
the sounds, make that the child can choose." The game had two MP3s (a right
answer and a wrong one) and an on/off switch. Now the sound button in the
header opens a panel over whatever screen the child is on, and a round in
progress is untouched underneath. It offers five sets and "no sound", and
tapping a set picks it and plays it, so choosing is listening.

- **The sounds are notes, not recordings** (`sound/sound-sets.ts`). They are
  made by the Web Audio API (`sound/sound-engine.ts`): Chimes (bells), Marimba
  (wood), Retro (8-bit), Bubbles (bloops) and Space (sweeps and echoes).
- **Five moments each:** a right answer, trying again, a key press, a star
  landing (each star a step higher: a third, then a fifth) and the end of a
  round. The end-of-round tune follows the stars, and plays after a round with
  no stars too, because the work is praised whatever.
- **Rules every set is tested against.** Trying again is never a buzzer: it
  is quieter than a right answer and falls in pitch. A key press is the
  quietest and shortest sound. Nothing adds up past half volume. Square waves
  appear only in Retro, and quietly. Every pitch is in a comfortable range.
- **Old settings are kept.** A child who had switched sound off with the old
  switch finds it still off; everyone else starts on Chimes. "No sound" also
  turns the haptics off, as the switch did.
- **Waking the audio.** Browsers only let a page make sound after a touch.
  The engine wakes the audio on any touch or key after the device has put it
  to sleep (a call, a locked screen), so a right answer is heard.
- **Lazy, and nothing large in the first load.** The engine, the sets and the
  picker are all fetched after the first screen or on first open. The two
  MP3s (110 kB) are gone.

IT PAID FOR ITSELF, with room to spare. The first load had 4.86 kB left, and
the eager side of this (the choice, the hooks, the header button) costs about
2 kB. It was paid for by moving 67 translation keys, about 10 kB of text in
three languages, out of the language service. Those words were used ONLY by
lazy screens: the grown-ups' page, the scrapbook, the progress screen and the
dressing-up screen. Each screen now keeps its own words in a `*-words.ts` file
in its lazy chunk and hands them to the language service when it opens
(`LanguageService.extend`). A test checks that none of them is in the first
load until its screen adds it, and that the first-load words cannot be
overwritten. **The first load went from 495.14 kB to 486.73 kB** with the
new feature in it: 13.27 kB of headroom now.

Tests: 1,466 unit tests. A mutation sweep of 19 mutants killed 18 at first.
The survivor was a real design flaw rather than a missing test: the engine
stopped listening for touches once awake, so audio put to sleep by the
device would stay asleep. It now keeps listening, and a test covers it.

- **The game remembers what happened now.** `/scrapbook` is a record, reached
  from the progress screen: the events a child was present for, the items
  they won, the day each arrived, their best round and the earliest one the
  history still holds. Newest first.
  WHAT WAS MISSING WAS NOT A PAGE, IT WAS THE DATA. Earned events were a list
  of bare ids and items were never recorded at all — only derived from the
  level a child happens to be at now, which can say WHAT they have and never
  WHEN they got it. So `events:<owner>` now carries a date and
  `keepsakes:<owner>` is new, written at the moment an item is won.
  THE DATES BEFORE TODAY ARE GONE AND THE BOOK SAYS SO. Anything earned
  before this reads as "A while ago" rather than being given an invented
  date, and those entries sort to the end. A made-up date in a book of what
  really happened is worse than an honest gap.
  IT IS NOT A SET TO COMPLETE. This one never counts items earned against
  items in all, and shows no count of what is left; since 2026-09-25 the
  progress screen does not either. Habgood and Ainsworth (Journal of the Learning Sciences,
  2011) found children learned more from a game whose reward WAS the subject,
  and spent seven times longer at it freely, than from one where the reward
  sat alongside the learning — so this records the maths that was done and
  what it won, rather than becoming a second game about collecting. The
  collecting literature that does exist is mostly about what keeps adults
  buying, and this project has already turned down the countdown version of
  that in `seasonal-events.ts`.
  THREE THINGS A BROWSER FOUND that the tests did not: the seasonal events
  had NO NAMES AT ALL — there was no `event-*` string anywhere, so every
  event entry rendered nameless; "You won this" was printed under the best
  round and the earliest round, neither of which is a thing you win; and the
  way out said "Back to Grade Selection" while going to the progress page.
  STILL OPEN: the book is 2.3 screenfuls in landscape and will grow as a
  child plays, so it will want the landscape treatment the other pages got.
  The earliest round it can show is the oldest of the twenty kept in history,
  not the first ever played — it is worded as "the earliest round in here"
  for that reason, but a child who has played more than twenty rounds has a
  first round the game cannot name.
- **Guest play is done end to end.** A child takes "Play without an account"
  on the login screen, plays full rounds, and after three of them the result
  screen offers an account below the celebration — once, and not again if it
  is waved away. Signing up moves their rounds and missed facts into the
  account and empties the guest slot. Progress is now filed per player
  (`roundHistory:guest`, `roundHistory:user:<name>`), so two children on one
  tablet no longer share a history. AND AN ACCOUNT NOW REALLY DOES FOLLOW A
  CHILD TO ANOTHER DEVICE — see the next bullet. The signup offer, which for
  sixteen runs was worded carefully not to promise that, now says it, and a
  test on the result screen holds both halves: that it says it, and that a
  finished round really is sent.
- **Levels exist, and the wardrobe hangs off them.** Rounds earn experience and
  experience earns levels, shown on the result screen as a badge, a bar and a
  "Level up!" on the round that crosses. A round always pays — ten for
  finishing plus two per correct answer — so a child who scores nothing still
  climbs, at a third of the pace of a perfect round. Levels cost one round's
  worth more each time, capped at eight rounds' worth so the ladder never
  becomes a grind. Experience is stored per player (`xp:<owner>`), not derived
  from history, which is capped at twenty rounds. The curve lives in
  `src/app/levels/level-curve.ts`, DOM-free and tested directly.
  WHAT THIS BULLET USED TO SAY — that a level up says "Level up!" and nothing
  else happens — stopped being true two runs later, when the wardrobe landed,
  and nobody came back to say so. Levels now hand over hats, glasses and
  shirts, and the result screen names what was won.
  What is genuinely missing: the product direction is explicit that a reward
  at every level only works if the levels take real practice, and the curve
  has never been checked against a real child's pace now that there is
  something to win. Level is shown on the result screen, on the progress
  screen and, as a price, in the chooser — but not in the header, which is
  still the obvious home for it.
- **The avatar, its wardrobe and its events all exist.** A child has a
  character they can make theirs from the first visit — skin tone, hair style,
  hair colour and eye colour — reached by tapping the character in the header,
  and it is drawn from SVG primitives with no image assets, so it stays sharp
  at any size. It is filed per player (`avatar:<owner>`) and carried into an
  account on signup like the rest of their progress.
  None of it is earned, and that is deliberate: research on children's avatars
  finds the act of customising is what builds identification with the
  character, and skin tone and hair are what children reach for to make one
  theirs. Nobody should have to climb a ladder to be allowed to look like
  themselves.
  Items are earned, and now exist: four hats and three pairs of glasses,
  unlocked at levels 2, 3, 4, 6, 8, 10 and 12 — something almost immediately,
  then further apart, because a reward at every turn stops reading as a
  reward. Locked ones are shown rather than hidden, dimmed with a padlock and
  the level they cost, and the chooser names the next one to climb for. A
  level up now says what it handed over. An item above the child's level comes
  off when the character is read, so a hand-edited store cannot wear a crown.
  The choices live in `src/app/avatar/avatar-model.ts`, DOM-free and tested;
  the drawing lives in the sprite `src/assets/avatar/parts.svg` (see "Art
  direction"), with a test that every hair style covers the crown of every
  face.
  The character now has shoulders and wears clothes: three shirts at levels 5,
  7 and 9, plus a plain one nobody has to earn — a bare chest is not a
  sensible default. It is drawn in two framings from one model rather than one
  stretched to cover both: the header draws a 44px portrait inside a circular
  clip, where a torso would be cropped away and would shrink the face to pay
  for itself, so clothes get a taller framing used on the chooser and its
  shirt swatches. A test holds the head to the same size in both.
  Seasonal events exist too, in `src/app/events/seasonal-events.ts`: three a
  year — winter, spring and autumn — each granting one item, in a different
  slot, to any child who finishes a round while it is on. Score does not come
  into it; being there is the whole requirement. Locked event items are shown
  with the month they return, never a countdown, and the chooser says plainly
  that nothing is ever gone for good.
  A DELIBERATE DEPARTURE from the product direction, which asks for items
  "obtainable no other way": research on children and time-limited rewards is
  consistent that a window closing forever is the FOMO pattern, tied to
  anxiety and urgency, and now treated by regulators as a consumer-protection
  problem rather than a design choice. The distinction that matters is the
  exit — a thing you can walk away from is entertainment, a thing that
  punishes you for walking away is not. So these events RECUR every year.
  An item is still only earned by being there while its event is on, which is
  what makes it special and a record of when a child played; but a child who
  was ill, on holiday, or not yet playing has lost nothing permanent. If the
  intent really is one-shot exclusivity, this is the decision to revisit.
  THE PAGE HAD NO FRONT DOOR, and that was worth more than anything on it.
  Yobyn asked for "an avatar page where you can change the way you look" — it
  had existed for several runs, which said plainly that the page was not the
  problem. Measured: on every screen, the ONLY route to it was
  `.welcome-icon`, a 45px circle in the header with an `aria-label` and NO
  VISIBLE TEXT AT ALL. Its border was `2px solid transparent` until `:hover`,
  and a phone has no hover. So on the devices this game is built for, the one
  route to the character never looked like a button — and the page was more
  discoverable to a child using a screen reader than to a child looking at it.
  Now: a named, drawn button on the grade screen (the screen a child starts
  on) and another on the result screen, plus a ring on the header circle that
  is there without hovering.
  THE RESULT SCREEN ONE CHANGES ITS WORDS. It already said "You unlocked the
  Cap" and then offered no way to go and wear it; on a round that handed
  something over the button reads "Put it on" and takes a visible border.
  The research CONFIRMS rather than contradicts here, and that is worth
  saying: Zhang et al. (CHI 2025, "Understanding Children's Avatar Making in
  Social Online Games") find children's avatar-making is driven by
  self-representation and identity exploration rather than collecting, and
  describe a "wardrobe effect" — children make several avatars but use one
  favourite consistently. That is an argument FOR what is already here (one
  character, identity free, items earned on top) and AGAINST adding avatar
  slots. It is also why the entrance is permanent rather than appearing only
  when something is unlocked: a trophy cabinet opens when you win something,
  but this is meant to be you.
  SKIN TONE ALONE WAS NOT REPRESENTATION, and the page behaved as if it were.
  Six skin tones, and then one face, one mouth, one eye shape and four hair
  shapes — short, long, curly and a bun — every one of which is the same
  hair. Work on inclusive avatars (Mack et al., CHI 2023, and the EGAL
  guidance drawn from it) is explicit that changing skin colour is not enough
  to represent people of colour, because the shapes of eyes, mouths,
  HAIRSTYLES and HAIR TEXTURES are key physical characteristics too. A child
  could tint the character their colour and still not find themselves in it.
  Zhang et al. (CHI 2025) separately record that children ask for more
  hairstyle options than games give them.
  So: nine hair styles, and the five added are the point — an afro, tight
  coils, braids, locs and a buzz. And four face shapes where there was a
  hard-coded circle: round, oval, square, heart.
  THE SCREENSHOT CAUGHT WHAT THE TEST DID NOT. The first square and heart
  faces passed a bounding-box test and were indistinguishable at 44px, because
  a bounding box cannot see a jaw. The shapes were redrawn with real
  silhouettes, and the test now samples the fill at the brow, the cheek and
  the chin and requires any two faces to differ across that profile. Two of
  the new hair styles also failed the crown sweep — which now runs over every
  face shape as well as every style, since a style that covers the round face
  can still leave the taller oval one bare.
  `round` is exactly the circle the face used to be, and a character saved
  before any of this has no `faceShape` at all, so it reads as round and looks
  identical to what its owner left.
  EVERYTHING THIS BULLET ONCE LISTED AS REMAINING IS DONE, and it took the
  audit to notice. Eye shape and mouth shape became choices, hair texture
  became its own axis, the long scroll became three sections, and the set of
  events a child has been present for became `/scrapbook` — all in later
  runs, none of which came back to strike the lines out here. Four paragraphs
  of "what remains" that a reader would have believed. See "the character,
  finished" below for what is actually left of it.
- **A child can see how far they have come.** "How far you have come", from
  the result screen, shows their character, the level they have climbed to,
  and four numbers: rounds finished, questions answered, answers right, and
  their best round. Plus the things they have earned. (Since 2026-09-25 the
  best round is shown as its stars, not a percentage, and the things earned
  are no longer counted against everything there is to earn — see "HOW FAR
  YOU HAVE COME, REDRAWN" under Art direction.)
  Every one of those only ever goes up, and that is the design rather than an
  accident. Research on children and progress feedback is clear that recent
  poor results pile up into a performance loop — a discouraging place with
  lasting effects — where a child stops being able to see that their learning
  is building at all. A line of scores over time is exactly that pile, and on
  a bad week it would tell a child they are getting worse at something they
  are in fact practising more of. So a child sees effort, never a trend, and
  a test asserts no chart is drawn.
  The counts are stored rather than derived (`totals:<owner>`), because
  history keeps only twenty rounds and a child who played fifty should not be
  told they played twenty.
- **No badges or milestones** beyond the three stars of a single round and
  the wardrobe.
- **There is a grown-ups' screen now.** "For grown-ups", reached from a plain
  text link below the ten grade cards, holds everything the child's own
  progress screen deliberately leaves out: the honest round-by-round line with
  the dips in it and a labelled scale, overall accuracy, and the facts being
  missed.

  THE DOOR IS NOT ARITHMETIC. Every parental-gate convention reaches for a
  small multiplication, and in a maths game that turns a locked door into a
  test a child can fail at the exact skill the product exists to make feel
  survivable. The gate asks the adult to read a four-digit number written out
  in words and type it in digits — reading fluency and place value, not
  calculation — and it fails soft: a wrong answer never says "wrong", it
  quietly hands over a different number. `src/app/adults/number-words.ts`
  writes every number from 0 to 9999 in English, Dutch and Spanish (the Dutch
  trema on the "en" seam included), swept in the tests for uniqueness and for
  never printing a digit.

  WHAT IS BEHIND THE DOOR IS A PLAN, NOT A REPORT CARD, and that is the
  research rather than a preference. Maloney et al. (Psychological Science,
  2015) followed first and second graders for a school year: children of
  maths-anxious parents learned significantly less maths and ended the year
  more anxious — but only where those parents reported helping with maths
  homework often. Where anxious parents helped less, there was no effect at
  all, and the parents' own maths knowledge never mattered. Wu et al. (Child
  Development, 2022) adds that parents are least constructively involved
  exactly when a child is struggling. So the harm travels through anxious,
  improvised helping, and a dashboard that hands an adult a list of
  weaknesses and an implied "go and help" recruits precisely the wrong
  parents into precisely the damaging activity. The protective factor in the
  follow-up work is structure.
  Hence: at most three facts, so the ask ends; each one already worked out
  using the game's own `workedStep`, so nobody has to invent an explanation
  on the spot in front of their child; and a short note saying to keep it
  short, stop while it is going well, and that sounding relaxed about maths
  matters more than being good at it. `src/app/adults/practice-plan.ts` is
  DOM-free and tested, including that it never hands back more than three.

  What remains: the way in is a plain link, which is discreet but not private
  — a determined older sibling passes the gate. (It is no longer 2400px down a
  390px phone: the grade screen is 1267px in total now, so the link sits
  within the second screenful.)
  THE PAST TENSE EXISTS NOW. "What stuck" lists the facts learned in the last
  seven days, with the same wording and the same answers as the three to
  practise. `src/app/teaching/learned.ts` is DOM-free and `learned:<owner>`
  holds it; the record is written at the exact moment `afterReview` returns
  nothing, which is the moment a fact leaves the queue and used to be the
  moment the only trace of it disappeared.
  WHY IT BELONGS ON THIS SCREEN rather than being a nice extra: the whole
  design rests on an adult keeping to a small, bounded, scripted activity
  instead of improvising, because Maloney et al. (Psychological Science,
  2015) found the harm travelling through anxious, frequent, unstructured
  helping. A plan whose results you never see is a plan you stop doing, and
  the thing that would decay is precisely the structure. There is a 2022
  Early Childhood Research Quarterly paper on parent practice WITH FEEDBACK
  being the instructional strategy that actually moves parent behaviour
  (10.1016/j.ecresq.2022.09.010), but its abstract was not readable from
  here — it is named rather than leaned on.
  IT IS NOT A SCORE, A STREAK OR A TARGET, and a test asserts all three: no
  percentage, no chart, no goal. It is a short list that empties itself as
  the days age out, and a quiet week says so plainly — "nothing has finished
  this week yet", with the reason — rather than showing a zero.
  A fact learned, missed and learned again counts ONCE, with the later day;
  two entries would read as two different facts and overstate a week.
  STILL OPEN: the window is a fixed seven days and nothing compares one week
  to the next, deliberately — a comparison is the first step to a target.
  And there is no teacher shape at all: one child per device, no class, no
  export.

### Platform
- **Every screen is fetched as the child gets to it (2026-10-06).** Yobyn:
  "There must be a smarter way to load in the content as the user
  navigates, so we can reduce the initial content and make room for more
  improvements." The first load is now only the frame round the screens:
  header, language picker, the character and the starry field. Every
  screen is its own chunk. The way to play (title, grade, difficulty, the
  round, its result) is PRELOADED: the screen being opened is fetched
  first, the rest in the background once it is up, so moving on is as quick
  as before and works offline; the between-rounds screens (dressing up,
  progress, scrapbook, grown-ups) wait until they are opened. Each screen
  brings its own words (login-words, select-words, play-words, item-words),
  handed to the language service first thing as it is built. First load
  396.4 -> 352.3 kB; our own code in it about 101 -> 60 kB (measured from
  the production source map, scratchpad smap.js). The words left in the
  first load are 25, about 3 kB for all three languages: fetching only the
  chosen language would save about 2 kB for an extra wait before the first
  screen, so it does not. On the way it fixed switching language on the
  grade and difficulty screens: the cards kept the language they were
  built in ("Groep 3" under "Select Grade"); each language's cards are
  built when first shown now.
  NEXT, if more room is needed: the progress store (services/progress.service.ts
  with round-state, result-state, learned and review-schedule, about 13 kB)
  is still in the first load, because the sign-in, character and sync
  services all write through it; splitting it is real work on saved
  progress, not a quick move. Past that the floor is Angular 12 itself
  (about 248 kB of the 308 kB main file): a framework upgrade is the next
  big saving, and is its own piece of work.
  Mutation sweep: 20 mutants, 20 killed: a preload mark taken off the
  title, grade or difficulty route, the guard taken off, a preloader that
  fetches everything, any one of the twelve screens not handing over its
  words, and cards built once for every language.
- **The header fits a phone now.** It used to be 598px across at 390px wide,
  so every screen scrolled sideways. On phones the language buttons show the
  flag alone with the name moved to the accessible label, the controls row
  wraps, and the strapline is dropped: 154px of header at 360, 375 and 390px,
  no overflow and every control still at least 44px in both directions — the
  label shrinks, the target does not. Re-swept 2026-09-23 across eleven
  widths from 320px to 1180px and seven screens: no horizontal overflow
  anywhere, and nothing tappable under 44px at 360px wide. The range this
  file claimed (360 to 1112) was narrower than what actually holds.
  The question screen has now been measured too, and it was spilling 17px off
  each side of a 390px phone: the card was 100% wide with 2rem of padding
  added on top of that. It is border-box now and fits.
  The grade screen has now been measured and fixed. It was ONE card per row
  at 390px — the container's 2rem padding plus the grid's own 1rem left 294px,
  which is not enough for two 150px tracks — so ten cards ran 183px each and
  the page was 2522px, three screenfuls, with "For grown-ups" 2414px down.
  Two columns of compact cards, with the description hidden on phones because
  it only says the heading again in more words, brings that to 128px a card
  and a 1073px page. The card's accessible label still carries the full name.
  Re-measured 2026-09-23 with six rounds of history behind it, the grade
  screen is 1267px — 1.5 screenfuls. The difference is the "Carry on at
  Grade 3" button and its heading, which a child who has never played does
  not see: the 1073px figure was measured on an empty slate and is the
  first-visit number, not the usual one.
  The screen now carries up to three offers above the cards — an unfinished
  round, an unseen result, and the grade last played — and each costs about
  77px: 1344px (1.59 screenfuls) in portrait and 683px (1.75) in landscape
  with the result offer showing. None of them is permanent; each appears only
  when there is something behind it, and a first visit still sees none.
  MORE TO THE POINT, A CHILD WHO HAS PLAYED BEFORE NO LONGER CHOOSES AT ALL.
  The result screen deliberately clears the stored grade to force a fresh
  selection, so every single round began with ten cards. Guidance on
  children's interfaces lands on three to five options a screen, and this was
  ten before a child could do anything. So the last grade played — read from
  history rather than storage, because storage is what gets cleared — is
  offered as one button at the top: "Carry on at Grade 3". The full list
  stays directly below it, because this offers and does not decide.
  Also fixed while measuring: the header's sign-in button was 43px tall, one
  pixel under the minimum this project holds itself to.
- **A round now survives the real world.** It used to hold everything in
  memory alone: a phone call, a locked screen or a backgrounded tab lost it,
  and on a phone that is not an edge case. The obvious fix is a save on
  `unload`, and it would have run on every platform except this one — per
  the page lifecycle documentation `unload` never fires on Safari, mobile or
  desktop, `beforeunload` only fires on desktop navigations, and none of
  them run when the OS closes a page while the browser is not running. So
  the round is saved on `visibilitychange` to hidden (the last reliable
  signal), on `pagehide`, and after every answer.
  It is OFFERED BACK RATHER THAN RESTORED, at both doors a child can come
  back through: the question screen itself, when the OS reloaded the tab
  underneath them, and the grade screen, when the app was closed and
  reopened. Restoring silently hands a child a mystery; starting fresh
  silently loses their work. Four hours is the window — long enough for a
  meal, a school run or a flat battery, short enough that a round whose
  question they no longer remember is not put back in front of them.
  Grounded in the disengagement research (Poeller et al., CHI PLAY / CHI):
  children struggle to leave a session they have not reached CLOSURE in, and
  a round torn away at question six has none at all.
  COINS ALREADY PUT DOWN COME BACK TOO. A child four coins into making an
  amount gets those four coins back, not an empty purse. That took two fixes
  in the same parser, and both were found by a test rather than by reading:
  `parseRound` rebuilds its object field by field and silently dropped
  `picked`, and one level down `readMoney` did the same to the question's
  TRAY — which is worse, because a picking question read back without its
  tray returns as a box to type a number into, for a question whose answer is
  a handful of coins. Anything a store hands back is still distrusted: coins
  that are not positive whole numbers are dropped, the list is capped, and a
  tray that is present but broken voids the whole question rather than
  showing an empty one.
  THE END OF A ROUND SURVIVES NOW TOO, which is what this file had been
  calling "a round interrupted after the tenth answer is not offered back".
  `src/app/result/result-state.ts` is DOM-free and `result:<owner>` holds it.
  WHAT WAS BEING LOST WAS NOT PROGRESS, IT WAS ACKNOWLEDGEMENT, and that
  distinction is the research rather than a turn of phrase. Everything a
  finished round earned was already safe — the round went into history, the
  experience was added, a level's items and an event's item were recorded —
  and if the phone took the screen away between the last answer and the
  result, none of it was ever SHOWN. Poeller et al. (Proceedings of the ACM
  on Human-Computer Interaction / CHI PLAY 2024, "Disengagement From Games",
  peer-reviewed) find that satisfying exits happen at STRUCTURAL ENDPOINTS —
  a level completed, a round finished — and that the exits players describe
  as bad are the ones where effort went UNACKNOWLEDGED; avoidance of progress
  loss was the strongest single facilitator of a good exit in their survey.
  A finished round whose result was never seen is exactly that bad case.
  IT IS PAID FOR ONCE, and that is the whole engineering risk of it. What is
  stored is what to SAY, never what to give: showing the result again reads
  the history, the experience, the level's items and the event, and writes
  none of them. A test asserts every one of those is unchanged after a second
  showing, and removing the branch that separates the two paths fails six.
  IT IS OFFERED ONLY IF IT WAS NEVER SEEN. Once a child has read their
  result, putting it back in front of them is not closure, it is a repeat —
  so the grade screen's offer disappears the moment the screen has been
  opened, or the moment the child picks a grade. The result itself stays
  readable at `/result` for four hours, the same window a round is offered
  back for.
  THE ACCOUNT OFFER IS SUPPRESSED on a result being shown again. It belongs
  to the moment a round is finished; an hour later, on a screen a child is
  seeing because something interrupted them, it is an ambush.
  A BUG THIS UNCOVERED, and it had been there the whole time: a bare visit to
  `/result` — a reload with nothing in memory — rendered `NaN%` AND recorded
  a round with no questions in it, which inflated "rounds finished" on the
  progress screen. That screen's numbers only ever go up by design; one of
  them was going up for rounds nobody played. The screen now leaves for the
  grade cards instead.
  STILL OPEN: an interrupted round is not carried into an account at signup —
  it is deliberately let go, on the grounds that the child is in the middle of
  it right now under whichever name.
- **The character is FEATURE-complete, and the page that makes it is
  navigable — but it does not look good, and "finished" was the wrong
  word (struck 2026-09-23; see Art direction).** Every option below
  exists and works; the art they are drawn with does not hold up, and the
  hair does not sit on the head at all. Read the Art direction section
  before touching any of it.
  The inclusive-avatar work (Mack et al., CHI 2023) names four physical
  characteristics that skin tone cannot stand in for; two were done and two
  were not. EYE SHAPE was one pair of circles on every child and MOUTH SHAPE
  one curve. Both are choices now, four of each, and `round` and `smile` are
  exactly what was drawn before, so nobody's saved character moved.
  HAIR TEXTURE IS ITS OWN AXIS NOW, which means long coily hair exists — it
  could not before, because texture was bundled into the style and the only
  coily options were short ones. The obvious design was a silhouette per
  style per texture: twenty-seven hand-drawn shapes, and incoherent anyway,
  because five of the nine styles (afro, coils, braids, locs, curly) ARE a
  texture and a texture control over them asks the same question twice.
  Instead the texture is a rim along the hair's own outline — a dash pattern
  in a lighter tint of the hair colour, so it composes with every style at
  the cost of no new paths. Smooth draws no rim at all.
  THE PAGE IS THREE SECTIONS: your face, your hair, things to wear, in that
  order. It was eight rows in one column — 1862px at 390px wide, 2.2
  screenfuls, 3.7 in landscape, the longest screen in the game — and every
  row was equally present and none of them findable. Fu et al. (2025,
  preprint: 48 children aged 8-13, interviews and observed play) put
  SELF-REPRESENTATION first among four reasons children make avatars, so the
  parts that make a face look like a particular child do not belong at the
  bottom of a scroll. After: 1.4-1.6 screenfuls in portrait (re-measured
  2026-09-23 at 1.57), and 1.43 on a tablet — this file said 1.0 there, which
  was either measured on a different tablet size or written from hope. The
  avatar page is the longest screen in the game on every viewport measured.
  Everything earned is in the third section and nothing earned is anywhere
  else, so two of the three can be opened without ever meeting a lock — a
  test pins that, along with "every part of the character is in exactly one
  section", which is the failure this splits into.
  STILL OPEN: the page is 2.3-2.9 screenfuls with the phone on its side, so
  the sections helped but did not finish the job there; the swatch rows are
  what is left to lay out. The texture rim reads as beads or coils at the
  edge of the hair rather than through it, which is a stylisation rather
  than a likeness, and a child with fine wavy hair will not find it exactly.
- **A new version waits to be let in.** The service worker used to call
  `skipWaiting()` the moment it installed and `clients.claim()` the moment it
  activated, so a deploy landing mid-round took over the page without a word:
  the running app and the cache it fetched from came from two different
  builds. The documented pattern (Workbox, "Handling service worker updates",
  Chrome for Developers) is the opposite — do not skip waiting, tell the
  person, and take over only on their say-so — and that is what happens now.
  THE PROMPT WAS DEAD CODE WITHOUT A BUILD STEP, which is the part that had to
  come first. A browser decides whether a worker changed by comparing the
  bytes of the script, and `src/service-worker.js` is copied into the build
  verbatim: identical on every deploy. `registration.waiting` therefore never
  appeared and there was nothing to detect. `scripts/stamp-service-worker.js`
  stamps a hash of the built `index.html` into it after `ng build`, so the
  worker changes when and only when the app does — a comment-only source edit
  that minifies away correctly produces no update at all. It also fixes a
  second thing: `CACHE_VERSION` was the literal `math-game-v1` forever, so
  `activate` never had an old cache to clear.
  WHEN A CHILD MAY BE TOLD is this game's own decision, and the answer is
  never while a question is on screen. A round survives a reload now, but a
  reload mid-round lands them on the resume card, so accepting there would
  swap one interruption for two. It is offered on the grade and result
  screens and nowhere else. A "later" is remembered against that exact
  version; a newer one asks again, because that is a different question.
  FOUR BUGS THIS FOUND, none of them visible to a unit test — all four came
  from running two real builds against a real service worker:
  `main.ts` registered a SECOND `PwaService` with `new`, so the instance the
  app shell asked about updates never learned anything; `clients.claim()` on
  a first install fired `controllerchange` and reloaded the game the first
  time a child ever opened it; the route stayed `/` for the whole session
  because the initial navigation completes before `ngOnInit` subscribes to
  the router; and the version reply arrives on a `MessagePort`, whose
  `onmessage` zone.js does not patch, so the state was right and the screen
  never re-rendered.
  STILL OPEN: the update is only noticed when the browser re-checks the
  worker — on navigation, or roughly daily — so a child who never closes the
  tab may not be told for a while. Nothing polls for it, deliberately: a
  background check every few minutes to tell a child about a deploy is a lot
  of machinery for very little.
- **Offline is shell-only.** The app works offline because everything it needs
  is static, but login needs the backend, so an offline child cannot sign in.
- **It fits a phone on its side now, and a large tablet.** It was portrait-
  tuned only, and the measurements were bad: at 844x390 the question screen
  ran to 1072px of page — 2.7 screenfuls — with THE KEYPAD KEYS, Check Answer
  and Back all below the fold. A child holding the phone sideways could not
  see the thing they answer with. The grade screen was 3.8 screenfuls, the
  login screen put its own sign-in button off the bottom, and the result
  screen hid all three ways onward.
  THE RULE IS "SHORT", NOT "LANDSCAPE", and that distinction is the whole
  design. A tablet on its side is landscape with 820px of height to stack in;
  a phone on its side is landscape with 390. `(orientation: landscape)`
  cannot tell them apart and they want opposite layouts. So
  `src/app/layout/screen-fit.ts` decides between `stack`, `short` and `wide`
  from the size, `LayoutService` publishes it as `data-fit` on the document,
  and `src/fit.css` holds every rule that keys off it — one file, so the
  landscape layout can be read in one place instead of reconstructed from
  eight stylesheets.
  IT IS AN ATTRIBUTE RATHER THAN A MEDIA QUERY FOR A SECOND REASON: karma
  opens one window and cannot resize it, so a layout written only in media
  queries cannot be tested at all. Setting the attribute is what lets a test
  assert that the keypad really does move beside the sum.
  After: question 1.3 screenfuls (was 2.7) with the keypad reachable, grade
  1.6 (3.8), progress 1.6 (2.1), difficulty 1.1 (1.5), result 1.9 (3.0). On a
  tablet in landscape the question screen went from 1.3 screenfuls with the
  Check button below the fold to 1.2 with nothing below it.
  The header was the worst single offender: its compact layout was keyed on
  `max-width: 600px`, and a phone in landscape is 844 WIDE — so the smallest
  screen the game ever sees got the tablet header, strapline and all, for
  about 150 of its 390 pixels.
  A PICKING QUESTION HAS NO KEYPAD, so the 168px column held open for one
  would have been an empty gutter beside a single narrow column. The card
  drops to one column for that shape and the PICKER splits itself instead:
  the purse on the left, the tray on the right, which is the pair a child
  looks between. The coins are never shrunk to fit — 56px is above the 44px
  floor and a coin a child taps is the last thing to compress.
  RE-MEASURED 2026-09-23, and these held: question 1.24 screenfuls in
  landscape (claimed 1.3), grade 1.55 (1.6), difficulty 1.08 (1.1), login
  1.58 (1.6), scrapbook 2.27 (2.3). The picking question measures 1.22 in
  portrait and 1.44 in landscape, where "Check Answer" falls just below the
  fold. Progress came out at 1.67 against a
  claimed 1.6, which is the seeded history rather than drift. The result
  screen was not re-measured — reaching it means finishing a round — so its
  1.9 is the one landscape number here still taken on trust.
  STILL OUTSTANDING: the result screen is 1.9 (the login screen, 1.6 here,
  is 1.04 since the title screen of 2026-09-24); the avatar
  page is 3.7, and that is the page's shape rather than the layout's — see
  "the character, finished", which is where the sectioning belongs. The
  question screen's own Back link is the one control still below the fold in
  landscape, which is the right one to lose if any must be.
- **Safe areas are asked for now.** `viewport-fit=cover` is in the viewport
  meta, which is what makes `env(safe-area-inset-*)` mean anything at all —
  measured before the change, `env(safe-area-inset-top, 99px)` came back as
  `0px` rather than the fallback, so any safe-area CSS would have been dead
  code that looked alive. The insets are applied once on the body (sides and
  bottom) and on the header (top), rather than per screen.
  NOT VERIFIED ON REAL HARDWARE: a headless browser reports zero insets, so
  what is proved here is that the values are asked for and applied, not that
  they look right on a notched phone.
- **Pinch zoom works again.** The viewport meta carried
  `maximum-scale=1.0, user-scalable=no`, which fails WCAG 1.4.4 and takes
  away the one thing a low-vision player has. The usual reason to add it is
  iOS zooming when an input under 16px is focused; every input here is
  already 1rem, so there was nothing being protected. A test pins the
  viewport string against both flags coming back.
  `index.html` IS PINNED NOW. The constant was asserted and no test read the
  file, so the two could drift silently — this file said so for three runs and
  no run closed it. `scripts/index-html.test.js` reads the real file, checks
  the meta tag against `VIEWPORT_CONTENT`, and fails on `user-scalable`,
  `maximum-scale` or a second viewport tag appearing. It runs in CI with the
  other script tests and needs no browser.

### Reach
- **Three languages, all reachable and remembered** (English, Dutch, Spanish).
- **Only the UI is translated.** Names, encouragement and money wording are
  translated; nothing adapts currency or number formatting per locale, and
  there is no right-to-left support if a language ever needs it.

### Code health
- **Accounts survive a restart now.** `server/store.js` keeps them in one JSON
  file and the routes read and write through it.
  NOT THE MONGOOSE MODEL that has been sitting unwired in `models/User.js`,
  and that is the decision rather than a shortcut. The server holds a
  username, a password hash and an optional email — every scrap of a child's
  actual progress is in their own browser and none of it is sent there.
  Standing up a database server to keep three fields per account means nobody
  can run the game without also running Mongo, which is a large part of why
  the README could never say how to start it. If this ever has to scale past
  one process, that is the moment to reach for it, and the model is still
  there.
  THE FAILURE THAT DESIGN HAS IS NOT SIZE, IT IS DURABILITY: a process that
  dies part way through rewriting the file leaves it truncated, and truncated
  here means every account is gone — the exact problem this was meant to fix.
  So a save writes a temporary file, fsyncs it, and renames it over the real
  one; rename is atomic on POSIX, so a reader sees the whole old file or the
  whole new one and never half of either. A test replaces `fs.renameSync`
  with a throw and asserts the file on disk is untouched.
  A corrupt file throws on startup rather than quietly starting empty, which
  would hand the next child to register somebody else's username and silently
  drop the rest. Ids are never reused, so a stale token cannot start pointing
  at a different person.
  Registering and signing in also validate their input now: `bcrypt` throws on
  `undefined`, which turned a missing field into a 500 with a stack trace in
  the body.
  THE SERVER IS IN CI — 39 tests with `node --test`, which
  needs no dependencies. It was never covered, which is how an unwired
  database model and a `const users = []` sat in it unnoticed.
  `server/data/` is gitignored and must stay that way.
  The account now survives a restart, which is what "an account that cannot
  be logged back into is a promise half kept" actually asked for.
- **PROGRESS FOLLOWS A CHILD BETWEEN DEVICES NOW** (2026-09-23). For sixteen
  runs this was the one thing an account was for and the one thing it did not
  do. `server/progress-store.js` and three routes on `server/server.js` do it.

  **The considered answer this was waiting on is the work, and it is a short
  list rather than a long one.** KEPT: the last twenty rounds, experience,
  lifetime totals, events the child was here for, the things they won, and
  their character — what a child would notice missing on a new phone. NEVER
  KEPT: `missedFacts`, `learned`, the round in play and the last result. The
  practice queue rebuilds itself from a few days' play, and "what this child
  is bad at" is the most sensitive thing this game knows; a child getting 8+7
  wrong is not knowingly engaging a server. That line is the ICO Age
  Appropriate Design Code's standard 8, quoted in the file it governs. A guest
  syncs nothing at all. Retention is the account's lifetime. Deleting is a
  button on the grown-ups' screen, not a support request, and it removes the
  server's copy only — what is on the device is the child's.

  **The rule that makes it safe is that the device is the authority.** The
  client merges and puts the result; the server never merges. A pull fills
  gaps and takes the higher of numbers that only rise, so it can add but never
  take away. The subtle part, which would have quietly doubled every child's
  experience: this is NOT the guest-adoption merge. Adopting a guest SUMS xp
  and totals, because that is two identities' separate earnings being
  combined. Two devices are two copies of ONE identity, so summing counts the
  same round twice, and again on every sync — here numbers take the maximum.
  Rounds are deduplicated by their timestamp for the same reason; without it
  ten syncs mean ten copies of every round and the real history falls off the
  end of the twenty-round cap. Both of those have a test that fails if the
  rule is changed back.

  **The account id comes from the token and never from the request**, so
  asking for another child's progress is not something the API can express.
  There is a test per verb for that, and they were written twice: the first
  pair passed against a server that happily read `?userId=` off the query
  string, because the test named the other child by username and the store
  keys by numeric id. Real account ids are small numbers and trivial to guess.

  **It costs 6.84 kB of the initial bundle** — measured, by building
  `origin/main` in a worktree and comparing: 486.50 kB before, 493.34 kB
  after, against a 460 kB warning and a 500 kB ERROR budget. That leaves
  6.66 kB. The next run that adds anything to the eager path breaks the
  build, and that is the budget working as intended rather than a problem
  with it — so the next feature of any size has to start by moving something
  off the initial bundle, not by raising the ceiling.
  (Superseded 2026-09-23: the theme run spent 1.61 kB of it; 5.05 kB is left.
  See Art direction.)

  Verified in two real browsers against a real server: device A pushes, a
  brand-new device B signs in and has the rounds, level, keepsake and
  character, B earns more and A picks it up without losing its own missed
  facts, and deleting empties the server while the device keeps everything.
  That run also caught something no unit test had: an avatar arriving from the
  server goes through the same level gate as one chosen here, so a hand-edited
  store is not a way to arrive wearing a crown.
- **No lint setup.** Angular 12 dropped the default; nothing enforces style.
- **`server/node_modules` is committed** — 1,888 files of dependencies in
  version control. It is why the server's CI step skips installing: a fresh
  checkout already has them, and everything the server actually requires
  (express, cors, body-parser, jose, bcryptjs, nodemailer, dotenv) loads from
  it on Linux. It said `jsonwebtoken` here until the audit; the server has
  used `jose` since before that line was written.
  MONGOOSE DOES NOT. It was committed from a case-insensitive filesystem, so
  `lib/collection.js` asks for `./connectionstate` while the file on disk is
  `connectionState.js`, and `require('mongoose')` throws on any Linux
  checkout. Nothing requires it, so nothing notices — but it is a second
  reason the unwired model was never going to be a five-minute job.
  Untracking the directory is a large, mechanical diff that deserves a run of
  its own rather than riding along with a behaviour change.
- **`body-parser` is required but not declared** in `server/package.json`; it
  resolves transitively through express today and would stop the moment that
  changed.
- **The keypad is its own component now** (`src/app/keypad/`), which was the
  fix for `question.component.css` sitting 280 bytes under the 6 kB
  per-component ERROR budget — the next thing added to that screen would have
  failed the build rather than warned. 5.72 kB → 4.81 kB, and the keypad's
  own stylesheet is 1.3 kB.
  THE STYLES HAD TO TRAVEL WITH THE MARKUP, and that is the trap in this
  refactor rather than an implementation detail. Angular's default emulated
  view encapsulation scopes a component's CSS to its own template by
  rewriting the selectors with a generated attribute, so any `.keypad` rule
  left behind in the question screen's stylesheet would simply have stopped
  matching. The version of this change that moves the HTML and not the CSS
  compiles, passes a shallow test, and is broken the moment anyone opens it
  on a phone. A test now reads the computed style of a real key.
  The answer-box rules came out too, into `src/app/keypad/answer-entry.ts`:
  what a key does to what is typed is a pure string transform, and it was
  tangled up with the field it edited, so the only way to test "does the
  minus toggle" was to build the whole quiz screen. It is swept now — every
  key from every state of the box — and holds three invariants the old code
  only implied: never more than six digits, never a minus anywhere but the
  front, and always undoable back to empty.
  THE SAME TRAP CAUGHT THE SAME WAY AGAIN, and the precedent held: the
  coin-picking UI's rules took `question.component.css` to 5.23 kB, over its
  warning and heading for the 6 kB error. It became
  `src/app/money/coin-picker.component.*` instead, exactly as the keypad did,
  and the screen's stylesheet went back to 4.91 kB. The rule this file has
  been repeating is worth stating plainly: when the question screen grows a
  new piece of furniture, the furniture becomes a component.
  What remains, re-measured 2026-09-23: `question.component.css` is 4.91 kB,
  over the 4 kB WARNING budget and 1.09 kB under the 6 kB error. The progress
  bar and the score display are the next candidates if it creeps back up.
  `result.component.css` has quietly joined it at 4.29 kB, which this file
  never recorded.
  THE `initial` BUDGET IS MET NOW, and getting there meant finally looking at
  what was in the bundle. It had been over for many runs, printed on every
  build, and written down by none until the audit; it reached 569.28 kB.
  569.28 kB → 484.22 kB (2026-09-23), in two moves.
  FIRST, `@angular/animations` WAS 65 kB OF THE BUNDLE — 12.3% — and it
  bought two entrance effects: a fade-and-slide on the feedback line and a
  fade-and-scale on the Check button. The feedback one was bound with
  `:enter`/`:leave` on an element that has no `*ngIf`, so it ran ONCE on
  first render and never again. Both are four lines of CSS keyframes in
  `src/styles.css`, and dropping `BrowserAnimationsModule` took 72 kB off the
  first load on its own. The one thing Angular's animations did for free was
  respect `prefers-reduced-motion`; in CSS that has to be asked for, and it
  is, and a browser check confirms the rules really do turn off.
  SECOND, THE SCREENS THAT ARE NOT THE GAME ARE FETCHED WHEN THEY ARE OPENED.
  `/register`, `/avatar`, `/progress`, `/scrapbook` and `/grown-ups` are
  lazy routes with their own modules; sign in, grade, difficulty, question
  and result stay in the first load, because a child who is playing must
  never wait for a network fetch between one question and the next. That
  moved another 43 kB into five chunks, and a browser confirms the game loop
  fetches none of them while the five screens each fetch exactly one.
  THE HONEST NUMBER IS THE COMPRESSED ONE. Angular's budget counts raw bytes;
  what a child on a slow connection waits for is the transfer. Initial
  JavaScript went from 158.3 kB to 140.0 kB gzipped. The commonly cited
  mobile guidance (web.dev / Addy Osmani, platform documentation rather than
  a study) is under ~170 kB compressed for interactive-in-five-seconds on
  slow 3G; this was 12 kB inside that and is now 30 kB inside it.
  THE BUDGET WAS TIGHTENED RATHER THAN LEFT SLACK: the `initial` error was
  1 MB, which nothing was ever going to hit, so it now stops the build at
  500 kB — the line this app had already crossed — with a warning at 460 kB
  that still fires today and is meant to. Lowering a budget is the opposite
  of the rule this file keeps repeating about never raising one.
  THE TRANSLATION TABLE WAS MEASURED AND DELIBERATELY LEFT ALONE (2026-09-23).
  `src/app/services/language.service.ts` is 22.2 kB and holds every string in
  English, Dutch AND Spanish, which looks like the obvious next lever. It is
  not. Compressed — the number a child on a slow connection actually waits
  for — the two unread languages come to 4.9 kB: the three blocks together
  gzip to 7.8 kB and English alone to 3.0 kB, because they share keys and
  structure and compress against each other.
  AND THE GAME WORKS OFFLINE, which is what settles it. A lazily fetched
  locale would have to be precached by the service worker for a Dutch or
  Spanish child to keep playing on a train — so the bytes would be
  downloaded anyway and only the parse cost would move. The cost of the
  change is a `translate()` that is no longer synchronous, or a bootstrap
  that waits on a second request, and a flash of missing text for exactly
  the children who are not reading the default language.
  3.5% of the first load, against a new offline hazard for two thirds of the
  languages. If this is ever revisited it should be because the app has many
  more languages, not because 22.2 kB looks large in a source file.
- **A console error on a page whose service worker is unregistered and
  reloaded underneath it**: `Cannot read properties of undefined (reading
  'skin')`, from the character in the header. Seen 2026-09-23 while measuring
  the bundle, and CONFIRMED PRE-EXISTING by running the same probe against
  `origin/main`, which produces it identically. It does not reproduce on a
  cold load or on direct navigation to any of the nine screens, so it is
  written down rather than guessed at: something renders the header with no
  avatar while the worker is being swapped, and `[avatar]="avatar"` passes
  `undefined` over the component's own default.
- **Dead code**, all four confirmed still dead on 2026-09-23: `src/app/app/`
  (a leftover scaffold — `AppModule` imports `./app.component`, not this one),
  `src/app/types/translation-keys.ts` (a second `TranslationKeys` union that
  nothing imports), and `profile-creation` + `pokemon.service`, which no route
  reaches and which `AppModule` does not declare.
  NONE OF IT IS IN THE BUNDLE — checked 2026-09-23 by searching the
  production build for `pokemon`, `PokemonService` and `profile-creation`:
  zero hits. Nothing imports it, so webpack drops it. Deleting it is worth
  doing for clarity and saves exactly zero bytes; an earlier version of this
  file suggested it as a way to pay for art, which was wrong.
  `profile-creation` was listed as a headline FEATURE in the README until this
  run — "allow children to create their own profiles" — for a component no
  child can reach. Dead code is cheap; dead code a document promises is not.
- **Coverage is 91.8% of statements** (85.5% of branches, 91.6% of lines),
  re-measured 2026-09-23. It was recorded here as "~50%" for sixteen runs,
  which is what a number written once and never re-read is worth.
  The thin files are real, though, and they are the two this file has always
  named: `register.component.ts` at 14.3% and `login.component.ts` at 36%.
  The language selector, the third name on that list, is now above 96% and
  should come off it.
- **The README is rewritten, and what it used to say is the point.** This
  file recorded it as having "no run instructions". It had them. They told a
  new contributor to install MongoDB, listed it as a prerequisite, and gave
  `MONGODB_URI` as an environment variable to set — for a server that has
  kept its accounts in a JSON file since the store landed, and whose vendored
  `mongoose` cannot even be required on Linux. It also offered `npm run e2e`,
  which is not a script in this project, and `npm run dev` for the server,
  which needs a `nodemon` that is not installed.
  Wrong instructions are worse than missing ones: missing instructions make
  somebody ask, and wrong ones make them spend an afternoon installing a
  database the game has no use for.
  Every build and test script now carries
  `NODE_OPTIONS=--openssl-legacy-provider` itself, as `start` already did, so
  the flag is no longer something a reader has to know. What remains: the
  README describes the game rather than the code's shape, and there is still
  no contributing note about where a change belongs.

## What the audit found (2026-09-23)

Sixteen runs had written into this file. None had ever read it back. This run
checked every claim against the code and re-measured every number in it, and
the result is worth recording, because the failure is structural rather than
careless: each run corrected the part of the file it was working on and left
the rest exactly as it found it, including the paragraphs its own change had
just made false.

**A test had already broken the build, and the clock did it.** The suite was
red on `main` at the start of this run, on a commit nobody had touched since
it went green. A test in `adults.component.spec.ts` recorded two facts as
missed on `new Date(2026, 8, 22)` and asserted both were "waiting for
tomorrow" — but the component asks the REAL clock what day it is, so the
assertion held on the 22nd of September and failed on the 23rd. It was written
on the day it describes.

**A second one would have gone red for about forty-five days a year**, and
only a browser on a different date could have found it. `result.component.spec.ts`
asserted that a round which crossed no level "handed nothing over" — true on an
ordinary day, false during every winter, spring and autumn event, because
finishing a round while an event is on wins the event's item whatever the
score. It would have started failing on 25 October and stopped on 2 November,
for nobody's mistake, and the obvious diagnosis — a flake — would have been
wrong twice over.

**So the suite now runs twice**, the second time with `Date` moved on more
than a year (`src/testing/shift-clock.ts`, `npm run test:future`, and a step
in CI). A test may read the clock; plenty do and should. What it may not do is
assume what the clock says. Running the same specs on a different day is what
tells those two apart, and it is the only thing that can: the failure is
invisible on the day the test is written, which is the day it is run. Both
bugs above were caught by its first execution. The whole suite was then swept
across ten future dates — every event window, both sides of a leap day, a year
end and a month end — and is green on all of them.

The shift is 400 days, not a round year, so a test cannot survive by landing
on the same date in a later year. It costs about four seconds.

**What else was wrong, in rough order of how badly:**

| This file said | The truth on 2026-09-23 |
| --- | --- |
| Coverage ~50% of statements | 91.8% |
| README has no run instructions | It had them; they told you to install MongoDB |
| The service worker takes over immediately on activation | It waits to be let in — two bullets, opposite claims |
| Events do not exist; eye shape, mouth shape and hair texture are fixed; the character page is one long scroll; there is no way to see the events a child was present for | All six were done in later runs that never came back to strike them out |
| Levels: "nothing hangs off them yet" | The whole wardrobe hangs off them |
| Level is shown only on the result screen | Also on the progress screen |
| The server requires `jsonwebtoken` | It requires `jose` |
| `server/node_modules` is 1,935 files | 1,888 |
| `question.component.css` is 4.81 kB | 4.91 kB — and `result.component.css` is over the warning budget too, which was never recorded |
| (nothing) | The `initial` bundle has been 55 kB over its warning budget for many runs, printed on every build, written down by none |
| No overflow from 360px to 1112px | No overflow from 320px to 1180px — the claim was narrower than the truth |
| The character page is 1.0 screenfuls on a tablet | 1.43 |
| `index.html` is not pinned by any test | It is now — that line had been a standing item for three runs |

Three of those (the two date bombs and the budget warning) were live defects,
not documentation drift. The rest were false statements that a person reading
this file to decide what to work on would have acted on.

**What this changes about how the file is kept.** Two of the corrections above
are now machine-checked rather than promised: `scripts/index-html.test.js`
pins what `index.html` must say, and `npm run test:future` pins the suite's
independence from the calendar. That is the only kind of claim that stays
true on its own. Everything else here is prose, and prose rots — so a run that
changes behaviour should strike out the lines its change makes false, in the
same commit, rather than adding a new paragraph below them.

The numbers above have a date on them for the same reason. A number without
one reads as current forever.
