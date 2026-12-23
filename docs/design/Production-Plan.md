# Production Plan v0.1 · Guildmaster

> **Läsanvisning 2026-12-23:** Detta är ett daterat design- och förproduktionsunderlag, inte aktuell projekt- eller teststatus. DEV-001–022 är accepterade inom sina respektive avgränsningar; MS2 pågår och DEV-023/Q2 är nästa steg. För aktuell implementation, avgränsningar och bevis se [roadmap](../ROADMAP.md), [QA-index](../qa/README.md) och [senare beslut](../decisions/README.md). Texten nedan beskriver den ursprungliga planeringen; ändra inte beslutade spelregler utifrån äldre förslag.
>
> Greenlight är godkänd, MS0 och MS1 har passerat respektive interna grind och MS2 är under utveckling. Versionsbeteckningarna i planen är mål, inte publicerade releaser.

**Förproduktion · 2026-12-21 · Producer-rekommendation inför Greenlight Review**

**Status:** Planerad, inte godkänd byggstart. Ingen spelkod, repository, hosting eller publik release skapad inom denna leverans. Companion: Development-Backlog.md v0.1. Baseline: Studiostart v0.90, BDD v0.1, Content Package v0.1 + Long Missions v0.1, Balance Simulation Reports v0.1/v0.2, UX v0.2, TDD v0.1, QA Test Plan v0.1. Vid konflikt gäller användarens senaste dokumenterade spelbeslut före förslag i övriga dokument.

## 1. Produktmål och produktionsstrategi

Vi utvecklar ett ursprungligt klassiskt fantasyspel för korta och återkommande strategiska spelsessioner. Guildmaster fattar beslut om vilka medlemmar som ska tränas och vilka uppdrag de ska utföra, och återkommer senare till resultaten. Målgruppen är spelare som gillar strategiska beslut och vill kunna spela vid lugna stunder på jobbet eller på fritiden.

Första interna spelbara versionen ska verifiera hypotesen att spelaren förstår avvägningen mellan tid, risk, progression och investeringar, kan släppa spelet utan stress och har anledning att öppna det igen. Vi bygger en enkel textbaserad, responsiv webbläsarversion med verkligt serversparande, inte en klickbar grafisk mockup och inte en separat klientprototyp som måste ersättas.

**Tre produktionsprinciper:** 
1. Leverera en liten men komplett vertikal spelcykel tidigt.
2. Bygg ut den en funktion i taget med automatiska tester och API/UI tillsammans.
3. Bevisa återanvändbarhet och sparfilskompatibilitet innan vi fyller spelet med mer innehåll.

Den första klass som implementeras är Knight. Detta är inte ett permanent val av startklass; spelaren väljer bland tillgängliga klasser när fler införs. Alla guildmedlemmar benämns members i generisk logik och spelartext.

## 2. Scope: tre olika leveranser

| Leverans | Måste ingå | Avsiktligt utanför |
| --- | --- | --- |
| A · Tekniskt vertikalsnitt (MS0–MS2) | Skapa guild, första valfria/avgiftsfria rekrytering, basstats, tre träningsval, liten giltig uppdragspool, individuell chance, solo, grundläggande failure/recovery, slutrapport och automatiska belöningar; serversparande, återbesök/offline, verkliga API/DB/worker, enkel sammanhängande UI | Full generator, samtliga innehållsmallar, beslut/sidomål, butik, verklig reklam, grafik |
| B · Intern spelbar kandidat (MS3–MS6) | Högst fem offers, roster- och guildnivåbaserad generator, parallella solon, decline/refill, urgent startdeadline, beslut/sida, return/recovery, separat guild/member-progression, avsked, inventory/one slot/shop, rotationer, valfri annonsstub, historik, responsiv engelskspråkig UI, 26 mallar och planerat item-innehåll, migrations-/lastkontroll | Publik distribution, verklig annonsintegration, färdig illustration eller tutorial, nya spelbara klasser |
| C · Intern validering (MS7) | Strukturerat speltest, balansanalys, QA-rapport, justeringar enligt beslut, prioriterad nästa backlog | Löfte om kommersiell release eller fortsatt produktinnehåll utan nytt scopebeslut |

Milestone A har en liten datamängd men samma backend-arkitektur som B. A ska inte göras till en separat engångsprodukt. I A används exempelvis M001–M004 som ordinarie urval och testfixtures S1/S6; full tavla med fem slots och full roster-viktning i B. För A kan tavlan ha färre giltiga offers, men måste inte stödja ännu ej implementerade mekaniker. Spela både success/failure och träning, på riktigt, utan att publicera testverktyg i live. Giltiga mallar väljs ur arbetsinnehållet; inget slutligt innehåll ändras genom denna plan.

B använder det godkända arbetsunderlaget för 26 uppdragsmallar (20 ursprungliga och sex långa 2–8h) och tio föremål. Siffrorna är initiala arbetsvärden, inte ett krav att exakt belöning kvarstår efter balansering. Inga nya mallar skapas i denna leverans. Validera hela paketet först när alla använda mekaniker finns; tillåtet att hålla ännu ej stödda mallar inaktiva i tidigare katalogversion.

**Utanför samtliga första milstolpar:** party/raids, flera färdiga klasser, raser, världskarta/biomer som val, fog of war, territoriell progression, guildhall, flera utrustningsslots, specialeffekter, permanent skada/död, leaderboard, resurser/crafting, avancerad grafik, färdig tutorial och riktig kommersiell reklam. Unika progressionserbjudanden utöver engångsintro planeras senare. Vi bevarar redan beslutade utbyggnadspunkter men inte ett krav att implementera dessa system nu.

## 3. Milstolpar och leveransordning

| Milstolpe | Versionsetikett (förslag) | Mål och innehåll | Beroende | Exit / demo |
| --- | --- | --- | --- | --- |
| MS0 · Foundation setup | setup | Efter Greenlight: repo, dokumentstyrning, lokala tjänster, CI, testmiljö, grundläggande kontrakt och auth/hostingval | Godkänd Greenlight och uttryckligt startbeslut | Reproducerbar miljö, CI smoke, syntetisk DB, verifierad plan för staging; inga spelfunktioner krävs |
| MS1 · Domain foundation | 0.1-dev | Versionerad innehållskatalog, regler för basstats/chance/XP, guild/roster/first recruit, API/DB/ägarskap, tids-/RNG-fixtures | MS0 | Q1 för berörda moduler; guild + rekrytering sparas på riktigt; ogiltiga kommandon nekas |
| MS2 · First playable vertical slice | 0.2-internal | Activity engine, enkelt solouppdrag, träning, success/failure/recovery, automatiska belöningar, historik, UI för hela första spelcykeln inklusive återbesök | MS1 | Q2: skapa → rekrytera → mission/träning → stäng → återkom → rapport/belöning → nytt beslut; verklig DB/API/UI och race/faulttest |
| MS3 · Mission operations | 0.3-internal | Full femslots-board, behörig rosteradaptation, decline, urgent deadlines, parallella solon, avbrott/return, flera rekryteringar, avsked utan item på dessa tidiga builds, kandidatrotation | MS2 | Q0/Q1 och in-scope Q3-kriterier: visa två parallella solon, start precis före deadline, expiration/refill och inga dubbla starts. Board får inte kräva reklam |
| MS4 · Strategic decisions | 0.4-internal | Pending choice, tidstillägg, beslutade side requirements/risk, riskvisning före start/val, kompletta utfallsbranches och rapporter; långa vanliga missions | MS3 | Alla beslut/side/urgent-choice-tester i scope passerar inklusive flera dagars frånvaro; ingen ny slump genom reload |
| MS5 · Economy and optional actions | 0.5-internal | Gemensamt inventory, item rewards, one-slot, utrustningsbonus, shop/stock/rotation, köp/sälj/flytt, avsked med gear, economy och dev/staging-annonsstub för samtliga planerade actions | MS4 | Revisionssäker ledger, konkurrerande köp/annons, preview visar bonus; ad-fri väg tillbaka fungerar; fulla 26 mallar/10 items verifierade i innehållspaket |
| MS6 · Internal alpha candidate | 0.6-alpha | Samlad mobil/desktop UX, auth-/driftstaging, regression, migrations-/restore-/lasttest, syntetisk klass + 100 mallar, paketering av kandidat | MS5 | Q3 komplett för B. Alla in-scope funktionella P0/P1 passade; QA-rapport, versionsmärkt build och återställningsrutin. Ingen publik release |
| MS7 · Internal validation and tuning | 0.7-alpha | Intern playtest, jämförelse av strategier och besöksmönster, balansrevidering efter godkännande, granskning av produktens utfall | MS6 | Q4: analytisk och observerad rapport, ändringsdiff och regression vid fixar; PO beslutar fortsätt/pivot/pausa |

Kvalitetsgrindar Q0–Q5 definieras i QA-planen. Q0 innan varje story; Q1 när rena regler/innehåll färdigställs; Q2 före utveckling av bredare spelfunktioner; Q3 endast full kandidat efter MS6 (MS3–MS5 har samma in-scope kvalitetskrav men inte full Q3-godkännande); Q4 efter intern testiteration, Q5 separat senare. Test som kräver senare feature markeras Deferred, inte falskt Pass. Bygg en liten dev/testmiljö oberoende av publik annonsering. Ingen feature får hoppa förbi sina hårda data-/säkerhetsberoenden.

### Kritisk väg

Greenlight → MS0 repo/DB/CI/contracts → MS1 content/rules/account/guild → MS2 persisted activities + exactly-once grants + minimal UI → MS3 full board → MS4 decisions → MS5 inventory/economy/adapter → MS6 integrated candidate → MS7 playtest.

Inom en milstolpe kan oberoende arbete förberedas parallellt (t.ex. innehållstranskribering och UI read models), men ingen faktisk parallell bemanning förutsätts. Databasregler, API och tidsmotor måste passa ihop före den slutliga UI-integrationen. Prioritera att synliggöra systemens funktion under respektive milestone snarare än att bygga en lång backend-fas utan återkoppling. En ny mekanik kan utvecklas först efter att dess regelkontrakt är låst och testbart.

## 4. Genomförandeform, relativ storlek och ekonomiska ramar

Rekommendation: arbeta i små inkrement, en huvudsaklig implementeringsstory i taget (WIP=1), med separat granskning, QA och beslut i varje steg. Stories med flera stora transaktionsgränser delas i mindre deluppgifter före implementation; prefix/QA-ID bevaras. En iteration slutar i fungerande och testad build när det är tillämpligt, inte ett löfte om leverans på visst datum.

Backloggen uppskattar arbetskomplexitet som S / M / L (relative sizing, inte timmar): S = avgränsad regel/konfiguration/artefakt, M = flera samverkande delar, L = komplex transaktion, tidsregel eller subsystem som bör delas. Föreslagen vikt 1/2/3 kan användas för grov planering, inte produktivitetsmått. MS2/3/4/5 är relativt komplexa; MS6 har hög integrationsrisk och ska inte reduceras till en sista manuell check. MS7 beror på verkliga besökstider. Ingen kalendertid eller kostnad är känd, eftersom bemanning, budget, leverantör och arbetskapacitet inte har bestämts. I MS0 mäts förutsättningar; efter MS1/MS2 kan estimat kalibreras med faktiskt genomförda stories, inklusive test/review/rework. Replanera efter varje milestone.

Kostnadsstyrning: ingen betald tjänst, prenumeration eller publik drift utan uttryckligt beslut; i Greenlight fastställs en första teknisk budgetram eller lokal dev-only utan externt driftåtagande. Kostnadsuppskatta DB, app/worker, auth, backup, trafik och senare annonser med aktuella leverantörsvillkor innan de beställs. Föreslå att hosting väljs för staging innan remote test, inte nödvändigtvis för att skriva första lokala kod. Om ramen överskrids, paus och prioritera om; skär inte QA-integritet för att uppnå datum.

## 5. Ansvar och styrning

| Roll | Huvudansvar | Godkänner |
| --- | --- | --- |
| Product Owner (användaren) | Vision, scope, spelregler, prioriteringar, budget, Greenlight och milstolpesläpp | Större design-/kostnadsbeslut, release och fortsatt satsning |
| Producer | Backlog, beroenden, riskregister, avgränsning, statusrapport | Föreslagen milestone-scope och Ready-process |
| Game/Systems/Economy Design | Balans, missions, progressions- och konsekvensregler | Designförslag, matchning mot specifikation |
| Technical Director/Gameplay Engineering | Arkitektur, repo, API/DB, kod, testbarhet, drift | Tekniska förslag och implementeringsgranskning |
| UX Design | Informationsarkitektur, textflöden, tillgänglighet | UX-kontroll mot v0.2 |
| QA Lead | Riskbaserade tester, felreproduktion, kandidatrekommendation | Oberoende verifiering när möjligt, pass/fail-rapport |

Detta är ansvarsfunktioner, inte utsedda personer eller ett finansierat team. Användaren är beslutsfattare; assistenten kan utföra och dokumentera flera roller stegvis. Undvik att kalla självgranskning oberoende speltest. Eventuella externa testpersoner först vid överenskommelse.

Definition of Ready (Q0): story har scope, förutsättningar, avgränsade beroenden, godkänd regel för uppgiften, verifierbart acceptanskrav, QA-ID eller specifik setup-check, målmiljö och ingen olöst blockerare. Definition of Done: implementation + automatiska relevanta tester, negativa vägar, review, dokumenterad versions-/configdiff och migration, grönt CI, manuell kontroll när relevant, kända brister dokumenterade. En story är inte Done bara för att artefakt finns. QA:s P0/P1 får inte hoppas över inom releasens scope. Funktionella P0/P1 i scope körs och passerar före kandidat; balansmål har separat rapport.

## 6. Repo, arbetsflöde och release

**Förslag:** nytt eget, privat Git-repository för Guildmaster (namn och ägare beslutas; inte återanvändning av annat spelprojekt). Om GitHub väljs, skapa efter uttryckligt godkännande. Håll repo, infrastruktur, användardata och secrets åtskilda från andra projekt. Lägg nuvarande underlag i repo som versionerade dokument när det etableras; endast ett redaktionellt masterexemplar därefter, tydlig övergång från bibliotek till repo. Inga råa credentials, tokens eller verkliga personuppgifter i Git.

TDD:s modulära layout: apps/web, apps/api, apps/worker; packages/domain, application, contracts, persistence, content-schema; content/definitions, balance, locales/en; docs/design, decisions, qa, releases; tests/unit, content, integration, e2e, resilience, fixtures, balance. Anpassa vid etablering, håll inte mappar som inte behövs. Samma backend/evaluator i webbläsarversion och senare klient. Versionsstyr databas-/content-/rules schema separat.

Git-flöde (förslag, litet team): main skyddad och alltid grön; korta feature-/fix-branches namngivna efter Dev-ID; pull request med acceptans/QA-ID, scope, diff, testbevis, migrations-/rollbacknot. Ingen återanvändning av gammalt ID; länka beslut vid ändring. CI = validering, typecheck/lint, unit/content, integration med motsvarande riktig DB, och smoke-e2e. Större race/restore/last-sviter i schemalagd eller manuellt startad staging-körning; inget tungt test mot live. Review och merge när Definition of Done möts. Releasekandidat taggas från samma version som testades; success i CI innebär inte automatiskt publicering. Versionsnummer i denna plan är föreslagna interna etiketter och kan ändras vid faktisk etablering.

Miljöer:
- Local: syntetiska/återställningsbara testdata och isolerad testklocka, testreklam.
- CI: reproducerbar build och fixtures, inga live credentials.
- Staging/Internal: verklig server, DB och worker, separat syntetiska användarkonton, åtkomst begränsad till intern testgrupp. Versionerad kandidat, backup och restore-rehearsal.
- Production: framtida separat beslut med Q5, auth/annonsverifiering, övervakning, återställningsmål, support, riktiga målklienter. Debug grant/seed/testclock får inte finnas åtkomliga.

Releaseprotokoll: version, commit/build-ID, DB schema/content/rules versions, ingående DEV-ID, scope & deferred, QA-run-ID och P0/P1 status, balance-diff, drift-/migrationsordning, backup/restore test, rollback/roll-forward, kända fel, releasegodkännande och datum. Vid DB-migration välj kompatibel rollout när möjligt; rollback av appbinär får inte antas kunna återställa inkompatibelt schema. Verifiera med isolerad kopia.

Varje merge uppdaterar backlog status och relevanta beslut. En milestone-review sammanfattar klart/inte klart, senaste testbuild, risk, kostnads-/tidsläge, kommande demo och nästa minsta story. Inga publika länkar eller produktionsdistribution skapas per automatik.

## 7. Data, innehåll och balansering under produktion

- BEHÅLL nuvarande originalpaket och simuleringar oförändrade som historisk baseline; transkribera till versionerad katalog med samma stabila ID:n. Förändra regler/numeriska värden genom ny katalogrevision och dokumenterad decision/balance diff, inte genom tyst överskrivning.
- Första katalogversion rymmer endast implementerade handlers; fler aktiveras stegvis. Inga eval expressions eller otypade effekter. Separat spelarvänd engelsk lokaliseringsdata.
- Offer och pågående aktivitet använder versionsmärkta snapshots enligt TDD; historik sparar faktiskt utfall. Idempotens och dataägarskap är kritiska kraven oavsett balans.
- Ändrad klass, attribut, item eller mission testas på gammal fixture och ny generering. När regeltyper tillkommer, skapa explicit handler och migration där den behövs.
- Balance QA: tidigare simulatorer ger arbetsriktmärken, inte pass på framtida build. Kör nya kontroller med versionerade seeds, först när motsvarande mekanik finns; i MS7 jämför faktisk speldata och simulator. Godkänn balance diff, behåll gamla resultat.
- Inga permanent döda/skadade guildmedlemmar initialt, ingen progressionsspärr på grund av utebliven reklam.
- Risktext, chans och faktiska regler får aldrig motsäga varandra. Urgent deadline avser när uppdraget startas; redan startat uppdrag har ingen sluttidsdeadline.

## 8. Beslutsregister före relevanta stories

| ID | Beslut som behöver fattas/granskas | Senast före | Ansvar / rekommendation |
| --- | --- | --- | --- |
| D01 | Stack, repoägare/plats, access, budget, arbetsmiljö och första scope | Greenlight/MS0 | PO + TD; TDD-stack som rekommendation; bekräfta inte extern kostnad automatiskt |
| D02 | Auth, konto/guild-relation, namn/banner, fel- och sessionkontrakt | relevant MS0/MS1 | TD/UX/PO; använd isolerad testauth i utvecklingsmiljö; riktiga konton för senare distribuerat test kräver kontrollerad auth |
| D03 | Datamodell, save/content/rules version, transaktionsgränser, expiry/ordning/retry/lease, request IDs | MS1/MS2 | TD; TDD-förslag, testbara kontrakt; acceptans enligt QA |
| D04 | Grundvärden, rounding, XP/level/cap och träning; kandidatprofil, första gratis och pris | MS1 | Systems/PO; BDD v0.1 som godkänd arbetsbas där beslut finns; lås detaljer för aktuell story, justerbart |
| D05 | Generator/viktning, tom slot fallback, intro-bevarande före start, 15-min refill, urgent generation | MS2 (startpool), MS3 (full) | Systems/PO; inga hårdkodade uppdrag, inga falska offers, deadline vid start strikt |
| D06 | Återresans tidsformel, avbruten rapport, eventens lika due och avbrott AwaitingDecision | MS3/MS4 | Systems/TD/PO; inga rewards vid avbrott, pågående spelarval straffas inte |
| D07 | Sidomålets bas/effective krav, rollordning, riskmodifierare, tidsfas, option-outcomes | MS4 | Systems/PO; BDD:s procentenheter och main-first som förslag, inte ny låst regel |
| D08 | Prisquote, sälj-/loot- referenspris, slot-ersättning, lager/rotation, utrustad vid avsked | MS5 | Systems/TD/UX; 50 % arbetsvärde, en slot, inga genvägar till gratis guld |
| D09 | Rewarded action receipt och målscopes; refill i cooldown; adaptergräns; verklig provider senare | MS5 | TD/PO; stub endast dev/staging, frivillig |
| D10 | Policy för XP/cap-kurvbyte och klass-/contentavpublicering, kompatibilitet/restore | MS1 (versionmodell) / MS6 (migrationsscenario) | TD/Systems/PO; inga tysta förluster; öppna migreringsdetaljer låses innan test |
| D11 | Staginghosting, budget, devices, last/restore-mål, intern teståtkomst och supportgräns | MS0 plan / MS6 drift | TD/PO; föreslagna TDD/QA-mål, verifiera faktisk kapacitet |
| D12 | Speltestgrupp, observationsupplägg, balance-acceptans och iterationstid | MS7 | PO/QA/UX; föreslaget 5–8 personer och 1–3 dygn, inte bokade deltagare |

Vid Greenlight: lös D01 och förutsättningarna för första arbetsuppgiften, acceptera ansvar/tidpunkt för senare beslut. D02–D12 ska inte samtliga göras överdetaljerade innan MS0, men ingen story får starta med olöst relevant beslut. Öppna beslut i TDD/QA spåras här; där detaljer skiljer sig återgå till auktoritativt produktbeslut.

## 9. Riskregister och begränsningar

| Risk | Påverkan | Tidig åtgärd | Trigger för omplanering |
| --- | --- | --- | --- |
| Scope creep (guildhall, grafik, nya klasser för tidigt) | Försenat core-loop-bevis | Scope A/B/C, framtida backlog separat | Ny funktion föreslås utan beroende till nuvarande hypotes |
| Teknik för komplicerad för liten studio | Kostnad och underhåll | Modulär monolit, inga microservices i första version | Komponent kräver oproportionerligt operativt arbete |
| Tidsmotor / ekonomisk integritet fel | Kritisk datarisk | MS2 race/crash/rewardtest före bredare scope | Dubbla/uteblivna rewards, fel deadline; stoppa grind |
| Olika enheter/avsaknad av nät | Otydlig state eller förlorat beslut | Server-authority, teststubs och recovery | Första session går inte att återuppta korrekt |
| Obalanserad strategi eller softlock | Lägre spelvärde | BDD, seedtest, ad-fri väg tillbaka, intern test | Permanent softlock är blockerare; dominerande strategi designfråga |
| Innehåll binds i kod | Dyrare nya mallar/klasser | Data/schema + syntetisk klass i MS6 | Ny standardmall kräver domänkod eller gammal save går sönder |
| Leverantör/budget ej bestämd | Staging försenas | Lokalt först; beslut före köp/remote access | Oväntad kostnad eller saknad auth/teståtkomst |
| Testgates pressas bort | Högre felrisk | Tydlig DoD, backlogtest-ID | P0/P1 inte passerat; inga nya kandidater |
| Falsk säkerhet från simulatorer | Felaktiga designbeslut | Redovisa modellens förenklingar | Verkliga spelbeteenden avviker systematiskt |

Status: inga faktiska bemannings-, kostnads- eller tidsdata finns. Riskerna är framåtblickande, inte rapporterade fel i spelbuild. Åtgärder tas upp vid varje milestone-review.

## 10. Greenlight Review – kommande granskningsagenda (inte utförd)

Underlag: studioplan, spelbrief/systembeslut, BDD, båda innehållspaket, simuleringsrapporter, UX, TDD, QA och dessa två dokument. Gå igenom:
1. Är vision, målgrupp och spelcykel tillräckligt tydliga? Är A/B/C proportionerliga?
2. Är gameplayregler för första vertikalsnittet testbara? Finns motsägelser? Är eventuella ej låsta regler spårade?
3. Är teknikval, datalagring, offline, integritet och utbyggnad rimliga? Bekräfta D01 och nästa konkreta story.
4. Finns alla kärnkrav i backlog och QA? Är första byggmålet möjligt utan uppskjutna funktioner?
5. Finns ägarskap, resurser/ramar, repo-/miljöbeslut och säker publiceringsprincip? Om budget inte godkänns: inget inköp; lokal plan som uttryckligt alternativ.
6. Vilka risker accepteras, vilka måste lösas före första commit? Vilket bevis beslutar fortsättningen efter MS2?
7. PO-beslut: Go (godkänn avgränsad MS0), Conditional Go (specificera vilka villkor som blockerar vilket steg), No Go (paus och åtgärder). Ingen byggstart innan beslut; Go till MS0 är inte tillstånd att publicera spelet eller bygga alla framtida features.

Greenlight ska vara en separat granskningsleverans med faktisk konsistenskontroll och beslut. Denna plan beskriver endast hur den ska genomföras och vad som behöver visas.

## 11. Överlämning

Läs companion Development-Backlog.md för utvecklingsstories, beroenden och QA-referenser. Prioritera en liten komplett backend + UI-spelcykel först, sedan full intern kandidat och observationsbaserad förbättring. Alla aktiviteter planerade och inte påbörjade. Nästa steg är Greenlight Review, därefter etablering endast med uttryckligt byggstartbeslut.
