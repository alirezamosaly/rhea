# RHEA Test V3: MPR121, BLE-Rueckkanal, WS2812 und MMA8451

Zielcontroller: Seeed Studio XIAO ESP32-S3, wie auf eurem Foto.

## Startzustand

- MPR121 aktiv, Adresse 0x5A, automatische Konfiguration eingeschaltet.
- Vergleich von currtouched/lasttouched fuer alle 12 Eingaenge wie im Adafruit-Beispiel.
- Exakte Ereignistexte: `0 touched`, `0 released` usw.
- Keine eigene Schwellwertanpassung, keine Mittelung und keine Fuellstandsberechnung.
- MMA8451 deaktiviert; keine simulierten Beschleunigungsdaten.
- LED-Ausgabe deaktiviert; Befehle werden dennoch geprueft, intern gespeichert und bestaetigt.
- 24 WS2812 voreingestellt. Fuer den 12er-Ring nur LED_COUNT auf 12 setzen.
- USB-Serial bleibt parallel aktiv, 115200 Baud. Start auch ohne USB-Monitor.
- Kein Cloudkonto, Internet oder fertige RHEA-App erforderlich.

## PlatformIO

1. ZIP entpacken und den Ordner RHEA_Test mit platformio.ini in VS Code oeffnen.
2. Bisheriges funktionierendes Projekt vorher sichern.
3. Build, danach Upload auf den XIAO. Monitor auf 115200 Baud.
4. Bei Uploadfehlern den Monitor zuerst schliessen.

Die Bibliotheken werden von PlatformIO installiert. BLE gehoert zum ESP32-Framework.
Dieses Projekt verwendet bewusst den Bluedroid-Treiber BLEDevice.h, nicht NimBLE.

## Verkabelung jetzt

MPR121 3.3V -> XIAO 3V3; GND -> GND; ADD -> GND.
SDA -> D4 (GPIO5), SCL -> D5 (GPIO6). IRQ bleibt frei.
Elektroden vor dem Einschalten anschliessen; beim Start nicht beruehren.

## nRF Connect: Empfangen und Senden

1. Bluetooth einschalten und nRF Connect benoetigte Berechtigungen erteilen.
2. Scan starten, RHEA Touch auswaehlen und CONNECT antippen.
3. Service baea0001-4f67-4f64-9b8d-773e7c341001 oeffnen.
4. Bei baea0002-4f67-4f64-9b8d-773e7c341001 Notifications aktivieren
   (Symbol mit mehreren nach unten gerichteten Pfeilen, je nach App-Version).
5. Darstellung der empfangenen Werte auf UTF-8/Text stellen. Bei Bedarf im
   nRF-Connect-Log nachsehen. Es erscheinen Statuszeilen und STATE 0x000.
6. Elektrode 0 beruehren und loslassen: 0 touched / 0 released.
7. Bei baea0003-4f67-4f64-9b8d-773e7c341001 den Schreibpfeil antippen.
8. UTF-8/Text waehlen, PING eingeben, Request / Write with response waehlen,
   SEND/WRITE antippen. Keine Anfuehrungszeichen oder Hexdarstellung verwenden.
9. Auf baea0002 erscheint PONG.

Die Betriebssystemmeldung fuer einen erfolgreichen GATT-Write bestaetigt nur die
BLE-Uebertragung. Die Textantwort OK/ERR bestaetigt die Pruefung durch die Firmware.
Notifications muessen fuer diese Textantwort aktiviert sein.

### UUIDs

| Ende der ersten UUID-Gruppe | Eigenschaften | Inhalt |
| --- | --- | --- |
| 0001 | Service | RHEA-Testservice |
| 0002 | Read, Notify | Touchereignisse, Status, Befehlsantworten |
| 0003 | Write | Textbefehle Handy -> XIAO |
| 0004 | Read, Notify | MMA8451; derzeit MMA OFF |

Alle verwenden denselben Rest: -4f67-4f64-9b8d-773e7c341001.
Read liefert bei 0002 nur die zuletzt versendete Nachricht, kein Protokoll.

### Befehle (Grossschreibung beachten)

| Befehl | Wirkung / Antwort |
| --- | --- |
| PING | PONG |
| STATUS | Firmwarekennung, Sensorstatus, LED-Modus, Anzahl, RGB, Helligkeit, Touchmaske |
| STATE | Aktuelle Touchmaske, z.B. STATE 0x001 fuer Kanal 0 |
| LED RGB 255 0 0 | Rot einstellen und einschalten; OK LED RGB |
| LED RGB 0 255 0 | Gruen |
| LED RGB 0 0 255 | Blau |
| LED BRIGHT 30 | Helligkeit 0..255; OK LED BRIGHT |
| LED OFF | Ausschalten; Farbe bleibt intern gespeichert |

Bei deaktiviertem Ring folgt LED DRY RUN. STATUS bestaetigt die intern
uebernommenen Werte. LED RGB schaltet wieder ein. BRIGHT veraendert nur die
Helligkeit und schaltet einen ausgeschalteten Ring nicht ein.

Ungueltige Werte wie LED BRIGHT 999 ergeben ERR RANGE 0..255. Unbekannte Befehle
wie HALLO ergeben ERR COMMAND. Kein erweiterter Befehlssatz, keine Animationen.
Befehle mit Zahlen im vorgesehenen Bereich verwenden; maximal 39 ASCII-Bytes.

## Test ohne Ring und MMA8451

1. Notifications einschalten: RHEA TEST V3, MPR READY, LED DRY RUN, MMA OFF pruefen.
2. PING senden: PONG empfangen.
3. LED RGB 255 0 0 und LED BRIGHT 30 senden.
4. STATUS senden: RGB 255 0 0, BRIGHT 30 und LED STATE ON pruefen.
5. LED OFF senden; mit STATUS auf LED STATE OFF pruefen.
6. Kanal 0 mehrfach beruehren/loslassen. USB und Handy muessen dieselben
   Ereignisse anzeigen.
7. Verbindung trennen: weiter am USB beobachten. Neu verbinden, Notifications
   erneut einschalten. Aktueller Zustand kommt als STATE, fruehere Ereignisse
   werden nicht nachgesendet.
8. Absichtlich ungueltigen Befehl senden und ERR kontrollieren.

Der Touchvergleich erfolgt in jeder loop-Runde. BLE-Ausgaben werden gepuffert
und mit mindestens 15 ms Abstand versendet. Kein 2-Sekunden-Abfrageintervall.
Unter normalem Betrieb passen alle 12 gleichzeitigen Zustandsaenderungen in
den Puffer. Bei anhaltend extremem Flattern kann dieser ueberlaufen: es folgt
ERR EVENT OVERFLOW und die aktuelle STATE-Maske. Notifications sind kein
verlustfreies Langzeitprotokoll. Keine Ereignisaufzeichnung bei getrennter App.

Die STATE-Maske erlaubt spaeter die Synchronisierung einer eigenen App:
Bit 0 steht fuer Eingang 0, Bit 11 fuer Eingang 11. 0x000 = keiner aktiv,
0x001 = Eingang 0 aktiv, 0x003 = Eingaenge 0 und 1 aktiv.

## Ring spaeter aktivieren

In include/config.h:

    #define ENABLE_LED_RING 1
    #define LED_COUNT 24

Fuer den anderen Ring: LED_COUNT 12. Beide sind WS2812 und verwenden denselben
Treiber; es wird immer ein Ring ausgewaehlt, nicht beide gleichzeitig.
Datenpin ist D1, 800 kHz, Farbreihenfolge GRB. Bei vertauschten Farben die
Farbreihenfolge in main.cpp passend zum gelieferten Ring aendern.

Die Stromversorgung des Rings vor Anschluss gesondert dimensionieren:
- Ring an geeigneter 5-V-Versorgung betreiben, nicht am XIAO-3V3-Pin.
- Gemeinsame Masse von Ring, Versorgung und XIAO.
- Fuer zuverlaessige 5-V-Datenansteuerung passenden Pegelwandler vorsehen.
- D1 -> Pegelwandler -> DIN, nicht DOUT. Serienwiderstand und Pufferkondensator
  nach Herstellerempfehlung des gelieferten Rings vorsehen.
- Externe Versorgung nicht ungeprueft mit USB-VUSB zusammenschalten.
- Default-Helligkeit 30/255 ist keine garantierte Strombegrenzung.

Erst nach Kontrolle der konkreten Hardware einschalten. Mit LED OFF beginnen.

## MMA8451 spaeter aktivieren

In include/config.h ENABLE_MMA8451 auf 1 setzen. Keine Simulation.
MMA8451 nutzt denselben I2C-Bus D4/SDA und D5/SCL wie der MPR121.
Default-Adresse 0x1D; bei abweichender Adresse nach I2C-Scan MMA_ADDRESS anpassen
(typische Alternative 0x1C). Versorgung/Pinbelegung nach dem konkreten Breakout
pruefen; I2C-Logik muss zum 3,3-V-XIAO passen.

Fehlender MMA8451 blockiert BLE und MPR121 nicht: STATUS meldet MMA ERROR.
Mit aktivem Sensor entstehen alle 100 ms Daten auf Charakteristik 0004:

    A,0,0,1000

Format: A,x,y,z in mg (1000 mg = 1 g). Gravitation ist enthalten.
Messbereich +/-2 g; fuer das Textformat auf +/-2000 mg begrenzt.
Keine Lageberechnung oder Trinkereigniserkennung. Zum Empfang bei 0004
Notifications separat aktivieren. Keine BLE-Zeitstempel in dieser Testversion;
Handy kann den Empfangszeitpunkt speichern. Keine Interpretation als ml.

## Abgrenzung zum Beispiel

Autokonfiguration und Touch-Bitvergleich bleiben erhalten. Hinzu kommen BLE,
Befehlspuffer, Wiederverbindung, Status und optionale Treiber. Die urspruengliche
Filt/Base-Diagnoseausgabe ist in dieser Fassung nicht enthalten; es werden wie
gewuenscht nur Touchereignisse und Statusmeldungen gesendet. Ein delay(1) gibt
dem Scheduler Zeit. Es werden keine eigenen Touchschwellen gesetzt.

Quellen:
https://github.com/adafruit/Adafruit_MPR121
https://docs.espressif.com/projects/arduino-esp32/en/latest/api/ble.html
https://learn.adafruit.com/adafruit-mma8451-accelerometer-breakout/wiring-and-test
https://learn.adafruit.com/adafruit-neopixel-uberguide/basic-connections
