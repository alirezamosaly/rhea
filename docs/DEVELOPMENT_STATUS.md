# RHEA: Abgleich und Entwicklungsstand

Stand: 1. Dezember 2026. Grundlage sind der
[Entwicklungsplan](../Development%20plan/RHEA_DEVELOPMENT_PLAN.md),
[Landingpage-Auftrag](../Development%20plan/Development_Landingpage.md) und das
vorrangige [Update](../Development%20plan/RHEA_DEVELOPMENT_UPDATE.md).
Der Git-Status wurde vor Beginn geprüft. Vorhandene uncommittete Änderungen,
neue Benutzer-Assets, Konfigurationen und alle Daten wurden erhalten.

## Bestandsaufnahme vor den Änderungen

Die vorherigen Arbeiten waren im tatsächlichen Code vorhanden, nicht nur in
Berichten: schlanker Arduino-Einstieg, getrennte Hardware-/Verarbeitungs-/Runtime-
und Speicherkomponenten; zentrale Protokollspezifikation; modulare BLE-Sitzung;
Kalibrierungsoberfläche, Gerätespeicher und Hydrationsdatenmodell; eigenständige
Website/App und esbuild-Auslieferung. Die Geschäftslogik wurde deshalb nicht
erneut implementiert.

Der unveränderte Ausgangsstand bestand 30 JavaScript-Tests, 17 Firmware-
Simulationsgruppen und die Runtime-Integration. Beide Firmware-Konfigurationen
kompilierten erfolgreich mit denselben Größen wie im früheren Bericht. Die neue
Cloud-Anmeldung wurde ausschließlich lesend geprüft. Konkrete Defizite waren:

1. Öffentliche Web-App-Werte lokal noch leer, obwohl eine registrierte App existiert.
2. Keine ausdrückliche Preview-Buildvariante und keine Sperre produktiver
   Firebase-Nutzung auf fremden Online-Hosts.
3. Projektspezifische Emulator-Konfiguration noch im Produktionsbundle enthalten.
4. Alter Bildbestand wurde vollständig kopiert, einschließlich ungenutzter Assets;
   das neue Bildpaket und die 3D-Ansicht waren noch nicht integriert.
5. Dokumentation beschrieb den inzwischen überholten fehlenden Projektzugriff.
6. Unversionierte Modul-Einstiege konnten eine Stunde veraltet aus dem Cache kommen.
7. Das inzwischen installierte Node 26 liegt außerhalb des Engine-Bereichs der
   Firebase-Hosting-Abhängigkeit superstatic; zunächst erfolgreicher Build allein
   belegt keine zugesicherte Toolchain-Kompatibilität.

## Anforderungen: erledigt, teilweise, offen

„Implementiert“ und „kompiliert“ bedeuten keine Hardwarevalidierung.

| Bereich / Planabschnitte | Tatsächlicher Stand | Verbleibende Maßnahmen |
|---|---|---|
| Bestandsaufnahme, Konventionen, Konfiguration (§§3–6) | Erledigt; bestehende Module und gemeinsame Protokollspezifikation wiederverwendet | Neue Hardwareparameter nur nach Messung festlegen |
| MPR121, Filter, Layout, Qualität (§7) | Implementiert und simuliert; zwölf Kanäle, Baseline, Hysterese/Entprellung, Ausfallprüfung | Reale Elektrodenpositionen, Drift und Störeinflüsse vermessen |
| Volumenmodelle (§8) | Analog/binär/kombiniert experimentell implementiert; uneindeutige Messungen werden verworfen | Primärmodell und tatsächliche Genauigkeit mit unabhängigen Daten validieren |
| Kalibrierung (§9) | Implementiert, simuliert und persistent; konfigurierbare Gesamtfüllmengen, Wiederholung, Abbruch, Integrität | Reale Wiederholgenauigkeit nachweisen |
| Experimente/CSV (§10) | Diagnose, Export und Auswertungswerkzeug vorhanden; synthetische Tests | Echte Kalibrier- und unabhängige Validierungsdatensätze fehlen |
| MMA8451/Lage (§11) | Optionaler Treiber kompiliert; Lage/Bewegung simuliert | Sensor integrieren, Einbaurichtung festlegen, Dynamik testen |
| Entnahme/Nachfüllung (§12) | Implementiert; unsichere Entnahmen brauchen Bestätigung, IDs verhindern Doppelbuchung | Tatsächliches Trinken nicht automatisch bewiesen; reale Klassifikation offen |
| RGB/Erinnerungen (§§13–14) | Optionaler Treiber, Prioritäten, Ruhezeit und autonomer Ablauf implementiert/getestet | Versorgung, Stromgrenzen, endgültige Effekte und reale Uhrdrift prüfen |
| BLE/Protokoll (§15) | Kompatibel erweitert; Parser, Abbruch, Wiederverbindung und Cleanup getestet | Aktuelle Telefon-/ESP32-/MTU- und Funkversuche fehlen |
| Persistenz/Synchronisierung (§16) | Firmwarejournal, ACK/Wiederholung, Geräte-ID, lokale Historie und Migration getestet | Reale Stromausfälle, Langzeitbetrieb, Backupstrategie, parallele schreibende App-Tabs |
| Docking/Energie (§§17–18) | Sensorfehler und unbekannte Zustände berücksichtigt; Intervalle/Diagnose vorbereitet | Mechanische Kontakterkennung, ADC, Ladeelektronik und Wake-up erfordern Hardwareinformationen |
| Ressourcen (§19) | Begrenzte Puffer und optionale Features vorhanden; Firmwaregrößen bestätigt | Laufzeit-Heap, Stack, Energie und Latenz nicht an Hardware gemessen |
| Website/App (§20) | Bestehende Bedienung und Datenspeicherung erhalten; neue Medien und 3D ergänzt | Produktfreigabe bleibt offen |
| Plattformen (§21) | Gemeinsame Logik und bestehender Capacitor-BLE-Adapter erhalten | Keine neuen nativen Projekte; keine allgemeine iOS-Web-Bluetooth-Freigabe |
| Diagnose/Tests (§§22–23) | Vorhandene Softwaretests/Simulationen erneut geprüft | Hardwaretests ausdrücklich getrennt |
| Bereinigung/Dokumentation (§§24,26–29) | Build-Ausgabe verkleinert, Quellassets erhalten, aktuelle Anleitungen und Release-Plan | Historische Messberichte bleiben als datierte Referenz erhalten |
| Zukünftiges (§25) | Geräte-/Hardwarevarianten vorbereitet | OTA, komplexe Mehrgeräteverwaltung, lageabhängige Modelle und Sleep sind bewusst nicht vollständig implementiert oder freigegeben |
| Landingpage und Counter | Vorhandene Transaktionen, Rules, Einwilligung, Rücknahme, Löschung und Live-Listener geprüft | Produktive Einrichtung und rechtliche Vervollständigung benötigen Freigabe |
| Firebase-/Node-Update | Login, Projekt, Dienste, Rechte und Live-Version geprüft; explizite Buildmodi und Preview vorbereitet | Keine produktive Änderung oder Online-Preview ausgeführt |

Der detaillierte technische Ablauf bleibt in [ARCHITECTURE.md](ARCHITECTURE.md),
[PROTOCOL.md](PROTOCOL.md) und [EXPERIMENTS.md](EXPERIMENTS.md). Keine zweite
Implementierung oder neue pauschale Hardwareannahme wurde eingeführt.

## In diesem Schritt umgesetzt

- Öffentliche Werte der bestehenden Web-App übernommen; `enabled: false` erhalten.
- Explizite Modi `emulator`, `preview`, `production`. Compiler entfernt eigene
  Emulator-Verbindungen aus produktiven/Preview-Chunks. Domain-Allowlist verhindert
  produktive Nutzung eines versehentlich online getesteten Builds.
- Preview wird lokal aus vorhandener Hosting-Konfiguration vorbereitet, ohne diese
  zu überschreiben. Separate Modusprüfung für Live-/Preview-Veröffentlichungen.
- Read-only-Audit über die existierende CLI-Sitzung; Rules- und Release-Metadaten
  lokal gesichert. Keine Nutzerlisten, privaten Tokens oder Service-Account-Schlüssel.
- Schutz gegen Löschung eines später verknüpften/nicht anonymen Auth-Kontos.
- Nur Produktbilder aus `website-paket/bilder`; das ursprüngliche Paket bleibt die
  Quelle. Unterschiedliche Motive für Einstieg, Nutzung, Produkt und Produktvisualisierungen.
  Wiederholungen von Produktfronten als Thumbnail/Warenkorbbild sind funktional nötig.
- Shop: selbständige, lokal ausgelieferte WebGL-Ansicht hinter „3D-Ansicht starten“.
  Farbe ist mit Produktauswahl synchron, Drehen/Zoom/Reset und Tastatur bleiben
  erhalten. Sandbox erlaubt nur Skripte; Nachrichten werden anhand des eigenen
  iframe-Fensters und zulässiger Varianten geprüft. Kein permanenter Renderloop;
  Schließen entlädt den iframe. Bilder und verständliche Fehlermeldung sind Fallback.
- WebP-MIME und `no-store` für die lokale Vorschau; revalidierte unversionierte
  HTML-/JS-/CSS-Dateien und immutable-Cache für Hash-Chunks im vorbereiteten Hosting.
- Windows-Helfer wählen unterstütztes Node 22.x/24.x und nutzen bei Bedarf die
  bereits vorhandene portable 22.16.0-Laufzeit. npm-ci-Dry-run und JavaScripttests
  ohne Engine-Warnung geprüft; keine Systeminstallation/Execution Policy geändert.

## Quantitative Kontrolle

Verglichen wird die zuletzt vor diesem Arbeitsschritt gemessene lokal generierte
**unverdichtete statische Auslieferung** mit dem aktuellen Produktionsbuild. Das ist keine neue
Firmware-Optimierung und keine Messung des Netztransfers mit Brotli/Gzip.

| Kennzahl | Vorher | Aktuell |
|---|---:|---:|
| Fertiger Web-Build, Byte | 10.829.522 | 1.846.635 |
| Standardfirmware Flash, Byte | 947.097 | 947.097 |
| Standardfirmware statischer RAM, Byte | 48.172 | 48.172 |
| All-features Flash, Byte | 960.081 | 960.081 |
| All-features statischer RAM, Byte | 48.364 | 48.364 |
| Direkte npm-Laufzeit-/Entwicklungsabhängigkeiten | 3 / 3 | 3 / 3 |

Die Web-Einsparung entsteht durch kleinere freigegebene WebP-Dateien und die
Auslieferung ausschließlich benötigter Assets statt des vollständigen alten
Bildbestands. Es wurden keine Originalbilder oder Benutzerdaten gelöscht.
Spätere kleine Code-/Dokumentkorrekturen können die Buildgröße geringfügig ändern.
Historische Gesamtprojekt- und Baseline-Messungen stehen unverändert im
[früheren Bericht](IMPLEMENTATION_REPORT.md); sie sind keine aktuellen Werte für
die inzwischen installierte Firebase-Entwicklungsumgebung.

## Geprüft und offen

| Prüfung | Ergebnis | Grenze |
|---|---|---|
| JavaScript einschließlich Build/Umgebungen | 33 Tests erfolgreich | Lokale Software |
| Auth/Firestore/Hosting | 10 Tests erfolgreich | Ausschließlich Demo-Emulatoren |
| C++-Simulation | 17 Gruppen und Runtime-Integration erfolgreich | Simulierte Treiber |
| Firmware | Standard und all_features erfolgreich | Kein Upload, keine Hardwarefunktion behauptet |
| CSV-Auswertung | Zwei Python-Tests erfolgreich | Synthetische Daten, keine reale Messvalidierung |
| Lockfile | npm-ci-Dry-run ohne Engine-Warnung mit unterstützter Laufzeit erfolgreich | Kein pauschales Abhängigkeitsupdate |
| Preview | Lokaler Build und Modus-Guard erfolgreich | Nicht online veröffentlicht |
| 3D | Browser lädt Modell; Farbe, Pfeiltaste, Zoom und Synchronisierung geprüft | Kein CAD-/Material-/Fertigungsnachweis |
| WebGL-Kontextverlust | Verständlicher Hinweis und Entladen erfolgreich geprüft | Nicht alle Geräte-/GPU-Kombinationen getestet |
| Fehlende Emulatoren | Zähler „—“, Aktion gesperrt, Hinweis, keine produktiven Backendanfragen | SDK darf lokale Wiederverbindung versuchen |
| Responsive | App, Produktvisualisierungen, Startseite und Shop bei 320/390/768/1280 px ohne Überbreite; Shop auch mit geöffnetem 3D | Lokaler Chromium-Browser |
| Cloud | Lesende CLI-/Verwaltungsabfragen erfolgreich | Keine produktiven Schreibtests |

Prioritäten der verbleibenden Arbeit:

1. Rechtliche Texte und Löschprozess abschließen; geplante Cloud-Schritte in
   [FIREBASE_SETUP.md](../FIREBASE_SETUP.md) einzeln freigeben.
2. Anonyme Auth, Domain und Zählerinitialisierung freigeben; Rules vor
   Veröffentlichung erneut mit der gesicherten Live-Version vergleichen.
3. Optional zuerst eine abgesicherte Online-Preview, anschließend ein gesondert
   freigegebenes Hosting-Release und nicht schreibende Live-Abnahme.
4. Reale Messversuche, Elektrodenlayout, Sensorachsen und Energie-/Dockinghardware
   klären; daraus erst Grenzwerte und weitergehende Algorithmen ableiten.

Alle lokal ausführbaren Softwarearbeiten dieses Schritts sind von diesen
administrativen, rechtlichen und hardwareabhängigen Freigaben getrennt.

## Nachfolgender Testschritt: RHEA-Blume

Stand: 7. Dezember 2026.

Die bisherige Poppy-Illustration in der App wurde testweise durch die
Webkomponente aus `assets/images/website-paket/RHEA-Blume.html` ersetzt. Die
Komponente ist in `assets/js/rhea-flower.js` gebündelt; `flower-model.js`
verwaltet den lokal gespeicherten Zustand. Bestehende Trink- und BLE-Einträge
bleiben unverändert. Bestätigte manuelle und Sensor-Trinkeinträge geben einer
aktiven Blume Kraft und lösen den Jubel aus. „Schluck simulieren“ und „Zeit
vorspulen“ testen die Vorschauwerte, ohne Trinkstatistik oder Tagesziel zu
verändern.

Implementiert sind Umbenennen, eindeutige Blumen-IDs, Kraft von 0 bis 100,
einmalige Archivierung bei Tod, Chronik, alle fünf Blüten und sechs
Kopfbedeckungen sowie die unabhängig schaltbaren Zombie- und Katzenlooks. Der
Zombie-Filter wird beim ersten Tod freigeschaltet; das Katzengesicht beim
Anlegen der neunten Blume. Der kombinierte Katzen-/Entenlook und die
Zombie-Schluckreaktion sind ebenfalls enthalten.

Die Kraft sinkt in diesem Teststand nicht automatisch während Erinnerungszeiten;
der Abbau wird ausdrücklich über „Zeit vorspulen“ simuliert. Die 25
Konzept-Achievements sind jetzt im „Verlauf“ integriert: vier Einträge sind
zunächst sichtbar, „Mehr anzeigen“ öffnet die vollständige Liste. Jede Karte
hat ein festes Piktogramm, Bedingung, Fortschritt und Freischaltstatus. Die
25 gelieferten PNG-Badges sind über das Manifest zugeordnet; geheime Erfolge
zeigen bis zur Freischaltung das neutrale Schloss, während Name und Bedingung
vorerst sichtbar bleiben. Aktive Tage zählen nur echte manuelle oder bestätigte
Sensor-Trinkeinträge; Demo-Einträge zählen nicht. Erinnerungen, bestätigte
Nachfüllungen, Kalibrierung, Blumenlebenszyklus und die drei
Garderobenbelohnungen fließen in die Freischaltungen ein. Shop und Käufe bleiben
ausgenommen; Vorschau-Kosmetik ist weiterhin frei testbar.

Validierung: `npm test` erfolgreich (51 Tests), `npm run check` erfolgreich.
Der lokale Browser-Smoke-Test deckte Blüten-/Hutauswahl, Umbenennen, Trink- und
Zeit-Simulation, Tod/Chronik, Zombie-Freischaltung, „Brains?“-Reaktion und
Wiederherstellung nach Neuladen ab. Für Achievements wurden das Aufklappen aller
25 Einträge mit Piktogrammplatz sowie das Freischalten nach einem echten
Trinkeintrag geprüft. Die Szene wurde bei mobiler Darstellung auf ausreichende
Höhe geprüft.

Deployment am 7. Dezember 2026: Nach Read-only-Audit und erfolgreichem
Production-Guard wurde ausschließlich Hosting für `rhea-119bb` veröffentlicht.
Die Live-Version `26a2f8a9ffbfe6c5` (34 Dateien) wurde auf
`https://drink-rhea.info/app` nicht schreibend geprüft. Firestore-Rules,
Zählerdaten und andere Cloud-Ressourcen blieben unverändert.

Der nachfolgende Hosting-Release mit dem Achievement-Tracker wurde ebenfalls
nicht schreibend geprüft: Release `1796661635450000`, Version
`13ee72b174f74b94` (34 Dateien). Die Live-App zeigte vier Start-Einträge und
öffnete über „Mehr anzeigen“ alle 25 Achievements. Firestore-Rules, Zählerdaten
und andere Cloud-Ressourcen blieben unverändert.

Der nachfolgende Badge-Release wurde ebenfalls nicht schreibend geprüft:
Release `1796662633701000`, Version `dbcc70a01e050101` (60 Dateien). Der
Live-Smoke-Test unter `https://drink-rhea.info/app` bestätigte alle 25 geladenen
Badges und das neutrale Schloss für die drei geheimen Erfolge. Alle 26
Badge-PNGs lieferten HTTP 200. Firestore-Rules, Zählerdaten und andere
Cloud-Ressourcen blieben unverändert.

Beim folgenden Hosting-Release wurde die bisherige Website-Bezeichnung
einheitlich zu „Produktvisualisierung“ geändert. Release
`1796664076659000`, Version `495ea63ca9ebe8a6` (60 Dateien). `npm test`
(51 Tests) und `npm run check` waren erfolgreich. Sechs Live-Routen lieferten
HTTP 200 und enthielten keine alten Begriffe. Der Firebase-Emulatortest startete
nicht, da lokal Java 11 statt der von Firebase CLI benötigten Java-Version 21+
installiert ist. Firestore-Rules, Zählerdaten und andere Cloud-Ressourcen blieben
unverändert.
