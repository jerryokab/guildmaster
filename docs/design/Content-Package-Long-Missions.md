# Content Extension · Long Missions v0.1

> **Läsanvisning 2026-12-23:** Detta är ett daterat design- och förproduktionsunderlag, inte aktuell projekt- eller teststatus. DEV-001–022 är accepterade inom sina respektive avgränsningar; MS2 pågår och DEV-023/Q2 är nästa steg. För aktuell implementation, avgränsningar och bevis se [roadmap](../ROADMAP.md), [QA-index](../qa/README.md) och [senare beslut](../decisions/README.md). Texten nedan beskriver den ursprungliga planeringen; ändra inte beslutade spelregler utifrån äldre förslag.
>
> Aktiv katalog och balans är [ms1-v1](../../content/README.md) (M001–M004, en startklass). Övriga mallar, utrustning och mekanik i underlaget är inte automatiskt aktiverade. Simuleringar är inte faktiska speltestresultat.

**Förproduktion · 2026-12-21**

Beslut: längre uppdrag på cirka 2–8 timmar får ingå i första utvecklingsversionen, som ett alternativ till kortare uppdrag. Utgår från Balance Simulation Report v0.2. Sex föreslagna mallar med fulla guldbelöningar från simulationsscenariot `long`. Namn, texter, balansvärden och vilka mallar som ingår i första bygget kan justeras. Originalet Content-Package.md v0.1 bevaras oförändrat så att äldre simuleringar är reproducerbara.

Alla mallar nedan är vanliga soloerbjudanden, tillåter Knight, upptar en plats bland de maximalt fem erbjudandena, har ett huvudattribut, inga spelarval eller sidomål och ingen deadline. Innehålls-ID M021–M026 motsvarar experiment-ID X021–X026 i v0.2-simuleringen. Tillsammans med originalpaketet blir det 26 uppdragsmallar. En sådan mall ska behandlas på samma sätt som ett kort uppdrag; ingen separat expeditionstyp eller ny spellogik behövs.

| ID | Mission | Category | Member Level | Guild Level | Stat | Difficulty | Duration | Gold | Member XP | Guild XP | Failure recovery |
| --- | --- | --- | ---: | ---: | --- | ---: | --- | ---: | ---: | ---: | --- |
| M021 | Guard the Grain Shipment | Escort | 1 | 1 | STR | 9 | 2 h | 18 | 22 | 7 | 5 min |
| M022 | Track the Wandering Herd | Scouting | 1 | 1 | AGI | 8 | 3 h | 22 | 26 | 8 | 4 min |
| M023 | Examine the Archive | Investigation | 1 | 1 | INT | 7 | 4 h | 26 | 30 | 9 | None |
| M024 | Escort the Stone Caravan | Escort | 2 | 2 | STR | 14 | 4 h | 42 | 45 | 14 | 15 min |
| M025 | Find the Lost Hunting Party | Rescue | 2 | 2 | AGI | 13 | 6 h | 48 | 50 | 16 | 5 min |
| M026 | Reconstruct the Ancient Chronicle | Investigation | 3 | 3 | INT | 20 | 8 h | 76 | 80 | 26 | 10 min |

## Spelarvänd text

### M021 · Guard the Grain Shipment
**Offer:** "A merchant needs a guard for a wagon carrying grain. Stay with the delivery until it reaches its destination."
**Success:** "Your member defended the wagon throughout the journey. The merchant paid for a safe delivery."
**Failure:** "The guard was unable to drive off thieves. The grain was lost, and your member returned bruised."
**Consequence:** 5 minutes of recovery.

### M022 · Track the Wandering Herd
**Offer:** "Several farm animals have strayed far from their keeper. Follow their signs and report where they can be found."
**Success:** "Your member tracked the wandering herd and reported its whereabouts to the keeper."
**Failure:** "The scattered tracks proved too difficult to follow. Your member slipped while searching and returned without a useful report."
**Consequence:** 4 minutes of recovery.

### M023 · Examine the Archive
**Offer:** "A clerk needs help comparing a large collection of outdated records. Identify the correct entries and explain their discrepancies."
**Success:** "Your member reconciled the records and delivered a dependable account."
**Failure:** "Several discrepancies could not be resolved. The clerk was unable to use the incomplete account."
**Consequence:** None.

### M024 · Escort the Stone Caravan
**Offer:** "A caravan carrying valuable stone requires a capable guard for its lengthy journey."
**Success:** "The caravan reached its destination with every load intact."
**Failure:** "Marauders overwhelmed the escort. Your member withdrew after a hard blow, leaving the shipment behind."
**Consequence:** 15 minutes of recovery.

### M025 · Find the Lost Hunting Party
**Offer:** "A group of hunters has failed to return. Follow their trail and guide them back to safety."
**Success:** "Your member located the missing hunters and helped them return unharmed."
**Failure:** "The hunters' trail was lost. Your member suffered scrapes and bruises while searching difficult ground."
**Consequence:** 5 minutes of recovery. The hunters are NPCs, not additional guild members.

### M026 · Reconstruct the Ancient Chronicle
**Offer:** "A scholar has collected damaged fragments of a forgotten chronicle. Study their connections and reconstruct the missing passages."
**Success:** "Your member assembled the fragments into a convincing account of the forgotten chronicle."
**Failure:** "The fragments were put in the wrong order. The scholar rejected the interpretation, and your member returned exhausted."
**Consequence:** 10 minutes of recovery.

## Balans och validering

Ordinarie uppdragskrav, success chance, risketikett, utfall, XP, återhämtning och historik gäller utan avvikelse. Vid misslyckande: 20 % Member XP (avrundat nedåt), noll ordinarie guld och noll Guild XP enligt BDD:s preliminära modell.

De längre uppdragen ska ge mer per genomfört uppdrag men lägre guld per faktisk aktiv minut än korta uppdrag, så att valet beror på hur ofta spelaren vill återvända. Genereringsmix och hur ofta längre uppdrag erbjuds är en fortsatt balansfråga; ingen extra plats eller separat tavla införs. Undvik att långvariga erbjudanden tränger undan alla användbara nybörjaruppdrag. Ingen automatisk uppdragskö.

Värdena i tabellen är de fullbelönade testvärdena, inte fastställda i speltest. Den reducerade varianten (cirka 20 % mindre guld) är sparad i simulationsrapporten som ett alternativ vid framtida gulduppbyggnad.
