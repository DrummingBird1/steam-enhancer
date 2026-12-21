# Store-Eintrag: Deutsch

## Name
Steam Enhancer

## Kurzbeschreibung (max. 132 Zeichen)
Klare Steam-Preise: Preisverlauf, Regionalpreise, Wunschliste, Erlös nach Marktgebühren und Änderungen in Tauschangeboten.

## Ausführliche Beschreibung

<!-- BEGIN description: copied from descriptions/de.txt by `node scripts/check-descriptions.js --write` -->
```text
Steam Enhancer zeigt die Zahlen hinter einem Preis auf Steam, für alle, die Spiele kaufen, den Community-Markt nutzen oder Gegenstände tauschen: echte Tiefstpreise, Angebote auf der Wunschliste, was nach der Marktgebühr übrig bleibt und was sich in einem Tauschangebot geändert hat.

Es zeigt und rechnet. Es kauft, verkauft, stellt nichts ein und nimmt keine Tauschangebote für dich an. Kostenlos, Open Source, ohne Werbung, ohne Konto, ohne Telemetrie.

💰 Preise
• Der niedrigste Preis gerade jetzt und der historische Tiefstpreis auf Steam
• Ein Preisdiagramm über bis zu drei Jahre: Datum und Preis beim Überfahren mit der Maus
• Regionale Preise in deiner Währung, die günstigsten zuerst (aus, bis du es einschaltest)
• Preisalarme mit Währung, gesetzt auf der Spielseite oder in der Wunschliste und geprüft, solange dein Browser offen ist (aus, bis du sie einschaltest)
• Wie lange der aktuelle Preis schon gilt und wann er zuletzt gefallen ist
• Preise anderer Shops, historische Tiefstpreise, das volle Diagramm, wie lange ein Preis gilt sowie Preis- und Angebotsalarme kommen von IsThereAnyDeal und brauchen einen eigenen kostenlosen API-Schlüssel: Registriere eine App unter isthereanydeal.com/apps/my/ und füge den Schlüssel in den Optionen ein. Die anderen Werkzeuge funktionieren ohne ihn

📋 Wunschliste
• Eine Tabelle für die ganze Wunschliste: Preis, Rabatt, historischer Tiefstpreis, Bewertungen, Steam-Deck-Status, dein Alarmpreis
• Summen: Kosten jetzt gegenüber dem vollen Preis und wie viele Spiele im Angebot, am Tiefstpreis oder an deinem Zielpreis sind
• Suchen, sortieren, filtern und als CSV oder JSON exportieren
• Was seit deinem letzten Besuch der Wunschliste in diesem Browser günstiger wurde
• Mehrere Angebote auf einmal kommen als eine Benachrichtigung, die sie auflistet
• Sortieren nach dem niedrigsten gesehenen Preis und nach Preis pro Stunde

🎮 Shop-Seiten
• Steam-Deck-Status und ProtonDB-Bewertung
• Preis pro Stunde: aus deinen eigenen Stunden, wenn du das Spiel besitzt, sonst aus der mittleren Spielzeit der Rezensenten. Es steht dabei, woher die Zahl kommt
• Aktuelle und alle Bewertungen nebeneinander
• Aufschlüsselung der Bewertungen, ein Hinweis auf mögliches Review-Bombing und ein Filter über eine Stichprobe von Bewertungen
• Erfolgsstatistiken, Spieler online, private Notizen pro Spiel
• Spiele hervorheben, die du besitzt, dir wünschst oder ignorierst, und ausblenden, was du nicht sehen willst

🏪 Markt und Inventar
• Was du nach der Steam-Gebühr erhalten würdest, nach den Gebührenregeln der Geldbörse auf der Seite
• Verkaufstisch: Gegenstände wählen, Menge und Preis festlegen und sehen, was der Käufer zahlt, wie hoch die Gebühr ist und was dir bleibt. Ein Gegenstand ohne Marktpreis zeigt „unbekannt“, nie einen erfundenen Betrag
• Prüfen, welche deiner Angebote noch die günstigsten sind. Einzeln entfernen, nach einer Rückfrage mit Name und Preis
• Inventarwert, der sagt, wie viele Gegenstände wirklich einen Preis hatten
• Marktbuch: die Zeilen deines eigenen Marktverlaufs, die du öffnest, summiert pro Gegenstand und pro Monat mit Gebühren, und ein CSV-Export. Nur in diesem Browser gespeichert
• Preisdiagramm, Hilfe beim Orderbuch, Duplikate, private Notizen pro Gegenstand

🤝 Tauschangebote
• Werte für beide Seiten, mal Menge, Gegenstände ohne Preis werden getrennt gezählt
• Was sich seit deinem letzten Blick geändert hat, auch ein Gegenstand, der durch ein anderes Exemplar mit demselben Namen ersetzt wurde
• Beide Seiten nebeneinander: Gegenstände, bekannter Wert und wie viele Tage Steam die Gegenstände zurückhalten würde, wie es die Tauschseite angibt
• Gedrückt halten, um Steams Bestätigungsknopf freizugeben. Eine Änderung im Angebot sperrt ihn wieder

✨ Außerdem
• Einblicke in die Bibliothek mit deinem eigenen Steam-Web-API-Schlüssel: eine Backlog-Tafel zum Sortieren und Markieren (fertig, zurückgestellt), meistgespielt, was als Nächstes, CSV-Export
• Nach jedem Update eine Seite mit den Neuerungen und eine kurze Zusammenfassung im Popup der Symbolleiste
• Alarmverlauf im Popup der Symbolleiste, mit Ruhezeiten
• Einstellungen mit Suche, Voreinstellungen, Sicherung und Wiederherstellung sowie Tastenkürzeln
• Ein Fehlerbericht, den du lesen und kopieren kannst. Er wird nirgendwohin gesendet
• Mit der Tastatur bedienbar. Englisch, Hebräisch (von rechts nach links), Russisch, Deutsch und Portugiesisch (Brasilien)

🔒 Datenschutz
Wir haben keinen Server, und der Entwickler erhält nichts. Dein Browser fragt diese Dienste direkt an, nur für das, was du dir ansiehst oder wofür du einen Alarm gesetzt hast:
• Steam: die Seiten und Preise, die du ansiehst, mit deiner normalen Steam-Sitzung
• IsThereAnyDeal: das Spiel und dein Land, mit deinem Schlüssel
• ProtonDB: die Spielnummer
• open.er-api.com: der Name einer Währung, für Wechselkurse
• Deine Schlüssel, Notizen, Zielpreise und dein Tauschverlauf werden in diesem Browser gespeichert. Schalter und ähnliche Einstellungen werden über dein Browserprofil synchronisiert, wenn die Synchronisierung an ist
• Links zu anderen Seiten öffnen sich nur, wenn du sie anklickst. Manche dieser Adressen enthalten eine Steam-ID oder eine Spielnummer

⚠️ Gut zu wissen
• Preise können verspätet sein oder fehlen. Prüfe deshalb den Betrag in Steams eigenem Fenster, bevor du etwas bestätigst
• Steams Regeln gelten für alles, was du auf Steam tust, mit oder ohne Erweiterung
• Wir haben keine eigenen Affiliate-Links. Links von IsThereAnyDeal können deren Links enthalten
• Inoffiziell. Nicht verbunden mit, unterstützt oder gesponsert von Valve Corporation, IsThereAnyDeal, Augmented Steam oder Steam Inventory Helper. „Steam“ ist eine Marke der Valve Corporation
• Open Source unter der MIT-Lizenz. Mit Hilfe von KI gebaut und vom Entwickler geprüft

🆕 Neu in 2.0.0
• Der Verkaufstisch rechnet nur. Schnellverkauf, Sofortverkauf und das Verkaufen vieler Gegenstände auf einmal sind entfernt: Du verkaufst in Steams eigenem Fenster
• Tauschangebote zeigen, was sich seit deinem letzten Blick geändert hat, und Gegenstände ohne Preis zählen nicht mehr als null
• API-Schlüssel bleiben in diesem Browser und sind nur auf Wunsch in Sicherungen enthalten
• Zielpreise merken sich ihre Währung
• Die Markt-Werkzeuge funktionieren mit Steams neuen Gegenstandsseiten

🔗 Links
• Website: https://drummingbird1.github.io/steam-enhancer/
• Seite der Erweiterung: https://solvaris-website.pages.dev/projects/steam-enhancer/
• Solvaris: https://solvaris-website.pages.dev/
• Datenschutzerklärung: https://github.com/DrummingBird1/steam-enhancer/blob/main/store-assets/privacy-policy.md
• Hilfe und Fehlermeldungen: https://github.com/DrummingBird1/steam-enhancer/issues
• Quellcode: https://github.com/DrummingBird1/steam-enhancer
• Ko-fi: https://ko-fi.com/solvaris1
• Buy Me a Coffee: https://buymeacoffee.com/solvaris
• Patreon: https://www.patreon.com/c/Solvaris
```
<!-- END description -->

## Neu in 2.0.0
<!-- BEGIN whats-new: copied from descriptions/de.txt by `node scripts/check-descriptions.js --write` -->
• Der Verkaufstisch rechnet nur. Schnellverkauf, Sofortverkauf und das Verkaufen vieler Gegenstände auf einmal sind entfernt: Du verkaufst in Steams eigenem Fenster
• Tauschangebote zeigen, was sich seit deinem letzten Blick geändert hat, und Gegenstände ohne Preis zählen nicht mehr als null
• API-Schlüssel bleiben in diesem Browser und sind nur auf Wunsch in Sicherungen enthalten
• Zielpreise merken sich ihre Währung
• Die Markt-Werkzeuge funktionieren mit Steams neuen Gegenstandsseiten
<!-- END whats-new -->
