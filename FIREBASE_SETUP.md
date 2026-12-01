# Firebase: Entwicklungsstand, Einrichtung und Release

Stand: 1. Dezember 2026. Maßgeblich ist das neue
[Entwicklungsupdate](Development%20plan/RHEA_DEVELOPMENT_UPDATE.md).
**Die Cloud wurde ausschließlich gelesen; keine Veröffentlichung oder produktive
Konfigurationsänderung wurde ausgeführt.** CLI-Anmeldung ist vorhanden. Es ist
kein neues Projekt und keine Anmeldung eines anderen Projektmitglieds nötig.

## 1. Tatsächlich geprüfter Bestand

| Bereich | Ergebnis der lesenden Prüfung |
|---|---|
| CLI-Konto | `info@drink-rhea.info`; bestehendes CLI-Login verwendet |
| Projekt | `rhea-119bb`, Projektnummer `669540813166`, ACTIVE |
| Hosting | Eine Default-Site `rhea-119bb`; keine zusätzlichen lokalen Targets |
| Domain | `drink-rhea.info`: Hosting, Eigentumsprüfung und Zertifikat aktiv |
| Web-App | Vorhandene App `Rhea`, ID `1:669540813166:web:5cb60a0e789ff4abdd197f` |
| Firestore | `(default)`, Standard Edition, Native, Standort `eur3`, freier Tier |
| Authentication | E-Mail/Passwort aktiviert; **Anonymous deaktiviert** |
| Auth-Domains | localhost und beide Firebase-Standarddomains; **drink-rhea.info fehlt** |
| Aktive Rules | Globales `allow read, write: if false`; keine überlappende Freigabe im gelesenen Ruleset |
| Zählerdokument | `rheaInterestStats/public` fehlt (404); keine einzelnen Interessenten oder Nutzerlisten gelesen |
| App Check | Firestore und Authentication jeweils UNENFORCED; kein Provider aktiviert oder geändert |
| Abrechnung | Kein Abrechnungskonto verknüpft, `billingEnabled: false` |
| Letztes Live-Release | `sites/rhea-119bb/releases/1796144295589000` |
| Bisherige Live-Version | `sites/rhea-119bb/versions/56280e1ea513524f`, 41 Dateien, 5.393.936 Byte |

Über `testIamPermissions` bestätigt: Projekt lesen; Hosting-Site lesen/ändern;
Rules lesen/erstellen/Release aktualisieren; Firestore-Datenbank lesen sowie
Dokument lesen/anlegen/ändern; Auth-Konfiguration lesen/ändern; App-Check-Services
lesen/ändern; Service-Usage lesen/aktivieren und IAM-Policy lesen. Das ist
**keine pauschale Behauptung einer Owner-Rolle** und kein vorweggenommener
Deployment-Erfolg. Bedingungen, Kontingente und Stand vor einem Release erneut
prüfen. Keine IAM-Bindings verändert.

APIs für Hosting, Firestore, Rules, Identity Toolkit und App Check sind bereits
vorhanden. Weitere aktivierte Projekt-APIs wurden nicht deaktiviert. Functions,
Cloud Run, App Hosting, Analytics, Extensions, Blaze und neue Cloud-Testprojekte
werden für diese Umsetzung nicht eingeführt.

## 2. Prüfungen wiederholen und Sicherung

```powershell
node --version
npm.cmd --version
npx.cmd firebase --version
npx.cmd firebase login:list
npx.cmd firebase projects:list
npx.cmd firebase hosting:sites:list --project rhea-119bb
npx.cmd firebase firestore:databases:list --project rhea-119bb
npx.cmd firebase apps:list --project rhea-119bb
npm.cmd run audit:firebase
```

[firebase-audit.mjs](scripts/firebase-audit.mjs) verwendet die vorhandene CLI-Sitzung
und ausschließlich lesende Verwaltungsabfragen einschließlich des nicht
verändernden IAM-Tests. Tokens verbleiben in CLI-Verwaltung/Arbeitsspeicher;
sie werden nicht ausgegeben oder in Berichten gespeichert. Das Skript nutzt
interne Hilfen der festgeschriebenen CLI 15.37.0; bei einem späteren CLI-Upgrade
erneut prüfen. Keine Service-Account-Schlüssel nötig.

Ignorierte lokale Sicherungen: `.cache/firebase-audit/report.json` enthält den
Metadatenbericht; `.cache/firebase-audit/production-ruleset.json` enthält die
Rules-Quelle. Sie werden **nicht ausgeliefert**. Vor einem freigegebenen Release
Audit erneut ausführen und die dann aktuelle Sicherung aufbewahren. Gelesener
Ruleset: `projects/rhea-119bb/rulesets/30c940e6-3b76-433f-8459-5ecc5aa1fcf3`.

## 3. Lokale Umgebung und reproduzierbare Befehle

Vorgesehen: Node.js **22.16+ innerhalb 22.x oder 24.x**, npm mit Lockfile-Unterstützung, projektlokale
Firebase CLI **15.37.0**, Java **21+** für den aktuellen Firestore-Emulator.
Tatsächlich vorhanden: Node **26.13.1**, npm **11.20.0**, globale/lokale CLI
**15.37.0**. `superstatic@10.0.0` der Firebase-Toolchain unterstützt Node 26 noch
nicht. Deshalb wählen die Windows-Helfer die vorhandene portable **Node 22.16.0**;
der npm-Installations-Dry-run und die Tests wurden damit ohne Engine-Warnung
geprüft. npm 11.20.0 kann über den Helfer mit dieser Laufzeit genutzt werden.
Die normale `.cmd`-Befehlsliste setzt eine unterstützte Node-Shell voraus.
Der Windows-Helfer unterstützt außerdem die vorhandene lokale Java-21-Laufzeit.
Keine systemweite Execution Policy oder PlatformIO-Toolchain geändert.

```powershell
npm.cmd ci
npm.cmd test              # Baut zuerst, dann JavaScript-/Buildtests
npm.cmd run check
npm.cmd run test:firestore
npm.cmd run dev           # Lokale Demo-Emulatoren, Hosting auf Port 5000
# Alternative mit vorhandenen portablen Laufzeiten:
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/run-npm.ps1 ci
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/run-npm.ps1 test
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/run-firebase.ps1 -Action test

# Normale statische Vorschau ohne Backendzugriff:
npm.cmd run build
npm.cmd run preview       # http://127.0.0.1:4173
```

Java ggf. über `JAVA_HOME`/PATH bereitstellen. Bereits laufende Emulatoren vor
automatischen Tests beenden, falls dieselben Ports belegt sind. `.cmd` umgeht
blockierte globale npm-/Firebase-PS1-Dateien ohne Änderung der Execution Policy.
Vorhandenes Lockfile verwenden, keine pauschalen Paket-Upgrades.

Node ist ausschließlich Build-, Test-, Paket- und Vorschauwerkzeug. Die fertige
Website braucht **keinen Node-Backendprozess**, kein Express und kein SSR.
Klassisches Firebase Hosting reicht einschließlich der selbständigen 3D-Ansicht.

## 4. Explizite Umgebungen und Schutz vor Testdaten

| Build | Befehl | Backendverhalten |
|---|---|---|
| Emulator | `npm run build:emulators` / `npm run dev` | Nur `demo-rhea-interest`, Auth 9099, Firestore 8080, ausschließlich Loopback |
| Preview | `npm run prepare:preview` | Counter, Auth und App Check deaktiviert; Website/App/3D nutzbar |
| Production | `npm run build` | Bestehendes Projekt plus exakte erlaubte Hosting-Domains; derzeit `enabled: false` |

Der Build definiert `__RHEA_BUILD_MODE__`, verlässt sich also nicht allein auf den
Hostnamen. Produktions-/Preview-Bundles entfernen die projektspezifische
Demo-Konfiguration und Emulator-Verbindungspfade beim Bauen. Backendtests nutzen
niemals produktive Daten. Ohne Emulatoren bleibt der Stand unbestätigt und die
Aktion gesperrt; kein Produktions-Fallback. `dist/interest-build.json` zeigt den Modus.

Die öffentliche Konfiguration der **vorhandenen** Web-App ist in
[config.js](assets/js/interest/config.js) eingetragen. Sie ist kein Geheimnis und
ersetzt keine Rules. `enabled` bleibt bis zur freigegebenen Einrichtung `false`.
Produktiv erlaubt: `drink-rhea.info`, `rhea-119bb.web.app` und
`rhea-119bb.firebaseapp.com`; temporäre Channel-Hosts sind nicht darunter.
Eine Preview mit produktivem Bundle wäre dadurch ebenfalls gesperrt.

Hosting-Preview-Channels teilen grundsätzlich die Backend-Ressourcen des Projekts.
Deshalb verwendet unsere explizite Preview **keinen Counter-Backendzugriff**.
Eine eigene Cloud-Testumgebung wäre gesondert freizugeben.
[Firebase-Preview-Verhalten](https://firebase.google.com/docs/hosting/test-preview-deploy).

Trinkhistorie, Sensor-/Kalibrierdaten, Notizen und App-Einstellungen bleiben lokal.
localhost und HTTPS sind verschiedene Origins mit eigener Speicherung und
Bluetooth-Berechtigung. Keine ungeplante Cloud-Synchronisierung.

## 5. Datenmodell und Rules

| Dokument | Felder |
|---|---|
| `rheaInterestStats/public` | `count`: Integer ≥ 0; `schemaVersion`: 1; `updatedAt`: Timestamp |
| `rheaInterestEntries/{Auth-UID}` | `schemaVersion`: 1; `createdAt`: serverseitiger Timestamp |

Den Zähler nach Freigabe **einmalig administrativ** mit `count: 0`, `schemaVersion: 1`
und aktuellem Timestamp anlegen, aber nur falls weiterhin keine Interessen/kein
Zähler existieren. Nicht blind zurücksetzen. Einträge entstehen erst durch einen
bewussten Klick. Rücknahme löscht den Eintrag; erneutes Interesse erhält einen
neuen Zeitpunkt. Zeitstatistik ist daher nur für **noch aktive** Interessen verfügbar.

[firestore.rules](firestore.rules) erlaubt öffentlichen direkten Zugriff nur auf
die Summe. Eigene Einträge sind direkt lesbar; Listen, fremde Einträge, Updates
von Eintragsfeldern sowie Erstellen/Löschen des Zählers durch Clients sind verboten.
Eintragserstellung/-löschung und exakt +1/−1 bedingen einander in derselben
atomaren Operation. Serverzeit, vollständige Feldlisten, Schema und Zahlenbereich
werden geprüft. Transaktionen halten Eintrag und Summe konsistent.

Die aktuell gelesenen produktiven Rules verweigern alles. Die vorbereitete Datei
erhält dieses Verbot für andere Pfade und ergänzt ausschließlich zwei Collections.
**Vor Veröffentlichung erneut vergleichen:** inzwischen ergänzte Rules eng
begrenzt zusammenführen und testen. Überlappende allgemeine Erlaubnisse würden
restriktivere Matches überstimmen.
[Überlappende Rules](https://firebase.google.com/docs/firestore/security/rules-structure#overlapping_match_statements).
Kein zusätzlicher Index nötig; vorhandene Indexkonfigurationen beibehalten.

Die benannte Firebase-Instanz der Interessenfunktion wechselt keine bestehenden
App-Sitzungen. Anmeldung erst bei Nutzung bzw. Wiederherstellung einer zuvor
erlaubten Sitzung. Ein nicht anonymes/verknüpftes Konto wird durch die
Kennungslöschfunktion ausdrücklich nicht gelöscht; im Emulator getestet.

## 6. Noch freizugebende produktive Einrichtung

**Nicht ausgeführt.** Keine weitere Dienstaktivierung oder Tarifänderung nötig.
Nach ausdrücklicher Freigabe sind konkret erforderlich:

1. Datenschutz und Löschprozess abschließen (Abschnitt 9).
2. Authentication → Sign-in method → **Anonymous aktivieren**; bestehende
   E-Mail/Passwort-Anmeldung und andere Einstellungen erhalten.
3. Authentication → Settings → Authorized domains: **`drink-rhea.info` ergänzen**,
   keine bestehenden Domains entfernen. Nur genutzte weitere Domains ergänzen.
   [Anonyme Anmeldung](https://firebase.google.com/docs/auth/web/anonymous-auth).
4. Fehlendes Zählerdokument mit den oben genannten Typen anlegen.
5. Erneut gelesene Rules vergleichen und ausschließlich Firestore-Rules
   veröffentlichen. Das betrifft sofort auch die bisherige Live-Website;
   andere Pfade bleiben gesperrt. Dort funktioniert bisher kein produktiver Counter.
6. Lokal `enabled: true` setzen, Produktions-Build und Tests erstellen und nach
   **gesonderter Hosting-Freigabe** genau die vorhandene Site veröffentlichen.

Die bestätigten Rechte erlauben die technische Vorbereitung. Die konkreten
Console-Schritte ersetzen keine Freigabe; ungefragte schreibende Admin-Aufrufe
wurden bewusst nicht ausgeführt.

## 7. Release-Plan: Preview, Produktion und Rollback

Ziel: Projekt **rhea-119bb**, Site **rhea-119bb**, keine lokalen Targets,
URL **https://drink-rhea.info**. Kein neuer Domain-/Organisations-/Kontenumzug.
Vor jedem Release Audit/Sicherung erneuern, lokalen Diff prüfen und einen
nachvollziehbaren Versionsstand sichern. Teamänderungen erhalten.

**Optional, erst nach Preview-Freigabe:**

```powershell
npm.cmd run prepare:preview
npx.cmd firebase hosting:channel:deploy rhea-review --expires 7d --project rhea-119bb --config firebase.preview.generated.json
```

Die lokale Vorbereitung erzeugt eine ignorierte Konfigurationskopie aus der
vorhandenen Hosting-Konfiguration. Targets, Pfade, Header und weitere Hooks
bleiben erhalten; nur der eigene Guard erwartet Preview. Die originale
`firebase.json` wird dabei nicht überschrieben. Das Skript veröffentlicht nichts.
Channel-URL erst aus der CLI-Ausgabe übernehmen, nicht erfinden.

**Erst nach Einrichtungsfreigabe und anschließend Hosting-Freigabe:**

```powershell
# Nach Datenschutzprüfung, Auth-Einrichtung und Initialisierung:
npm.cmd run audit:firebase
npm.cmd run test:firestore
npx.cmd firebase deploy --only firestore:rules --project rhea-119bb
# enabled: true lokal setzen, dann normalen Build erzeugen:
npm.cmd test
npm.cmd run check
npm.cmd run build
npx.cmd firebase deploy --only hosting --project rhea-119bb
```

Der produktive Guard verweigert Preview-/Emulator-Builds; der generierte
Preview-Guard verweigert Produktions-/Emulator-Builds. Keine automatische CI/CD-
Konfiguration oder GitHub-Deployment-Datei wurde im Repository gefunden oder
eingerichtet. Keine bestehende Automatisierung verändert.

Danach zunächst nicht schreibende Live-Smoke-Tests: URL-Tabelle, Assets, echte
Summe/Fehlerhinweis, App, Bilder und 3D. Produktive Schreibtests brauchen eine
**eigene** Freigabe mit Testkennung, Rücknahme und Kontolöschung. Vorher keine
produktiven Testkonten oder Testinteressen anlegen.

Rollback: gesicherte Version in der Hosting-Console wiederherstellen, derzeit
Version `56280e1ea513524f`. Rules separat anhand gesicherter Quelle zurücksetzen.
Hosting-Rollback setzt weder Rules noch Daten zurück. Anonymous deaktivieren
löscht keine bestehenden Sitzungen/Einträge. Kein Counter-Reset, keine
Collection-Löschung. Alternativ `enabled: false` mit freigegebenem Hosting-Build,
während Daten und Rules erhalten bleiben.

## 8. Hosting, URLs, Bilder und Cache

| Bisherige URL | Weiterhin erreichbar / kanonischer Pfad |
|---|---|
| `/`, `/index`, `/index.html` | Landingpage `/` |
| `/app`, `/app/`, `/app.html` | App `/app` |
| `/shop`, `/shop/`, `/shop.html` | Produktseite `/shop` |
| `/legal`, `/legal/`, `/legal.html` | Impressum und Datenschutz `/legal` |
| `/rhea-hero`, `/rhea-hero/`, `/rhea-hero.html` | Designstudien `/rhea-hero` |
| Neu: `/RHEA-3D`, `/RHEA-3D.html` | Eigenständige 3D-Ansicht `/RHEA-3D` |
| Unbekannter Pfad | Vorhandene `404.html`, Status 404 |

Hosting-Verzeichnis bleibt **dist**. Clean URLs, Slash-Normalisierung,
`/index` → `/`, Domain und Site bleiben erhalten. Der bisher produktive Catch-all-
Rewrite auf `/404.html` entfällt im vorbereiteten Release, damit die natürliche
Fehlerseite den korrekten Status liefert. Kein SPA-Rewrite.
[Hosting-Routing](https://firebase.google.com/docs/hosting/full-config).

Sicherheitsheader bleiben erhalten. HTML und unversionierte JS-/CSS-Dateien werden vor
Wiederverwendung revalidiert, damit neue HTML-Dateien nicht alte Modulimporte
laden. Hash-benannte Interest-Chunks erhalten langfristigen immutable-Cache;
Bilder behalten ihr Cache-Verhalten. Kein Service Worker registriert. Der lokale
statische Server setzt `no-store`.

Ausgeliefert: sämtliche Seiten, benötigte Bundles/CSS, verwendete Wortmarke, acht
freigegebene WebP-Dateien und `RHEA-3D.html`. Keine alten Produktbilder,
Paket-Einbindungsanleitung, Tests, Firmware, Toolchains, Cloud-Sicherungen oder
Entwicklungsaufträge. Originalquellen bleiben erhalten. Der Shop lädt WebGL erst
per Klick, synchronisiert Schwarz/Weiß und entlädt den iframe beim Schließen.
Keine externe 3D-Bibliothek nötig.

## 9. Datenschutz, Kosten und Betriebsgrenzen

Die Ergänzung in [legal.html](legal.html#produktinteresse) bleibt als vor der
Aktivierung rechtlich zu prüfende Vorbereitung gekennzeichnet: tatsächlicher
Verantwortlicher, Rechtsgrundlage/Einwilligung, Google-Verträge, Empfänger/Transfers,
konkrete Fristen und Löschprozess. Tatsächlicher Datenbankstandort: **eur3**.
Keine eigene IP-Liste, keine Analytics-/Werbeintegration. Provider können
technische Protokolle verarbeiten. [§ 25 TDDDG](https://www.gesetze-im-internet.de/ttdsg/__25.html).

Interessen-Einwilligung ist von der allgemeinen Cookie-Auswahl getrennt.
Rücknahme löscht den Eintrag und reduziert die Summe; die Kennung bleibt.
Widerruf/Kennungslöschung nimmt zuerst das Interesse zurück und löscht anschließend
das **anonyme** Konto und lokale Einwilligung. Fehler werden nicht als Abschluss
ausgegeben. Verknüpfte Konten bleiben erhalten. App-Daten-zurücksetzen betrifft
kein Firestore.

Eine UID ist keine Person: weitere Profile/Geräte/gelöschte Browserdaten können
weitere Kennungen erzeugen. Nach Kennungsverlust kann ein Eintrag nicht sicher
zugeordnet werden. Der Zähler zeigt Bekundungen, keine verifizierten Menschen
oder Bestellungen. Für verwaiste Einträge/ungenutzte Konten einen administrativen
Löschprozess festlegen. Konten nicht unabhängig von zugehörigen Interessen
automatisch bereinigen. Keine automatische Fristlöschung eingerichtet.

Abrechnung wurde nicht aktiviert. Die Basis braucht Hosting, Firestore und
anonyme Auth, keine Functions. Firestore-Freikontingente: 1 GiB Speicher,
50.000 Reads/Tag, 20.000 Writes/Tag, 20.000 Deletes/Tag, 10 GiB ausgehender
Transfer/Monat für eine berechtigte Datenbank. TTL/PITR/Backups und Restore sind
keine kostenlosen Zusatzfunktionen. [Aktuelle Limits](https://firebase.google.com/docs/firestore/quotas).
Hosting-/Auth-Kontingente und gemeinsame Projektnutzung zusätzlich beobachten.

Ein Interesse liest Eintrag/Summe und schreibt beide. Rücknahme löscht den
Eintrag und schreibt die Summe. Live-Updates an viele Besucher, Rules-Zugriffe
und Transaktionswiederholungen verbrauchen zusätzliche Zugriffe. Das gemeinsame
Zählerdokument kann bei hoher Last zum Engpass werden. Keine Garantie unbegrenzt
kostenloser Nutzung, keine ungefragte Abrechnungsänderung.

App Check bleibt optional und UNENFORCED. Vorbereitet: reCAPTCHA v3 nach eigener
Aktivierung/Einwilligung. Vor Einsatz Provider/Domain, Datenschutz, Tarif und
Kontingente prüfen. Nur den öffentlichen Site Key in `appCheckSiteKey` eintragen;
geheimen Schlüssel nur in der Console verwalten. Erst Metriken und reale Domain
testen, Enforcement danach gesondert freigeben. Die erste Aktivierung bekundet
noch kein Interesse. App Check verhindert nicht jede Automatisierung/Mehrfachkennung.
[App-Check-Einrichtung](https://firebase.google.com/docs/app-check/web/recaptcha-provider).

## 10. Prüfstatus und verbleibende Freigaben

Lokal erfolgreich: **33 JavaScript-/Buildtests, 10 Auth-/Firestore-/Hostingtests,
17 Firmware-Simulationsgruppen plus Runtime-Integration, beide Firmware-Builds.**
Preview lokal gebaut und auf gesperrtes Backend geprüft. Browser-/Paketprüfungen
stehen im aktuellen [Entwicklungsbericht](docs/DEVELOPMENT_STATUS.md). Softwaretests
ersetzen keine Hardware-, iOS-, Messgenauigkeits- oder Produktfreigabe.

Offen: freizugebende Cloud-Einrichtung, rechtliche Vervollständigung, optionale
Online-Preview, Hosting-Release und ggf. produktive Schreibtests. Diese Freigaben
sind unabhängig. Keine privaten Zugangsdaten anderer Projektmitglieder nötig.
