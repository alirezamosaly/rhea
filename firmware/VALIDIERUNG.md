# Validierung

- ESP32-S3-PlatformIO-Firmware kompiliert erfolgreich mit
  `espressif32@6.12.0`, Seeed XIAO ESP32-S3 und Arduino-Framework.
- Erweiterung um eFuse-Geräte-ID, MPR121-Rohdatenmodus und Rohdaten-CHARACTERISTIC
  wurde kompiliert. Keine reale Sensoraufnahme, keine Hardwareübertragung und
  keine Hardwarekalibrierung durchgeführt.
- `firmware.bin` wurde erzeugt. Upload auf das reale Gerät und BLE-Rohdatenprüfung
  sind noch erforderlich.
- Keine bestätigte Messauflösung, Wiederholgenauigkeit oder Kalibrierung.
- Keine bestätigte Dockingstation-Erkennung, Batteriemessung oder Sleep-Funktion.
- OTA, Partitionierung und bestehender Flash-Aufbau wurden nicht verändert.
- Zehn Host-Pruefungen der tatsaechlichen Befehlsfunktion erfolgreich:
  PING, RGB setzen, OFF, BRIGHT ohne Wiedereinschalten, Werte ueber 255,
  negative Werte, zusaetzlicher Text, Helligkeit ausserhalb des Bereichs,
  aeussere Leerzeichen/CRLF, unbekannter Befehl.
- Nach lokalem Build und Upload den in README beschriebenen Test durchfuehren.
