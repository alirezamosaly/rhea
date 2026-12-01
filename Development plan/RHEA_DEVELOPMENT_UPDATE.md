# RHEA: Ergänzender Entwicklungsauftrag – Firebase, Node.js und Deployment

Stand: 01.12.2026

## 1. Geltungsbereich und aktualisierter Entwicklungsstand

Dieser Entwicklungsauftrag baut auf den bereits vorliegenden Anforderungen in `RHEA_DEVELOPMENT_PLAN.md` und `Development_Landingpage.md` auf. Beide Dokumente bleiben gültig. Bei Widersprüchen hinsichtlich des Firebase-Zugriffs, der lokalen Entwicklungsumgebung und des Deployments gelten die nachfolgenden aktualisierten Anforderungen.

Ich habe inzwischen über mein eigenes Google-Konto Zugriff auf das bestehende Firebase-Projekt. Die bisherige Einschränkung, dass sämtliche administrativen Maßnahmen ausschließlich durch ein anderes Projektmitglied durchgeführt werden können, entfällt. Der konkrete Umfang meiner Berechtigungen ist noch zu prüfen.

Die Website und Web-App werden weiterhin über das bestehende Firebase Hosting unter `https://drink-rhea.info` bereitgestellt. Für die lokale Entwicklung und den Test der Website wird inzwischen Node.js verwendet. Die Website wird lokal über einen Entwicklungsserver auf localhost bereitgestellt.

Ziel ist es, die bestehende Implementierung einschließlich Landingpage und Interessenten-Counter vollständig mit der produktiven Firebase-Infrastruktur kompatibel zu machen, die Entwicklungs- und Produktivumgebung sauber voneinander zu trennen und einen reproduzierbaren Entwicklungs-, Test- und Deployment-Prozess einzurichten.

Untersuche zunächst den tatsächlichen Implementierungsstand. Bereits abgeschlossene Aufgaben aus den bisherigen Entwicklungsaufträgen sollen nicht erneut implementiert werden. Überprüfe deren Funktion und korrigiere konkrete Defizite. Erhalte sämtliche bestehenden Seiten, App-Funktionen, Daten und Benutzeränderungen.

## 2. Firebase-Zugriff und Projektkonfiguration

Überprüfe die bestehende Firebase-Konfiguration und den Zugriff über die Firebase CLI im VS-Code-Terminal.

- Prüfe, ob Node.js, npm und die Firebase CLI installiert sind und welche Versionen verwendet werden.
- Prüfe, ob bereits eine Firebase-CLI-Anmeldung vorliegt. Falls erforderlich, fordere mich auf, `firebase login` mit meinem eigenen Google-Konto auszuführen.
- Verwende `firebase login:list` und `firebase projects:list`, soweit verfügbar, zur Überprüfung der Anmeldung und des Projektzugriffs.
- Identifiziere das tatsächlich bestehende RHEA-Projekt anhand von `.firebaserc`, `firebase.json`, SDK-Konfiguration und den verfügbaren Projekten. Prüfe auch vorhandene Hosting-Targets und Site-IDs.
- Ermittle die tatsächlich vorhandenen Berechtigungen, soweit dies mit lesenden Abfragen möglich ist. Gehe nicht automatisch von Owner- oder Administratorrechten aus.
- Verwende bei Firebase-Befehlen mit Auswirkung auf Cloud-Ressourcen eine ausdrücklich angegebene und überprüfte Projekt-ID. Vermeide versehentliche Änderungen an anderen Projekten.
- Verwende das bestehende Firebase-Projekt, dessen Domain, Hosting-Konfiguration und registrierte Web-App weiter. Erstelle kein zusätzliches produktives Projekt.
- Prüfe, welche Firebase-Dienste bereits aktiviert sind, insbesondere Hosting, Firestore, Authentication und gegebenenfalls App Check.
- Prüfe vorhandene Security Rules, Datenbankstandorte, SDK-Konfigurationen und gegebenenfalls vorhandene Abrechnungskonfigurationen, ohne produktive Nutzerdaten unnötig auszulesen.
- Fordere keine privaten Zugangsdaten anderer Projektmitglieder an. Speichere keine Tokens, Service-Account-Schlüssel oder sonstigen Geheimnisse im Repository oder im ausgelieferten Frontend.

Führe lesende Prüfungen und lokale Änderungen selbstständig durch. Bereite erforderliche Änderungen an der Cloud-Infrastruktur konkret vor. Aktiviere Dienste, ändere produktive Sicherheitsregeln oder andere Cloud-Ressourcen erst nach meiner ausdrücklichen Freigabe. Für erforderliche Schritte, die wegen fehlender Berechtigungen oder CLI-Unterstützung nicht ausführbar sind, gib eine konkrete Anleitung für die Firebase Console aus.

Beachte unter Windows gegebenenfalls die PowerShell Execution Policy. Falls `npm` oder `firebase` wegen blockierter `.ps1`-Dateien nicht ausgeführt werden können, nutze `npm.cmd`, `npx.cmd` bzw. `firebase.cmd` oder die Eingabeaufforderung. Ändere keine systemweiten Sicherheitseinstellungen eigenständig.

## 3. Node.js und Kompatibilität mit Firebase Hosting

Untersuche `package.json`, vorhandene Lockfiles, Entwicklungsserver, Build-Skripte, Abhängigkeiten und alle Einstiegspunkte der Website und Web-App.

Ermittle, ob Node.js ausschließlich als Entwicklungsserver, Paketmanager, Build- und Testwerkzeug verwendet wird oder ob die Anwendung zur Laufzeit serverseitigen Node.js-Code benötigt.

- Bevorzuge eine statisch auslieferbare Website und Web-App aus HTML, CSS, browserkompatiblem JavaScript und Assets.
- Stelle sicher, dass klassisches Firebase Hosting die vollständige produktive Anwendung bereitstellen kann, ohne dass ein dauerhaft laufender Node.js-Server erforderlich ist.
- Vermeide zwingende Abhängigkeiten von Express-Servern, lokalen API-Endpunkten, serverseitigem Rendering oder Node.js-spezifischen APIs im Browser. Falls solche Abhängigkeiten bereits existieren, untersuche ihren Zweck und entwickle eine kompatible Lösung. Entferne keine bestehende Funktion ungeprüft.
- Verwende vorhandene Entwicklungs- und Build-Werkzeuge weiter. Führe keine zusätzlichen Frameworks oder Bundler ein, wenn die bestehende Struktur ausreicht.
- Führe keine eigenständige Migration zu Firebase App Hosting, Cloud Functions oder Cloud Run durch.
- Unterscheide Entwicklungsabhängigkeiten von tatsächlich ausgelieferten Browser-Abhängigkeiten.
- Prüfe die Kompatibilität aller Imports, Module, Assets und dynamisch geladenen Dateien mit dem Produktions-Build.
- Dokumentiere die benötigten Node.js-, npm-, Firebase-CLI- und gegebenenfalls Java-Versionen anhand der tatsächlich verwendeten Werkzeuge.
- Verwende das vorhandene Lockfile für reproduzierbare Installationen (`npm ci`, sofern ein gültiges npm-Lockfile vorhanden ist). Aktualisiere Abhängigkeiten nicht pauschal.

## 4. Trennung von Entwicklungs-, Preview- und Produktivumgebung

Definiere eine zentrale, nachvollziehbare Umgebungskonfiguration für die Web-Komponenten. Nutze bestehende Konfigurationsmechanismen und vermeide redundante Initialisierungen.

| Umgebung | Website | Firebase-Dienste | Daten |
|---|---|---|---|
| Development | localhost / lokaler Entwicklungsserver | Lokale Emulatoren mit Demo-Projekt | Ausschließlich Testdaten |
| Lokaler Build-Test | Firebase Hosting Emulator / lokale statische Vorschau | Lokale Emulatoren oder ausdrücklich deaktivierte Backend-Funktionen | Ausschließlich Testdaten |
| Online-Preview | Temporäre Firebase-Hosting-URL | Standardmäßig keine produktiven Schreibzugriffe; ausdrücklich konfigurierte Testumgebung | Keine Verfälschung produktiver Daten |
| Production | drink-rhea.info | Bestehendes produktives Firebase-Projekt | Reale Daten |

- Verbinde Firestore und Authentication im lokalen Entwicklungsmodus ausdrücklich mit den jeweiligen Emulatoren, bevor diese Dienste verwendet werden.
- Nutze für lokale Tests ein isoliertes Firebase-Demo-Projekt, beispielsweise `demo-rhea`, sofern dies mit der vorhandenen Konfiguration vereinbar ist. Dafür ist kein zusätzliches Cloud-Projekt erforderlich.
- Verhindere einen automatischen Rückfall auf produktive Firebase-Dienste bei fehlenden Emulatoren oder Konfigurationsfehlern. Nicht verfügbare Funktionen sollen kontrolliert deaktiviert werden.
- Verhindere, dass produktive Builds Emulator-Verbindungen, Mock-Daten oder fest hinterlegte localhost-Adressen enthalten bzw. aktiv verwenden.
- Unterscheide den Umgebungsmodus ausdrücklich. Verlasse dich nicht ausschließlich auf eine Prüfung des Hostnamens.
- Berücksichtige, dass Firebase Hosting Preview-Channels lediglich eine alternative Hosting-Version bereitstellen und nicht automatisch separate Firestore- oder Authentication-Ressourcen besitzen. Verhindere deshalb standardmäßig produktive Schreibzugriffe aus Preview-Versionen. Falls für vollständige Online-Integrationstests eine separate Cloud-Testumgebung erforderlich ist, dokumentiere den Bedarf und hole vorher meine Freigabe ein.
- Verhindere, dass Testkonten, Test-Interessensbekundungen, simulierte Trinkereignisse oder Kalibrierdaten in produktive Datensätze gelangen.
- Halte die reguläre App-Datenhaltung entsprechend dem bisherigen Entwicklungsplan lokal. Führe keine ungeplante Cloud-Synchronisierung der Trinkhistorie oder Sensordaten ein.
- Unterscheide öffentliche Firebase-Web-SDK-Konfigurationen von geheimen Zugangsdaten. Die öffentliche SDK-Konfiguration ersetzt keine Zugriffskontrolle durch Security Rules.

## 5. Landingpage und Interessenten-Counter

Die Anforderungen aus `Development_Landingpage.md` gelten weiterhin. Überprüfe, welche Funktionen inzwischen implementiert wurden, und vervollständige ausschließlich fehlende oder fehlerhafte Komponenten.

### 5.1 Routing und Bestandsschutz

- Die Hauptdomain soll entsprechend der bisherigen Zielstruktur standardmäßig die öffentliche Landingpage anzeigen.
- Erhalte die bestehende Website, die Web-App, sämtliche relevanten Unterseiten und deren direkte Aufrufbarkeit.
- Prüfe bestehende URLs, Redirects, Rewrites, relative Dateipfade, Hosting-Targets und Service Worker. Vermeide globale SPA-Rewrites, die bestehende Seiten unbeabsichtigt ersetzen.
- Verhindere, dass beim Aufruf der Landingpage unnötig BLE-, Kalibrierungs- oder sonstige ausschließlich für die App benötigte Komponenten geladen werden.
- Stelle sicher, dass bei einem neuen Hosting-Deployment alle weiterhin benötigten Seiten und Assets Bestandteil des veröffentlichten Verzeichnisses sind.
- Überprüfe Groß- und Kleinschreibung von Dateinamen sowie Pfade, die unter Windows lokal funktionieren, aber auf anderen Systemen fehlschlagen können.

### 5.2 Produktiver Counter und Zugriffskontrolle

- Verwende das vorhandene Firebase-Projekt und eine schlanke Firestore-Datenstruktur.
- Zähle ausschließlich bewusst abgegebene Interessensbekundungen. Ein bloßer Seitenaufruf darf den Counter nicht erhöhen.
- Verwende Firebase Authentication zur Wiedererkennung eines Benutzers, vorzugsweise erst bei Nutzung der Interessentenfunktion. Berücksichtige bereits bestehende Authentifizierungszustände der App und verhindere unbeabsichtigte Konto- oder Sitzungswechsel.
- Erhalte die Möglichkeit zur Rücknahme einer Interessensbekundung entsprechend dem bisherigen Auftrag.
- Stelle sicher, dass pro Benutzer-ID maximal eine aktive Interessensbekundung möglich ist.
- Verwende atomare Transaktionen und Security Rules, die sowohl die Änderung des aggregierten Counters als auch die zugehörige Erstellung bzw. Löschung des eigenen Interessentendokuments gegenseitig voraussetzen. Prüfe hierzu bei Bedarf `getAfter()`, `exists()` und `existsAfter()`.
- Erlaube ausschließlich die zur jeweiligen Aktion passende Änderung um exakt +1 bzw. -1. Verhindere negative Counterstände, beliebige Feldänderungen, Änderungen fremder Datensätze und das Löschen des aggregierten Counterdokuments durch Clients.
- Erlaube den öffentlichen Lesezugriff ausschließlich auf den vorgesehenen aggregierten Counter. Eigene Interessentendokumente dürfen nur im erforderlichen Umfang durch den jeweiligen Benutzer gelesen werden. Verhindere öffentliche Listenabfragen einzelner Interessenten.
- Verwende serverseitig überprüfbare Zeitstempel und eine nachvollziehbare Initialisierung des Counterdokuments. Dokumentiere, ob eine einmalige administrative Initialisierung erforderlich ist.
- Prüfe, ob vorhandene allgemeinere Security Rules durch überlappende Freigaben die neuen Einschränkungen unwirksam machen. Erhalte gleichzeitig sämtliche legitim benötigten Zugriffe der bestehenden Anwendung.
- Berücksichtige, dass anonyme Konten keine eindeutigen natürlichen Personen abbilden. Bezeichne den öffentlichen Counter entsprechend seiner tatsächlichen Aussagekraft und dokumentiere die verbleibende Manipulierbarkeit durch neu erzeugte Konten.
- Prüfe App Check als optionalen zusätzlichen Schutz, ohne ihn als vollständigen Bot- oder Missbrauchsschutz darzustellen. Aktiviere eine produktive Durchsetzung erst nach Kompatibilitätstest und Freigabe.
- Zeige bei nicht verfügbarer Datenbank keinen erfundenen Counterstand an. Die Landingpage muss weiterhin ohne Counter nutzbar bleiben.
- Vermeide unnötige Echtzeit-Listener, Datenbankabfragen und Schreibvorgänge. Prüfe den Ressourcenbedarf und die voraussichtlichen Nutzungslimits.
- Prüfe die datenschutzrechtlichen Anforderungen an Firebase Authentication, persistente Browser-Identifikatoren und die Datenschutzerklärung. Aktiviere keine zusätzliche einwilligungspflichtige Analyse oder Tracking-Funktion ohne geeigneten Einwilligungsmechanismus.

Bevorzuge eine Lösung innerhalb des bestehenden kostenlosen Spark-Tarifs, sofern dies den Anforderungen entspricht. Prüfe die aktuellen tarifabhängigen Voraussetzungen anhand der tatsächlich eingesetzten Dienste. Aktiviere kein Abrechnungskonto, keinen Blaze-Tarif und keine kostenpflichtigen Dienste eigenständig.

## 6. Build- und Hosting-Konfiguration

Überprüfe insbesondere `firebase.json`, `.firebaserc`, `package.json`, das Hosting-Verzeichnis, vorhandene Build-Ausgaben und Deployment-Skripte.

- Bestimme das tatsächlich zu veröffentlichende Verzeichnis. Verwende beispielsweise `dist` nur dann, wenn dies tatsächlich die vollständige Ausgabe des bestehenden Build-Prozesses darstellt.
- Falls kein Bundler erforderlich ist, kann auch die bestehende statische Verzeichnisstruktur verwendet werden.
- Veröffentliche keine `node_modules`, Testdateien, Quellkonfigurationen mit Geheimnissen, lokale Emulator-Daten, Debug-Artefakte, Git-Metadaten oder internen Entwicklungsaufträge.
- Prüfe, ob alle erforderlichen HTML-Dateien, JavaScript-Module, Stylesheets, Bilder, Schriften und sonstigen Assets enthalten sind.
- Prüfe, ob Cache-Header, Service Worker und vorhandene Offline-Funktionen mit neuen Versionen und URL-Pfaden kompatibel sind. Verhindere die dauerhafte Auslieferung veralteter App-Versionen.
- Erhalte vorhandene Hosting-Targets, Domainzuordnungen und relevante Redirects bzw. Rewrites. Überschreibe keine funktionierende Hosting-Konfiguration pauschal.
- Prüfe produktive Ausgaben auf versehentlich enthaltene Testkonfigurationen und lokale URLs.
- Prüfe, ob bestehende CI/CD-Prozesse oder Firebase-GitHub-Integrationen vorhanden sind. Verändere automatische Deployments nicht ungefragt und vermeide, dass ein Push unbeabsichtigt eine Live-Veröffentlichung auslöst.

## 7. Einheitliche Entwicklungsbefehle

Richte bei Bedarf konsistente npm-Skripte ein oder verwende die bereits vorhandenen Befehle weiter.

| Aufgabe | Beispielbefehl (an tatsächliches Projekt anpassen) |
|---|---|
| Abhängigkeiten installieren | `npm ci` |
| Entwicklungsserver starten | `npm run dev` |
| Produktions-Build erstellen | `npm run build` |
| Fertigen Build lokal prüfen | `npm run preview` |
| Emulatoren starten | `firebase emulators:start --only hosting,firestore,auth --project demo-rhea` |
| Automatisierte Tests ausführen | `npm test` bzw. vorhandenes Testskript |
| Online-Preview veröffentlichen | `firebase hosting:channel:deploy preview --project <PROJEKT-ID>` |
| Firestore-Regeln veröffentlichen | `firebase deploy --only firestore:rules --project <PROJEKT-ID>` |
| Hosting veröffentlichen | `firebase deploy --only hosting --project <PROJEKT-ID>` |

Die Befehle dienen als Orientierung und sind vor der Verwendung anhand der vorhandenen Konfiguration zu prüfen. Berücksichtige bei mehreren Hosting-Targets die gezielte Auswahl der vorgesehenen Site. Führe Preview- und Produktiv-Deployments ausschließlich nach ausdrücklicher Freigabe durch.

Die Einrichtung soll unter Windows im integrierten VS-Code-Terminal reproduzierbar funktionieren. Vermeide unnötige globale Abhängigkeiten, wenn eine projektlokal versionierte CLI sinnvoller ist. Verändere die PlatformIO-Toolchain durch die Node.js-Integration nicht.

## 8. Test- und Freigabeprozess

### 8.1 Lokale Tests

- Überprüfe den Git-Status und erhalte alle vorhandenen Benutzeränderungen.
- Ermittle den aktuellen Entwicklungsstand und führe vorhandene Builds und Tests aus.
- Teste die Landingpage und App im lokalen Entwicklungsserver.
- Teste Firestore und Authentication in einer isolierten Emulator-Umgebung.
- Teste Security Rules mit erlaubten und unerlaubten Anfragen, einschließlich konkurrierender Transaktionen, mehrfacher Klicks, fremder Benutzer-IDs, isolierter Counteränderungen und inkonsistenter Schreiboperationen.
- Teste die Anwendung bei fehlender Internetverbindung, nicht erreichbaren Emulatoren und fehlender Firebase-Konfiguration.
- Erstelle den fertigen Produktions-Build. Prüfe seine statische Auslieferbarkeit ohne laufenden Node.js-Entwicklungsserver. Ein statischer Testserver bzw. Hosting Emulator ist hierfür zulässig; die eigentliche Anwendung darf keinen Node.js-Backendprozess voraussetzen.
- Verwende für funktionale Backend-Tests des Builds eine isolierte Testkonfiguration. Prüfe den tatsächlichen Produktions-Build zusätzlich auf korrekte Zielkonfiguration und statische Auslieferbarkeit, ohne produktive Schreibzugriffe auszulösen.
- Teste direkte URL-Aufrufe, Neuladen von Unterseiten, Navigation, mobile Darstellung und Cache-Verhalten.
- Prüfe die BLE-Kompatibilität mit einem sicheren Browser-Kontext. Berücksichtige, dass localhost und HTTPS unterschiedliche Origins mit eigener lokaler Datenhaltung und Berechtigungen sind. Prüfe Browser- und Plattformunterstützung; leite aus einem erfolgreichen Desktop-Test keine allgemeine iOS-Kompatibilität ab.

### 8.2 Preview und produktive Veröffentlichung

Bereite einen konkreten Release-Plan vor. Dieser muss folgende Punkte enthalten:

1. Zielprojekt, Hosting-Target und vorgesehene URL eindeutig bestätigen.
2. Bestehende Live-Version, Hosting-Konfiguration und produktive Security Rules dokumentieren bzw. sichern, soweit die vorhandenen Berechtigungen dies ermöglichen.
3. Erforderliche Firebase-Dienste und Konfigurationsänderungen benennen.
4. Datenbankinitialisierung, Regeländerungen und Hosting-Deployment in einer kompatiblen Reihenfolge planen. Berücksichtige, dass Regeländerungen vor dem Hosting-Deployment auch die bisherige Live-Version betreffen können.
5. Erfolgreich geprüften Build und Teststatus dokumentieren.
6. Optional eine Online-Preview mit abgesicherten Backend-Zugriffen veröffentlichen, nachdem ich dies freigegeben habe.
7. Nach gesonderter Freigabe die erforderlichen produktiven Konfigurationsänderungen und das gezielte Hosting-Deployment ausführen.
8. Die Live-Version durch nicht destruktive Smoke-Tests überprüfen. Produktive Schreibtests nur nach gesonderter Freigabe und mit dokumentierter Bereinigung durchführen.
9. Wiederherstellung der vorherigen Hosting-Version und gegebenenfalls der vorherigen Security Rules vorbereiten. Berücksichtige, dass ein Hosting-Rollback weder Firestore-Daten noch Security Rules automatisch zurücksetzt.

Kein automatisches produktives Deployment, keine ungefragten Veröffentlichungen, keine destruktiven Git-Operationen und keine Änderungen an bestehenden produktiven Datenbeständen.

## 9. Projektzugriff und gemeinsame Verwaltung

Berücksichtige, dass der Zugriff inzwischen über individuelle Google-Konten erfolgen kann. Ein separates projektbezogenes Google-Konto oder eine spätere Google-Cloud-Organisation kann organisatorisch sinnvoll sein, ist für die aktuellen Entwicklungsaufgaben jedoch keine Voraussetzung.

- Verwende die bestehende Projekt-ID und individuelle IAM-Berechtigungen.
- Prüfe, welche minimal erforderlichen Berechtigungen für Hosting, Firestore, Authentication und gegebenenfalls App Check fehlen.
- Dokumentiere bei Bedarf die Schritte zur Vergabe dieser Berechtigungen durch einen berechtigten Projektinhaber.
- Führe keine Eigentümer-, Organisations-, Abrechnungs- oder Domainmigration durch. Eine solche Änderung ist ein separater organisatorischer Auftrag.
- Vermeide gemeinsam genutzte Passwörter und private Service-Account-Schlüssel.

## 10. Dokumentation und Abschluss

Aktualisiere die vorhandene technische Dokumentation sowie `FIREBASE_SETUP.md`, sofern diese Datei bereits existiert. Erstelle sie bei Bedarf. Vermeide doppelte, widersprüchliche Anleitungen.

Dokumentiere kompakt:

- Aktuellen Stand der Implementierung und bereits abgeschlossene Aufgaben aus den bisherigen Entwicklungsplänen.
- Tatsächlich vorhandene Firebase-Dienste, Projekt-ID, Hosting-Targets und festgestellte Berechtigungen, ohne Geheimnisse offenzulegen.
- Noch notwendige administrative Schritte und deren Ausführbarkeit über CLI bzw. Firebase Console.
- Node.js- und npm-Voraussetzungen, weitere benötigte Werkzeuge und exakte Befehle für lokale Entwicklung und Tests.
- Umgebungskonfiguration, Emulator-Anbindung und Schutz vor produktiven Testdaten.
- Produktions-Build, Hosting-Verzeichnis, URL-Struktur und Routing.
- Counter-Datenmodell, Initialisierung, Security Rules, Manipulationsgrenzen und Datenschutzanforderungen.
- Aktuelle Kosten- und Nutzungsvoraussetzungen der tatsächlich verwendeten Dienste.
- Preview-, Deployment- und Rollback-Anleitung.
- Durchgeführte Tests mit tatsächlichen Ergebnissen und noch offenen Prüfungen.
- Verbleibende Risiken und konkrete nächste Schritte.

Halte dich an die Programmierkonventionen des bisherigen Entwicklungsplans. Vermeide redundanten Code, unnötige Abhängigkeiten und tiefe Verschachtelungen. Setze alle technisch möglichen lokalen Änderungen aktiv in den Projektdateien um und führe geeignete Tests aus. Beschränke dich bei Cloud-Änderungen ohne Freigabe auf lesende Prüfungen, Vorbereitung und konkrete Anleitungen.

Die Aufgabe gilt als lokal abgeschlossen, sobald der Build reproduzierbar ist, die vorhandenen Seiten erhalten bleiben, die lokale Firebase-Integration isoliert getestet wurde und ein nachvollziehbarer Release-Plan vorliegt. Eine produktive Veröffentlichung und deren tatsächliche Funktion sind getrennt zu bewerten.
