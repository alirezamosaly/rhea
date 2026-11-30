# RHEA: Integration einer Landingpage mit Interessenten-Counter

Erweitere die bestehende RHEA-Website um eine öffentliche Landingpage mit einer Funktion zur Erfassung des Produktinteresses.

Die Website wird bereits über Firebase Hosting bereitgestellt. Das Firebase-Projekt wird über den privaten Google-Account eines anderen Projektmitglieds verwaltet. Ich habe derzeit keinen administrativen Zugriff auf dieses Firebase-Projekt.

Bereite daher sämtliche notwendigen Änderungen lokal vor, sodass der Projektinhaber anschließend möglichst wenige manuelle Schritte durchführen muss.

## 1. Integration der Landingpage und Navigation

Untersuche zunächst die bestehende Website, die Web-App, die Verzeichnisstruktur, die Navigation und die Firebase-Hosting-Konfiguration.

Die Landingpage soll als öffentliche Produktvorstellung und Einstiegspunkt für potenzielle Kunden dienen.

### 1.1 Aufruf der Landingpage

Folgendes Verhalten wird angestrebt:

- Beim direkten Aufruf von `https://drink-rhea.info` soll standardmäßig die Landingpage angezeigt werden.
- Die Landingpage soll ohne Anmeldung oder Verbindung zu einer RHEA-Trinkflasche aufgerufen werden können.
- Über einen entsprechenden Button oder Navigationspunkt soll die bestehende RHEA-App erreichbar sein.
- Direkte Aufrufe bestehender App-URLs sollen weiterhin unmittelbar zur App führen.
- Direkte Aufrufe bestehender Unterseiten sollen weiterhin die jeweils angeforderte Seite öffnen.
- Bereits vorhandene Lesezeichen und externe Verlinkungen sollen nach Möglichkeit weiterhin funktionieren.
- Das Neuladen einer Unterseite darf nicht unbeabsichtigt zur Landingpage führen.
- Die Landingpage soll auch bei fehlender Firebase-Datenbankverbindung grundsätzlich aufrufbar bleiben.

Eine mögliche URL-Struktur wäre:

- `/` – Öffentliche Landingpage
- `/app/` – RHEA-Web-App
- Weitere Pfade – Bestehende Unterseiten und Funktionen

Diese URL-Struktur dient als Orientierung. Prüfe zunächst, ob sie mit der bestehenden Architektur vereinbar ist.

Falls bereits eine eigenständige Landingpage existiert, erweitere diese um den Interessenten-Counter. Erstelle keine redundante zweite Landingpage.

Falls die bisherige Startseite unter `/` wichtige eigenständige Funktionen besitzt, muss diese vollständig erhalten und weiterhin über einen nachvollziehbaren Pfad erreichbar sein.

### 1.2 Erhalt bestehender Seiten

- Überschreibe keine bestehenden Seiten.
- Entferne keine vorhandenen Inhalte oder Funktionen.
- Erhalte die bestehende Web-App vollständig.
- Erhalte bereits vorhandene Produktinformationen.
- Erhalte rechtlich relevante Seiten wie Impressum und Datenschutzerklärung.
- Erhalte bestehende Navigationselemente, sofern diese weiterhin benötigt werden.
- Erhalte bestehende Benutzerdaten und lokale App-Einstellungen.
- Vermeide unnötige Änderungen an bestehenden URLs.
- Vermeide doppelt vorhandene HTML-, CSS- und JavaScript-Dateien.
- Verwende vorhandene Komponenten, Styles und Assets weiter.

Falls eine bestehende Seite verschoben werden muss, aktualisiere sämtliche betroffenen internen Verlinkungen und bereite geeignete Weiterleitungen vor, soweit die bisherigen URLs dadurch eindeutig erhalten werden können.

Dokumentiere notwendige Änderungen an bestehenden URL-Pfaden.

### 1.3 Navigation und Weiterleitungen

Implementiere eine nachvollziehbare Navigation zwischen Landingpage, Website und Web-App.

Die Landingpage soll jederzeit erreichbar sein.

Vermeide:

- Unbeabsichtigte automatische Weiterleitungen
- Weiterleitungsschleifen
- Fehlerhafte relative Dateipfade
- Nicht erreichbare Unterseiten
- Konflikte zwischen Landingpage und App-Routing
- Überschneidungen zwischen Firebase Hosting und gegebenenfalls clientseitigem Routing
- Unbeabsichtigtes Überschreiben bestehender Seiten beim Deployment

Eine automatische Weiterleitung anhand früherer Seitenbesuche, Anmeldestatus oder gespeicherter Benutzerdaten ist vorerst nicht erforderlich.

### 1.4 Firebase-Hosting-Konfiguration

Überprüfe insbesondere:

- `firebase.json`
- `.firebaserc`
- Das konfigurierte Hosting-Verzeichnis
- Vorhandene Redirects
- Vorhandene Rewrites
- Vorhandene Hosting-Targets
- Vorhandene Build-Prozesse
- Vorhandene Service Worker und Cache-Konfigurationen

Berücksichtige bestehende Hosting-Regeln und erweitere diese nur bei tatsächlichem Bedarf.

Stelle sicher, dass allgemeine Rewrite-Regeln keine bestehenden Seiten oder App-Pfade unbeabsichtigt auf die Landingpage umleiten.

Erhalte die bestehende Domain und das vorhandene Firebase-Projekt.

## 2. Funktionale Anforderungen der Landingpage

Implementiere bzw. erweitere die Landingpage um:

- Einen Button zur unverbindlichen Bekundung des Produktinteresses.
- Einen öffentlich sichtbaren Counter für die Anzahl der Interessensbekundungen.
- Persistente Speicherung der Interessensbekundungen in Cloud Firestore.
- Automatische Aktualisierung des angezeigten Counterstands.
- Schutz vor versehentlichen Mehrfachklicks.
- Schutz vor unberechtigten Änderungen des Counterstands.
- Anonyme Identifikation der Besucher mittels Firebase Authentication.
- Speicherung des Zeitpunkts der Interessensbekundung zur späteren statistischen Auswertung.
- Möglichkeit zur Rücknahme der eigenen Interessensbekundung.
- Geeignete Fehlerbehandlung bei fehlender Internet- oder Datenbankverbindung.
- Visuelles Feedback nach erfolgreicher Interessensbekundung.

Eine sichtbare Registrierung oder die Angabe persönlicher Daten soll nicht erforderlich sein.

Die Gestaltung, Positionierung und Beschriftung der Elemente soll sich an der bestehenden Website und dem Corporate Design von RHEA orientieren.

Ein einfacher Aufruf der Landingpage darf den Interessenten-Counter nicht erhöhen. Eine Interessensbekundung muss durch eine bewusste Benutzerinteraktion erfolgen.

## 3. Firebase-Integration

Untersuche zunächst die bestehende Firebase-Konfiguration und die vorhandene Projektstruktur.

- Verwende das bestehende Firebase-Projekt.
- Nutze vorhandene Firebase-SDK-Konfigurationen, sofern verfügbar.
- Erstelle kein zusätzliches Firebase-Projekt.
- Bereite sämtliche erforderlichen Firestore-Konfigurationen lokal vor.
- Entwickle eine möglichst schlanke Datenbankstruktur.
- Verwende atomare Transaktionen für die konsistente Aktualisierung des Counters.
- Erstelle geeignete Firestore Security Rules.
- Berücksichtige bereits vorhandene Sicherheitsregeln und Datenbankstrukturen.
- Stelle sicher, dass jeder anonyme Benutzer maximal eine aktive Interessensbekundung abgeben kann.
- Verhindere, dass Benutzer den Counter unabhängig von ihrer eigenen Interessensbekundung verändern können.
- Verknüpfe die Erstellung bzw. Löschung einer Interessensbekundung mit der entsprechenden Änderung des Counters innerhalb derselben atomaren Transaktion.
- Verhindere beliebige Counter-Erhöhungen oder -Reduzierungen durch manipulierte Client-Anfragen.
- Verhindere den öffentlichen Zugriff auf einzelne Interessentendatensätze.
- Prüfe die Eignung von Firebase App Check und bereite dessen optionale Integration vor.

Bevorzuge eine Umsetzung, die vollständig innerhalb des kostenlosen Firebase-Spark-Tarifs funktioniert.

Cloud Functions und kostenpflichtige Dienste sollen vermieden werden, sofern eine ausreichend zuverlässige Lösung mit Firestore und Authentication möglich ist.

Falls Firebase-Konfigurationsparameter fehlen, kennzeichne diese eindeutig und dokumentiere, wo sie eingetragen werden müssen.

Erfinde keine Konfigurationsparameter, Zugangsdaten oder Projektinformationen.

Die Initialisierung der Firebase-Dienste zur Interessentenerfassung soll auf die tatsächlich benötigten Seiten und Funktionen beschränkt bleiben. Bestehende Seiten und die Web-App sollen dadurch nicht unnötig belastet werden.

## 4. Fehlender administrativer Zugriff

Berücksichtige ausdrücklich, dass ich derzeit keinen Zugriff auf die Firebase Console des Projekts habe.

- Führe keine Änderungen am produktiven Firebase-Projekt durch.
- Führe kein Deployment durch.
- Fordere keine privaten Zugangsdaten des Projektinhabers an.
- Bereite alle erforderlichen Konfigurationsdateien und Sicherheitsregeln lokal vor.
- Verwende nach Möglichkeit die Firebase Emulator Suite für lokale Funktionstests.
- Nutze für lokale Tests eine isolierte Umgebung ohne Zugriff auf produktive Daten.
- Stelle sicher, dass simulierte Interessensbekundungen nicht in den produktiven Counter einfließen.
- Zeige bei fehlender produktiver Firebase-Verbindung keinen erfundenen Counterstand an.
- Erhalte die Funktion der Landingpage auch ohne verfügbare Datenbank.
- Deaktiviere in diesem Fall ausschließlich die nicht verfügbaren Counter-Funktionen und zeige einen geeigneten Hinweis an.

## 5. Datenschutz und Manipulationsschutz

- Speichere möglichst wenige Daten.
- Verzichte auf eine eigene Speicherung von IP-Adressen.
- Verwende keine unnötigen Tracking-Technologien.
- Berücksichtige die datenschutzrechtlichen Anforderungen an persistente Browser-Identifikatoren und anonyme Benutzerkonten.
- Aktiviere keine einwilligungspflichtigen Tracking-Technologien ohne geeigneten Einwilligungsmechanismus.
- Bereite notwendige Ergänzungen der Datenschutzerklärung vor und kennzeichne rechtlich noch zu prüfende Punkte.
- Dokumentiere die Grenzen der anonymen Identifikation und des Manipulationsschutzes.

Berücksichtige, dass eine anonyme Benutzer-ID keine eindeutige Identifikation einer natürlichen Person ermöglicht.

Die anonyme Authentifizierung soll nach Möglichkeit erst bei tatsächlicher Nutzung der Interessentenfunktion erfolgen. Eine anonyme Registrierung sämtlicher Besucher beim bloßen Aufruf der Landingpage soll vermieden werden.

Der öffentlich sichtbare Counter soll ausschließlich die aggregierte Anzahl der Interessensbekundungen anzeigen.

## 6. Softwarearchitektur und Ressourcenoptimierung

Halte dich an die bereits festgelegten Programmierkonventionen des RHEA-Projekts.

- Trenne Benutzeroberfläche, Firebase-Kommunikation und Geschäftslogik.
- Verwende bestehende Module und Komponenten.
- Vermeide redundanten Code.
- Vermeide unnötige Abhängigkeiten und Frameworks.
- Vermeide tiefe Verschachtelungen.
- Halte die Implementierung möglichst schlank.
- Erhalte das bestehende Design und sämtliche vorhandenen Funktionen.
- Berücksichtige die Auswirkungen auf die Ladezeit der Landingpage.
- Vermeide mehrfach eingebundene Firebase-SDKs.
- Vermeide redundante Firebase-Initialisierungen.
- Vermeide unnötige Datenbankabfragen.
- Beende nicht mehr benötigte Datenbank-Listener beim Verlassen der Landingpage.
- Verwende gemeinsam genutzte Styles und Assets weiter.
- Vermeide eine vollständige Neuentwicklung der Website.

Die Landingpage soll möglichst unabhängig von den umfangreicheren Funktionen der Web-App geladen werden können.

Bluetooth-Bibliotheken, Sensorverarbeitung und andere ausschließlich für die App benötigte Komponenten sollen auf der Landingpage nicht unnötig initialisiert oder geladen werden.

## 7. Tests

Prüfe die Implementierung nach Möglichkeit lokal.

### 7.1 Navigation und Routing

Berücksichtige insbesondere:

- Direkter Aufruf der Hauptdomain
- Aufruf der Landingpage
- Wechsel von der Landingpage zur Web-App
- Wechsel von der Web-App zur Landingpage
- Direkter Aufruf bestehender Unterseiten
- Neuladen bestehender Unterseiten
- Verwendung vorhandener Lesezeichen
- Browsernavigation vorwärts und rückwärts
- Aufruf über mobile Endgeräte
- Korrektes Laden von Stylesheets, Bildern und Skripten
- Konflikte mit vorhandenen Firebase-Rewrite-Regeln
- Vorhandene Service Worker und Browser-Caches
- Aufruf der Landingpage ohne Datenbankverbindung

### 7.2 Interessenten-Counter

Berücksichtige insbesondere:

- Aufruf der Landingpage ohne Interessensbekundung
- Erstmalige Interessensbekundung
- Mehrfachklicks
- Erneuter Aufruf der Website
- Rücknahme einer Interessensbekundung
- Gleichzeitige Interessensbekundungen mehrerer Benutzer
- Unberechtigte Veränderung des Counterstands
- Unberechtigte Veränderung fremder Interessensbekundungen
- Unberechtigtes Auslesen fremder Interessentendatensätze
- Inkonsistente Änderung des Counters ohne zugehörigen Datensatz
- Fehlende Internetverbindung
- Fehlende Firebase-Konfiguration
- Nicht aktivierte anonyme Authentication
- Fehlende Datenbankberechtigungen

### 7.3 Regressionstests

Stelle sicher, dass sämtliche bisher vorhandenen Funktionen weiterhin verfügbar sind.

Dies betrifft insbesondere:

- Bestehende Website-Inhalte
- Bestehende Navigation
- Bestehende Web-App
- Bluetooth-Kommunikation
- Benutzereinstellungen
- Lokale Datenspeicherung
- Trinkhistorie und Statistiken
- Vorhandene rechtliche Unterseiten
- Build- und Deployment-Prozesse

Unterscheide zwischen lokal getesteten Funktionen und Funktionen, die erst nach Einrichtung des produktiven Firebase-Projekts überprüft werden können.

## 8. Übergabe an den Firebase-Projektinhaber

Erstelle nach Abschluss eine separate Markdown-Datei mit dem Namen `FIREBASE_SETUP.md`.

Diese soll eine vollständige, möglichst kompakte Schritt-für-Schritt-Anleitung für den Projektinhaber enthalten.

Dokumentiere:

1. Welche Firebase-Dienste aktiviert werden müssen.
2. Welche Einstellungen in der Firebase Console vorzunehmen sind.
3. Welche Konfigurationsparameter benötigt werden.
4. Welche Datenbankstruktur verwendet wird.
5. Ob Dokumente manuell angelegt werden müssen oder automatisch entstehen.
6. Welche Firestore Security Rules übernommen werden müssen.
7. Wie die neuen Sicherheitsregeln mit gegebenenfalls bereits vorhandenen Regeln zusammengeführt werden.
8. Welche Änderungen an der Firebase-Hosting-Konfiguration vorgenommen wurden.
9. Welche URL-Struktur nach dem Deployment besteht.
10. Unter welchen URLs die bisherigen Seiten und die Web-App erreichbar sind.
11. Welche Weiterleitungen gegebenenfalls eingerichtet wurden.
12. Welche Terminalbefehle für die Einrichtung und das Deployment erforderlich sind.
13. Wie der Counterstand und die Interessensbekundungen eingesehen werden können.
14. Wie die produktive Funktion abschließend überprüft werden kann.
15. Welche Kosten und Nutzungslimits berücksichtigt werden müssen.
16. Welche Einschränkungen beim Manipulationsschutz bestehen.
17. Welche Anpassungen der Datenschutzerklärung erforderlich sind.
18. Welche Schritte alternativ durch die Erteilung geeigneter Projektberechtigungen an mein Google-Konto entfallen könnten.
19. Wie bei einem fehlerhaften Deployment der vorherige funktionsfähige Zustand wiederhergestellt werden kann.

Kennzeichne verpflichtende und optionale Einrichtungsschritte eindeutig.

Erstelle zusätzlich eine kompakte Übersicht der bisherigen und zukünftigen URL-Pfade.

## 9. Vorgehensweise

1. Bestehende Codebasis, URL-Struktur und Firebase-Konfiguration analysieren.
2. Bestehende Seiten und deren Funktionen erfassen.
3. Zielstruktur für Landingpage, Website und Web-App festlegen.
4. Implementierungsplan erstellen.
5. Landingpage integrieren bzw. vorhandene Landingpage erweitern.
6. Navigation und Routing anpassen.
7. Counter und Benutzeroberfläche implementieren.
8. Firebase-Anbindung und Datenbankstruktur vorbereiten.
9. Sicherheitsregeln erstellen und lokal testen.
10. Fehlerbehandlung implementieren.
11. Vorhandene Seiten und Funktionen überprüfen.
12. Lokalen Build durchführen.
13. Übergabedokumentation erstellen.

Überprüfe den Git-Status vor Beginn der Änderungen.

Erhalte sämtliche vorhandenen Benutzeränderungen und führe keine destruktiven Git-Operationen durch.

Setze sämtliche lokal möglichen Änderungen aktiv in den Projektdateien um.

Beschränke dich nicht auf Verbesserungsvorschläge oder beispielhafte Codeausschnitte.

Führe kein produktives Deployment durch.

Ziel ist eine vollständig vorbereitete Integration der öffentlichen RHEA-Landingpage mit Interessenten-Counter, die sämtliche bestehenden Seiten und Funktionen erhält und vom Firebase-Projektinhaber mit möglichst geringem Aufwand aktiviert und veröffentlicht werden kann.