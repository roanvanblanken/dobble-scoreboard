# Dobble Scoreboard

Groepjes die op aparte leerlingapparaten beginnen verschijnen als één groepje. De werkbladen Ordenen, Groepsgrootte, Keuzes kaart A en Mini-Dobble tonen per leerling een rij. Formule, Bewijs en Reflectie tonen het gezamenlijke werk. Onder Wiskunde selecteert de docent een leerling of het gezamenlijke deel. Individuele feedback krijgt een eigen sleutel en blijft gekoppeld aan die leerling.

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
- Archiveer een groepje in het detailvenster. Onder **Gearchiveerde groepjes** kun je het terugzetten. Alleen een ingelogde docent kan een als test gemarkeerde sessie definitief verwijderen, na bevestiging met de naam van het groepje.
- Exporteer per groepje onder **Sessiebeheer** of alle sessies onder **Beheer**. CSV gebruikt UTF-8 met puntkomma’s en bevat ook antwoorden, experimenten en beoordelingen. JSON bevat de volledige gegevens en is opnieuw te importeren. Bewaar bestanden met leerlinggegevens op een besloten schoollocatie.

## Publiceren op GitHub Pages

Plaats de statische bestanden uit deze map in de hoofdmap van de repository `dobble-scoreboard`. Kies bij **Settings → Pages → Deploy from a branch** de publicatiebranch en `/(root)`. De site gebruikt relatieve bestandspaden en heeft geen buildstap nodig. Alleen de docentproxy verwerkt de geheime Storage API-key en beslist welke schoolgegevens een gebruiker mag zien.

