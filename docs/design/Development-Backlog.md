# Development Backlog v0.1 · Guildmaster

> **Läsanvisning 2026-12-23:** Detta är ett daterat design- och förproduktionsunderlag, inte aktuell projekt- eller teststatus. DEV-001–022 är accepterade inom sina respektive avgränsningar; MS2 pågår och DEV-023/Q2 är nästa steg. För aktuell implementation, avgränsningar och bevis se [roadmap](../ROADMAP.md), [QA-index](../qa/README.md) och [senare beslut](../decisions/README.md). Texten nedan beskriver den ursprungliga planeringen; ändra inte beslutade spelregler utifrån äldre förslag.
>
> **Aktuell utvecklingsstatus:** MS0 (DEV-001–005) och MS1 (DEV-006–014) är accepterade. DEV-015–022 är accepterade inom MS2; DEV-023 Q0 väntar. DEV-024 och senare är planerade. Se den levande roadmapens story-tracker för individuella PR- och QA-länkar. Tabellerna i denna fil behåller ursprungliga story-ID, beroenden, prioriteringar och acceptanskriterier.

**Ursprunglig backlogbaseline · 2026-12-21**

Companion: Production Plan v0.1. Underlag: Studiostart v0.90, Technical Design Document v0.1, QA Test Plan v0.1, UX v0.2, BDD v0.1, Content Package v0.1 + Long Missions v0.1. Inga arbetsuppgifter har skapats i ett externt issue-system eller implementerats. Vid etablerat repo kan raderna importeras/översättas till issues och brytas ned utan att tappa ID/spårbarhet.

## 1. Hur backloggen används

Alla DEV-ID:n nedan är **Planned** som startstatus. Innan Greenlight är samtliga spärrade för implementation. Efter det innebär beroenden, relevant D-beslut (se produktionsplanen) och Q0 att en story kan markeras Ready. WIP föreslås en huvudsaklig story i taget. Håll en aktuell prioriterad ordning för varje milestone; tidigare milestones är hårda beroenden om inte Producer och TD uttryckligen godkänner ett oberoende arbete. 

Prioritet Must = ingår i aktuella interna gate, Should = planerad kvalitets-/valideringsaktivitet med möjlighet att omprioritera endast efter godkännande och QA-krav, Later = separat framtida scope. Inte samma som QA:s P0/P1/P2. S/M/L = relativ komplexitet, inte kalendertid. L bryts ned till mindre uppgifter i Q0. Acceptance är minimum utöver gemensam DoD. QA-listan anger länkade fall; ett test kan täcka flera stories och flera steg. En QA-familj som ännu inte kan köras helt markeras delvis täckt/Not Run, närvarande del verifieras i tidig milestone. Setup checks har egna DEV-ID istället för påhittade QA-ID. ID:n i QA-katalogen är stabila.

**Fält vid aktivt arbete:** status Planned → Ready → In Progress → Review → QA → Done (eller Blocked, Deferred). Tilldela ansvarig roll, konkret assignee när känt, milestone/version, verifierad beslutskälla, ändrade filer, PR/build-länk, QA-run, blockerare och senaste uppdatering. En bug/rework skapar eget BUG-ID eller ny deluppgift och regression kopplad till berörd DEV och QA. Markera inte Done innan samtliga in-scope acceptansvillkor är styrkta.

## 2. MS0 · Foundation setup · etablering först efter Greenlight

| ID | Story / owner | Prio / size | Depends on | Acceptans / leverans | QA / kontroll |
| --- | --- | --- | --- | --- | --- |
| DEV-001 | Produktbeslut och repoetablering / Producer+TD | Must/M | Greenlight, D01 | Godkänd scope A/B/C, repoägare och åtkomst, vald stack/ram; skapa nytt separat repo först efter tillåtelse, importera aktuella dokument med oförändrade ID och beslutsregister/roadmap | Setup: verifiera rätt repo, scope och versionsbaseline |
| DEV-002 | Reproducerbar devmiljö / TD | Must/M | DEV-001 | Dokumenterade install/start/testkommandon, versionslåsta beroenden, lokal app/API/worker/DB, separat config/secrets; ny utvecklingsmiljö kan startas | Setup: clean checkout + smoke |
| DEV-003 | CI och arbetsregler / TD+QA | Must/M | DEV-002 | Branch/review-policy, typecheck/lint/test, isolerad DB, fail på trasiga tester; dokumentera build/testartefakter och QA-ID | Setup: avsiktligt felande smoke stoppar merge |
| DEV-004 | Testharness och miljöisolering / TD+QA | Must/M | DEV-002, DEV-003 | Injicerbar klocka/slump, isolerad syntetisk fixture/reset, loggkorrelation, dev/test-only hjälpfunktioner och guard mot live; inga produktionsdata | R-13, S-03, A-06 (guard-del) |
| DEV-005 | Kontrakt- och stagingplan / TD+Producer | Must/M | DEV-001, DEV-002, D02, D03, D11 (plan) | ADR för identitet, DTO/felkoder, persistence/transaction, scheduler, config-version, staging/backup och nätverk; lokal först, inga obeställda kostnader | Setup: Q0 reviewer, versionerad ADR |

Exit: alla setupbevis, dokumenterat beslut för nästa story, rent CI. Inget krav på offentlig server.

## 3. MS1 · Domain foundation

| ID | Story / owner | Prio / size | Depends on | Acceptans / leverans | QA / kontroll |
| --- | --- | --- | --- | --- | --- |
| DEV-006 | Datamodell/migration v0.1 / TD | Must/L | DEV-004, DEV-005, D03, D10 (versionmodell) | Guild/member/attrs/ledger/offer/run/activity/event/report/receipt/content versions med dataägarskap, unika constraints och transaktionsram; schema för framtida item/choice kan införas stegvis; ny DB migreras reproducerbart | S-01, R-18, V-05 (schema-bas) |
| DEV-007 | Katalogschema, lokalisering och validering / TD+Systems | Must/L | DEV-005, DEV-006, D04 | Stable IDs, class/stat/mission/effect definitions, English text keys, balance config, reject invalid/unsupported; M001–M004 + startprofile i aktiv del, övriga hanteras när handlers finns | C-01, C-02, C-07, C-08 |
| DEV-008 | Rena stat/chance-/riskregler / Gameplay+QA | Must/M | DEV-007, D04 | Base/effective separata, huvudattributlista med initialt ett, clamp 0–100 och exakt 100 %, krav skilda från chance; samma evaluator och UI-formatkontrakt | M-01–M-04, O-03, C-09 |
| DEV-009 | XP/nivå/cap och ledgerregler / Gameplay | Must/M | DEV-006, DEV-007, D04 | Två XP-kurvor, överskott, inga statbonusar från level, justerbar cap; icke-negativa saldon, öppna nivåer inom stödbar numerisk domän | G-10–G-12, R-18 |
| DEV-010 | Auth/ägarskap och command receipts / TD | Must/L | DEV-005, DEV-006, D02 | Verifierad identitet i alla use cases, guild-scoped läs/skriv, skeptisk servervalidering, korrekt retry med samma request ID och payload; testauth ej i live | S-01–S-04, R-07 |
| DEV-011 | Skapa guild / Gameplay+UX | Must/M | DEV-009, DEV-010, D02 | Namn, enkel banner från egna giltiga val, samma startområde; 0 medlemmar, 0 guld, nivå 1, bascap; skapa/läs igen från annan session | G-01, G-02, UX-01 |
| DEV-012 | Kandidatpool och första fria rekrytering / Gameplay+Systems | Must/M | DEV-007–DEV-011, D04 | Kandidater med klassprofil, individuella stats/price, first hire free, server cap/saldo; tre preliminära kandidater, välj en av tillgängliga klasser utan generisk Knight-låsning; ny guild får inte fastna | G-03–G-06, R-08, C-03 (grund) |
| DEV-013 | Guild/member read models och UI-start / UX+Gameplay | Must/M | DEV-011, DEV-012 | Funktionell enkel engelsk New Guild/Guild/Members/recruit UI; visar roster, nivå, basstats och free action; auktoritativ serverstate, ingen lokal cheat-state | G-01, G-03, UX-01, UX-07 |
| DEV-014 | Foundation smoke + review / QA | Must/S | DEV-006–DEV-013 | Q1 inom scope, migrera blank DB, test två isolerade guilder, kontrollera validity och återläsning; logga bevis | S-01–S-03, G-01–G-06, C-01/C-02, Q1 |

## 4. MS2 · First playable vertical slice

| ID | Story / owner | Prio / size | Depends on | Acceptans / leverans | QA / kontroll |
| --- | --- | --- | --- | --- | --- |
| DEV-015 | Aktivitetstillstånd, due events och lås / TD | Must/L | DEV-006, DEV-009, DEV-010, D03 | En blockerande aktivitet per medlem, atomisk start/finish/reservation; server-UTC, due_at, persistent claim/retry och deterministic ordering; rejected invalid state | T-05, R-03, R-15–R-17 |
| DEV-016 | Worker och API-catch-up / TD | Must/L | DEV-015 | Behandla förfallna events i ordning och batch; omstart funkar, due som logisk tid, inte klientklocka; stale commands nekas tills synk korrekt | R-01, R-02, R-13, R-15–R-17 |
| DEV-017 | Träningsstart/finish och cancel / Gameplay | Must/M | DEV-008, DEV-015, DEV-016, D04 | Välj en av tre basstats, tid från basvärde, +1 exakt en gång, gratis; avbryt före due utan stat; catch-up före kommandon | T-01–T-05, R-01/R-03 |
| DEV-018 | Enkel startpool / Gameplay+Systems | Must/M | DEV-007, DEV-012, D05 (startpool) | Högst 5 giltiga offers ur M001–M004; 100 % intro tillgänglig för ny guild, unik instans, engångsintro; full generator i MS3; starts förbrukar ID | O-01, O-03, O-12, O-13 |
| DEV-019 | Mission preview och start / Gameplay | Must/L | DEV-008, DEV-015, DEV-018, D03 | Hårda klass-/levelkrav, Available, chans/duration/reward från server, immutable snapshot; atomisk consume offer + create run/activity + event; refill där giltig pool finns | O-02/O-03, M-01–M-04, R-03/R-04 |
| DEV-020 | Mission resolve och temporary recovery / Gameplay+Systems | Must/L | DEV-016, DEV-019 | Serverroll med snapshot, success/failure, reducerad personal XP/partial enligt mall när stöds, recovery logisk due, ingen död/permanent skada; stöd enkel no-choice | M-03, M-05–M-07, T-05, R-02 |
| DEV-021 | Atomisk reward/reports/XP / TD+Gameplay | Must/L | DEV-009, DEV-010, DEV-020 | Samma transaktion för final state, ledger, XP, unika grants, report; ingen Claim; historiken bevaras, lässtatus separat; inga items i tidig aktiv pool förrän MS5 | M-05/M-06, R-05–R-07, R-18, V-01 |
| DEV-022 | Spelbar kärn-UI (responsiv text) / UX+Gameplay | Must/L | DEV-013, DEV-017–DEV-021 | Guild → Member → Train/Missions → status/timer → History; vald medlems procent/krav, recovery, separat lässtatus; synka efter offline, inget fake-success | UX-01, UX-02 (rapport/ledig), UX-04/05, UX-06/07/08/09, R-14 |
| DEV-023 | Vertikalsnitt Q2 och demo / QA+Producer | Must/M | DEV-015–DEV-022 | Kör hela resan med DB/API/worker och UI; stoppa klient/worker, två samtidiga requests, felinjektion; alla Q2 in-scope pass, demo och dokumenterad avgränsning | Q2, R-01/R-03/R-05/R-06, S-01, V-01 |

## 5. MS3 · Mission operations

| ID | Story / owner | Prio / size | Depends on | Acceptans / leverans | QA / kontroll |
| --- | --- | --- | --- | --- | --- |
| DEV-024 | Full rosteradapted offer generator / Gameplay+Systems | Must/L | DEV-023, D05 | Fem logiska slots, pool/viktning baserat på guildnivå och roster, giltiga svåra offers tillåtna, tom-slotregel enligt beslut, samma offers kvar tills trigger | O-01/O-04/O-06/O-11, C-09 |
| DEV-025 | Start/refill, decline och intro-livscykel / Gameplay | Must/M | DEV-024, D05 | Direkt refill efter start, vanlig decline och förnyelse +15min; intro engångsregel också vid refresh/decline-policy; offline due | O-02/O-05/O-12/O-13, R-11 |
| DEV-026 | Urgent generation och startdeadline / Gameplay+UX | Must/L | DEV-024, DEV-025, D05 | 5 % preliminärt vid behörig generering, max en väntande urgent, separat deadline/duration; start före deadline även om finish efter; expiry vid gräns tar bort/refill utan straff | O-07–O-09, R-11, UX-03, R-20 (urgency) |
| DEV-027 | Parallella solo-runs och race hardening / TD+Gameplay | Must/M | DEV-019, DEV-021, DEV-025 | Flera lediga medlemmar kan starta separata uppdrag samtidigt; inga dubbla starts för samma member/offer; korrekt recipient | O-02, T-06, R-03–R-05 |
| DEV-028 | Cancel mission, return/recovery / Gameplay+UX | Must/M | DEV-020, DEV-026, D06 | Avbrott före due ger noll XP/guld/items, Returning blockerar tills due; gammalt event no-op; normal recovery; ingen avbrytning av redan slutligt utfall | M-15/M-16, T-05, R-15, UX-05 |
| DEV-029 | Fortsatt rekrytering och rotationslogik / Gameplay | Must/M | DEV-012, DEV-016, DEV-027, D04 | Kandidatlista stabil inom rotation, 6h preliminärt, pris/cap korrekt, första gratis endast en gång; offline catch-up och stale offer skydd | G-04–G-07, R-08, C-09 |
| DEV-030 | Avsked och rosterhistorik / Gameplay+UX | Must/M | DEV-029, DEV-028 | Available och inte sista member, bekräftelse, ingen refund, rosterplats frigörs, tidigare historia bevaras; gear return verifieras i MS5 | G-08/G-09 (utan gear), V-02 |
| DEV-031 | Board/roster operations UI / UX | Must/M | DEV-025–DEV-030 | Listor Board/Active/History, startdeadline skild från duration, exakt fem max, decline/cooldown, status/orsaker; parallella solon syns separat | UX-02–UX-06, O-07/O-08 |
| DEV-032 | Full board/operations regression / QA | Must/M | DEV-024–DEV-031 | In-scope P0/P1 pass inklusive startdeadline, decline, concurrency, failures, långt offline och return; enkel board-simulering | O-01–O-09/O-11–O-13, R-11/R-15/R-16, T-06, M-15/M-16 |

## 6. MS4 · Strategic decisions

| ID | Story / owner | Prio / size | Depends on | Acceptans / leverans | QA / kontroll |
| --- | --- | --- | --- | --- | --- |
| DEV-033 | Val-schema och snapshot / TD+Systems | Must/M | DEV-007, DEV-021, DEV-032, D07 | Versionerade option-ID, behörighetskrav, riskmodifierare, extra duration/reward och utfallsbrancher, validering; ej använda odefinierade mekaniker | C-02/C-07, M-12/M-13, V-04 |
| DEV-034 | Pending decision state / TD+Gameplay | Must/L | DEV-015, DEV-033, D06 | Urgent choice endast vid slut, server pausar från due; inga rewards före slutlig resolution, indefinit väntan utan straff; upptagen member, verifierad cancelpolicy | M-08/M-09/M-16, T-05, R-02/R-10 |
| DEV-035 | Decision handling/effect/extra tid / Gameplay | Must/L | DEV-034, D07 | Option validerad mot snapshot; selection exakt en gång; ange risk/side/time i data; extra fas från beslutets accepterade tid; main/side-roll enligt godkänd ordning | M-10/M-11/M-13/M-14, R-10 |
| DEV-036 | Known/discovered side objectives och UX / Gameplay+UX | Must/M | DEV-033–DEV-035 | Känd side före start, discovered side vid val; opt-in, krav visas, main fortfarande möjlig, risk och tid före val; styrbar extra tidsfas | M-12–M-14, UX-04 |
| DEV-037 | Rapportbranches och choice UI / UX+Content | Must/M | DEV-035, DEV-036, DEV-021 | Visa pending först vid återbesök, risker på engelska, huvud-/sidoutfall och val i immutable history; relevant narrativ och konsekvens | M-08/M-09/M-17, V-01/V-02, UX-02/05/09 |
| DEV-038 | Missionsinnehåll 2–8h och övriga branches / Content+Systems | Must/M | DEV-033–DEV-037 | Transkribera M005–M026; långa inom samma motor, aktivera endast mallar med stödda rewards/handlers, gear-beroende mallar väntar till MS5; giltiga textkeys | M-17/M-18, C-01/C-08 |
| DEV-039 | Decisions regression/demonstration / QA | Must/M | DEV-033–DEV-038 | Styr success/failure/side outcomes, race mot två val, långt offline, urgent redan startad efter deadline; aktiva snapshotval stabila; rapporter | M-08–M-14/M-17/M-18, R-10, V-04 |

## 7. MS5 · Economy & optional actions

| ID | Story / owner | Prio / size | Depends on | Acceptans / leverans | QA / kontroll |
| --- | --- | --- | --- | --- | --- |
| DEV-040 | Guild inventory och item definitions/reward / Gameplay | Must/L | DEV-021, DEV-038, D08 | Gemensam inventory utan cap, unika iteminstanser, atomiska item grants och regression ledger/XP/report; typad attribute_bonus effekttyp, ingen durability | K-06, M-05/M-07, R-05/R-06, C-05 |
| DEV-041 | Equip/unequip/transfer och effective stats / Gameplay | Must/M | DEV-040, DEV-008, D08 | En slot/member; gratis transfer mellan Available; låsta items på upptagen; effekt på preview och ej på base/training; atomisk ägare | K-03/K-04/K-07, T-02, M-01, R-09 |
| DEV-042 | Fast/roterande shop / Gameplay+Systems | Must/M | DEV-040, DEV-029, D08 | Shop unlocks med guildnivå, fast obegränsat, roterande begränsat med pris/stock/rotation; stabil quote, hantera offline | K-01/K-02, C-09 |
| DEV-043 | Purchase/sell transaktion / TD+Gameplay | Must/L | DEV-040–DEV-042, DEV-009, D08 | Debit/credit ledger, create/dispose item, stock och receipt i samma transaktion; kontroll av price/ägare/availability och 50 % föreslaget säljvärde; inga dubbelköp/negativt saldo | K-01/K-02/K-05, R-07/R-09/R-18 |
| DEV-044 | Dismiss with gear + member/shop UI / UX+Gameplay | Must/M | DEV-030, DEV-041, DEV-043 | Return item atomiskt vid avsked, inga refunds; visa inventory, shop, bonusar, saldo, equipment status, pris före köp, tydliga begränsningar | G-09, K-03–K-07, UX-04/08 |
| DEV-045 | Rewarded action adapter och receipt / TD | Must/L | DEV-010, DEV-028, DEV-029, D09 | Servervaliderad testreceipt med scope guild/action/target, en konsumtion, ingen live-provider/debuggrant i prod; action interface isolerat, ej riktiga intäkter | A-01–A-04, A-06 (guard), R-12 |
| DEV-046 | Board/recruit ad refresh + return/recovery instant / Gameplay+UX | Must/M | DEV-025, DEV-029, DEV-045, D09 | Teststub för frivilliga refreshs och återhämtning/återresa; vanliga offers ersätts, urgent/aktiva/unik skyddas; cooldownpolicy enligt D09, alltid ad-fri väntan, fel/avbruten kvitto har ingen effekt | O-10, A-01–A-05, R-11/R-12, UX-08 |
| DEV-047 | Innehåll full baseline och balance config / Content+Systems | Must/M | DEV-038, DEV-040–DEV-046 | 26 mallar/10 items och namninput i aktiv version; validera alla brancher; tidigare paket kvar som historisk baseline; dataänderlig config | C-01/C-02/C-08/C-09, M-17/M-18, G-06 |
| DEV-048 | Ekonomi/ads och missbruksregression / QA | Must/M | DEV-040–DEV-047 | Konkurrerande köp/utrustning/receipt, inget negativt saldo, snapshots skyddade; transient ad/timeout, ad-fri progression; planera balancing exploits | K-01–K-07, A-01–A-06 (stub/guard), B-07/B-08, R-08/R-09/R-12 |

## 8. MS6 · Internal alpha candidate

| ID | Story / owner | Prio / size | Depends on | Acceptans / leverans | QA / kontroll |
| --- | --- | --- | --- | --- | --- |
| DEV-049 | Samlad responsiv UX och accessibility / UX+QA | Must/L | DEV-031, DEV-037, DEV-044, DEV-046, DEV-048 | Samtliga tre huvudvyer och underflöden fungerar keyboard/mobile, tydlig engelsk text, inga negativa timers/falska success; prioritering vid återkomst; history scroll/pagination vid behov | UX-01–UX-10, C-08, P-04 |
| DEV-050 | Schema/content/rules kompatibilitet / TD+QA | Must/L | DEV-047, DEV-048, D10 | Gammal fixture med aktiva missions, träning, pending, inventory/rotation; publicera ny version och verifiera snapshots/rapport/restore; avpublicera klass endast nyrekrytering; XP-policy bevarar intjänat | V-01–V-07, C-04/C-10, P-05 |
| DEV-051 | Bevis för datadriven expansion / TD+Systems+QA | Must/M | DEV-047, DEV-050 | Syntetisk andra klass, egen profil/mall, ny kategori, items och 100 extra mallar i isolerad katalog utan ny generisk handler; avpublicering säker; framtida unsupported typer nekas | C-03–C-10, G-06 |
| DEV-052 | Staging/privat åtkomst/observability / TD | Must/L | DEV-005, DEV-048, D11 | Godkänt drift-/authval för intern test, verklig DB/worker, env-isolering, redigerade loggar, health och lag metrics, åtkomst endast testgrupp; verifiera inga testverktyg i livebuild | S-01–S-05, A-06 (guard), P-03 |
| DEV-053 | Resiliens, restore och load / TD+QA | Must/L | DEV-050, DEV-052 | Seedade invariantsekvenser, concurrency/fault/long-offline, backup/restore, föreslagen TDD-baslinje 100 samtidiga/1000 guilder; mät p95/lag, redovisa miljö; avvikelse utreds/godkänns utan att åsidosätta säkerhet | R-01–R-20, P-01–P-05 |
| DEV-054 | Full kandidatregression och QA go/no-go / QA | Must/L | DEV-049–DEV-053 | Kör alla in-scope funktionella P0/P1, inga S0/S1; täckningsrapport plus Blocked/Deferred; verkliga enheter för avtalade interna mål när tillgängliga; inga undantag för integritet | Q3, QA-katalogen, undantag explicit |
| DEV-055 | Intern kandidat och leveransrapport / Producer | Must/S | DEV-054 | Taggad 0.6-alpha eller beslutad etikett, commit/build + schema/content/rules versions, tester, scope/deferred, återställningsrutin, PO:s separata tillåtelse till intern testdistribution; ingen publik release | Q3 releaseprotokoll |

## 9. MS7 · Internal validation and tuning

| ID | Story / owner | Prio / size | Depends on | Acceptans / leverans | QA / kontroll |
| --- | --- | --- | --- | --- | --- |
| DEV-056 | Playtestprotokoll och deltagarplan / QA+UX+Producer | Must/M | DEV-055, D12 | Föreslå 5–8 personer, 1–3 dagar, naturlig session, frivillighet, anonymt ID, testinstruktioner och mätpunkter; godkännande före rekrytering/insamling | QA §10, B-01/B-02, UX-01–UX-05 |
| DEV-057 | Jämför balansprofiler i fungerande build / Systems | Must/L | DEV-055, DEV-056 | Versionerad simulation/measurement med tidigare jämförelsegrund, 1/7/30 dagar, strategier/revisit, gold/XP, misslyckanden, risk och exploits; dokumentera osäkerhet | B-01–B-10, R-20 |
| DEV-058 | Genomför interna speltestet / QA+UX | Must/M | DEV-056 | Observera naturliga handlingar, risk/deadlineförståelse, val, återbesök, hjälpbehov; sammanställ antal och kvalitativa fynd utan överdriven statistisk slutsats | QA §10, UX-01–UX-10, B-01/B-02/B-07 |
| DEV-059 | Godkända balance-/UX-iterationer / Systems+TD+UX | Must/L | DEV-057, DEV-058 | PO väljer revidering, config/content diff och regression, verifiera no-ads väg, återkör matchade seeds, åtgärda blockerare utan feature creep; om ingen ändring motiveras dokumentera det | B-01–B-10, berörda QA-ID, V-03/V-07 |
| DEV-060 | Alpha review och nästa beslut / Producer+PO | Must/S | DEV-059 | Q4-rapport: vad hypotesen stöds/motsägs av, kostnad/tid/risk, kvarvarande fel, rekommendation expandera/iterera/pausa; nästa milestone godkänns separat | Q4, releaseprotokoll |

## 10. Framtida backlog · inte godkänd utveckling

| ID | Framtida område | Beroenden / när prövas | Planerad utbyggnadspunkt |
| --- | --- | --- | --- |
| FUT-001 | Minst 3 spelbara klasser totalt | Efter MS7, separat content- och balansbeslut | class catalog, kandidatprofil, krav; Knight inte startklasslås |
| FUT-002 | Raser | Efter klass-/race-design och schema-/save-policy | Nullable race ID, klass/profil/effekter |
| FUT-003 | Gruppuppdrag och sedan större raids | Efter stabil solo och separat progression/balansdesign | Deltagarlista, viktad attributmodell, reward recipients; ny regelhandler |
| FUT-004 | Kartvärld, territorier, biomer, fog of war | Efter separat world design, öppna kartbeslut | Origin, unlock rules, discovery state; välj startområde senare |
| FUT-005 | Guildhall | Separat release integrerad med progression | Guild module, resource/effect contracts; inte nytt beroende för core |
| FUT-006 | Specialeffekter/fler slots | Efter gear playtest, om behov | Typed effect handlers, slot relation |
| FUT-007 | Unika progressionsuppdrag | Efter core; O-14 när ingår | Unlock/retry policy och slots; engångsintro skild |
| FUT-008 | Frivillig tutorial | Efter UX-observationer | Samma grundflöde och event, inga obligatoriska steg |
| FUT-009 | Permanent skada/död som möjlig balansidé | Endast efter framtida separat uttryckligt designbeslut | Consequence model; ej godkänd att införa |
| FUT-010 | Resurser, crafting, leaderboard | Separat koncept/design per område | Ledger/rewards, historik och progression |
| FUT-011 | Illustrationer, karta och visuellt uttryck | Efter funktionell UX-validering och kreativ design | Presentation layer; inga externa spelassets |
| FUT-012 | Live rewarded ads | Vald provider, integritets-/platformskrav, verklig receiptverifiering, separat QA | Adapter från MS5; A-06 full live-säkerhet, frivillighet |
| FUT-013 | Publik release, eventuell appdistribution | MS7 + separat beslut, Q5 | Production auth/hosting/monitoring, support, riktiga enheter, verifierad restore/last, live policy |

Dessa är idéer/bevarade framtida beslut, inte aktivt sprintarbete. Sätt inte datum eller intäktsmål för dem nu.

## 11. QA-spårbarhet och code-readiness

QA-katalogen v0.1 har 130 numrerade fall/scenarier. Referenser som täcker intervall expanderas mot det aktuella QA-dokumentet; ett ID är inte i sig testbevis. O-14 (unik progressionsmission), full liveprovider-delen av A-06 och Q5 deferred upp till relevant framtida scope. Rena setup-uppgifter verifieras med egna acceptansbevis. QA:s företräde gäller om en kort storyrad inte anger alla gränsfall.

Review i varje milestone: validera beroendegrafen, alla QA-ID existerar, story acceptans är testbar och inga ID återanvänds. Lägg till test-ID när ny regelmekanik motiverar det. Förutsättning för första implementation är Greenlight, D01 och Q0 för DEV-001; planerad ordning är DEV-001 först, sedan DEV-002–DEV-005. DEV-006 är tidigaste föreslagna spel-/domänspecifika persistensarbete efter setup; ingen spelkod har skapats här.

## 12. Milestone-status och sammanfattning

MS0–MS7 är Planned; ingen klar story, ingen faktisk CI, ingen testbuild. Backloggen är första planerade arbetsstruktur och ska kalibreras när repo/stack och kapacitet fastställts. Nästa åtgärd är Greenlight Review, inte att omedelbart starta DEV-001.
