# Balance Design Document (BDD) · Guildmaster

> **Läsanvisning 2026-12-23:** Detta är ett daterat design- och förproduktionsunderlag, inte aktuell projekt- eller teststatus. DEV-001–022 är accepterade inom sina respektive avgränsningar; MS2 pågår och DEV-023/Q2 är nästa steg. För aktuell implementation, avgränsningar och bevis se [roadmap](../ROADMAP.md), [QA-index](../qa/README.md) och [senare beslut](../decisions/README.md). Texten nedan beskriver den ursprungliga planeringen; ändra inte beslutade spelregler utifrån äldre förslag.
>
> Aktiv katalog och balans är [ms1-v1](../../content/README.md) (M001–M004, en startklass). Övriga mallar, utrustning och mekanik i underlaget är inte automatiskt aktiverade. Simuleringar är inte faktiska speltestresultat.

**Version 0.1 · Förproduktion · 2026-12-21**

**Status:** Första arbetsmodell, ännu inte speltestad. Förutsätter Spelprojekt-Studiostart, version 0.82. Vid konflikt gäller användarens senast beslutade spelregler. Förslag nedan är utgångsvärden för innehållsdesign och senare simulering, inte slutlig balans. Inga spelsystem har implementerats.

## 1. Mål och balansprinciper

- Spelaren ska få meningsfulla beslut mellan rekrytering, utrustning, träning och uppdrag.
- Snabb introduktion, sedan gradvis längre mellan milstolpar. Korta besök ska räcka för att fatta beslut. Tidsåtgång avser verklig tid, inte krav på aktiv speltid.
- En riskfri väg till tidig progression ska finnas utan reklam. Reklam är frivillig och ska inte behövas för att undvika ett låst spel.
- Starkare guildmedlemmar ska synbart förbättra framgångschansen. Nivå och attribut ska ha olika funktioner.
- Alla tal, viktningar, avrundningsregler och trösklar är konfigurerbara. Balansändringar ska normalt inte kräva ändringar av spellogik.
- Ingen fast maxnivå; praktiska innehållsmilstolpar kan tillkomma i senare releaser.
- Innehållspaketet ska kunna använda denna modell utan karta, illustrerad geografi, gruppuppdrag, guildhall, crafting eller permanenta medlemsskador.

### Beslutade riktmärken (värden justerbara)

| Milstolpe | Mål för spelare som återkommer regelbundet |
| --- | --- |
| 5 minuter | Grundat guild, rekryterat första medlemmen, första uppdraget klart |
| 30 minuter | Flera uppdrag och möjlighet till första investering |
| 1 timme | Två medlemmar eller en bättre utrustad medlem |
| Första dagen | Möjlighet till Guild Level 2 |
| Första veckan | En mer etablerad guild med flera tränade medlemmar |

0 guld vid start, första rekryteringen gratis, övrig standardrekrytering cirka 30 guld, ett enkelt föremål cirka 30 guld, ett lyckat standardnybörjaruppdrag cirka 10 guld. Träning är gratis men tar medlemmens tid. Alla exakta balansvärden kan revideras.

## 2. Attribut och rekrytering

**Beslutat:** Strength, Agility, Intelligence. Varje kandidat har individuella attribut. Knight är den första klassen vi utvecklar; ingen tvingande startklass i framtiden. Nivå ger inga automatiska attributökningar. Viss naturlig skillnad mellan kandidater, men måttlig.

**Arbetsmodell:** Knight har en preliminär profil STR 9, AGI 6, INT 5 (summa 20). Kandidater kan fördela totalt 18–22 poäng, inom preliminära intervall STR 7–11, AGI 4–8, INT 3–7. Endast kombinationer som uppfyller både gränser och totalsumma skapas. Kandidater börjar på Member Level 1, noll personlig XP. Profilen är endast för Knight; andra klasser behöver egna värden senare.

| Kandidat (exempel) | STR | AGI | INT | Summa | Pris efter första rekryteringen |
| --- | ---: | ---: | ---: | ---: | ---: |
| Alden | 9 | 5 | 4 | 18 | 27 |
| Rowan | 9 | 6 | 5 | 20 | 30 |
| Mira | 8 | 7 | 7 | 22 | 33 |

Föreslagen prisformel: standardpris × [1 + (totalsumma − 20) × 0,05], avrundat till närmaste heltal. Första rekryteringen är alltid gratis, oavsett styrka. Kandidaterna är exempel, inte det slutliga namn- eller innehållspaketet.

Tre kandidater, automatisk förnyelse var 6:e timme och frivillig reklamförnyelse enligt projektplanen. Den senast valda klassens tillgänglighet och framtida kandidatpooler kan balanseras separat. Ingen rekrytering över guildens medlemsgräns.

## 3. Framgångschans och risk

Beslutad utgångsformel: P = min(100 %, max(0 %, 100 % × effektivt attribut / svårighetsvärde)).
Effektivt attribut = basattribut + bonus från utrustning. Svårighetsvärde måste vara positivt. Klass- och nivåkrav är separata behörighetskrav; hög framgångschans åsidosätter inte kraven. Endast ett huvudattribut används per uppdrag initialt.

Föreslaget för visning: beräkna med full precision och visa procent med högst en decimal, avrundat nedåt så att 100 % aldrig visas för en chans som är mindre än 100 %. Riskbedömningen härleds från samma underliggande chans. Vid 100 % är huvudmålet garanterat under de förutsättningar som spelaren valt. Eventuella riskmodifierare visas före beslutet.

| Chans | Risk |
| --- | --- |
| exakt 100 % | Guaranteed |
| 80 % till under 100 % | Low Risk |
| 60 % till under 80 % | Moderate Risk |
| 40 % till under 60 % | High Risk |
| under 40 % | Very High Risk |

Exempel: STR 8 mot Difficulty 10 innebär 80 %. Utrustning +3 STR ger 100 %. STR 8 mot Difficulty 16 ger 50 % utan utrustning och 68,7 % visad chans med +3 STR (exakt 68,75 %).

## 4. Uppdragsnivåer, tider och belöningar

Tabellen är förslag på band för innehållsdesign, inte en låst uppdelning av alla uppdrag. Varje uppdragsmall kan ange egna värden. Krav och svårighet ändras inte för redan erbjudna uppdrag när rostern förändras; nya erbjudanden anpassas. Normal nybörjarbelöning är 10 guld. Band A måste erbjuda alla startkandidater en rimlig väg vidare.

| Band | Minsta Member Level | Föreslagen Guild Level för erbjudande | Difficulty | Tid | Guld | Member XP | Guild XP |
| --- | ---: | ---: | ---: | --- | ---: | ---: | ---: |
| A · Intro | 1 | 1 | 7 | 1 min | 5 | 10 | 3 |
| B · Beginner | 1 | 1 | 7–10 | 3–8 min | 10 | 15 | 5 |
| C · Intermediate | 2 | 2 | 11–16 | 15–30 min | 20–30 | 25–40 | 8–12 |
| D · Advanced | 3 | 3 | 17–24 | 45–90 min | 40–60 | 50–75 | 15–25 |

Intro kan vara ett engångserbjudande, inte en oändligt upprepningsbar snabb inkomstkälla. Garanterad framkomlighet: starttavlan ska erbjuda minst ett påbörjbart uppdrag som vald första kandidat klarar med 100 % (exempelvis STR 7 för Knight) och minst två andra rimliga alternativ. Detta är ett föreslaget skydd mot låsning, inte ett krav på att genomföra tutorial. Band B kan innehålla svårare alternativ för medlemmens sämre attribut.

Arbetsvärden för brådskande uppdrag: +25 % guld, Member XP och Guild XP jämfört med en likvärdig vanlig mall, avrundat till heltal. Startdeadlinen anges per mall (exempel 15–60 minuter) och är oberoende av uppdragets varaktighet. Högst ett brådskande erbjudande inom de fem platserna och cirka 5 % chans vid generering när plats finns. Utgånget erbjudande ersätts direkt och ger ingen belöning, straff eller rapport om en genomförd insats. Ingen deadline för att slutföra redan startat uppdrag. Spelarval i tidskritiska uppdrag inträffar i slutet och kan invänta spelaren utan straff.

Uppdragstavlan har högst fem erbjudanden totalt. Startade uppdrag ersätts direkt. Avböjda vanliga erbjudanden ersätts efter preliminärt 15 minuter; reklamrefresh kan ersätta vanliga erbjudanden. Unika progressionsuppdrag ska inte försvinna vid refresh; exakt slotprioritering och återkomsttid behöver specificeras. För första prototypen ska innehållet kunna skapa en användbar tavla med fem distinkta erbjudanden och inte kräva en karta.

## 5. Erfarenhet och medlemskapacitet

Separata XP-kurvor. Förslag: XP för att gå från nuvarande nivå L till L+1:
- Member XP: avrunda uppåt 50 × L^1,5.
- Guild XP: avrunda uppåt 40 × L^1,6.

XP-gränserna gäller per nivå, inte total ackumulerad XP. Överskjutande XP följer med till nästa nivå. Nivåer kräver successivt mer, och kurvor kan bytas oberoende av varandra.

| Från nivå | Member XP till nästa nivå | Guild XP till nästa nivå |
| ---: | ---: | ---: |
| 1 | 50 | 40 |
| 2 | 142 | 122 |
| 3 | 260 | 232 |
| 4 | 400 | 368 |
| 5 | 560 | 526 |
| 10 | 1 582 | 1 593 |
| 20 | 4 473 | 4 828 |

Med ett lyckat introduktionsuppdrag (10 Member XP, 3 Guild XP) och tre lyckade nybörjaruppdrag (15 Member XP, 5 Guild XP per uppdrag) har medlemmen 55 XP, guilden 18 XP och 35 guld. Medlemmen når nivå 2 och har 5 XP mot nästa nivå. Guilden är fortfarande nivå 1. Efter intro och åtta lyckade nybörjaruppdrag har guilden 43 XP och når nivå 2. Om de åtta uppdragen fördelas över en dag når guilden första dagsmålet; intensivt spelande kan nå milstolpen tidigare. Detta är inte en tidslåst upplåsning.

Preliminär kapacitetskurva från projektplanen: Guild Level 1 = 2 platser, Level 2–3 = 3, Level 4–5 = 4, Level 6–7 = 5, Level 8–9 = 6, Level 10 = 7. Fortsatt kurva är öppen. Guildens sista medlem kan inte avskedas. Utrustning återförs vid avsked.

## 6. Träning, återresa och återhämtning

Träning ger +1 till valt basattribut, är gratis och blockerar andra aktiviteter under passet. Tid påverkas endast av detta attributs basvärde; inte av Member Level eller utrustning. Träning sker i realtid och kan avbrytas utan attributökning.

Föreslagen träningsmodell: linjär interpolation mellan följande kontrollpunkter, avrundat uppåt till hela minuter. Lägsta tillåtna varaktighet 1 minut. Efter sista kontrollpunkten kan kurvan fortsätta med 10 minuter extra per attributpoäng som första arbetsmodell. Inget fast attributtak.

| Basattribut före pass | Tid för +1 |
| ---: | --- |
| 1 | 2 min |
| 5 | 5 min |
| 10 | 15 min |
| 20 | 45 min |
| 30 | 90 min |
| 50 | 240 min |

Exempel: STR 8 till 9 kostar 11 minuter; STR 9 till 10 kostar 13 minuter. Med en femminutersuppgift, Difficulty 10, STR 8 ökar ett avslutat pass chansen från 80 % till 90 %. Träningen ska därför ge ett bestående värde som motiverar tiden.

Vid misslyckande: 0 ordinarie guld, 0 Guild XP, föreslagen Member XP 20 % av full belöning (avrundat nedåt). Mall kan ange logiskt motiverat partiellt byte, som redovisas separat. Följder anges per uppdrag och beror på berättelsen och medlemmen; exempel på tillåtna återhämtningsvärden:

| Konsekvens | Föreslaget intervall |
| --- | --- |
| Oskadd | 0 min |
| Lindrig skada | 2–10 min |
| Allvarlig skada | 15–60 min |

Intervallen är exempel, inte globala hårda gränser. I första versionen inga permanenta skador eller dödsfall. Ingen träning eller uppdrag under recovery. Valfri reklam kan slutföra återhämtningen omedelbart.

Vid frivilligt avbrott av uppdrag: noll belöning och noll XP, föreslagen återresa = 25 % av förbrukad uppdragstid, avrundat uppåt till minut med minst 1 minut. Detta är ännu ett arbetsförslag; reklam kan slutföra återresan. Påbörjat uppdrag bör inte kunna avbrytas på sista sekunden enbart för att manipulera redan bestämt utfall. Exakta tillståndsövergångar specificeras vid teknisk design.

## 7. Utrustning och guldflöden

Ett utrustat föremål per medlem. Gratis flytt mellan tillgängliga medlemmar. Gemensam inventarie, inga slitagemekanismer. Föremålsbonusar appliceras på den effektiva stat som beräkningen använder.

| Föreslagen bonusnivå | Exempel | Preliminärt pris |
| --- | --- | ---: |
| +1 totalt | Worn Charm | 10 |
| +2 totalt | Sturdy Gloves | 20 |
| +3 totalt (standardval) | Iron Sword | 30 |
| +4 totalt | Fine Blade | 60 |
| +5 totalt | Masterwork Blade | 100 |

Samma summa bonuspoäng får fördelas över flera attribut. Pris och tillgänglighet kan styras separat per föremål och guildnivå. Första testet bör ha tillgång till +3 för vardera attributet för 30 guld, samt varierade föremål via rotation. +4/+5 är exempel på senare progression, inte beslut att de ska finnas från start. Ingen obligatorisk klasslåsning på föremål initialt. Föreslagen säljmodell: 50 % av inköpspriset, avrundat nedåt. För byte som aldrig köpts föreslås 50 % av föremålets fastställda referenspris. Pris får aldrig möjliggöra lönsam omedelbar köp/sälj-loop.

## 8. Sidomål och spelarval

Beslut: frivilliga, kan kräva attribut eller klass, extra risk och/eller tid, ibland risk för huvudmålet, tydligt före valet. Gruppuppdrag senare; första innehållspaketet kan demonstrera samma logik för en medlem.

Preliminär beräkningsmodell för innehållsdesign (inte slutligt beslutad):
- Sidomålet har behörighetskrav, eget relevant attribut och svårighetsvärde. För enkelhet används samma sannolikhetsformel som huvudmålet.
- Risk för huvudmålet anges i procentenheter, exempelvis −15 procentenheter. Slutlig chans begränsas till intervallet 0–100 %.
- Extra tid anges i minuter och kan starta efter ett val vid uppdragets slut. Ingen startdeadline påverkar redan startat uppdrag. Medlemmen förblir upptagen.
- För första testfallen kan sidomålet avgöras efter ett lyckat huvudmål. Sidomål som även kan ge ett oberoende utfall kräver specificerad mallregel. Denna ordning är en föreslagen förenkling som vi bör granska före implementation.
- Utfallet och valets konsekvenser sparas i uppdragshistoriken.

Exempel: uppdrag 5 min, 80 % chans och 10 guld. Sidomål: +2 min, huvudmål 65 %, sidomålets chans 60 % givet klarat huvudmål, +8 guld vid klarat sidomål. Utan sidomål är förväntat guld 8. Med sidomål är det 0,65 × (10 + 0,60 × 8) = 9,62. Guld per minut utan återhämtning och väntan minskar från 1,60 till cirka 1,37. Sidomålet kan ändå vara attraktivt för en spelare som inte tänker öppna spelet igen på flera timmar. Exemplet visar varför sidomålens tid och risk måste balanseras tillsammans.

## 9. Matematiska jämförelser (inte speltest)

### A. Rekrytering eller utrustning

Antaganden: standarduppdrag 5 minuter, Difficulty 10, 10 guld vid framgång, inga partiella belöningar. Vid misslyckande antar vi i just denna beräkning 3 minuters genomsnittlig recovery. Förväntad guldintäkt per medlem och timme vid omedelbar omstart = 60 × 10 × P / [5 + (1 − P) × 3], där P är sannolikhet uttryckt som 0–1.

| Alternativ efter investering | Chans per medlem | Förväntat guld/timme under idealiserade villkor |
| --- | --- | ---: |
| Ingen investering | 80 % | 85,7 |
| Köp +3 STR för 30 guld | 100 % | 120,0 |
| Rekrytera andra för 30 guld | 80 % och 70 % | 156,9 totalt |

Rekrytering ger i exemplet högre total guldintäkt när båda medlemmar kan vara på lämpliga uppdrag parallellt. Utrustning ökar tillförlitligheten och ger större chans mot svårare mål. Två medlemmar kräver fler beslut och tillgång till lämpliga erbjudanden. Dessa inkomster är teoretiska tak under antagandena, inte förväntad faktisk inkomst för en spelare med korta besök. Ingen annons, träningspaus, nivågräns eller tavlans utbud är modellerad.

### B. Tid till första investering

För 30 guld behöver spelaren tre framgångsrika standarduppdrag utan introduktionsbelöning. Med p = 80 % förväntas 3/0,8 = 3,75 försök. Med samma tider som ovan blir förväntad aktivitetstid 3,75 × 5,6 = 21 minuter, exklusive tid mellan besök. Med ett lyckat intro på en minut (+5 guld) krävs fortfarande tre framgångsrika standarduppdrag och spelaren har därefter 35 guld; totalt cirka 22 minuters förväntad aktivitetstid under antagandena. Det ligger inom 30-minutersriktmärket för aktivt återkommande spelare. Utfallet är inte garanterat.

### C. Träning eller omedelbart uppdrag

STR 8 till 10 kräver preliminärt 24 minuters träning. Mot Difficulty 10 går framgångschansen från 80 till 100 %. Med löpande identiska uppdrag i beräkning A ökar intäktstakten med 34,3 guld/timme; cirka 34,3 guld i utebliven förväntad intäkt under träningsperioden tjänas in efter ungefär en timme av fortsatt uppdragsaktivitet. Effekten på högre svårigheter och framtida utrustning är inte medräknad.

## 10. Simulering och acceptanskriterier inför innehållspaketet

Före kodning och senare speltest vill vi jämföra följande profiler. Värdena för besöksfrekvens är testantaganden, inte spelkrav.

| Profil | Testupplägg |
| --- | --- |
| Aktiv förstagångsspelare | Flera korta besök under första timmen; jämför tre första investeringar |
| Sporadisk spelare | Återvänder med flera timmars mellanrum; gör val utan att stressas av offlineperioder |
| Rekryteringsfokus | Köper nästa medlem före utrustning; mäter samtidiga uppdrag och XP |
| Utrustningsfokus | Investerar i utrustning först; jämför tillgång till svårare uppdrag |
| Träningsfokus | Prioriterar basattribut framför guld initialt; jämför senare framgångschans |
| Otur / olämplig tavla | Upprepade misslyckanden, få behöriga erbjudanden och låg kassa; verifiera att progression åter är möjlig utan reklam |

Mät: tid till första framgång och investering, Member/Guild Level 2, skillnader mellan strategier, fördelning av misslyckanden och återhämtning, andel användbara uppdrag, andel väntetid respektive aktivitet samt mängd guld. Undersök också om snabba uppdrag exploderar ekonomin när spelaren är aktiv och om brådskande uppdrag känns sällsynta. För senare simulering, jämför median och spridning, inte endast medelvärde.

## 11. Öppna balansfrågor och nästa leverans

1. Granska arbetsvärdena för Knight, XP och tider. Justera om tidiga mål inte nås i realistiska besöksmönster.
2. Fastställ hur erbjudandegeneratorn väljer bland berättelsemallar: använd guildens nivå och roster, begränsa dubbletter och säkerställ nybörjarens väg vidare. Skapa inte oavsiktligt en garanti om ett passande uppdrag för varje upptagen medlem.
3. Fastställ sidomålets resultatordning och exakta riskregler samt konsekvenser av val som lägger till tid. Ingen bestraffning för att inte öppna spelet i tid.
4. Definiera om unika progressionsuppdrag behövs i den allra första interna versionen, och deras plats bland fem erbjudanden. De är inte nödvändiga för att testa det grundläggande uppdragsflödet.
5. Ta fram innehållspaket 0.1: preliminärt 20 uppdragsmallar totalt (inkl. 5 med spelarval, 3 brådskande; några exempel med sidomål), 10 föremål och namnlista med 30 förnamn. Knight är enda klass utvecklad initialt. Spelartext på engelska. Ingen karta eller grafik.
6. Granska innehållet mot BDD och gör enkel sekvens- och sannolikhetsanalys före implementation. UX-skisser, teknisk design, QA och produktionsplan följer innan utvecklingen startar.

**Avgränsning:** Denna version innehåller analytiska exempel, inte en fullständig simulering, inte färdig spelbalans och inte kod. Värden och föreslagna mekaniska detaljregler kan ändras efter gemensam granskning och mätningar. 
