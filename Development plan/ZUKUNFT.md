# Noch offene Hardware- und Produktentwicklung

Softwareseitiger Stand: [Architektur](../docs/ARCHITECTURE.md),
[Prüfergebnisse und Aufgaben](../docs/IMPLEMENTATION_REPORT.md).

- Elektrodenpositionen, Abmessungen, Touch=Wasser-Hypothese und erreichbare
  Auflösung durch unabhängige Messreihen validieren.
- MMA8451-Einbaurichtung, Neigungsschwellen und dynamische Störungen messen.
- WS2812-Versorgung, LED-Anzahl, Farbfolge, Pegelwandler und elektrische
  Helligkeits-/Stromgrenzen prüfen.
- Mechanische Dock-Erkennung benötigt zusätzliche verlässliche Hardwareinformation.
- Batterie-ADC, Spannungsteiler, Ladeelektronik und Statussignale sind unbekannt;
  daher keine vorgetäuschten Akkuwerte oder Schlafzustände.
- Light/Deep Sleep erst nach Prüfung von Wake-up, BLE-Lebenszyklus und Ereigniserhalt.
- OTA erst mit Authentifizierung, verifizierten Images und Wiederherstellung;
  bestehende Partitionen und Bootloader bleiben unverändert.
- Vor Produktfreigabe BLE-Pairing, Bonding und Besitz-/Reset-Konzept festlegen.
- Keine nativen Android-/iOS-Projekte vorhanden. Gemeinsame Web-Logik und
  Capacitor-BLE-Anbindung bleiben dafür nutzbar; native Berechtigungen und
  Hintergrundbetrieb sind separat auf echten Geräten zu testen.
