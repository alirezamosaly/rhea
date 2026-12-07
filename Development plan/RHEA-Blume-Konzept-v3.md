# RHEA-Trinkblume

## Vorschau und Übernahme in VS Code

Öffne die HTML-Datei im Browser und gib deiner ersten Blume einen Namen. Du kannst eine lebende Blume jederzeit umbenennen. „Schluck simulieren“ lässt sie wachsen und jubeln. „Zeit vorspulen“ senkt ihre Kraft. Unter 40 hängt der Kopf, bei 0 stirbt sie. Die Chronik behält Namen und Todesdatum. Danach kannst du eine neue Blume anlegen. Die Demo speichert den Spielstand lokal, sofern der Browser lokalen Speicher für die Datei zulässt. Blüten und Hüte sind frei testbar. Der erste Tod schaltet den Zombie-Filter frei. Nach acht Todesfällen schaltet das Anlegen der neunten Blume das Katzengesicht frei. Beide Looks lassen sich einzeln ein- und ausschalten und mit jeder Blüte und jedem Hut kombinieren.

Kopiere für die Web-App den Inhalt des Skripts mit der ID `rhea-component` in eine Datei namens `rhea-flower.js`. Die Komponente enthält ihre eigenen Styles. Lade das Skript einmal und platziere die Blume an der gewünschten Stelle.

```html
<script src="./rhea-flower.js" defer></script>
<rhea-flower id="hydration-flower"></rhea-flower>
```

Der folgende Aufruf gehört in die bestehende App-Logik, nachdem die Komponente registriert ist.

```js
await customElements.whenDefined('rhea-flower');
const flower = document.querySelector('#hydration-flower');

// Beispielwerte. Die App liefert den aktuellen Zustand.
flower.setState({ vitality: 78, skin: 'sunflower', hat: 'cowboy' });

// Nur bei einem neuen, bestätigten Trinkereignis auslösen.
flower.celebrate();
```

|Aufruf oder Feld|Bedeutung|
|-|-|
|`setState({ vitality })`|Kraft von 0 bis 100. Die Animation reagiert auch auf Änderungen in kleinen Schritten. Der Wert beschreibt den Zustand der Figur.|
|`setState({ skin, hat })`|IDs aus der Tabelle unten. Du kannst einzelne Felder setzen. Unbekannte IDs werden ignoriert.|
|`setState({ dead })`|Zeigt mit `true` die tote Blume an. Setze für eine neue Blume `dead: false` zusammen mit ihrer Kraft. Die App verwaltet Tod und Neuanlage.|
|`setState({ zombie, cat })`|Schaltet Zombie-Filter und Katzengesicht unabhängig voneinander ein oder aus. Die App prüft die Freischaltung. Sende beim Wechsel der Blume beide Werte mit.|
|`celebrate()`|Löst den kurzen Jubel aus. Die App aktualisiert die Kraft separat.|
|`customElements.get('rhea-flower').options`|Liefert IDs und Anzeigenamen für eine eigene Garderobe in der App.|

|Blüten-ID|Blüte|Accessoire-ID|Accessoire|
|-|-|-|-|
|`daisy`|Gänseblümchen|`none`|Ohne|
|`sunflower`|Sonnenblume|`cowboy`|Cowboyhut|
|`lotus`|Neon-Lotus|`wizard`|Zauberhut|
|`icy`|Frostblume|`crown`|Krone|
|`void`|Nachtblüte|`alien`|UFO|
|||`duck`|Badeente|

### Anbindung an RHEA

Lass Codex in VS Code zuerst prüfen, wo die App bestätigte Trinkereignisse verarbeitet. Dort kann die App die Anzeige aktualisieren und einmal jubeln lassen. Dafür bleiben das bestehende BLE-Protokoll und die Sensorlogik maßgeblich. Eine Füllstandsänderung allein kann auch durch Nachfüllen oder Bewegung entstehen. Für die Spiellogik eignen sich bereits plausibilisierte Ereignisse mit stabiler ID und Zeitstempel. Dadurch kann die App beim Wiederverbinden doppelt übertragene Ereignisse erkennen.

Die App speichert den Zustand und setzt ihn nach einem Neustart wieder. Als Ausgangspunkt für die Umsetzung bietet sich ein langsam sinkender Kraftwert während eingestellter Erinnerungszeiten an. Während Ruhezeiten und bei unklarem Messstatus kann die App den zuletzt bestätigten Zustand halten. Ein neuer Schluck bringt die Blüte zurück. Die Werte der Vorschau (+24 und −23) dienen dazu, die Animation schnell durchspielen zu können. Die Komponente nutzt weder BLE noch Speicher, Kaufdienst oder Konto.

## Lebenszyklus

Es gibt jeweils eine aktive Blume. Eine welke Blume lebt noch und kann sich erholen. Bei 0 Kraft endet ihr Lauf. Die App archiviert diesen Eintrag einmalig und bietet an, eine neue Blume zu benennen. Der Name ist frei wählbar und bei einer aktiven Blume änderbar. Intern sollte die App jede Blume über eine eigene ID führen, auch wenn zwei Blumen gleich heißen. Inventar, Achievements, Trinkstatistik und Serien gehören zum Profil und bleiben nach einem Wechsel erhalten. Für die spätere App soll ein BLE-Ausfall oder fehlende Messdaten keinen Tod auslösen. Die Demo bildet den Ablauf über „Zeit vorspulen“ ab.

## 25 Achievements

🔒 **Geheim** ist das Kennzeichen im Konzept. In der App genügt vor der Freischaltung ein gemeinsamer Eintrag wie „🔒 3 geheime Achievements“. Namen, Bedingungen, Belohnungen und Einzel-Fortschritt bleiben verborgen. Beim Freischalten zeigt die App den vollständigen Eintrag und legt die Belohnung in die Garderobe.

Ein aktiver Tag zählt ab einem bestätigten Schluck. Ein Zieltag zählt ab dem eingestellten Tagesziel. Serien zählen lokale Kalendertage anhand der ursprünglichen Zeitstempel. Mengen zählen pro Tag bis zum Tagesziel. Doppelte BLE-Ereignisse zählen einmal.

| Nr. | Achievement | Freischaltung | Sichtbarkeit |
| --- | --- | --- | --- |
| 1 | First Blood. Also, Wasser. | Trinke den ersten bestätigten Schluck. | Offen |
| 2 | Reload! | Fülle RHEA zum ersten Mal nach. | Offen |
| 3 | Calibrated Aim | Schließe deine erste Sensorkalibrierung ab. | Offen |
| 4 | GG EZ, nice Tutorial | Erreiche zum ersten Mal dein Tagesziel. | Offen |
| 5 | Nice drip, bro | Lege deiner Blume das erste Accessoire an. | Offen |
| 6 | Respawn | Bring eine noch lebende Blume mit einem bestätigten Schluck von unter 40 auf mindestens 40 Kraft. | 🔒 Geheim |
| 7 | Strong Early Game | Trinke in den ersten zwei Stunden deiner eingestellten Erinnerungszeit. | Offen |
| 8 | Following Orders | Trinke innerhalb von fünf Minuten nach einer Erinnerung. | Offen |
| 9 | Du Monster! | Deine erste Blume stirbt. Schaltet den Zombie-Filter frei. | 🔒 Geheim |
| 10 | Daily Main | Sammle zehn aktive Tage insgesamt. | Offen |
| 11 | Penta! | Trinke an fünf verschiedenen Tagen jeweils innerhalb von fünf Minuten nach einer Erinnerung. | Offen |
| 12 | Overengineered | Erreiche dein Tagesziel an einem Tag mit aktivierten Erinnerungen, bevor die erste Erinnerung ausgelöst wird. | Offen |
| 13 | Ooh baby, a triple! | Sei drei Kalendertage in Folge aktiv. | Offen |
| 14 | Consistency Buff | Sei sieben Kalendertage in Folge aktiv. | Offen |
| 15 | Fortnite | Sei 14 Kalendertage in Folge aktiv. | Offen |
| 16 | Let that sink in | Sammle über mehrere Tage zehn Liter gewertete Trinkmenge. | Offen |
| 17 | Rocking your f\*\*\*-me pumps | Erspiele drei kostenlose Garderobenstücke. | Offen |
| 18 | Season Pass ohne Pass | Sei 30 Kalendertage in Folge aktiv. | Offen |
| 19 | Ranked Ready | Sammle insgesamt 30 Zieltage. | Offen |
| 20 | Speed Reload | Erfasse insgesamt 50 bestätigte Nachfüllvorgänge. | Offen |
| 21 | Certified Grass Toucher | Sammle insgesamt 100 aktive Tage. | Offen |
| 22 | Three-Month Main | Sei 90 Kalendertage in Folge aktiv. | Offen |
| 23 | Wie eine Katze | Lege nach acht verschiedenen verstorbenen Blumen die nächste Blume an. Schaltet das Katzengesicht frei. | 🔒 Geheim |
| 24 | Like Clockwork | Sei 365 Kalendertage in Folge aktiv. Schaltet den Blattring frei. | Offen |
| 25 | You need to be nerfed | Sei 730 Kalendertage in Folge aktiv. Schaltet den goldenen Topf frei. | Offen |

„Ooh baby, a triple!“ greift den bekannten Gaming-Clip auf. „Fortnite“ spielt mit *fortnight*, also zwei Wochen. Wenn in der Demo das Katzengesicht und die Badeente zum ersten Mal gemeinsam ausgerüstet sind, erscheint „Miau. Quak. Miau?“. Der Spruch bleibt außerhalb des Achievement-Trackers. Beim simulierten Schluck mit Zombie-Filter erscheint „Brains?“.

## Optionale In-App-Käufe

Die Garderobe eignet sich für einmalige Käufe. Der Nutzer sieht den konkreten Gegenstand und kann ihn an seiner Blume ausprobieren. Die folgenden Beträge sind Preisideen für einen ersten Test.

| Angebot | Inhalt | Preisidee |
| --- | --- | --- |
| Gratis zum Start | Gänseblümchen und Badeente | 0 € |
| Durch Spielen freischaltbar | Sonnenblume für „GG EZ, nice Tutorial“, Cowboyhut für „Consistency Buff“, Krone für „Ranked Ready“ | 0 € |
| Zombie-Filter | Für „Du Monster!“. Legt sich auf jede Blüte. Färbt Blüte und Gesicht um, ergänzt eine Narbe und einen schiefen Mund. Beim simulierten Schluck erscheint „Brains?“. | 0 € |
| Katzengesicht | Für „Wie eine Katze“. Ersetzt das Gesicht einer beliebigen Blüte durch Katzenohren, Schnurrhaare und eine kleine Katzennase. | 0 € |
| Belohnung für lange Serien | Blattring für „Like Clockwork“, goldener Topf für „You need to be nerfed“ | 0 € |
| Einzelnes Accessoire | Zauberhut oder UFO | 0,99–1,49 € |
| Einzelne Blüte | Neon-Lotus oder Frostblume | 1,99–2,49 € |
| Themenpaket „Nachtschicht“ | Nachtblüte, UFO und ein kosmetischer Sterneneffekt | 3,99–4,99 € |

Ein Skin verändert das Aussehen und auf Wunsch den Jubel. Trinkziele, Erinnerungen, Statistiken und Erfolge bleiben kostenlos verfügbar. Auf Käufe wird nur in der Garderobe hingewiesen. So bleibt der Moment, in dem die Blume traurig wird, Teil der Spielfigur und führt nicht in einen Kaufdialog. Für ein erstes Sortiment reichen zwei Einzelstücke und ein Themenpaket. Damit lässt sich beobachten, ob Nutzer vor allem Hüte kombinieren oder komplette Looks wählen.

Für die spätere Integration sollte die App Freischaltungen aus Fortschritt und bestätigten Käufen in einem gemeinsamen Inventar abbilden. Bei einem Paket mit bereits gekauftem Einzelstück muss die Garderobe den Besitz vor dem Kauf anzeigen. Kaufstatus und Wiederherstellung werden in der App umgesetzt. Die Vorschau enthält frei testbare Kosmetik. Zombie-Filter und Katzengesicht inklusive ihrer Freischaltungen sind in der Demo umgesetzt. Die übrigen Achievement-Freischaltungen, Sterneneffekt, Blattring, goldener Topf und Kaufabwicklung gehören zum Konzept.

### Prompt für Codex in VS Code

> Integriere die Komponente aus dem Skript mit der ID `rhea-component` in die bestehende RHEA-Web-App. Identifiziere zuerst, wo bestätigte Trinkereignisse verarbeitet werden und wie die App diese speichert. Nutze diesen Einstiegspunkt für `setState()` und `celebrate()`. Lass den Jubel pro bestätigtem Trinkereignis einmal laufen. Beim Laden und Wiederverbinden soll die App den gespeicherten Zustand anzeigen. Beachte vorhandene Ruhezeiten. Behalte das bestehende BLE-Protokoll bei und prüfe, ob die notwendigen Daten bereits vorliegen. Verwende die Vorschauwerte ausschließlich im Demo-Modus. Übernimm den Lebenszyklus als App-Logik mit eigener ID pro Blume, Namensänderung, einmaliger Archivierung bei Tod und Neuanlage. Ordne Trinkstatistik und Inventar dem Profil zu. Behandle Achievements und Shop aus dem Konzept als spätere Erweiterungen.

