# Dobble Scoreboard

**Correctie, editie 2:** de docent bekijkt en beoordeelt kaartstructuur en telverband naast de informaticaproef. Oude pogingen houden de oorspronkelijke vraag over de startkaart; antwoorden worden niet achteraf als antwoord op een andere vraag getoond.

**Basisroute van 20 minuten (6 december 2026):** open [de leskaart](leskaart.html) voor startinstructie, screenshots, wisselende rollen en de planning. Compacte groepjes krijgen eigen overzichten voor blokkades, actieve tijd, kaartstructuur en telverband, twee echte trainingen en de uitleg/feedback van iedere leerling. In Antwoorden staat de basisroute vooraan. De beoordeling gebruikt drie passende doelen; een volledig algemeen bewijs wordt niet verwacht. De volledige compacte gegevens blijven behouden in JSON en CSV. De nieuwe proxy valideert deze route afzonderlijk; bestaande sessies houden hun eerdere gegevens.

**Definitief verwijderen en leerlingen resetten:** beschikbaar bij ieder groepje, per ronde en voor alle groepjes onder Beheer. Ook gewone en ingeleverde groepen kunnen worden verwijderd. De bevestiging toont de betrokken groepjes en vraagt om `VERWIJDER`. Antwoorden, hints, trainingen, spelresultaten en beoordelingen worden verwijderd; actieve leerlingtabbladen krijgen een lege nieuwe poging. Download desgewenst eerst een JSON-back-up via het bevestigingsvenster. Afsluiten met behoud van werk blijft een afzonderlijke actie.

Het groepjesoverzicht toont naast de totale voortgang ook individuele afronding, het bewijs, resultaten per experiment en vertrokken groepsleden. Je kunt één groepje afsluiten of, via het overzicht en Workshopbeheer, een hele ronde of alle workshops. Vooraf zie je welke groepjes dit betreft. Afsluiten bewaart antwoorden, beoordelingen en de werkelijk behaalde voortgang; het markeert onafgemaakt werk niet als ingeleverd. Heropenen kan per groepje. Het heropenen van een ronde staat eerst nieuwe starts toe; heropen bestaande groepjes afzonderlijk om hun werk te hervatten.

Groepjes die op aparte leerlingapparaten beginnen verschijnen als één groepje. De werkbladen Ordenen, Groepsgrootte, Keuzes kaart A en Mini-Dobble tonen per leerling een rij. Formule, Bewijs en Reflectie tonen het gezamenlijke werk. Onder Wiskunde selecteert de docent een leerling of het gezamenlijke deel. Individuele feedback krijgt een eigen sleutel en blijft gekoppeld aan die leerling.

Nieuwe v2-groepen wisselen na het gezamenlijke bewijs meerdere keren tussen zelfstandig experimenteren en gezamenlijk vergelijken. In Overzicht en Informatica staan de taakverdeling, ontbrekende varianten, opgeslagen resultaten, conclusies en alle trainingspogingen. Het leerprocesoverzicht onderscheidt concepten, gecontroleerde pogingen, unieke individuele/gezamenlijke hints en actieve tijd. Tijdlijnen gebruiken uitsluitend opgeslagen gebeurtenissen; oude ontbrekende registratie blijft onbekend. Open redeneringen blijven onder de bestaande rubric vallen.

Een docent kan met een reden de groepsleider wijzigen, een huidige/toekomstige variant opnieuw toewijzen of ontbrekende resultaten vrijgeven. De groepsgeschiedenis bewaart deze uitzonderingen; er worden geen vervangende meetresultaten gemaakt. CSV heeft aanvullende kolommen voor analytics, trainingen, groepsonderzoek en herstel. Oude tabbladen, imports, exports en beoordelingen blijven beschikbaar.

Na een antwoordcontrole verschijnt de bevestigde opslag via live-wijzigingssignalen. Een controle iedere tien seconden vangt een onderbroken verbinding op. Bij verversen blijven zoekfilters, tabelscroll en getypte beoordelingen behouden. Een tijdelijk testgroepje verwijderen ruimt ook de bijbehorende individuele testsessies op.

Dit is de docentomgeving bij de Dobble Workshop voor 6 vwo. De site werkt met gewone HTML, CSS en JavaScript. Je kunt de map als afzonderlijke repository publiceren.

## Lokaal openen

Start vanuit deze projectmap een statische webserver met `python -m http.server 8081` en open `http://localhost:8081/`. De meegeleverde sandbox gebruikt op deze poort automatisch de docentproxy op `http://127.0.0.1:8787`.

Kies **Sessies importeren** om een of meer JSON-bestanden van groepjes te openen. Een eerdere scoreboardexport kan ook worden geopend. De lokale werkruimte bewaart geopende gegevens in het geheugen van het tabblad. Met **Beoordeling lokaal bewaren** download je één groepsbackup met antwoorden en feedback. Met **Beheer → Volledige JSON-export** bewaar je alle geopende sessies, beoordelingen en rondes in één bestand. Open de backup bij je volgende nakijkmoment.

## Verbinden met de schoolopslag

1. Start de afzonderlijke Dobble-proxy volgens de handleiding van dat project. Stel daar de Storage API-key en de docenttoegang in.
2. Zet voor een gehoste installatie het publieke HTTPS-adres van de proxy in `config.js` als `globalThis.DOBBLE_PROXY = "https://proxy.example.org"`. Neem een eventueel pad naar de proxy mee. Geef de exacte origin van het scoreboard toegang in de proxyconfiguratie.
3. Het dashboard opent met een inlogscherm. Vul de gebruikersnaam en het wachtwoord in die op de proxy zijn ingesteld via `DOBBLE_ADMIN_USERNAME` en `DOBBLE_ADMIN_PASSWORD`. De server controleert de gegevens en opent een tijdelijke docentsessie. Gebruik **Uitloggen** na het nakijken.

Na inloggen gebruikt dit dashboard de afgeschermde docentroutes van de proxy. De proxy stuurt ook de modelantwoorden mee. Lokaal geïmporteerde leerlingbestanden bevatten de gegevens van het groepje. Modelantwoorden komen uitsluitend uit de aangemelde docentsessie. Bestanden importeren en lokale beoordelingen maken heeft alleen effect op de geopende lokale werkruimte.

De sessielijst wordt elke minuut vernieuwd zolang de pagina zichtbaar is en je niet in een invoerveld of groepsdetail werkt. Kies **Beheer → Nu verversen** om direct op te halen. Bij een verbindingsfout houdt het tabblad de laatst opgehaalde gegevens en de openstaande wijzigingen vast. Probeer het opslaan opnieuw zodra de verbinding terug is.

## Nakijken en beheren

Het tabblad **Antwoorden** toont één compact raster met een rij per groepje. Kies een werkblad zoals **Ordenen**, **Groepsgrootte**, **Bewijs** of **Reflectie**. De koprij en groepsnamen blijven zichtbaar tijdens scrollen. Open een cel voor de volledige vraag, het antwoord en het modelantwoord. Met de pijltjestoetsen kun je tussen antwoordcellen bewegen. **Groepje nakijken** opent de bestaande feedbackweergave.

- Kies een workshopronde en filter bijvoorbeeld op **Na te kijken**. Klik op een kolomtitel om te sorteren. De uitgebreide tabel is horizontaal verschuifbaar.
- Open een groepje en kies **Wiskunde**, **Informatica** of **Reflectie**. Geef open antwoorden handmatig feedback. In **Beoordeling** geef je per leerdoel aan in hoeverre het is aangetoond en markeer je het nakijken als voltooid. Bewaar je wijzigingen.
- In **Informatica** kun je twee runs naast elkaar zetten. **Agentvergelijking** toont per groepje de beste run binnen één gekozen spelvariant, modelversie, evaluatieseed en evaluatieomvang. De rangorde gebruikt de geëvalueerde winkans en daarna gemiddelde zoekstappen.
- In **Beheer** maak je een workshopronde met een eigen ID. Voeg aan de leerling-URL `?ronde=ronde-id` toe voor die les. Een lokale ronde gaat mee in een dashboardbackup. Een ronde die je online aanmaakt wordt in de schoolopslag bewaard.
- Archiveer een groepje in het detailvenster. Onder **Gearchiveerde groepjes** kun je het terugzetten. Een ingelogde docent kan ook ieder groepje definitief verwijderen en de leerlingen resetten, na bevestiging met `VERWIJDER`.
- Exporteer per groepje onder **Sessiebeheer** of alle sessies onder **Beheer**. CSV gebruikt UTF-8 met puntkomma’s en bevat ook antwoorden, experimenten en beoordelingen. JSON bevat de volledige gegevens en is opnieuw te importeren. Bewaar bestanden met leerlinggegevens op een besloten schoollocatie.

## Publiceren op GitHub Pages

Plaats de statische bestanden uit deze map in de hoofdmap van de repository `dobble-scoreboard`. Kies bij **Settings → Pages → Deploy from a branch** de publicatiebranch en `/(root)`. De site gebruikt relatieve bestandspaden en heeft geen buildstap nodig. Alleen de docentproxy verwerkt de geheime Storage API-key en beslist welke schoolgegevens een gebruiker mag zien.

## Feedback v2

De bijbehorende `dobble-workshop/docs/IMPLEMENTATIE-V2.md` en `TESTRAPPORT-V2.md` beschrijven het gezamenlijke contract, de migratie zonder bulkconversie en de lokale controles. `protocol.js` moet bytegelijk blijven aan de workshopkopie en `dobble-proxy/protocol.mjs`. Gebruik de bijgewerkte proxy voordat je deze dashboarduitbreiding publiceert. De nieuwe schermen zijn getest met lokale synthetische sessies en echte browsertrainingen, niet met echte schoolgegevens.
