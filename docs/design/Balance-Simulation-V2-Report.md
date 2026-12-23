# Balance Simulation Report v0.2 · Guildmaster

> **Läsanvisning 2026-12-23:** Detta är ett daterat design- och förproduktionsunderlag, inte aktuell projekt- eller teststatus. DEV-001–022 är accepterade inom sina respektive avgränsningar; MS2 pågår och DEV-023/Q2 är nästa steg. För aktuell implementation, avgränsningar och bevis se [roadmap](../ROADMAP.md), [QA-index](../qa/README.md) och [senare beslut](../decisions/README.md). Texten nedan beskriver den ursprungliga planeringen; ändra inte beslutade spelregler utifrån äldre förslag.
>
> Aktiv katalog och balans är [ms1-v1](../../content/README.md) (M001–M004, en startklass). Övriga mallar, utrustning och mekanik i underlaget är inte automatiskt aktiverade. Simuleringar är inte faktiska speltestresultat.

**2026-12-21 · Förproduktion · Inga beslutade balansvärden ändrade**

Underlag: BDD v0.1, Content Package v0.1, Balance Simulation Report v0.1 och projektplan v0.85. Detta är en andra analytisk Monte Carlo-modell, inte en spelversion. Den reproducerbara modellen finns i Balance-Simulation-V2.py (importerar Balance-Simulation.py och läser Content-Package.md); sammanfattade resultat finns i Balance-Simulation-V2-Results.json.

## 1. Metod och nya antaganden

2 000 simulerade veckor: 100 körningar per kombination av fyra strategier, två besöksmönster och två huvudsakliga uppdragsutbud (1 600); ytterligare 100 vardera i fyra känslighetstest med 20 % lägre guldbelöningar på de långa uppdragen (400). Frön 20000–20099 återanvänds i varje scenario för jämförbarhet; olika strategier leder ändå till olika händelsekedjor. Samma besöksscheman som i v0.1: regelbunden (47 handlingsbesök, fem om dagen efter första dagen), sporadisk (23 handlingsbesök, tre om dagen efter första dagen).

- **Attribut:** Knight förblir enda klass. Första medlemmen inriktas på STR, följande medlemmar på AGI, INT och sedan STR i rotation. Det är en simulerad spelarstrategi, inte nya klasser eller en låst specialisering. Spelaren kan träna valfritt attribut. Träningsmålet för respektive roll är bas-STR 11, AGI 9, INT 8, +2 per ytterligare guildnivå. Träning först prioriterar detta före uppdrag efter intro; blandstrategin tränar högst en medlem inför minst två timmars frånvaro om det finns minst två medlemmar. Utrustnings- och rekryteringsstrategier tränar som reserv om inga uppdrag är behöriga.
- **Utrustning:** samtliga tio katalogföremål, basbutik, tre slumpade roterande erbjudanden var sjätte timme (om tillräckligt många är upplåsta), köp av standardföremål (+3) och uppgradering till tillgängliga +4-föremål (+4 STR/INT). Gear kan bytas fritt mellan tillgängliga medlemmar före uppdragsstart; upptagna medlemmars gear låses. Varje medlem bär högst ett föremål. Simulerad spelare väljer bästa tillgängliga bonus för valt uppdrag. Inköp prioriterar föreslagen rollprofil, undviker att köpa likvärdigt gear enbart för att byta. Tillämpliga loot från M011/M016 hamnar i gemensam inventarie. Överflöd säljs för halva katalogpriset; ett ledigt reservexemplar per föremålstyp behålls. Detta gäller modellen, inte ett automatiskt sälj- eller utrustningssystem i spelet.
- **Uppdragsval:** välj förväntat guld per faktisk tid till nästa besök efter slutförd aktivitet, med riskpreferens (minst 55 % om möjligt), recovery vid misslyckande och lätt straff i urvalsheuristiken för beslut. M009 får säkra vägen (+3 min); M018 normal väg. Samtliga sidomål avböjs för att isolera effekten av utrustning och uppdragslängd. Behörighetskraven kontrolleras. Ingen reklam, gruppaktivitet, automatisk uppdragskö, guildhall, crafting eller permanenta skador modelleras.
- **Långa uppdrag:** i båda jämförelserna används originalets 20 uppdrag utan ändring. Testvarianterna lägger till sex hypotetiska uppdrag i den vanliga generatorpoolen, men samma fem erbjudandeplatser. Vanliga uppdrag ligger kvar tills spelaren tar eller avböjer dem. Vid tätare besök föredrar modellen behöriga korta alternativ med minst 55 % chans om sådana finns; i övrigt väljs erbjudanden enligt vanlig heuristik. Ingen ändring av startdeadline eller urgent-regler. Testmallarna har inga avslutande val eller särskilda loot.
- **Åtkomst och redovisning:** första intro genomförs alltid. Tidpunkt för första investering är när ett faktiskt köp görs, inte när kassan först räcker. Kontroller i skriptet verifierar guldbokföring för varje körning, att inventarien inte blir negativ, tavlans kapacitet samt att räknare för träning och uppdrag summerar korrekt. Modellens inköpsheuristik är en förenkling; den optimerar inte över längre framtida förlopp. Jämför v0.2-varianterna med varandra, inte som en isolerad effekt jämfört med v0.1 där flera antaganden förändrats.

## 2. Experimentella långa mallar

Ingen av dessa har lagts till i innehållspaketet. Alla är vanliga soloerbjudanden; namnen är endast arbets-ID. Belöningarna för den reducerade varianten är 80 % av angivet guld avrundat till närmaste heltal uppåt vid exakt halva, med samma XP, svårighet och tid.

| ID | Member Level | Guild Level | Attribut | Difficulty | Tid | Gold | Gold −20 % | Member XP | Guild XP | Recovery min |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| X21 | 1 | 1 | STR | 9 | 2 h 0 min | 18 | 14 | 22 | 7 | 5 |
| X22 | 1 | 1 | AGI | 8 | 3 h 0 min | 22 | 18 | 26 | 8 | 4 |
| X23 | 1 | 1 | INT | 7 | 4 h 0 min | 26 | 21 | 30 | 9 | 0 |
| X24 | 2 | 2 | STR | 14 | 4 h 0 min | 42 | 34 | 45 | 14 | 15 |
| X25 | 2 | 2 | AGI | 13 | 6 h 0 min | 48 | 38 | 50 | 16 | 5 |
| X26 | 3 | 3 | INT | 20 | 8 h 0 min | 76 | 61 | 80 | 26 | 10 |

## 3. Resultat
Alla tabellvärden avser median över körningar om inget annat anges. Framgång = andelen lyckade avslutade uppdrag, över alla körningar. Intjänat guld är uppdragsinkomster brutto, kassa inkluderar köp och försäljning.

### Regelbundna spelare
| Uppdragsutbud | Strategi | Första investering | GL2 | GL dag 7 | Medlemmar | Guld intjänat | Kassa | Gearköp (guld) | Långa uppdrag startade | Framgång |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Original | Rekrytering | 20 min | 35 min | 5 | 4 | 2012 | 1712 | 300 | 0 | 89,9 % |
| Original | Utrustning | 20 min | 40 min | 5 | 4 | 1929 | 1522 | 450 | 0 | 90,2 % |
| Original | Träning | 50 min | 4 h 6 min | 4 | 4 | 1418 | 1098 | 270 | 0 | 93,3 % |
| Original | Blandstrategi | 20 min | 35 min | 4 | 4 | 1783 | 1464 | 270 | 0 | 90,5 % |
| Långa | Rekrytering | 20 min | 39 min | 5 | 4 | 2316 | 1940 | 330 | 37 | 89,5 % |
| Långa | Utrustning | 20 min | 48 min | 5 | 4 | 2231 | 1772 | 450 | 36 | 89,8 % |
| Långa | Träning | 50 min | 8 h 0 min | 4 | 4 | 1707 | 1350 | 270 | 25 | 93,4 % |
| Långa | Blandstrategi | 20 min | 39 min | 5 | 4 | 1946 | 1584 | 270 | 27 | 90,3 % |
| Långa −20 % guld | Rekrytering | 20 min | 39 min | 5 | 4 | 2108 | 1773 | 300 | 37 | 89,4 % |
| Långa −20 % guld | Blandstrategi | 20 min | 39 min | 5 | 4 | 1794 | 1438 | 270 | 27 | 90,8 % |

### Sporadiska spelare
| Uppdragsutbud | Strategi | Första investering | GL2 | GL dag 7 | Medlemmar | Guld intjänat | Kassa | Gearköp (guld) | Långa uppdrag startade | Framgång |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Original | Rekrytering | 12 h 0 min | 30 h 5 min | 3 | 3 | 761 | 502 | 210 | 0 | 92,1 % |
| Original | Utrustning | 12 h 0 min | 36 h 5 min | 3 | 3 | 680 | 346 | 270 | 0 | 93,0 % |
| Original | Träning | 30 h 0 min | 60 h 5 min | 3 | 3 | 380 | 118 | 210 | 0 | 95,5 % |
| Original | Blandstrategi | 12 h 0 min | 48 h 5 min | 3 | 3 | 485 | 213 | 210 | 0 | 94,8 % |
| Långa | Rekrytering | 8 h 0 min | 24 h 6 min | 4 | 3 | 1026 | 719 | 210 | 20 | 91,4 % |
| Långa | Utrustning | 8 h 0 min | 32 h 0 min | 3 | 3 | 943 | 583 | 330 | 18 | 91,9 % |
| Långa | Träning | 30 h 0 min | 54 h 5 min | 3 | 3 | 547 | 261 | 210 | 11 | 94,1 % |
| Långa | Blandstrategi | 8 h 0 min | 36 h 6 min | 3 | 3 | 677 | 405 | 210 | 13 | 93,5 % |
| Långa −20 % guld | Rekrytering | 12 h 0 min | 26 h 0 min | 4 | 3 | 922 | 627 | 210 | 20 | 91,5 % |
| Långa −20 % guld | Blandstrategi | 12 h 0 min | 38 h 0 min | 3 | 3 | 589 | 308 | 210 | 12 | 92,6 % |

### Attribututveckling med originaluppdragen (regelbundna besök)
Högsta värde per attribut i hela guilden, inte nödvändigtvis på samma medlem eller med samma utrustningsföremål. Basvärden visar tränings- och rekryteringseffekt, effektiva värden inkluderar utrustning vid veckoslut.
| Strategi | Max bas-STR / AGI / INT | Max effektiv STR / AGI / INT | Träningspass | Uppdragsstarter STR / AGI / INT |
| --- | --- | --- | ---: | --- |
| Rekrytering | 11/7/7 | 14/9/9 | 0 | 63/38/38 |
| Utrustning | 11/7/7 | 14/9/9 | 0 | 60/38/37 |
| Träning | 17/15/14 | 21/15/17 | 33 | 34/25/23 |
| Blandstrategi | 17/15/14 | 21/15/14 | 33 | 42/33/29 |

## 4. Bedömning

### Längre uppdrag förbättrar sporadiskt spelande
Med rekryteringsstrategin och sporadiska besök minskar mediantiden till första investering från 12 till 8 timmar och GL2 från 30 h 5 min till 24 h 6 min. Andelen som når GL2 inom första dygnet ökar från 0 till 27 %. Median intjänat guld stiger från 761 till 1 026 (+34,8 %) och GL vid veckoslut från 3 till 4. Medianen för medlemsantalet är fortfarande 3 eftersom fjärde platsen kan upplåsas sent. Blandstrategin tjänar 677 i stället för 485 (+39,6 %) och når GL2 efter 36 h 6 min i stället för 48 h 5 min. Långa uppdrag ger alltså reell effekt utan automatiska köer eller offlineguld.

Regelbundna rekryteringsspelare tjänar samtidigt 2 316 i stället för 2 012 (+15,1 %); GL2 går från 35 till 39 minuter, och 96 % gör första investering inom 30 min mot tidigare 99 %. Femslotsgränsen kan ge en liten kostnad för aktiva spelare om fler långa alternativ dyker upp, trots att de snabbt tjänar mer på längre sikt.

### Reducerad guldbelöning motverkar en del av överskottet
Med 20 % lägre guld på långa uppdrag tjänar sporadiska rekryteringsspelare 922 (+21,2 % jämfört med originalutbud). GL2 nås i median efter 26 h, och 20 % når det inom första dygnet. Första investering återgår dock till 12 h. Regelbundna rekryteringsspelare tjänar 2 108 (+4,8 %) med GL2 oförändrat vid 39 min jämfört med långa fullbelönade uppdrag. Reduceringen lämnar XP-belöningarna intakta och minskar skillnaden i intjänat guld, men tar bort en del av det tidiga incitamentet för sporadiska spelare.

### Attribut och utrustning
Med tre relevanta attribut används samtliga uppdragskategorier; rekrytering och utrustning ligger fortfarande relativt nära varandra (2 012 respektive 1 929 intjänat guld vid regelbundna besök, cirka 4,3 % skillnad). Båda strategierna uppnår median GL5 och fyra medlemmar. Träning först och blandstrategin ger bättre basattribut i alla tre dimensioner, exempelvis 17/15/14 i stället för 11/7/7 mätt som högsta basattribut i rostern. Blandstrategin når GL2 lika snabbt som rekrytering (35 min), med högre attribut men lägre guld och något långsammare senare guildprogression (GL4 istället för GL5 i originalutbud).

### Kvarvarande guldrisk
Roterande gear och +4-uppgraderingar ökar utgifterna jämfört med den förenklade tidigare modellen, men även bättre gearval ökar inkomsten. I v0.2 originalutbud har regelbundna rekryteringsspelare ändå i median 1 712 guld kvar efter en vecka (2 012 intjänat). Fullbelönade långuppdrag höjer medianen till 1 940 kvar. Med lägre guldbelöningar blir medianen 1 773 kvar. Vi ska inte tolka dessa saldon som om ekonomins fulla slutliga utbud var klart. Innehållspaketet har begränsade köp, inga nya typer av investeringar och ingen flaskhals för guld efter att rostern är utrustad.

## 5. Rekommendation och avgränsning

1. **Lägg till längre vanliga uppdrag efter separat designbeslut.** Börja med ett litet urval på 2–4 timmar redan under tidig progression och 6–8 timmar efter några guildnivåer. Behåll max fem tillgängliga uppdrag och möjligheten att avböja. Utvärdera generatorns mix så att långa erbjudanden inte tränger undan nybörjarens korta uppdrag. Vi har testat sex mallar, inte fastställt dem som innehåll.
2. **Behåll startpriser 30/30, +3 grundutrustning, XP-kurvor och träningskurvor tills vidare.** Skillnaderna mellan preferenser ser rimliga ut. Undvik att balansera ner träning enbart för att träningsstrategin har lägre intjäning.
3. **Pröva de fulla guldbelöningarna som arbetsvärden initialt om målet är snabbare sporadisk progression.** Reducerad variant är ett rimligt alternativ om faktisk guldinflation blir ett problem. Ingen av varianterna bör fastställas som definitiv utan beslut. Välj inte generellt högre guld per tidsenhet för långa uppdrag än korta uppdrag.
4. **Guldöverskott är en tydlig risk men senare inköpsinnehåll kan lösa det.** Planera fler meningsfulla föremålsuppgraderingar i takt med progressionen före nya resurs- och guildhallssystem. Behåll första versionens omfattning.
5. **Nästa fas:** granska beslut om uppdragslängder. Därefter UX-design av det enkla gränssnittet och teknisk design av tillståndsövergångar, datamodeller och sparande. Sidomålsvalens egna risk/belöning och verklig butiksväxling kan testas senare.

**Inga förändringar är gjorda i det beslutade innehållspaketet eller BDD. Detta är en känslighetsanalys, inte ett speltest.**
