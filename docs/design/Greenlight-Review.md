# Greenlight Review v0.1 · Guildmaster

> **Läsanvisning 2026-12-23:** Detta är ett daterat design- och förproduktionsunderlag, inte aktuell projekt- eller teststatus. DEV-001–022 är accepterade inom sina respektive avgränsningar; MS2 pågår och DEV-023/Q2 är nästa steg. För aktuell implementation, avgränsningar och bevis se [roadmap](../ROADMAP.md), [QA-index](../qa/README.md) och [senare beslut](../decisions/README.md). Texten nedan beskriver den ursprungliga planeringen; ändra inte beslutade spelregler utifrån äldre förslag.
>
> Den villkorliga rekommendationen nedan är den ursprungliga granskningen; Product Owner godkände etablering och MS0-grinden passerade senare i [PR #5](https://github.com/jerryokab/guildmaster/pull/5#issuecomment-7942787604).

**Granskningsdatum:** 2026-12-21 · Förproduktion  
**Rekommendation:** CONDITIONAL GO – förproduktionsunderlaget är tillräckligt för avgränsad teknisk etablering (MS0), efter Product Owner-beslut och uppfyllda startvillkor. Ingen godkänd byggstart, genomförd kodimplementation, QA-pass, extern specialistgranskning eller publik release påstås.

**Beslutande:** Product Owner (användaren). Granskningen är utförd av assistenten ur alla definierade specialistperspektiv, inte av separata anställda eller externa testare.

## 1. Underlag, granskningsmetod och beslutskriterier

Granskad baseline: Spelprojekt-Studiostart v0.91; Balance Design Document v0.1; Content Package v0.1 + Long Missions v0.1; Balance Simulation Reports v0.1/v0.2; UX Design Document v0.2; Technical Design Document v0.1; QA Test Plan v0.1; Production Plan v0.1 och Development Backlog v0.1. Utgångspunkt är användarens beslut i detta projekt. Äldre dokument som anger föregående milstolpe eller tidigare tänkta deadlines är historiskt underlag, inte nya krav. Granskningen har jämfört regler, innehållstabeller, explicita QA-acceptanser och backloggränser; enkla lokala statiska kontroller har körts för ID, kandidatintervall och XP-formel. Ingen spelkod, liveinfrastruktur eller riktig QA-svit finns. Befintliga simuleringar jämförs enligt deras rapporterade modeller, inte nya speltester.

Grader:
- Grön: tillräckligt beslutsunderlag för aktuell avgränsning, inte färdig spelverifiering.
- Gul: konkret risk eller öppet villkor med ägare och deadline; hindrar berörd story om olöst men inte automatiskt etablering.
- Röd: blockerande för namngivet steg; får inte passera kvalitetsgrind.

Milstolpegränsen är viktig: ett Go för MS0 är inte Go för MS2, MS6 eller publik release. Vi kräver inte att alla framtida spelregler är låsta idag, bara att det finns en väg att låsa dem innan respektive story. Definition of Ready (QA Q0), QA-grindar Q1–Q5 och förproduktionsbeslut gäller oförändrat.

## 2. Executive review

| Perspektiv | Bedömning för avgränsad byggstart | Motivering |
| --- | --- | --- |
| Game Designer | Grön | Tydlig roll, återkommande val, utveckling och avgränsning; faktisk spelglädje oprövad |
| Systems Designer | Gul | Kärnregler testbara, men generator/fallback, intro, vissa samtidighets- och stategränser behöver låsas |
| Economy Designer | Gul | Rimlig arbetsbas; rapporterat guldöverskott och skillnader i besöksmönster kräver mätning |
| Narrative & Content Designer | Grön | 26 mallar, tio föremål, engelska rapporter, plausibla konsekvenser; branchgranskning vid import |
| UX Designer | Grön | Tre primärvyer och tydliga återbesök/risk/deadline; begriplighet ej testad på spelare |
| Art Director / UI Artist | Grön | Textbaserat UI och originalfantasy räcker för hypotesen; faktisk grafik uppskjuten |
| Technical Director / Software Architect | Gul | Modulär server/DB-design rimlig; teknik/ägarskap/ram inte formellt godkända, transaktionskontrakt behöver verifieras |
| QA Lead | Gul | 130 testfall/gates och spårbarhet finns; konkreta glapp i fixtures/scope och ingen exekverad spel-QA |
| Playtest / User Research | Gul | Planerad studie räcker som nästa experiment men inget bevis för återbesök eller upplevd strategi ännu |
| Game Producer | Gul | 8 milstolpar, 60 stories och 13 framtidsområden; D01, budget och kapacitet inte beslutade; stor scope måste hållas stage-gated |
| Ljuddesign / musik | Uppskjuten | Ingen ljudeffekt eller musik behövs för första kärnloop, ingen ljudproduktion förutsätts |
| Tvärgående säkerhet / drift / monetisering | Gul, senare grind | Serverauktoritet, frivillighet och teststub är krav; live auth/ad/drift är inte godkända |

Ingen identifierad designmotsägelse kräver att visionen görs om för att etablera en lokal devmiljö. Men status för D01 och formellt startbeslut är röd för extern repoetablering eller spelkod utan godkännande. Grön markering betyder bara dokumentmognad, inte att spelet fungerar, är kul eller kommersiellt livskraftigt.

## 3. Game Design – strategi, motivation och målgrupp

**Styrkor.** Spelaren fattar flera verkliga beslut utan direktstrid eller omfattande interaktion: välj medlems aktivitet, bedöm chansen, investera i fler medlemmar eller gear, träna ett attribut, riskera sidomål. Det matchar korta spelsessioner. Offlineaktivitet utan automatiska nya uppdrag gör förhandsplaneringen betydelsefull. Val kan vänta utan tidsstraff, vilket passar målgruppen. Guild XP och personlig XP är separata, statökning kräver träning, och frivillig reklam förändrar bekvämlighet snarare än obligatorisk progression. Valbar startklass i framtiden skiljs från Knight som första utvecklade klass.

**Risker.**
- Att optimera procent och tid kan bli en repetitiv menyövning när spelaren lär sig bästa alternativ. Vi har inte visat att narrativet och olika investeringsprioriteringar är tillräckliga för varaktig motivation.
- Många återkomster till mycket korta missions kan skapa en känsla av plikt; långa vanliga missions är en bra alternativ aktivitet. Ett uppdrag som väntar på beslut kan däremot hålla en medlem sysslolös länge. Det är avsiktligt men bör mätas.
- Öppen progression är inte liktydigt med oändligt innehåll. GL3+ nås i simuleringar, medan baspaketet har guildkrav max 3 och begränsat utrustningsutbud. Vi behöver inte skapa ett konstgjort endgame innan första test, men mäta när spelaren inte längre ser nästa intressanta beslut.

**Rekommendation:** föreslagen upplevelseformulering för tidigare öppna fråga i Studiostart: *Jag leder min guild genom välgrundade beslut, återkommer utan stress och känner att mina medlemmar blir mer kapabla tack vare mina egna prioriteringar.* Förslag, inte ett nytt beslut. Hypotesen verifieras först i MS2 genom självtest av core loop och i MS7 genom observerade återbesök. Ingen världskarta, stridssystem, achievements, automatiska köer, guildhall eller extra klass ska läggas till för att kompensera för obevisad kärnloop.

## 4. Systems Design – regler, startframkomlighet, skala

### Kontrollerade samstämmigheter

- Deadline: aktuella Studiostart, BDD, Content, UX, TDD, QA och backlog överens om strikt start före deadline; duration kan vara längre än startfönster. M017 har 45 min startfönster och 60 min duration. Utgången utan start = ingen reward, skada eller missionhistorik. Gamla exempel om sent anländande är upphävda.
- Fem erbjudanden max, max ett synligt urgent; aktiva missions räknas inte. Start ger direkt nytt giltigt offer om pool tillåter; vanlig decline ger 15 min i arbetsbas. Flera solon parallellt, varje member högst en blockerande aktivitet. Om senare scope ändrar cap eller typ görs det i config/regelversion, inte via nya specialcase.
- Beräkning: BDD:s XP-exempel kontrollerades numeriskt med ceil(50*L^1.5) respektive ceil(40*L^1.6) vid L=1,2,3,4,5,10,20. Samtliga tabellvärden stämmer. Ingen automatisk statbonus från level. S1/F1 80 % och +3 STR 100 % stämmer.
- Alla 85 heltalskombinationer inom Knight-intervallen STR 7–11, AGI 4–8, INT 3–7 och summan 18–22 kontrollerades. Samtliga kan klara M001 (STR difficulty 7) med 100 %. Detta är en kontroll av det föreslagna innehållets intervall, inte kandidatgeneratorns distribution eller proof of progression.
- Om intro tas bort och endast M002–M004 återstår i devpool: 76 av 85 kombinationer har minst ett av dessa tre vid 100 %, 9 har ingen garanti. Sämsta bästa chans är 6/7 = cirka 85,7 %, så alla har en behörig väg att försöka; inte bevis att varje seed eller generator är riskfri. Träning är gratis och kan höja relevant stat till garanti om erbjudande finns kvar. Den fulla innehållstavlan har även M010; vertikalsnittets minipool är avsiktligt mindre. Kravet är framkomlighet utan reklam, inte 100 % på varje tavla.

### Öppna detaljer

**GL-02 (MS2 blocker):** intro är uttryckligen frivilligt och kan avböjas; engångserbjudandet får inte farmas. Produktionsplanens M001–M004 och TDD:s generator säger att intro inte återkommer som vanlig mission men exakta refresh/decline/cooldown/fallback är öppna. Föreslå att intro markeras förbrukat när det startas eller avböjs, kan inte regenereras som återkommande; vid senare refresh ersätts vanliga erbjudanden enligt D05 och introstatus explicit definieras. Om spelaren skippar intro, behåll eller generera ett giltigt vanligt nybörjaralternativ när pool finns. Ingen garanti att alla övriga erbjudanden passar; ingen tvingad tutorial. Föreslå tom slot med förklarad retry när giltig pool saknas och tydliga tränings-/declinevägar. D05 måste beslutas för startpool innan DEV-018; komplettera full generator inför DEV-024/025. Lägg till QA-scenario där varje kandidattyp skippar intro, noll guld, ett förlopp av otur, gratis träning och senare 100 % när rätt stat/offer möts. Befintliga O-01/O-11/O-13 och B-07 utökas till denna väg (inte nytt test-ID utan QA-ändring).

**GL-03 (MS1 blocker):** högre nivå ska ha öppna XP-kurvor, men kapacitetsmilstolpar bortom tabellen GL10 måste ha definierat default; en konstant kapacitet mellan milstolpar är inte ett nivåtak. Förslag: behåll senaste cap tills nya explicita unlocks införs (ingen hårdkodad max-level); ny cap via config. D04/D10 före DEV-009, G-12. Formellt besluta konkreta avrundningar, kandidatpris, träningskurva, risketikett, p=1 exakt och test-RNG före story. Inga nya balansvärden idag.

**GL-04 (MS3/MS4 blocker):** return efter avbrott, eventuell historikpost, cancel under AwaitingDecision samt sidomålens behörighetsstat och rollordning måste låsas när de byggs. Rekommendera BDD:s 25 % förbrukad tid/minst en minut som arbetsstart, ingen belöning vid avbrott; tydlig frivillig cancel med bekräftelse om tillåts vid pending (alternativ: neka där), ej auto-cancel. Sidomålen M006/014/015 använder explicit effective attribute, main-first-side och modifierare i procentenheter. Detta är bättre enhetlig arbetsregel än att uppfinna olika bas/effective-varianter utan anledning. D06/D07; beslut krävs före DEV-028/033–036. Skydda expiry/finish exakt vid gräns. Avstå att implementera flera attribut-/deltagarsammanslagningar innan mekaniken faktiskt designats.

**Bedömning:** återanvändbar generisk modell är motiverad. Första innehållstyp behöver inte en specialmotor för långa missions; samma durationfält. Utbyggnad måste visas med syntetisk klass/testdata; full gruppmekanik och nya slags effekter kräver framtida regler, inte bara JSON.

## 5. Economy Design – granska resultat, inte bara siffror i vakuum

Tidigare modeller omfattar rapporterade 2 800 respektive 2 000 simulerade veckor, med olika antaganden; summera inte som ett enda statistiskt experiment. Den andra inkluderar tre attribut, gearrotation och längre missions. Den isolerar inte alla spelval: alla sidomål avböjs, intro genomförs alltid, reklam och verkliga användare saknas.

V2, fullbelönade långuppdrag, median:

| Profil/strategi | Första investering | Guild L2 | Gold intjänat | Kassa dag 7 |
| --- | --- | --- | ---: | ---: |
| Regelbunden rekrytering | 20 min | 39 min | 2 316 | 1 940 |
| Regelbunden utrustning | 20 min | 48 min | 2 231 | 1 772 |
| Regelbunden träning | 50 min | 8 h | 1 707 | 1 350 |
| Regelbunden bland | 20 min | 39 min | 1 946 | 1 584 |
| Sporadisk rekrytering | 8 h | 24 h 6 min | 1 026 | 719 |
| Sporadisk utrustning | 8 h | 32 h | 943 | 583 |
| Sporadisk träning | 30 h | 54 h 5 min | 547 | 261 |
| Sporadisk bland | 8 h | 36 h 6 min | 677 | 405 |

Modellen stödjer att rekrytering och utrustning båda är rimliga tidiga strategier (skillnad i median bruttointäkt ca 3,8 % relativt utrustningsstrategin vid regelbundna besök med långa uppdrag). Träning ger bättre stats men lägre tidig intäkt. Regelbunden rekrytering i originalutbud har 1 712 guld kvar; fullbelönat långt utbud ökar till 1 940 (ca +13,3 %). Kassa vid veckoslut för det senare är cirka 84 % av bruttointäkt, en kvot av rapporterade medianer, inte exakt andel för varje spelare. Fullt utrustad roster kan få få attraktiva användningsområden för överskott. Sporadisk strategi når första investering efter betydligt längre verklig tid än den regelbundna 30-minutersriktlinjen, vilket är naturligt men viktigt för målgruppen. Långa uppdrag förbättrar modellens progression jämfört med enbart korta missions, inte garanti om återbesök.

**GL-05 (valideringsrisk, MS7):** behåll preliminära fulla rewards, startpris omkring 30/30, tre stats, XP-kurvor och +3-bonus som utgångspunkt. Ändra inte innan riktig core loop kan mätas. Följ guldinkomst, utgifter, kassa, statutveckling, tid till val och andel behöriga offers. Föreslå att nästa sink är meningsfull gearuppgradering via befintligt system om faktiskt överskott motiverar det; inte nya resurser/guildhall för att lösa problem i en simulator. Testa missbruk av start/cancel och ad-refresh, köp/sälj samt upprepade loot. DEV-057–059, B-01–B-10. Säljpolicy 50 % av inköpspris/referenspris för loot och slotrotation låses D08 före MS5. Vid förslag om ändrade curves, migration för redan intjänad XP/cap D10. Ingen ändring av katalog eller simulator nu.

## 6. Narrative & Content Design – variation och logiska konsekvenser

Statiskt kontrollerat: unik följd M001–M026 = 26 uppdragsmallar (20 ursprungliga + sex långa), item-ID I001–I010 = 10 distinkta. Originalet innehåller tre urgents (M009,015,017), fem valuppdrag (M006,009,014,015,018) varav tre side. Val som berör urgent sker vid slutet; M017 är tydligt gränsfall utan val. M002 beskriver styrkerelaterat misslyckande/arm, M003 kan återvända oskadd efter att spår försvinner, M004 har logiskt intellektrelaterat misslyckande. M013 ruttkarta är narrativt resultat och skapar inte en fysisk karta. Det finns ingen permanent medlemsdöd eller skada i innehållsbasen. All spelarvänd text engelska, klassnamn endast där relevant. Ingen ny faktisk grafik krävs.

**GL-06 (före aktivering av hela katalogen):** kontrollera branchernas ordalydelse och numeriska reward/recovery på verkliga utfall. M011 och M016 ger items vid main success och får inte aktiveras med bortplockad loot före inventory/reward-implementation (Ms5). M009:s tidspress i berättelsen får inte upplevas som en dold deadline; UI och rapport ska tydliggöra att väntan aldrig straffas. Sidomålets rewardtext måste knytas till exakt branch (M015 +15 gold endast vid side success). I BDD tillåts uttryckligt partiellt byte vid failure; testfixture S5 bevisar handlern men konkreta mallar i baspaketet kan sakna sådan variant. Inget krav att hitta på ytterligare mission nu. C-01/C-08, M-07/M-17, DEV-038/040/047. Undvik att skapa generiska rapporter som alltid hävdar skada även när recovery=0.

**Bedömning:** innehåll räcker för intern alpha men ingen slutsats om långsiktig innehållsvariation, berättelsevärld eller konstnärlig identitet före speltest.

## 7. UX Design – återbesök och förståelse

Tre primärvyer Guild/Members/Missions räcker. Guild prioriterar beslut, färdiga rapporter och lediga members; rätt för målgruppen. Ny guild utan medlemmar har tydlig förstarekrytering, inte en tom statistikvy. Board visar krav, duration och individuell chans när medlem väljs, urgent startdeadline separat. Aktivitetens slutrapport läses utan claim. Textstatus för recovery, return och awaiting decision gör spelregler begripliga. Utrustningspreview och stat/base skillnad viktiga för investeringsbeslut. Håll information i flöde, undvik ytterligare huvudflikar och för tidig visual polish.

**GL-07 (före MS2 UI):** startkontrakt kan bli inaktuellt på annan enhet (member utrustning, ny state, expiry). Om serverns preview-/quote-värde ändras innan start, bekräfta inte tyst ett sämre/riskablare resultat. TDD har expected_revision/quote; gör acceptansen explicit: avvisa inaktuell quote med maskinläsbar orsak, visa uppdaterade värden, be om nytt aktivt val, även vid ändrad risk/price. Vid tid noll visa synkar/auktoritativ state, aldrig lokal reward. D02/D03, DEV-019/022/031, UX-04/UX-08/R-14. Förslagen knappplacering/sortering är inte blockerare för etablering.

**UX-mål (förslag, ej bevis):** kunna förstå nästa handling inom några sekunder, första aktivitet utan tvungen tutorial, återbesök 1–3 meningsfulla handlingar utan att läsa hela historiken. Mät begriplighet vid visad chance/side, skillnad deadline/duration, hjälpbehov, sessionlängd och tid att hitta rapport. Behåll 4 av 5 observerade som preliminärt UX-riktmärke enligt QA, inte marknadsvalidering.

## 8. Art, UI och audio

Inga kartor, bakgrunder, porträtt, egen grafik, musik, animationer eller andra faktiska spelassets krävs för vertical slice. En enkel banner med textval (färg/mönster), tydliga listor, läsbar typografi, textstatus, responsivitet, keyboard och kontrast är tillräckligt. Klassisk fantasy uttrycks i originalnamn/texter. Skilj UI layout/design tokens från domänlogik så att framtida visuell release kan byta presentation utan att påverka progression. Ingen copyright- eller asset-clearance-process för ännu ej beställda assets; inför attribution/licensregister före bild/ljudinköp. Art/UI Artist ger grönt för textprototypens nivå; Ljuddesigner deferred tills verkligt behov. UX-06/07, DEV-013, DEV-049. Ingen ny kreativ scope för Greenlight.

## 9. Technical Director, säkerhet och drift

Arkitekturen (TypeScript/React/Node/PostgreSQL, modulär monolit, persistent worker) är en rekommendation som matchar konto, realtid, transaktion och lätt utbyggbarhet. SQL-transaktioner, atomic command/reward receipts, DB constraints, guild-scoped serialisering och versionerade snapshots är viktiga. Ingen spelmotor, microservice, global queue/cache eller realtidsnätverk krävs för korta sessions; web UI kan räkna ner presentation och synka. Domänregler ska återanvändas, servern har företräde. Det finns inga bekräftade kapacitets- eller säkerhetsgarantier före implementation. Officiell versionsdokumentation, drift/providerkostnader verifieras vid val i MS0, inte en ny marknadsundersökning denna turn.

**GL-01 (blockerar etablering enligt plan):** lås D01. Föreslå att vi använder stacken ovan, nytt separat privat repo i användarens valda ägarskap, lokal utveckling först utan betald extern drift. Behöver uttrycklig PO-acceptans och faktiskt repoägande/åtkomst innan extern create; inget externt repo kan skapas utan rätt identitet och godkännande. Versionsval, framework (Fastify som kandidat), auth och hosting utforskas i MS0/D02/D11, inga betaltjänster förrän separat budgetbeslut. Om repo ännu inte kan skapas, PO kan uttryckligen godkänna lokal-only förberedelse (förändring av DEV-001 gate) men inte påstått repo klar. Startvillkor: Q0 DEV-001, tydlig ansvarig, ram och scope.

**GL-08 (MS1/MS2 blocker):** exakt data-/tidskontrakt måste stödja en transaktionsgräns för final state, ledger, item grants, XP och rapport. DEV-020 resolve och DEV-021 commit är två stories men får inte ge halv mutation; behandla resolve som ren utfallsplan fram till att atomisk commit finns. Processdöd före commit rollback; efter commit idempotent retry; recovery from due, ej worker now. Race/duplicate/stale commands måste testas i verklig DB. Konkreta D03: stable IDs, unik kommandoreceipt med payload hash, unik event/grant key, låsordning, tie-break, server auth per guild, deterministisk reprocessing och robust strategi för worker-claim/lease. TDD förstör inte gamla rewards vid balansrelease; D10 behöver en tydlig snapshot/migrationspolicy. In-flight timers/choices och immutable reports måste överleva. DEV-006/010/015/016/019–021, R-03–R-07/R-15–R-18/V-03–V-06.

**GL-09 (MS3/MS6 risk):** långt offline + upprepad urgent-expiry/refill kan skapa många syntetiska erbjudanden för en frånvarande guild. TDD har batch och rotations-epoch för rekrytering/shop; board är ännu inte exakt definierad. Mät catch-up/backlog och definiera reproducerbar, begränsad bearbetning per batch; vanliga offers och verkliga activities går aldrig förlorade. Om senare optimering av osedda urgent-erbjudanden behövs, definiera explicit policy och test av current board utan att ändra accepterade offer/deadline eller tappade rewards; ej godkänd ny mechanic. D03/D05/D11, DEV-024/026/053; R-15/R-16/P-02. Ingen global scan varje sekund.

Live auth, remote staging, secret isolation, loggar, rate limits, privacy-/account deletion, återställning och incidenthantering före riktig extern release. Föreslagen 1 000 guilds/100 samtidiga klienter, p95 <300 ms för enkla anrop och scheduler lag <30 s är testmål under avtalad miljö, inte SLA. Riktig reklamprovider och dess plattforms-/privacykrav är FUT-012/Q5. Teststub i dev/staging får aldrig nå live; fri väntan fungerar även om provider inte fungerar. Balansera frivillighet/anti-exploit innan monetisering, inte krav på reklamintäkter i alpha.

## 10. QA Lead och User Research

**Statiska resultat:** 26 mission-ID, 10 item-ID, 85 startprofiler, XP-formel som ovan. Utvecklingslistan har 60 DEV-ID i ordning. Vid framtagning verifierades 129 av 130 numrerade QA-ID med explicit backlogreferens; O-14 ligger i FUT-007 (unika progressionsuppdrag senare). Granskningen bekräftar att en sådan referens inte är exekvering eller bevis för semantisk testspecificering.

**GL-10 (MS2 testglapp):** QA O-01 förväntar max fem och intro enligt regel; i tidig vertikalsnitt får bara M001–M004 vara aktiva. Checklistan måste skilja A:s mini-board/refill när giltig pool finns från B:s fulla femslotsgenerator, och visa att skip intro är möjlig. QA M-05/S1 har specificerad recovery i failure; matcha fixture vid S1, verkliga M002 annan tid (3 min), blanda inte oracle med produktdata. T-01 ska prova samtliga stats. R-03/R-05/R-06 riktiga DB-processer, inte bara mockade services. Q2 och test scope måste vara verifierbara innan nästa milestone. Ingen "test passed" för uppskjuten branch. QA-plan v0.1 har test för synthetic partial loot och unika missions som inte är aktiva i minipool; låt dem vänta tills handler/feature ingår. Lägg ändringsnot för QA-case som förfinas av D05/D03/D07, bevara ID.

**GL-11 (MS6):** en innehållsvalidering med 100 mallar/syntetisk klass är nödvändig proof-of-extensibility, men ordet skalbart får inte tolkas som bevis för lastkapacitet. Separata dokumenterade CI/stagingbevis för C-03–C-10, migration/backup, R/P-suite; ingen publik release om auth/live receipt/restore inte kontrollerats. Alla in-scope P0/P1 måste passera före Q3. P2-fel behöver uttryckligt PO-beslut för uppskjutning; inga undantag för dataförlust/ägarskap.

**Research:** QA:s planerade 5–8 deltagare, första session 10–15 min och 1–3 dygn naturliga besök är en explorativ studie. Observera utan coachning; testbesök kan inte bevisa retention eller kommersiell efterfrågan. Fånga tid till första val, återbesöksavsikt, risk/deadlineförståelse och självvald investering. Mät om användaren faktiskt kan fatta nya beslut, inte bara om hen klickar på rätt meny. Inget deltagaråtagande ännu. Genomför före beslut om att utöka innehållsmängden efter alpha. Ingen förproduktionsefterhandsgranskning ersätter faktiska testpersoner.

## 11. Producer – genomförbarhet, scope och kvalitetsgrindar

Åtta milstolpar är väl ordnade: etablering, domän, vertikalsnitt, uppdragsoperationer, beslut, ekonomi, intern kandidat, intern validering. 60 numrerade DEV-stories ger spårbarhet och 13 FUT-områden skyddar scope. Samtliga 60 markerade Must i aktuell interna scope; detta är en omfattande intern alpha och ska inte förväxlas med krav för första spelbara. Vänta inte på hela MS6 för att upptäcka om core loop fungerar.

**GL-12 (före MS2 gate):** för in en kort observerad eller egen, tydligt märkt core-loop-review efter Q2/DEV-023 (befintlig demo), med PO-beslut fortsätt/iterera/pausa före MS3. Speltest på riktiga deltagare enligt QA MS7 kvarstår. Detta är ett mindre scopekontrollsteg, inte en ny full milestone. Om feedback kräver rework, replanera före att 37 följande stories byggs. Vid review gå igenom funktioner, QA-evidence, budgetram, actual arbetsstorlek och risk. Alla Must på B kan omprövas för senare intern version via PO-scopebeslut men integritetskrav inom faktiskt scope får inte strykas. Första A är 23 stories, efter MS0/1/2, inte 60.

Tid och budget ej bestämda. Rekommenderad lokal-first utan betalda tjänster, med explicit kostnadsram innan hosting/leverantör. Öppna D01 och kapacitet gör att vi inte kan lämna trovärdig kalender- eller kostnadsoffert nu. S/M/L är relativa storlekar. Under MS0 kontrollera faktisk miljö/verktyg, sedan kalibrera efter MS1/MS2. Skapa privat repo först när vi vet ägare, namn och åtkomst; importera den godkända versionsbaselinen. Den första uppgiften är DEV-001, inte att bygga ett spelgränssnitt. Stor framtida feature eller förändrat syfte kräver separat backlogbeslut. Föreslå att bygga i små commits och hålla status/QA-run dokumenterade; inga självständiga externa publiceringar.

## 12. Besluts- och åtgärdsregister för Greenlight

| ID | Åtgärd / risk | Stoppar | Ägare/QA/backlog | Status |
| --- | --- | --- | --- | --- |
| GL-01 | Godkänn första scope, stack, repoägarskap/åtkomst, arbetsram och lokal-first utan icke godkända kostnader; uttryckligt startbeslut | MS0/extern repoåtgärd | PO/TD/Producer, D01/DEV-001 | Open – blocker |
| GL-02 | Lås startpool, intro skip/refresh och ad-fri väg tillbaka; lägg till skip/otur-test | DEV-018 och senare DEV-024/025 | Systems/QA, D05, O-01/11/13/B-07 | Open – targeted |
| GL-03 | Lås data-/balansgrund, rounding, XP/cap default utan fast nivåtak | MS1 berörd story | Systems/PO, D04/D10, DEV-008/009/012, G-12 | Open – targeted |
| GL-04 | Lås cancel/return, pending policy och sidomålsvillkor/roll | MS3/4 berörd story | Systems/TD/PO, D06/07, M-12–16 | Open – targeted |
| GL-05 | Mät guldöverskott och sporadisk progression, risk för trivial strategi/sinks | Inget startstopp; MS7 review | Economy, B-01–10, DEV-057–059 | Risk/monitor |
| GL-06 | Aktivera endast stödda mallar, full branch/text/reward-granskning | Berörd katalogrelease MS4/5 | Content/QA, M-17, DEV-038/040/047 | Open – targeted |
| GL-07 | Explicit stale quote/changed chance, synk och ny bekräftelse | DEV-019/022, shop senare | UX/TD, D02/03/08, UX-04/08/R-14 | Open – targeted |
| GL-08 | Auth/transaction/event/retry-kontrakt; ingen delvis resolve/commit | MS1/2 berörd story | TD/QA, D02/03/10, DEV-006/010/015–021, R-03–07 | Open – targeted |
| GL-09 | Lång offline/urgent backlog, deterministisk catch-up och lag | MS3 design, MS6 bevis | TD/QA, D03/05/11, DEV-024/026/053, P-02 | Risk/monitor |
| GL-10 | QA minipool vs full board, skydda fixture/produktdata och Q2-acceptans | Q2 | QA/Producer, DEV-023, QA §6/11 | Open – targeted |
| GL-11 | Datadriven expansion, migrering/restore, live guard och lastverifiering | Q3/Q5 | TD/QA, V/C/R/P, DEV-050–054, FUT-012/013 | Open – later gate |
| GL-12 | Q2-demoslut: core-loop-review, kalibrera kapacitet och scope innan MS3 | MS3 readiness | PO/Producer/QA, DEV-023/Q2 | Open – targeted |

GL-01 är det enda omedelbara stoppet för själva externa etableringen som avgränsats här. GL-03/08 måste hanteras i respektive Q0 innan spelregler/transaktioner implementeras. De övriga villkoren kräver inte ytterligare bred förproduktionsfas nu; de är hanterbara beslut/granskningar på identifierade stories. Föreslagen ändring av scope, ny story eller testcase blir inte beslutad genom denna review. Dokumentera val och faktiskt uppdaterat downstream-underlag när PO godkänt.

## 13. Go / No-Go och Product Owner-beslut

| Grind | Nuvarande bedömning |
| --- | --- |
| Dokumenterad vision, MVP-scope, arbetsinnehåll | Ready för att övergå till stage-gated produktion |
| Teknisk grundarkitektur och QA/producer-underlag | Ready som rekommendation, inte verifierad eller slutligt godkänd |
| MS0 | Conditional Go – kräver GL-01 inklusive uttryckligt beslut |
| MS1–MS2 | Planerade; relevant Q0, Q1 och Q2 måste passera |
| MS3–MS7 | Inte godkända i förväg; endast respektive kvalitetsgrind |
| Publik release | No Go / ej aktuell, Q5 ej uppfylld |

**Rekommenderat PO-beslut:** "Jag godkänner avgränsad start av MS0 enligt produktionsplanen, med TypeScript/React/Node.js/PostgreSQL som utgångspunkt, lokalt först och utan betalda tjänster eller publik release. Repoägare, åtkomst och namn fastställs innan det skapas; öppna design-/teknikbeslut låses per story. Första fortsättningsbeslut tas efter Q2."

Alternativ: Conditional Go lokal förberedelse med vilka villkor som ska lösas innan repo/utveckling; eller No Go med tydliga åtgärder. Genomför inget automatiskt på grund av reviewresultat. Inget spel kodas, inget repo skapas och inga kostnader uppstår i denna granskning.

**Slutsats:** projektet är redo att gå vidare från bred förproduktion till kontrollerad etablering, under PO:s villkor. Ingen ytterligare generell designrunda rekommenderas innan första core-loop-bevis. Den största kvarvarande produktosäkerheten är verkligt spelvärde (strategiskt återbesök), och den största tekniska risken är realtid/sparad progression med samtidighet. Båda ska bevisas i liten fungerande version, inte genom fler dokument. 
