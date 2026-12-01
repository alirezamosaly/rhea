# RHEA-Bilder und 3D-Ansicht

Die acht WebP-Dateien sind nach Farbvariante und Motiv benannt. Bei den Titelbildern bleibt links Platz für den Text der Website. Die Bilder enthalten keine eingebaute Überschrift.

## In die Website einbinden

Lege `RHEA-3D.html` in den öffentlich ausgelieferten Ordner der Website, zum Beispiel neben die Startseite. Wenn sie gemeinsam mit der Seite im selben Ordner liegt, funktioniert die Einbindung so:

```html
<iframe
  src="./RHEA-3D.html"
  title="RHEA-Flasche in 3D"
  loading="lazy"
  style="display:block;width:100%;height:clamp(420px,68vh,680px);border:0"
></iframe>
```

Die einzelne HTML-Datei enthält die vollständige Ansicht und lässt sich auch im Browser öffnen. Die Darstellung verwendet WebGL und hat keine externen Abhängigkeiten. Drehen funktioniert per Maus, Touch und Pfeiltasten. Die Bedienelemente wechseln zwischen Schwarz und Weiß, zoomen und setzen den Blickwinkel zurück.

Das Modell wurde anhand der Renderings nachgebildet. Der Schriftzug, das Material und die Lichtwirkung sind für die interaktive Darstellung vereinfacht.
