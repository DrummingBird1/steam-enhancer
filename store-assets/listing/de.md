# Store-Eintrag: Deutsch

## Kurzbeschreibung (max. 132 Zeichen)
Klare Steam-Preise: Preisverlauf, Regionalpreise, Wunschliste, Erlös nach Marktgebühren und Änderungen in Tauschangeboten.

## Ausführliche Beschreibung

**Steam Enhancer** zeigt die Zahlen hinter einem Preis auf Steam: ob ein Rabatt wirklich ein Tiefstpreis ist, was sich auf deiner Wunschliste lohnt, was dir nach der Marktgebühr bleibt und was sich in einem Tauschangebot geändert hat.

Es zeigt an und rechnet. Es kauft nicht, verkauft nicht, stellt keine Gegenstände ein und nimmt keine Tauschangebote für dich an. Kostenlos, Open Source, ohne Werbung, ohne Konto, ohne Telemetrie.

### Preise
• Der günstigste Preis im Moment und Steams historischer Tiefstpreis
• Preisdiagramm über bis zu drei Jahre: Datum und Preis beim Überfahren
• Regionalpreise in deine Währung umgerechnet, günstigste zuerst (aus, bis du es einschaltest)
• Preisalarme mit Währung, gesetzt auf der Spieleseite oder in der Wunschliste, geprüft solange dein Browser läuft
• Seit wann der aktuelle Preis gilt und wann er zuletzt gesenkt wurde

Preise anderer Shops, Tiefstpreise, das volle Diagramm, die Dauer eines Preises sowie Preis- und Angebotsalarme kommen von IsThereAnyDeal und brauchen deinen eigenen kostenlosen API-Schlüssel: registriere eine App unter isthereanydeal.com/apps/my/ und füge den Schlüssel in den Optionen ein. Die übrigen Werkzeuge funktionieren ohne.

### Wunschliste
• Eine Tabelle für die ganze Wunschliste: Preis, Rabatt, Tiefstpreis, Rezensionen, Steam-Deck-Status, dein Alarmpreis
• Summen: Kosten jetzt gegenüber Vollpreis, Spiele im Angebot, zum Tiefstpreis oder an deinem Zielpreis
• Suchen, sortieren, filtern und als CSV oder JSON exportieren
• Was seit deinem letzten Öffnen der Wunschliste in diesem Browser billiger wurde
• Mehrere Angebote auf einmal kommen als eine Benachrichtigung mit Liste; sortieren nach niedrigstem Preis bisher und nach Preis pro Stunde

### Shop-Seiten
• Steam-Deck-Status und ProtonDB-Bewertung
• Preis pro Stunde: aus deinen eigenen Stunden, wenn dir das Spiel gehört, sonst aus dem Median der Spielzeit in den Rezensionen auf der Seite. Es steht dabei, woher
• Neuere und alle Rezensionen nebeneinander
• Aufteilung der Rezensionen, Hinweis auf mögliches Review-Bombing, Live-Filter für Rezensionen
• Erfolgsstatistik, Spieler online, private Notizen pro Spiel
• Spiele hervorheben, die du besitzt, dir wünschst oder ignorierst, und Unerwünschtes ausblenden

### Markt und Inventar
• Was du nach Steams Gebühr erhalten würdest, nach den Gebührenregeln des Guthabens auf der Seite
• Verkaufstisch: Gegenstände wählen, Menge und Preis eingeben und sehen, was der Käufer zahlt, wie hoch die Gebühr ist und was dir bleibt. Ohne Marktpreis steht dort „unbekannt“, nie ein erfundener Betrag
• Prüfe, welche deiner Angebote noch die günstigsten sind. Entfernt wird eines nach dem anderen, nach einer Rückfrage mit Name und Preis
• Inventarwert mit Angabe, wie viele Gegenstände wirklich einen Preis haben
• Marktbuch: die Zeilen deines eigenen Marktverlaufs, die du öffnest, pro Gegenstand und Monat summiert, mit Gebühren und CSV-Export. Nur in diesem Browser gespeichert
• Preisdiagramm, Orderbuch-Hilfe, Duplikate, private Notizen pro Gegenstand

### Tauschangebote
• Werte für beide Seiten, mal Menge; Gegenstände ohne Preis werden getrennt gezählt
• Was sich geändert hat, seit du hingesehen hast, auch wenn ein Gegenstand durch ein anderes Exemplar mit gleichem Namen ersetzt wurde
• Beide Seiten nebeneinander: Gegenstände, bekannter Wert und wie viele Tage Steam sie zurückhalten würde, laut der Tauschseite
• Steams Bestätigungsknopf wird erst durch Gedrückthalten frei. Eine Änderung im Angebot sperrt ihn wieder

### Außerdem
• Bibliothek-Einblicke mit deinem eigenen Steam-Web-API-Schlüssel: eine Rückstau-Tafel zum Sortieren und Markieren (beendet, zurückgestellt), meistgespielt, was als Nächstes, CSV-Export
• Nach jedem Update eine Seite mit den Neuerungen und eine kurze Zusammenfassung im Popup
• Alarmverlauf im Popup der Symbolleiste, mit Ruhezeiten
• Einstellungen mit Suche, Voreinstellungen, Sicherung und Wiederherstellung, und Tastenkürzel
• Ein Problembericht zum Lesen und Kopieren. Er wird nirgendwohin gesendet
• Mit der Tastatur bedienbar. Englisch, Hebräisch (rechts nach links), Russisch, Deutsch und Portugiesisch (Brasilien)

### Was wohin gesendet wird
Wir haben keinen Server. Dein Browser fragt diese Dienste direkt, nur zu dem, was du ansiehst oder wofür du einen Alarm gesetzt hast:
• Steam: die Seiten und Preise, die du ansiehst, mit deiner normalen Steam-Sitzung
• IsThereAnyDeal: das Spiel und dein Land, mit deinem Schlüssel
• ProtonDB: die Nummer des Spiels
• open.er-api.com: der Name einer Währung, für Wechselkurse
Schlüssel, Notizen, Zielpreise und Tauschverlauf liegen in diesem Browser. Schalter und ähnliche Einstellungen werden über dein Browserprofil synchronisiert, wenn die Synchronisierung an ist.

### Gut zu wissen
Preise können verspätet sein oder fehlen. Prüfe den Betrag in Steams eigenem Fenster, bevor du etwas bestätigst. Steams Regeln gelten für alles, was du auf Steam tust, mit oder ohne Erweiterung. Wir haben keine eigenen Affiliate-Links; Links von IsThereAnyDeal können deren enthalten.

Open Source unter MIT-Lizenz: https://github.com/DrummingBird1/steam-enhancer

---

**Inoffiziell.** Nicht mit Valve Corporation, IsThereAnyDeal, Augmented Steam oder Steam Inventory Helper verbunden und von ihnen weder unterstützt noch gesponsert. „Steam“ ist eine Marke der Valve Corporation.

Steam Enhancer wird mit Hilfe von KI entwickelt und vom Entwickler überprüft.

## Neu in 2.0.0
• Schnellverkauf, Sofortverkauf und der Verkauf vieler Gegenstände auf einmal sind weg. Der neue Verkaufstisch rechnet nur, verkauft wird in Steams eigenem Fenster. Die alten Knöpfe konnten bei fehlendem Preis zu einem falschen Preis einstellen oder einen ganzen Stapel anbieten
• Tauschangebote zeigen, was sich geändert hat, seit du hingesehen hast, und Gegenstände ohne Preis zählen nicht mehr als null
• API-Schlüssel bleiben in diesem Browser und kommen nur auf Wunsch in die Sicherung. Zielpreise merken sich ihre Währung
