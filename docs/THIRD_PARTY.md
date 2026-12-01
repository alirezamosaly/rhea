# Herkunft und Lizenzen

Die bisherige Firmware basierte auf dem Adafruit-MPR121-Beispiel. Die bestehende
Initialisierung und Touchauswertung wurden erhalten bzw. in Module übertragen.
Der ursprüngliche Hinweis bleibt hier vollständig erhalten:

```text
This is a library for the MPR121 12-channel Capacitive touch sensor

Designed specifically to work with the MPR121 Breakout in the Adafruit shop
  ----> https://www.adafruit.com/products/

These sensors use I2C communicate, at least 2 pins are required
to interface

Adafruit invests time and resources providing this open source code,
please support Adafruit and open-source hardware by purchasing
products from Adafruit!

Written by Limor Fried/Ladyada for Adafruit Industries.
BSD license, all text above must be included in any redistribution
```

Verwendete Adafruit-Bibliotheken enthalten ihre eigenen Lizenzdateien im
PlatformIO-Paket. Deren Hinweise wurden nicht entfernt. Capacitor Core und
Capacitor Community Bluetooth LE verwenden MIT-Lizenzen. Esbuild erhält
vorhandene rechtliche Bundle-Kommentare. Die vollständigen Paketlizenzen bleiben
in den installierten Abhängigkeiten; die Web-Auslieferung enthält eine zusätzlich
aus diesen Paketen kopierte Lizenzdatei. Produktbilder stammen unverändert aus
dem vorhandenen Repository beziehungsweise den vom Benutzer bereitgestellten Vorlagen.

Die modulare Firebase-JavaScript-Bibliothek 12.19.0 wird ausschließlich für die
optionale Interessenfunktion gebündelt. Die Apache-2.0-Lizenz und die enthaltene
protobuf-BSD-3-Clause-Lizenz stehen in [FIREBASE_LICENSE.txt](licenses/FIREBASE_LICENSE.txt)
und werden in die ausgelieferte Lizenzdatei übernommen. Quelle ist das
[offizielle Firebase-SDK-Repository](https://github.com/firebase/firebase-js-sdk/blob/main/LICENSE).
