# Technical Design Document v0.1 · Guildmaster

> **Läsanvisning 2026-12-23:** Detta är ett daterat design- och förproduktionsunderlag, inte aktuell projekt- eller teststatus. DEV-001–022 är accepterade inom sina respektive avgränsningar; MS2 pågår och DEV-023/Q2 är nästa steg. För aktuell implementation, avgränsningar och bevis se [roadmap](../ROADMAP.md), [QA-index](../qa/README.md) och [senare beslut](../decisions/README.md). Texten nedan beskriver den ursprungliga planeringen; ändra inte beslutade spelregler utifrån äldre förslag.

**Förproduktion · 2026-12-21 · Teknisk rekommendation för granskning**

Underlag: Spelprojekt-Studiostart v0.88, Balance Design Document v0.1, Content Package v0.1 + Long Missions v0.1, UX Design Document v0.2 samt simulationsrapporter v0.1–0.2.

Syfte: en gemensam teknisk design som gör första utvecklingsversionen stabil, begriplig och utbyggbar. Detta är inte färdig spelkod, en implementerad server, ett driftsavtal eller ett säkerhets-/prestandatest. Backend, ramverk, hosting och konto-/inloggningslösning är tekniska rekommendationer tills vi godkänt dem och valt utvecklingsmiljö. Vid konflikt gäller användarens senaste godkända spelregel.

## 1. Mål, omfattning och arkitekturprinciper

- Webbläsare på dator och mobil, samma spelkonto och sparade guild på båda.
- Servern är auktoritativ för tid, tillstånd, inventory, guld, XP, slumputfall och belöningar. Klienten visar och skickar spelarens avsikter.
- Aktiviteter fortskrider i realtid även när spelaren är offline. Ingenting kräver att användarens webbläsare eller en JavaScript-timer körs.
- Samma logik för samtliga guildmedlemmar, klasser, uppdrag och föremål. Inga hårdkodade Knight-specifika beräkningar i grundsystemen.
- Balansvärden och texter är data med validation, versionshantering och stabila identifierare. Versionsbyte förstör inte pågående aktiviteter eller historik.
- Separera presentationslogik, domänregler, datalagring och externa leverantörer. Testa spellogik utan webbläsare eller driftmiljö.
- Första versionen ska vara en modulär monolit, inte fördelade mikrotjänster. Modulgränser gör det möjligt att optimera eller dela upp den senare när mätningar motiverar det. Undvik att skapa ramverk för framtida mekaniker som ännu inte behövs.
- Skalbarhet betyder både utbyggbar spelmodell och möjlighet att skala belastning. Ingen kapacitetsgaranti innan lasttest.

### Ingår i första utvecklingsversionen

Guildgrundande och enkel bannerkonfiguration, rekrytering (Knight som utvecklad klass), medlemsstatus och avsked, tre träningsbara attribut, två separata erfarenhetsnivåer, solouppdrag, samtidiga uppdrag på olika medlemmar, väntande beslut, sidomål, brådskande startdeadline, tavla med max fem erbjudanden, utrustning/inventory/butik, bråkdel XP vid misslyckanden, återresa/recovery, automatisk belöning och missionshistorik, realtid/sparande, enkelt responsivt engelskt UI. Reklamfunktioner får ett separat gränssnitt och testläge; faktisk annonsleverantör och monetisering senare i integrationsarbetet.

### Skjuts upp

Karta, detaljerad geografi eller grafiska platser, flera implementerade startbiomer, guildhall, flera klasser utöver Knight i första interna versionen, raser, party/raids, crafting/resurser, fler utrustningsplatser, permanenta skador/dödsfall, avancerade föremålseffekter, konkurrens/leaderboard, direkt spelarkommunikation, chatt, bild-/ljudpaket, full tutorial, produktionsannonsintegration om den inte behövs för första interna testet. Framtida utbyggnad förbereds med stabila kontrakt och ID:n, inte färdig kod för alla system.

## 2. Föreslagen teknisk stack

| Del | Rekommendation | Motivering |
| --- | --- | --- |
| Språk | TypeScript i frontend, backend, delade datakontrakt och rent domänpaket | Samma språk minskar övergångar mellan delarna; typer fångar vissa misstag tidigt. |
| Web UI | React med enkel responsiv HTML/CSS, exempelvis Vite för utvecklingsbygge | Lätt att beskriva återanvändbara vyer, formulär och status; inget behov av avancerad spelmotor. |
| Server | Node.js + TypeScript, initialt ett litet HTTP-API (exempel Fastify) | Gemensamt språk, tydliga API-kontrakt och separat domänlogik. |
| Databas | PostgreSQL, relationsmodell för guild, medlemmar och ekonomiska transaktioner; versionerade JSON-data för mallar och historiksnapshots där lämpligt | Beständig lagring, relationsintegritet, transaktioner, index och kontrollerbar migrering. |
| Schemaläggning | Databasbaserad kö med tidsstämplade jobb, samma kodbas som API | Persistenta förfallotider, ingen extra queue-tjänst som första krav. |
| Autentisering | Förslag: etablerad identitetsleverantör med kontoidentifierare, sessionsbaserad inloggning | Vi behöver inte uppfinna ett eget lösenordssystem. Val av leverantör, kostnad och inloggningsflöde beslutas före implementation. |
| Versionshantering | Git, privat eller användarvald repo, PR-flöde, granskningsbar historik | Separata utvecklings- och testmiljöer, ändringar kan granskas och återställas. |
| Testning | Enhetstester av domänlogik, integrationstester mot testdatabas, UI-/API-flödestester och deterministiska tidstester | Kontrollerar samma regler på alla lager. |

Inga specifika molntjänster, ramverksversioner eller betalplaner har valts. Bekräfta kompatibilitet och officiell dokumentation i teknikvalet inför implementation. En lokal prototyp kan köras med egen databas och testinloggning, men ska fortfarande använda samma serverauktoritativa arkitektur så att den inte behöver byggas om för riktiga konton. Välj inte mikrotjänster, Redis, WebSockets, separat spelmotor eller omfattande adminplattform enbart för att de skulle kunna behövas senare.

## 3. Systemöversikt

```text
Player (desktop/mobile browser)
       |
       | HTTPS: read state / issue commands
       v
Web UI ----> HTTP API / authentication / command validation
                      |
                      v
             Application services
              /      |       \\
     Domain rules  Content  Transaction boundary
              \\      |       /
                    DB (PostgreSQL)
                      ^
                      |
             Due-event processor / worker
                      |
             Same application/domain rules
```

API och worker kan i första lilla driftsmiljön köras i samma process, men har separata ansvarsområden och kan köras som två processer när det behövs. De delar databas och domänregler. Klienten har aldrig direkt åtkomst till databas eller privata ekonomiska uppdateringar.

## 4. Modulgränser

Föreslagna logiska moduler. Varje modul äger sina egna regler och exponerar tydliga kommandon, läsmodeller och domänhändelser. En modul får inte skriva direkt till en annans tabeller utan avtalad operation i application service.

| Modul | Ansvar | Exempel på utbyggnad |
| --- | --- | --- |
| Account | Konto, sessionskoppling, behörighet till guild | Flera enheter, framtida sociala funktioner |
| Guild | Grundande, nivå, XP, kapacitet, banner, startplats-ID | Guildhall, territorier, ranking |
| Members | Kandidatgenerering, klass, attribut, XP, status, avsked | Nya klasser, raser, traits |
| Progression | XP-kurvor, nivåtrösklar, träningskurvor, upplåsningskrav | Nya milstolpar och alternativa kurvor |
| Activity & Time | Start/slut, exklusivt aktivitetslås, tidskö, statusövergångar | Gruppaktiviteter och andra tidsbundna system |
| Missions | Tavla, behörighet, assignment, risk, händelser, val, sidomål, utfall | Fler deltagare, unika uppdrag, raids, regioner |
| Equipment | Föremål, inventory, effektvärdering, equip/unequip | Fler utrustningsplatser och effekttyper |
| Economy | Gold ledger, föremålsköp/sälj, prisregler, reward-grant | Fler resurser, crafting, handel |
| Recruitment & Shop | Kandidatpool, butikslager, rotation och köpflöden | Fler leverantörer, regionanknutet utbud |
| Reports | Immutable rapportinnehåll, separat lässtatus, enkel historikläsning | Statistik, achievements, statistikaggregat |
| Content & Balance | Versionerad katalog, balansparametrar, lokalisering, datavalidering | Nya mallar/effekter utan nya vyer |
| Rewarded Ads | Separat kontrakt för verifierad annonsbelöning | Leverantörsbyte, annonsintegration |
| Operations | Schemaläggning, felhantering, loggning, hälsokontroll och driftmått | Flera workers, skalning och felsökning |

Cross-module use case exempel: Mission start kontrollerar medlem och erbjudande, sparar mission-snapshot, reserverar medlemsaktivitet och fyller på erbjudandeplatsen i samma transaktion. Vid slutligt utfall samordnar application service missionens resultat, Member/Guild XP, gold ledger, item grants, recovery och report. Ingen modul får halvfärdigt resultat om någon del misslyckas.

## 5. Dataarkitektur

Använd stabila interna UUID eller andra konsekvent definierade ID:n för spelarobjekt; innehålls-ID:n är stabila läsbara nycklar som M002, item.iron_sword och class.knight. Visningsnamn används aldrig som primärnyckel eller som enda referens. Guildens namn är spelarvalt; två konton kan ha samma visningsnamn om vi inte senare väljer en särskild unik namngivningsregel.

Följande är föreslaget logiskt schema, inte färdiga SQL-tabeller. FK = relation till ett annat objekt. Exakta index och typer fastställs inför implementation.

| Entitet | Nyckelfält och ansvar |
| --- | --- |
| Account | account_id, identity_subject, created_at, settings; identitet separat från guildnamn |
| Guild | guild_id, owner_account_id, name, banner_config, start_region_id, level, xp, gold_balance, save_schema_version, revision, created_at |
| Member | member_id, guild_id, class_definition_id, optional race_id (framtida/nullable eller senare migrering), name, level, xp, status, created_at, dismissed_at |
| MemberAttribute | member_id, attribute_id, base_value; unik per member/stat; STR/AGI/INT definieras i katalog |
| RecruitmentOffer | offer_id, guild_id, class_definition_id/version, generated name/attributes, quoted_price, generated_at, expires_at, state |
| EquipmentInstance | instance_id, guild_id, item_definition_id/version, source, acquired_price/ref_price, created_at |
| EquippedItem | member_id, slot_id, equipment_instance_id; instance unik; initialt endast slot.main |
| ShopOffer | offer_id, guild_id, item_definition_id/version, quoted_price, quantity_remaining (null = obegränsat för bassortiment), valid_until, state |
| MissionTemplate | Innehålls-ID, version, kategori, textnycklar, klass-/nivå-/guildkrav, statistikviktning, tidsåtgång, belöningar, konsekvenser, val, sidomål, urgent-fönster |
| MissionOffer | offer_id, guild_id, template_id/version, immutable offer payload, generated_at, start_deadline_at (null vanligt), slot_no, status |
| BoardSlot | guild_id, slot_no (1–5), state, offer_id (nullable), refill_at (nullable); unik slot |
| MissionRun | run_id, guild_id, offer_id unik, template_id/version, status, started_at, due_at, main/side snapshot, outcome, finished_at, rules_version |
| MissionParticipant | run_id, member_id, attribute/class/equipment snapshot; första versionens participant count = 1, framtida fler utan att byta modell |
| PendingDecision | decision_id, run_id, option definitions/snapshot, available_at, selected_option_id (nullable), resolved_at (nullable), status |
| Activity | activity_id, guild_id, member_id, kind, status, started_at, due_at (nullable vid väntande val), payload/snapshot, source_run_id (nullable), revision |
| ScheduledEvent | event_id, guild_id, kind, entity_id, due_at, deduplication_key, lease/attempt state, processed_at |
| EconomyLedger | entry_id, guild_id, cause_type/cause_id, currency_id, amount, created_at, unique_grant_key |
| RewardGrant | grant_id, source_run_id, logical_grant_key unique, recipient_id, reward_type, amount/payload, awarded_at |
| MissionReport | report_id, run_id unik, guild_id, member snapshot, result/choice/rewards/aftermath snapshot, display_text snapshot/text keys+version, resolved_at |
| ReportRead | account_id, report_id, read_at (alternativ för en ägare i MVP: separat lässtatus på rapportpost) |
| ContentVersion | release_id, rule/config version, schema_version, published_at, manifest, status |
| GuildRotationState | guild_id, candidate_epoch, shop_epoch, next_due_at eller beräkningsbar rotationsankare; tidsbas för kandidater och butik |
| CommandReceipt | guild_id, client_request_id, command_type, request_digest, result reference, created_at; unikt för idempotent återförsök |
| AdRewardReceipt | provider_event_id unik, guild_id, action_kind/target, verified_at, consumed_at; endast vid riktig integrerad leverantör |

Första implementationen får använda enklare tabeller än detta om samma invarianter bevaras, exempelvis lagra versionerade definitionsfiler i repo istället för egen tabell per mall. JSON används för kontrollerade versionerade snapshots, inte för all mutation och affärsdata. Gold balance är en snabb läsmodell av ekonomin; ledger bevarar orsaken. XP kan vara lagrat värde med unik reward-grant som förhindrar dublett. Medlemmar som avskedas markeras historiskt inaktiva istället för att radera referenser som finns i gamla rapporter.

### Datainvarianter

- En aktiv medlem tillhör exakt en guild. En spelare får inte läsa eller mutera andra spelares guild-ID:n.
- Max medlemsantal enligt konfigurerad guildkapacitetsregel. Vid framtida balanssänkning över befintlig roster får ingen medlem raderas automatiskt; blockera nyrekrytering tills roster är inom gräns. Specifik policy verifieras inför releasen.
- Högst en blockerande aktivitet per medlem; AwaitingDecision räknas som blockerande.
- Högst ett utrustat item i första slotten och ägare måste vara samma guild. Ett fysiskt item kan inte ligga i två utrustningsplatser.
- Alla XP/guld/föremålsförändringar sker genom validerade serverkommandon. Guld och XP kan inte bli negativa. En reward-grant får bara bokföras en gång; varje genomförd mission har en slutrapport.
- Högst fem board slots, aktivt erbjudande eller cooldown; max ett väntande brådskande erbjudande. Pågående uppdrag räknas inte bland de fem.
- Avsked av sista medlem, obehöriga starts, dubbelt deltagande och negativt lager blockeras före commit.
- Alla tider är serverbaserade och lagras som UTC-tidsstämplar. Klientens lokala tidszon påverkar presentation, inte reglerna.

## 6. Datadriven innehållsmodell

Rekommenderad katalogstruktur. JSON/YAML eller andra deklarativa filer med schema; slutligt format bestäms efter teknisk designgranskning. Innehåll ska kunna redigeras utan att utvecklaren ändrar domänlogik. En katalog-release valideras som en enhet.

| Typ | Föreslagen data |
| --- | --- |
| Attributes | attribute_id, localization_key, min, initial editable flags, ordning i UI |
| Classes | class_id, enabled_for_recruitment, localization_key, training/candidate profile, basintervall och totalsumma, tillåtna framtida effekter |
| Items | item_id, title/description key, slot type, pricing, shop eligibility, effects[] |
| Effects | effect_type och validerade parametrar; initialt attribute_bonus med attribute_id/value. Lägg till nya effekttyper via uttryckligt registrerade handlers, inte okontrollerade expressions i innehåll. |
| Missions | template_id, version, category_id, class allowlist, kravnivåer, participants_min/max, main attribute weights, difficulty, duration, urgent generation parameters, choices/side objectives, reward bundles, outcome/aftermath |
| Mission choices | option_id, text key, eligibility predicates, modifier list, extra duration, outcome rules, risk disclosures, reward bundles |
| Balance | XP-kurvor, kapacitetskurva, träningstider, skill/chance beräkning, rekryteringspriser, failure XP, recovery, deadlines och rotationsintervall |
| Localization | text keys med engelska värden, interpolerbara parametrar, framtida språk; visning av guld/XP/tider separat från berättelsetext |

Exempel på uppdragsdata, schematisk pseudodata (inte körbar spelkod):
- template_id M002; version 1; category Combat; allowed_class_ids [knight]; member_level_min 1; guild_level_min 1; participants 1.
- main_attributes [{id: strength, weight: 1}]; difficulty 9; duration_seconds 300; urgent = false.
- success rewards: gold 10, personal_xp 15, guild_xp 5.
- failure rewards: personal_xp fraction enligt config (20 % i arbetsmodellen); recovery_minutes 3.
- offer/success/failure localization keys; choices [].

Strength/Agility/Intelligence visas från katalogen. Member model skiljer på base stats och härledda effective stats. En klassprofil kan läggas till utan ny databasdimension eller en separat Member-typ. Att lägga till ett attribut i framtiden kräver beslut om basvärden/migrering och UI, inte att samtliga uppdrag och klasser skrivs om. Viktlistan i uppdrag stöder endast en positiv vikt i MVP; algoritmen för flera attribut är ännu inte beslutad. Party/raid kräver senare explicita regler för sammanslagning av deltagare, belöningsfördelning och låsning; schemat behöver inte uppfinnas på nytt.

När en definition avaktiveras finns gamla ID:n kvar för sparfiler; tidigare innehåll kan fortfarande visas och användas av befintliga snapshots. Innehåll får aldrig obemärkt ta bort en klass/referens som aktiva aktiviteter kräver. Vid framtida borttagning av en klass stoppar vi först nyrekrytering och definierar migration och befintliga medlemmars åtkomst. Återanvänd aldrig ett gammalt innehålls-ID för en ny betydelse.

## 7. Versionshantering för innehåll, regler och sparande

Tre separata versioner:
1. **Database/save schema version:** struktur och migrering av sparat tillstånd.
2. **Content release + definition version:** innehåll och numeriska värden (inkl. texter).
3. **Rules version:** generella beräkningsalgoritmer och tillståndsövergångar.

Policy för nya och befintliga aktiviteter (rekommendation):
- Ett genererat erbjudande behåller sina citerade kravnivåer, difficulty, duration, offerspecifika värden och startdeadline. En balanseringsrelease byter inte ut redan visade vanliga erbjudanden.
- Vid start beräknar servern aktuell behörighet, effektiva attribut, val, chans och varaktighet. Dessa sparas i en immutable snapshot tillsammans med konfigurations- och regelsversion. Även failure reward/recovery och side/choice regler som kan behövas senare finns i snapshot eller en immutable referens med bevarad version.
- Deltagande medlem kan inte byta utrustning/träna medan aktiviteten låser medlemmen. Uppdragets redan visade baschans påverkas inte av en senare konfigurationsändring. Vid spelarval används snapshot och tydliga gamla option-regler; det faktiska valet sparas.
- Pågående träning, recovery, återresa och butik-/rekryteringserbjudanden behåller bekräftad tidsåtgång/pris. Nya genereringar och aktiviteter använder gällande version.
- Om generella regler behöver ändras och äldre snapshots kräver gamla beräkningar, behåll bakåtkompatibel evaluator tills alla aktiva gamla aktiviteter avgjorts, eller definiera explicit migration. Bevara rapportens faktiska text och numeriska utfall även när katalogöversättningar ändras.
- Ändrad XP-kurva påverkar framtida nivåövergångar enligt dokumenterad policy; nedlevling eller retroaktiv borttagning av XP föreslås inte. Exakt migrering för redan intjänad XP behöver beslutas inför en sådan ändring. Inga magiska massändringar av sparfiler.
- Nya fält har säkra defaultvärden eller tydlig migration. Databasändring körs först i lokal/testmiljö mot kopia av syntetiska eller avpersonifierade sparfiler. Testa uppgradering, backup/återställning och gamla historikrapporter innan release.

## 8. Realtid och schemaläggning

### Serverauktoritativ tidsmodell

Spara authoritative start_at och due_at, inte en räknare som skrivs varje sekund. Serverns tidskälla används för alla regler. Klienten får server_now, tidsstämpel och status och kan räkna ner lokalt för visning. Vid 0 eller återkomst synkroniserar den med server; den får inte själv sätta status, lägga till belöning eller generera ett verkligt erbjudande.

Ett förfallet jobb körs genom en worker som söker tidsindexerade ScheduledEvent-rader med due_at <= server now. Den bearbetar förfallna händelser i guildordning; API kan också initiera begränsad catch-up innan ett kommando valideras. Arbetet får inte kräva att alla offline-spelare läses varje sekund. Worker pollar förfallna jobb i begränsade batcher, och kan väckas tidigare eller använda separat queue senare om mätningar motiverar det. En utebliven worker gör att resultat kan visas sent, inte att aktiviteterna får längre faktisk duration. Efter omstart processas förfallna händelser från databasen.

Förslagen ordningsregel: använd due_at som logisk händelsetid, sortera lika förfallotid deterministiskt (stabilt event-ID och uttrycklig prioritet för expiry), respektera kommandoordning efter catch-up. Resolve mission, recovery och efterföljande tillstånd baseras på den faktiska förfallotiden, inte tidpunkten en worker råkade köra. Exempel: 5 min recovery efter misslyckande 13:00 ska vara färdig 13:05 även när systemet återhämtar efter stopp 14:00. Uppdrag som kräver ett beslut skapar pending decision vid due_at; inget slutligt utfall/utbetalning tills valet och eventuellt extra tid är klara. Valet startar eventuell tilläggsaktivitet från serverns accepterade beslutstid.

Butik/kandidatrotation kan härledas till senaste 6h-epoch med stabil rotationsankare och konfigurerad version. Om spelaren varit offline i en vecka måste vi inte skapa varje historisk ovisad kandidatlista; generera rätt aktuell rotation vid behov och respektera redan sparade köp inom perioden. Ordinarie uppdrag på tavlan får inte automatiskt rotera förutom beslutade triggers; en missad urgent-expiry eller declined refill måste hanteras enligt sin faktiska due_at. För gamla förfallna händelser behandla i begränsade batcher och ge korrekt catch-up; inför mätbart tak per worker-batch, inte ett godtyckligt maximalt offlineintervall som förlorar spelarens resultat. Ingen prefixåterspelning som slumpmässigt ändrar redan realiserade uppdrag.

### Guildens blockerande medlemstillstånd

```text
Available --train--> Training --resolve(+1 stat)--> Available
Training --cancel(no stat gain)--> Available

Available --start mission--> OnMission
OnMission --ordinary result--> Available or Recovering
OnMission --decision becomes available--> AwaitingDecision
AwaitingDecision --select option, no extra time--> Resolve result
AwaitingDecision --select option, extra time--> OnMission (phase=extra)
Resolve result --> Available or Recovering
OnMission --cancel, no rewards--> Returning --> Available
Recovering --due or verified ad--> Available
Returning --due or verified ad--> Available
```

Dismissed marker är separat från tillgänglighetsstatus; endast Available och inte sista medlemmen kan lämna. Avbrott från AwaitingDecision är en öppen detalj (rekommendation: tillåt endast tydligt frivilligt avbrott med samma normala konsekvenser och utan belöning, men fastställ innan byggstart). Ingen ny mission kan startas på en medlem som fortfarande har en blockerande aktivitet. En unik constraint för aktiv aktivitet per member och en transaktionell behörighetskontroll hindrar dubbelbokning även mellan två samtidiga API-anrop.

## 9. Uppdragstavla och missionsmotor

### Offer lifecycle

```text
EMPTY -> AVAILABLE offer
AVAILABLE --start--> taken, create run, refill immediately
AVAILABLE ordinary --decline--> COOLDOWN -> refill at +15 min
AVAILABLE urgent --start deadline reached--> expired, refill immediately
AVAILABLE ordinary --verified refresh--> replaced
```

Fem logiska slots. Vid urgent generation: högst ett tillgängligt urgent offer, preliminärt 5 % per nygenerering om behörig urgent-mall finns och ingen urgent redan visas. Urgent deadline = genereringstid + erbjudandets startfönster. Validera start vid serverns tid < start_deadline_at; exakt gräns är utgången. Duration är oberoende av deadline. Utgången utan start ger inga rapporterade mission runs, XP, recovery eller guld. Redan startade uppdrag saknar sluttidsdeadline.

En innehållsdriven kandidatpool filtrerar på upplåsningar/guildnivå och viktar enligt guildens roster, klasser och nivåer/styrka. Utbudet får innehålla svåra uppdrag, och ska inte tvingas ge en lämplig mission till varje ledig medlem. Rekommenderad första generator utgår från BDD och simuleringarnas rosteranpassade viktning. Undvik duplicerad mall bland visade erbjudanden när tillräckligt innehåll finns; teknisk fallback om färre mallar är tillgängliga: låt tom slot invänta påfyllning eller välj en annan giltig instans enligt beslutad regel. Ny guild får konfigurerad starttavla med ett genomförbart (100 %) introerbjudande och övriga vanliga alternativ. Intro är frivilligt och återkommer inte som återkommande snabbuppdrag.

Refresh får endast ersätta vanliga väntande erbjudanden; brådskande, unika och aktiva påverkas inte. Föreslå att verified refresh även fyller tomma platser i cooldown direkt (tidigare väntan är alternativet), inte dubblar slots. Anti-exploit: start, avböj, refresh och expiry konkurrerar i samma transaktionella guildscope. Avbrott efter start ger ingen belöning och kräver återresa; risk för gratis offer-cycling genom start/avbrott ska mätas och reglerna för avbrott kan sedan balanseras.

### Start, val och resultat

1. Klienten begär preview av medlemsbehörighet, main chance, side options, risks, varaktighet och reward estimate.
2. Spelaren startar med offer ID, member ID, sidomålsval och förväntad revision/quote. Servern processar relevanta förfallna händelser och kontrollerar guildägare, verkligt erbjudande, deadline, klass, nivå, medlemstillstånd och val.
3. Beräkna success chance från versionerad gemensam evaluator, spara snapshot, skapa run/participant/activity, reservera member, ta bort offer och ersätt slot, schemalägg nästa event, returnera auktoritativ status. Alla ändringar i en transaktion.
4. Vid event: utan val, resolve; med val, skapa pending decision och lås medlem tills spelarbeslut. Stöd för tidigare visade sidomål vid start och senare upptäckt. Väntan ger inget straff. Kontrollera att event inte redan processats.
5. Vid val: verifiera nåbart option ID och prerequisites mot missionens snapshot/aktuella giltiga villkor i snapshot. Spara valet exakt en gång, lägg till explicit modifierare (t.ex. −15 procentenheter) och tidsfas. Sidomålens föreslagna MVP-ordning är main-roll, därefter sidomålsroll om main lyckats; oberoende sidomål kräver senare definierad regel. Få beslut att se likadant ut oavsett hur länge spelaren väntat.
6. Vid slutligt resolve: beräkna utfall med serverns slumpkällor och snapshot, pick matchande failure/success/side narrative och consequence, ge belöning, XP och eventuell recovery, skapa rapport och avsluta aktivitetsfasen. Avbrott ger noll guld, items, XP och recovery/return policy enligt BDD.
7. Belöning och historik skapas automatiskt när resultatet är avgjort (även offline). Att öppna rapporten markerar endast lässtatus.

### Sannolikhet och slump

Initialt main chance = clamp(effectiveAttribute / positiveDifficulty, 0, 1). Den gemensamma evaluatorn används av både preview på servern och slutresultat; klienten visar servervärdet med BDD:s riskintervall och nedåtavrundning. För skill/effect preview i klienten kan rent domänpaket återanvändas men serverresultat har företräde. 100 % avser exakt garanti i valda villkor, inte ett avrundat 99,99 %. Riskmodifierare appliceras i procentenheter och begränsas till intervallet igen. Avrundning påverkar inte verklig slump. Servern exponerar inte framtida slumputfall. För automatiska tester injiceras kontrollerad klocka och deterministisk slumptalskälla. Produktionsslumputfall ska vara stabila efter att utfallet registrerats: spara resultat i transaktion, inte ny slump vid upprepade läsningar. Vid tekniska återförsök ska antingen samma händelse vara helt ogjord eller samma bekräftade utfall läsas; använd en privat reproducerbar seed per logisk prövning om retries behöver determinism, aldrig klientkontrollerad seed.

## 10. Automatisk reward-grant och transaktionssäkerhet

Viktig invariant: en mission kan aldrig ge samma reward-grant två gånger, även om två enheter öppnar spelet samtidigt eller en worker startas om.

Föreslagen implementation:
- API-kommando med client_request_id och guildscope. Vid identisk retry återläs receipt; om samma ID används med annat innehåll, avvisa. Producerad receipt och muterat speltillstånd bekräftas tillsammans.
- Lås/serialisera ändringar för en guild under en kort databastrx (t.ex. lås guild-raden och endast nödvändiga rader, låsordning enhetlig). Oberoende guilder påverkar inte varandra. Läsrevision används för att upptäcka stale UI, inte som enda integritetsskydd.
- Claim en scheduled event atomiskt; efter crash återkör jobb vars lease löpt ut. Vid bearbetning kontrollera entity state och unik deduplication_key. Samma logical action blir no-op om redan commitad.
- ApplyRewardBundle skapar unika reward grant keys kopplade till run_id + reward type + recipient/source/ordinal. Samma transaktion skapar gold ledger rows, level/XP updates, item instances, final mission status och mission report. Vid fel rullas allt tillbaka, ingen halv reward. En rapport är immutable efter commit, separat read-status.
- Vid flera körningar/medlemmar: award Member XP till rätt deltagar-ID; guild XP en gång för lyckat huvudmål, inte per deltagare. Items till guildens inventory. Failed main ger enligt beslut ingen ordinarie guildreward; explicit partial loot och reducerad personal XP från snapshot är möjliga.
- Servern när nivåtrösklar nås: iterera över XP-överskott, uppdatera nivå i samma commit. Egen XP-kurva för Member/Guild. Ingen automatisk statbonus bara för att member-level ökar.
- Utrustningsköp och rekrytering: debitera pris, skapa föremål/medlem, reducera lager/erbjudande, uppdatera ledger och receipt atomiskt. Validera exakt pris och availability. Tillåt aldrig köp med otillräckligt guld eller sälja samma instans två gånger. Utrustade föremål flyttas endast med validerade lediga medlemmar.
- Manuell eller ad-driven förkortning av recovery/return: atomiskt avslutad aktivitet, tidigare planerade event blir inaktuella och no-op. Ett godkänt ad-kvitto kan konsumeras en gång, för exakt rätt åtgärd och guild.
- Läsanrop returnerar alltid utvecklat tillstånd efter relevant catch-up; om många väntande event kräver tid, returnera tydlig syncing/retry status snarare än att acceptera kommandon som bygger på inaktuellt tillstånd.

En sådan design kan ge "exakt en gång"-effekt i databasen trots att nätverksanrop/jobbleveranser kan upprepas. Garantin måste verifieras genom integrationstest och felinjektion; distributiv transport får inte antas vara exakt en gång.

## 11. API-kontrakt

Förslag till grupperade HTTP-endpoints, inte en färdig API-specifikation. Alla muterande anrop kräver autentisering, guildbehörighet, validerade parametrar och request-id. Data till UI hämtas via begränsade read models; inga framtida slumputfall eller interna privata identitetsdata exponerade.

| Operation | Förslag endpoint | Effekt |
| --- | --- | --- |
| Guild summary | GET /api/guild | Guld, XP, kapacitet, member-status, nya rapporter och väntande beslut, revision och server_now |
| Create | POST /api/guild | Skapa guild/bannerval, starttavla, noll guld och inga medlemmar |
| Members | GET /api/guild/members | Roster, effektiva/base stats och status |
| Recruit | GET /api/recruitment; POST /api/recruitment/{offerId}/hire | Hämta tre kandidater; validera pris och kapacitet, första gratis |
| Train | POST /api/members/{id}/train | Start med attribute_id och validerad duration; ingen guldkostnad |
| Dismiss | POST /api/members/{id}/dismiss | Kontrollerad avskedshandling; separat bekräftelse i UI |
| Activities | GET /api/activities; POST /api/activities/{id}/cancel | Aktiviteter och tider; avbryt enligt kind |
| Board | GET /api/missions/offers | Fem slots, cooldowntider, brådskande deadline |
| Preview | POST /api/missions/offers/{id}/preview | Server-beräknad chans, krav och konsekvens för member/side selection; ej mutation |
| Start | POST /api/missions/offers/{id}/start | Skapa run, aktivitet, ersätt offer |
| Decline | POST /api/missions/offers/{id}/decline | Sätt cooldown för vanlig slot |
| Decision | POST /api/missions/runs/{id}/decision | Validera och spara valt option ID exakt en gång |
| Inventory/Shop | GET /api/inventory; GET /api/shop | Items, slot, stock, priser, rotation |
| Equip/Unequip | POST /api/members/{id}/equipment | Validera samägarskap och tillgänglighet |
| Buy/Sell | POST /api/shop/offers/{id}/buy; POST /api/inventory/{id}/sell | Ekonomisk transaktion och nytt saldo |
| History | GET /api/missions/history?cursor=...; GET /api/missions/reports/{id} | Paginering, sparad historik och aktuell read-status |
| Read report | POST /api/missions/reports/{id}/read | Markera läst; aldrig ge reward |
| Rewarded action | POST /api/rewarded-actions/request; verifierad server-callback | Koppla ad till exakt target/action, konsumera verifierad reward, uppdatera state |

Serverfel ska returnera maskinläsbar orsak + lokaliseringsnyckel, t.ex. OFFER_EXPIRED, MEMBER_BUSY, CLASS_REQUIRED, LEVEL_REQUIRED, INSUFFICIENT_GOLD, CAPACITY_FULL, STALE_STATE, DECISION_ALREADY_RESOLVED, ACTION_NOT_AVAILABLE. Klienten kan uppdatera guildstatus och ge begriplig feedback från UXDD. GET/preview ändrar inte användarstyrda val; legitim catch-up av förfallna systemhändelser kan ändå ske före svar.

## 12. UI och webbläsare

Tre huvudvyer enligt UXDD: Guild, Members, Missions. Det mest värdefulla spelet kan visas via kompakt guild read model och detaljer på begäran. Servern skickar auktoritativ state revision, server_now, due_at för aktiviteter samt state. UI visar lokal nedräkning utan att anropa server varje sekund; synka vid sidöppning/återkomst, på timergräns, efter lyckat kommando och med måttlig polling under aktivt användande (t.ex. föreslaget 15–30 sekunder). Mät belastning och ändra intervallet. Eventuell push/websocket är senare optimering om det behövs. Ingen klientcache får göra det möjligt att genomföra ett uppdrag utan giltigt serversvar. UI ska vara tangentbords- och mobilvänligt och ha tydlig pending/error-state.

Frontend ska inte känna till enskilda uppdrags-ID:n för att rita specialvyer. Generiska komponenter visar requirements, participants, attribute badges, duration, status, rewards, options och reports. Klass- och effektetiketter kommer från innehållet. Ingen separat frontendlogik som måste ändras när nästa klass eller enkel uppdragsmall läggs till.

## 13. Kodbas, innehållsarbete och framtida projektstruktur

Föreslagen repo-layout (inga mappar eller kod skapade ännu):
```text
apps/
  web/                 presentation and API client
  api/                 request handlers, authentication, runtime
  worker/              persisted due-event processing
packages/
  domain/              pure rules, state transitions, math
  application/         use cases, module orchestration
  contracts/           DTO schemas, shared validation
  persistence/         database access, transactions, migrations
  content-schema/      validation and content load/publish tools
content/
  definitions/         classes, missions, equipment, stats
  balance/             central versioned configuration
  locales/en/          player-facing strings
docs/
  design/              versioned design decisions
  decisions/           ADRs: major technical decisions
  releases/            changelog and deployment notes
tests/
  integration/
  e2e/
  simulation/
```

Definitioner i innehållsdata är separata från spelerdata. Arbetssätt: redigera en versionerad fil -> validering i CI -> granska balanseringsdiff -> kör simulerings- och regressionstester -> publicera till test -> godkänn/sätt release -> deploy till produktion. Separat adminverktyg kan senare använda samma katalogvalidering och publish service; behövs inte i initiala utvecklingsbygget. Låt inte redigerbara innehållsdata innehålla eval, godtycklig kod eller okontrollerade formler. Ny mekanik definieras först som validerad typ/handler, därefter kan innehåll återanvända den.

Dokumentera större regeländringar i ADR-format: sammanhang, beslut, alternativ, konsekvenser, status och datum. Vid varje release dokumentera content/rules/database schema version och balansändringar tillsammans med testresultat. Detta särskiljer idéförslag från godkända regler och implementerade features.

## 14. Skalning, driftsäkerhet och datahantering

### Börja enkelt

Första drift kan vara web frontend + API/worker + en Postgres-databas. API kan hållas stateless mellan anrop (session hämtas/valideras via vald inloggning och beständig state), vilket underlättar flera processer. Egen guild är naturlig partitions-/låsningsgräns; undvik global serialization av alla spelares aktiviteter. Indexera bland annat due_at/status på events, guild_id/status på activities, guild_id och start_deadline_at på offers samt guild_id/resolved_at/id på historik. Äldre rapporter pagineras, inte hämtas hela i dashboard. Mät querytid, antal förfallna events och batchlag; optimera faktiska flaskhalsar. Framtida leaderboards läser aggregat/snapshots i stället för globalt låsta updates för varje mission. Om världsomfattande multiplayer tillkommer måste ekonomi- och konkurrensregler granskas separat.

### Säkerhets- och driftskrav (designmål)

- Återanvänd etablerad auth och sessionshantering. Kontrollera ägarskap på servern vid varje läs/mutation och alla relaterade objekt. Ingen egen lösenordslagring föreslås.
- Schemaläggning, RNG, pris, reward, XP och inventory är aldrig klientauktoritativa. Beakta felaktiga/stora payloads, ogiltiga option-ID:n och snabba upprepade start/refresh-anrop. Servervalidering, rimliga rate limits, loggning av kommandofel och revisionsbara ekonomiflöden införs. Exakt hotmodell och säkerhetsval granskas före produktionsdrift.
- Krypterade anslutningar, begränsade databasroller, secrets utanför repo och loggar, separata test/prod credentials. Ingen personlig information i telemetry som inte behövs. Definiera datahanterings- och raderingspolicy för konton innan extern lansering; teknisk/juridisk granskning senare.
- Separata miljöer local/dev, test och production. Syntetiska testkonton; dokumentera schemaändringar, backupfrekvens, återställningsrutin samt rollback-begränsningar. En schema-migration som inte går att reversera kräver plan och kompatibla steg. Verifiera återställning praktiskt.
- Observability: request latency och error rates, worker lag/backlog, antal duplicate receipts/no-op, mission runs per outcome, economy ledger mismatch (ska vara noll), count av aktiva aktiviteter/guilder, timeout. Gameplaystatistik inkluderar anonymiserade/aggregata speltestmått efter fastställd dataprincip. Använd inga verkliga spelarkonton i test utan uttrycklig åtkomst.
- Annonsfunktioner: initialt stub för verifierad dev-only belöning; aldrig aktiverad i production av misstag. Riktig integration bakom verifierad provider event, privacy-/consent- och plattformsgranskning. Inga rewards på ett påstående från klienten om att en annons spelats. Den fria väntan ska alltid fungera.

### Preliminära verifieringsmål (inte bevisad kapacitet)

Initialt small-studio load scenario: 1 000 syntetiska guilds med flera medlemmar, 100 samtidiga aktiva klienter i testmiljön, blandning av start, läsning och förfallna events. Mål som QA/Technical Director utvärderar: p95 för enkla serveranrop under 300 ms i definierad testmiljö (exkl. autentiseringsleverantör och ovanlig lång offline-catch-up); scheduler lag under 30 sek för normallast; noll dubblettutbetalningar, ekonomimismatch, negativa saldon eller dubbelbokningar; minst ett framgångsrikt test av processomstart med förfallna aktiviteter; mät återställningstid och eventuell catch-up för lång offlinetid. UI-mål: första användbara vy inom cirka 2 sekunder i avtalad nätverks-/enhetsprofil. Dessa är föreslagna mätmål, inte användarvolymer, SLA eller kostnadsuppskattningar.

## 15. Testbarhet och definition of ready

Ingen spelkod skrivs ännu. Domänregler ska kunna testas med en virtuell klocka och injicerad slump, ersatta externa gränssnitt och riktig testdatabas för transaktionsgränser. Tidssimuleringar måste vara snabba (hoppa i tiden). Belöningar, kandidatgenerering, stat/kurvor och sidomålslogik testas på rena regler. Exempel på tekniska acceptance checks:

| Kontroll | Krav |
| --- | --- |
| Offline mission | Start 10:00, duration 5 min; beräkna/rapportera resultat vid logisk 10:05 även om första återkomst är 17:00. |
| Offline training | Ett slutfört pass ger exakt +1 trots omladdningar eller två enheter. |
| Startdeadline | M017 start 14:59 vid deadline 15:00 och duration 60 min är tillåtet; start 15:00 avvisas och plats ersätts. |
| Pending decision | Slutpunkt offline; obegränsad väntan utan riskförändring från frånvaron. |
| Reward exactly once | Två workers och parallell API-läsning/kommando; en slutrapport och en uppsättning reward grants. |
| Failure during transaction | Simulera fel mellan ledger och XP; inget delvis sparat utfall. Retry når samma logiska resultatsättning. |
| Concurrency | Dubbla startkommandon för samma medlem, eller från två enheter med samma offer; exakt ett godtas. |
| Dismiss/Equipment | Sista medlem skyddad; upptagen member/gear spärrad; samma item inte samtidigt på två. |
| Balansrelease | En aktiv run, träningsaktivitet och offer över versionsbyte använder sina snapshots; ny run/offer använder förväntad ny version enligt policy. |
| Ny testklass | Lägg in syntetisk andra klass och mission via innehåll, utan nya domänhandlers; rekrytera, träna, matcha hårda krav, starta/resolve. Ta bort ur nyrekrytering utan att ta bort historik. |
| Nya mallar/item | Lägg till en ny mall, bonusföremål, lokalisering och ändrat träningsvärde via katalog; validering, UI och grundflöde fungerar. |
| Ads dev/test | Godkänd testreceipt ger åtgärd en gång; avbruten/upprepad receipt ger inget. Inget testläge i prod. |
| Lång offline | Reproducera events, recovery, expired offer och rotationsstate över flera dagar; inga tappade events eller förlorade rewards. |

Testa både lyckad och misslyckad väg. Riktiga UI/DB/API-testfall, full acceptanslista och lasttest hör till kommande QA Test Plan. Vid konflikt måste spelbesluten och testresultaten vara granskningsbara.

## 16. Öppna teknikbeslut före implementation

- Bekräfta stack/hosting och repoägarskap, samt konto- och autentiseringsform, databasleverantör och budget. Verifiera aktuella officiella produktdokument och kostnader när ett konkret val görs.
- Fastställ content och save schema v0.1 på faktisk implementation, inklusive klassprofil/tidskurva och versionerad reward/choice modell.
- Bekräfta de föreslagna detaljreglerna för avbrott i AwaitingDecision, refresh när cooldown finns, fallback när tavlan saknar kandidater och framtida versionpolicy för kurvbyte.
- Gör konkret API schema och felkontrakt. Sätt schemaläggningens transaktionsgränser och constraints, definiera retry/lease policy och test av låsordning.
- Besluta exakt hur guildens namn och banner valideras (längd, tillåtna alternativ) och hur kontots startflöde går. Slutlig banner/visuell design senare.
- Gör QA Test Plan, prioritera backlog/milstolpar, definiera staging/publicering och sätt upp versionshantering innan första spelkod. Dokumentera vem som godkänner större beslut (användaren som Product Owner).

## 17. Rekommenderad produktionsordning (ännu ingen utveckling)

1. Tekniska grundbeslut och repository/arbetsregler, lokal utvecklingsmiljö och syntetisk testdatabas.
2. Datakontrakt, versionerad innehållskatalog och rena domänregler med automatiska tester.
3. Serverauktoritativ guild/roster/recruitment/economy, kontointegrering/testautentisering.
4. Activity/time/event worker, träning och enkel solo-mission inklusive automatiska belöningar och rapporthistorik. Bygg en liten vertikal, sammanhängande funktion innan övrig omfattning.
5. Uppdragstavla, samtidigt pågående solouppdrag, risk och val, sidomål, urgency, återresa/recovery.
6. Utrustningslager/shop, rotationslogik och konfiguration; teststub för en frivillig ad-belöning.
7. Responsivt enklare UI kopplat stegvis till färdiga serverfunktioner (inte ett separat frontend-spel med fuskstate). Testa båda enheter stegvis.
8. QA, integration/lasttest, intern build, balansering och senare leveranser.

Innan vi påbörjar stegen ovan: skapa QA-testplan och konkret backlog med acceptanskriterier. Första kodmilstolpen kräver uttryckligt startbeslut från användaren. Världskarta, guildhall och övriga uppskjutna funktioner får inte smyga in som beroenden.

**Technical Director-bedömning:** modulär monolit med beständig serverstate, datadrivet innehåll, transaktionell reward-grant, versionerade snapshots och återanvändbara domänregler är lämplig första grund. Utbyggbarhet ska bevisas med det syntetiska klass-/innehållstestet, inte bara beskrivas i ett dokument. Säkerhet och skalbarhet ska verifieras i senare implementation.
