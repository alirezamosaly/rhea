# RHEA: Softwareentwicklung, Systemintegration, Refactoring und Ressourcenoptimierung

## 1. Projektkontext

### 1.1 Produktkonzept

Wir entwickeln RHEA, eine smarte Trinkflasche mit einem Fassungsvermögen von 1.000 ml für Gamer und E-Sportler.

Ziel des Produkts ist die Förderung eines regelmäßigen und ausreichenden Trinkverhaltens durch:

- Automatische Erfassung des Füllstands
- Automatische Erfassung der Trinkmenge
- Visuelle Trinkerinnerungen mittels RGB-Beleuchtung
- Individuelle Trinkziele
- Statistiken zum Trinkverhalten
- Gamification

Die Flasche verfügt über ein abnehmbares Elektronikmodul, das über eine Dockinglösung am Flaschenboden mit der Sensorik verbunden wird. Dadurch sollen die wasserführenden und elektronischen Komponenten voneinander getrennt und die Reinigung der Flasche vereinfacht werden.

Die konkrete mechanische und elektrische Ausführung befindet sich weiterhin in der Entwicklung.

### 1.2 Hardware

- Seeed Studio XIAO ESP32-S3 als Mikrocontroller
- MPR121 zur kapazitiven Messung mit zwölf Sensoreingängen
- Zwölf Aluminiumfolien-Elektroden außen an der Flasche
- MMA8451 als geplanter dreiachsiger Beschleunigungssensor
- WS2812-RGB-LED-Ring mit voraussichtlich 24 LEDs
- Wiederaufladbare Lithium-Ionen-Energieversorgung
- Abnehmbares Elektronikmodul
- Dockingstation zur mechanischen und elektrischen Anbindung

### 1.3 Software

- Firmware in C++ mit PlatformIO
- Bluetooth Low Energy (BLE) zur Kommunikation zwischen Firmware und App
- RHEA-Web-App
- RHEA-Website unter https://drink-rhea.info
- Perspektivisch native Anwendungen für Android und iOS
- Möglichst gemeinsame Codebasis für alle App-Plattformen

### 1.4 Aktueller Entwicklungsstand

Die Kommunikation zwischen dem XIAO ESP32-S3 und der RHEA-App funktioniert bereits.

Das Auslesen des MPR121 funktioniert grundsätzlich. Die bisherigen Versuche zeigen allerdings Schwankungen und teilweise unzuverlässige Sensorwerte.

Die Arbeitshypothese für die Auswertung der kapazitiven Sensorik lautet:

- Touched = Wasser befindet sich im Erfassungsbereich der Elektrode
- Released = Kein Wasser befindet sich im Erfassungsbereich der Elektrode

Diese Zuordnung muss experimentell validiert werden.

Der MMA8451 und der RGB-LED-Ring sind noch nicht vollständig in die Hardware integriert.

Die endgültige Sensoranordnung, die Auswertungsparameter, die Energieversorgung und verschiedene konstruktive Eigenschaften der Flasche sind noch nicht abschließend festgelegt.

---

## 2. Übergeordnete Zielsetzung

Untersuche, restrukturiere, optimiere und erweitere die vollständige bestehende Codebasis des RHEA-Projekts.

Berücksichtige dabei sämtliche im VS-Code-Workspace verfügbaren und zum Projekt gehörenden Komponenten:

- ESP32-S3-Firmware
- Web-App
- Website
- Gemeinsame Schnittstellen
- Gemeinsame Abhängigkeiten
- Gegebenenfalls bereits vorhandene Android- und iOS-Projekte

Die Ziele dieses Entwicklungsauftrags sind:

1. Analyse der bestehenden Softwarearchitektur
2. Bereinigung und Restrukturierung der Codebasis
3. Umsetzung etablierter Programmierkonventionen
4. Reduzierung unnötiger Komplexität und Redundanzen
5. Reduzierung des Speicher- und Ressourcenbedarfs
6. Zuverlässige Auswertung der kapazitiven Sensorik
7. Berechnung bzw. Schätzung der vorhandenen Wassermenge
8. Geführte Kalibrierung über die App
9. Experimentelle Validierung der Sensorik
10. Vorbereitung und Integration der Bewegungssensorik
11. Erkennung von Trinkvorgängen, Nachfüllungen und weiteren Ereignissen
12. Automatische und konfigurierbare LED-Steuerung
13. Erinnerungslogik
14. Erweiterung und Optimierung der BLE-Kommunikation
15. Persistente Speicherung und Synchronisierung relevanter Daten
16. Vorbereitung eines geeigneten Energiemanagements
17. Verbesserung der Testbarkeit und Diagnosemöglichkeiten
18. Vorbereitung einer plattformübergreifenden Softwarearchitektur
19. Dokumentation sämtlicher relevanter Änderungen

Die bereits funktionierenden Komponenten müssen erhalten bleiben.

Entwickle eine möglichst schlanke, modulare, wartbare, ressourcenschonende und erweiterbare Softwarearchitektur.

Vermeide eine vollständige Neuentwicklung, sofern sich die bestehende Codebasis sinnvoll restrukturieren lässt.

---

## 3. Bestandsaufnahme

Analysiere zunächst sämtliche relevanten Projektdateien und deren Zusammenhänge.

Ermittle insbesondere:

- Aktuelle Verzeichnis- und Dateistruktur
- Bestehende Softwarearchitektur
- Verantwortlichkeiten einzelner Dateien, Klassen und Funktionen
- PlatformIO-Konfiguration und Build-Umgebungen
- Verwendete Bibliotheken und deren Abhängigkeiten
- Boarddefinition und Flash-Partitionierung
- Vorhandene Pinbelegungen und I2C-Adressen
- Initialisierung und Auswertung des MPR121
- Aktuelle Sensorabtastrate
- Vorhandene Touch- und Release-Erkennung
- Vorhandene Signalverarbeitung
- Bestehende BLE-Services, Characteristics und UUIDs
- BLE-Nachrichtenformate
- Verarbeitung der empfangenen Daten innerhalb der App
- Bestehende App-Funktionen
- Vorhandene Datenmodelle und Speichermechanismen
- Vorhandene LED-Steuerung
- Bereits vorbereitete Hardwarekomponenten
- Vorhandene Test- und Diagnosefunktionen
- Deployment- und Build-Prozesse

Identifiziere außerdem:

- Redundante Implementierungen
- Übermäßig umfangreiche Dateien, Klassen und Funktionen
- Zu tiefe Verschachtelungen
- Unnötig komplexe Entscheidungslogiken
- Zirkuläre Abhängigkeiten
- Nicht verwendete Variablen, Funktionen und Klassen
- Nicht verwendete Bibliotheken
- Veraltete Implementierungen
- Doppelt gepflegte Konfigurationen
- Unnötige Datenkopien
- Übermäßige Speicherallokationen
- Unnötige oder wiederholte Berechnungen
- Unnötige Netzwerk- und BLE-Kommunikation
- Potenzielle Speicherlecks
- Nicht benötigte Projektdateien und Build-Artefakte
- Abweichungen von etablierten Programmierkonventionen

### 3.1 Quantitative Referenzmessung

Ermittle vor Beginn der Änderungen, soweit technisch möglich:

- Anzahl relevanter Quelldateien
- Anzahl der Codezeilen
- Größe der Quellcodebasis
- Größe des gesamten Projektverzeichnisses
- Anzahl direkter und transitiver Abhängigkeiten
- Größe der Abhängigkeiten
- Flash-Verbrauch der kompilierten Firmware
- Statisch belegter RAM der Firmware
- Laufzeit-RAM-Verbrauch, sofern messbar
- Größe der gebauten Web-App
- Größe der gebauten Website
- Vorhandene Laufzeit- und Performancekennzahlen

Führe vor der Restrukturierung einen Build der vorhandenen Projekte sowie vorhandene Tests durch.

Dokumentiere bereits bestehende Fehler und Build-Probleme getrennt von Fehlern, die möglicherweise durch die späteren Änderungen entstehen.

### 3.2 Versionsverwaltung

Überprüfe den Git-Status aller betroffenen Projekte.

- Erhalte sämtliche vorhandenen Benutzeränderungen.
- Überschreibe keine ungesicherten Änderungen.
- Führe keine destruktiven Git-Operationen durch.
- Verändere die bestehende Git-Historie nicht.
- Führe keine ungefragten Deployments oder Veröffentlichungen durch.
- Lösche keine Dateien außerhalb der betroffenen Projektverzeichnisse.

Erstelle anschließend eine kompakte Bestandsaufnahme und einen konkreten Implementierungsplan.

Setze die technisch eindeutig umsetzbaren Änderungen anschließend aktiv in den vorhandenen Projektdateien um.

---

## 4. Allgemeine Programmierkonventionen

Orientiere dich insbesondere an folgenden Prinzipien:

- Clean Code
- SOLID
- DRY (Don't Repeat Yourself)
- KISS (Keep It Simple, Stupid)
- YAGNI (You Aren't Gonna Need It)
- Separation of Concerns
- Single Responsibility Principle
- High Cohesion
- Low Coupling
- Principle of Least Surprise

Wende diese Prinzipien verhältnismäßig und unter Berücksichtigung der tatsächlichen Projektgröße an.

Vermeide Overengineering, unnötige Abstraktionsebenen und komplexe Entwurfsmuster, wenn eine einfache Implementierung ausreicht.

Objektorientierte Programmierung soll dort eingesetzt werden, wo sie einen tatsächlichen Mehrwert bietet.

Zustandslose Berechnungen und einfache Hilfsfunktionen können als eigenständige Funktionen umgesetzt werden.

### 4.1 Modularisierung

- Lagere umfangreiche Funktionen aus.
- Zerlege Funktionen mit mehreren Verantwortlichkeiten.
- Fasse funktional zusammengehörige Komponenten in geeigneten Modulen oder Klassen zusammen.
- Trenne Schnittstellendefinitionen von Implementierungen, sofern sinnvoll.
- Vermeide übermäßig große Klassen.
- Vermeide Klassen, die lediglich als Container für triviale Funktionen dienen.
- Fasse mehrfach verwendete Funktionen in gemeinsamen Modulen zusammen.
- Halte öffentliche Schnittstellen möglichst klein.
- Vermeide unnötige globale Variablen und global veränderbare Zustände.
- Definiere eindeutige Verantwortlichkeiten für die Verwaltung von Systemzuständen.
- Vermeide zirkuläre Abhängigkeiten.
- Vermeide unnötige Fragmentierung durch übermäßig viele kleine Dateien.

### 4.2 Reduzierung der Verschachtelung

Vermeide tiefe Verschachtelungen von:

- If-Else-Anweisungen
- Schleifen
- Bedingungen
- Callbacks
- Try-Catch-Blöcken
- Zustandsabfragen

Nutze stattdessen, sofern sinnvoll:

- Early Returns
- Guard Clauses
- Aussagekräftige Hilfsfunktionen
- Switch-Case-Strukturen
- Enums
- Zustandsmaschinen
- Lookup-Tabellen
- Asynchrone Funktionen mit async/await in JavaScript

Strebe eine maximale Verschachtelungstiefe von zwei bis drei Ebenen an, sofern dadurch die Lesbarkeit verbessert wird.

Vermeide künstliche Funktionsauslagerungen, die lediglich der Einhaltung dieser Grenze dienen.

### 4.3 Benennung und Formatierung

- Verwende eindeutige und aussagekräftige Bezeichnungen.
- Vereinheitliche die Benennung von Variablen, Klassen, Funktionen und Dateien.
- Orientiere dich an den Konventionen der jeweiligen Programmiersprache.
- Vermeide mehrdeutige Abkürzungen.
- Vereinheitliche Einrückungen und Formatierungen.
- Verwende explizite Einheiten in Variablennamen, sofern relevant.
- Ersetze Magic Numbers durch sinnvoll benannte Konstanten.
- Halte dich an bereits etablierte und sinnvolle Konventionen innerhalb der Projekte.

Beispiele:

- `volumeMl`
- `intervalMs`
- `angleDeg`
- `batteryVoltageMv`
- `sensorCount`
- `lastMeasurementTimestamp`

### 4.4 Fehlerbehandlung

- Implementiere konsistente und nachvollziehbare Fehlerzustände.
- Vermeide mehrfach implementierte Fehlerbehandlungen.
- Verhindere, dass Fehler einzelner optionaler Komponenten das gesamte System blockieren.
- Vermeide unkontrollierte Neustartschleifen.
- Prüfe externe Eingaben und empfangene BLE-Befehle.
- Erhalte vorhandene Sicherheits-, Plausibilitäts- und Fehlerprüfungen.
- Verhindere, dass Fehler unbemerkt ignoriert werden.

---

## 5. Zentralisierung von Konfigurationen und Datenmodellen

Führe mehrfach definierte Konstanten, Konfigurationsparameter und Datenmodelle zusammen.

Dies betrifft insbesondere:

- Pinbelegungen
- I2C-Adressen
- Hardwarekonfigurationen
- Sensoranzahl
- Sensorpositionen
- Flaschenvolumen
- Abtastraten
- Filterparameter
- Kalibrierparameter
- Grenzwerte
- Zeitintervalle
- BLE-UUIDs
- BLE-Nachrichtenformate
- LED-Farben und Effekte
- Hardware-Feature-Flags
- Benutzerdefinierte Einstellungen
- Fehlercodes
- Systemzustände
- Ereignistypen
- Datenversionen

Unterscheide zwischen:

1. Unveränderlichen Hardwarekonstanten
2. Build- und entwicklungsabhängigen Konfigurationen
3. Zur Laufzeit veränderbaren Einstellungen
4. Persistent gespeicherten Benutzerdaten
5. Experimentell zu bestimmenden Parametern

Vermeide eine einzige überdimensionierte Konfigurationsdatei. Ordne Parameter ihren jeweiligen Verantwortungsbereichen zu.

Stelle sicher, dass gemeinsame Schnittstellen zwischen Firmware und App konsistent bleiben.

Prüfe, ob sich BLE-Nachrichtenformate, Ereignistypen und Fehlercodes über eine gemeinsame maschinenlesbare Spezifikation verwalten lassen.

Erzeuge hierfür keine zusätzliche komplexe Infrastruktur, wenn eine einfache und dokumentierte Lösung ausreicht.

Erfinde keine physischen Eigenschaften, Pinbelegungen, Sensorpositionen oder endgültigen Grenzwerte.

Kennzeichne fehlende Informationen ausdrücklich als offene Konfigurationsparameter.

---

## 6. Restrukturierung der ESP32-Firmware

Überarbeite die PlatformIO-Projektstruktur entsprechend den Anforderungen eines modularen Embedded-Systems.

Eine mögliche Zielstruktur ist:

```text
firmware/
├── platformio.ini
├── include/
│   ├── config/
│   └── types/
├── src/
│   ├── main.cpp
│   ├── sensors/
│   ├── processing/
│   ├── calibration/
│   ├── events/
│   ├── communication/
│   ├── lighting/
│   ├── storage/
│   ├── system/
│   └── diagnostics/
├── lib/
└── test/
```

Diese Struktur dient als Orientierung. Passe sie an die tatsächlich vorhandenen Funktionen an.

Erzeuge keine leeren oder unnötigen Module.

### 6.1 Hauptprogramm

Reduziere `main.cpp` auf die zentralen Aufgaben:

- Initialisierung des Systems
- Initialisierung der benötigten Komponenten
- Koordination des Programmablaufs
- Aufruf der einzelnen Systemfunktionen

Die eigentliche Sensorverarbeitung, Geschäftslogik, BLE-Kommunikation und Hardwaresteuerung sollen in den dafür vorgesehenen Modulen liegen.

### 6.2 Funktionale Trennung

Trenne insbesondere folgende Verantwortlichkeiten:

- Hardwarezugriff
- Kapazitive Sensorerfassung
- Bewegungserfassung
- Signalfilterung
- Füllstandsberechnung
- Kalibrierung
- Ereigniserkennung
- Systemzustände
- Erinnerungslogik
- LED-Steuerung
- BLE-Kommunikation
- Persistente Speicherung
- Energiemanagement
- Fehlerbehandlung
- Diagnose und Logging

Mögliche Komponenten sind:

- `SensorManager`
- `CapacitiveSensor`
- `MotionSensor`
- `CalibrationManager`
- `VolumeEstimator`
- `BottleStateMachine`
- `DrinkingEventDetector`
- `ReminderManager`
- `LedController`
- `BleManager`
- `SettingsManager`
- `StorageManager`
- `PowerManager`
- `DiagnosticsManager`

Die Namen und die Anzahl der Komponenten sind Vorschläge.

Fasse eng zusammengehörige Verantwortlichkeiten zusammen, wenn eine weitere Trennung keinen tatsächlichen Mehrwert erzeugt.

Verwende Vererbung, Polymorphie und abstrakte Schnittstellen nur dort, wo diese sinnvoll sind, beispielsweise bei tatsächlich austauschbaren Hardwaretreibern oder der Sensorsimulation.

### 6.3 Aufteilung zwischen Firmware und App

Vermeide unnötig doppelte Implementierungen der Geschäftslogik.

Bevorzuge folgende grundsätzliche Verantwortungsverteilung:

**Firmware:**

- Sensorerfassung
- Signalverarbeitung
- Lage- und Bewegungserkennung
- Kalibrierungsmodell
- Füllstandsberechnung
- Ereigniserkennung
- Erinnerungslogik
- LED-Steuerung
- Lokale Speicherung notwendiger Einstellungen
- Zwischenspeicherung von Ereignissen
- Autonomer Betrieb ohne App-Verbindung

**App:**

- Benutzeroberfläche
- Benutzerinteraktion
- Konfiguration
- Steuerung des Kalibrierablaufs
- Langfristige Speicherung der Trinkhistorie
- Statistiken
- Trinkziele
- Gamification
- Diagnose und Visualisierung
- Datenexport

Prüfe diese Aufteilung anhand der vorhandenen Architektur und der verfügbaren Ressourcen.

Dokumentiere notwendige Abweichungen.

---

## 7. Auswertung des MPR121

Der MPR121 verfügt über zwölf kapazitive Sensoreingänge.

Unsere grundlegende Arbeitshypothese lautet:

- Touched = Wasser befindet sich im Erfassungsbereich der Elektrode
- Released = Kein Wasser befindet sich im Erfassungsbereich der Elektrode

Diese Zuordnung muss experimentell überprüft werden.

Erhalte die grundsätzlich funktionierende Sensorinitialisierung und überprüfe bestehende Einstellungen, bevor diese verändert werden.

### 7.1 Sensordaten erfassen

Erfasse für alle zwölf Kanäle:

- Binären Touch-Status
- Gefilterten Sensorwert
- Baseline-Wert
- Differenz zwischen Baseline und gefiltertem Wert
- Zeitstempel bzw. Messzeitpunkt
- Optional einen normierten Messwert auf Grundlage der Kalibrierung
- Sensorverfügbarkeit
- Messqualität

Ermögliche eine konfigurierbare Abtastrate.

Für erste Versuche kann ein Intervall von etwa 50 bis 100 ms verwendet werden, sofern dies mit der MPR121-Konfiguration vereinbar ist.

Die endgültige Rate soll anhand der Reaktionszeit, Messstabilität und des Energiebedarfs festgelegt werden.

Die Sensorabfrage darf die BLE-Kommunikation oder LED-Steuerung nicht blockieren.

Erfasse Messwerte möglichst konsistent und innerhalb eines nachvollziehbaren Messzyklus.

### 7.2 Signalfilterung

Implementiere eine geeignete Kombination aus:

- Zeitlicher Filterung der Messwerte
- Entprellung von Touch- und Release-Ereignissen
- Unterschiedlichen Ein- und Ausschaltschwellen (Hysterese)
- Erkennung kurzer Störimpulse
- Erkennung längerfristig instabiler Sensoren
- Plausibilitätsprüfung zwischen benachbarten Sensoren
- Erkennung unbrauchbarer Messwerte

Prüfe, welche Filterfunktionen bereits vom MPR121 selbst angeboten werden, bevor zusätzliche Softwarefilter implementiert werden.

Berücksichtige, dass sich die Baseline des MPR121 im Betrieb verändern kann.

Verhindere, dass eine automatische Baseline-Anpassung einen dauerhaft vorhandenen Wasserstand fälschlich als leeren Zustand interpretiert.

Berücksichtige insbesondere folgende potenzielle Störeinflüsse:

- Berührung der Flasche durch den Benutzer
- Hand in unmittelbarer Nähe der Elektroden
- Bewegungen der Flüssigkeit
- Feuchtigkeit auf der Flaschenaußenseite
- Kondenswasser
- Benachbarte Elektroden
- Änderungen der elektrischen Umgebung
- Änderungen der Leitungsführung
- Änderungen der Dockingverbindung
- Unterschiedliche Flüssigkeiten und Temperaturen

Implementiere keine unvalidierte vollständige Kompensation dieser Einflüsse. Bereite geeignete Diagnose- und Testmöglichkeiten vor.

### 7.3 Sensoranordnung

Erstelle eine konfigurierbare Zuordnung der zwölf Sensoren zu ihren Positionen an der Flasche.

Jede Elektrode soll folgende Eigenschaften erhalten können:

- Kanalnummer
- Vertikale Position
- Winkelposition am Flaschenumfang
- Abmessungen bzw. Erfassungsbereich
- Kalibrierparameter
- Aktivierungsstatus

Die tatsächlichen Elektrodenpositionen sind noch nicht endgültig festgelegt.

Die Logik muss verschiedene Sensoranordnungen unterstützen, ohne dass der gesamte Algorithmus umgeschrieben werden muss.

Berücksichtige, dass die Anzahl aktivierter Elektroden allein abhängig von der Sensoranordnung möglicherweise keine eindeutige Aussage über den Füllstand ermöglicht.

---

## 8. Berechnung der Wassermenge

Die Flasche besitzt ein nominelles Fassungsvermögen von 1.000 ml.

Entwickle zunächst einen robusten Füllstandsschätzer für die aufrechte und möglichst ruhige Flasche.

### 8.1 Messmodelle

Berücksichtige folgende Ansätze:

**A. Binäre Auswertung**

Berechnung anhand der aktivierten Elektroden und deren räumlicher Anordnung.

**B. Analoge Auswertung**

Auswertung der gefilterten kapazitiven Messwerte und ihrer Veränderung im Verhältnis zu einer kalibrierten Referenz.

**C. Kombiniertes Modell**

Kombination aus Touch-Zuständen, analogen Messwerten und Kalibrierdaten.

Implementiere die Verfahren so, dass sie während der experimentellen Entwicklung miteinander verglichen werden können.

Verwende gemeinsame Hilfsfunktionen und Datenstrukturen, um redundanten Code zu vermeiden.

Nach der experimentellen Validierung soll das geeignete Verfahren als primäres Auswertungsmodell verwendet werden können.

Nicht benötigte experimentelle Modelle sollen für Release-Builds deaktivierbar sein.

### 8.2 Volumenberechnung

Verwende keine pauschale Annahme, dass die Flüssigkeitshöhe linear mit dem Volumen zusammenhängt.

Die Flaschengeometrie kann sich über die Höhe verändern.

Bevorzuge eine empirisch kalibrierte Zuordnung zwischen Sensormessungen und bekannten Füllmengen.

Für Werte zwischen Kalibrierpunkten kann eine geeignete Interpolation verwendet werden, sofern das Messverhalten diese zulässt.

Berücksichtige:

- Minimalwert 0 ml
- Maximalwert 1.000 ml
- Messauflösung
- Messunsicherheit
- Plausibilitätsprüfung
- Zustände mit nicht eindeutig bestimmbarer Wassermenge
- Fehlende oder ungültige Kalibrierung
- Ausgefallene Sensorkanäle

Verhindere eine Scheingenauigkeit.

Wenn unterschiedliche Füllmengen dieselben oder nahezu identische Messwerte erzeugen, darf daraus keine scheinbar exakte Volumenbestimmung abgeleitet werden.

### 8.3 Messqualität

Stelle neben `volumeMl` einen Qualitätsstatus bereit, beispielsweise:

- `VALID`
- `ESTIMATED`
- `UNSTABLE`
- `UNKNOWN`
- `SENSOR_ERROR`
- `CALIBRATION_REQUIRED`

Ergänze bei Bedarf Informationen zur geschätzten Messunsicherheit.

Bei ungültigen Messungen darf der letzte gültige Füllstand für die Anzeige erhalten bleiben.

Dieser muss eindeutig als veraltet oder unsicher gekennzeichnet werden.

Eine ungültige oder fehlende Messung darf nicht als Füllstand von 0 ml interpretiert werden.

Unsichere Messwerte dürfen keine automatischen Trinkmengenbuchungen auslösen.

---

## 9. Kalibrierung über die RHEA-App

Entwickle eine geführte Kalibrierungsfunktion.

Die Kalibrierung soll die tatsächlichen Eigenschaften der Flasche, der Sensoranordnung und der Elektronik berücksichtigen.

### 9.1 Kalibrierablauf

Der Benutzer wird schrittweise durch die Kalibrierung geführt.

Beispiel:

1. Flasche vollständig entleeren.
2. Flasche aufrecht auf eine ebene Fläche stellen.
3. Flasche während der Messung möglichst nicht berühren.
4. In der App auf „0 ml bestätigen“ drücken.
5. Sensorwerte über mehrere Messzyklen erfassen.
6. Benutzer auffordern, insgesamt 200 ml Wasser einzufüllen.
7. In der App auf „200 ml bestätigen“ drücken.
8. Sensorwerte erfassen.
9. Schritte für 400, 600, 800 und 1.000 ml wiederholen.
10. Kalibrierdaten prüfen.
11. Kalibrierungsmodell erstellen.
12. Kalibrierung speichern.

Die Kalibrierpunkte müssen konfigurierbar sein.

Die App muss klar kommunizieren, ob die einzufüllende zusätzliche Wassermenge oder die gesamte vorhandene Füllmenge gemeint ist.

Ermögliche auch feinere Kalibrierintervalle für experimentelle Messreihen.

### 9.2 Messwerterfassung

Erfasse pro Kalibrierpunkt:

- Mehrere aufeinanderfolgende Messungen
- Touch-Zustände
- Gefilterte Sensorwerte
- Baseline-Werte
- Differenzwerte
- Mittelwerte oder Medianwerte
- Streuung der Messwerte
- Messqualität
- Lageinformationen, sofern verfügbar

Identifiziere Ausreißer und instabile Messwerte.

Eine Kalibrierung darf erst bestätigt werden, wenn die Messung ausreichend stabil ist.

Falls der MMA8451 nicht verfügbar ist, muss der Benutzer die korrekte Position der Flasche selbst sicherstellen.

### 9.3 Auswertung der Kalibrierung

Erstelle aus den Kalibrierdaten ein Modell zur Schätzung des Flüssigkeitsvolumens.

Prüfe insbesondere:

- Sind die einzelnen Kalibrierpunkte voneinander unterscheidbar?
- Sind die Messwerte reproduzierbar?
- Verhalten sich die Sensoren erwartungsgemäß?
- Existieren widersprüchliche Messwerte?
- Existieren fehlerhafte oder unbrauchbare Elektroden?
- Welche Füllstandsbereiche lassen sich zuverlässig unterscheiden?
- Welche Messauflösung ist tatsächlich erreichbar?

Wenn beispielsweise 400 ml und 600 ml nahezu identische Messwerte erzeugen, muss die Software auf die begrenzte Messauflösung hinweisen.

### 9.4 Kalibrierungsfunktionen

Ermögliche:

- Kalibrierung starten
- Kalibrierung fortsetzen
- Kalibrierung abbrechen
- Einzelnen Schritt wiederholen
- Kalibrierung überprüfen
- Kalibrierung speichern
- Kalibrierung zurücksetzen
- Vorhandene Kalibrierung laden
- Kalibrierstatus abfragen

Eine abgebrochene oder fehlerhafte Kalibrierung darf die letzte gültige Kalibrierung nicht überschreiben.

Trink- und Nachfüllereignisse sollen während der Kalibrierung nicht in die reguläre Trinkhistorie aufgenommen werden.

### 9.5 Speicherung der Kalibrierung

Speichere die aktiven Kalibrierparameter persistent im ESP32, beispielsweise über die vorhandene geeignete Flash-Speicherlösung.

Berücksichtige:

- Datenversion
- Integritätsprüfung
- Plausibilitätsprüfung
- Zugehörige Geräte-ID
- Sensoranordnung bzw. Hardwarekonfiguration
- Erkennung beschädigter oder inkompatibler Datensätze
- Sichere Übernahme neuer Kalibrierdaten

Die App soll den aktuellen Kalibrierstatus darstellen können.

---

## 10. Experimentelle Validierung der Sensorik

Die zuverlässige Ermittlung des Füllstands stellt derzeit eines der größten technischen Risiken des Projekts dar.

Daher muss die Auswertungslogik auf Grundlage tatsächlich erhobener Messdaten entwickelt und optimiert werden.

### 10.1 Diagnosemodus und Datenexport

Implementiere einen aktivierbaren Diagnosemodus zur Aufzeichnung und Visualisierung der Sensordaten.

Ermögliche den Export der Messwerte, beispielsweise als CSV-Datei.

Der Datensatz soll, soweit verfügbar, folgende Informationen enthalten:

- Messzeitpunkt
- Bekannte tatsächliche Wassermenge
- Geschätzte Wassermenge
- Touch-Status aller zwölf Elektroden
- Gefilterte Werte aller zwölf Elektroden
- Baseline-Werte aller zwölf Elektroden
- Differenzwerte aller zwölf Elektroden
- Bewegungsdaten
- Lageinformationen
- Messqualität
- Systemzustand
- Verwendete Kalibrierparameter bzw. Kalibrierungs-ID

Die Aufzeichnung soll vorzugsweise über die App erfolgen, um den begrenzten Speicher des ESP32 zu entlasten.

Falls die Übertragung umfangreicher Diagnosedaten Auswirkungen auf die Messung hat, muss dies berücksichtigt und dokumentiert werden.

### 10.2 Experimentelle Messreihen

Bereite die Software zur Durchführung folgender Messreihen vor:

- Schrittweise Befüllung der Flasche
- Schrittweise Entleerung der Flasche
- Wiederholte Messung identischer Füllstände
- Messung bei unterschiedlichen Flaschenlagen
- Messung während und nach Bewegungen
- Messung bei Berührung einzelner Flaschenbereiche
- Messung bei feuchter Flaschenaußenseite
- Messung über längere Zeit bei konstantem Füllstand
- Messung nach wiederholtem Aus- und Einbau des Elektronikmoduls
- Messung bei unterschiedlichen Sensoranordnungen
- Messung unter verschiedenen Energieversorgungsbedingungen

Berücksichtige, dass bestimmte Versuche erst nach Integration weiterer Hardware durchgeführt werden können.

### 10.3 Bewertung der Messdaten

Bereite eine nachvollziehbare Bewertung folgender Kennzahlen vor:

- Messabweichung in ml
- Mittlere absolute Abweichung
- Maximale Messabweichung
- Wiederholgenauigkeit
- Messauflösung
- Signalstabilität
- Signal-Rausch-Verhältnis, sofern sinnvoll bestimmbar
- Reaktionszeit
- Fehlerrate der Ereigniserkennung
- Drift über die Zeit
- Einfluss von Störgrößen

Trenne Kalibrierdaten von unabhängigen Validierungsdaten, damit die Messgenauigkeit nicht ausschließlich anhand bereits verwendeter Kalibrierpunkte beurteilt wird.

Verwende ausschließlich tatsächlich erhobene Messdaten zur abschließenden Bewertung.

Simulierte Messwerte dürfen zur Softwareprüfung verwendet werden, jedoch nicht als Nachweis der realen Messgenauigkeit.

Halte Auswertungsmodelle, Grenzwerte, Filterparameter und Wartezeiten bis zur experimentellen Validierung veränderbar.

---

## 11. Integration des MMA8451

Der MMA8451 ist derzeit noch nicht vollständig in die Hardware integriert.

Entwickle die Integration so, dass die Firmware bereits ohne diesen Sensor lauffähig bleibt.

### 11.1 Hardwareabstraktion

Implementiere eine eigenständige Komponente für die Bewegungssensorik.

Diese soll folgende Werte bereitstellen:

- Beschleunigung X
- Beschleunigung Y
- Beschleunigung Z
- Geschätzte Neigung
- Bewegungsintensität
- Bewegung erkannt
- Flasche vermutlich ruhig
- Sensor verfügbar
- Qualität der Lageschätzung

Implementiere den tatsächlichen MMA8451-Treiber über eine geeignete Bibliothek.

Nutze vorhandene Bibliotheken und Konfigurationen, sofern bereits integriert.

Biete zusätzlich einen Simulationsmodus an.

Falls der Sensor nicht erkannt wird, muss das System ohne Neustartschleife oder dauerhafte Blockierung weiterarbeiten.

### 11.2 Lageerkennung

Unterscheide mindestens folgende Zustände:

- `UPRIGHT`
- `TILTED`
- `HORIZONTAL`
- `INVERTED`
- `MOVING`
- `UNKNOWN`

Die Neigungsgrenzen und Bewegungsschwellen müssen konfigurierbar sein.

Berücksichtige die spätere Einbaurichtung des Sensors innerhalb des Elektronikmoduls.

Die Zuordnung der Sensorachsen zur Flaschengeometrie muss konfigurierbar sein.

Berücksichtige, dass:

- Ein Beschleunigungssensor bei ruhender Flasche eine Schätzung der Lage anhand der Schwerkraft ermöglicht.
- Dynamische Beschleunigungen die Lageschätzung verfälschen können.
- Eine vollständige absolute räumliche Orientierung mit einem Beschleunigungssensor allein nicht in jeder Achse bestimmbar ist.

### 11.3 Einfluss auf die Volumenmessung

Für die erste Entwicklungsstufe gilt:

- Ruhig und aufrecht: reguläre Volumenschätzung
- Leicht geneigt: nur bei vorhandenem validiertem Messmodell schätzen
- Stark geneigt: Messung als unsicher markieren
- Während Bewegung: letzten gültigen Füllstand halten
- Nach Abstellen: Stabilisierung abwarten und neu messen
- Bewegungssensor nicht verfügbar: Lage als unbekannt kennzeichnen

Ohne Bewegungssensor kann die Sensorik anhand zeitlich stabiler Messwerte eingeschränkt ausgewertet werden. Die aufrechte Lage darf dabei nicht automatisch als bestätigt gelten.

Bereite eine Schnittstelle für spätere lageabhängige Füllstandsmodelle vor.

Implementiere vorerst keine unvalidierte geometrische Volumenberechnung für beliebige Flaschenpositionen.

---

## 12. Erkennung von Trinkvorgängen, Nachfüllungen und Systemzuständen

Implementiere eine Zustandsmaschine zur Erkennung relevanter Ereignisse.

Mögliche Zustände:

- `IDLE`
- `MOVING`
- `POSSIBLE_DRINKING`
- `SETTLING`
- `MEASURING`
- `REFILLING`
- `CALIBRATING`
- `ERROR`

Passe die Zustandsmaschine an die tatsächlichen Anforderungen an.

Vermeide unnötig viele Zustände und redundant implementierte Entscheidungslogiken.

### 12.1 Trinkvorgang

Ein möglicher Trinkvorgang soll erkannt werden, wenn:

1. Ein gültiger Ausgangsfüllstand vorliegt.
2. Optional eine Bewegung oder Neigung erkannt wurde.
3. Die Flasche anschließend wieder einen stabilen Zustand erreicht.
4. Eine plausible Reduzierung des Füllstands festgestellt wird.

Berechnung:

`removedVolumeMl = volumeBeforeMl - volumeAfterMl`

Prüfe anschließend, ob die entnommene Wassermenge plausibel einem Trinkvorgang zugeordnet werden kann.

Nur positive und ausreichend zuverlässige Differenzen dürfen als Trinkmenge gespeichert werden.

Berücksichtige, dass eine Reduzierung der Wassermenge auch durch Ausschütten, Verschütten oder andere Entnahme entstehen kann.

Ein Beschleunigungssensor ermöglicht zusätzliche Informationen über den Bewegungsablauf, kann einen tatsächlichen Trinkvorgang jedoch nicht zweifelsfrei nachweisen.

Unterscheide deshalb zwischen sicher bestimmbarer Wasserentnahme und der daraus abgeleiteten Wahrscheinlichkeit eines Trinkvorgangs.

Verhindere doppelte Buchungen, insbesondere wenn Sensorwerte mehrfach zwischen benachbarten Zuständen wechseln.

Erstelle für jedes bestätigte Trinkereignis eine eindeutige Ereignis-ID.

### 12.2 Nachfüllung

Erkenne eine Nachfüllung anhand einer plausiblen Erhöhung der Wassermenge.

Berechnung:

`refilledVolumeMl = volumeAfterMl - volumeBeforeMl`

Eine Nachfüllung darf nicht als negative Trinkmenge verbucht werden.

Nachfüllungen und Trinkvorgänge müssen getrennt gespeichert und verarbeitet werden.

### 12.3 Weitere Ereignisse

Bereite eine konsistente Erkennung folgender Ereignisse vor:

- Flasche leer
- Flasche vollständig gefüllt
- Flasche bewegt
- Flasche abgestellt
- Möglicher Trinkvorgang
- Trinkvorgang erkannt
- Nachfüllung erkannt
- Unsichere Flüssigkeitsentnahme
- Kalibrierung gestartet
- Kalibrierung abgeschlossen
- Kalibrierung abgebrochen
- Kalibrierungsfehler
- Sensorfehler
- BLE-Verbindung hergestellt
- BLE-Verbindung getrennt
- Kritischer Akkustand, sofern messbar

Verwende zentral definierte Ereignistypen.

Vermeide mehrfach implementierte Zustandslogiken in Sensorverarbeitung, BLE-Kommunikation und LED-Steuerung.

### 12.4 Störungen und Sonderfälle

Berücksichtige insbesondere:

- Schwankende Elektroden
- Einzelne fehlerhafte Sensorkanäle
- Mehrere schnell aufeinanderfolgende Trinkvorgänge
- Kleine Wasserentnahmen unterhalb der Messauflösung
- Unvollständige Trinkvorgänge
- Nachfüllung während eines noch nicht abgeschlossenen Ereignisses
- Ausschütten oder vollständiges Entleeren der Flasche
- Stark geneigte Flasche
- Unterbrochene BLE-Verbindung
- Neustart während eines Ereignisses
- Berührung der Flasche ohne Wasserentnahme
- Instabile Messwerte nach einer Bewegung
- Fehlende Kalibrierung
- Beschädigte Kalibrierdaten
- Entferntes Elektronikmodul
- Fehlender Bewegungssensor
- Änderungen der Sensoranordnung

Berücksichtige, dass kleine Wasserentnahmen möglicherweise erst nach mehreren Trinkvorgängen als messbare Volumenänderung erkannt werden.

Vermeide sowohl den Verlust solcher erkennbaren kumulierten Änderungen als auch deren mehrfache Buchung.

Schwellenwerte und Wartezeiten müssen zentral konfigurierbar sein.

Wenn ein Ereignis nicht ausreichend zuverlässig erkannt werden kann, kennzeichne es als unsicher und vermeide eine automatische Buchung fragwürdiger Trinkmengen.

Bereite eine Möglichkeit zur manuellen Korrektur oder Bestätigung unsicherer Ereignisse über die App vor.

---

## 13. RGB-LED-Steuerung

Bereite die Steuerung eines adressierbaren WS2812-Rings mit voraussichtlich 24 LEDs vor.

Der Ring ist derzeit möglicherweise noch nicht angeschlossen.

Das System muss auch ohne physische LEDs funktionieren.

### 13.1 Ereignisbasierte Steuerung

Implementiere eine konfigurierbare LED-Logik für:

- Trinkerinnerung
- Trinkvorgang erkannt
- Trinkziel erreicht
- Nachfüllung erkannt
- Flasche leer
- Kalibrierung gestartet
- Kalibrierung abgeschlossen
- Kalibrierungsfehler
- Kritischer Akkustand, sofern zuverlässig messbar
- BLE-Verbindungsstatus, falls gewünscht
- Allgemeiner Systemfehler
- Manuell ausgelöste LED-Effekte

Trenne die Entscheidung über das Auslösen eines Lichtsignals von dessen eigentlicher technischer Darstellung.

Die LED-Komponente soll zentral entscheiden, welcher Effekt aktuell dargestellt wird.

### 13.2 Priorisierung

Mehrere Ereignisse können gleichzeitig auftreten.

Implementiere daher eine Prioritätssteuerung.

Beispielhafte Reihenfolge:

1. Kritische Systemzustände
2. Kalibrierung
3. Bestätigung erkannter Ereignisse
4. Trinkerinnerung
5. Dekorative Effekte

Die Prioritäten müssen anpassbar sein.

Definiere nachvollziehbar:

- Wann ein bestehender Effekt unterbrochen wird
- Wann ein Effekt verworfen wird
- Wann ein Effekt nachgeholt wird
- Wann ein Effekt beendet wird
- Wann eine Erinnerung erneut ausgelöst wird

Vermeide unkontrollierte oder unbegrenzt anwachsende Warteschlangen von LED-Ereignissen.

### 13.3 Steuerung und Konfiguration

Berücksichtige folgende Eigenschaften:

- Effektart
- Farbe
- Helligkeit
- Dauer
- Wiederholungen
- Aktiviert/Deaktiviert
- Ruhezeiten
- Individuelle Konfiguration über die App

LED-Effekte müssen nicht blockierend ausgeführt werden.

Dauerhafte Beleuchtung soll vermieden werden, sofern sie nicht ausdrücklich durch den Benutzer aktiviert wurde.

Berücksichtige den hohen potenziellen Energiebedarf des LED-Rings.

Implementiere eine konfigurierbare Helligkeitsbegrenzung und bereite eine Begrenzung des geschätzten LED-Stromverbrauchs vor.

Die endgültigen elektrischen Grenzwerte müssen anhand der tatsächlichen Energieversorgung und LED-Hardware festgelegt werden.

Die LED-Steuerung und Erinnerungsfunktion sollen unabhängig von einer aktiven BLE-Verbindung funktionieren, sofern die notwendigen Einstellungen vorhanden sind.

---

## 14. Erinnerungslogik

Erstelle eine eigenständige Logik zur Entscheidung, wann eine Trinkerinnerung ausgelöst wird.

Berücksichtige:

- Persönliches tägliches Trinkziel
- Bisher erfasste Trinkmenge
- Zeitpunkt des letzten bestätigten Trinkvorgangs
- Konfigurierbares Erinnerungsintervall
- Aktuelle Uhrzeit, sofern verfügbar
- Aktive Nutzungszeiten
- Ruhezeiten
- Bereits aktive LED-Erinnerungen
- Erreichtes Trinkziel
- Aktuellen Füllstand
- Verfügbarkeit einer gültigen Messung
- Vorübergehende Unterdrückung von Erinnerungen während Kalibrierung oder Bewegung

### 14.1 Zeitbasierte Strategie

Implementiere zunächst eine einfache zeitbasierte Erinnerungsstrategie.

Eine Erinnerung kann beispielsweise ausgelöst werden, wenn seit dem letzten ausreichend zuverlässigen Trinkereignis ein konfiguriertes Zeitintervall vergangen ist.

Verhindere:

- Mehrfach ausgelöste Erinnerungen innerhalb kurzer Zeit
- Unkontrolliert dauerhafte Beleuchtung
- Erinnerungen während definierter Ruhezeiten
- Unbeabsichtigte Erinnerungen während der Kalibrierung
- Falsche Zeitberechnungen nach Neustarts
- Fehler beim Tageswechsel

### 14.2 Dynamische Erinnerungsstrategie

Bereite eine spätere Erweiterung vor, bei der das Erinnerungsintervall anhand folgender Informationen dynamisch angepasst werden kann:

- Verbleibendes Trinkziel
- Verbleibende aktive Zeit des Tages
- Bisheriges Trinkverhalten
- Benutzerpräferenzen
- Reaktion auf vorherige Erinnerungen

Trinkziele und Erinnerungsintervalle sind benutzerdefinierte Einstellungen.

Implementiere keine pauschalen medizinischen Empfehlungen.

### 14.3 Autonomer Betrieb

Die grundlegende Erinnerungslogik soll möglichst unabhängig von der App funktionieren.

Speichere hierfür die notwendigen Einstellungen persistent im ESP32.

Falls keine zuverlässige Uhrzeit verfügbar ist, soll ein sinnvoller relativer Zeitmodus verwendet werden können.

Kennzeichne Funktionen, die ohne synchronisierte Uhrzeit nur eingeschränkt verfügbar sind.

---

## 15. BLE-Kommunikation und Systemintegration

Die vorhandene BLE-Kommunikation funktioniert bereits.

Diese Implementierung muss erhalten bleiben.

Untersuche zunächst:

- Bestehende BLE-Bibliothek
- Services
- Characteristics
- UUIDs
- Nachrichtenformate
- Datentypen
- Notifications und Indications
- Read- und Write-Eigenschaften
- Verbindungsmanagement
- Wiederverbindungslogik
- Vorhandene Fehlerbehandlung

Verändere bestehende Schnittstellen nur, wenn dies technisch erforderlich und nachvollziehbar ist.

### 15.1 Messdaten

Erweitere die Kommunikation bei Bedarf um:

- Geschätzte Wassermenge in ml
- Füllstand in Prozent
- Status der zwölf Elektroden
- Analoge Sensordaten für Diagnosezwecke
- Messqualität
- Kalibrierstatus
- Aktuellen Bewegungs- und Lagezustand
- Akkustand, sofern verfügbar
- Aktuellen Systemzustand

### 15.2 Ereignisdaten

Übertrage relevante Ereignisse, insbesondere:

- Trinkvorgang
- Erkannte Trinkmenge
- Nachfüllung
- Unsichere Wasserentnahme
- Trinkerinnerung
- Fehler
- Kalibrierung erfolgreich
- Kalibrierung fehlgeschlagen

Jedes relevante Ereignis soll eindeutig identifizierbar sein.

### 15.3 Konfiguration und Befehle

Ermögliche bei Bedarf die Übertragung folgender Konfigurationen und Befehle:

- Trinkziel
- Erinnerungsintervall
- Ruhezeiten
- LED-Einstellungen
- LED-Test
- Start und Steuerung der Kalibrierung
- Aktivierung und Deaktivierung des Diagnosemodus
- Abfrage von Systeminformationen
- Synchronisierung der Uhrzeit
- Abfrage gespeicherter Ereignisse

### 15.4 Kommunikationsprotokoll

Berücksichtige:

- Eindeutige Nachrichtenformate
- Eindeutige Datentypen
- Protokollversionierung
- Payload-Größen
- BLE-MTU
- Bestätigung kritischer Befehle
- Sequenznummern oder eindeutige Ereignis-IDs
- Vermeidung doppelter Ereignisse
- Wiederverbindung nach BLE-Abbruch
- Synchronisierung von Einstellungen
- Fehlerbehandlung bei ungültigen Befehlen
- Geeignete Zugriffskontrolle für schreibende und steuernde Befehle

Prüfe, welche Nachrichten zuverlässig bestätigt werden müssen und bei welchen eine gewöhnliche Notification ausreicht.

### 15.5 Ressourcenoptimierung

- Zentralisiere BLE-UUIDs und Nachrichtendefinitionen.
- Vermeide mehrfach implementierte Parser.
- Vermeide redundante Nachrichten.
- Vermeide unnötige String-Konvertierungen.
- Vermeide unnötige Datenkopien.
- Übertrage unveränderte Daten nicht unnötig erneut.
- Prüfe die Größe der übertragenen Daten.
- Zentralisiere die Verwaltung des Verbindungszustands.
- Prüfe die korrekte Freigabe nicht mehr benötigter Ressourcen.
- Trenne normale Betriebsdaten von optionalen Diagnosedaten.

Prüfe, ob sich umfangreiche Nachrichten durch effizientere Datenrepräsentationen verschlanken lassen.

Verwende kompaktere Nachrichtenformate nur, wenn der tatsächliche Nutzen die zusätzliche Implementierungs- und Wartungskomplexität rechtfertigt.

Die Kompatibilität zwischen App und Firmware muss gewährleistet bleiben.

---

## 16. Datenspeicherung und Synchronisierung

Die App übernimmt grundsätzlich die langfristige Speicherung des Trinkverlaufs und die Darstellung von Statistiken.

Das ESP32-Modul soll notwendige Einstellungen und Kalibrierdaten unabhängig von der App behalten.

### 16.1 Datenverantwortlichkeiten

Entwickle eine klare Trennung zwischen:

- Messdaten
- Berechneten Zuständen
- Ereignissen
- Kalibrierdaten
- Benutzerkonfiguration
- Systemkonfiguration
- Langfristiger Trinkhistorie
- Diagnosedaten
- Gamification-Daten

Vermeide unnötig doppelt gespeicherte Daten.

Lege fest, welche Komponente für welchen Datensatz die maßgebliche Datenquelle darstellt.

### 16.2 Speicherung auf dem ESP32

Speichere bei Bedarf:

- Aktive Kalibrierung
- Hardwarekonfiguration
- Benutzereinstellungen
- Erinnerungsparameter
- LED-Konfiguration
- Eindeutige Geräte-ID
- Noch nicht synchronisierte Ereignisse
- Notwendige Systeminformationen

Verwende eine geeignete persistente Speicherlösung.

Vermeide unnötig häufige Flash-Schreibvorgänge.

Begrenze die Größe lokaler Ereignispuffer.

Definiere nachvollziehbar, wie bei einem vollständig belegten Puffer verfahren wird.

Verhindere unbemerkten Datenverlust.

### 16.3 Speicherung in der App

Speichere bei Bedarf:

- Trinkhistorie
- Nachfüllhistorie
- Zeitstempel
- Trinkziele
- Tagesstatistiken
- Benutzerpräferenzen
- Geräteinformationen
- Gamification-Daten

Nutze die vorhandenen Speichermechanismen, sofern diese geeignet sind.

Erhalte bestehende Nutzerdaten und Datenstrukturen.

Falls Änderungen an persistent gespeicherten Daten erforderlich sind, implementiere eine nachvollziehbare Datenmigration.

Eine Neukalibrierung oder ein App-Update darf nicht versehentlich die gesamte Trinkhistorie löschen.

### 16.4 Synchronisierung

Trinkereignisse müssen bei Verbindungsunterbrechungen zwischengespeichert und nach einer erneuten Verbindung synchronisiert werden können, soweit dies technisch und speicherseitig sinnvoll ist.

Berücksichtige:

- Eindeutige Ereignis-IDs
- Bestätigung erfolgreich synchronisierter Ereignisse
- Wiederholte Übertragung nicht bestätigter Ereignisse
- Vermeidung doppelter Buchungen
- Neustart der Firmware
- Neustart der App
- Unterbrochene Synchronisierung
- Abweichende Einstellungen zwischen App und Firmware
- Begrenzte Speicherkapazität
- Fehlende oder unsichere Zeitstempel

Definiere eine eindeutige Konfliktlösungsstrategie für Einstellungen und Ereignisse.

### 16.5 Zeitverwaltung

Prüfe, wie die App eine zuverlässige Uhrzeit mit dem ESP32 synchronisieren kann.

Berücksichtige:

- Zeitstempel von Trinkereignissen
- Tageswechsel
- Zeitzonen
- Sommer- und Winterzeit
- Neustarts des ESP32
- Zeiträume ohne BLE-Verbindung
- Relative Zeitmessung
- Überlauf von Zeitgebern
- Fehlende Echtzeituhr

Falls ein Ereignis keinem zuverlässigen absoluten Zeitpunkt zugeordnet werden kann, kennzeichne diesen Zustand eindeutig.

Verwende keine erfundenen Zeitstempel.

### 16.6 Geräteverwaltung

Bereite eindeutige und möglichst dauerhaft stabile Geräte-IDs vor.

Ordne Kalibrierdaten, Einstellungen und Trinkereignisse dem jeweiligen Gerät zu.

Berücksichtige die perspektivische Verwaltung mehrerer RHEA-Flaschen innerhalb einer App.

Eine vollständige Mehrgeräteverwaltung ist derzeit nicht zwingend erforderlich.

---

## 17. Modularität und Dockingstation

Berücksichtige das abnehmbare Elektronikmodul und die Dockingverbindung zur Sensorik.

Die Software muss mit möglichen Unterbrechungen oder Veränderungen der Sensorverbindungen umgehen können.

### 17.1 Erkennung und Plausibilitätsprüfung

Bereite folgende Funktionen vor:

- Prüfung der Sensorverfügbarkeit
- Erkennung auffälliger Änderungen mehrerer Sensorkanäle
- Erkennung offensichtlich unplausibler Messzustände
- Automatische Sensorprüfung nach dem Einsetzen des Elektronikmoduls
- Prüfung der vorhandenen Kalibrierung
- Aufforderung zur erneuten Kalibrierung bei veränderten Messbedingungen

Berücksichtige, dass eine zuverlässige Erkennung des mechanischen Ein- oder Ausbaus möglicherweise zusätzliche Hardware erfordert.

Unterscheide eindeutig zwischen tatsächlich erkanntem Modulwechsel und lediglich vermuteten Veränderungen der Sensorverbindung.

### 17.2 Verhalten bei unterbrochener Verbindung

Wenn die Sensorverbindung unterbrochen oder offensichtlich unbrauchbar ist:

- Keine automatische Buchung einer Trinkmenge
- Keine Interpretation des Zustands als vollständig leere Flasche
- Letzten gültigen Füllstand entsprechend kennzeichnen
- Kalibrierdaten erhalten
- Fehlerzustand an die App übertragen
- Nach Wiederherstellung der Verbindung Stabilisierung abwarten
- Neue Referenzmessung durchführen

Berücksichtige, dass sich durch das wiederholte Einsetzen des Elektronikmoduls parasitäre Kapazitäten oder andere elektrische Messbedingungen verändern können.

Ob eine vollständige Neukalibrierung nach jedem Einsetzen erforderlich ist, muss experimentell überprüft werden.

---

## 18. Energieverwaltung

Entwickle ein möglichst ressourcenschonendes Energiemanagement.

Berücksichtige:

- Energiebedarf des ESP32
- Energiebedarf des MPR121
- Energiebedarf des MMA8451
- Energiebedarf des RGB-LED-Rings
- Energiebedarf der BLE-Kommunikation
- Unterschiedliche Betriebszustände
- Wiederaufladbare Lithium-Ionen-Energieversorgung

### 18.1 Betriebszustände

Prüfe die Eignung folgender Zustände:

- Aktiver Messbetrieb
- Normalbetrieb
- Ruhemodus
- Diagnosemodus
- Kalibrierungsmodus
- Energiesparmodus
- Light Sleep
- Deep Sleep

Verwende nur Betriebszustände, die einen tatsächlichen Mehrwert bieten.

Berücksichtige insbesondere, dass durch einen Schlafmodus die kontinuierliche Sensorerfassung und BLE-Kommunikation eingeschränkt werden können.

### 18.2 Dynamische Ressourcenanpassung

Bereite Möglichkeiten zur dynamischen Anpassung folgender Parameter vor:

- Sensorabtastrate
- BLE-Übertragungsrate
- Diagnoseumfang
- LED-Helligkeit
- Dauer der LED-Effekte
- Häufigkeit von Hintergrundberechnungen

Stelle sicher, dass notwendige Sensorinformationen und relevante Trinkereignisse durch Energiesparmaßnahmen nicht unkontrolliert verloren gehen.

Prüfe mögliche interruptbasierte Aufweckmechanismen, sofern die tatsächliche Hardware dies unterstützt.

### 18.3 Akkustandsüberwachung

Bereite eine Akkustandsüberwachung vor, sofern die vorhandene Hardware eine zuverlässige Messung ermöglicht.

Berücksichtige:

- Akkuspannung
- Geschätzten Ladezustand
- Kritischen Akkustand
- Möglichen Ladevorgang
- Betrieb während des Ladevorgangs
- Abschaltverhalten bei niedriger Spannung

Erfinde keine ADC-Pinbelegungen, Spannungsteiler, Ladestatussignale oder Ladezustandskennlinien.

Kennzeichne Funktionen, die zusätzliche Hardwareinformationen oder Messschaltungen benötigen.

Implementiere keine hardwareseitig ungesicherten Annahmen zur Ladeelektronik.

Die Firmware darf vorhandene Schutzschaltungen des Akkus oder der Ladeelektronik nicht umgehen.

### 18.4 Priorisierung

Die Optimierung des Energieverbrauchs darf die Messzuverlässigkeit und Systemstabilität nicht wesentlich verschlechtern.

Komplexere Schlaf- und Energiesparstrategien sollen erst nach der grundlegenden Validierung der Sensorik abschließend festgelegt werden.

---

## 19. Speicher- und Ressourcenoptimierung der ESP32-Firmware

Unterscheide konsequent zwischen:

- Speicherbedarf des Projektverzeichnisses
- Flash-Verbrauch der kompilierten Firmware
- Statisch belegtem RAM
- Dynamisch belegtem RAM
- Stack-Verbrauch
- Persistent belegtem Datenspeicher
- Rechenzeit
- Energieverbrauch

Eine Reduzierung der Anzahl der Codezeilen oder Dateien führt nicht zwangsläufig zu einer Reduzierung des tatsächlichen Ressourcenverbrauchs.

### 19.1 RAM-Optimierung

Überprüfe und optimiere:

- Dynamische Speicherallokationen
- Heap-Fragmentierung
- Unnötige Objektkopien
- Doppelt gespeicherte Sensordaten
- Überdimensionierte Arrays und Puffer
- Unbegrenzte Datenstrukturen
- Unnötige String-Operationen
- Speicherbedarf der BLE-Kommunikation
- Speicherbedarf optionaler Diagnosefunktionen
- Stack-Auslastung
- Speicherbedarf dauerhaft existierender Objekte

Verwende, sofern sinnvoll:

- Fest dimensionierte Arrays bei bekannter Elementanzahl
- Geeignete Datentypen entsprechend dem erforderlichen Wertebereich
- `const` und `constexpr`
- Übergabe größerer Objekte per konstanter Referenz
- Begrenzte Ringpuffer
- Bitmasken für binäre Sensorzustände
- Wiederverwendbare Kommunikationspuffer
- Speicherarme Datenrepräsentationen

Prüfe insbesondere, ob sich die zwölf binären Touch-Zustände des MPR121 effizient in einer 16-Bit-Bitmaske darstellen lassen.

Verwende kleinere Datentypen nur, wenn dadurch keine Überläufe, Genauigkeitsverluste oder unerwünschten Typkonvertierungen entstehen.

Verlagere Speicherallokationen nicht pauschal vom Heap auf den Stack.

Berücksichtige die tatsächlichen Speichergrenzen und Speicherbereiche des verwendeten Boards.

### 19.2 Flash-Optimierung

- Entferne nachweislich nicht verwendeten Code.
- Entferne nicht benötigte Bibliotheken.
- Überprüfe Bibliotheken mit redundanten Funktionen.
- Vermeide unnötig umfangreiche Frameworks.
- Überprüfe umfangreiche Debug-Ausgaben.
- Überprüfe statische Zeichenketten.
- Nutze geeignete Compiler- und Linkeroptimierungen.
- Prüfe die bestehende Optimierungsstufe.
- Prüfe gegebenenfalls die Eignung von `-Os` und LTO.
- Analysiere bei Bedarf die Linker-Map-Datei und die Größe einzelner Symbole.
- Trenne Entwicklungs- und Release-Konfigurationen.

Verändere die bestehende Flash-Partitionierung, Bootloader-Konfiguration oder Boarddefinition nicht ohne zwingenden technischen Grund.

Ändere Compiler- und Linkeroptionen nur nach Überprüfung ihrer Kompatibilität mit dem bestehenden ESP32-Framework.

### 19.3 Optionale Komponenten

Berücksichtige unterschiedliche Entwicklungs- und Ausstattungsstände folgender Komponenten:

- MMA8451
- RGB-LED-Ring
- Sensorsimulation
- Diagnosefunktionen
- Experimentelle Auswertungsmodelle
- Erweiterte Energieverwaltung
- Zukünftige Produktfunktionen

Ermögliche das gezielte Aktivieren und Deaktivieren optionaler Komponenten über geeignete Build-Konfigurationen oder Feature-Flags.

Nicht benötigte Komponenten sollen bei deaktiviertem Feature nach Möglichkeit nicht in die Firmware kompiliert werden.

Die entsprechenden Implementierungen müssen für die weitere Entwicklung im Quellcode erhalten bleiben.

Vermeide eine übermäßig große Anzahl unterschiedlicher Build-Konfigurationen.

### 19.4 Laufzeitoptimierung

- Vermeide unnötige Berechnungen innerhalb der Hauptschleife.
- Vermeide wiederholte Berechnungen unveränderlicher Werte.
- Vermeide blockierende Wartezeiten.
- Verwende zeitgesteuerte und ereignisbasierte Abläufe.
- Vermeide übermäßig häufige Sensorabfragen.
- Vermeide redundante BLE-Nachrichten.
- Vermeide unnötige Flash-Schreibvorgänge.
- Verhindere Speicherlecks.
- Prüfe auf Race Conditions und konkurrierende Speicherzugriffe.
- Berücksichtige mögliche Überläufe von Zeitgebern und Zählern.

Verändere Messintervalle, Filterparameter und Auswertungsalgorithmen nicht unkontrolliert.

Die Zuverlässigkeit der Messung darf durch Optimierungen nicht verschlechtert werden.

---

## 20. Restrukturierung der Web-App und Website

Untersuche die vorhandene HTML-, CSS- und JavaScript-Codebasis.

Trenne Darstellung, Geschäftslogik, Datenhaltung und Kommunikation voneinander.

Eine mögliche Zielstruktur ist:

```text
web/
├── app/
│   └── src/
│       ├── components/
│       ├── services/
│       ├── models/
│       ├── state/
│       ├── config/
│       └── utils/
├── website/
└── shared/
    ├── assets/
    ├── styles/
    └── utils/
```

Die Struktur dient als Orientierung.

Passe sie an die bestehende Architektur, die verwendete Toolchain und die Deployment-Prozesse an.

Erzwinge keine Zusammenführung bislang eigenständiger Projekte oder Git-Repositories.

### 20.1 JavaScript

- Lagere umfangreiche JavaScript-Blöcke aus HTML-Dateien aus.
- Verwende modulare JavaScript-Dateien und geeignete ES-Module.
- Trenne UI-Logik von Geschäftslogik.
- Trenne BLE-Kommunikation von der Benutzeroberfläche.
- Zentralisiere die Verwaltung von Anwendungszuständen.
- Vermeide redundant gepflegte Zustände.
- Vermeide redundante Event-Listener.
- Entferne nicht mehr benötigte Event-Listener und Timer.
- Vermeide Memory Leaks.
- Reduziere unnötige DOM-Zugriffe.
- Vermeide unnötige Aktualisierungen der Benutzeroberfläche.
- Vermeide mehrfaches Laden und Speichern identischer Daten.
- Nutze gemeinsame Hilfsfunktionen.
- Entferne nachweislich nicht verwendeten JavaScript-Code.
- Verwende asynchrone Abläufe mit nachvollziehbarer Fehlerbehandlung.

### 20.2 HTML und CSS

- Reduziere redundante HTML-Strukturen.
- Verwende wiederverwendbare Komponenten, sofern sinnvoll.
- Verwende semantisch korrektes HTML.
- Lagere umfangreiche Inline-Styles in geeignete CSS-Dateien aus.
- Führe redundante CSS-Regeln zusammen.
- Entferne nachweislich nicht verwendete CSS-Regeln.
- Zentralisiere Farben, Abstände und weitere Designparameter über CSS Custom Properties.
- Vermeide übermäßig komplexe CSS-Selektoren.
- Reduziere unnötige ressourcenintensive Effekte.

Berücksichtige dynamisch erzeugte HTML-Elemente und CSS-Klassen bei der Ermittlung vermeintlich ungenutzter Definitionen.

Das bestehende visuelle Design, die Bedienbarkeit, vorhandene Animationen mit funktionalem oder gestalterischem Mehrwert und das responsive Verhalten sollen erhalten bleiben.

Nimm kein grundlegendes Redesign vor.

### 20.3 Bibliotheken und Abhängigkeiten

- Identifiziere ungenutzte Bibliotheken.
- Identifiziere Bibliotheken mit überschneidendem Funktionsumfang.
- Prüfe, ob einfache Funktionen mit nativen Browser-APIs umgesetzt werden können.
- Entferne nachweislich nicht benötigte Abhängigkeiten.
- Vermeide neue Frameworks ohne zwingenden Grund.
- Prüfe transitive Abhängigkeiten und deren Auswirkungen auf die Build-Größe.
- Unterscheide zwischen Entwicklungs- und Produktionsabhängigkeiten.

Migriere das bestehende Projekt nicht ohne technischen Grund zu React, Angular, Vue oder anderen umfangreichen Frameworks.

### 20.4 Optimierung der ausgelieferten Anwendungen

Prüfe folgende Möglichkeiten:

- Minifizierung von JavaScript und CSS
- Komprimierung von Assets
- Entfernung ungenutzten Codes beim Build
- Tree Shaking, sofern vom Build-System unterstützt
- Optimierung von Bildern
- Reduzierung unnötiger Schriftdateien
- Verzögerte Initialisierung nicht unmittelbar benötigter Komponenten
- Reduzierung übertragener Datenmengen
- Optimierung des Cache-Verhaltens
- Vermeidung doppelt ausgelieferter Assets

Halte den eigentlichen Quellcode weiterhin lesbar.

Minifizierte Dateien sollen ausschließlich als generierte Build-Artefakte entstehen.

Erhalte vorhandene gestalterisch relevante Assets und deren notwendige Qualität.

### 20.5 Integration der neuen App-Funktionen

Integriere die neu entwickelten Funktionen in die vorhandene App-Struktur.

Berücksichtige:

- Anzeige des aktuellen Füllstands
- Anzeige der Messqualität
- Anzeige veralteter oder unsicherer Messwerte
- Anzeige der täglichen Trinkmenge
- Anzeige und Konfiguration des Trinkziels
- Geführte Kalibrierung
- Kalibrierstatus
- Trink- und Nachfüllhistorie
- Erinnerungsintervalle
- LED-Einstellungen
- Geräteverbindungsstatus
- Diagnosemodus
- Visualisierung der Sensorwerte
- Export experimenteller Messdaten
- Manuelle Korrektur unsicherer Ereignisse

Verwende vorhandene UI-Komponenten und Designkonventionen.

Die neuen Funktionen sollen sich konsistent in die bestehende Benutzeroberfläche integrieren.

### 20.6 Statistiken und Gamification

Nutze vorhandene Statistiken und Gamification-Elemente weiter.

Stelle sicher, dass diese auf konsistenten und ausreichend zuverlässigen Trinkereignissen basieren.

Verhindere:

- Doppelte Fortschrittsbuchungen
- Unbeabsichtigte Belohnungen während der Kalibrierung
- Belohnungen durch reine Nachfüllvorgänge
- Belohnungen durch ungültige Sensorwerte
- Falsche Tagesstatistiken bei Synchronisierungsproblemen

Erhalte bestehende Fortschritte, Statistiken und Benutzerdaten.

Erfinde keine umfangreichen neuen Gamification-Systeme, sofern diese nicht bereits Bestandteil der Projektanforderungen sind.

---

## 21. Gemeinsame Codebasis und plattformübergreifende Entwicklung

Die RHEA-App soll perspektivisch für folgende Plattformen verfügbar sein:

- Web
- Android
- iOS

Ziel ist eine möglichst gemeinsame Codebasis, sodass Änderungen an zentralen Funktionen und der Benutzeroberfläche möglichst einheitlich auf allen Plattformen übernommen werden können.

### 21.1 Plattformunabhängige Komponenten

Halte folgende Komponenten möglichst plattformunabhängig:

- Geschäftslogik
- Datenmodelle
- Zustandsverwaltung
- Statistiken
- Gamification
- Kalibrierablauf
- Benutzeroberfläche
- Gemeinsame Assets
- Konfigurationslogik

Vermeide mehrfach implementierte Geschäftslogik für unterschiedliche Plattformen.

### 21.2 Plattformspezifische Komponenten

Kapsle plattformspezifische Zugriffe in geeigneten Schnittstellen:

- Bluetooth Low Energy
- Lokale Datenspeicherung
- Dateisystemzugriff
- Datenexport
- Berechtigungen
- Benachrichtigungen
- Hintergrundbetrieb
- App-Lebenszyklus

Berücksichtige, dass Browser, Android und iOS unterschiedliche Einschränkungen und Berechtigungsmodelle besitzen.

Gehe insbesondere nicht davon aus, dass die vorhandene Web-Bluetooth-Implementierung unverändert auf allen Plattformen funktioniert.

### 21.3 Integration

Nutze bereits vorhandene plattformübergreifende Technologien weiter.

Erzeuge keine zusätzlichen nativen Projekte, sofern diese noch nicht Bestandteil des aktuellen Projekts sind und für den aktuellen Entwicklungsauftrag nicht benötigt werden.

Bereite die gemeinsame Architektur so vor, dass native Plattformanbindungen später mit möglichst geringem Änderungsaufwand integriert werden können.

Erhalte die eigenständige Funktion und das Deployment der Website und Web-App.

---

## 22. Debugging, Diagnose und Simulation

Da sich RHEA in der Prototypenphase befindet, sind detaillierte Diagnosemöglichkeiten besonders wichtig.

### 22.1 Diagnosemodus

Implementiere einen aktivierbaren Debug- und Diagnosemodus.

Dieser soll folgende Informationen bereitstellen:

- Aktuelle Sensorwerte aller zwölf Kanäle
- Touch-Status
- Baseline-Werte
- Differenzwerte
- Filterzustände
- Verwendete Kalibrierparameter
- Berechnete Wassermenge
- Messqualität
- Lage- und Bewegungszustand
- Erkannter Systemzustand
- Letztes Trink- oder Nachfüllereignis
- Begründung der Ereigniserkennung
- Entscheidung über LED-Ausgaben
- BLE-Verbindungsstatus
- Synchronisierungsstatus
- Verwendete Build-Konfiguration
- Verfügbarkeit optionaler Hardware
- RAM- und Heap-Informationen, sofern verfügbar
- Akkustand, sofern zuverlässig messbar

Biete nach Möglichkeit:

- Strukturierte serielle Ausgabe
- Optionalen Diagnosekanal über BLE
- Visualisierung in der App
- Export als CSV-Datei
- Geeignete Logging-Level

Berücksichtige, dass die serielle Verbindung in bisherigen Entwicklungsphasen nicht immer zuverlässig verfügbar war.

Die wesentliche Sensor- und Systemdiagnose soll daher bei Bedarf auch über BLE möglich sein.

### 22.2 Logging

Unterscheide beispielsweise zwischen:

- `ERROR`
- `WARN`
- `INFO`
- `DEBUG`
- `TRACE`

Vermeide unnötig umfangreiche Debug-Ausgaben im regulären Betrieb.

Diagnosefunktionen sollen bei Bedarf deaktivierbar sein.

Deaktivierte Debug-Funktionen sollen in Release-Builds nach Möglichkeit keinen unnötigen Flash- oder RAM-Verbrauch verursachen.

### 22.3 Simulation

Erstelle eine Möglichkeit, Sensordaten und Systemereignisse zu simulieren.

Die Auswertungslogik muss auch ohne vollständig angeschlossene Hardware testbar sein.

Simuliere mindestens:

- Kapazitive Sensorwerte
- Touch- und Release-Ereignisse
- Baseline-Änderungen
- Bewegungsdaten
- Lagezustände
- BLE-Verbindungsabbrüche
- Trinkvorgänge
- Nachfüllungen
- Fehlerzustände
- LED-Ereignisse

Die Simulation soll dieselben Schnittstellen und Auswertungsfunktionen verwenden wie der reale Hardwarebetrieb.

Vermeide eine separate, vollständig redundante Simulationsimplementierung der Geschäftslogik.

Simulierte Ereignisse dürfen nicht unbeabsichtigt in die tatsächliche Trinkhistorie oder Gamification einfließen.

---

## 23. Testbarkeit und Validierung

Trenne möglichst hardwareunabhängige Geschäftslogik von Hardwarezugriffen, damit geeignete Unit-Tests ohne angeschlossene Hardware durchgeführt werden können.

Nutze vorhandene Testframeworks weiter, sofern diese geeignet sind.

Vermeide die Einführung umfangreicher Testinfrastruktur ohne tatsächlichen Nutzen.

### 23.1 Funktionale Testfälle

Decke mindestens folgende Fälle ab:

1. Flasche vollständig leer
2. Flasche zu 200 ml gefüllt
3. Flasche vollständig gefüllt
4. Normaler Trinkvorgang
5. Nachfüllung
6. Störimpuls auf einer einzelnen Elektrode
7. Stark schwankende Sensorwerte
8. Flasche wird gekippt
9. Flasche wird geschüttelt
10. Mehrere Trinkvorgänge hintereinander
11. Kleine Wasserentnahmen unterhalb der Messauflösung
12. Berührung ohne Wasserentnahme
13. Ausschütten der Flasche
14. BLE-Verbindungsabbruch
15. Wiederverbindung nach BLE-Abbruch
16. Synchronisierung mehrerer gespeicherter Ereignisse
17. Mehrfach empfangene Ereignis-ID
18. Neustart mit gespeicherten Kalibrierdaten
19. Fehlende Kalibrierung
20. Beschädigte Kalibrierdaten
21. Nicht unterscheidbare Kalibrierpunkte
22. Abgebrochene Kalibrierung
23. Fehlender MMA8451
24. Fehlender LED-Ring
25. Unterbrochene Sensorverbindung
26. Erneutes Einsetzen des Elektronikmoduls
27. Kritischer Akkustand, sofern messbar
28. Gleichzeitig auftretende LED-Ereignisse
29. Erreichtes Trinkziel
30. Trinkerinnerung während definierter Ruhezeiten
31. Tageswechsel
32. Fehlende Zeitsynchronisierung
33. Neustart während eines Ereignisses
34. Vollständig belegter Ereignispuffer
35. Ungültiger BLE-Befehl

### 23.2 Regressionstests

Stelle sicher, dass bestehende Funktionen durch das Refactoring und die Erweiterungen nicht unbeabsichtigt beeinträchtigt werden.

Dies betrifft insbesondere:

- MPR121-Sensorerfassung
- Bestehende BLE-Verbindung
- Datenübertragung
- Wiederverbindungslogik
- Vorhandene App-Funktionen
- Website und App-Oberfläche
- Vorhandene Einstellungen
- Persistente Daten
- Deployment
- Build-Prozesse

### 23.3 Teststatus

Unterscheide konsequent zwischen:

- Implementiert und praktisch an der Hardware getestet
- Implementiert und automatisiert getestet
- Implementiert und simuliert
- Implementiert und erfolgreich kompiliert
- Vorbereitet, aber noch nicht hardwareseitig getestet
- Noch nicht implementiert
- Aufgrund fehlender Informationen derzeit nicht umsetzbar

Eine erfolgreiche Kompilierung darf nicht als Nachweis einer erfolgreichen Hardwarefunktion gewertet werden.

Behaupte keine erfolgreiche Messung, BLE-Kommunikation oder Hardwareintegration, solange diese nicht tatsächlich überprüft wurde.

---

## 24. Bereinigung der Projektdateien

Untersuche sämtliche Projektverzeichnisse auf:

- Alte und ungenutzte Implementierungen
- Temporäre Dateien
- Redundante Assets
- Doppelt vorhandene Bibliotheken
- Veraltete Build-Artefakte
- Nicht benötigte Beispieldateien
- Nicht benötigte Testartefakte
- Unnötige Logdateien
- Automatisch generierte Dateien
- Veraltete Konfigurationen

Überprüfe und aktualisiere die `.gitignore`-Dateien.

Generierbare Build-Dateien, lokale Caches und heruntergeladene Abhängigkeiten sollen grundsätzlich nicht unnötig im Git-Repository versioniert werden.

Betrachte bei der Bewertung der Projektgröße insbesondere folgende Verzeichnisse separat:

- `.pio`
- `node_modules`
- `.git`
- `dist`
- `build`

Das Löschen erneut generierbarer Dateien stellt keine dauerhafte Softwareoptimierung dar und muss entsprechend gesondert ausgewiesen werden.

Entferne keine benötigten:

- Quelldateien
- Konfigurationsdateien
- Lockfiles
- Testfälle
- Kalibrierdaten
- Experimentellen Messdaten
- Lizenzinformationen
- Benutzer- oder Entwicklungsdaten
- Experimentellen Implementierungen, die für die weitere Produktentwicklung vorgesehen sind

Überprüfe vor dem Löschen von Dateien sämtliche direkten und indirekten Referenzen.

Entferne keine Dateien allein aufgrund eines vermeintlich fehlenden statischen Imports, wenn diese dynamisch oder durch Build- und Deployment-Prozesse verwendet werden könnten.

---

## 25. Vorbereitung zukünftiger Funktionen

Berücksichtige die nachfolgenden Funktionen bei relevanten Architekturentscheidungen.

Eine vollständige Implementierung ist zum aktuellen Entwicklungsstand nicht erforderlich.

### 25.1 OTA-Firmware-Updates

Berücksichtige die Möglichkeit späterer Firmware-Updates ohne erneuten USB-Anschluss.

Prüfe:

- Bestehende Partitionierung
- Verfügbare Update-Schnittstellen
- Firmware-Versionierung
- Kompatibilität mit App und BLE-Protokoll
- Datenerhalt bei Firmware-Updates
- Sichere Update- und Wiederherstellungsmechanismen

Verändere die bestehende Partitionierung und Bootloader-Konfiguration vorerst nicht.

Implementiere keine unsichere oder unvollständige Update-Funktion.

### 25.2 Mehrgeräteverwaltung

Berücksichtige:

- Eindeutige Geräte-IDs
- Gerätespezifische Kalibrierungen
- Gerätespezifische Einstellungen
- Gerätespezifische Trinkereignisse
- Unterschiedliche Hardwarekonfigurationen

Vermeide die vollständige Implementierung einer komplexen Mehrgeräteverwaltung, solange diese nicht benötigt wird.

### 25.3 Produktvarianten

Bereite die Architektur so vor, dass unterschiedliche Hardwareausstattungen bei Bedarf unterstützt werden können.

Beispiele:

- Unterschiedliche Sensoranzahl
- Unterschiedliche Sensoranordnung
- Unterschiedliche LED-Anzahl
- Vorhandener oder fehlender Bewegungssensor
- Unterschiedliche Flaschenvolumina
- Unterschiedliche Elektronikmodule

Nutze vorhandene Konfigurationsmechanismen.

Erzeuge keine umfangreichen zusätzlichen Abstraktionen ausschließlich für hypothetische Produktvarianten.

### 25.4 Weitere Auswertungsverfahren

Berücksichtige die spätere Möglichkeit von:

- Lageabhängiger Füllstandsberechnung
- Verbesserter Kompensation äußerer Störeinflüsse
- Adaptiver Erinnerungslogik
- Verbesserter Ereignisklassifikation
- Automatischer Plausibilitätsprüfung nach Modulwechsel
- Optimierter Energieverwaltung

Diese Funktionen sollen nach experimenteller Validierung und bei nachgewiesenem Bedarf weiterentwickelt werden.

---

## 26. Kommentare und technische Dokumentation

Überarbeite die vorhandenen Kommentare und Dokumentationen.

### 26.1 Kommentare

- Entferne veraltete und widersprüchliche Kommentare.
- Entferne Kommentare, die lediglich offensichtlichen Code wiederholen.
- Entferne auskommentierte Altimplementierungen, sofern diese durch die Versionsverwaltung gesichert und nicht mehr erforderlich sind.
- Dokumentiere komplexe Algorithmen.
- Dokumentiere relevante technische Entscheidungen.
- Dokumentiere öffentliche Schnittstellen.
- Dokumentiere Einheiten, Grenzwerte und Annahmen.
- Dokumentiere experimentelle und noch nicht validierte Funktionen.

Kommentare sollen insbesondere erklären, weshalb eine bestimmte Implementierung gewählt wurde und welche technischen Randbedingungen berücksichtigt werden müssen.

### 26.2 Projektdokumentation

Erstelle oder aktualisiere eine kompakte technische Projektdokumentation.

Berücksichtige:

- Gesamtarchitektur
- Projektstruktur
- Verantwortlichkeiten der Module
- Abhängigkeiten
- Hardwarekonfiguration
- BLE-Kommunikationsprotokoll
- Datenmodelle
- Zustandsmaschine
- Kalibrierungsablauf
- Füllstandsberechnung
- Ereigniserkennung
- LED-Entscheidungslogik
- Datenspeicherung
- Synchronisierung
- Build-Anleitung
- Konfigurationsmöglichkeiten
- Diagnosefunktionen
- Testmöglichkeiten
- Bekannte Einschränkungen
- Offene technische Entscheidungen

Vermeide redundante Dokumentation, die bei jeder kleinen Codeänderung an mehreren Stellen angepasst werden muss.

Nutze Markdown-Dateien und bei Bedarf einfache Architektur- oder Ablaufdiagramme.

### 26.3 Nachvollziehbarkeit technischer Entscheidungen

Dokumentiere insbesondere:

- Welche Annahmen getroffen wurden
- Warum ein bestimmtes Auswertungsmodell gewählt wurde
- Welche Alternativen berücksichtigt wurden
- Welche Parameter experimentell bestimmt werden müssen
- Welche Funktionen bereits validiert wurden
- Welche Funktionen nur vorbereitet wurden
- Welche technischen Risiken weiterhin bestehen

Diese Dokumentation soll auch als Grundlage für die technische Projektdokumentation im Rahmen des Hochschulprojekts verwendet werden können.

---

## 27. Vorgehensweise und Entwicklungspriorisierung

Führe sämtliche Änderungen schrittweise durch.

Vermeide eine unkontrollierte gleichzeitige Änderung großer Teile der Codebasis.

Nach jeder größeren Änderung soll ein Build oder ein geeigneter Test durchgeführt werden.

### Phase 1: Bestandsaufnahme und Referenzmessung

- Bestehende Projektstruktur analysieren
- Abhängigkeiten erfassen
- Git-Status überprüfen
- Benutzeränderungen berücksichtigen
- Vorhandene Projekte kompilieren bzw. bauen
- Vorhandene Tests ausführen
- Speicherbedarf und Build-Größen erfassen
- Bestehende technische Schwachstellen identifizieren
- Refactoring- und Implementierungsplan erstellen

### Phase 2: Grundlegendes Refactoring

- Redundanten Code identifizieren
- Nachweislich ungenutzten Code entfernen
- Konventionen vereinheitlichen
- Klassen und Funktionen auslagern
- Verschachtelungen reduzieren
- Module und Verantwortlichkeiten trennen
- Konfigurationen zentralisieren
- Abhängigkeiten vereinfachen
- Funktionierende BLE-Kommunikation erhalten
- Notwendige Schnittstellen für weitere Entwicklung schaffen

Beschränke diese Phase auf sinnvolle strukturelle Änderungen.

Vermeide eine umfangreiche vorsorgliche Architektur für noch nicht benötigte Funktionen.

### Phase 3: Sensorverarbeitung und Diagnose

- MPR121-Messwerterfassung erweitern
- Binäre und analoge Messdaten bereitstellen
- Filterfunktionen implementieren
- Sensorpositionen konfigurierbar machen
- Messqualität bewerten
- Diagnosemodus implementieren
- Datenvisualisierung und Datenexport vorbereiten

### Phase 4: Kalibrierung und experimentelle Validierung

- Geführte Kalibrierung implementieren
- Kalibrierdaten erfassen und speichern
- Vorläufige Füllstandsmodelle implementieren
- Experimentelle Messreihen vorbereiten
- Messdatenexport ermöglichen
- Sensorverhalten anhand tatsächlich verfügbarer Messdaten beurteilen

Die experimentelle Validierung darf nicht als abgeschlossen markiert werden, wenn keine realen Messdaten vorliegen.

Ermögliche die weitere Entwicklung durch Simulation und konfigurierbare vorläufige Parameter.

### Phase 5: Füllstands- und Ereignisauswertung

- Füllstandsschätzung implementieren
- Messqualität berücksichtigen
- Zustandsmaschine implementieren
- Trinkereignisse erkennen
- Nachfüllungen erkennen
- Unsichere Ereignisse behandeln
- Plausibilitätsprüfungen einbauen
- Doppelte Ereignisbuchungen verhindern

Die endgültigen Schwellenwerte müssen anhand der experimentellen Ergebnisse bestimmt werden.

### Phase 6: Bewegungssensorik und Beleuchtung

- MMA8451 optional integrieren
- Bewegungssensorik simulieren
- Lageerkennung implementieren
- Bewegungsdaten in die Ereigniserkennung integrieren
- LED-Controller implementieren
- Prioritätssteuerung implementieren
- Erinnerungslogik implementieren
- Fehlende Hardware berücksichtigen

### Phase 7: App-Integration und Synchronisierung

- Bestehende BLE-Kommunikation kompatibel erweitern
- Neue App-Funktionen integrieren
- Kalibrierung vollständig anbinden
- Einstellungen synchronisieren
- Trinkhistorie erweitern
- Ereignispuffer und Persistenz implementieren
- Zeitverwaltung implementieren
- Wiederverbindung und Datensynchronisierung testen
- Statistiken und Gamification anbinden

### Phase 8: Ressourcenoptimierung

- RAM-Verbrauch analysieren und optimieren
- Flash-Verbrauch analysieren und optimieren
- Unnötige Berechnungen reduzieren
- Unnötige Datenübertragungen reduzieren
- Entwicklungs- und Release-Konfigurationen überprüfen
- Optionale Komponenten konfigurierbar machen
- Build-Größe der Web-Anwendungen optimieren
- Projektdateien und Abhängigkeiten bereinigen
- Geeignete Energieverwaltungsfunktionen vorbereiten

Optimierungen sollen bereits während der vorherigen Phasen berücksichtigt werden.

Diese Phase dient der abschließenden gezielten Optimierung auf Grundlage der tatsächlich implementierten Funktionen.

### Phase 9: Gesamtsystemvalidierung

- Projekte erneut kompilieren
- Automatisierte Tests ausführen
- Simulationstests ausführen
- Funktionale Regressionen prüfen
- BLE-Kompatibilität prüfen
- Datenspeicherung überprüfen
- Wiederverbindungslogik überprüfen
- Speicherbedarf erneut erfassen
- Ergebnisse mit den Ausgangswerten vergleichen
- Noch erforderliche Hardwaretests dokumentieren
- Projektdokumentation aktualisieren

### Phase 10: Abschluss und offene Entwicklungsaufgaben

- Erreichten Entwicklungsstand zusammenfassen
- Offene technische Fragen dokumentieren
- Verbleibende Risiken dokumentieren
- Noch erforderliche Experimente definieren
- Zukünftige Optimierungspotenziale identifizieren
- Priorisierte nächste Entwicklungsschritte formulieren

Softwarekomponenten dürfen parallel vorbereitet werden, sofern dadurch keine unnötige Komplexität entsteht.

Die endgültige Festlegung sensorabhängiger Auswertungsparameter muss auf realen Messdaten basieren.

---

## 28. Abschlussbericht und quantitative Erfolgskontrolle

Erstelle nach Abschluss eine kompakte Zusammenfassung der durchgeführten Änderungen.

### 28.1 Vorher-Nachher-Vergleich

Berücksichtige insbesondere:

| Kennzahl | Vorher | Nachher | Absolute Änderung | Prozentuale Änderung |
|---|---|---|---|---|
| Anzahl relevanter Quelldateien | | | | |
| Codezeilen | | | | |
| Größe der Quelldateien | | | | |
| Größe des Projektverzeichnisses | | | | |
| Anzahl direkter Abhängigkeiten | | | | |
| Anzahl transitiver Abhängigkeiten | | | | |
| Größe der Abhängigkeiten | | | | |
| Firmware-Flash-Verbrauch | | | | |
| Statisch belegter RAM | | | | |
| Laufzeit-RAM-Verbrauch | | | | |
| Größe der gebauten Web-App | | | | |
| Größe der gebauten Website | | | | |

Verwende ausschließlich tatsächlich ermittelte Kennzahlen.

Nicht messbare Werte sind entsprechend zu kennzeichnen.

Da im Rahmen dieses Auftrags gleichzeitig neue Funktionen implementiert werden, unterscheide möglichst zwischen:

1. Ausgangszustand
2. Zustand nach dem grundlegenden Refactoring
3. Zustand nach Implementierung der neuen Funktionen
4. Zustand nach abschließender Ressourcenoptimierung

Dadurch soll nachvollziehbar werden, ob ein gestiegener Speicherbedarf durch zusätzliche Produktfunktionen oder durch eine ineffiziente Implementierung verursacht wird.

Vergleiche nach Möglichkeit identische Build-Konfigurationen und vergleichbare Funktionsumfänge.

Weise separat aus, welche Einsparungen ausschließlich aus geänderten Compiler- oder Release-Einstellungen resultieren.

Unterscheide zwischen dauerhaft reduziertem Speicherbedarf und lediglich entfernten, erneut generierbaren Build-Artefakten.

### 28.2 Qualitative Bewertung

Dokumentiere außerdem:

- Ursprüngliche und neue Projektstruktur
- Entfernte Dateien und Abhängigkeiten
- Zusammengeführte Funktionen
- Reduzierte Redundanzen
- Vereinfachte Entscheidungslogiken
- Wesentliche Architekturentscheidungen
- Implementierte Funktionen
- Durchgeführte Ressourcenoptimierungen
- Durchgeführte Tests und deren Ergebnisse
- Bekannte Einschränkungen
- Noch erforderliche Hardwaretests
- Verbleibende Optimierungspotenziale
- Offene Konfigurationsparameter
- Technische Risiken
- Notwendige nächste Entwicklungsschritte

### 28.3 Implementierungsstatus

Erstelle eine Übersicht über sämtliche Funktionsbereiche mit folgenden Informationen:

- Funktionsbereich
- Implementierungsstatus
- Betroffene Module
- Durchgeführte Tests
- Hardwareseitig validiert
- Offene Punkte
- Weitere erforderliche Maßnahmen

Kennzeichne eindeutig, welche Funktionen zum aktuellen Zeitpunkt tatsächlich nutzbar sind.

---

## 29. Übergeordnete Anforderungen und Entscheidungsprioritäten

Die Prioritäten sämtlicher Änderungen lauten:

1. Erhalt der bestehenden Funktionalität und Datenintegrität
2. Systemstabilität und Sicherheit
3. Korrektheit der Mess- und Auswertungslogik
4. Zuverlässigkeit der Ereigniserkennung
5. Erfüllung der Produktanforderungen
6. Übersichtlichkeit und Wartbarkeit
7. Reduzierung des Ressourcenverbrauchs
8. Erweiterbarkeit
9. Reduzierung der Code- und Projektgröße

Optimiere den Code nicht auf Kosten seiner Verständlichkeit, Sicherheit, Messgenauigkeit oder Zuverlässigkeit.

Erzeuge keine zusätzlichen Abstraktionsebenen ohne nachvollziehbaren Nutzen.

Vermeide unnötige Frameworks, Abhängigkeiten und Infrastruktur.

Vermeide eine vollständige Neuentwicklung, sofern sich die bestehende Codebasis sinnvoll restrukturieren lässt.

Erzwinge keine bestimmte prozentuale Reduzierung der Projektgröße oder Anzahl der Codezeilen.

Eine höhere Anzahl an Quelldateien oder Codezeilen kann bei gleichzeitig verbesserter Architektur, zusätzlicher Funktionalität und geringerem Laufzeitspeicherbedarf gerechtfertigt sein.

Behebe eindeutig identifizierte Fehler bei Bedarf. Dokumentiere funktionale Änderungen getrennt vom eigentlichen Refactoring.

Triff technisch eindeutige und reversible Entscheidungen selbstständig.

Kennzeichne nicht eindeutig bestimmbare technische Eigenschaften als offene Punkte oder konfigurierbare Annahmen.

Stelle gezielte Rückfragen, wenn eine notwendige Entscheidung ohne zusätzliche Informationen nicht zuverlässig getroffen werden kann oder irreversible Änderungen erforderlich wären.

Setze die technisch möglichen Änderungen aktiv in den vorhandenen Projektdateien um. Beschränke dich nicht auf Verbesserungsvorschläge oder beispielhafte Codeausschnitte.

Führe nach jeder größeren Änderung geeignete Builds und Tests durch.

Verwende ausschließlich tatsächlich ermittelte Ergebnisse und Kennzahlen.

Ziel ist eine funktionsfähige, möglichst schlanke, stabile, modulare, ressourcenschonende und langfristig wartbare Softwarebasis für die weitere experimentelle Entwicklung und spätere Produktentwicklung von RHEA.