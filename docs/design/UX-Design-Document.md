# UX Design Document v0.2 · Guildmaster

> **Läsanvisning 2026-12-23:** Detta är ett daterat design- och förproduktionsunderlag, inte aktuell projekt- eller teststatus. DEV-001–022 är accepterade inom sina respektive avgränsningar; MS2 pågår och DEV-023/Q2 är nästa steg. För aktuell implementation, avgränsningar och bevis se [roadmap](../ROADMAP.md), [QA-index](../qa/README.md) och [senare beslut](../decisions/README.md). Texten nedan beskriver den ursprungliga planeringen; ändra inte beslutade spelregler utifrån äldre förslag.

**Förproduktion · 2026-12-21 · Förslag för granskning**

Utgår från projektplan v0.86, BDD v0.1, Content Package v0.1 och godkännande av längre uppdrag. Syftet är att fastställa spelarflöden och informationsstruktur innan teknisk design. Detta är inte en grafisk prototyp, en körbar app eller en slutligt formgiven produkt. Alla spelarvända exempel är på engelska. Ingen världskarta, illustration, guildhall, avancerad grafik eller framtida funktion ingår.

## 1. Upplevelsemål

- Återvändande spelare ska inom några sekunder förstå vad som är färdigt, vem som är ledig och om ett beslut behövs.
- Spelaren ska kunna fatta ett nytt meningsfullt beslut vid ett kort besök, gärna med få tryck.
- Spelaren ska aldrig behöva gissa varför en handling inte går att utföra. Visa krav och orsak, samt vad som kan göras istället.
- Tidsinformation i timmar/minuter avser verklig tid. Avslutade aktiviteter, återhämtning, utgångna erbjudanden och väntande beslut ska vara tydliga vid återkomst.
- Text, listor, enkla mätare, knappar och statusetiketter räcker. Läsbarhet, kontrast, tangentbordsnavigering och mobilanpassning prioriteras.
- Inga tvingande annonser. Visa alternativ som gratis väntan, återhämtning eller träning när det är möjligt.

## 2. Informationsarkitektur

Tre primära ingångar (tidigare designbeslut):

| Huvudvy | Funktioner |
| --- | --- |
| Guild | Översikt, guildnivå och XP, guld, medlemskapacitet, varningar, aktiva aktiviteter, rapporter och direkta nästa handlingar. |
| Members | Medlemslista, medlemssida, träning, utrustning, rekrytering, inventarie, utrustningsbutik. |
| Missions | Uppdragstavla, uppdragsdetaljer, val av medlem, pågående uppdrag, väntande beslut, historik. |

Förslag till underflikar:
- Members: Roster / Recruit / Equipment (Equipment innehåller Inventory / Shop).
- Missions: Board / Active / History. Väntande beslut finns under Active och prioriteras även i Guild.
- Inställningar och konto nås via en liten sekundär meny, inte en fjärde primär vy.
- Mobil: tre fasta nedersta huvudflikar; underflikarna högst upp i respektive innehållsvy. Dator: sidomeny eller samma tre huvudflikar i toppen. Samma route-/informationsstruktur, olika placeringar. Enkolumn på mobil, två kolumner på större skärm om det förbättrar överblicken. Ingen funktion får kräva hover.

## 3. Första spelstart

1. **Create your guild**: ange Guild name, välj enkel Banner (färg + mönster som textval eller enkel platshållare). Visa ingen karta eller biomeväljare initialt. Förhandsvisning kan vara en enkel textbeskrivning av valet.
2. **Recruit your first member**: tom Guild-vy förklarar att första rekryteringen är gratis; Recruit öppnar de tre kandidaterna. Visa klass, nivå, Strength/Agility/Intelligence och pris för varje kandidat.
3. **Choose a mission**: när medlemslistan inte är tom får Board vara tydlig nästa väg. Intro är ett erbjudande bland de fem, frivilligt. Den första spelaren får starta vilket behörigt uppdrag som helst.
4. **Return when ready**: tidsinformation synlig direkt efter start. Spelaren kan lämna vyn eller stänga spelet.
5. **See the result**: visa uppdragsrapport, utfall, guld, XP, eventuella skador och nästa status.
6. **Choose how to grow**: när guld och medlemskapacitet tillåter kan spelaren rekrytera eller köpa utrustning. Träning når man från respektive medlem.

Tutorial: frivillig vägledning som senare kopplas till befintliga vyer utan alternativ spellogik. Den byggs inte initialt utöver begriplig tomstatus och kontextuella instruktioner.

## 4. Guild · översiktsvy

Prioriteringsordning vid återkomst:
1. Beslut som väntar.
2. Nya slutrapporter.
3. Lediga medlemmar (eller första rekrytering).
4. Uppdrag, träning, recovery, återresa och deras återstående tid.
5. Guildnivå / XP / guld / medlemskapacitet.

Guildvärdena ligger kompakt i toppen även om de inte konkurrerar med de viktigaste handlingarna. En återvändande spelare ska inte behöva läsa varje medlemssida.

Textwireframe (exempel, inte sparad speldata):

```text
Ironwood Guild                  Guild Level 2
Gold 42               Members 2 / 3
Guild XP 18 / 122

NEEDS ATTENTION
A Child in the Thicket | Rowan   [Make decision]
Find the Lost Lamb              [Read report]

MEMBERS
Mira · Knight · Level 2
Available                    [Send on mission] [Train]

Rowan · Knight · Level 2
Awaiting decision              [View decision]

Guild            Members             Missions
```

Vid tom nygrundad guild visas primärt "Recruit your first member — Free". Vid inga väntande beslut eller rapporter behövs ingen tom "Needs attention"-sektion. En medlem som är upptagen har status och återstående tid, inte en startknapp som ser aktiv ut.

## 5. Members · lista och detalj

Listan visar namn, klass, personlig nivå, aktuell status, de tre effektiva attributen och om utrustning finns. Öppna detaljer för mer information. Statusar:
- Available
- Training
- On mission
- Awaiting decision
- Recovering
- Returning (efter frivilligt avbrott)

Member details:

```text
Mira · Knight · Level 2
Available
Member XP 5 / 142

                 Base   Gear   Total
Strength           8     +3      11
Agility            7      0       7
Intelligence       7      0       7

Equipment: Iron Sword          [Change]
[Train] [Choose mission]
[Dismiss member]                (secondary)
```

Skillnaden mellan bas och effektivt attribut ska synas. Träning väljer ett av tre attribut, visar nästa värde, exakt tid, noll guld och förklarar att medlemmen blir upptagen. [Start training] startar först efter uttrycklig handling. [Cancel training] varnar att tillhörande attributökning uteblir. Pågående träningspass återupptas inte automatiskt.

Avsked är en sekundär destruktiv handling, separerad från vardagsknappar; kräver bekräftelse med namn, permanent konsekvens, utrustning som återgår till inventory och att ingen återbetalning ges. Upptagna medlemmar kan inte avskedas. Sista medlemmen får inte avskedas och orsaken visas.

## 6. Recruit och Equipment

**Recruit** visar upp till tre kandidater, pris, tillgängliga klasser och personliga stats före köp. Första är gratis. Timer för automatisk listförnyelse. Frivillig [Watch ad to refresh] med tydlig effekt; inga tvingande annonser. Om guilden är full ska medlemstak och nästa möjlighet för expansion förklaras. Om guld inte räcker visas pris och skillnad. Bekräfta efter att validering av tillgång, pris och medlemsgräns lyckats. Första rekryteringen har inget guldkrav.

**Equipment / Inventory** visar föremål, stats, vem som använder dem eller att de är i lagret. Medlem kan bära ett föremål. Välj ledig medlem och jämför gammal/ny attributbonus. Byte/flytt mellan lediga medlemmar är gratis; om föremål sitter på upptagen medlem förklaras spärren. Förslag: vid byte returneras gammalt föremål till inventory. Försäljning kräver tydligt säljvärde; om föremålet är utrustat tar man av det först och medlemmen måste vara ledig. Köpt, sålt och fynd redovisas tydligt.

**Shop** har två grupper: Basic och Rotating. Visa pris, bonus, lager och eventuell guildnivå för upplåsning. Rotating visar tid till förnyelse; specifikt intervall är ett arbetsvärde. Förhandsvisa påverkan på vald medlem med befintligt gear innan köp. Förslag: köp lägger föremålet i inventory, därefter kan spelaren välja [Equip now] om medlemmen är ledig. Ingen automatisk utrustning.

## 7. Missions · Board och val av medlem

Board visar maximalt fem erbjudanden i prioritetsordning: brådskande först, sedan övriga, med förutsägbart resultat vid nya erbjudanden. Föreslagen sortering av vanliga uppdrag är stabil först-in ordning, ingen automatisk omflyttning om spelaren jämför. Varje kort/rad visar namn, kategori, krav på klass/nivå, huvudattribut, varaktighet, huvudbelöningar och typ av val/sidomål om det är känt. Oväntade val avslöjas inte. Frågetecken eller label "Decision at end" endast om uppdraget avsiktligt förhandsannonserar val. Risken är unik per medlem, inte en allmän fast procentsats. Visa success chance och risketikett när en medlem har valts; före val kan raden visa antal behöriga tillgängliga medlemmar istället.

Brådskande erbjudande: visa **Start before** (absolut tid eller återstående tid) åtskilt från **Duration**. Exempel: "Starts within 12m · Duration 60m". Det kan startas trots att varaktigheten är längre än erbjudandefönstret. När startdeadline nås försvinner erbjudandet och ersätts, även om detaljerna är öppna. Inget straff eller belöning. Visa "This offer has expired" om spelaren hade detaljerna öppna; ingen falsk bekräftelse. Redan startade uppdrag har ingen sluttidsdeadline.

### Mission detail · exempel

```text
Clear the Trade Road
Combat       Required: Knight, Level 1
Duration: 5m      Main attribute: Strength
Rewards on success: 10 gold | 15 Member XP | 5 Guild XP

Select a member:
  Rowan · Knight L1 · Available
  Strength 9 (+0)     100% Guaranteed
  Mira · Knight L2 · Available
  Strength 11 (+3 included)    100% Guaranteed
  Alden · Knight L1 · Training (6m remaining)  Unavailable

Failure consequence: 3m recovery (if failed)

[Start mission]        [Decline offer]         [Back]
```

Exempelvärden enligt M002 (Difficulty 9, Rowan STR 9; Mira effektiv STR 11). Om en sida har valt medlem, ska exakt risketikett avse den personen. Visa både klass- och nivåkrav även om de uppfylls. Upptagna eller obehöriga medlemmar visas med orsak (kan ev. ligga under "Unavailable"). Byt medlem eller eventuellt sidomål och se chansen ändras direkt. 100 % får inte visas på en avrundad lägre chans.

**Start mission**: aktiv först när aktuell medlem är tillgänglig, behörig, eventuella sidomålsval är giltiga och erbjudandet finns kvar. Visa duration, risk, guld/XP, kända konsekvenser och sidomål före bekräftelse. Start endast vid uttryckligt tryck; att öppna detaljer avböjer/startar inte uppdrag. Om en ny situation uppstått (deadlinen har nåtts eller annan enhet har skickat medlemmen), visa den faktiska orsaken och uppdatera vyn. Vid godkänd start försvinner raden från Board, nytt erbjudande fyller platsen omedelbart, och aktivitet syns under Active.

**Decline offer**: avböj vanliga erbjudanden gratis. Tom plats visar "New offer in 14m 59s" tills återfyllning, preliminärt 15 min. Spelaren kan stanna kvar och välja ett annat erbjudande. [Watch ad to refresh board] är sekundär, med text att alla väntande vanliga uppdrag byts ut; brådskande, unika och pågående påverkas inte. Efter refresh är erbjudanden/nya timerlägen konsekventa med serverns resultat. Annonsintegration bestäms tekniskt senare.

## 8. Missions · Active, beslut, rapport och History

**Active**: varje aktivitet visar deltagare, uppdrag, status, återstående tid och [Details]. Vid avbrott visas att belöningar och XP uteblir samt preliminär återresetid. Vid beslut ska avbrottets exakta regler granskas; användaren ska inte kunna oavsiktligt förlora ett uppdrag i en beslutssituation. Återresa/återhämtning visas med timer. Möjlighet till frivillig reklam enligt tidigare beslut.

**Awaiting decision**: visar berättelsen och tillgängliga val med full känd påverkan. Inga nedräkningar som pressar spelaren att välja. Tillkommande risk och tidsåtgång visas innan val; nytt beslut får inte dra tillbaka gammal fastställd belöning utan att konsekvensen är tydligt beskriven.

```text
The Merchant's Last Delivery
Rowan · Awaiting decision
A detour could recover the satchel, but the cart would be exposed.

Finish the escort
  Main success chance: 78.5%
  Added time: None

Recover the satchel first
  Requires Agility 9 — met
  Main success chance: 63.5% (−15 percentage points)
  Side success chance: 69.2% if main succeeds
  Extra time: 5m | Extra reward: 15 gold if side succeeds

[Choose option]    (after selection)
```

Illustrativt scenario: effektiv STR 11 mot D14 ger exakt 78,571… % (visat 78,5 %); efter −15 procentenheter visas 63,5 %. AGI 9 / D13 ger 69,2 % visad chans. Förslag: förhindra dubbla val med servervalidering och lås det valda alternativet. Sidomål som inte uppfyller kraven visas oåtkomliga med orsak. När val leder till extra tid startar ny realtidsaktivitet; väntan på själva beslutet orsakar inget misslyckande.

**Mission report**: titel, medlem, färdigtid, resultat (Success / Failed / Cancelled om relevant), specifik berättelse, faktiskt guld/föremål/Member XP/Guild XP, sidomålets utfall, val och konsekvenser. Inga fiktiva belöningar vid misslyckande. Recoverytid och nästa tillgänglighet visas tydligt. Beslutat: belöningen bokförs automatiskt exakt en gång när det slutliga utfallet avgjorts, även offline. Rapportens lässtatus är separat och [Read report] krävs inte för att få belöningen. Vid väntande beslut är utfallet ännu inte slutligt.

**History**: sortera avslutade uppdrag nyast först; visa datum/tid, deltagare, namn och resultat, öppna hela rapporten. Historiken sparas från början och gamla rapporter ändras inte av redigerade mallar. Förslag: enkel paginering/ladda fler; ingen statistikdashboard initialt. Avböjda eller utgångna erbjudanden utan start är inte genomförda uppdrag och hör inte till rapporthistoriken.

## 9. Tillstånd, tillgänglighet och återbesök

| Situation | UX-reaktion |
| --- | --- |
| Ny guild | Visa första gratis rekrytering, ingen tom statistikdominerad vy |
| Ingen ledig medlem | Visa aktiviteter och återstående tid, länka till relevanta detaljer |
| Ingen behörig medlem | Visa klass-/nivåkrav och saknade förutsättningar; tillåt att avböja vanligt uppdrag |
| Tavla delvis tom | Visa påfyllning för tomma platser; inga låtsasuppdrag |
| Deadline nådd | Endast erbjudandet tas bort, inget misslyckande för medlem |
| Väntande beslut efter offline | Fullt tillgängligt utan tidsstraff, prioriterat på Guild |
| Anslutning bruten | Visa att ny handling inte kunde verifieras, inget falskt framgångsmeddelande; ladda om/synka när möjligt |
| Två enheter samtidigt | Vyn uppdateras efter serverns auktoritativa svar; inga dubbla rekryteringar eller belöningar |
| Annons misslyckas/avbryts | Visa att effekten inte har slutförts om den inte faktiskt godkänts; normal väntan fungerar |

UI-krav: visningar av återstående tid får inte bli negativa; visa "Ready" eller relevant status när tiden nått noll. Textlabel plus färg/ikon för risk och status, aldrig färg som enda signal. Ingen obligatorisk hover eller horisontell scroll för huvudbeslut på mobil. Knappar för text och primär handling är stora nog att använda med fingret. Alla formulär har etiketter och inline-fel. Tid återges begripligt (t.ex. 4h 10m, 5m 20s; lokal tid för absolut timestamp), auktoritativa tider lagras som teknisk modell separat.

## 10. UX-acceptanskriterier före implementation

- En ny spelare kan identifiera nästa handling utan tutorial.
- En återkommande spelare kan nå väntande beslut, rapport eller ledig medlem direkt från Guild.
- Alla fem erbjudanden ryms i lättöverskådlig lista, med scroll efter behov på mobil; inte krav att allt syns samtidigt på minsta skärm.
- Skillnaden mellan erbjudandets startdeadline och uppdragets varaktighet kan förstås utan att läsa lång dokumentation.
- Spelaren ser krav, vald medlems faktiska chans och konsekvens innan ett uppdrag startas.
- Medlem som inte är ledig kan inte dubbelbokas; UI visar varför. Servern behöver senare verifiera samma regel.
- Ändrad utrustning ger synligt ändrade effektiva attribut, och träning visar basattributets utveckling.
- Två parallella solouppdrag syns separat och visar korrekt rapport för rätt medlem.
- Avbruten träning, misslyckat uppdrag, utgånget erbjudande och väntande beslut ser olika ut.
- Historiken kan läsas utan att påverka belöningar eller uppdrag.
- Alla primära flöden fungerar med tangentbord och på mobil utan grafik.

## 11. Öppna UX-frågor och nästa leverans

Föreslagna detaljval att granska: placering av huvudnavigation på desktop; sortering av tavlan; om avbrutna uppdrag får en historikpost utan belöning; exakt banner-platshållare. Föreslagen UX-struktur och wireframes är underlag för teknisk design, inte beslut om serverteknik.

Nästa fas efter granskning: Technical Design Document (datamodell, serverauktoritet, realtidsaktiviteter, tillståndsmaskin, behörighetsregler, transaktioner, versionerade uppdragsmallar, API-gränser, felhantering och migrering). Därefter QA-testplan och producerad utvecklingsbacklog. Ingen spelkod skrivs ännu.
