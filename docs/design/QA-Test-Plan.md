# QA Design & Test Plan v0.1 · Guildmaster

> **Läsanvisning 2026-12-23:** Detta är ett daterat design- och förproduktionsunderlag, inte aktuell projekt- eller teststatus. DEV-001–022 är accepterade inom sina respektive avgränsningar; MS2 pågår och DEV-023/Q2 är nästa steg. För aktuell implementation, avgränsningar och bevis se [roadmap](../ROADMAP.md), [QA-index](../qa/README.md) och [senare beslut](../decisions/README.md). Texten nedan beskriver den ursprungliga planeringen; ändra inte beslutade spelregler utifrån äldre förslag.
>
> Not Run avser den ursprungliga katalogen vid framtagandet. Senare delresultat och exekverad QA finns i QA-indexet och storyrapporterna; ett DEV-pass innebär inte att alla relaterade testfamiljer är fullständigt godkända. Q2 är ännu inte godkänd.

**Förproduktion · 2026-12-21 · Förslag till kvalitetsstrategi och acceptansplan**

**Status:** Planerad, inte exekverad. Ingen fungerande spelbuild finns ännu. Samtliga testfall börjar som Not Run, utom uttryckligen blockerade eller uppskjutna fall. Testplanen skapar inte nya godkända spelregler.

**Underlag:** Spelprojekt-Studiostart v0.89, Technical Design Document v0.1, UX Design Document v0.2, Balance Design Document v0.1, Content Package v0.1 + Long Missions v0.1, Balance Simulation Reports v0.1/v0.2. Projektets beslut har företräde. TDD:s tekniska förslag och BDD:s arbetsvärden är testbaslinje först när de godkänts för aktuell build. Tidigare simulatorer är referensanalys, inte verifiering av den kommande implementationen.

## 1. Kvalitetsmål och omfattning

Målet är att etablera en utvecklingsprocess där funktioner kan byggas, kontrolleras, ändras och släppas utan att skada befintliga guilder. Vi ska kunna skilja på fel i implementation, oklar kravbild, undermåligt innehåll och obalanserad spelupplevelse.

Kvalitetsprinciper:

- **Korrekthet:** Förutsättningar, tider och utfall stämmer med reglerna.
- **Integritet:** Ingen förlorad eller duplicerad progression, inget negativt saldo, ingen dubbelbokning, ingen obehörig åtkomst eller klientauktoriserad belöning.
- **Förutsägbarhet:** Spelaren ser villkor, chans, risk, tid och kostnad före val.
- **Återhämtningsförmåga:** En stängd app, bortkoppling, omladdning, omstart eller två enheter får inte förstöra en aktivitet.
- **Utbyggbarhet:** Nytt innehåll kan införas oberoende av gamla sparfiler; bevisa det genom test, inte bara kodstruktur.
- **Spelvärde:** Korta återbesök, meningsfulla beslut och flera rimliga strategier. Reklam får inte vara ett krav för progression.

Ingår: konto/guild, rekrytering/avsked, tre attribut, Knight som första **implementerade** klass, träning, solo-missions, parallella aktiviteter, board med fem platser, deadline, val/sidomål, återresa/recovery, XP/guld/items, utrustning, rotationer, historik, responsivt textgränssnitt, server/offline/sparande. Annonsers teststub omfattas; riktig annonsering verifieras separat först när leverantör valts. Innehållspaketet omfattar 26 mallar enligt godkänt arbetsunderlag, inte ett krav att samtliga finns i första tekniska vertikalsnittet.

Skjuts upp: faktisk spelgrafik, karta/territorier/fog of war, guildhall, flera spelklasser som produktinnehåll, raser, party/raids, specialeffekter, permanent skada/död, leaderboard, ekonomiska resurser utöver guld, full tutorial och lanseringsklar reklam. För dessa verifieras bara relevanta utbyggnadspunkter och att första versionen inte kräver dem.

## 2. Riskanalys och prioritering

| Risk | Sannolikhet/konsekvens (kvalitativt förslag) | Prioritet | Kontroll |
| --- | --- | --- | --- |
| Dubbel eller utebliven reward/XP/item | Hög/kritisk | P0 | Unika grants, DB-transaktioner, samtidighet, retries, felinjektion |
| Aktivitet försvinner offline eller efter omstart | Medel/kritisk | P0 | Virtuell tid, beständiga events, omstart och catch-up |
| Fel person/guild får åtkomst eller belöning | Medel/kritisk | P0 | Auktorisering vid varje läs-/skrivoperation, negativa API-test |
| Dubbelbokning, dubbelköp, negativt saldo | Hög/kritisk | P0 | Race-test i riktig DB, invariants |
| Deadline misstolkas som sluttid | Medel/hög | P0 | Exakta gränsvärden, start strax före deadline, väntan på val |
| Missvisande 100 %, sidomålsrisk eller pris | Medel/hög | P1 | Samma evaluator, stale quote, visningskontroll |
| Balansrelease skadar sparfiler/aktiva uppdrag | Medel/kritisk | P0 | Snapshots, migrations- och återställningstest |
| Oändlig väntan, tom tavla, guld-softlock | Medel/hög | P1 | Ad-fria återhämtningsvägar, otursscenario, långsimulering |
| En strategi dominerar eller spelet känns långsamt | Medel/hög | P1 (balans) | Simulering, speltest, jämför median och spridning |
| Ny klass/mall kräver ändring i generisk motor | Medel/hög | P1 | Syntetiskt innehåll, schema- och regressionstest |
| Annonskvittot gäller fel guild/aktivitet eller återbrukas | Medel/kritisk | P0 | Teststub, verifiering och rätt scopes |
| Mobil, återbesök och beslut svårbegripliga | Medel/hög | P1 | Responsivitet, tangentbord, observerat speltest |

P0 = blockerande kärn-/integritetskrav; P1 = nödvändig funktion eller viktig kvalitetskontroll inom aktuell release; P2 = önskvärd förfining/utökad täckning. Prioritet beskriver när test körs, inte automatiskt hur allvarligt varje upptäckt defekt är.

## 3. Testarkitektur och arbetsmiljö

| Nivå | Syfte | Verktyg (förslag, ej fastslagna) | När |
| --- | --- | --- | --- |
| U · enhet/domän | Sannolikhet, nivåkurvor, tillstånd, pris, tidskurvor | TypeScript-test runner, kontrollerad klocka/slump | Varje ändring |
| C · innehåll/kontrakt | Schema, referenser, engelska texter, gränsvärden | Katalogvalidator + parametriserade tester | Varje innehållsändring |
| I · integration/API/DB | Ägarskap, transaktioner, idempotens, tidsjobb | Riktig isolerad PostgreSQL, API-testklient | Varje ändring i berörd modul; full svit före merge |
| E · end-to-end | Kritiska resor via verkligt UI och API | Browserautomation, exempelvis Playwright | Smoke vid varje merge; full svit före kandidat |
| R · robusthet/drift | Race, felinjektion, omstart, migration, last | Flera oberoende DB-anslutningar & workerprocesser, lastverktyg | Regelbundet och före testrelease |
| M · manuell/UX/innehåll | Begriplighet, narrativ, mobil, tillgänglighet | Checklista, observation, riktiga enheter | Varje spelbar kandidat |
| B · balans/playtest | Progressionstakt, val, olika spelsätt | Versionerad simulator + riktig build + testprotokoll | Före balansändring och efteråt |

Välj exakta verktyg och versioner tillsammans med teknisk etablering. Testerna ska vara isolerade från verkliga spelarkonton och annonser, använda syntetiska data, separata credentials och testdatabas. Enhetstester ska inte kräva live-server; integrationstester får inte imitera bort DB-låsning. Mocka externa leverantörer, inte transaktionsbeteendet. UI-tester ska inte vara enda beviset för serverregler.

Miljöer: Local (snabb utveckling); CI (reproducerbar automatiserad körning); Staging/Internal (produktionslik konfiguration, riktig DB/worker, syntetiska konton, testannonser); Production senare (ingen testklocka, testannonser, seed- eller debuggrant-API). Separera miljöernas secrets, konton, databas och loggar. Kör aldrig destruktiva eller lastskapande test på produktion utan separat plan/godkännande.

Browser-/enhetsmatris: desktop Chromium 1366x768 och 1920x1080; mobil 360x800 och 390x844 i porträtt samt landskapskontroll; zoom 200 %, keyboard-only; komplettera i senare staging med Firefox/WebKit och minst en fysisk iOS- och Android-enhet när målplattformar bekräftats. Emulering ersätter inte riktiga mobiler. Enkel text-UI; inga skärmbildsbaserade pixelfacit som låser framtida design.

## 4. Testbarhet från första kod

- All spellogik läser auktoritativ serverklocka via injicerbart gränssnitt. Testklockan går att flytta till exakt före, vid och efter due_at/deadline. Inga verkliga sex timmars väntetider i CI. Separat mindre smoke med riktig klocka.
- Slumpkälla kan ge styrda värden för success/failure, separat draw för sidomål, generering och konsekvens. Seed och katalogversion registreras med testresultatet; seed får aldrig exponeras/styras av produktionsklient.
- Alla testfall återställer sin egen guild/DB-fixture; inga ordningsberoende tester. Lasta med separata guilder och avsiktligt konkurrerande kommandon. Kontrollera faktiskt commitad state och ledger, inte bara HTTP-status.
- Automatiserad schema-/contentvalidering för alla aktiva mallar; nytt innehåll testas genom samma parametriserade svit, inte klonade specialtest.
- Logga korrelations-ID, guild/run/event/request-ID, UTC, versions-ID, typ och felkod utan lösenord/tokens, råa personuppgifter eller produktionsslumpseed. Testutdata och reproduktionssteg sparas med buildhash, filter och miljö.
- Testharness kan förbereda tillstånd (guld, XP, deadlines) utan att bygga genvägar i spelet. Sådana hjälpfunktioner finns enbart i isolerad testmiljö.
- Test av konkurrens kräver en barriär eller motsvarande som faktiskt överlappar transaktioner. Test av crash kräver process-/DB-gräns; simulera både före och efter commit. Slump- och racefel får inte döljas med retries av hela sviten.

## 5. Referensfixtures och accepterade arbetsvärden

Standardtid T0 = 2030-01-15 10:00:00 UTC (syntetisk). Millisekundprecision för gränstest där servern stöder det; annars minsta representerbara tidsenhet. Fasta test-ID, inte namn, används för identitet.

| Fixture | Startläge |
| --- | --- |
| F0 · NewGuild | Ingen guild; därefter ny guild nivå 1, 0 guld, 0 medlemmar, 2 platser enligt baslinjen |
| F1 · Solo | Guild nivå 1; medlem A (Knight L1, STR 8/AGI 6/INT 5), inga items, 0 XP; variabelt saldo enligt fall |
| F2 · Parallel | Guild nivå 1; A och B (Knight L1 STR 9/AGI 6/INT 5), två slots använda, 60 guld |
| F3 · Shop | F2 med lediga medlemmar, ett +3 STR item i inventarie, bassortiment, roterande lager 1 |
| F4 · Advanced | Guild L3 och medlem L3, separata XP-saldon, behörig till långt uppdrag |
| F5 · OtherGuild | Annan autentiserad ägare med egna medlemmar, offer och items; ingen rätt till F1–F4 |
| F6 · Pending | Uppdrag började T0, initialt 5 min, väntar på beslut från T0+5 min; option utan extratid och option +2 min med risk |
| F7 · OldSave | Versionsmärkt guild med historik, pågående uppdrag/träning, offer, pending choice på annan medlem, rotation och inventarie |

Syntetiska kontraktsmallar S1: STR, difficulty 10, 5 min, full reward 10 gold, 15 member XP, 5 guild XP, failure 3 member XP, 0 ordinarie gold/guild XP, recovery 5 min. S2: samma med startdeadline T0+10 min, normal duration 60 min, särskild end-choice-variant. S3: sidomål kräver base/effective threshold enligt uttrycklig vald regel (öppen detalj), egen chans 60 %, +2 min, -15 procentenheter huvudmål, +8 gold om sidomål lyckas. S4: syntetisk andra klass och exklusiv mall, endast i testkatalog. S5: failure med uttryckligt partiellt byte, annars samma nollbelöning. S6: recovery 0, annan konsekvenstext. Dessa är isolerade fixtures, inte nya produktuppdrag. Verkligt innehåll körs separat.

Sannolikhetsoracle enligt beslutad grundformel: clamp(100 × (bas + bonus)/difficulty, 0, 100). S1/F1 = 80 %, med +3 STR = 100 %. För difficulty 16 och effektiv STR 11 = 68,75 % (föreslagen UI 68,7 %). Gränser: 40/60/80/100 %, testa även minsta steg under; 99,99 % får inte etiketteras Guaranteed. Oavrundad sannolikhet används för utfall. Testa draw precis under/vid gränsen enligt vald konvention (förslag u i [0,1), lyckas om u < p).

Övrig baslinje: 5 offers, max 1 brådskande väntande, 5 % per behörig generering, decline 15 min, 3 kandidater/6 h, första rekrytering gratis, 2 initiala medlemsplatser, köp/sälj 50 % enligt BDD-policy, +1 basstat/träning, 20 % reducerad personal XP vid misslyckande enligt BDD, XP-kurva enligt BDD. Där baslinjen ändras ska fixtures läsa konfigurerade värden och separata oracle-test verifiera det beslutade exemplet. Alla hårda gränser och balanserbara tal hålls åtskilda; en balansändring är inte en defekt om den är avsiktlig och dokumenterad.

## 6. Funktionell testkatalog

Kolumner: **ID** (stabilt, återanvänd aldrig), **prio/nivå**, **förutsättning och handling**, **förväntat resultat**. Varje rad är ett testfall eller namngiven parametriserad familj. Automatisering och körresultat knyts till ID. Samtliga planerade, inte Pass. Vid oklar regel: Blocked tills beslut; testa inte mot påhittad policy.

### 6.1 Guild, medlemmar och progression (G)

| ID | Prio/nivå | Förutsättning och handling | Förväntat resultat |
| --- | --- | --- | --- |
| G-01 | P0 I/E | F0: skapa guild med giltigt namn och banner; logga in igen | Samma guild, vald identitet, gemensamt startområde, 0 guld och inga medlemmar; första rekrytering erbjuds |
| G-02 | P1 I/E | F0: tomt/ogiltigt namn, otillåtet banner-ID; försök skapa | Tydlig validering enligt fastställda gränser; ingen halv guild; exakt gränspolicy öppen |
| G-03 | P0 I/E | F0: inspektera och rekrytera starkaste av tre kandidater trots 0 gold | Valfri tillgänglig kandidat gratis första gången; korrekt klass, stats, nivå, 1 medlem; saldo 0 |
| G-04 | P0 I | F1, kandidat pris 30: prova saldo 29, därefter 30 | Första avvisas helt; andra drar exakt 30 och skapar en medlem |
| G-05 | P0 I | F2 (full): rekrytera trots tillräckligt guld | Avvisas; guld och roster orörda |
| G-06 | P1 U/C | Generera 10 000 kandidater i testkatalog, fasta seedserier | Varje profil inom konfigurerade individuella/totala intervall; måttlig variation; priser följer godkänd formel; giltiga klass-ID |
| G-07 | P1 I | Kandidatlista läses T0, T0+6h−tick, exakt T0+6h, T0+3d | Ingen förtida rotation; ny stabil rotationsidentitet vid gränsen; rätt aktuell pool offline; gamla köp ej återställs |
| G-08 | P0 I/E | Avskeda sista medlemmen; sedan upptagen medlem i F2 | Båda avvisas oavsett klientknapp/API; inga ändringar |
| G-09 | P1 I/E | F3: avskeda tillgänglig medlem med item efter bekräftelse; prova avbryt | Avbryt ändrar inget; bekräfta frigör plats, returnerar item, ingen återbetalning; historik bevaras |
| G-10 | P0 U/I | Member L1 XP 49 + 1; separat Guild L1 XP 39 + 1 | Nivå 2 respektive XP 0 i rätt kurva; medlem får inga statbonusar; guildkapacitet enligt config |
| G-11 | P1 U/I | Member L1 XP 45 + 150 (BDD: trösklar 50,142) | L3 med 3 XP; guild XP orörd; överflöd tappas inte |
| G-12 | P1 U/C | XP/kapacitetskurvor vid och bortom sista definierade milstolpen, inom stödbar numerisk domän | Ingen godtycklig nivåspärr eller overflow; fortsatt ökning enligt vald default; högre innehåll kan läggas till |

### 6.2 Träning och aktivitetstillstånd (T)

| ID | Prio/nivå | Förutsättning och handling | Förväntat resultat |
| --- | --- | --- | --- |
| T-01 | P0 U/I | F1: träna vart och ett av STR, AGI, INT i separata körningar; gå till due−tick, due, due+tick | Ingen ökning före due; exakt +1 på valt basattribut vid due; övriga oförändrade, tillgänglig; inget guld avdrag |
| T-02 | P1 U | Jämför samma basstat med olika member level och utrustning, samt högre basstat | Nivå/item ändrar inte tid; tid följer central basstatkurva, högre värde inte kortare; kontrollpunkter stämmer |
| T-03 | P0 I/E | Avbryt pass vid due−tick, därefter missionstart | Ingen statökning; Available direkt; gammalt event gör inget; ny mission kan starta |
| T-04 | P0 I | Begär cancel vid/efter due, innan worker hunnit | Catch-up ger redan slutfört +1; avbrott kan inte ta bort färdig träning eller dubblera |
| T-05 | P0 I | Parametrisera Training, OnMission, AwaitingDecision, Recovering, Returning; begär train/start/equipment/dismiss | Samtliga otillåtna kommandon avvisas server-side utan mutation; tillåtet när Available |
| T-06 | P0 I/E | Träna A, starta mission med B; stäng och öppna efter bådas due | Oberoende aktiviteter, korrekt medlem/attribut/rapport, ingen korsbokning |

### 6.3 Uppdragstavla, behörighet och tid (O)

| ID | Prio/nivå | Förutsättning och handling | Förväntat resultat |
| --- | --- | --- | --- |
| O-01 | P1 I/E | F0/F1: öppna board efter rekrytering | Högst 5 erbjudanden, startalternativ tillgängligt enligt introregel; pågående separat |
| O-02 | P0 I/E | F2: starta två olika offers med A/B | Båda försvinner, ersätts direkt när giltig pool finns; högst 5 synliga; två samtidiga solo-runs |
| O-03 | P0 U/I | Samma offer startas med fel klass, L under krav, exakt min L, högre L | Fel klass/låg nivå nekas trots hög chans; rätt klass/min L och Available tillåts |
| O-04 | P1 I | Jämför deterministiska genereringsserier för olika rosters och guild levels | Utbudets kandidatpool/viktning reagerar på båda enligt beslutad generator; orimligt hög guildnivå ej upplåst; svåra offers får förekomma |
| O-05 | P1 I/E | Avböj vanligt offer; avancera 14:59, 15:00 och återbesök 3h | Platsen tom i väntetid; exakt en ny när due; offline fungerar; ingen reward |
| O-06 | P1 I | Låt normalt offer ligga över sju dagar utan decline/start/refresh | Samma offer och krav kvar; inte automatiskt bortroterat |
| O-07 | P0 I/E | S2: start T0+10min−tick trots duration 60min | Tillåtet, kör till normal due oberoende av deadline; ingen senhetsförlust |
| O-08 | P0 I/E | S2: start exakt deadline och efter; inkludera worker försenad | Avvisas; gammalt offer expired, nytt giltigt offer i slot om pool finns; noll XP/guld/recovery och ingen mission-run |
| O-09 | P1 U/I | Injicera urgency draws på båda sidor om 5 %-gräns; generera med/utan redan visad urgent | Korrekt konfigurerad sannolikhet vid behörig pool; högst 1 väntande urgent; flera redan startade tillåts om medlemmar finns |
| O-10 | P1 I/E | Board med urgent, vanliga och pågående; verified ad Refresh | Bara väntande vanliga ersätts; övriga oförändrade, max fem platser; framtida unika skyddas i fixture |
| O-11 | P1 I | Inga giltiga mallar eller färre än fem tillgängliga | Ingen crash/invalida offers; tomma slots fungerar; refill enligt beslutad fallback (öppen regel) |
| O-12 | P1 I | Misslyckas vanlig mission, vänta och generera samma mall; försök återanvända gammalt ID | Gammalt offer förbrukat, ny instans har nytt ID; inga omslag |
| O-13 | P1 I | Genomför intro M001, refresh/rotation/omstart och försök få den igen | Engångsintro kan inte farmas; övriga missions fungerar |
| O-14 | P1 I | Syntetisk unik progressionsmall, misslyckas och avancera retrytid | Senare test när unik mission ingår: återkommer efter configtid; andra aktiviteter möjliga; ingen utveckling av funktionen krävs initialt |

### 6.4 Chans, utfall, beslut och sidomål (M)

| ID | Prio/nivå | Förutsättning och handling | Förväntat resultat |
| --- | --- | --- | --- |
| M-01 | P0 U/I/E | S1/F1 utan/med +3 STR; välj annan medlem och jämför preview med sparad snapshot | 80/100 %; korrekt risk, serverns värde; andra statbonusar påverkar inte STR-mall |
| M-02 | P0 U/C | 0 %, precis under/vid 40,60,80,100, över 100; difficulty 0 eller negativ | Begränsad chans, risk följer samma råvärde; icke-positiv difficulty avvisas i katalog |
| M-03 | P0 U/I | Styr draw under/vid p och nära 1; p=0, p=1 | Alla gränser följer definierad draw-konvention; 100 % alltid success och 0 % alltid failure |
| M-04 | P1 U/E | Effektiv STR 11/difficulty 16 och 99,99 %-fixture | 68,75 % rå; visning 68,7 % enligt arbetsmodell; aldrig falskt Guaranteed |
| M-05 | P0 I/E | S1 success vid due, läs om rapport flera gånger | +10 guld, +15 member XP, +5 guild XP exakt en gång; korrekt medlem, tillgänglig, report lässtatus separat |
| M-06 | P0 I/E | S1 failure vid due | Inget ordinarie guld, ingen guild XP; +3 member XP i fixture; recovery 5 min, logisk failure-text; ingen permanent skada |
| M-07 | P1 I/M | S5 explicit partial loot och S6 oskadd failure | Endast definierat partiellt byte; oskadd Available; likvärdig failure utan partial ger 0 ordinarie reward |
| M-08 | P0 I/E | F6: nå beslut när offline, öppna direkt respektive efter 7d | Awaiting Decision från due; inga slutliga rewards före val, exakt samma val/risker; ingen bestraffning för väntan |
| M-09 | P0 I/E | S2 end-choice start före deadline; öppna långt efter due | Inget beslut före slutet; paus automatiskt vid due; deadline och frånvaro ändrar inte utfallet |
| M-10 | P0 I | F6: välj option utan extra tid | Beslut registreras en gång, resolve med rätt modifierare; reward först vid slutligt resultat |
| M-11 | P0 I/E | F6: välj option +2 min långt efter due; stäng app | Extra fas börjar vid accepterad beslutstid och varar 2 min; medlem låst hela fasen, ingen reward i förtid |
| M-12 | P1 U/I/E | Känd/nyupptäckt side option: rätt/fel klass och strax under/vid attributkrav | Main fortfarande möjlig; endast behörig medlem får välja side; server avvisar otillåtet val |
| M-13 | P0 U/I/E | S3 med main 80 %, välja respektive avböja | Visa +2 min, 80→65 %, side chance och risk före val; avböj lämnar main 80 % och inga extraföljder |
| M-14 | P1 U/I | S3: styr main success + side success, main success + side fail, main fail | Enligt föreslagen sekvens: main först; side prövas bara vid main success, side reward bara vid side success; lås regel före implementation |
| M-15 | P0 I | Avbryt aktiv mission före due; sedan vänta återresa; försök starta under återresa | Ingen reward/XP/item; Returning, rätt tid enligt config; därefter Available; gammalt event ingen effekt |
| M-16 | P0 I | Avbryt exakt vid/efter due medan worker ligger efter | Redan förfallet utfall/decision kan inte rullas tillbaka; AwaitingDecision-avbrott policy måste låsas före särskilt test |
| M-17 | P1 I/M | Parametrisera varje missionsmall och alla nåbara option/outcome-varianter med styrd slump | Rapportens text, relevant färdighet, reward, konsekvens och tidsåtgång motsvarar faktiskt branch; inga otillåtna skador/död |
| M-18 | P1 I/E | M021–M026; hoppa över 2–8h i testklocka med rätt medlem | Samma motor för varje duration; rätt behörighet, deadline saknas, utfall från respektive mall; ingen separat expeditionslogik |

### 6.5 Ekonomi, föremål och annonsalternativ (K/A)

| ID | Prio/nivå | Förutsättning och handling | Förväntat resultat |
| --- | --- | --- | --- |
| K-01 | P0 I | F3: köp giltigt item med exakt saldo, otillräckligt saldo, inaktuell quote | Giltigt köp atomiskt; övriga nekas/ny quote; aldrig negativt saldo eller gratis item |
| K-02 | P1 I/E | Köp fast sortiment upprepade gånger och roterande lager 1 två gånger | Fast sortiment obegränsat; roterande andra köp avvisas; rotation enligt beslutad tid |
| K-03 | P0 I | Utrusta item på A, flytta till B, försök utrusta två på B | Samma instans på högst en medlem; högst 1 item per medlem; ersättning/avvisning enligt vald UI-policy; gratis flytt |
| K-04 | P0 I | Utrustning på ej Available medlem; prova sälja, flytta, byta | Nekas utan mutation; aktiva snapshotvärden oförändrade |
| K-05 | P1 U/I | Köp item pris 30, sälj 15 enligt arbetsvärde, prova sälja igen; jämför loot-policy | Exakt definierat returpris och 1 avyttring; ingen lönsam omedelbar köp/sälj-loop; lootpolicy verifieras när fastställd |
| K-06 | P1 I/E | Mission ger item, läs inventory; äg många items | Unik iteminstans i gemensam guild-inventarie; ingen oavsiktlig maxkapacitet eller durability |
| K-07 | P1 U/E | Inspektera utrustning före köp/utrustning; jämför effective och base | Bonus synlig, rätt attribut, ingen förändring av basstat eller träningskurva |
| A-01 | P0 I/E | Verified testreceipt för recovery och return, var för sig | Endast avsedd aktivitet avslutas direkt; gammalt due-event no-op |
| A-02 | P0 I | Verified testreceipt för board- respektive kandidatre­fresh, repetera receipt | Exakt en effekt; ingen annan guild eller aktivitet ändras; gamla rotationer ej förbrukade igen |
| A-03 | P0 I/E | Avbrutet/ej verifierat/utgånget kvitto enligt adapterkontrakt | Ingen effekt eller falsk bekräftelse; normal väntan fungerar |
| A-04 | P0 I | Ändra guild, action eller target i kvitto; återspela godkänt kvitto parallellt | Alla felaktiga scopes avvisas; högst en konsumtion |
| A-05 | P1 E/M | Spela från noll utan annonser; avböj uppdrag och vänta, återhämta naturligt | Progression möjlig; inga obligatoriska visningar eller låsta kärnfunktioner |
| A-06 | P0 R/I | Försök aktivera testreceipt/debugadapter i produktionslik live-konfiguration | Avvisas; live-integration kräver separat test av vald leverantör, verifiering och policy före publik release |

### 6.6 Realtid, beständighet och samtidighet (R)

| ID | Prio/nivå | Förutsättning och handling | Förväntat resultat |
| --- | --- | --- | --- |
| R-01 | P0 I/E | Start S1 T0; stäng båda klienter; återkom efter 7h, med worker på | Logiskt slut T0+5min, korrekt reward och report redan sparade; ingen claim |
| R-02 | P0 R/I | F6 plus annan mission/träning; stoppa worker, hoppa 7d, återstarta och catch-up | Alla förfallna självständiga events bevaras, rätt kronologi; pending kvar och ostraffat; ingen förlängd recovery från sen worker |
| R-03 | P0 I | Två enheter startar samma medlem med olika offer vid barriär | Exakt ett lyckat startkommando, ett upptaget-fel; ingen förlorad annan slot |
| R-04 | P0 I | Två enheter startar samma offer med olika lediga medlemmar | Exakt en start; andra medlemmen förblir tillgänglig |
| R-05 | P0 I/R | Två workers + API-catch-up löser samma mission samtidigt | En outcome/rapport/reward bundle; XP, items och ledger exakt en gång |
| R-06 | P0 I/R | Felinjektion efter ledger-insert men före XP/rapport-commit; starta om | Rollback hela transaktionen; retry exakt ett komplett utfall, inga halva grants |
| R-07 | P0 I/R | Commit genomförs, svar/process försvinner; identisk client_request_id retry | Samma receipt/resultat; inget dubbelköp/start/reward; samma ID med annan payload nekas |
| R-08 | P0 I | Två rekryteringar till sista medlemsplatsen med konkurrerande saldo | Högst en genomförd, korrekt saldo och roster; ingen restmutation |
| R-09 | P0 I | Två köp för sista guld/lagerslot; dubbel sell; samma item flyttas till A/B | Aldrig negativt saldo/lager, dubbelt ägande eller dubbla återbetalningar |
| R-10 | P0 I | Två olika option-commits för samma pending decision | Exakt en accepterad option och en påföljande fas/resultat, andra avvisas |
| R-11 | P0 I | Konkurrerande start/decline/refresh/expiry vid gräns; test av båda ordningar | Atomisk giltig slutstate; inga dubbla slots/utgångna starts, eventuell avvisning förklaras |
| R-12 | P0 I | Verified ad och naturlig recovery due samtidigt; två likadana receipts | Aktiviteten avslutas en gång; efterföljande aktivitet berörs inte |
| R-13 | P0 I/E | Manipulera klientklocka +/− 24h, tidszon/DST; offlinecache | Faktiska UTC-regler oförändrade; visning synkas; ingen klientgenererad reward |
| R-14 | P0 I/E | Stäng nät vid mutation före/efter commit, öppna igen | Inget falskt success; auktoritativ status efter synk; säkert retry |
| R-15 | P0 I/R | Flera events samma due och efterföljande recovery, decline, urgent, rotation; processa i olika batchstorlek | Stabil definierad ordning; samma logiska slutstate/ledger, ingen dup eller borttappad event |
| R-16 | P0 I/R | Catch-up backlog större än worker-batch, samtidiga nya kommandon | Korrekt sync/retry, inga kommandon på föråldrad state; fullständig senare catch-up |
| R-17 | P0 R/I | Process dör efter event-claim innan commit; lease löper ut | Event återtas enligt policy; ingen permanent låsning eller dubbelt utfall |
| R-18 | P0 I | Replay av definierad händelsekedja och jämför saldo mot ledger, grants mot reports och aktivitetslås | Alla invarianter nedan uppfyllda för varje steg |

### 6.7 Serveråtkomst, historik och kompatibilitet (S/V)

| ID | Prio/nivå | Förutsättning och handling | Förväntat resultat |
| --- | --- | --- | --- |
| S-01 | P0 I | F5 försöker läsa/ändra alla F1:s guild/member/offer/run/item/report/receipt-ID | Auktoriseringskontroll för varje endpoint; ingen annan guilddata eller mutation läcker |
| S-02 | P0 I | Oautentiserad, utgången/återkallad session; testa läsning och mutation | Nekas enligt vald auth-kontrakt; inga privata data, inga effekter |
| S-03 | P0 I | Klient skickar eget pris, XP, chance, duration, state, RNG-seed eller negativt antal | Avvisas eller ignoreras enligt schema; endast servervärde används; ingen cheatgrant |
| S-04 | P1 I/E | Guildnamn/texter med kontrolltecken, markup och extrem längd; validering | Ingen skriptexekvering, ingen felaktig lagring; tydliga valideringsgränser när fastställda |
| S-05 | P1 R/I | Upprepa ogiltiga/duplicerade anrop och överbelasta en guild i staging | Vald begränsningspolicy skyddar andra guilder; säkra fel, ingen privat loggdata |
| V-01 | P0 I/E | Success, failure, val; öppna historik från två enheter, ändra lässtatus | Rätt immutable namn, deltagare, reward, XP, följd, val; läsning ger aldrig belöning |
| V-02 | P0 I | Avskeda tidigare deltagare och ändra catalogue-text efter slutförd run | Historik kan fortfarande visa ursprunglig deltagare och faktiskt tidigare utfall |
| V-03 | P0 I/R | F7: publicera versionsändring av duration, difficulty, rewards och text medan aktivitet pågår | Aktiviteter/offer använder snapshotpolicy, klart utfall orört, ny generering använder ny version |
| V-04 | P0 I/R | F7 med pending side choice, publicera ny variant eller avpublicera mall | Gamla giltiga val kan slutföras med bevarade versioner; ingen ny utgivning av borttagen mall |
| V-05 | P0 I/R | Migrera kopia av gammal sparfil till ny schema-version och kör E2E | Inga tappade items, XP, events eller history; nya fält säkra; återställningsrutin övad |
| V-06 | P0 R | Avbryt migration mitt i/felaktigt schema; verifiera backup/restore i isolerad miljö | Ingen halv korrupt live-state; dokumenterad säker rollback eller roll-forward; återställning verifierad |
| V-07 | P1 I | Ändra valbara nivåkurvor, medlemsslot policy och balansvärden | Vid godkänd migreringspolicy: gammal intjänad progression bevaras; inga negativa saldon eller tvångsmedlemsförluster; blocked tills policy låst |

## 7. Datadriven skalbarhet och innehålls-QA

Skalbarhet omfattar **både** ny funktionalitet/innehåll och teknisk last. De ska verifieras var för sig.

| ID | Prio/nivå | Handling | Förväntat resultat |
| --- | --- | --- | --- |
| C-01 | P0 C | Validera hela katalogen: M001–M026, items, class, stat, språknycklar, outcome/option-referenser | Unika stabila ID:n; fullständiga, typkorrekta beroenden; inga okända stats/klasser eller brutna referenser |
| C-02 | P0 C | Inför syntetisk mall med negativ belöning, duration≤0, invalid difficulty, tom required text, fel effect-handler | Katalogen nekas i CI med exakt felställe; befintlig version fortsatt användbar |
| C-03 | P1 C/I | Lägg till S4, ny syntetisk klass, profil, kandidat och exklusiv mission, utan ny generisk handler | Valideras; rekrytera, träna, matcha hårda krav, starta, belöna; endast testdata ändrad |
| C-04 | P1 C/I | Avpublicera S4 ur nya pooler medan gammal syntetisk medlem, run och historik finns | Ingen ny S4-rekrytering; befintliga data och aktivitet giltiga enligt avpubliceringspolicy; inga trasiga referenser |
| C-05 | P1 C/I | Lägg till ny kategori, flera mallar och +stat item, ändra training config | Validering/generator/UI stödjer fördefinierade typer utan motorändring; ändringen syns i nya aktiviteter |
| C-06 | P1 C/I | Generera 100 giltiga extra mallar i isolerad katalog och kör generering/resolve-smoke | Samma parametriserade validering, max fem offers; ingen hårdkodad listgräns; mät genereringstid |
| C-07 | P1 C | Kontrollera schema för framtida flera attribut/deltagare/effekter; försök aktivt ladda ej implementerad regeltyp | Utbyggnadspunkt dokumenterad; unsupported regel nekas tydligt, inte tyst slumpmässig tolkning; ingen gruppfunktion måste byggas |
| C-08 | P1 C/M | Språkgranskning av alla nåbara texter/brancher inklusive 26 mallar | Engelska och konsekvent terminologi (member, klassnamn endast där relevant); inga platshållare, fel belöningstext eller döds-/permanent skadeutfall |
| C-09 | P1 C/I | Justera urgent probability, decline delay, kandidatantal/rotation, stat- och XP-curve i testversion | Nya aktiviteter/offers följer config; ingen hårdkodad parallell konstant; old snapshots behandlas enligt TDD |
| C-10 | P2 C | Försök återanvända pensionerat ID för annan definition | Validerings-/releaseprocess fångar den semantiska förändringen; gamla referenser bevaras |

Utbyggbarhetstestets bevis: diff över testkatalogen, CI-resultat, bevarat gammalt sparläge och dokumenterad förändringstid. Ny mekanik (t.ex. verkliga flerstatseffekter, grupproll eller rasförmåga) kan kräva ny domänregel. Testet lovar inte att valfri framtida mekanik är konfigurationsfri.

## 8. UX, tillgänglighet och manuell acceptans

| ID | Prio/nivå | Scenario | Förväntat resultat |
| --- | --- | --- | --- |
| UX-01 | P1 E/M | Ny spelare utan tutorial, skapa guild och rekrytera | Nästa handling tydlig, gratis rekrytering synlig; inga obligatoriska instruktioner |
| UX-02 | P1 E/M | Återkom med ett väntande val, rapporter och ledig medlem | Guild prioriterar beslut, sedan relevanta färdiga rapporter och handlingar; direktlänk fungerar |
| UX-03 | P1 E/M | Board med urgent, 5 offers och två parallella missions | Deadline för start och duration tydligt åtskilda; aktiva separat; ingen felaktig timer under noll |
| UX-04 | P1 E/M | Välj behörig/obehörig/upptagen medlem; erbjudande med sidomål | Chans/risk/krav/konsekvens och varför knapp spärras framgår; UI och server stämmer |
| UX-05 | P1 E/M | Avbruten träning, recovery, return, expired offer och pending | Olika textstatus, ingen negativ räknare, ingen färg som enda signal |
| UX-06 | P1 E/M | Testa alla primära vyer i browser-/enhetsmatris | Ingen oavsiktlig horisontell scroll för huvudbeslut; läsbar text, tillräckliga klickytor, inget dolt kritiskt innehåll |
| UX-07 | P1 M/E | Full första spelresa keyboard-only och 200 % zoom | Synligt fokus, logisk tabbordning, namngivna kontroller, läsbar UI; dialoger kan hanteras utan mus |
| UX-08 | P1 E/M | Nätfel, inaktuell quote, annons avbryts, syncing | Begripligt engelskt fel/återhämtningsval; inget felaktigt kvitto på success |
| UX-09 | P1 E/M | Läs rapport utan claim; visa guld och XP före/efter läsning | Reward redan erhållen; lässtatus får ändras men inte ekonomi |
| UX-10 | P2 M | Fem offers, stor lista/historik, framskjutna nivåer | Begriplig informationshierarki, navigation och scroll; mått mäts i faktisk build |

WCAG-baserade grundkontroller (etiketter, kontrast, fokus, status, tangentbord) är föreslaget kvalitetsarbete, inte påstående om certifierad överensstämmelse. Full tillgänglighetsgranskning inför publik release.

## 9. Robusthet, egenskapstest och prestanda

Invarianter som ska verifieras efter varje accepterat kommando och förfallet event i genererad sekvens:
1. Gold balance = startbalance + summan av commitade ledgerposter; aldrig negativt.
2. Varje reward-grant key högst en gång, varje slutlig run högst en slutrapport, rätt recipient. En pending run har ingen slutlig reward-bundle.
3. En medlem högst en blockerande aktivitet och högst ett item; iteminstans ägs av exakt en guild/placering; ingen dubbel ägare.
4. Inga fler än fem väntande offers, max en väntande urgent, varje offer har högst en run. Förbrukade/utgångna IDs kan inte startas om.
5. Ingen retroaktiv permanent statförlust från BDD-balansering; träning slutförs högst en gång; avbrott ger noll +stat eller mission reward.
6. XP och nivåer följer kurvor och bevarar överskott; inga roller från annan guild; rosterkapacitet vid rekrytering. En guild med tidigare rekrytering kan inte avskeda sista medlemmen.
7. Events är ordnade och kan avvecklas utan permanent blockerad state när dess förutsättningar uppfylls. Pending decision undantas från automatisk finish.

R-19 (P0 R/I): kör seedade sekvenser av start, train, cancel, decision, köp, sälj, decline, time jump, refresh, replay och avsiktligt ogiltiga kommandon. Förslag: 100 seeds × 100 handlingar i nattlig svit; vid fel minimera sekvens och behåll reproducerande seed som regression. Kör 20 seeds × 30 i snabb svit. Kontrollera invarianterna efter varje commit och avvisning.

R-20 (P1 U): kontrollera statistiskt att chance-draw ger rimlig kalibrering vid p=0, .4, .6, .8, 1 och urgency .05 när tillåten. Fasta seeds, minst 10 000 oberoende draws per inre p, föreslagen tolerans 4 standardavvikelser sqrt(p(1-p)/N) runt förväntad andel. Exakta gränstest är primära; statistiskt utfall är sekundär indikator, inte en garanti för spelupplevelsen. Mät endast behöriga nygenereringar för urgency, inte andelen synliga offers.

| ID | Testlast | Föreslagen acceptans (från TDD där angivet) |
| --- | --- | --- |
| P-01 | 1 000 syntetiska guilder, 100 samtidiga aktiva klienter, blandning läs/start/resolve; steady state efter 5 min uppvärmning, 20 min mätning | p95 för enkla serveranrop under 300 ms, scheduler lag under 30 sek vid normal last, noll integritetsfel |
| P-02 | Burst av samtidigt förfallna missions/träning och lång offline-catch-up; lägg till 100/1 000/10 000 events, mät stegvis | Ingen tappad event eller duplicate grant, backlog minskar vid utebliven ny tillförsel; rapportera p95, max lag och catch-up duration; fast tidsbudget beslutas efter baslinje |
| P-03 | Stegvis last över baslinjen, server/workeromstart och databasanslutningsfel | Kontrollerad återhämtning och backpressure, inga delvis skrivna transaktioner; rapportera återställningstid och felandel |
| P-04 | Första användbara Guild-vyn på avtalad mobil-/nätverksprofil inklusive initial API-läsning | Cirka 2 sekunder som TDD-mål; dokumentera kall/varm cache, RTT, enhet, version och miljö; mät båda |
| P-05 | Migrera och återställ kopia av DB med aktiva guilder; jämför balans, count, eventstatus, rapporttext | 100 % verifierade invariants på testdataset; mät RTO/RPO och avtalad restorepolicy före publik release |

P-01 mål gäller definierad testinfrastruktur, utan extern autentisering/ovanlig lång catch-up för enkla API-anrop. Logga CPU, minne, DB connections/locks, query- och API-latens, felandel, event queue/lag, throughput, maskinprofil, workerantal, build och innehållsrevision. Skilj revisionskonflikter (förväntade avvisningar) från serverfel. Testvolymerna är startmål, inte prognoser eller bevisad driftkapacitet. Kostnads-/lastmål ska revideras när hosting är vald.

## 10. Balans-QA och speltest

Korrekt kod kan ändå ge dåligt spel. Funktionell QA kontrollerar att reglerna följs, balance QA om reglerna ger önskat utfall. Behåll de tidigare simuleringarna reproducerbara. Ny simulatorversion eller riktig headless domän kan jämföras mot samma seeds/scenarier; inga tysta ändringar av gamla resultat.

| ID | Profil | Försök och mätning |
| --- | --- | --- |
| B-01 | Aktiv start | Första 5/30/60 min, första rekrytering/mission/investering; jämför med BDD-riktmärken |
| B-02 | Sporadisk | Tre korta besök/dag och ett/dag, 24–72h frånvaro; jämför 2–8h missions med korta; pending ger inget tidsstraff |
| B-03 | Rekrytering först | Jämför antal medlemmar, lyckade uppdrag, guild XP, guld |
| B-04 | Utrustning först | Jämför effektiv stat, chans, investeringstid, guld/h |
| B-05 | Träning först | Jämför basstat, tid sysselsatt, långsiktigt tillgängliga uppdrag |
| B-06 | Blandstrategi | Jämför alla ovan; fånga dominerande mekanik och rimliga avvägningar |
| B-07 | Otur/låg kassa | Styr upprepade failure, illa anpassad board, avböj, träna, återhämta utan ads; kontrollera möjlig väg tillbaka |
| B-08 | Exploit-hypoteser | Start/cancel för gratis offer-cycling, återresa/annons, intro-farming, instant buy/sell, rotation; mät faktisk vinst och möjlighet till missbruk; justera policy först efter granskning |
| B-09 | Sidomålsval | Jämför main-only och side-risk mot belöning, extra tid, återbesöksmönster; inte enbart expected gold |
| B-10 | Lång progression | Simulera 1/7/30 dagar, högre nivåer; guldproduktion/sinks, tillväxt, andel svåra/behöriga missions, återhämtningstid, XP och trend för ekonomisk inflation |

Metodik: minst 200 seedade spelveckor per kombination av strategi/besöksprofil som start för jämförande analys, matchade seeds där meningsfullt, rapportera median, p10/p90, variation, antal misslyckanden, initialt olämpliga offers, guld, Member/Guild Level, aktiv/väntetid och andel spel där målet inte nås. Längre perioder separat. Exakt urval anpassas efter kostnad och osäkerhet. Dokumentera förenklingar (simulatorn är inte UI/server). Inga godtyckliga krav på att olika strategier måste få identisk vinst. Om samma strategi dominerar de flesta måtten i flera profiler, eller en ad-fri väg tillbaka saknas, öppna design-/balansärende. Permanent softlock är funktionell blockerare; långsam men fungerande progression är balansfråga.

Riktmärken från BDD: första klara uppdraget cirka 5 min, första investering omkring 30 min, två medlemmar eller en bättre utrustad medlem cirka 1h, möjlighet Guild L2 första dagen, etablerad guild första veckan. Inte tidslås eller bindande SLA. Analysera även de längre uppdragens ekonomiska effekt, som tidigare simulering observerade.

### Första interna speltestet (föreslagen studie, efter fungerande build)

Hypotes: målgruppen upplever att korta besök ger meningsfulla strategiska beslut och att offlineprogression lockar till återbesök utan stress. Testgrupp ca 5–8 personer inklusive användaren; begränsat explorativt urval, inte statistiskt representativt. Ge deltagarna samma build och initiala instruktioner, frivillig tutorial om senare implementerad. Inga coachade val. Mät första sessionen (ca 10–15 min), återbesök efter några timmar och under 1–3 dygn; verkliga tider kompletterar accelererad testmiljö. Inga testboosts blandas med naturlig progression.

Uppgifter: grunda guild, rekrytera, tolka uppdragschans, starta aktivitet, återkomma och läsa rapport, jämför träning/investering, gör ett sidomålsval, bedöm urgent deadline. Testobservatör antecknar tid till nästa handling, antal avbrutna/oklara steg, hjälpbehov, om risk/deadline förståtts, egenvald prioritering, återbesöksmönster, frustration och vilken investering de vill göra härnäst. Fråga efteråt: Vad försökte du uppnå? Vad var svårt att förstå? Varför valde du den aktiviteten? Skulle du vilja öppna igen? Varför?

Initiala UX-riktmärken för diskussion: minst 4 av 5 kan själva hitta första rekrytering och starta ett uppdrag, minst 4 av 5 förstår deadline och en tydlig riskmodifierare efter exponering, inga oavsiktliga permanent blockerade lägen. Rapportera råa antal för faktiskt urval; inte effektmått för retention eller marknadsvalidering. Om tillgänglig funktion inte dök upp i naturligt speltest, använd separat scenario och märk resultatet.

Insamling: frivilligt deltagande, syntetiska testkonton/anonymt ID, endast relevanta anteckningar. Föreslagen minimal eventlista: guild_created, recruited, offer_started/declined/expired, activity_finished, choice_selected, report_opened, item_bought/sold/equipped, training_started/finished/cancelled, session_returned, ad_result (teststub). Ingen rå persondata eller extern analytics behövs. Inget obligatoriskt reklamtest med riktiga annonser.

## 11. Från funktion till release · kvalitetsgrindar

Teststrategi ska byggas in i varje milestone, inte vara ett stort avslutande arbete.

| Grind | Krav för att passera | Bevis |
| --- | --- | --- |
| Q0 · Ready | Krav och test-ID spårbara, fixtures/oracle, regler för berörd funktion bestämda, out-of-scope markerat | Story med acceptance criteria och QA-granskning |
| Q1 · Domain/core | Samtliga relevanta P0/P1 unit/content checks Pass; ingen trasig referens; riskgränser | CI + katalogversion |
| Q2 · Vertikalsnitt | G-01/03, T-01, O-03, M-01/05/06, R-01/03/05/06, S-01, V-01 i verklig DB/UI där relevant | Core loop: skapa → rekrytera → mission/träning → rapport/belöning → nytt beslut |
| Q3 · Intern spelbar kandidat | Alla in-scope P0 och P1 funktionella/regressionstest Pass; release-kritiskt E2E/UX klart; P0 concurrency/migration/catch-up verifierat; content validerat; inga blockerande eller kritiska defekter | Versionsmärkt staging-build, QA-rapport, dokumenterade uppskjutna fall |
| Q4 · Intern speltestiteration | Planerade balansexperiment och observationer rapporterade; problem prioriterade; poster som inte nått arbetsriktmärken motiverade | Simulation/playtest report, PO-beslut |
| Q5 · Publik release (senare) | Live-auth/ad/hosting-policy och säkerhetsgranskning, real device, restore/monitoring, lastmål och support/incidentplan godkända; inga öppna P0/P1 funktionella blockerare | Separat release-godkännande; inte en del av första prototypen |

Grindar gäller endast funktioner som faktiskt ingår i den namngivna milstolpen; testfall markerade Deferred får inte räknas som godkända. Blocked P0/P1 i scope hindrar grinden. Funktionell test-pass = observerad uppfyllelse av specificerat krav, inte en magkänsla. Passandel är pass/(pass+fail) för körda och redovisas tillsammans med antal Not Run/Blocked/Deferred så att 100 % inte döljer låg täckning. Alla P0/P1 i scope måste exekveras, 100 % Pass för funktionell kandidat; avsiktligt justerbara balansmål dokumenteras separat. Inga automatiska undantag för integritet, auktorisering eller dataförlust. P2-fel får skjutas upp med konkret åtgärdsplan och PO-godkännande. Staging ska kunna återställas och samma CI-build identifieras exakt.

Coverage-mål (rekommendation): 100 % spårbarhet från kärnkrav till minst ett test, 100 % kritiska state transitions och negativa vägar, initialt sikta på 85 % branch coverage i rena domänregler när de byggts; systemkritiska gränser måste testas även om coverage-siffran nås. Inget generellt krav att testa varenda UI-rad. Ett robust test är viktigare än siffran.

## 12. Defekthantering, regression och arbetsflöde

| Severity | Exempel | Åtgärd |
| --- | --- | --- |
| S0 Blocker | Kan inte använda core loop; data skadad/obehörig åtkomst | Stoppa release och relevant utveckling, isolera incident, åtgärda och regressionsverifiera |
| S1 Critical | Dubbla belöningar, permanent softlock, tappad aktivitet, felaktig deadline stänger ute giltig start | Stoppa berörd grind, omtest och full relevant regression |
| S2 Major | Viktig funktion bruten eller missvisande UI; säker workaround finns | Prioritera inför berörd release; in-scope P1 måste passera |
| S3 Minor | Text-/layoutproblem, icke-blockerande UX, mindre avvikelse | Backlog, planerad fix |
| Balance/Design | Progression för snabb/långsam, ointressant sidomål där regeln är korrekt | Systems/Game Designer analyserar, PO godkänner ändring, nya baslinjer och regression |

Buggrapportmall:
- ID/titel, build/commit + catalog/rules/schema-version, miljö/enhet, UTC, testfall/krav.
- Förutsättningar/fixture/seed, exakt steg, förväntat och faktiskt resultat, frekvens och reproducerbarhet.
- Bevis: redigerade loggar, request/event-ID, relevant screenshot eller ledger-diff utan persondata.
- Severity, priority, ansvarig roll, status Open → Triaged → In Progress → Ready for Retest → Verified/Closed (Reopened vid behov), eventuell workaround, relaterad regression.
- Ingen bug stängs enbart för att kod är skriven. QA återkör det gamla felsteget och angränsande fall, dokumenterar resultat och build.

Testkörningsprotokoll: run_id, test-ID & version, milestone/buildhash, data/seed, environment, testtyp, start/slut, expected/actual, status Pass/Fail/Not Run/Blocked/Deferred, defect ID, bevis, reviewer. Spara summary per CI/staging-release. Quarantine för flaky test får inte dölja P0; åtgärda nondeterminism, kör igen efter fix, ange att ursprungligt test fallerade. För varje bekräftad regression: nytt eller förbättrat test innan fix godkänns.

Föreslagen repoorganisation (ingen kod nu): tests/unit, tests/content, tests/integration, tests/e2e, tests/resilience, tests/fixtures, tests/balance; docs/qa/test-plan, docs/qa/runs. Stabil test-ID följer med vid filflytt, separera testkatalog från produktionskatalog. PR-checklist: krav-/test-ID, uppdaterade fall, config-migration, negativa vägar, CI och review, inga debugvägar i produktionsartefakt. Automation kan ligga i generiska workflows; konkret repo/CI väljs i nästa steg.

## 13. Spårbarhet till projektets krav

| Kravfamilj | Test-ID | Baslinje |
| --- | --- | --- |
| Guild start, rostercap, valfri rekrytering | G-01–G-09, R-08, UX-01 | Studiostart § Grunda/Rekrytering/Avsked |
| Attribut, level, separat XP, träning | G-10–G-12, T-01–T-06, M-01–M-06 | Studiostart träning/ekonomi, BDD §2–6 |
| Board, deadline och tillgänglighet | O-01–O-14, R-03/04/11, UX-03/04 | Studiostart uppdrag, TDD §9 |
| Val, sidomål, konsekvens, offline | M-08–M-18, R-01/02/10/15/16, UX-02/05 | Studiostart uppdrag, BDD §8, TDD §8–10 |
| Guld, utrustning, rotation och frivillig reklam | K-01–K-07, A-01–A-06, R-08/09/12 | Studiostart utrustning/reklam, TDD §10 |
| Beständighet, exactly-once effect, ägarskap | R-01–R-19, S-01–S-05, V-01–V-07 | TDD §5/7/8/10/14 |
| Skala innehåll och versioner | C-01–C-10, V-03–V-07, P-01–P-05 | TDD §6/7/14/15 |
| Enkel text-UI, återbesök och engelska | UX-01–UX-10, C-08 | UX v0.2 §1–10 |
| Balans och valfri progression | B-01–B-10, R-20, A-05 | BDD, tidigare simuleringar, Studiostart |

I implementationsbackloggen får varje story länka till berörda krav och test-ID. Testplanen versioneras när ett faktiskt produktbeslut ändras. Gamla tester som täcker upphävda regler arkiveras med orsak, t.ex. den upphävda sluttidsdeadlinen; ersätt inte krav genom att bara ändra förväntat värde.

## 14. Ansvar och öppna beslut

Roller är ansvarsområden i en liten studio, inte påstående om bemannat team.
- Product Owner (användaren): godkänner spelregler, avgränsningar, prioriteringar och större balance/release-beslut.
- Technical Director/Gameplay Engineer: testbar implementation, beständighet, säkerhet, CI, fix och tekniska beslut.
- QA Lead: testdesign, riskklassning, reproduktion, oberoende kontroll och rapport om go/no-go.
- Systems/Economy Designer: config, balansoracle, simulationsresultat och justeringsförslag.
- UX Designer: flöden, tillgänglighet och observerad begriplighet.
- Producer: koppla testplan till milstolpar, håll release scope realistisk, dokumentera blockerare.

Följande är inte ännu fastslagna krav och berörda testdelar måste hållas Blocked eller parametriseras tills beslut finns:
1. Namn/banner-regler och autentiseringsmetod; exakta session-/felkontrakt.
2. Fallback vid få/inga giltiga offers och Refresh med väntande cooldown-plats; exakt generator/viktning och vad som händer med intro före start vid refresh/decline.
3. Avbrott från AwaitingDecision; återresans tidsformel och historikpost för avbrutna runs. Prioritet vid exakt lika server-eventtid i alla fall utöver startdeadline.
4. Krav på sidomålets bas- kontra effektiva attribut, side-roll ordning och innehållsspecifika risker; modellerna i BDD/TDD är arbetsförslag.
5. Exakta avrundningar, prisquote/referenspris för loot, utrustningsbyte vid full slot och roterande shopperiod.
6. Kurv-/kapacitetsändring för befintliga guilder och migration av redan intjänad XP; bevarande av historik och aktiva aktiviteter är krav.
7. Reklamleverantör, begränsningar och test/live-kontrakt; full integration efter beslut. Unika progressionserbjudanden och tutorial skjuts upp om inte milstolpen kräver dem.
8. Hosting, budget, CI, tolerans för last och återställning, slutlig målplattform/browserstöd; mätmål i planen är rekommendationer.

Dessa behöver inte alla vara lösta för att starta all teknisk etablering. En story får däremot inte implementera en oklar regel utan uttryckligt beslut för just den funktionens Q0.

## 15. Leverans och nästa steg

QA-design v0.1 färdig som arbetsunderlag. Den innehåller en katalog av planerade, prioriterade och spårbara testfall med fixtures, väntade utfall, kvalitetsgrindar, regression, race/fault tests, migrering, balans och speltest. Inga testfall har körts på fungerande spel; tidigare balanssimuleringar är inte QA-pass. Planen innebär inte att spelkoden eller skalbarheten är verifierad.

Nästa steg: **Production Plan & Development Backlog v0.1**. Dela arbetet i små milstolpar; bygg och verifiera ett tunt vertikalsnitt först, därefter de övriga besluten. Koppla stories till krav och QA-ID, planera repo/branch/CI, miljöer och godkännandepunkter, identifiera beroenden och öppna beslut. Ingen spelkod förrän byggstart godkänts.
