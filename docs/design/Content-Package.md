# Content Package v0.1 · Guildmaster

> **Läsanvisning 2026-12-23:** Detta är ett daterat design- och förproduktionsunderlag, inte aktuell projekt- eller teststatus. DEV-001–022 är accepterade inom sina respektive avgränsningar; MS2 pågår och DEV-023/Q2 är nästa steg. För aktuell implementation, avgränsningar och bevis se [roadmap](../ROADMAP.md), [QA-index](../qa/README.md) och [senare beslut](../decisions/README.md). Texten nedan beskriver den ursprungliga planeringen; ändra inte beslutade spelregler utifrån äldre förslag.
>
> Aktiv katalog och balans är [ms1-v1](../../content/README.md) (M001–M004, en startklass). Övriga mallar, utrustning och mekanik i underlaget är inte automatiskt aktiverade. Simuleringar är inte faktiska speltestresultat.

**Förproduktion · 2026-12-21 · Arbetsinnehåll för första interna versionen**

Utgår från Spelprojekt-Studiostart v0.83 och Balance Design Document v0.1. Speltexterna nedan är på engelska. Alla värden, namn, konsekvenser och detaljregler i paketet är preliminära förslag för granskning och simulering, inte färdig spelbalans. Inga kartor, grafiska platser eller nya klasser behöver utvecklas för att använda paketet.

## 1. Innehåll och regler

- 20 uppdragsmallar totalt: 1 introduktion, 9 nybörjaruppdrag, 6 mellanuppdrag, 4 avancerade.
- Fem uppdragstyper: Combat, Rescue, Scouting, Investigation, Escort (fyra av varje).
- Tre av mallarna är brådskande; fem har ett aktivt spelarval (fyra vid uppdragets slut, ett före start). Tre av de fem har frivilliga sidomål.
- Samtliga uppdrag är solouppdrag. Alla tillåter Knight, den första klass vi utvecklar. Andra klasser kan läggas till i respektive malls klasskrav senare.
- Ett uppdrag kan ha maximalt en aktiv medlem initialt. Verkliga erbjudanden skapas från mallarna och har egna identifierare. Uppdragstiteln är inte en identifierare.
- Högst fem tillgängliga erbjudanden totalt. Introduktionsmallen är ett engångserbjudande, inte en upprepningsbar genväg. Alla övriga mallar i detta paket är återkommande; efter ett försök försvinner erbjudandet och ett nytt exemplar kan senare skapas. Unika progressionsuppdrag skjuts upp i detta paket.
- Återstående tid till en brådskande startdeadline visas separat från varaktigheten. Start före deadline är tillåten oavsett varaktighet. Ett utgånget erbjudande tas bort och ersätts omedelbart, utan belöning, straff eller uppdragsresultat. Inget redan startat uppdrag har en sluttidsdeadline.
- Efter start ersätts erbjudandet direkt. Avböjda vanliga erbjudanden fylls på efter preliminärt 15 min. Brådskande erbjudanden påverkas inte av Refresh.
- Effektivt attribut = basattribut + utrustning. Framgångschans = 100 × effektivt attribut / Difficulty, begränsad till 0–100 %. Klass- och nivåkrav kontrolleras separat. Risketikett enligt BDD.
- Tabellens guld och XP är **belöning vid klarat huvudmål**. Misslyckat huvudmål: noll ordinarie guld, noll Guild XP, 20 % Member XP (avrundat nedåt) och den angivna tillfälliga konsekvensen. Ingen permanent skada eller förlust av medlemmar. Angivna fynd är separata, uttryckliga bonusar. Inga slumpmässiga extra föremål utöver det som definierats.
- Förslag till utfallsordning: ett avslutande spelarval görs innan berörd huvudmålsprövning. Riskmodifierare appliceras innan slumpresultatet avgörs. Vid 100 % går huvudmålet alltid bra under de valda förutsättningarna. Om ett val startar extra aktivitet löper den i realtid. Medlemmen är upptagen tills alla val och aktiviteter har hanterats. Spelarens frånvaro vid avslutande val ger ingen negativ följd.
- Texten för ett misslyckande ska beskriva det faktiska huvudattributets relevans och vald konsekvens. Värden och engelska texter sparas i separata innehållsresurser vid implementation.

## 2. Uppdragsöversikt

Förkortningar: ML = minsta Member Level, GL = minsta Guild Level vid generering, STR = Strength, AGI = Agility, INT = Intelligence; D = Difficulty; M/G XP = Member/Guild XP. All tid i minuter. Deadline är tid från att erbjudandet genereras till sista möjliga **start**, aldrig ett krav på när uppdraget måste vara färdigt.

| ID | Mission | Category | ML | GL | Stat | D | Min | Gold | M XP | G XP | Startdeadline | Val |
| --- | --- | --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| M001 | Drive Off the Stray Boar | Combat | 1 | 1 | STR | 7 | 1 | 5 | 10 | 3 | — | — |
| M002 | Clear the Trade Road | Combat | 1 | 1 | STR | 9 | 5 | 10 | 15 | 5 | — | — |
| M003 | Find the Lost Lamb | Rescue | 1 | 1 | AGI | 7 | 3 | 10 | 15 | 5 | — | — |
| M004 | Read the Weathered Marker | Investigation | 1 | 1 | INT | 7 | 4 | 10 | 15 | 5 | — | — |
| M005 | Follow the Tracks | Scouting | 1 | 1 | AGI | 8 | 5 | 10 | 15 | 5 | — | — |
| M006 | Guard the Supply Cart | Escort | 1 | 1 | STR | 10 | 5 | 10 | 15 | 5 | — | Side, before start |
| M007 | Recover the Missing Ledger | Investigation | 1 | 1 | INT | 8 | 6 | 10 | 15 | 5 | — | — |
| M008 | Search the Brambles | Scouting | 1 | 1 | AGI | 9 | 8 | 10 | 15 | 5 | — | — |
| M009 | A Child in the Thicket | Rescue | 1 | 1 | AGI | 8 | 6 | 13 | 19 | 6 | 20 min | End choice |
| M010 | Escort the Healer | Escort | 1 | 1 | STR | 8 | 6 | 10 | 15 | 5 | — | — |
| M011 | Break the Goblin Ambush | Combat | 2 | 2 | STR | 13 | 20 | 25 | 35 | 10 | — | — |
| M012 | Free the Trapped Prospector | Rescue | 2 | 2 | STR | 12 | 15 | 20 | 25 | 8 | — | — |
| M013 | Map the Hidden Trail | Scouting | 2 | 2 | AGI | 13 | 25 | 25 | 35 | 10 | — | — |
| M014 | The Sealed Coffer | Investigation | 2 | 2 | INT | 12 | 20 | 25 | 30 | 10 | — | End side |
| M015 | The Merchant's Last Delivery | Escort | 2 | 2 | STR | 14 | 25 | 31 | 44 | 13 | 30 min | End side |
| M016 | Decode the Broken Seal | Investigation | 2 | 2 | INT | 15 | 30 | 30 | 40 | 12 | — | — |
| M017 | Defend the Bell Tower | Combat | 3 | 3 | STR | 18 | 60 | 63 | 75 | 25 | 45 min | — |
| M018 | Rescue the Missing Surveyor | Rescue | 3 | 3 | AGI | 18 | 45 | 45 | 55 | 17 | — | End choice |
| M019 | Shadow the Wyrm | Scouting | 3 | 3 | AGI | 21 | 75 | 55 | 65 | 20 | — | — |
| M020 | Escort the Royal Archivist | Escort | 3 | 3 | INT | 20 | 90 | 60 | 75 | 25 | — | — |

Brådskande mallar har belöningar motsvarande +25 % av en jämförbar vanlig mall, avrundat till närmaste heltal uppåt vid exakt halva: M009 bas 10/15/5 → 13/19/6, M015 bas 25/35/10 → 31/44/13, M017 bas 50/60/20 → 63/75/25. Tidsåtgången för likvärdiga uppdrag ändras inte för att erbjudandet är brådskande.

## 3. Uppdragsbeskrivningar och rapporter

Texterna är förslag på spelarvänd engelska. Vid mallgenerering kopieras värden till erbjudandet; vid start sparas de faktiska valen och deltagarens effektiva attribut. Rapporthistoriken bevarar utfallet även om mallarna senare ändras.

### M001 · Drive Off the Stray Boar
**Offer:** "A farmer needs help driving an aggressive boar away from the pens. Keep the animals safe."
**Success:** "The boar fled the farm. The farmer paid your guild for keeping the livestock safe."
**Failure:** "The boar refused to retreat. Your member withdrew before the situation grew worse."
**Recovery:** 0 min. Innehållsregel: engångserbjudande för nygrundad guild, ersätts efter start. Då första Knight har minst STR 7 är chansen 100 %. Det teoretiska misslyckandetextfallet finns för framtida klassprofiler och ändrade stats. Engångsuppdraget kan avböjas och behöver inte genomföras för att spela vidare.

### M002 · Clear the Trade Road
**Offer:** "A fallen tree blocks a busy road. Help the locals move the timber before trade is disrupted."
**Success:** "The timber was moved and merchants passed safely. The locals rewarded your guild."
**Failure:** "Your member could not shift the heaviest logs and strained a shoulder in the attempt."
**Recovery:** 3 min.

### M003 · Find the Lost Lamb
**Offer:** "A shepherd has lost a lamb among the hedgerows. Follow its tracks and bring it home."
**Success:** "Your member followed the tracks and returned with the lamb unharmed."
**Failure:** "Your member lost the trail among the dense hedges and returned empty-handed."
**Recovery:** 0 min.

### M004 · Read the Weathered Marker
**Offer:** "An old boundary stone bears a message nobody can decipher. Study its markings for the owner."
**Success:** "The inscription was reconstructed and its meaning explained to the owner."
**Failure:** "Several markings proved impossible to interpret. The owner was unable to use the incomplete translation."
**Recovery:** 0 min.

### M005 · Follow the Tracks
**Offer:** "Strange footprints have appeared near a farm. Follow them without disturbing whatever left them."
**Success:** "Your member tracked the creature to its den and provided a useful report."
**Failure:** "The tracks disappeared across stony ground. Your member slipped while searching for the trail."
**Recovery:** 2 min.

### M006 · Guard the Supply Cart
**Offer:** "A merchant needs a guard for a small shipment of supplies. A damaged parcel nearby may be worth recovering."
**Success:** "The supplies arrived safely, and the merchant paid for the escort."
**Failure:** "The cart came under attack. Your member was forced to withdraw and the shipment was lost."
**Recovery:** 5 min.

**Pre-departure side objective**
- Decline: "Guard the cart only." Normal main objective, 5 min.
- Accept: "Recover the parcel as well." Requires effective AGI 6 or higher; otherwise unavailable. +2 min, no extra main risk. Side objective uses AGI, Difficulty 8. Success requires successful main objective then a successful side roll.
- Side success: "Your member also recovered a sealed parcel and returned it to the merchant." +6 gold; no extra XP.
- Side failure: "The parcel was too badly damaged to recover. The shipment itself arrived safely." No extra consequence or reward.
- Display before departure: extra time, main chance unchanged, sidomålets separata chans, requirement and reward.

### M007 · Recover the Missing Ledger
**Offer:** "A trading clerk has misplaced an important ledger. Examine receipts and records to reconstruct its whereabouts."
**Success:** "The records pointed to the missing ledger, which was returned to the grateful clerk."
**Failure:** "The contradictory receipts led to a dead end. The ledger remains missing."
**Recovery:** 0 min.

### M008 · Search the Brambles
**Offer:** "A missing supply bundle may be caught in thick undergrowth. Search carefully and return it."
**Success:** "Your member retrieved the bundle without damaging its contents."
**Failure:** "The bundle could not be found. Your member returned with cuts and bruises from the thorns."
**Recovery:** 4 min.

### M009 · A Child in the Thicket (Urgent)
**Offer:** "A frightened child has wandered into dense thickets. The family urgently requests help."
**Decision at end:** "Your member hears a faint call and spots two possible approaches."
- "Follow the familiar tracks." Normal AGI check; +3 min of extra search time.
- "Take the steep shortcut." No extra time; extra risk: −10 percentage points to main chance; on failure 8 min recovery instead of 4. The player trades a shorter remaining duration for lower success chance and greater recovery risk.
**Success:** "Your member found the missing child and escorted them safely home."
**Failure:** "The trail was lost before your member could reach the child. The family continues the search."
**Recovery:** 4 min; shortcut failure 8 min.
**Deadline:** 20 min to start, never to finish. Both choice outcomes wait indefinitely for the player. The choice is a balancing proposal; UI explicitly shows remaining duration, chance and recovery risk. Neither approach gives extra gold or XP.

### M010 · Escort the Healer
**Offer:** "A healer is carrying remedies to several households and needs someone to discourage trouble along the way."
**Success:** "The healer delivered the remedies and returned safely."
**Failure:** "Hostile animals scattered the supplies. Your member was bruised while protecting the healer, who escaped unharmed."
**Recovery:** 3 min.

### M011 · Break the Goblin Ambush
**Offer:** "Goblins have been harassing travelling merchants. Drive the raiders away from the route."
**Success:** "Your member scattered the raiders and reopened the route for traders."
**Failure:** "The raiders held their ground. Your member retreated after taking a hard blow."
**Recovery:** 15 min. **Extra reward on main success:** Worn Guard Token (I001), one unit. Repeatable loot to evaluate; reduced gold or drop rate may be needed after simulations.

### M012 · Free the Trapped Prospector
**Offer:** "A prospector is trapped beneath a collapsed timber support. Help lift the broken beams."
**Success:** "Your member lifted the beams and helped the prospector reach safety."
**Failure:** "The damaged beams could not be moved safely. Your member injured an arm while attempting the rescue."
**Recovery:** 15 min.

### M013 · Map the Hidden Trail
**Offer:** "A trader wants a written account of a safer route. Survey the path and record the hazards."
**Success:** "Your member returned with a dependable route report and useful warnings."
**Failure:** "Shifting terrain obscured the trail and the report proved incomplete."
**Recovery:** 5 min. The report is narrative content only; it does not create a map, new territory or travel mechanic.

### M014 · The Sealed Coffer
**Offer:** "A scholar needs the markings on an old coffer interpreted. Do not damage the mechanism."
**Decision at end:** "The inscription is nearly deciphered. A hidden panel may contain another note."
- "Complete the inscription only." Normal check.
- "Inspect the hidden panel." Requires effective INT 9; +5 min, no extra main risk. Side objective INT, Difficulty 13; independent side roll only if main succeeds.
**Success:** "Your member deciphered the mechanism and gave the scholar its meaning."
**Failure:** "The interlocking symbols proved too complex. The scholar could not use the incomplete interpretation."
**Recovery:** 0 min.
**Side success:** "The hidden panel contained a useful note. The scholar rewarded your careful work." +10 gold.
**Side failure:** "The extra note was unreadable. The original inscription was still deciphered." No extra reward.

### M015 · The Merchant's Last Delivery (Urgent)
**Offer:** "A merchant has requested an urgent escort for their final delivery. A valuable satchel may be stranded nearby."
**Decision at end:** "A route detour could recover the satchel, but leaving the cart exposed gives raiders an opportunity."
- "Finish the escort." Normal main chance, no extra time.
- "Recover the satchel first." Requires effective AGI 9. +5 min; subtract 15 percentage points from the main success chance; if main succeeds, separate AGI check against Difficulty 13 for sidomålet.
**Success:** "The merchant and delivery arrived safely."
**Failure:** "Raiders forced your member to abandon the shipment and retreat."
**Recovery:** 20 min on failure with either option.
**Side success:** "Your member recovered the satchel and returned it with the shipment." +15 gold.
**Side failure:** "The satchel could not be recovered, but the delivery arrived intact." No extra reward.
**Deadline:** 30 min to start. Waiting for the decision or spending the extra five minutes after the choice does not affect the old startdeadline.

### M016 · Decode the Broken Seal
**Offer:** "A historian needs a broken seal reconstructed to determine who once owned it."
**Success:** "Your member reconstructed the seal's design and identified its origin."
**Failure:** "The remaining fragments were misread and the historian rejected the conclusion."
**Recovery:** 0 min. **Extra reward on main success:** Scribe's Quill (I006), one unit. Repeatable loot to evaluate against the store.

### M017 · Defend the Bell Tower (Urgent)
**Offer:** "A hostile band is threatening a settlement's watch bell. Help the defenders protect it."
**Success:** "The attackers retreated, leaving the watch bell intact."
**Failure:** "The attackers broke through the outer defence. Your member withdrew with serious bruises."
**Recovery:** 35 min.
**Deadline:** 45 min to start (normal duration 60 min, intentionally longer than the offer window). Detta är det tydligaste gränsfallet för deadline: går att starta omedelbart eller strax innan deadline, även om det inte kan avslutas före den.

### M018 · Rescue the Missing Surveyor
**Offer:** "A surveyor has disappeared during a difficult assignment. Follow the signs and recover them."
**Decision at end:** "Your member finds a steep descent and a slower, safer approach."
- "Take the standard descent." Normal main chance, no extra time.
- "Secure a careful approach." +10 min; increase main chance by 10 percentage points, capped at 100 %. No extra reward.
**Success:** "Your member located the surveyor and brought them safely back."
**Failure:** "The search ended when the trail became too dangerous. Your member suffered a leg injury while retreating."
**Recovery:** 25 min if either approach fails. The careful option is a time-versus-risk choice, not a side objective.

### M019 · Shadow the Wyrm
**Offer:** "A hunter needs reliable observations of a lesser wyrm. Follow it at a distance and avoid detection."
**Success:** "Your member recorded the wyrm's movements without being noticed."
**Failure:** "The wyrm spotted your member, who escaped only after a difficult retreat."
**Recovery:** 40 min.

### M020 · Escort the Royal Archivist
**Offer:** "A royal archivist must deliver sensitive records. Help interpret route instructions and avoid misleading directions."
**Success:** "The archivist followed the correct instructions and delivered the records safely."
**Failure:** "A mistaken interpretation sent your member and the archivist on a dangerous detour. The archivist turned back and the delivery failed."
**Recovery:** 10 min.

## 4. Equipment catalog

Ett föremål per medlem. Alla item effects nedan är enkla attributbonusar. Bassortiment har obegränsat lager efter upplåsning. Roterande föremål har begränsat lager (arbetsförslag: ett exemplar per erbjudande). Samtliga föremål och priser anges som innehåll, separat från spellogik. Säljvärde är 50 % av faktiskt inköpspris, avrundat nedåt; föremål från uppdrag har 50 % av katalogens referenspris. Enkla föremål med +3 i respektive attribut ska vara tillgängliga för 30 guld från början.

| ID | Item | STR | AGI | INT | Gold | Min GL | Sortiment | Description |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| I001 | Worn Guard Token | 1 | 0 | 0 | 10 | 1 | Basic | A battered token worn by novice guards. |
| I002 | Soft Leather Gloves | 0 | 1 | 0 | 10 | 1 | Rotating | Light gloves that help with delicate tasks. |
| I003 | Iron Sword | 3 | 0 | 0 | 30 | 1 | Basic | A reliable blade for demanding tasks. |
| I004 | Leather Boots | 0 | 3 | 0 | 30 | 1 | Basic | Supple boots made for steady footing. |
| I005 | Apprentice Tome | 0 | 0 | 3 | 30 | 1 | Basic | A collection of practical lessons and notes. |
| I006 | Scribe's Quill | 0 | 0 | 2 | 20 | 1 | Rotating | A fine quill for careful study. |
| I007 | Hunter's Dagger | 1 | 2 | 0 | 30 | 1 | Rotating | A compact blade built for precise work. |
| I008 | Traveller's Compass | 0 | 1 | 2 | 30 | 1 | Rotating | A dependable compass for thoughtful navigation. |
| I009 | Fine Blade | 4 | 0 | 0 | 60 | 2 | Rotating | A well-balanced blade of fine workmanship. |
| I010 | Scholar's Lens | 0 | 0 | 4 | 60 | 2 | Rotating | A polished lens for examining small details. |

Föreslagen första rotationsstorlek: högst tre roterande föremål samtidigt, nytt sortiment var 6:e timme, gemensamt med övriga tidsparametrar endast om balansering motiverar det. Detta är inte beslutat tidigare. Katalogen har 6 roterande mallar vid GL 2, 4 vid GL 1; låsta föremål väljs inte. Inga nivå- eller klasskrav för att utrusta själva föremålet initialt. Tre bonuspoäng får inte staplas med andra föremål eftersom en medlem har ett utrustningsutrymme.

## 5. Första klass och kandidatnamn

Knight är första klassen som används vid utveckling. Ingen tvingande startklass när fler klasser tillkommit. Preliminär klassprofil: STR 9, AGI 6, INT 5. Rekrytering skapar individuella attribut inom BDD:s kriterier. Följande tre exempel täcker låg, normal och hög totalsumma; namn är inte kopplade till stats i genereringen.

| Sample ID | Name | Level | STR | AGI | INT | Total | Pris efter första rekrytering |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| R001 | Alden | 1 | 9 | 5 | 4 | 18 | 27 |
| R002 | Rowan | 1 | 9 | 6 | 5 | 20 | 30 |
| R003 | Mira | 1 | 8 | 7 | 7 | 22 | 33 |

**Namnlista (30 förnamn):** Alden, Rowan, Mira, Elara, Garran, Tamsin, Bren, Lyra, Osric, Seren, Corin, Maelis, Wren, Thalia, Dain, Iona, Merrick, Nessa, Edrin, Kael, Orla, Rhea, Ferran, Liora, Cedric, Brynn, Toren, Alis, Soren, Vessa.

Namn väljs från lista och får inte definiera attribut eller klass. Varje kandidat får eget stabilt ID även om ett namn återkommer. Ingen rasmodell behövs nu; framtida namnlistor och klassprofiler kan läggas till separat.

## 6. Föreslagen testtavla vid start

Efter grundande och första rekrytering kan tavlan ha följande fem distinkta erbjudanden. Intro kan hoppas över. När intro är använt eller avböjt kan det inte återkomma som återkommande snabbuppdrag.

| Slot | ID | Alden | Rowan | Mira |
| ---: | --- | ---: | ---: | ---: |
| 1 | M001 | 100 % | 100 % | 100 % |
| 2 | M002 | 100 % | 100 % | 88,8 % |
| 3 | M003 | 71,4 % | 85,7 % | 100 % |
| 4 | M004 | 57,1 % | 71,4 % | 100 % |
| 5 | M010 | 100 % | 100 % | 100 % |

Visade chanser är avrundade nedåt till en decimal. Starttavlan ger naturligt olika alternativ för olika attributprofiler. Efter intro finns fortsatt en standardmall som är möjlig att starta för valfri start-Knight. Byt inte ut erbjudanden som redan finns bara för att medlemmen tränar. Vid senare generering behöver den ordinarie generatorn väga guildnivå och roster, undvika onödiga dubbletter och säkerställa fortsatt framkomlighet; exakt viktning ska bestämmas i teknisk design och balansering.

## 7. Granskningskontroll och testfall

| Testområde | Innehåll som täcker det |
| --- | --- |
| 100 % framgångschans | M001 med valfri Knight inom föreslagen startprofil |
| Alla tre attribut | M002 / M003 / M004 |
| Riskfyllt men behörigt | M004 med Alden; jämför med Mira |
| Saknat nivåkrav | M011 med en medlem på Level 1 (ska blockeras även om stark) |
| Sidomål före start | M006; behörig respektive obehörig kandidat |
| Sidomål efter start | M014, M015; väntande beslut även offline |
| Sidomål äventyrar huvudmålet | M015; visa −15 procentenheter och extra tid före bekräftelse |
| Avslutande beslut på brådskande uppdrag | M009, M015 |
| Utfört uppdrag avslutas efter startdeadline | M017; varaktighet 60 min och erbjudandefönster 45 min |
| Missat erbjudande | Låt M009/M015/M017 löpa ut utan start; ingen skade- eller belöningspost |
| Utrustningsfynd | M011, M016; inventarien får föremål exakt en gång |
| Temporär återhämtning | M002 lindrig, M017 allvarligare; M003 ingen |
| Uppdragshistorik | Spara verkligt utfall, medlem, belöning, beslut, eventuell återhämtning |
| Parallella solouppdrag | Två olika lediga medlemmar på exempelvis M002 och M003; högst en per uppdrag |
| Frivillig reklamrefresh (teststub senare) | Endast vanliga väntande erbjudanden ersätts; brådskande och pågående påverkas inte |

## 8. Fortsatt arbete

Detta är ett komplett första **arbetsinnehållspaket**, inte en körbar spelfil. Inga slutliga dataformat, plattformar eller servertekniker har valts här. Nästa arbetsområde: simulera balans och erbjudandegenerering med dessa mallar. Kontrollera särskilt om en spelare som främst tränar, rekryterar eller investerar i utrustning får en rimlig väg till GL 2 och första investering. Utvärdera förekomsten av föremålsbyte, brådskande uppdrag, risk och konsekvenser. Därefter tar vi fram UX-flöden, teknisk design och ett prioriterat testbart utvecklingsunderlag innan spelkod skrivs.
