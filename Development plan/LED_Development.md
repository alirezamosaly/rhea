# RHEA: Mehrfarbige LED-Muster, Effect Engine und App-Integration

## 1. Projektkontext und Zielsetzung

RHEA verfügt über einen adressierbaren WS2812-RGB-LED-Ring, der über einen Seeed Studio XIAO ESP32-S3 angesteuert wird.

Zum bisherigen Entwicklungsstand werden sämtliche LEDs gemeinsam angesprochen. Dadurch können bisher hauptsächlich einheitliche Farben dargestellt werden.

Erweitere die bestehende Firmware und RHEA-Web-App um eine modulare, konfigurierbare und ressourcenschonende Steuerung mehrfarbiger und dynamischer LED-Muster.

Berücksichtige sämtliche bestehenden Entwicklungsanforderungen, insbesondere aus:

- `RHEA_DEVELOPMENT_PLAN.md`
- `RHEA_DEVELOPMENT_UPDATE.md`

Sofern diese Dateien im Workspace vorhanden sind, verwende sie als Grundlage für die weitere Implementierung.

Ziel ist die individuelle Ansteuerung sämtlicher LEDs des Rings zur Darstellung statischer und dynamischer Lichteffekte.

Die Berechnung und kontinuierliche Aktualisierung der LED-Muster soll vollständig durch die Firmware des XIAO erfolgen.

Die Web-App übernimmt ausschließlich die Auswahl, Konfiguration, Vorschau und Übertragung der Effektparameter sowie die Anzeige des aktuellen LED-Zustands.

---

## 2. Bestandsaufnahme

Analysiere zunächst die bestehende Firmware und Web-App.

Überprüfe insbesondere:

- Aktuelle LED-Bibliothek
- Initialisierung des WS2812-Rings
- Tatsächlich konfigurierte Anzahl der LEDs
- Aktuelle Pinbelegung
- Farbformat und Farbreihenfolge des LED-Rings
- Bestehende LED-Steuerung
- Vorhandene Helligkeitsbegrenzungen
- Bestehende BLE-Befehle zur LED-Steuerung
- Vorhandene BLE-Services, Characteristics und UUIDs
- Aktuelle LED-Einstellungen innerhalb der Web-App
- Bestehende Erinnerungs- und Ereignislogik
- Vorhandene Speichermechanismen für Benutzereinstellungen
- Bestehende Projektarchitektur und Programmierkonventionen

Übernimm die tatsächlich vorhandene Hardwarekonfiguration.

Verändere keine Pinbelegungen, LED-Anzahlen oder elektrischen Grenzwerte aufgrund älterer Entwicklungsanforderungen.

Erhalte die bereits funktionierende LED-Ansteuerung und BLE-Kommunikation.

Prüfe, welche Funktionen bereits implementiert sind, bevor neue Komponenten erstellt werden.

---

## 3. Übergeordnete Systemarchitektur

Entwickle eine Architektur mit folgender Verantwortungsverteilung:

### RHEA-Web-App

- Auswahl des LED-Musters
- Konfiguration der Farben
- Konfiguration der Geschwindigkeit
- Konfiguration der Helligkeit
- Konfiguration der Laufrichtung
- Konfiguration der Dauer und Wiederholungen
- Animierte Vorschau des LED-Rings
- Übertragung der Effektparameter über BLE
- Anzeige des aktuell aktiven Effekts
- Speicherung benutzerdefinierter Einstellungen

### XIAO ESP32-S3

- Empfang und Validierung der Effektparameter
- Verwaltung des aktiven Effekts
- Berechnung der individuellen Farben sämtlicher LEDs
- Kontinuierliche Aktualisierung dynamischer Effekte
- Ansteuerung des WS2812-Rings
- Zeitsteuerung
- Priorisierung unterschiedlicher Lichtsignale
- Helligkeits- und Strombegrenzung
- Verwaltung temporärer Effekte
- Wiederherstellung vorheriger Effekte
- Autonomer Betrieb ohne aktive BLE-Verbindung

### WS2812-LED-Ring

- Individuelle Darstellung der durch den XIAO berechneten Farbwerte

Die Web-App darf für gewöhnliche Animationen keine kontinuierlichen Farbwerte einzelner LEDs über BLE übertragen.

Sende bei der Auswahl oder Änderung eines Musters einen einmaligen Steuerbefehl mit sämtlichen relevanten Effektparametern.

Der XIAO berechnet alle weiteren Animationszustände selbstständig.

Eine kontinuierliche BLE-Verbindung darf für die Ausführung eines bereits gestarteten LED-Musters nicht erforderlich sein.

---

## 4. Zu implementierende LED-Muster

Implementiere zunächst ausschließlich die nachfolgend definierten acht LED-Muster.

Verwende eindeutige und zentral definierte Effekt-IDs.

Die vorgeschlagenen Bezeichnungen können an vorhandene Namenskonventionen angepasst werden.

### 4.1 Rainbow

**Effekt-ID:** `RAINBOW`

Ein kontinuierlicher RGB-Farbverlauf über den gesamten LED-Ring.

Jede LED stellt abhängig von ihrer Position einen anderen Farbton dar. Der Farbverlauf rotiert gleichmäßig um den Ring.

Anforderungen:

- Darstellung des vollständigen Farbspektrums
- Fließende Übergänge zwischen benachbarten LEDs
- Kontinuierliche Rotation
- Einstellbare Geschwindigkeit
- Einstellbare Laufrichtung
- Einstellbare Helligkeit
- Nahtloser Übergang beim vollständigen Umlauf

Verwende nach Möglichkeit eine effiziente HSV-basierte Farbberechnung.

Eine feste Farbtabelle für sämtliche Animationszustände soll vermieden werden.

**Konfigurierbare Parameter:**

- Helligkeit
- Geschwindigkeit
- Laufrichtung
- Optional Sättigung
- Dauer
- Wiederholungen

### 4.2 Color Wave

**Effekt-ID:** `COLOR_WAVE`

Eine kontinuierlich um den Ring wandernde Farbwelle aus mindestens zwei frei wählbaren Farben.

Die Farben gehen fließend ineinander über.

Anforderungen:

- Mindestens zwei konfigurierbare Farben
- Optional erweiterbare Farbpalette
- Fließende Farbinterpolation
- Kontinuierliche Bewegung der Farbwelle
- Einstellbare Geschwindigkeit
- Einstellbare Laufrichtung
- Nahtloser Übergang am Ende des Rings

Beispielhafte Farbpaletten:

- Cyan und Violett
- Blau und Grün
- Rot und Orange
- Pink und Blau

**Konfigurierbare Parameter:**

- Primärfarbe
- Sekundärfarbe
- Optional weitere Farben
- Helligkeit
- Geschwindigkeit
- Laufrichtung
- Dauer
- Wiederholungen

### 4.3 Breathing

**Effekt-ID:** `BREATHING`

Ein sanftes, periodisches Auf- und Abblenden der LEDs.

Der Effekt soll sowohl mit einer einheitlichen Farbe als auch mit einem mehrfarbigen Farbverlauf funktionieren.

Anforderungen:

- Gleichmäßige Helligkeitsänderung
- Sanftes Aufblenden
- Sanftes Abblenden
- Vermeidung abrupter Helligkeitssprünge
- Optional unterschiedliche Farben entlang des Rings
- Einstellbare minimale und maximale Helligkeit
- Einstellbare Dauer eines vollständigen Atemzyklus

Verwende eine geeignete sinusförmige oder vergleichbare Helligkeitsfunktion.

Die Berechnung soll eine möglichst gleichmäßige visuelle Helligkeitsänderung ermöglichen.

**Konfigurierbare Parameter:**

- Primärfarbe
- Optional Sekundärfarbe
- Optional Farbpalette
- Minimale Helligkeit
- Maximale Helligkeit
- Geschwindigkeit bzw. Zyklusdauer
- Dauer
- Wiederholungen

Der Effekt soll sich insbesondere zur Darstellung von Trinkerinnerungen eignen.

### 4.4 Comet

**Effekt-ID:** `COMET`

Ein um den LED-Ring wandernder Lichtpunkt mit einem nachlaufenden, kontinuierlich verblassenden Schweif.

Anforderungen:

- Heller Hauptlichtpunkt
- Einstellbare Schweiflänge
- Sanft abnehmende Helligkeit innerhalb des Schweifs
- Optional unterschiedliche Farben für Hauptlichtpunkt und Schweif
- Nahtlose Bewegung über den Übergang zwischen letzter und erster LED
- Einstellbare Geschwindigkeit und Laufrichtung
- Optional konfigurierbare Hintergrundfarbe

Die Farben und Helligkeitswerte des Schweifs sollen laufend anhand des Abstands zum Hauptlichtpunkt berechnet werden.

Vermeide die Speicherung vollständiger Animationssequenzen.

**Konfigurierbare Parameter:**

- Farbe des Hauptlichtpunkts
- Farbe des Schweifs
- Hintergrundfarbe
- Schweiflänge
- Helligkeit
- Geschwindigkeit
- Laufrichtung
- Dauer
- Wiederholungen

### 4.5 Static Gradient

**Effekt-ID:** `STATIC_GRADIENT`

Ein statischer, mehrfarbiger Farbverlauf über den LED-Ring.

Anforderungen:

- Mindestens zwei frei wählbare Farben
- Optional zusätzliche Farben
- Gleichmäßige Farbinterpolation
- Individuelle Farbzuordnung zu den einzelnen LEDs
- Möglichst fließender Übergang zwischen sämtlichen Farbbereichen
- Bei zyklischer Darstellung fließender Übergang zwischen letzter und erster Farbe

Berücksichtige die geschlossene Geometrie des LED-Rings.

Ermögliche gegebenenfalls die Auswahl zwischen einem zyklischen und einem gerichteten Farbverlauf.

Der Effekt besitzt keine zeitabhängige Animation.

Die LED-Farben müssen daher lediglich bei einer Änderung der Effektparameter oder einer Wiederherstellung des Effekts neu berechnet werden.

**Konfigurierbare Parameter:**

- Primärfarbe
- Sekundärfarbe
- Optional weitere Farben
- Helligkeit
- Optional Startposition des Farbverlaufs
- Optional Verlaufsrichtung
- Dauer

### 4.6 Aurora

**Effekt-ID:** `AURORA`

Ein langsam fließender, organischer Lichteffekt, der an Polarlichter erinnert.

Der Effekt soll insbesondere durch sanfte Übergänge zwischen Blau-, Grün-, Türkis- und Violetttönen geprägt sein.

Anforderungen:

- Mehrfarbige, langsam wandernde Lichtbereiche
- Fließende Farb- und Helligkeitsänderungen
- Möglichst organisches Erscheinungsbild
- Überlagerung mehrerer zeit- und positionsabhängiger Farb- oder Helligkeitswellen
- Keine abrupten zufälligen Farbwechsel
- Einstellbare Geschwindigkeit
- Optional individuelle Farbpalette

Standardfarbpalette:

- Blau
- Türkis
- Grün
- Violett

Verwende eine ressourcenschonende Implementierung.

Eine Kombination einfacher periodischer Funktionen ist gegenüber einer aufwendigen Simulation zu bevorzugen, sofern ein vergleichbares visuelles Ergebnis erreicht werden kann.

**Konfigurierbare Parameter:**

- Farbpalette
- Helligkeit
- Geschwindigkeit
- Optional Intensität der Helligkeitsvariation
- Optional Laufrichtung
- Dauer
- Wiederholungen, sofern sinnvoll definierbar

Der Effekt soll sich insbesondere als dekorative Hintergrundbeleuchtung eignen.

### 4.7 Progress

**Effekt-ID:** `PROGRESS`

Ein segmentbasierter Effekt zur Darstellung eines prozentualen Fortschritts.

Die Anzahl der aktiven LEDs entspricht dem jeweiligen Fortschrittswert.

Anforderungen:

- Fortschrittswerte zwischen 0 und 100 Prozent
- Automatische Umrechnung auf die tatsächlich vorhandene LED-Anzahl
- Frei wählbare Farbe für den erreichten Fortschritt
- Frei wählbare Hintergrundfarbe für den verbleibenden Bereich
- Optional Farbverlauf innerhalb des aktiven Bereichs
- Einstellbare Startposition
- Einstellbare Laufrichtung
- Optional animierter Übergang zwischen zwei Fortschrittswerten
- Optionale anteilige Helligkeit der letzten aktiven LED zur feineren Darstellung zwischen zwei Segmenten

Der Progress-Effekt soll unterschiedliche Datenquellen unterstützen.

**A. Manueller Fortschritt**

Ein frei wählbarer Prozentwert wird über die Web-App an den XIAO übertragen.

**B. Aktueller Füllstand**

Der Fortschritt entspricht dem durch die Firmware ermittelten Füllstand.

**C. Tägliches Trinkziel**

Der Fortschritt entspricht dem Verhältnis zwischen bisher erfasster Trinkmenge und individuellem Tagesziel.

**D. Kalibrierungsfortschritt**

Der Fortschritt entspricht dem aktuellen Stand der Kalibrierung.

Verwende für diese Datenquellen eindeutige Bezeichnungen, beispielsweise:

- `MANUAL`
- `WATER_LEVEL`
- `DAILY_GOAL`
- `CALIBRATION`

Bei intern verfügbaren Datenquellen soll der XIAO den Fortschritt selbstständig aktualisieren.

Eine kontinuierliche BLE-Übertragung ist hierfür nicht erforderlich.

Falls notwendige Informationen ausschließlich in der App verfügbar sind, sollen nur relevante Änderungen des Fortschrittswerts übertragen werden.

Ungültige oder unbekannte Messwerte dürfen nicht als 0 Prozent interpretiert werden.

Definiere ein geeignetes Verhalten für nicht verfügbare Datenquellen, beispielsweise das Halten des letzten gültigen Werts mit entsprechender Statuskennzeichnung oder die temporäre Deaktivierung des Effekts.

**Konfigurierbare Parameter:**

- Datenquelle
- Manueller Fortschrittswert, sofern relevant
- Primärfarbe
- Hintergrundfarbe
- Optional weitere Verlaufsfarben
- Helligkeit
- Startposition
- Laufrichtung
- Optional Übergangsgeschwindigkeit
- Dauer

### 4.8 Solid Color

**Effekt-ID:** `SOLID_COLOR`

Eine einheitliche, frei wählbare Farbe über sämtliche LEDs.

Diese Funktion entspricht grundsätzlich der bisherigen LED-Steuerung und muss vollständig erhalten bleiben.

Anforderungen:

- Einheitliche Farbe
- Einstellbare Helligkeit
- Optional zeitlich begrenzte Darstellung
- Kompatibilität mit bisherigen BLE-Farbbefehlen
- Integration in die gemeinsame Effect Engine

Da es sich um einen statischen Effekt handelt, sollen LED-Daten nur bei tatsächlichen Änderungen oder einer Wiederherstellung des Effekts geschrieben werden.

**Konfigurierbare Parameter:**

- Farbe
- Helligkeit
- Dauer

---

## 5. Effect Engine innerhalb der Firmware

Implementiere eine zentrale Effect Engine zur Berechnung sämtlicher LED-Muster.

Eine mögliche funktionale Aufteilung ist:

- `LedController`
- `LedEffectEngine`
- `LedEffectConfig`
- `LedEffectType`
- `LedEffectState`
- `LedEffectPriority`
- Gemeinsame Farb- und Interpolationsfunktionen

Die Namen und die Anzahl der Komponenten dienen als Orientierung.

Integriere die Implementierung in die bestehende Projektarchitektur.

Erzeuge keine unnötigen Abstraktionsebenen oder zusätzlichen Klassen.

### 5.1 Verantwortlichkeiten

**LedController:**

- Initialisierung des LED-Rings
- Physische Ansteuerung der LEDs
- Verwaltung des LED-Puffers
- Anwendung der Helligkeitsbegrenzung
- Anwendung einer geeigneten Strombegrenzung
- Übertragung der berechneten Farben an den LED-Ring

**LedEffectEngine:**

- Verwaltung des aktiven Effekts
- Berechnung der Animationszustände
- Berechnung der individuellen LED-Farben
- Verwaltung der Effektparameter
- Verwaltung des zeitlichen Fortschritts
- Starten, Stoppen und Wechseln von Effekten
- Verwaltung temporärer Effekte
- Wiederherstellung unterbrochener Effekte

**Gemeinsame Hilfsfunktionen:**

- RGB-Farbinterpolation
- HSV-Farbberechnung
- Farbpaletteninterpolation
- Helligkeitsskalierung
- Zyklische Positionsberechnung
- Berechnung von Abständen auf dem LED-Ring
- Zeitabhängige Animationsfunktionen

Vermeide mehrfach implementierte Farb- und Animationsberechnungen.

### 5.2 Nicht blockierende Ausführung

Sämtliche LED-Effekte müssen nicht blockierend ausgeführt werden.

Verwende geeignete zeitbasierte Aktualisierungen, beispielsweise mittels `millis()` oder vorhandener Zeitsteuerungsmechanismen.

Verwende keine blockierenden `delay()`-Aufrufe zur Steuerung der Animationen.

Die folgenden Funktionen müssen während einer LED-Animation weiterhin ausgeführt werden können:

- MPR121-Sensorerfassung
- MMA8451-Bewegungserfassung
- Füllstandsberechnung
- Ereigniserkennung
- BLE-Kommunikation
- Erinnerungslogik
- Kalibrierung
- Datenspeicherung
- Systemdiagnose

Berücksichtige Überläufe der verwendeten Zeitgeber.

Die Geschwindigkeit eines Effekts soll von der tatsächlich vergangenen Zeit abhängen und möglichst unabhängig von Schwankungen der Hauptschleife bleiben.

### 5.3 Aktualisierungsrate

Verwende eine konfigurierbare maximale Aktualisierungsrate für dynamische Effekte.

Als vorläufiger Ausgangspunkt kann eine Bildrate von etwa 30 Bildern pro Sekunde verwendet werden.

Prüfe, welche Aktualisierungsrate für den verwendeten LED-Ring und die übrigen Firmwarefunktionen sinnvoll ist.

Vermeide unnötige LED-Aktualisierungen.

Statische Effekte sollen grundsätzlich nur bei einer Änderung der Farbwerte erneut an den LED-Ring übertragen werden.

Verwende die vorhandene LED-Bibliothek weiter, sofern diese geeignet ist.

Prüfe, ob die bisherige Hardwareansteuerung mit der parallelen BLE-Kommunikation vereinbar ist und welche Hardwareperipherie die verwendete Bibliothek nutzt.

### 5.4 Effektparameter

Entwickle ein gemeinsames Datenmodell für die Effektkonfiguration.

Dieses kann beispielsweise folgende Eigenschaften enthalten:

- Effekt-ID
- Primärfarbe
- Sekundärfarbe
- Farbpalette
- Helligkeit
- Minimale Helligkeit
- Geschwindigkeit
- Laufrichtung
- Dauer
- Wiederholungen
- Startposition
- Schweiflänge
- Hintergrundfarbe
- Fortschrittswert
- Fortschrittsdatenquelle

Verwende nur Parameter, die für den jeweiligen Effekt relevant sind.

Definiere sinnvolle Standardwerte.

Begrenze sämtliche Eingabewerte auf zulässige Bereiche.

Vermeide unbeschränkt große Farbpaletten oder dynamisch anwachsende Konfigurationsstrukturen.

### 5.5 Dauer und Wiederholungen

Unterstütze:

- Dauerhafte Effekte
- Zeitlich begrenzte Effekte
- Einmalig ausgeführte Animationen
- Mehrfach wiederholte Animationen
- Kontinuierlich wiederholte Animationen

Definiere eindeutige Einheiten und Sonderwerte.

Beispielsweise:

- `durationMs = 0`: unbegrenzte Dauer
- `repeatCount = 0`: unbegrenzte Wiederholungen

Definiere für zyklische Effekte, was als vollständiger Animationszyklus gilt.

Bei nicht eindeutig zyklischen Effekten wie Aurora soll vorzugsweise die zeitliche Dauer verwendet werden.

Falls sowohl Dauer als auch Wiederholungsanzahl begrenzt sind, soll das zuerst erreichte Abbruchkriterium gelten.

Statische Effekte benötigen keine Wiederholungsanzahl.

### 5.6 Ausschalten und Effektwechsel

Implementiere eine eindeutige Möglichkeit zum Ausschalten des LED-Rings.

Unterstütze:

- Effekt starten
- Effektparameter ändern
- Effekt wechseln
- Effekt stoppen
- LEDs vollständig ausschalten

Das Stoppen eines Effekts muss eindeutig von der temporären Unterbrechung durch ein höher priorisiertes Lichtsignal unterschieden werden.

Verhindere, dass ein ausgeschalteter Effekt unbeabsichtigt erneut gestartet wird.

---

## 6. Integration in die RHEA-Web-App

Erweitere den bestehenden LED-Einstellungsbereich der Web-App.

Erstelle keine separate, redundante Anwendung zur LED-Steuerung.

Die LED-Konfiguration gehört zur bestehenden RHEA-App und nicht zur öffentlichen Produkt-Landingpage.

Erhalte die bisherige URL-Struktur, Navigation und das bestehende Corporate Design.

### 6.1 Musterauswahl

Biete folgende Muster zur Auswahl an:

- Rainbow
- Color Wave
- Breathing
- Comet
- Static Gradient
- Aurora
- Progress
- Solid Color

Stelle die Muster möglichst übersichtlich über auswählbare Karten, eine Galerie oder ein geeignetes vorhandenes UI-Element dar.

Jedes Muster soll enthalten:

- Bezeichnung
- Kurze Beschreibung
- Visuelle Vorschau
- Auswahlmöglichkeit
- Kennzeichnung des aktuell ausgewählten bzw. aktiven Musters

### 6.2 Animierte Vorschau

Implementiere eine visuelle Vorschau des LED-Rings innerhalb der Web-App.

Die Vorschau soll:

- Die einzelnen LEDs kreisförmig darstellen
- Die tatsächlich konfigurierte LED-Anzahl verwenden
- Statische und dynamische Muster darstellen
- Konfigurationsänderungen unmittelbar visualisieren
- Farben, Geschwindigkeit, Helligkeit und Laufrichtung berücksichtigen
- Auch ohne aktive BLE-Verbindung funktionieren
- Keine BLE-Kommandos allein durch die Ausführung der Vorschau erzeugen

Die Vorschau muss nicht pixelgenau der optischen Wirkung der realen Flasche entsprechen.

Sie soll jedoch das grundsätzliche Farb- und Bewegungsverhalten des ausgewählten Musters nachvollziehbar darstellen.

Verwende nach Möglichkeit schlanke Browser-Technologien wie Canvas, SVG oder vorhandene UI-Komponenten.

Vermeide umfangreiche zusätzliche Animationsbibliotheken.

Stoppe oder reduziere die Vorschauanimation, wenn der entsprechende App-Bereich nicht sichtbar ist.

Verhindere unbegrenzt weiterlaufende Animationen, Timer oder Event-Listener.

### 6.3 Konfigurationsoberfläche

Biete abhängig vom ausgewählten Muster die jeweils relevanten Konfigurationsmöglichkeiten an:

- Farbwähler
- Auswahl vordefinierter Farbpaletten
- Hinzufügen und Entfernen weiterer Farben innerhalb definierter Grenzen
- Helligkeitsregler
- Geschwindigkeitsregler
- Laufrichtung
- Dauer
- Wiederholungsanzahl
- Schweiflänge
- Hintergrundfarbe
- Startposition
- Fortschrittswert
- Fortschrittsdatenquelle

Zeige ausschließlich Einstellungen an, die für den ausgewählten Effekt relevant sind.

Beispiele:

- Solid Color benötigt keinen Geschwindigkeitsregler.
- Static Gradient benötigt keine Animationsgeschwindigkeit.
- Rainbow benötigt nicht zwingend einen individuellen Farbwähler.
- Comet benötigt eine Einstellung für die Schweiflänge.
- Progress benötigt eine Auswahl der Datenquelle.

Vermeide eine überladene Benutzeroberfläche.

Nutze bestehende UI-Komponenten, Styles und Designkonventionen.

### 6.4 Übertragung an die Flasche

Trenne die lokale Vorschau von der tatsächlichen Hardwaresteuerung.

Empfohlener Ablauf:

1. Benutzer wählt ein LED-Muster.
2. Benutzer verändert die gewünschten Parameter.
3. Die Vorschau wird unmittelbar aktualisiert.
4. Benutzer bestätigt die Einstellungen über einen Button wie „An Flasche senden“.
5. Die App überträgt die vollständige Effektkonfiguration einmalig über BLE.
6. Der XIAO validiert und übernimmt die Konfiguration.
7. Der XIAO startet den Effekt.
8. Die App erhält eine Bestätigung über den übernommenen Zustand.

Verhindere eine kontinuierliche Übertragung während der Bewegung eines Reglers.

Falls zusätzlich ein Live-Vorschaumodus für die reale Flasche vorgesehen wird, begrenze dessen Übertragungsrate durch geeignete Debounce- oder Throttle-Mechanismen.

Ein solcher Modus darf ausschließlich aktualisierte Effektparameter übertragen.

Die einzelnen Animationsbilder müssen weiterhin lokal auf dem XIAO berechnet werden.

### 6.5 Anzeige des tatsächlichen Gerätezustands

Unterscheide innerhalb der App zwischen:

- Lokal ausgewähltem Effekt
- Lokal konfigurierten, noch nicht übertragenen Einstellungen
- Tatsächlich auf dem XIAO aktivem Effekt
- Temporär aktivem System- oder Erinnerungseffekt
- Nicht bestätigten Änderungen
- Fehlender BLE-Verbindung

Zeige eine erfolgreiche Übertragung erst dann an, wenn eine geeignete Bestätigung des Geräts vorliegt.

Falls die Firmware Parameter aufgrund von Hardwaregrenzen anpasst, soll die App die tatsächlich übernommenen Werte anzeigen können.

Nach einer erneuten BLE-Verbindung soll der aktuell aktive Effekt vom XIAO abgefragt werden können.

Überschreibe einen laufenden Effekt bei der Wiederverbindung nicht automatisch mit älteren lokal gespeicherten App-Einstellungen.

### 6.6 Bedienbarkeit

Berücksichtige:

- Responsive Darstellung
- Bedienbarkeit auf mobilen Geräten
- Verständliche Parameterbezeichnungen
- Sichtbare numerische Werte für Regler
- Geeignete Standardwerte
- Zurücksetzen einzelner Effekte auf Standardwerte
- Deaktivierung des LED-Rings
- Verständliche Fehlermeldungen
- Optional Speicherung individueller Effektkonfigurationen

Berücksichtige die perspektivische gemeinsame Codebasis für Web, Android und iOS.

---

## 7. BLE-Kommunikation

Erweitere das bestehende BLE-Protokoll möglichst kompatibel.

Verwende vorhandene Services und Characteristics weiter, sofern diese für die Erweiterung geeignet sind.

Verändere bestehende UUIDs und Nachrichtenformate nicht unkontrolliert.

### 7.1 Übertragung der Effektkonfiguration

Die App soll eine vollständige Effektkonfiguration als logischen Steuerbefehl übertragen können.

Ein beispielhaftes Nachrichtenformat wäre:

```json
{
  "type": "set_led_effect",
  "version": 1,
  "effect": "COLOR_WAVE",
  "colors": ["#00FFFF", "#A020F0"],
  "brightness": 40,
  "speed": 60,
  "direction": 1,
  "durationMs": 0,
  "repeatCount": 0
}
```

Dieses Format dient ausschließlich zur Veranschaulichung.

Überprüfe zunächst das tatsächlich verwendete BLE-Nachrichtenformat.

Verwende bei Bedarf eine kompaktere Datenrepräsentation, beispielsweise numerische Effekt-IDs, RGB-Werte als Bytes und kompakte Parameterfelder.

Führe jedoch kein unnötig komplexes Binärprotokoll ein, wenn das bestehende Nachrichtenformat für die Anforderungen ausreichend ist.

Berücksichtige:

- BLE-MTU
- Maximale Payload-Größe
- Tatsächlich verfügbare Übertragungslänge
- Gegebenenfalls Fragmentierung größerer Nachrichten
- Protokollversionierung
- Eindeutige Datentypen
- Validierung empfangener Parameter

Ein einmaliger logischer Steuerbefehl kann bei Bedarf aus mehreren BLE-Paketen bestehen. Entscheidend ist, dass keine kontinuierliche Übertragung der Animationsbilder erforderlich ist.

### 7.2 Unterstützte Befehle

Erweitere das vorhandene Protokoll bei Bedarf um folgende Befehle:

- `SET_LED_EFFECT`
- `UPDATE_LED_EFFECT`
- `STOP_LED_EFFECT`
- `LED_OFF`
- `GET_LED_STATE`
- `GET_LED_CAPABILITIES`

Verwende vorhandene äquivalente Befehle weiter.

Vermeide redundante Protokolldefinitionen.

Über `GET_LED_CAPABILITIES` oder eine bereits vorhandene Geräteinformationsschnittstelle sollen bei Bedarf folgende Informationen abgefragt werden können:

- Unterstützte Effekt-IDs
- Tatsächliche LED-Anzahl
- Unterstützte Effektparameter
- Maximale zulässige Helligkeit
- Verfügbare Progress-Datenquellen
- Firmware- und Protokollversion

### 7.3 Bestätigung und Fehlerbehandlung

Der XIAO soll empfangene Effektbefehle validieren.

Berücksichtige:

- Unbekannte Effekt-ID
- Fehlende notwendige Parameter
- Ungültige Farbwerte
- Zu große Farbpalette
- Ungültige Helligkeit
- Ungültige Geschwindigkeit
- Ungültige Dauer
- Ungültige Laufrichtung
- Nicht verfügbare Datenquelle
- Inkompatible Protokollversion
- Fehlende oder beschädigte Nachrichtenbestandteile

Übernimm eine neue Konfiguration erst nach erfolgreicher Validierung vollständig.

Unvollständige Nachrichten dürfen einen bereits laufenden Effekt nicht unbeabsichtigt verändern.

Übertrage eine geeignete Erfolgs- oder Fehlermeldung an die App.

Verhindere, dass die erneute Übertragung desselben Befehls durch Kommunikationsprobleme einen Effekt mehrfach oder unbeabsichtigt von vorne startet.

Verwende hierfür bei Bedarf Nachrichten-IDs oder vorhandene Bestätigungsmechanismen.

### 7.4 Verhalten bei Verbindungsabbruch

Wenn die BLE-Verbindung unterbrochen wird:

- Bereits gestartete Effekte sollen entsprechend ihrer konfigurierten Dauer weiterlaufen.
- Die Effektberechnung soll nicht von der App abhängig sein.
- Automatische Trinkerinnerungen sollen weiterhin funktionieren.
- Der zuletzt bestätigte Zustand soll innerhalb der App entsprechend gekennzeichnet werden.
- Nach Wiederverbindung soll eine Zustandssynchronisierung möglich sein.

Ein BLE-Verbindungsabbruch darf nicht automatisch zum Verlust der Effektkonfiguration führen.

---

## 8. Priorisierung von LED-Effekten

Integriere die neuen LED-Muster in die bestehende Erinnerungs- und Systemlogik von RHEA.

Unterscheide grundsätzlich zwischen:

- Dekorativen Benutzereffekten
- Manuellen Testeffekten
- Automatischen Trinkerinnerungen
- Bestätigungen erkannter Ereignisse
- Kalibrierungssignalen
- Systemmeldungen
- Kritischen Fehlerzuständen

Entwickle eine zentrale Prioritätssteuerung.

Eine mögliche Reihenfolge ist:

1. Kritische System- und Sicherheitszustände
2. Kalibrierung
3. Manuelle, zeitlich begrenzte Testeffekte
4. Bestätigung von Trink- und Nachfüllereignissen
5. Trinkerinnerungen
6. Dekorative Benutzereffekte

Prüfe die Reihenfolge anhand der vorhandenen Systemarchitektur.

### 8.1 Temporäre Unterbrechung

Ein dauerhaft aktiver dekorativer Effekt soll durch höher priorisierte Ereignisse temporär unterbrochen werden können.

Beispiel:

1. Der Benutzer aktiviert dauerhaft Aurora.
2. Eine Trinkerinnerung wird ausgelöst.
3. Aurora wird temporär unterbrochen.
4. Breathing wird für eine definierte Dauer dargestellt.
5. Die Trinkerinnerung endet.
6. Aurora wird automatisch wiederhergestellt.

Speichere hierfür nur den erforderlichen vorherigen Effektzustand.

Vermeide unnötige Kopien umfangreicher Datenstrukturen.

Definiere, ob der zeitliche Animationsfortschritt während der Unterbrechung pausiert oder weiterläuft.

Berücksichtige bei zeitlich begrenzten Effekten, ob deren Gültigkeitsdauer während einer Unterbrechung weiterläuft.

### 8.2 Gleichzeitig auftretende Ereignisse

Definiere nachvollziehbar:

- Welcher Effekt Vorrang besitzt
- Wann ein Effekt unterbrochen wird
- Wann ein Effekt verworfen wird
- Wann ein Effekt nachgeholt wird
- Wann ein Effekt beendet wird
- Wann ein vorheriger Effekt wiederhergestellt wird
- Wann eine erneute Erinnerung erforderlich ist

Vermeide unkontrolliert anwachsende Warteschlangen.

Verhindere, dass mehrere voneinander unabhängige Komponenten gleichzeitig direkt auf den LED-Ring zugreifen.

Sämtliche LED-Ausgaben sollen über die zentrale Effektverwaltung koordiniert werden.

### 8.3 Integration in die Erinnerungslogik

Bereite die Zuordnung frei konfigurierbarer LED-Muster zu bestehenden RHEA-Ereignissen vor.

Mögliche Standardzuordnungen:

| Ereignis | Muster | Farbgebung |
|---|---|---|
| Trinkerinnerung | Breathing | Cyan oder Blau |
| Trinkvorgang erkannt | Comet | Grün |
| Trinkziel erreicht | Rainbow | RGB |
| Nachfüllung erkannt | Color Wave | Blau und Türkis |
| Kalibrierung aktiv | Progress | Blau und Grün |
| Kalibrierung abgeschlossen | Solid Color | Grün |
| Kritischer Akkustand | Breathing | Rot |
| Systemfehler | Solid Color | Rot |
| Dekorative Beleuchtung | Aurora | Blau, Grün und Violett |

Die Zuordnungen sind vorläufige Vorschläge.

Erhalte bereits vorhandene und sinnvoll definierte Lichtsignale.

Vermeide dauerhafte oder besonders energieintensive Lichtsignale für kritische Akkuzustände.

Eine deaktivierte dekorative Beleuchtung soll nicht zwangsläufig sämtliche funktionalen Erinnerungs- und Statussignale deaktivieren.

Unterscheide zwischen deaktivierter Hintergrundbeleuchtung und einer vollständigen Deaktivierung der LED-Ausgabe, soweit dies mit den bestehenden Einstellungen vereinbar ist.

---

## 9. Helligkeit, Stromverbrauch und Energieverwaltung

Berücksichtige die begrenzte Energieversorgung des RHEA-Prototyps.

Mehrfarbige LED-Effekte können abhängig von Farbe, Helligkeit und Anzahl gleichzeitig aktiver LEDs unterschiedliche Stromaufnahmen verursachen.

### 9.1 Helligkeitsbegrenzung

Ermögliche eine benutzerseitige Helligkeitseinstellung zwischen 0 und 100 Prozent.

Die Firmware muss zusätzlich eine zentrale hardwareseitig begründete maximale Helligkeitseinstellung berücksichtigen.

Die benutzerseitige Helligkeit darf diese Grenze nicht umgehen.

Sämtliche Effekte müssen derselben zentralen Helligkeitsbegrenzung unterliegen.

Verhindere, dass einzelne Effekte unabhängig von dieser Begrenzung direkt auf den LED-Ring schreiben.

### 9.2 Strombegrenzung

Prüfe, ob die verwendete LED-Bibliothek bereits eine geeignete Strombegrenzungsfunktion besitzt.

Implementiere bei Bedarf eine gemeinsame softwareseitige Abschätzung und Begrenzung der LED-Stromaufnahme.

Berücksichtige dabei:

- Tatsächliche LED-Anzahl
- Aktuelle RGB-Werte
- Globale Helligkeit
- Geschätzte Stromaufnahme je Farbkanal
- Verfügbaren Strom der Energieversorgung
- Reserve für ESP32 und Sensorik

Skaliere bei Überschreitung der konfigurierten Grenze die LED-Ausgabe möglichst gleichmäßig, damit Farbverhältnisse und Erscheinungsbild weitgehend erhalten bleiben.

Erfinde keine elektrischen Grenzwerte.

Verwende vorhandene Hardwareinformationen und kennzeichne fehlende Angaben als offene Konfigurationsparameter.

Eine softwareseitige Strombegrenzung ersetzt keine geeignete elektrische Auslegung oder Schutzschaltung.

### 9.3 Energieoptimierung

- Vermeide dauerhaft unnötig hohe Helligkeiten.
- Vermeide unnötige Aktualisierungen statischer Effekte.
- Beende zeitlich begrenzte Animationen zuverlässig.
- Vermeide unnötige CPU-Berechnungen bei deaktivierter Beleuchtung.
- Berücksichtige vorhandene Ruhezeiten.
- Berücksichtige vorhandene Energiesparfunktionen.
- Reduziere bei Bedarf die Aktualisierungsrate dekorativer Animationen.
- Verhindere unnötige BLE-Kommunikation.

Berücksichtige, dass WS2812-LEDs auch bei ausgeschaltetem Licht eine gewisse Ruhestromaufnahme besitzen können.

Eine vollständige elektrische Abschaltung ist nur möglich, sofern die Hardware dies unterstützt.

---

## 10. Persistente Speicherung und Synchronisierung

Erweitere bei Bedarf die vorhandene Speicherung von LED-Einstellungen.

Speichere geeignete Benutzereinstellungen, beispielsweise:

- Zuletzt ausgewähltes Muster
- Individuelle Farben
- Farbpaletten
- Geschwindigkeit
- Helligkeit
- Laufrichtung
- Individuelle Ereigniszuordnungen
- Einstellungen zur Wiederherstellung nach Neustart

Verwende die vorhandenen Speichermechanismen weiter.

### 10.1 Speicherung auf dem XIAO

Der XIAO soll notwendige Einstellungen unabhängig von der App behalten können.

Ermögliche optional die Wiederherstellung des zuletzt gespeicherten dekorativen Effekts nach einem Neustart.

Berücksichtige dabei:

- Benutzereinstellungen
- Energieverbrauch
- Sichere Initialisierung
- Verfügbarkeit des LED-Rings
- Datenversionierung
- Gültigkeit gespeicherter Parameter

Temporäre Erinnerungs-, Test- oder Fehlereffekte sollen nach einem Neustart nicht unkontrolliert wiederhergestellt werden.

### 10.2 Vermeidung unnötiger Flash-Schreibvorgänge

Speichere keine einzelnen Animationszustände oder kontinuierlich berechneten Farbwerte im Flash.

Speichere Einstellungen ausschließlich bei tatsächlichen, bestätigten Änderungen.

Vermeide Flash-Schreibvorgänge während der kontinuierlichen Bewegung eines Reglers.

Nutze bei Bedarf verzögerte Speicherung oder eine ausdrückliche Speicherbestätigung.

### 10.3 Speicherung innerhalb der App

Ermögliche die lokale Speicherung individueller Effektkonfigurationen.

Verwende bestehende Speichermechanismen der App.

Eine zusätzliche Cloud-Datenbank für LED-Einstellungen ist für diesen Entwicklungsauftrag nicht erforderlich.

Nutze Firebase hierfür nur, wenn bereits eine entsprechende und geeignete Synchronisierungsarchitektur vorhanden ist.

Erweitere die Firebase-Infrastruktur nicht unnötig.

---

## 11. Softwarearchitektur und Ressourcenoptimierung

Halte dich an sämtliche bisherigen Programmierkonventionen des RHEA-Projekts.

Berücksichtige insbesondere:

- Clean Code
- SOLID
- DRY
- KISS
- YAGNI
- Separation of Concerns
- Single Responsibility Principle
- High Cohesion
- Low Coupling

### 11.1 Firmware

- Lagere die Effektberechnung aus `main.cpp` aus.
- Verwende eine zentrale Effektverwaltung.
- Trenne Effektberechnung von Hardwareansteuerung.
- Vermeide mehrfach implementierte Animationsfunktionen.
- Verwende gemeinsame Farb- und Interpolationsfunktionen.
- Vermeide unnötige globale Zustände.
- Vermeide tiefe Verschachtelungen.
- Verwende geeignete Enums und Datenstrukturen.
- Begrenze die Größe der Effektkonfiguration.
- Verwende fest dimensionierte Puffer, sofern sinnvoll.
- Vermeide unnötige dynamische Speicherallokationen.
- Vermeide unnötige Objektkopien.
- Berechne Animationszustände zur Laufzeit.
- Speichere keine vollständigen Animationssequenzen.
- Verwende nach Möglichkeit einen gemeinsamen LED-Ausgabepuffer.
- Vermeide unnötige zusätzliche Bibliotheken.
- Vermeide komplexe Vererbungsstrukturen für einfache Effekte.

Verwende Fließkommaberechnungen, Ganzzahlberechnungen oder geeignete Lookup-Tabellen entsprechend ihrer tatsächlichen Auswirkungen auf Performance, Speicherverbrauch und Lesbarkeit.

Führe keine vorzeitigen Mikrooptimierungen ohne nachvollziehbaren Nutzen durch.

### 11.2 Web-App

- Trenne Benutzeroberfläche, Effektkonfiguration, Vorschau und BLE-Kommunikation.
- Verwende gemeinsame Datenmodelle für Effektparameter.
- Zentralisiere Effektdefinitionen und Standardwerte.
- Vermeide redundante JavaScript-Funktionen.
- Vermeide umfangreiche zusätzliche Frameworks.
- Verwende vorhandene Styles und UI-Komponenten.
- Vermeide unnötige DOM-Aktualisierungen.
- Vermeide mehrfach laufende Animationsschleifen.
- Beende Animationen beim Verlassen des entsprechenden App-Bereichs.
- Vermeide unnötige Speicherung identischer Konfigurationen.

### 11.3 Konsistenz zwischen Firmware und App

Stelle sicher, dass Firmware und Web-App dieselben Effekt-IDs, Parameterbereiche und Standardwerte verwenden.

Dokumentiere die gemeinsame Schnittstelle.

Prüfe, ob vorhandene gemeinsame Spezifikationen oder Konfigurationsmechanismen hierfür verwendet werden können.

Erzeuge keine zusätzliche komplexe Codegenerierungsinfrastruktur, wenn eine einfache und nachvollziehbare Lösung ausreicht.

Die Vorschau der App und die tatsächliche Firmwareanimation sollen funktional möglichst übereinstimmen.

Beide Implementierungen müssen jedoch nicht zwingend identischen Quellcode verwenden.

---

## 12. Kompatibilität mit Website und Firebase Hosting

Die bestehende RHEA-Website und Web-App werden über Firebase Hosting bereitgestellt.

Berücksichtige die vorhandene lokale Node.js-Entwicklungsumgebung.

- Verwende Node.js weiterhin vorzugsweise als Entwicklungs-, Build- und Testwerkzeug.
- Implementiere keine serverseitigen Node.js-Abhängigkeiten für die LED-Steuerung.
- Stelle sicher, dass die LED-Vorschau vollständig im Browser ausgeführt werden kann.
- Stelle sicher, dass die BLE-Kommunikation nach dem Produktions-Build weiterhin funktioniert.
- Berücksichtige die Sicherheitsanforderungen von Web Bluetooth und HTTPS.
- Erhalte sämtliche bestehenden Website-Seiten und URL-Pfade.
- Erhalte die bestehende Landingpage und den Interessenten-Counter.
- Lade LED-Konfigurations- und BLE-Komponenten nicht unnötig auf der öffentlichen Landingpage.
- Erhalte die vorhandene Firebase-Konfiguration.
- Führe keine unnötigen Änderungen an Firebase Authentication oder Firestore durch.
- Führe kein produktives Deployment ohne ausdrückliche Freigabe durch.

Ich habe Zugriff auf das bestehende Firebase-Projekt und kann erforderliche administrative Schritte bei Bedarf selbst durchführen.

Für die Implementierung und lokale Prüfung der LED-Muster sollte jedoch kein Zugriff auf produktive Firebase-Ressourcen erforderlich sein.

---

## 13. Testbarkeit und Validierung

Implementiere geeignete Tests für Firmware und Web-App.

Verwende vorhandene Testframeworks und Simulationsmöglichkeiten weiter.

### 13.1 Prüfung der LED-Effekte

Teste für sämtliche acht Effekte:

- Korrekte Initialisierung
- Individuelle Ansteuerung der LEDs
- Korrekte Farbzuordnung
- Farbinterpolation
- Helligkeitsbegrenzung
- Unterschiedliche Geschwindigkeiten
- Unterschiedliche Laufrichtungen, sofern relevant
- Kontinuierliche Animation
- Zeitlich begrenzte Animation
- Wiederholungen, sofern relevant
- Wechsel zwischen verschiedenen Effekten
- Stoppen eines Effekts
- Vollständiges Ausschalten des Rings

Prüfe insbesondere den zyklischen Übergang zwischen erster und letzter LED.

### 13.2 Grenzfälle

Berücksichtige:

- Helligkeit 0 Prozent
- Maximale zulässige Helligkeit
- Minimale Geschwindigkeit
- Maximale Geschwindigkeit
- Identische Primär- und Sekundärfarben
- Schwarze Farbwerte
- Unterschiedliche LED-Anzahlen
- Ungültige LED-Anzahl
- Minimale und maximale Schweiflänge
- Leere oder übermäßig große Farbpaletten
- Sehr kurze Effektdauer
- Unbegrenzte Effektdauer
- Ungültige Effektparameter
- Unbekannte Effekt-ID
- Zeitgeberüberläufe

Für Progress zusätzlich:

- Fortschritt 0 Prozent
- Fortschritt 50 Prozent
- Fortschritt 100 Prozent
- Ungültiger Fortschrittswert
- Unbekannter Füllstand
- Fehlendes oder ungültiges Trinkziel
- Nicht verfügbare Fortschrittsdatenquelle
- Änderung des Fortschritts während der Darstellung

### 13.3 BLE-Tests

Teste:

- Einmalige Übertragung einer Effektkonfiguration
- Erfolgreiche Bestätigung durch den XIAO
- Änderung einzelner Effektparameter
- Ungültige Nachrichten
- Unterbrochene Nachrichtenübertragung
- Mehrfach empfangene Befehle
- Inkompatible Protokollversion
- BLE-Verbindungsabbruch während einer Animation
- Autonome Fortsetzung der Animation
- Wiederverbindung
- Abfrage des tatsächlich aktiven Effekts
- Kompatibilität mit bisherigen LED-Befehlen

Überprüfe ausdrücklich, dass bei unveränderter Konfiguration keine fortlaufenden BLE-Nachrichten zur Animation erforderlich sind.

### 13.4 Priorisierungstests

Teste:

- Dekorativer Effekt wird durch Trinkerinnerung unterbrochen.
- Vorheriger Effekt wird nach der Erinnerung wiederhergestellt.
- Ein höher priorisierter Kalibrierungseffekt unterbricht einen dekorativen Effekt.
- Mehrere Ereignisse treten gleichzeitig auf.
- Ein zeitlich begrenzter Effekt endet während einer Unterbrechung.
- Benutzer wählt während eines temporären Effekts ein neues Hintergrundmuster.
- Benutzer schaltet die LEDs während eines temporären Effekts aus.
- Ein kritischer Systemzustand tritt während einer Animation auf.

### 13.5 Regressionstests

Überprüfe insbesondere, dass folgende bestehende Funktionen durch die neue LED-Steuerung nicht beeinträchtigt werden:

- MPR121-Sensorerfassung
- MMA8451-Bewegungserfassung
- Füllstandsberechnung
- Kalibrierung
- Trinkmengenerkennung
- Nachfüllerkennung
- BLE-Verbindung
- Ereignisübertragung
- Erinnerungslogik
- Datenspeicherung
- App-Navigation
- Bestehende Website
- Interessenten-Counter

Überprüfe, ob die LED-Ansteuerung die kapazitiven Messwerte beeinflusst.

Bereite bei Bedarf Messreihen mit ausgeschaltetem LED-Ring sowie unterschiedlichen Farben, Helligkeiten und Animationen vor.

Berücksichtige mögliche elektrische Störeinflüsse durch die LED-Ansteuerung und wechselnde Stromaufnahme.

Verändere vorhandene Sensorfilter und Kalibrierparameter nicht ohne nachvollziehbare Grundlage.

### 13.6 Hardwarevalidierung

Unterscheide eindeutig zwischen:

- Erfolgreich kompiliert
- Automatisiert getestet
- Simuliert
- Tatsächlich am LED-Ring getestet
- Gemeinsam mit Sensorik und BLE getestet
- Noch nicht hardwareseitig überprüft

Behaupte keine erfolgreiche Hardwarefunktion, solange diese nicht tatsächlich überprüft wurde.

Falls der LED-Ring nicht verfügbar ist, soll die Effect Engine über geeignete simulierte LED-Ausgaben getestet werden können.

---

## 14. Quantitative Ressourcenbewertung

Ermittle vor und nach der Implementierung, soweit technisch möglich:

- Flash-Verbrauch der Firmware
- Statisch belegten RAM
- Dynamisch belegten RAM
- Speicherbedarf der Effektkonfiguration
- Speicherbedarf des LED-Puffers
- Dauer einer Effektberechnung
- Erreichte Aktualisierungsrate
- Auswirkungen auf die Sensorabtastung
- BLE-Datenmenge je Effektbefehl
- BLE-Datenmenge während eines laufenden Effekts
- Größe des Web-App-Builds
- Anzahl neu eingeführter Abhängigkeiten

Vergleiche insbesondere:

- Bisherige einheitliche LED-Ansteuerung
- Neue modulare Effect Engine
- Statische LED-Muster
- Dynamische LED-Muster
- Betrieb mit gleichzeitig aktiver Sensorik und BLE-Kommunikation

Ein zusätzlicher Speicherbedarf durch die neuen Funktionen ist grundsätzlich nachvollziehbar.

Minimiere jedoch unnötige Redundanzen und vermeidbare Speicherallokationen.

Verwende ausschließlich tatsächlich ermittelte Kennzahlen.

Nicht messbare Werte sind entsprechend zu kennzeichnen.

---

## 15. Vorgehensweise

Setze die Implementierung schrittweise um.

### Phase 1: Bestandsaufnahme

- Bestehende Firmware und App analysieren
- Aktuelle LED-Ansteuerung identifizieren
- Hardwarekonfiguration überprüfen
- BLE-Schnittstellen analysieren
- Vorhandene Prioritäts- und Erinnerungslogik prüfen
- Ausgangswerte des Ressourcenverbrauchs erfassen
- Implementierungsplan erstellen

### Phase 2: Firmwarearchitektur

- Vorhandenen LED-Controller restrukturieren, sofern erforderlich
- Individuelle Ansteuerung sämtlicher LEDs ermöglichen
- Gemeinsames Effektkonfigurationsmodell erstellen
- Zentrale Effect Engine implementieren
- Gemeinsame Farb- und Interpolationsfunktionen implementieren
- Nicht blockierende Zeitsteuerung implementieren

### Phase 3: Effektimplementierung

Implementiere zunächst:

1. Solid Color
2. Static Gradient
3. Rainbow
4. Color Wave
5. Breathing
6. Comet
7. Aurora
8. Progress

Teste nach Möglichkeit jeden Effekt einzeln.

### Phase 4: Systemintegration

- Effektpriorisierung implementieren
- Erinnerungslogik anbinden
- Temporäre Effekte integrieren
- Wiederherstellung vorheriger Effekte implementieren
- Persistente Einstellungen integrieren
- Helligkeits- und Strombegrenzung überprüfen

### Phase 5: BLE-Integration

- Vorhandenes Protokoll kompatibel erweitern
- Effektkonfiguration übertragbar machen
- Validierung und Bestätigung implementieren
- Abfrage des aktiven Effekts ermöglichen
- Autonomen Betrieb bei Verbindungsabbruch sicherstellen

### Phase 6: App-Integration

- Bestehenden LED-Einstellungsbereich erweitern
- Musterauswahl implementieren
- Dynamische Konfigurationsoberfläche implementieren
- Animierte Vorschau erstellen
- Übertragung an die Flasche implementieren
- Gerätezustand und Verbindungssituation visualisieren

### Phase 7: Tests und Optimierung

- Firmware kompilieren
- App lokal ausführen
- Produktions-Build der Web-App überprüfen
- Funktionale Tests durchführen
- Regressionstests durchführen
- Ressourcenverbrauch überprüfen
- Unnötigen Code und Abhängigkeiten entfernen
- Noch erforderliche Hardwaretests dokumentieren

---

## 16. Dokumentation

Aktualisiere die vorhandene technische Projektdokumentation.

Dokumentiere mindestens:

- Neue LED-Softwarearchitektur
- Verantwortlichkeiten der Komponenten
- Sämtliche unterstützten LED-Muster
- Verfügbare Effektparameter
- Standardwerte
- Zulässige Parameterbereiche
- BLE-Nachrichtenformate
- Effekt-IDs
- Prioritätslogik
- Verhalten bei Verbindungsabbruch
- Persistente Speicherung
- Helligkeits- und Strombegrenzung
- Ressourcenverbrauch
- Durchgeführte Tests
- Noch erforderliche Hardwaretests
- Bekannte Einschränkungen

Erstelle bei Bedarf eine kompakte separate Dokumentation mit dem Namen `LED_EFFECTS.md`.

Vermeide redundante Dokumentation.

Erstelle außerdem eine Übersicht, welche Parameter durch welche Muster unterstützt werden.

---

## 17. Übergeordnete Anforderungen

Die Prioritäten der Implementierung lauten:

1. Erhalt sämtlicher bestehender Funktionen
2. Elektrische und softwareseitige Systemstabilität
3. Unabhängigkeit der LED-Animationen von einer kontinuierlichen BLE-Verbindung
4. Zuverlässige parallele Ausführung von Sensorik, BLE und LED-Steuerung
5. Korrekte individuelle Ansteuerung sämtlicher LEDs
6. Konsistente Bedienbarkeit innerhalb der RHEA-App
7. Übersichtliche und wartbare Softwarearchitektur
8. Möglichst geringer Speicher- und Ressourcenbedarf
9. Möglichst geringer Energieverbrauch
10. Erweiterbarkeit um weitere LED-Muster

Vermeide unnötige Frameworks, komplexe Entwurfsmuster und redundante Implementierungen.

Verwende vorhandene Komponenten weiter, sofern diese geeignet sind.

Erhalte die bestehende Hardwarekonfiguration.

Überprüfe den Git-Status vor Beginn der Änderungen und erhalte sämtliche vorhandenen Benutzeränderungen.

Führe keine destruktiven Git-Operationen durch.

Verändere keine produktiven Firebase-Ressourcen und führe kein produktives Deployment ohne ausdrückliche Freigabe durch.

Setze sämtliche technisch möglichen Änderungen aktiv in den vorhandenen Projektdateien um.

Beschränke dich nicht auf Verbesserungsvorschläge oder beispielhafte Codeausschnitte.

Triff technisch eindeutige und reversible Entscheidungen selbstständig.

Kennzeichne fehlende Hardwareinformationen, unvalidierte Annahmen und noch erforderliche Tests ausdrücklich.

Ziel ist eine vollständig in das bestehende RHEA-System integrierte, autonome und ressourcenschonende LED-Steuerung mit individuell adressierbaren LEDs, acht konfigurierbaren Mustern und einer entsprechenden Bedienoberfläche innerhalb der RHEA-App.