# Spelprojekt · Studiostart

> **Läsanvisning 2026-12-23:** Detta är ett daterat design- och förproduktionsunderlag, inte aktuell projekt- eller teststatus. DEV-001–022 är accepterade inom sina respektive avgränsningar; MS2 pågår och DEV-023/Q2 är nästa steg. För aktuell implementation, avgränsningar och bevis se [roadmap](../ROADMAP.md), [QA-index](../qa/README.md) och [senare beslut](../decisions/README.md). Texten nedan beskriver den ursprungliga planeringen; ändra inte beslutade spelregler utifrån äldre förslag.
>
> Spelbrief och tidigare beslut bevaras; äldre produktionsnoteringar i slutet är historik. Det finns nu en fungerande lokal kärnloop, men ingen publik release.

**Version 0.93 · Speldesignbaseline (ursprungligen MS0 Foundation Setup)**  
**Status:** Premiss, målgrupp och realtid är fastlagda. Uppdragens två förlopp är också fastlagda. Startkraven för uppdrag är också fastlagda. Träning utvecklar valda egenskaper och uppdrag ger erfarenhet. Strength, Agility och Intelligence påverkar chansen att lyckas med uppdrag. Första versionen använder ett huvudattribut per uppdrag. Spelaren ser chansen att lyckas i procent före start. Misslyckade uppdrag ger ingen uppdragsbelöning och kan leda till vila. Ett misslyckande kan ge en bråkdel av erfarenheten från ett lyckat uppdrag. Spelaren grundar sin egen guild och börjar utan guildmedlemmar.

## 1. Spelbrief

Vi fyller i briefen i ordning. Ett par meningar per punkt räcker för att börja.

| Beslut | Fråga | Status |
| --- | --- | --- |
| Spelarens roll | Spelaren är en Guildmaster som leder sin guild mot storhet. | Beslutat |
| Spelstart | Spelaren skapar en guild, väljer namn och utformar en guildfana. Alla guilder börjar på samma startplats i första versionen. Guilden börjar utan guildmedlemmar. Den första guildmedlemmen rekryteras kostnadsfritt bland flera kandidater och spelaren väljer bland tillgängliga klasser. | Beslutat |
| Återkommande handling | Spelaren planerar vad olika medlemmar ska göra under den kommande tiden, tränar dem och skickar dem på uppdrag. | Beslutat |
| Upplevelse | Vad ska spelaren känna när spelet fungerar som bäst? | Öppet |
| Spelcykel | Ge guildmedlemmar träning eller uppdrag. Aktiviteterna fortsätter i realtid även när spelet är stängt. När spelaren återvänder kan hen se ett färdigt resultat eller få göra ett val som påverkar hur uppdraget slutar. | Grund beslutad |
| Målgrupp och spelstund | Personer som gillar strategispel och vill ha något att spela under en lugn stund på jobbet eller på fritiden. | Målgrupp och användningssituation satta. Speltid öppen. |
| Projektets mål och ramar | Frivilliga reklamvideor för att uppdatera uppdragstavlan, slutföra återresan efter avbrutna uppdrag eller slutföra återhämtningen är planerade intäktskällor. Tid, budget och övriga intäktsmodeller återstår. | Delvis beslutat |
| Plattform och teknik | Webbläsarspel för dator och mobil. Spelaren kan logga in från olika enheter och fortsätta med samma guild. | Plattform och kontobaserat sparande beslutade. Teknikval återstår. |

**Arbetsform:** En huvudfråga åt gången under idéarbetet. I projektloggen markeras ett inslag som *förslag* tills det har godkänts. Ett speltestresultat dokumenteras som en observation.

### Plattform och sparande

Spelet ska fungera i webbläsaren på dator och mobil. Spelaren loggar in och kan fortsätta spela med samma guild på olika enheter. Som teknisk utgångspunkt lagras det gemensamma speltillståndet på servern, inklusive start- och sluttider för aktiviteter. Samma färdiga uppdrag eller träning ska endast kunna ge utfall och belöningar en gång, även om spelaren öppnar spelet på flera enheter samtidigt. Gränssnittet anpassas till båda skärmstorlekarna. Teknik och inloggningsmetod beslutas inför implementationen.

### Språk och lokalisering

Engelska är beslutat som första språk för all spelarvänd text och alla gränssnitt, inklusive uppdragsbeskrivningar, rapporter, val, felmeddelanden och tutorial. Textresurser ska hållas åtskilda från spellogik och knytas till stabila identifierare, så att ytterligare språk kan läggas till senare utan att ändra grundsystemet. Ingen ytterligare översättning behöver utvecklas initialt.

### UX och navigation · rekommendation

**Beslut om första utvecklingsversionen:** Ett enkelt, funktionellt gränssnitt med text, listor, knappar och tydliga statusvärden. Ingen faktisk spelgrafik, illustrerade platser eller karta byggs initialt. World Map och territoriell utforskning skjuts upp. Förbered endast sådana utbyggnadspunkter som behövs för att kunna lägga till detta senare. Grundsystemen prioriteras framför visuell utsmyckning.

Guild är startsidan efter inloggning. Den ska hjälpa spelaren att inom några sekunder förstå vad som behöver uppmärksamhet, vad som pågår och vad nästa möjliga handling är. Första gången guilden är tom ska nästa tydliga handling vara att rekrytera den första medlemmen. Vid återkomst prioriteras uppdrag som väntar på ett val, färdiga rapporter och lediga medlemmar framför övrig statistik.

| Huvudvy | Funktion |
| --- | --- |
| Guild | Överblick över guildnivå, guld, medlemsgräns, uppdrag, träning och beslut som väntar. Direktlänkar till relevanta handlingar. |
| Members | Medlemslista, nivå, attribut, status, träning och utrustning. Rekrytering och utrustningsbutik nås här. |
| Missions | Uppdragstavla, aktiva uppdrag, räknare, startkrav och procentuell chans för vald medlem. Uppdragsrapporter och eventuella val hanteras här. |
| World Map (senare release) | Upptäckta och tillgängliga territorier, fog of war samt lokala uppdrag och krav när det passar kartans upptäcktsregler. Ingår inte i första utvecklingsversionen. |

På dator kan huvudvyerna ligga i en fast sidomeny, och på mobil i en nedre navigationsrad. Använd samma informationsstruktur och anpassa placeringen av innehållet till skärmstorleken. Medlemmar och uppdrag ska kunna öppnas från översikten direkt till relevanta detaljer. Rekrytering och utrustningsbutik är egna funktioner men kan nås från Members i stället för att ta två ytterligare platser i huvudnavigationen. Framtida funktioner såsom guildhall kan senare få en tydlig ingång när de introduceras. Håll viktiga tillstånd tydliga i text och visuellt, även utan färg.

UX-Design-Document.md v0.1 innehåller första förslaget till informationsstruktur och textbaserade wireframes för nygrundad och återkommande guild, medlemsvyer, uppdragstavla, rekrytering, inventarie, utrustningsbutik, beslut och rapporthistorik. Detaljförslagen ska granskas före teknisk design och verifieras genom senare speltest. Ingen grafisk eller körbar prototyp har skapats.

### Spelare och tävling

Leaderboard är en möjlig framtida funktion och är inte prioriterad för första versionen. Förslag: börja med individuella guilder i egna spelvärldar. En senare leaderboard kan jämföra guildnivå, avklarade uppdrag eller andra fastställda resultat. Eventuell direkt interaktion mellan spelare är en öppen framtida fråga.

### Grunda en guild

Spelaren väljer guildens namn och fana i en ny spelomgång. Alla nya spel börjar på samma definierade startplats. Valbara startplatser och biomer kan introduceras senare. När guilden är skapad är medlemslistan tom. Spelaren väljer klass bland de tillgängliga klasserna när den första guildmedlemmen rekryteras. Den första rekryteringen är kostnadsfri och spelaren väljer bland flera kandidater. Senare rekryteringar kostar guld. Naturligt starkare kandidater av samma klass och nivå kan ha något högre rekryteringspris. Prisskillnaderna ska vara måttliga. Den första rekryteringen är fortfarande kostnadsfri bland sina kandidater. Exakta prisnivåer, hur fanan utformas och vilken plats som blir den gemensamma startplatsen är öppna frågor.

### Rekryteringssystem

Spelaren har ett begränsat antal tillgängliga rekryteringskandidater samtidigt. Varje kandidat har individuellt namn, attribut, klass och rekryteringskostnad. Spelaren kan inspektera dessa innan rekrytering. Vilka kandidater som kan dyka upp påverkas av guildens utveckling och vilka klasser som finns tillgängliga.

Kandidatlistan förnyas automatiskt i realtid även när spelet är stängt. Spelaren kan också frivilligt titta på en reklamvideo för att förnya listan direkt. Tre tillgängliga kandidater och en automatisk förnyelse var sjätte timme är godkända preliminära balansvärden. Antalet och intervallet ska kunna justeras centralt efter speltest. Spelarens första rekrytering är fortfarande kostnadsfri.

### Avsked av guildmedlemmar

Spelaren kan permanent avskeda en guildmedlem som är tillgänglig. Medlemmar som tränar, är på uppdrag, återhämtar sig, återvänder eller väntar på beslut måste först bli tillgängliga. Medlemmens utrustning återförs till guildens inventarie, men rekryteringskostnaden återbetalas inte. Medlemsplatsen frigörs omedelbart. Spelaren måste bekräfta avskedet och informeras om att det är permanent. Guildens sista medlem får inte avskedas för att undvika att spelaren fastnar utan möjlighet att tjäna guld.

### Guildens progression och ekonomi

Spelet har öppen progression. Spelaren fortsätter utveckla guilden genom starkare guildmedlemmar, svårare uppdrag och tillgång till nya territorier. Framtida releaser kan introducera ytterligare mål och innehåll som bygger vidare på spelarens befintliga guild. Varken Guild Level eller Guild Member Level har något fast nivåtak. Nivåkurvorna ska kunna förlängas med högre nivåkrav och nya upplåsningar utan att grundsystemet behöver ändras. Erfarenhetskurvorna balanseras separat, med gradvis ökande XP-krav och överföring av eventuell överskjutande erfarenhet till efterföljande nivå. Exakta XP-kurvor och belöningar tas fram och justeras vid simulering och speltest. Nya nivåer behöver inte innebära nya upplåsningar vid varje nivå; innehåll kan införas vid utvalda milstolpar.

Guildens nivå bestämmer hur många guildmedlemmar den kan ha. Som preliminärt balansvärde har Guild Level 1 två medlemsplatser. Förslag till fortsatt kapacitetskurva: nivå 2 och 3 ger tre platser, nivå 4 och 5 fyra, nivå 6 fem, nivå 8 sex och nivå 10 sju. Kapaciteten ökar vid utvalda nivåer. Alla dessa gränser ska kunna ändras centralt efter simulering och speltest; den föreslagna kurvan är inte slutgiltig. När nivån stiger låser guilden upp svårare uppdrag och kan få tillgång till nya delar av kartan. Spelaren prioriterar att utveckla starka guildmedlemmar och att växa för att få plats med fler.

Uppdrag ger guilden guld och senare även resurser. Spelaren väljer själv om guldet ska användas för att rekrytera fler guildmedlemmar inom guildens medlemsgräns eller köpa utrustning till de medlemmar guilden har. När uppdragets huvudmål klaras får guilden egen erfarenhet mot nästa guildnivå, och guildmedlemmarna som deltog får individuell erfarenhet mot sina egna nivåer. Vid misslyckande kan deltagarna få en bråkdel av den individuella erfarenheten. Erfarenhetsmängder, nivåtrösklar, medlemsgränser, priser och resursanvändning är öppna frågor.

### Guildhall · kommande release

Guildhallen och guildens lokaler introduceras i en senare release. Tidig rekrytering, träning och uppdrag ska fungera utan ett lokalsystem. Medlemsgränsen styrs av guildnivån. Bygg spelets grundsystem så att en framtida guildhall kan använda guildens befintliga progression och resurser och läggas till för befintliga sparfiler. Lokalernas funktioner, kostnader och påverkan på progression beslutas när releasen planeras.

### Spelvärldens kreativa inriktning

Klassisk fantasy är beslutad som grund för spelvärlden. Världen kan innehålla kungariken, riddare, magi, fantasyraser, olika varelser och gamla ruiner, med både idylliska och mörkare territorier. Geografi, historia och innehåll byggs ut efterhand som spelet utvecklas. Vi skapar en sammanhängande värld men avgränsar innehållet till respektive releases behov. Enskilda raser, klasser, magisystem, platser och berättelser är ännu inte beslutade genom detta vägval.

### Gemensamt startområde och introduktion

Första spelmiljön är ett logiskt avgränsat gräsmarksområde som används för utveckling och test av grundsystemen. Alla spelare börjar där. Det behövs ingen detaljerad geografi, namngivna platser, fysisk karta eller spelgrafik i detta skede. Tidigare plats- och uppdragsexempel är inte krav på första versionen. Startområdet kan senare byggas vidare till en del av den riktiga spelvärlden och återanvändas som tutorialområde.

Tutorialen ska vara frivillig. Spelaren ska kunna hoppa över vägledningen och spela fritt från början. Introduktionen kan senare guida spelaren genom grundande, rekrytering, uppdrag och rapporter, träning och investeringar. Den exakta utformningen och tidpunkten för implementationen bestäms senare. Ingen separat karta eller utforskning krävs för den tidiga introduktionen.

### Territorier · senare utveckling

Följande tidigare beslut bevaras för framtida implementation. Karta, territoriell utforskning och detaljerad geografi ingår inte i första utvecklingsversionen.

Varje territorium kan ha ett eget upplåsningskrav. Kravet kan vara en viss guildnivå, ett minsta antal guildmedlemmar eller att ett särskilt uppdrag är avklarat. När kravet uppfylls blir territoriet tillgängligt att besöka. Upplåsningskravet anges per territorium, så att samma kart- och progressionssystem kan användas för nya områden. Fog of war täcker oupptäckta delar av kartan och hävs lokalt när spelaren upptäcker ett område. Kartans upptäcktsstatus och områdets upplåsningskrav beskriver varsin sak: vad spelaren känner till respektive vad guilden får besöka. Vanliga uppdrag kan ibland avslöja ett nytt område. Särskilda spaningsuppdrag låter spelaren välja var guilden ska leta. Hur ett känt men låst territorium visas och om tillgången kan ändras efter upplåsning är öppna frågor.

### Framtida valbara startbiomer · förslag

I en senare release kan vald startbiom sätta guildens första del av kartan och påverkar vilka uppdrag, miljörisker och möjligheter till sidomål spelaren möter tidigt. Skog kan ge spaning och försvunna resenärer med uppdrag där Agility ofta är relevant. Berg kan ge blockerade pass och undsättning där Strength ofta är relevant. En kust kan ge fyr- och vrakuppdrag där Intelligence ofta är relevant för exempelvis navigation och tolkning av ledtrådar. Varje biom ska ändå ge användning för alla tre attribut och ge jämförbara möjligheter att tjäna guld och ta sig vidare. När resurser införs kan biomerna bidra med olika lokala fynd. Förslaget ger inga permanenta attributbonusar eller låsta klasser på grund av startbiomen.

### Träning och erfarenhet

Alla medlemmar börjar med tre träningsbara attribut: Strength, Agility och Intelligence. Spelaren väljer vilket attribut en medlem ska träna. Ett slutfört träningspass ger +1 till valt attribut. Spelaren kan avbryta ett pågående, ännu inte slutfört träningspass när som helst. Avbruten träning ger ingen attributökning och frigör medlemmen för en annan tillåten aktivitet, exempelvis ett brådskande uppdrag. Det tar successivt längre tid att träna högre attributvärden. Träningstiden baseras enbart på det valda attributets grundvärde före utrustningsbonusar. Personlig nivå påverkar inte träningstiden. Exempel på föreslagen tidskurva: 5 till 6 tar 5 minuter, 10 till 11 tar 15 minuter, 20 till 21 tar 45 minuter, 30 till 31 tar 90 minuter och 50 till 51 tar 4 timmar. Tiderna är preliminära och kan balanseras. I första versionen har varje uppdrag ett huvudattribut. Högre värde i det attributet ökar chansen att lyckas. Klass och nivå avgör om medlemmen får starta uppdraget. Uppdrag ger erfarenhet som bidrar till nästa nivå och kan ge ytterligare bonusar. En guildmedlems nivåökning ger inga automatiska attributökningar. Attributen förbättras genom träning och tillämpliga utrustningsbonusar. Rekryteringskandidater har individuella startattribut. Vissa kandidater kan ha en högre total attributsumma än andra, men skillnaden mellan kandidater av samma klass och nivå ska vara måttlig. Förslag till balansvärden: en klass med 20 som normalt totalt startvärde kan ha kandidater med 18–22 attributpoäng totalt, fördelade enligt klassens profil. Det är ett illustrativt intervall, inte ett fastställt värde. Initiala attribut, nivåtrösklar, sannolikhetsformel och attributens effekt på uppdragsval återstår att balansera.

### Utrustning

I första versionen kan varje guildmedlem ha högst ett föremål utrustat åt gången. Föremålet kan ge enkla bonusar till Strength, Agility och Intelligence. Beräkningen av uppdragschansen använder attributvärdet med tillämpliga utrustningsbonusar, så att spelaren kan se effekten före start.

Guilden äger all utrustning. Oanvända föremål förvaras i en gemensam inventarie utan kapacitetsgräns initialt. Föremål kan köpas, säljas och erhållas som uppdragsbelöningar. Utrustning får flyttas utan kostnad mellan tillgängliga guildmedlemmar. Utrustning som används av en medlem som inte är tillgänglig kan inte flyttas. Föremål kräver inget underhåll och går inte sönder initialt. Klasskrav, nivåkrav, sällsynthetsgrader och speciella effekter kan övervägas senare; de ska kunna läggas till utan att befintliga föremål behöver byggas om.

Preliminära föremålsexempel: Iron Sword (+3 Strength), Leather Boots (+3 Agility), Apprentice Tome (+3 Intelligence), Hunter's Dagger (+1 Strength och +2 Agility). Namn och bonusar är arbetsvärden för senare innehållsarbete och balansering.

Utrustningen definieras separat från guildmedlemmar och uppdrag. Som teknisk utgångspunkt kan ett föremål ange en lista med effekter. Från början används attributbonusar. Fler effekttyper ska gå att lägga till senare utan att ändra hur befintliga föremål definieras. Utrustningen ska kunna utökas med fler platser om det behövs senare. Priser och vilka villkor som ska kunna gälla för framtida effekter är öppna frågor.

### Utrustningsbutik

Butiken har ett fast bassortiment och ett roterande sortiment, byggda på samma föremålssystem. Bassortimentet består av förhållandevis enkla, prisvärda föremål med obegränsat lager; utbudet styrs av guildnivån. Det roterande sortimentet förnyas i realtid och erbjuder ett mer varierat utbud, med begränsat lager och varierande priser, anpassat efter guildens progression. Bättre utrustning blir tillgänglig efterhand. Exakt förnyelseintervall, lagerantal och priser är justerbara balansvärden. Föremål kan säljas tillbaka för preliminärt 50 % av inköpspriset. Spelaren kan se hur ett föremål påverkar en guildmedlems attribut före köp.

### Uppdrag

**Innehållsmodell (beslutad):** Uppdrag skapas från fördefinierade, redigerbara mallar med dynamiska balansvärden. Första kategorierna är Combat, Rescue, Scouting, Investigation och Escort. Kategorierna kan utökas utan ändring av det generella uppdragssystemet. Varje mall definierar namn och berättelse, kategori, klass- och nivåkrav, relevant attribut, svårighetsvärde, tid, belöningar och möjliga följder samt vid behov spelarval, sidomål och tidsgränser. Uppdrag inom samma kategori kan ha olika krav, attribut och balansvärden. Nya uppdrag och ändrade balansvärden ska normalt kunna införas genom ändringar i innehåll och konfiguration, inte genom ny spellogik. Mallar får innehålla villkor och valbara berättelsevarianter så att utfallen förblir logiska. En ny spelmekanik som ännu inte stöds av systemet kan kräva ny kod. Strukturen ska gå att utöka, men ska inte kräva att alla framtida uppdragstyper implementeras initialt.


Tidiga uppdrag är enkla solouppdrag med en plats för en guildmedlem. Flera guildmedlemmar kan vara iväg samtidigt på olika uppdrag, förutsatt att det finns lämpliga uppdrag tillgängliga. Nya uppdrag kan dyka upp på uppdragstavlan i realtid. Vilka uppdrag som erbjuds anpassas efter guildnivå och guildens roster: antalet och sammansättningen av medlemmar, deras klasser, individuella nivåer och samlade styrka. Utbudet kan innehålla uppdrag som är svåra att klara med guildens nuvarande sammansättning. Tavlan kan ibland vara tom eller sakna uppdrag som passar lediga guildmedlemmar. Behörighetskraven för att starta ett uppdrag gäller fortfarande. Förslag: låt guildnivån och rostern påverka vilka uppdrag som väljs från innehållet, och låt redan erbjudna uppdrag behålla sina definierade krav och svårighetsvärden så att träning får en synlig effekt. Spelaren kan då använda tiden till att träna medlemmar. Vanliga uppdrag ligger kvar på tavlan tills de tas, avböjs av spelaren eller byts ut vid Refresh. Uppdragstavlan visar högst fem tillgängliga uppdrag samtidigt. När spelaren väljer och startar ett uppdrag tas det omedelbart bort från erbjudandelistan och ersätts med ett nytt erbjudande anpassat efter guildens aktuella roster och nivå. Pågående uppdrag visas separat och räknas inte bland de fem. Tavlans kapacitet ökar inte automatiskt med guildens medlemsgräns. Brådskande uppdrag upptar en av de fem platserna. Högst ett brådskande erbjudande är tillgängligt åt gången. När ett nytt erbjudande genereras är den preliminära sannolikheten 5 % att det blir brådskande, förutsatt att inget annat brådskande erbjudande redan finns. Sannolikheten ska vara centralt justerbar. Brådskande erbjudanden påverkas inte av Refresh. Regeln begränsar tillgängliga erbjudanden, inte pågående uppdrag. Hur unika uppdrag prioriteras inom de fem platserna bestäms separat. Spelaren kan vänta på nya erbjudanden i realtid eller frivilligt titta på en reklamvideo för att uppdatera uppdragsutbudet direkt. Reklamen är en planerad intäktskälla och alternativen att vänta eller träna finns kvar utan reklam. Refresh ersätter samtliga väntande vanliga uppdrag med nya erbjudanden som anpassas efter guildnivå och roster. Brådskande uppdrag, unika uppdrag och pågående uppdrag påverkas inte av Refresh. Hur ofta funktionen kan användas och hur reklam integreras återstår. Spelaren kan avböja ett vanligt erbjudande kostnadsfritt. Den avböjda platsen fylls normalt med ett nytt uppdrag efter 15 minuters väntetid i realtid, även när spelet är stängt. Tiden är ett godkänt preliminärt balansvärde som ska kunna ändras centralt. Uppdrag som startas ersätts däremot direkt. Frivillig reklamfinansierad Refresh är ett alternativ till väntan. Brådskande uppdrag är sällsynta och ger något större belöningar vid normalt lyckat utfall. De har en deadline för när uppdraget senast måste startas. Tavlan visar återstående tid till startdeadlinen och uppdragets varaktighet separat. Varaktigheten påverkar inte startdeadlinen. Uppdrag får startas när som helst före startdeadlinen, även om den planerade sluttiden ligger efter den. Om ett erbjudande inte har startats när deadlinen nås försvinner det automatiskt. Efter godkänd start fortlöper uppdraget enligt normala regler oberoende av den tidigare startdeadlinen. Den lediga platsen ersätts direkt med ett nytt erbjudande. Ett utgånget erbjudande ger varken belöning, erfarenhet eller negativa konsekvenser för guilden eller dess medlemmar. Tidigare förslag om en deadline för slutförande, spärr baserad på planerad sluttid och alternativa slut på grund av sen start är upphävda. Efter start av ett uppdrag fylls den lediga platsen på direkt. Påfyllning efter avböjande har preliminärt 15 minuters väntetid. Gruppuppdrag introduceras betydligt senare i progressionen. Då kan spelaren skicka flera guildmedlemmar på samma uppdrag, och de senare uppdragen behöver vanligen en grupp för en rimligt hög chans att lyckas. Varje deltagare bidrar med sitt värde i huvudmålets huvudattribut. Den exakta gruppstorleken och hur bidragen vägs ihop till en procentsats är öppna beslut.

Vissa uppdrag har ett huvudmål och ett sidomål. Sidomålet kan kräva att minst en guildmedlem i gruppen har en angiven klass eller når en viss nivå i ett attribut för att gruppen ska ha chans att klara det. Gruppens samlade attributvärde ersätter inte ett sidomålskrav som gäller en enskild medlem. En grupp som saknar en kvalificerad medlem för sidomålet kan fortfarande försöka klara huvudmålet. Spelaren väljer aktivt om en kvalificerad grupp ska försöka klara sidomålet. Beroende på uppdraget kan försöket förlänga uppdraget, innebära extra risk eller båda. Spelaren ska få veta vad som står på spel innan valet görs. Visa om försöket tar extra tid och beskriv vilka följder det kan få för gruppen och huvudmålet. Kända sidomål visas före avfärd så att spelaren kan välja grupp utifrån kraven och besluta om ett försök. Andra sidomål upptäcks under uppdraget och presenteras som ett frivilligt val när spelaren återvänder. Den grupp som redan är ute måste då uppfylla sidomålets krav. Vissa sidomål kan äventyra huvudmålet när den följden är logisk för uppdraget. Valet ska då uttryckligen beskriva hotet mot huvudmålet. Exempel: en avstickare kan lämna den eskorterade karavanen oskyddad. Exakt påverkan på procentsatsen och sidomålens belöningar återstår att balansera.

Innan spelaren skickar en guildmedlem visas chansen att lyckas i procent för just den guildmedlemmen och det valda uppdraget. Ett uppdrag kan nå 100 % chans att lyckas när medlemmens relevanta attribut och utrustningsbonusar är tillräckligt höga. Vid 100 % är utfallet garanterat under de förutsättningar som ligger till grund för den visade chansen. Spelarens eventuella riskfyllda val kan ändra dessa förutsättningar enligt uppdragets regler. Ett redan startat brådskande uppdrag påverkas inte av erbjudandets startdeadline.

**Riskbedömning (beslutad):** Spelaren ser både framgångschansen i procent och en dynamisk, textbaserad riskbedömning för den valda guildmedlemmen. Preliminära gränsvärden är Guaranteed vid 100 %, Low Risk från 80 % till under 100 %, Moderate Risk från 60 % till under 80 %, High Risk från 40 % till under 60 %, och Very High Risk under 40 %. Risknivån beräknas från samma chans som presenteras och får inte motsäga den visade procentsatsen. Gränsvärdena ska vara centralt justerbara efter balansering. Färg kan komplettera texten i gränssnittet men är inte enda informationsbäraren. Eventuella separata konsekvensrisker, tidsgränser och villkor för spelarval ska fortfarande visas tydligt.

**Beslutad utgångsmodell:** Svårighetsvärdet anger det effektiva attributvärde som ger 100 % chans. Sannolikheten är det effektiva attributvärdet (inklusive utrustningsbonus) dividerat med uppdragets positiva svårighetsvärde, uttryckt i procent och begränsat till 0–100 %. För ett Strength-uppdrag med svårighetsvärde 20 ger Strength 10 exempelvis 50 % chans och Strength 16 ger 80 %. Exakta avrundningsregler fastställs så att visad och faktisk chans stämmer överens. Modellen får justeras efter balansgranskningen.
 Som förslag till prototypen visas siffran vid startknappen och uppdateras när spelaren väljer en annan behörig guildmedlem.

När vi bygger prototypen ska uppdragets innehåll kunna ange en lista med relevanta attribut. Första versionens uppdrag anger exakt ett attribut. Senare kan flera anges för samma uppdrag genom samma modell. Hur flera attribut ska vägas ihop bestäms när den första sådana uppdragstypen utformas.

Vanliga uppdrag kan ge ett färdigt resultat direkt när tiden löpt ut. Vid vissa uppdrag får spelaren ett val när hen återvänder. Valet påverkar utfallet. Medlemmar som väntar på ett spelarbeslut har status Awaiting Decision och är upptagna tills beslutet fattats. Vanliga beslut kan vänta obegränsat. För tidskritiska uppdrag får beslutssituationer endast uppstå i slutet av uppdraget. När uppdraget når beslutspunkten pausas uppdragets timer automatiskt vid den tidpunkt då beslutet blir tillgängligt, även om spelaren är utloggad. Startdeadlinen gäller bara erbjudandet före start och påverkar inte beslutspunkten. Väntan på att spelaren öppnar spelet eller gör sitt val kan aldrig orsaka att uppdraget misslyckas eller försämra dess utfall. De risker spelaren aktivt väljer kan fortfarande påverka resultatet enligt uppdragets regler. Ett brådskande uppdrag får inte startas vid eller efter erbjudandets startdeadline. Planerad varaktighet, inklusive sidomål, påverkar inte denna gräns. Spelaren kan också avbryta ett pågående uppdrag. När ett uppdrag avbryts behöver deltagarna en återresa i realtid innan de blir tillgängliga för nya aktiviteter. Spelaren kan frivilligt titta på en reklamvideo för att slutföra återresan omedelbart. Ett frivilligt avbrutet uppdrag ger inget guld, inga föremål och ingen erfarenhet till guilden eller deltagarna. Återresans exakta tidsåtgång och hur avbrutna uppdrag därefter hanteras på tavlan kvarstår att besluta.

Varje vanligt uppdrag på uppdragstavlan har ett försök. När försöket är avslutat försvinner det enskilda erbjudandet, även vid misslyckande. Samma uppdragstyp kan därefter återkomma som ett nytt erbjudande. Unika uppdrag som krävs för progression återkommer efter en väntetid om de misslyckas. Medan spelaren väntar kan guilden fortsätta genomföra andra uppdrag, träna, köpa utrustning och utvecklas. Väntetiden för ett nytt försök ska kunna balanseras per uppdrag. Vid misslyckande uteblir den ordinarie uppdragsbelöningen. Ett alternativt slut kan ge mindre byte om det passar vad deltagarna faktiskt åstadkom. Guildmedlemmen kan behöva vila före nästa uppdrag. I första versionen kan konsekvenser för guildmedlemmen vara att komma hem oskadd, få en lindrig skada med kort återhämtning eller få en allvarligare skada med längre återhämtning. Inga permanenta skador eller dödsfall för guildmedlemmar ska förekomma initialt. Dessa kan övervägas som möjliga balans- och innehållsändringar i senare releaser, men är inte beslutade att införas. Konsekvensmodellen ska vara utbyggbar utan att de framtida konsekvenserna behöver implementeras nu. Under återhämtningen har medlemmen status Recovering och kan varken träna eller starta uppdrag. Återhämtningstiden beror på uppdragets konsekvenser och deras allvar. Spelaren kan frivilligt titta på en reklamvideo för att slutföra återhämtningen omedelbart. Orsaken och följden ska hänga ihop med uppdragets natur och guildmedlemmens relevanta färdigheter. Uppdragsrapporten berättar vad som gick snett och vilken följd det fick. Om guildmedlemmen behöver vila är förslaget att rapporten också visar när guildmedlemmen kan skickas ut igen. Guildmedlemmen kan få en bråkdel av den erfarenhet hen skulle ha fått om samma uppdrag lyckades. Den exakta andelen bestäms när vi balanserar progressionen.

För att starta ett uppdrag måste medlemmen ha en klass som uppdraget tillåter och nå minst uppdragets angivna nivå. Om något av kraven saknas går uppdraget inte att starta med den medlemmen. Förslag till gränssnitt: visa kraven på uppdraget och förklara vilket krav den valda medlemmen saknar.

### Uppdragshistorik

När ett uppdrags slutliga utfall är avgjort tilldelas guld, föremål och erfarenhet automatiskt exakt en gång enligt uppdragets resultat. Det gäller även offline. Uppdrag som väntar på spelarval har ännu inte slutligt avgjorts. Rapporten är en separat historikpost med lässtatus; spelaren behöver inte öppna rapporten eller klicka på Claim Reward för att få intjänade belöningar.

Guildens fullständiga uppdragshistorik sparas från första utvecklingsversionen. Varje genomfört uppdrag ska kunna visa uppdragets namn, deltagande guildmedlemmar, resultat och rapport, erhållet guld, föremål och erfarenhet, eventuella skador samt spelarens beslut. Historiken ska bevara utfallet från genomförandet även när uppdragsmallar eller medlemmar senare ändras. Den kan ligga till grund för framtida statistik, achievements och leaderboard. Dessa framtida funktioner behöver inte implementeras initialt.

### Klasser och fantasyraser

Riddare är en av spelets klasser och den vi utvecklar först. Den första interna prototypen använder den för att testa de gemensamma systemen. Därefter utvecklar vi fler klasser stegvis, med minst tre rekryterbara klasser som mål. I spelets rekryteringsflöde väljer spelaren klass bland de tillgängliga alternativen även vid den första rekryteringen. Guildmedlem är den gemensamma modellen och varje medlem har en klass. Klasser ska definieras separat från de gemensamma reglerna för rekrytering, träning och uppdrag, så att klasser kan läggas till eller tas bort utan att systemen behöver skrivas om. På sikt kan guildmedlemmen även ha en fantasyras som en separat egenskap.

### Princip för vidareutveckling

Skalbarhet betyder här att spelet ska vara lätt att utöka och balansera. Gemensamma regler för rekrytering, träning och uppdrag ska kunna användas av flera klasser och innehållstyper. Som teknisk utgångspunkt definierar vi innehåll och balansvärden separat från reglerna som använder dem.

| Område | Så ska det gå att utöka |
| --- | --- |
| Guildmedlemmar | Lägg till klasser och senare fantasyraser genom egna definitioner. Rekrytering, träning och uppdragens behörighetskontroll använder den gemensamma medlemsmodellen. |
| Uppdrag | Lägg till klass- och nivåkrav, attribut, tider, val, följder och belöningar i uppdragsdefinitioner. Uppdragsvyn hämtar och visar de alternativ som definitionen innehåller. |
| Värld och presentation | Den gemensamma startplatsen anges i innehållsdata och sparas med guilden. Systemet ska senare kunna erbjuda flera startplatser utan ändringar i de gemensamma reglerna. Delar till guildfanor hämtas från en innehållslista. |
| Utrustning | Nya föremål använder definierade effekter. Lägg till fler typer av effekter vid behov. |
| Balans och sparade spel | Tider, erfarenhetsgränser, belöningsvärden, uppdragens svårighetsvärden och utrustningsbonusar ska gå att justera i innehåll och balansinställningar. Sannolikhetsberäkningen samlas i en gemensam beräkningsregel som både serverns uppdragsutfall och visad chans använder. Vi kan då ändra själva formeln på ett ställe och justera värden per uppdrag utan att skriva om uppdragssystemet. Förslag: vid balansändringar behåller redan startade uppdrag sina beräkningsförutsättningar och nya uppdrag använder den uppdaterade modellen. När vi bygger sparfunktionen använder vi stabila identifierare och en sparversion så att vi vid behov kan anpassa befintliga sparfiler när innehållet ändras. |

**Kontroll i prototypen:** Lägg till en tillfällig andra klass och ett nytt uppdrag för klassen genom att lägga till innehåll. Kontrollera att befintliga vyer visar klassen och uppdraget, att klass- och nivåkraven tillämpas och att de gemensamma reglerna för rekrytering, träning och uppdragsstart kan användas.

### Specialistperspektiv och arbetsform · rekommendation

Spelägaren är kreativt ansvarig och godkänner större spelbeslut. Vi använder specialistperspektiven nedan för att ta fram rekommendationer och granska varandras krav. I ett litet projekt kan samma person utföra flera roller. Perspektiven kan användas av assistenten redan i förproduktionen. Faktisk återkoppling från spelare och externa specialister inför ett släpp bedöms utifrån projektets ramar.

| Roll | Ansvar och leverans | Viktigt för guildspelet |
| --- | --- | --- |
| Game Designer | Spelregler, spelcykler, progression och meningsfulla beslut. | Göra träning, rekrytering och uppdrag till intressanta strategiska val. |
| Systems & Economy Designer | Balansmodell för uppdrag, erfarenhet, tid, guld, attribut och kostnader samt framtida jämförelser av spelstilar. | Undersöka om fler medlemmar och parallella uppdrag ger så hög avkastning att utrustning och träning tappar värde. |
| UX Designer | Informationsstruktur, navigering, tillgänglighet och spelarflöden. | Göra det snabbt och enkelt att förstå vad som hänt vid återkomst. |
| Narrative & Content Designer | Värld, uppdragsinnehåll, berättelse, logiska utfall och val. | Skapa variation och se till att deadline, sidomål och uppdragsrapporter passar uppdragets natur. |
| Art Director / UI Artist | Visuell riktning, bildspråk, gränssnitt och enhetliga tillgångar. | Utveckla en sammanhållen fantasyidentitet som också fungerar på en liten skärm. |
| Technical Lead / Software Architect | Teknikval, skalbara innehållsdefinitioner, konton, sparmodell och serverbaserad tid. | Utforma hanteringen av flera enheter, parallella aktiviteter och belöningar som registreras en gång. |
| Producer | Omfattning, prioriteringar, milstolpar, arbetslista och releaseplan. | Hålla den tidiga versionen hanterbar och planera senare funktioner som gruppuppdrag och guildhall. |
| QA och Playtest / User Research | Testfall, reproducerbara fel och observationer av verkliga spelare när ett spelbart bygge finns. | Kontrollera gränsfall som deadlines, sparande, dubbla belöningar och huruvida spelaren förstår uppdragets utfall. |

Ljuddesign och musik tillkommer när spelets visuella och spelmässiga riktning är tillräckligt tydlig.

**Rekommenderad arbetsordning:** Låt Game Designer och Systems & Economy Designer först granska de befintliga spelreglerna och formulera öppna beslut om attributens effekt, erfarenhet, uppdragstider och den tidiga ekonomin. Låt därefter Narrative & Content Designer och UX Designer konkretisera uppdragsinnehåll, spelarflöden och vyer. Technical Lead och Producer granskar hur det kan genomföras stegvis, med QA-plan för kritiska regler. Förslag diskuteras med spelägaren innan de blir spelbeslut. Vi fortsätter förproduktionen innan vi går vidare till implementation.

### Balanseringsarbete · separat arbetsdokument

Balance-Design-Document.md (BDD v0.1) är framtaget som ett kompletterande arbetsdokument inför innehållspaketet. Det innehåller tidigare beslutade riktmärken, förslag till startattribut för Knight, XP-kurvor, uppdragsnivåer, träningstider, belöningar, återhämtning, utrustning, sidomål och analytiska strategijämförelser. Alla nya balansvärden och föreslagna detaljregler är preliminära och inte speltestade. Projektplanens beslut har företräde. Content-Package.md (v0.1) är framtaget utifrån balansmodellen. Paketet omfattar 20 uppdragsmallar för Knight, fyra per kategori, tre brådskande uppdrag, fem uppdrag med spelarval (varav tre med sidomål), tio föremål, tre exempel på kandidater och 30 förnamn. Innehållet och dess balansvärden är preliminära och har inte speltestats. Balance-Simulation-Report.md (v0.1) dokumenterar 2 800 simulerade spelveckor och känslighetstest. Rekrytering och utrustning ligger nära varandra ekonomiskt; träning och blandstrategin ger högre attribut men lägre guldintäkt. Simulerad gulduppbyggnad och progression vid sporadiska besök behöver granskas vidare. Modellen förenklar utrustning och träning till Strength, avböjer sidomål och simulerar inte roterande utrustningsuppgraderingar eller reklam. Reproducerbar analys finns i Balance-Simulation.py och Balance-Simulation-Results.json. Inga balansvärden har ändrats. Balance-Simulation-V2-Report.md (v0.2) dokumenterar ytterligare 2 000 simulerade veckor med samtliga tre attribut, roterande utrustning och experimentella uppdrag på 2–8 timmar. Långa uppdrag förbättrar sporadisk progression, men ökar gulduppbyggnaden; en variant med 20 % reducerat guld på långa uppdrag har också jämförts. Inga nya mallar, mekaniska regler eller balansvärden har införts i BDD eller Content Package. Reproducerbar analys: Balance-Simulation-V2.py och Balance-Simulation-V2-Results.json. Längre vanliga solo­uppdrag på cirka 2–8 timmar är nu godkända för första utvecklingsversionen. Content-Package-Long-Missions.md (v0.1) definierar sex preliminära mallar M021–M026 enligt det fullbelönade testscenariot. Dessa ökar innehållspaketet till 26 mallar utan ny typ av spellogik eller fler uppdragsplatser. Originalpaketet och BDD v0.1 bevaras oförändrade som underlag för tidigare simuleringar. UX-Design-Document.md (v0.1) är framtaget för granskning med informationsstruktur, textwireframes, huvudflöden och acceptanskriterier. UX-förslaget har därefter godkänts som arbetsgrund och teknisk grunddesign har tagits fram för granskning. Nästa rekommenderade steg är QA och produktionsplan. Ingen spelkod, karta eller grafik har skapats.

### Teknisk grunddesign · separat arbetsdokument

Technical-Design-Document.md (TDD v0.1) är framtaget för granskning. Rekommendationen är en modulär monolit med serverauktoritativ spellogik, separata domänmoduler, datadrivet och versionshanterat innehåll, transaktionssäker aktivitetsmotor med absoluta tidsstämplar och idempotent resultat- och belöningshantering. Föreslagen första teknikbas är TypeScript, React, Node.js och PostgreSQL. Dokumentet specificerar dataägarskap, modell, API, offlineförlopp, utbyggnadspunkter, teststrategi, drift och migrering av sparade spel. Teknikvalen är rekommendationer för granskning, inte genomförda eller belastningstestade. Nya innehållsmallar ska kunna tillföras genom data och nya mekaniker genom avgränsade regelhanterare. QA Test Plan v0.1 har därefter tagits fram; nästa rekommenderade steg är produktionsplan med milstolpar och teknisk etablering efter godkännande. Ingen spelkod har skapats.

### QA-design och testplan · separat arbetsdokument

QA-Test-Plan.md (v0.1) är framtaget för granskning med 130 numrerade testfall och kontrollscenarier. Planen omfattar prioriterad riskanalys, testmiljöer, automatiseringsnivåer, syntetiska fixtures, funktionella och negativa testfall, realtid/offline, idempotens och samtidighet, transaktionsfel, obehörig åtkomst, historik, innehållsvalidering, migrationsskydd, skalbarhetsbevis, mobil/UX, last, balans och intern speltestmetodik. Den föreslår kvalitetsgrindar Q0–Q5, defektklassning, spårbarhet till krav och åtgärdsflöden. Testfallen är planerade, inte körda eller godkända på en fungerande spelbuild. Föreslagna mätmål och detaljregler måste bekräftas i respektive utvecklingsmilstolpe. Uppskjutna funktioner ska inte krävas för den första spelbara versionen. Production Plan & Development Backlog v0.1 har därefter tagits fram; nästa rekommenderade leverans är Greenlight Review. Ingen spelkod har skapats.

### Produktionsplan och utvecklingsbacklog · separata arbetsdokument

Production-Plan.md och Development-Backlog.md (båda v0.1) är framtagna inför Greenlight Review. Planen skiljer ett litet tekniskt vertikalsnitt från en full intern spelbar kandidat och intern validering. Åtta föreslagna milstolpar MS0–MS7 strukturerar etablering, domängrund, vertikalsnitt, uppdragsoperationer, strategiska val, ekonomi och frivillig reklamstub, intern alfakandidat och speltest/balans. Backloggen omfattar 60 planerade DEV-stories med beroenden, relativa storlekar, acceptanskriterier, ansvar och koppling till QA-planen samt 13 separat uppskjutna framtidsområden. 129 av 130 numrerade QA-fall länkas explicit till aktiv backlog; O-14 för unika progressionsuppdrag skjuts upp till FUT-007. Full live-reklam och publik release är också senare scope. Planen innehåller förslag till repo/CI/miljöer, releasekontroller, riskregister och 12 grupper av öppna beslut, men ingen fast kalender, resursbudget eller beställd tjänst. Greenlight Review har därefter genomförts och rekommenderar villkorat Go; inväntar Product Owners beslut. Inga utvecklingsstories är påbörjade, inget repo har etablerats och ingen spelkod har skapats. Byggstart måste godkännas uttryckligen.

### Greenlight Review · separat granskningsdokument

Greenlight-Review.md (v0.1) är framtaget efter jämförelse av projektets dokument ur samtliga specialistperspektiv, inklusive narrative/content, art/UI, QA/playtest och säkerhet/monetisering. Granskningen rekommenderar CONDITIONAL GO för avgränsad MS0-etablering, under uttryckligt Product Owner-godkännande av D01/GL-01 (scope, stack, repoägarskap/åtkomst, arbetsram och kostnader). Tolv numrerade åtgärds-/riskposter GL-01–GL-12 har identifierats, med ägare och koppling till berörda milestones/QA. Kontroll av 26 missions-ID, tio items, 85 giltiga startprofilkombinationer och BDD:s XP-tabell stämmer; 129 av 130 numrerade QA-ID länkas till aktiv backlog, O-14 skjuts upp. Alla kontroller är dokument-/datakontroller, inte fungerande spelsystem, exekverad QA eller extern specialistgranskning. Kvarvarande regler om intro-skip/fallback, avrundning, transaktioner, val, tidsgränser, migration och ekonomi avgörs före berörda stories. Guldöverskott är identifierad balansrisk för senare faktisk testning. Föreslagen omedelbar väg: godkänn TypeScript/React/Node.js/PostgreSQL som utgångspunkt, lokalt först utan betald drift/publik release, fastställ repoägare/namn innan skapande, och gör separat Q2-granskning innan MS3. Dessa är rekommendationer för beslut, inte godkänd byggstart. Ingen spelkod, extern repoetablering eller betaltjänst har startats. Product Owner har därefter godkänt byggstart i MS0; lokal etablering pågår enligt dokumentet nedan.

### Godkänd byggstart · Foundation Setup

Product Owner har godkänt Greenlight Review, teknikvalen TypeScript, React, Node.js och PostgreSQL och start av MS0 enligt produktionsplanen. Det nya privata repot har bekräftat namn och ägare: jerryokab/guildmaster. Lokal utveckling först, inga betalda tjänster eller publik release utan separat godkännande. En lokal separat Git-projektgrund har etablerats med versionslåsta npm-beroenden, React-anslutningskontroll, Fastify health-endpoint, PostgreSQL-anslutning, worker-anslutningskontroll, testharness, CI-definition, ADR:er och roadmap. Typecheck, lint, fyra lokala grundtester, build, ren låsfilinstallation och verkligt PostgreSQL 17.12-transaktionstest samt worker-start/avslut har passerat. Ingen spelkod/aktiv gameplay, live-auth eller reklam har byggts. Browser-rendering kunde inte verifieras i lokal Chromium; Docker Compose, GitHub-repoets existens/åtkomst, remote CI och branchskydd har ännu inte verifierats. Se Foundation-Setup-Report.md för exakta resultat och kvarstående delar av DEV-001–005. MS0 är pågående; DEV-006 och följande spelimplementation får vänta på MS0-granskning och Q0. Tidigare förproduktionsdokument är bevarade som baseline.

## 2. Förproduktionens första arbetslista

| Ordning | Uppgift | Klar när |
| --- | --- | --- |
| 1 | Formulera spelpremissen | Roll och återkommande handling ryms i en mening. |
| 2 | Rita upp en spelcykel | Vi kan beskriva en spelomgång från första beslut till konsekvens och nästa beslut. |
| 3 | Välj den viktigaste frågan att testa | Vi har en hypotes och vet vilken observation som skulle tala emot den. |
| 4 | Avgränsa prototypen | Vi har valt vad en spelare ska kunna göra i en omgång och listat det som kan vänta. Vi har satt en gräns för arbetstid eller kostnad. |
| 5 | Bygg eller simulera en omgång | Någon annan kan genomföra den. Papper och enkla platshållare fungerar där det räcker för testet. |
| 6 | Speltesta och fatta beslut | Vi har dokumenterat vad spelarna gjorde och valt att fortsätta, omarbeta eller pröva en annan riktning. |

## 3. Prototyp- och speltestkort

Fyll i ett kort innan vi börjar bygga.

- **Hypotes:** Vi tror att [spelare] vill [göra handlingen igen] därför att [upplevelsen vi vill skapa].
- **Spelbart moment:** [startläge → spelarens val → synlig konsekvens → nästa beslut].
- **Måste finnas:** [det som gör att vi kan testa hypotesen].
- **Kan vänta:** [innehåll eller funktioner som saknar betydelse för testet].
- **Tidsram och testpersoner:** [bestäms utifrån projektets ramar].
- **Tecken på att hypotesen håller:** [observerbart beteende, till exempel att spelaren kan förklara följden av sitt val och självmant provar ett nytt].
- **Tecken på att vi behöver ändra något:** [observerbart beteende, till exempel att spelaren upprepar samma val utan att förstå vad som påverkar utfallet].

Under testet startar spelaren med de instruktioner som prototypen själv ger. Anteckna vad spelaren gjorde, var hen fastnade och när hjälp krävdes. Fråga efteråt vilket beslut spelaren skulle ändra och varför. Dokumentera prototypversion, observation, tolkning och nästa ändring. Enstaka tidiga tester ger underlag för nästa iteration.

## 4. Från idé till släpp

| Fas | Det vi tar fram | Beslut innan vi går vidare |
| --- | --- | --- |
| Förproduktion | Spelbrief, ramar, risker och enkel spelbar prototyp. | Vad visar speltestet, och är idén värd att utveckla? |
| Representativ spelbar del | En kort del med ungefär avsedd känsla, grafik, ljud och gränssnitt. Mät hur mycket tid den kostar att bygga. | Ryms planerad omfattning i tid och budget? |
| Produktion | Prioriterad arbetslista, innehållsplan, återkommande spelbara byggen och tester. | Kan hela spelet spelas och finns det en tydlig lista över kvarvarande problem? |
| Släpptest | Test på målplattformen, tillgänglighetskontroller och åtgärdade fel som stoppar spelaren. Kontrollera rättigheter till grafik, ljud och övrigt material. Om distributionen kräver det tar vi fram butikssida och annat släppmaterial. | Uppfyller bygget våra släppkrav, och vem hanterar problem efteråt? |
| Efter släpp | Uppföljning av fel, spelarrespons och eventuella uppdateringar. | Vilka förbättringar är värda att prioritera? |

När vi väl börjar bygga använder vi versionshantering och skriver ner hur en ny person startar och testar spelet. Vi samlar uppgifter på ett ställe med ansvarig och ett tydligt kriterium för när varje uppgift är klar. För viktigare beslut antecknar vi datum, beslut, motivering och vad som skulle få oss att ompröva det. Risklistan börjar med de största osäkerheterna, vem som följer upp dem och hur de kan testas tidigt. Uppdatera brief och arbetslista när ett beslut eller ett speltest ändrar planen.

## 5. Nästa designbeslut och framtida speltest

### Förslag till tidig progression

| Skede | Vad spelaren gör | Vad vi behöver bestämma |
| --- | --- | --- |
| Grundandet | Väljer namn och fana. Börjar på den gemensamma startplatsen. Rekryterar den första guildmedlemmen gratis och väljer ett lokalt uppdrag för en medlem. | Första uppdraget tar ungefär en minut och ger spelaren möjlighet att läsa rapporten under samma korta besök. Uppdragen blir gradvis längre därefter. Exakta tider är öppna för balansering. |
| Första tillväxten | Får guld, guilden får erfarenhet från klarade huvudmål och medlemmen får personlig erfarenhet. När spelaren har råd väljer hen mellan nästa rekrytering och utrustning. | Riktmärket är att omkring tre lyckade nybörjaruppdrag ger råd till antingen en andra guildmedlem eller ett enkelt föremål. Exakta guldpriser, belöningar och medlemsgränser balanseras senare. |
| Flera solouppdrag | Skickar tillgängliga guildmedlemmar på var sitt lämpligt uppdrag. Uppdragen löper parallellt om det finns flera att göra. | Högst fem tillgängliga erbjudanden. Startade uppdrag ersätts direkt; pågående uppdrag visas separat. |
| Senare expansion | Utforskar nya territorier när deras krav uppfylls. Gruppuppdrag introduceras längre fram när spelaren är van vid solouppdragen. | Vid vilken milstolpe gruppuppdrag introduceras och hur svårighetsgraden ökar. |

#### Preliminära progressionsmål (godkända riktmärken)

| Tid sedan spelstart | Önskad progression |
| --- | --- |
| Första 5 minuterna | Grundad guild, första rekryteringen och första avslutade uppdraget. |
| Första 30 minuterna | Flera uppdrag och möjlighet till första investeringen. |
| Första timmen | Två guildmedlemmar eller en bättre utrustad medlem. |
| Första dagen | Möjlighet att nå Guild Level 2 och öppna nya möjligheter. |
| Första veckan | En mer etablerad guild med flera tränade medlemmar. |

Riktmärkena avser spelare som återkommer regelbundet. Progressionen är snabbare i början och avtar gradvis. Tiderna är inga krav på spelaren eller hårda upplåsningsgränser. Balansvärden och riktmärken ska utvärderas och justeras under speltesterna.

#### Preliminär ekonomimodell (godkänd)

Guilden börjar utan guld. Första rekryteringen är kostnadsfri och träning kostar tid. Följande övriga balansvärden är preliminära och justeras efter speltester.

| Händelse | Guld |
| --- | ---: |
| Startkapital | 0 |
| Första rekryteringen | 0 |
| Typiskt lyckat nybörjaruppdrag | +10 |
| Ytterligare standardrekrytering | −30 |
| Enkel utrustning | −30 |
| Träning | 0 |

Efter ungefär tre lyckade nybörjaruppdrag kan spelaren välja mellan att expandera guilden och investera i utrustning. Rekryteringspriser kan variera måttligt med kandidaternas naturliga styrka. Alla ekonomiska balansvärden ska vara centralt konfigurerbara.

**Nästa designbeslut:** Utifrån specialistgranskningen i avsnitt 6 är det beslutat att medlemsnivåer inte automatiskt ökar attributen och att uppdragstavlan anpassas efter guildens roster och guildnivå. Frivillig reklamfinansierad Refresh införs som ett alternativ till att vänta. Spelaren kan avböja ett vanligt uppdrag gratis och invänta påfyllning. Refresh ersätter alla väntande vanliga uppdrag och behåller brådskande, unika och pågående uppdrag. Kandidater får variera i både attributfördelning och total styrka, med måttliga skillnader. Naturlig styrka kan ge måttliga skillnader i rekryteringspris efter den första kostnadsfria rekryteringen. Träning ger +1 och tar längre tid när attributet ökar. Träningstiden baseras endast på attributets grundvärde. Uppdrag kan nå 100 % chans att lyckas. Sannolikheten beräknas som effektivt attributvärde dividerat med uppdragets svårighetsvärde, med högsta chans 100 %. Formeln och balansvärdena ska kunna ändras centralt. Träning kan avbrytas när som helst utan attributökning. Pågående uppdrag kan avbrytas. Avbrutna uppdrag kräver återresa, som kan förkortas helt genom en frivillig reklamvideo. Frivilligt avbrutna uppdrag ger inga belöningar eller erfarenhet. Återhämtning blockerar träning och uppdrag tills tiden löpt ut eller spelaren slutfört återhämtningen med frivillig reklam. Väntan på spelarval binder deltagarna men har ingen tidsgräns. I tidskritiska uppdrag kommer val endast vid uppdragets slut och timern pausas tills spelaren har valt. Varje vanligt uppdrag ger ett försök; uppdragstypen kan återkomma som ett nytt erbjudande. Misslyckade unika progressionsuppdrag återkommer efter en väntetid medan guilden kan fortsätta träna och genomföra andra uppdrag. Två medlemsplatser vid Guild Level 1 är ett preliminärt startvärde. Fortsatt kapacitetskurva är justerbar och lämnas öppen för balansering. Preliminära progressionsmål för de första speltimmarna, dagen och veckan är godkända som riktmärken för balansering. Startkapitalet är noll och preliminära guldvärden för nybörjaruppdrag, standardrekrytering och enkel utrustning är godkända för senare balansering. Både guildens och medlemmarnas nivåprogression är öppen utan fast nivåtak. XP-kurvorna kan balanseras separat. Rekryteringslistan förnyas automatiskt i realtid och kan förnyas direkt via frivillig reklam. Tre kandidater och sex timmars intervall är preliminära balansvärden. Avsked är tillåtet enligt reglerna i medlemsavsnittet, med skydd mot att avskeda den sista medlemmen. Initialt kan misslyckanden endast ha tillfälliga konsekvenser för guildmedlemmar. Permanenta skador och dödsfall får övervägas i senare balansering men ingår inte i första versionen. Guilden har en gemensam inventarie utan kapacitetsgräns, med köp, försäljning, uppdragsbyte och kostnadsfri flytt av utrustning mellan tillgängliga medlemmar. Utrustning slits inte initialt. Butiken har ett fast bassortiment med obegränsat lager och ett roterande sortiment med begränsat lager. Sortimenten utvecklas med guilden och försäljningspriset är preliminärt 50 % av inköpspriset. Klassisk fantasy är beslutad som världens kreativa grund; världen utökas efterhand. Den första gemensamma spelmiljön är ett gräsmarksområde med bosättning, jordbruksmark och närliggande skogar. Det används som testområde och kan återanvändas som tutorial. Startområdet hålls logiskt och enkelt i första utvecklingsversionen. Karta, konkreta platser och faktisk spelgrafik skjuts upp. Tutorialen är frivillig och kan utvecklas senare. Nästa steg är att avgränsa den första funktionella versionen och dess tekniska förberedelser. Hur och när resurser och utrustningstillverkning införs kan bestämmas senare tillsammans med innehållet som behöver dem. Speltestidéerna nedan ligger kvar som arbetsmaterial för en senare fas.

**Förslag till speltest av grundandet:** Skapa två guilder med olika namn och fanor. Kontrollera att valen sparas, att båda börjar på samma definierade startplats och att medlemslistorna är tomma.

**Förslag till speltest av träning och uppdrag:** Börja med en testguild som redan har två guildmedlemmar, så att vi kan testa aktivitetsvalen. Ge spelaren en guildmedlem som kan ta ett uppdrag på den nuvarande nivån och en annan som kan sättas på träning. Prova att låta den första guildmedlemmen nå nästa nivå med erfarenheten från uppdraget och kontrollera att den nya nivån öppnar ett uppdrag med högre nivåkrav. Låt spelaren bestämma vem som ska träna och vem som ska ta ett tillgängligt uppdrag. Låt spelaren stänga spelet och öppna det igen efter att aktiviteterna har hunnit bli klara. Kontrollera att båda aktiviteterna har fortskridit under tiden och att deras resultat visas för rätt guildmedlem. I ett kompletterande test återvänder spelaren före sluttiden och ser att aktiviteten fortfarande pågår. Vi vill också se om träningsmöjligheten och uppdraget påverkar valet av guildmedlem.

**Test av uppdragsval:** Spela ett vanligt uppdrag och kontrollera att resultatet visas vid återkomst. Spela sedan samma uppdrag med ett val två gånger från samma utgångsläge och välj olika alternativ. Kontrollera att slutet ändras och att spelaren förstår vad valet fick för följd.

**Test av startkrav:** Använd ett uppdrag som kräver riddare på minst nivå 2. Kontrollera att en riddare på nivå 1 blockeras och att en tillgänglig riddare på nivå 2 kan starta. Klasskravet kan testas med en testmedlem av en annan klass som uppfyller nivåkravet.

**Test av träning:** Låt spelaren välja mellan Strength, Agility och Intelligence. Kontrollera att det valda attributet ökar och att ändringen syns i guildmedlemmens profil. Jämför sedan chansen att lyckas för två guildmedlemmar med samma klass och nivå, där den ena har högre värde i det attribut som är relevant för uppdraget. Guildmedlemmen med högre värde ska ha bättre chans. Ändra därefter ett annat attribut och kontrollera att chansen för samma uppdrag är oförändrad.

**Test av visad chans:** Välj en behörig guildmedlem och kontrollera att chansen visas före start och stämmer med sannolikheten som uppdraget använder. Byt till en annan behörig guildmedlem med annat värde i huvudattributet och kontrollera att procentsatsen räknas om innan uppdraget startar.

**Test av misslyckande:** Prova ett misslyckat spaningsuppdrag där låg Agility bidrar till att guildmedlemmen blir upptäckt. Kontrollera att rapporten beskriver händelsen och dess följd och att ingen uppdragsbelöning delas ut. När ett misslyckande ger erfarenhet, kontrollera att den är lägre än för ett lyckat försök på samma uppdrag. Prova både ett fall där guildmedlemmen kan skickas ut igen direkt och ett där ett nytt uppdrag blockeras tills vilan är över.

**Test av fler klasser:** När vi bygger prototypen ska en tillfällig andra testklass kunna läggas till och användas av rekryteringen och av ett uppdrag genom klassdefinitionen. Uppdragets klasskrav ska fungera för båda klassdefinitionerna med den gemensamma regeln.

**Test av första rekryteringen:** När flera klasser finns tillgängliga, starta en ny guild för varje klass och kontrollera att den kan väljas vid den första rekryteringen.

**Test av synkroniserad guild:** Starta ett uppdrag på datorn, logga in på samma konto på mobilen och kontrollera att samma aktivitet och sluttid visas. Kontrollera efter sluttiden att resultatet och belöningen har registrerats en gång och att båda enheterna visar samma guildläge.


## 6. Specialistgranskning · Game Design och Systems Design

**Datum:** 16 december 2026  
**Status:** Granskad spelbrief, version 0.43. Förslagen nedan är underlag för kommande designbeslut. Vi har ännu inte provspelat eller kalibrerat värdena.

### Game Designer

Grundcykeln är tydlig. Spelaren bedömer läget, väljer hur lediga medlemmar ska användas, låter aktiviteterna pågå över tid, läser resultaten och investerar i sin guild inför nästa beslut. De viktigaste valen är rekrytering kontra utrustning, träning kontra uppdrag, uppdragens risk och belöning samt vilka medlemmar som används till vilka uppdrag. Senare tillför gruppuppdrag och utforskning fler avvägningar.

| Område | Öppen fråga / risk | Rekommendation |
| --- | --- | --- |
| Grundande och rekrytering | Första kandidatens attribut eller klass kan ge helt olika möjligheter. | Gör kandidaternas olika styrkor synliga. Se till att varje valbar startklass har minst ett lämpligt nybörjaruppdrag och att det alltid finns en väg tillbaka till uppdrag som medlemmen får ta. Riktmärket för första investering behålls. |
| Klass och ras | Om alla klasser är alltför lika blir valet kosmetiskt. Om klasser är för snäva blir lediga medlemmar svåra att använda. | Ge klasserna en tydlig profil genom uppdragsbehörighet, initiala attribut och på sikt egna egenskaper. Låt det finnas gemensamma uppdrag och klassanpassade uppdrag. Börja med riddarklassen under utvecklingen. Ras definieras senare. |
| Utveckling av en medlem | Hur ska träning och utrustning hållas värdefulla över tid? | Beslutat: nivåer öppnar uppdrag utan automatiska attributökningar. Attribut utvecklas genom vald träning och utrustning. |
| Träning och vila | Pågående aktiviteter, vilotid och väntan på ett beslut kan krocka. Träning kan avbrytas utan attributökning. Återhämtning blockerar träning och uppdrag. Väntan på ett beslut binder deltagarna tills valet är gjort. | En medlem har en aktiv aktivitet i taget. Använd tidsbegränsade träningspass med förutsägbara attributökningar. Spelarval kan vänta obegränsat; tidskritiska uppdrag pausar timern vid den avslutande beslutspunkten. |
| Uppdrag och variation | Ett stort utbud av identiska uppdrag kan göra valet självklart. | Inkludera återkommande uppdragstyper med olika attribut, klasskrav, svårighetsgrad, varaktighet och belöning. Lägg till val och upptäckter där de passar berättelsen. Avgör vilka uppdrag som är unika och vilka typer som kan återkomma som nya uppdrag. |
| Uppdragstavla | Ett kapacitetstak där alla väntande uppdrag kräver klasser eller nivåer som saknas kan hindra påfyllning. | Låt nya uppdrag ta hänsyn till guildens faktiska sammansättning och progression. Skydda möjligheten att komma vidare från startläget, exempelvis ett lämpligt uppdrag efter rimlig väntan. Behåll att tavlan kan vara tillfälligt tom. |
| Tid och val | Om spelaren behöver vakta spelet hela dagen för att ta del av uppdrag och sidomål passar det sämre för korta besök. | Behåll kort första aktivitet och gradvis längre uppdrag. Beslutat: spelarval får invänta spelaren utan straff. Tidskritiska uppdrag har endast en avslutande beslutssituation och pausar timern när den blir tillgänglig. Erbjudandets startdeadline och uppdragets varaktighet framgår separat före start. |
| Brådskande uppdrag och misslyckanden | Skillnaden mellan ett utgånget erbjudande och ett misslyckat påbörjat uppdrag behöver vara tydlig. | Visa varaktighet och senaste möjliga starttid. Erbjudanden som inte har startats innan startdeadlinen försvinner utan konsekvenser. Ett uppdrag kan bara ge byte för en verklig insats. Vila och reducerad personlig erfarenhet följer det faktiska utfallet. Ordinarie belöning och guild-erfarenhet kräver klarat huvudmål. |
| Utrustning | Oklart hur ett föremål byts, ägs och kan överföras mellan guildmedlemmar. | Föreslagen grund: guilden äger föremål, en medlem kan bära ett i taget och föremål kan tas av eller tilldelas en tillgänglig medlem. Lås utrustningen för en pågående aktivitet så att samma föremål inte samtidigt används av flera medlemmar. |
| Karta och upptäckt | Dolda områden kan sakna en upptäcktsväg om nya villkor och uppdrag inte hänger ihop. | Ge varje territorium tydliga upplåsnings- och upptäcktsvägar. En redan upptäckt plats som fortfarande är låst kan visa användbara ledtrådar. Föreslagen regel är att upptäckta territorier bevaras i guildens historik. |
| Gruppuppdrag och sidomål | Gruppsystemet kan göra solouppdrag oviktiga senare. Sidomål kan bli självklara val om kostnaden saknar betydelse. | Behåll varierade solouppdrag för specialister. Grupper introduceras betydligt senare. Huvudmålet får bidrag från varje deltagare. Sidomål använder egna krav och chansen, extra tid och risk framgår där det är relevant. Inget exakt gruppkrav eller sannolikhetsvärde låses nu. |
| Öppen progression | Endast högre tal över tid kan ge enformig progression. | Låt milstolpar öppna nya sorters uppdrag och territorier. Senare releaser kan ge nya klasser, gruppuppdrag och guildhall. Undvik att skapa alla dessa system innan den tidiga spelcykeln fungerar. |

### Systems & Economy Designer

**Den största balansaspekten är rekrytering kontra utrustning.** Riktmärket tre lyckade nybörjaruppdrag till en första investering fungerar som startmål. Eftersom varje ny medlem också kan tjäna guld och guild-erfarenhet behöver vi beakta den ökande genomströmningen vid parallella uppdrag.

Illustrativ beräkning med lika dyra investeringar, uppdrag lika långa och 10 guld per framgång. Vi bortser i exemplet från vila, påfyllning och andra belöningar.

| Alternativ | Chans per medlem | Förväntat guld under samma uppdragstid |
| --- | --- | ---: |
| En medlem utan ny utrustning | 70 % | 7 |
| En medlem med ny utrustning | 85 % | 8,5 |
| Två medlemmar på varsitt uppdrag | 70 % per medlem | 14 |

Utrustningen ger cirka 21 % högre förväntad intäkt i exemplet, medan en extra medlem fördubblar den om två lämpliga uppdrag är tillgängliga. Med ett begränsat uppdragsutbud, bättre utrustning som gör svårare och mer värdefulla uppdrag realistiska och de redan beslutade medlemsgränserna kan alternativen få olika styrkor. Exakta priser och procentsatser återstår att välja. Träning behöver bedömas med samma modell eftersom den förbrukar tid som annars kan ge guld och erfarenhet.

| Balansområde | Rekommendation att utforma före implementation |
| --- | --- |
| Attribut och uppdragsrisk | Ange initiala attribut, uppdragets huvudattribut och ett separat svårighetsvärde. Låt chansen öka när det relevanta attributet stiger. Föreslagen utgångspunkt är en enkel skalbar sannolikhetsformel med kontrollerade min- och maxvärden. Siffran som visas är sannolikheten som används. |
| Träning | Ange tidsåtgång, bonus och eventuella gränser eller avtagande ökning. Upprepade korta träningar ska inte ge oproportionerligt hög ökning jämfört med längre pass. Jämför förbättrad uppdragschans mot tiden investerad. |
| Medlemsnivå och personlig XP | Ange erfarenhet per uppdrag och nivåtrösklar. Håll klass- och nivåkrav skilda från sannolikhetsvärdet. Beslutat: attribut höjs inte automatiskt när en medlem går upp i nivå. Misslyckanden kan ge en reducerad andel XP enligt tidigare beslut. |
| Guildnivå och guild-XP | Ange nivåtrösklar, medlemsgränser och svårighetsupplåsningar. Bestäm guild-XP per klarat huvudmål. Fler medlemmar och fler territorier ökar naturligt progressionstakten; anpassa nästa tröskel efter detta. |
| Guld och utrustning | Ange belöning, varaktighet, rekryteringspris och föremålspris per utvecklingsskede. Jämför guld per tidsenhet, risk och erfarenhet för olika investeringsstrategier, med begränsat såväl som rikligt uppdragsutbud. |
| Realtid och uppdragstavla | Ange när nya uppdrag kan dyka upp, tillgängliga slots för väntande uppdrag, varaktigheter och sällsynthet för deadlineuppdrag. Föreslaget innehåll ska kunna hantera en spelare som återvänder efter en längre paus utan obegränsat ackumulerade uppdrag. |
| Belöningar och konsekvenser | Definiera separata resultat för lyckat huvudmål, misslyckande och sidomål. Ange XP, guld, byte och eventuell vila för varje utfall. Ett utgånget erbjudande kan inte startas och ger inga belöningar eller konsekvenser. |
| Framtida gruppbalans | Skala uppdragets svårighet med avsedd gruppstorlek och förmåga. Beräkna huvudmålets chans från deltagarnas bidrag och sidomålet separat utifrån dess villkor. Exakta gruppvärden kan vänta till den senare expansionsfasen. |

### Föreslagna designbeslut i ordning

1. **Attribut och nivåer.** Nivåökningar ger inga automatiska attributökningar. Avgör initiala attribut och vilka effekter träning och utrustning har. Utforma därefter en begriplig procentsats för uppdrag.
2. **Tid och aktiviteter.** Avgränsa tillgänglig, träning, på uppdrag, väntar på beslut och vila. Bestäm varaktigheter, om aktiviteter kan avbrytas och hur olika deadlines hanteras.
3. **Uppdragsinnehåll.** Definiera återkommande och unika uppdrag, svårighet, klass- och nivåkrav, påfyllning och konsekvenser. Fastställ hur tidiga uppdrag ger alla startalternativ en genomförbar väg.
4. **Tidig progression och ekonomi.** Sätt de första riktvärdena för XP, medlemsgränser, uppdragsbelöningar, rekrytering, priser och vilka milstolpar spelaren vill nå. Jämför olika strategier matematiskt före speltest.
5. **Omfattning och innehåll för första interna prototypen.** När reglerna är tydliga kan vi avgränsa vilka mekaniker och vilka exempel som behövs. Utforma UX-skisser och teknisk plan parallellt med de regler som är fastlagda.

Guildhall, gruppuppdrag, resurser, fler utrustningsplatser, specialeffekter, fantasyraser, valbara startbiomer och leaderboard ligger längre fram enligt tidigare beslut. Fler klasser ska kunna tillkomma stegvis med gemensamma regler. Detaljvärdena för framtida funktioner behöver bestämmas när respektive innehåll utformas.


**Test av startdeadline:** Kontrollera att ett brådskande uppdrag kan startas före deadlinen oavsett varaktighet, även om det avslutas efter deadlinen. Vid eller efter startdeadlinen ska ett ännu inte startat erbjudande försvinna och ersättas direkt, även under offlineperioder. Ingen medlem tilldelas, inga belöningar delas ut och inga negativa konsekvenser uppstår.

**Test av väntande beslut efter startdeadline:** Starta ett tidskritiskt uppdrag i tid som avslutas med ett val. Låt beslutspunkten inträffa utan inloggning och återvänd efter erbjudandets tidigare startdeadline. Kontrollera att medlemmarna väntar på beslut och att frånvaron inte ändrar chansen, belöningen eller resultatet. Jämför samma val och utgångsläge vid omedelbar återkomst och efter lång frånvaro.\n