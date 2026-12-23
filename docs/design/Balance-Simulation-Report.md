# Balance Simulation Report v0.1 · Guildmaster

> **Läsanvisning 2026-12-23:** Detta är ett daterat design- och förproduktionsunderlag, inte aktuell projekt- eller teststatus. DEV-001–022 är accepterade inom sina respektive avgränsningar; MS2 pågår och DEV-023/Q2 är nästa steg. För aktuell implementation, avgränsningar och bevis se [roadmap](../ROADMAP.md), [QA-index](../qa/README.md) och [senare beslut](../decisions/README.md). Texten nedan beskriver den ursprungliga planeringen; ändra inte beslutade spelregler utifrån äldre förslag.
>
> Aktiv katalog och balans är [ms1-v1](../../content/README.md) (M001–M004, en startklass). Övriga mallar, utrustning och mekanik i underlaget är inte automatiskt aktiverade. Simuleringar är inte faktiska speltestresultat.

**2026-12-21 · Förproduktion · Inga balansvärden ändrade**

Underlag: BDD v0.1, Content Package v0.1 och projektplan v0.84. Detta är en förenklad, reproducerbar Monte Carlo-studie, inte ett speltest eller en körbar spelversion. Se Balance-Simulation.py och Balance-Simulation-Results.json för metod och råa sammanfattningar.

## 1. Metod

Totalt 2 800 simulerade veckor: 200 körningar per kombination av de tre huvudstrategierna och tre besöksmönstren (1 800), 200 vardera för blandstrategin i två mönster (400), samt 100 vardera i sex känslighetstest (600). Fröna 10000–10199 respektive 10000–10099 används per scenario för reproducerbarhet; samma startprofiler och fröintervall jämförs mellan strategier. Simulerad vecka är 10 080 minuter.

### Besöksmönster
| Mönster | Schema | Besök där handlingar kan startas per vecka |
| --- | --- | ---: |
| Regelbunden | Var 5:e minut första timmen; 2, 4, 8, 12 timmar efter start; därefter 5 besök/dag (0, 4, 8, 12, 16 h). | 47 |
| Sporadisk | Start, 5 min, 4 h, 8 h, 12 h; därefter 3 besök/dag (0, 6, 12 h). | 23 |
| Intensiv | Varannan minut första timmen; därefter ungefär varje timme under 16 h/dag. | 142 |

### Spelarpolicyer
- Rekrytering först: fyller guildens tillgängliga medlemsplatser innan inköp av +3 STR-utrustning.
- Utrustning först: köper +3 STR till samtliga nuvarande medlemmar innan en ny rekrytering. Reserverar guld om utrustning inte kan flyttas till en upptagen medlem.
- Träning först: efter introduktionsuppdrag tränar varje tillgänglig medlem STR till 11 + 2 × (Guild Level − 1) innan nya uppdrag. Rekrytering före utrustning vid investering.
- Blandstrategi: rekrytering först, träning på högst en medlem per besök innan en paus på minst två timmar, när minst två medlemmar finns och träningsmålet ännu inte nåtts. Övriga medlemmar kan genomföra uppdrag.
- Val av uppdrag: maximera förväntat guld per uppskattad upptagen tid (inklusive nästa besöksintervall och väntan på avslutande val), med preferens för minst 55 % framgångschans när sådana behöriga erbjudanden finns. Välj annars ett behörigt alternativ. Vid ingen behörig uppgift: avböj ett ineligible vanligt uppdrag om möjligt och träna.
### Modellens omfattning och begränsningar
Alla 20 mallar läses från innehållspaketets tabell, inklusive nivåkrav, varaktigheter, guld/XP, femslotsgräns, återhämtningstider, brådskande startdeadline och 5 % genereringschans när plats finns. Normal påfyllning sker direkt efter start; avböjande väntar 15 minuter. Slumpen för nya erbjudanden viktas med rosterstyrka (0,30 + bästa framgångschans, alternativt 0,15 när ingen behörig medlem finns); endast mallar med uppfyllt guildnivåkrav väljs. Introduktionsuppdraget är garanterat tillgängligt och startas alltid först i simuleringen. Tre exempelprofiler varieras lika ofta i början.
Medlems- och guild-XP följer BDD; kapacitetskurvan används till nivå 10, därefter hålls 7 platser enbart som simuleringsgräns. Misslyckanden ger 20 % Member XP (nedåt), inget guld eller Guild XP. Kandidatpool om tre förnyas var sjätte timme; nya rekryteringsprofiler samplas från tillåtna kombinationer och prissätts efter totalsumma. Offlinehändelser behandlas kronologiskt. Startdeadlines för redan startade uppdrag upphör; val väntar till nästa besök. M009 väljer säkra vägen (+3 min) medan M018 väljer standardvägen. Sidomål avböjs i samtliga körningar; effekten av alternativa val undersöks separat.
Viktigt: alla tre attribut används i uppdrag, men tränings- och köpstrategier är medvetet förenklade till Strength. Ingen roterande utrustningsbutik, +4-uppgradering, försäljning, reklam, avbrott, avsked, unika progressionsuppdrag eller andra framtida funktioner simuleras. M011:s +1 STR-fynd används på medlem utan föremål; M016:s INT-fynd noteras men utrustas inte. Ingen automatisk uppdragskö utan spelarbesök. Avslutade normaltidsuppdrag bokförs vid verklig sluttid; första investering bokförs när spelaren faktiskt köper/rekryterar. Modellen är därför inte ett test av samtliga mekaniker och optimerar inte spelaren perfekt.
## 2. Resultat
Medianer av genomförda körningar, förutom framgångschans (andel lyckade bland alla avslutade uppdrag). Intjänat guld är brutto; kassa är guld som finns kvar vid slutet.

### Regelbundna besök
| Strategi | Första investering | GL 2 | GL dag 7 | Medlemmar | Intjänat guld | Kassa | Högsta effektiv STR | Träningspass | Framgång |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Rekrytering först | 20 min | 35 min | 4 | 4 | 1630 | 1418 | 14 | 1 | 84,7 % |
| Utrustning först | 20 min | 45 min | 4 | 4 | 1558 | 1347 | 14 | 1 | 85,1 % |
| Träning först | 55 min | 4 h 5 min | 4 | 4 | 1030 | 816 | 20 | 27 | 87,1 % |
| Blandstrategi | 20 min | 35 min | 4 | 4 | 1265 | 1054 | 20 | 28 | 86,9 % |

### Sporadiska besök
| Strategi | Första investering | GL 2 | GL dag 7 | Medlemmar | Intjänat guld | Kassa | Högsta effektiv STR | Träningspass | Framgång |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Rekrytering först | 12 h | 1 d 6 h 5 min | 3 | 3 | 661 | 508 | 14 | 0 | 88,8 % |
| Utrustning först | 12 h | 1 d 12 h 5 min | 3 | 3 | 591 | 438 | 14 | 0 | 89,8 % |
| Träning först | 1 d 6 h | 2 d 6 h 3 min | 3 | 3 | 410 | 259 | 18 | 16 | 93,9 % |
| Blandstrategi | 12 h | 1 d 12 h 6 min | 3 | 3 | 475 | 322 | 18 | 15 | 92,5 % |

### Intensiva besök
| Strategi | Första investering | GL 2 | GL dag 7 | Medlemmar | Intjänat guld | Kassa | Högsta effektiv STR | Träningspass | Framgång |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Rekrytering först | 16 min | 31 min | 7 | 5 | 5857 | 5581 | 15 | 1 | 83,2 % |
| Utrustning först | 18 min | 39 min | 7 | 5 | 5735 | 5465 | 15 | 1 | 83,2 % |
| Träning först | 52 min | 2 h 6 min | 7 | 5 | 4719 | 4447 | 26 | 66 | 84,3 % |

### Spridning i intjänat guld (regelbundna besök)
| Strategi | 10:e percentil | Median | 90:e percentil | Första investering inom 30 min | Inom 60 min |
| --- | ---: | ---: | ---: | ---: | ---: |
| Rekrytering först | 1439 | 1630 | 1804 | 97,5 % | 100,0 % |
| Utrustning först | 1361 | 1558 | 1738 | 97,5 % | 100,0 % |
| Träning först | 919 | 1030 | 1182 | 0,0 % | 65,0 % |
| Blandstrategi | 1141 | 1265 | 1396 | 97,5 % | 100,0 % |

## 3. Känslighet för uppdragsutbud (regelbundna besök)
Varje alternativ använder 100 körningar per strategi. Basmodellen använder rosteranpassad viktning. Uniform väljer alla guildnivåmässigt tillgängliga mallar med samma vikt, även när medlemmarna saknar rätt nivå. Avancerad använder 1,5 × basvikten för mallar med Guild Level-krav över 1. Dessa är stresstester, inte nya beslut om uppdragstavlan.
| Generator | Strategi | Intjänat guld (median) | GL dag 7 (median) | Framgång |
| --- | --- | ---: | ---: | ---: |
| Rosteranpassad | Rekrytering först | 1630 | 4 | 84,7 % |
| Rosteranpassad | Utrustning först | 1558 | 4 | 85,1 % |
| Rosteranpassad | Träning först | 1030 | 4 | 87,1 % |
| Likformig | Rekrytering först | 1589 | 4 | 81,5 % |
| Likformig | Utrustning först | 1531 | 4 | 81,4 % |
| Likformig | Träning först | 1027 | 4 | 83,2 % |
| Avancerad viktning | Rekrytering först | 1736 | 5 | 84,2 % |
| Avancerad viktning | Utrustning först | 1652 | 4 | 84,3 % |
| Avancerad viktning | Träning först | 1112 | 4 | 86,3 % |

## 4. Bedömning mot progressionsmål
- Första uppdrag inom fem minuter: 100 % i alla körningar; det verifierar det garanterade introflödet, inte upptäckbarhet eller om en spelare som väljer att avböja intro kommer vidare.
- Första investering inom 30 min: 97,5 % av de regelbundna rekryterings-, utrustnings- och blandstrategierna. Aggressiv träning först: 0 % inom 30 min, 65 % inom en timme. Det är en tydlig kostnad av att avstå tidiga uppdrag.
- Guild Level 2 före ett dygn: 100 % för regelbundna och intensiva besök, 0 % för sporadiska besök i detta schema. Alla sporadiska körningar når dock nivå 2 inom en vecka. Det är en effekt av att bara kunna starta en aktivitet per tillgänglig medlem vid ett besök, inte ett tecken på att offline-timern har stannat. Besöksmönstret innehåller en fyra timmars paus nästan direkt vid spelstart.
- Vecka 1: median GL 4 och fyra medlemmar vid regelbundna besök; GL 3 och tre medlemmar vid sporadiska besök; GL 7 och fem medlemmar vid intensiva besök. Skillnaden är stor men spelet har öppen progression. Målgruppens verkliga besöksmönster behöver valideras.
## 5. Viktigaste insikter och rekommendationer
1. **Behåll startpriserna 30/30 och 10 guld per standarduppdrag i nästa iteration.** Rekrytering tjänar cirka 4,6 % mer än utrustning vid regelbundna besök (median 1 630 mot 1 558), men båda når samma median guildnivå och medlemsantal. Känslighetstesten bevarar normalt samma rangordning. Effekten av utrustning kan vara underskattad eftersom köp av AGI/INT och roterande utrustning inte modelleras.
2. **Träning har ett synligt strategiskt värde.** Den aggressiva policyn når effektiv STR 20 mot 14, men tjänar cirka 37 % mindre guld jämfört med rekrytering först. Blandstrategin når också STR 20 och samma guildnivå/milstenar som rekrytering först, samtidigt som intjänat guld är cirka 22 % lägre. Den ger högre attribut med lägre alternativkostnad än träning först. Håll träningskurvan tills vi har simulerat olika statval och bättre policyer.
3. **Gulduppbyggnad behöver bevakas.** Regelbundna rekryteringsspelare har median 1 418 guld kvar efter en vecka av 1 630 intjänade (cirka 87 % som kvot av medianer). Intensiva spelare har 5 581 kvar. Det speglar få utgifter efter att medlemsplatser och enkla föremål köpts, och förstärks av att modellen saknar roterande uppgraderingar, övriga attributinköp och försäljning. Innehållet når endast GL 3 som högsta krav. Vi bör studera en större uppgraderingskedja och fler meningsfulla inköp innan vi inför nya guldsänkor. Guildhall och crafting är fortfarande utanför första versionen.
4. **Spelaren ska ha alternativ vid korta besök.** Behåll omedelbar påfyllning och progressionsriktmärken för återkommande spelare. Undersök ett belöningsspektrum med längre uppdrag anpassade till kväll/natt eller flera timmars frånvaro; ändra inte automatiskt till progressionskö eller passiv guldproduktion. En längre uppdragsvariant måste balanseras mot korta uppdrag och vara ett nytt användarbeslut, inte ett krav.
5. **Bevara rosteranpassade erbjudanden.** Vid regelbundna besök får likformig generering cirka 3–4 procentenheter lägre framgångsfrekvens för rekrytering/utrustning. Föreslagen viktning är inte definitiv. Simulera fler klass- och attributprofiler innan rangordning och regler låses.
## 6. Nästa arbetsuppgifter
- Separat runda med utrustning och träning för samtliga tre attribut, roterande +4 föremål och priser, samt sidomål och val. Jämför faktisk konsumtion och effektiv styrka på minst två relevanta attribut.
- Testa längre uppdrag för inaktiva perioder, utan att ge onödigt stora belöningar för mycket låg risk. Testa verkliga startbeteenden inklusive avböjt intro och oturlig tavla. Utvärdera om första dagen ska innebära GL 2 för tre besök utan täta startbesök eller om riktmärket ska gälla den mer engagerade gruppen.
- Fastställ levererad balansmodell som arbetsbaseline; ändra inga siffror i BDD eller innehållspaket utan separat beslut. Därefter UX-flöden, teknisk design, QA och produktionsplan innan utvecklingen påbörjas.
**Slutsats:** Grunderna är tillräckligt lovande för fortsatt förproduktion. Rekrytering, utrustning och träning har olika fördelar. Resultaten ska inte förväxlas med faktisk marknads- eller speltestdata.
