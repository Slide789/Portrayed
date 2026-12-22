<div align="center">

<img src="docs/readme/banner-de.png" alt="portrayed: Text einfügen, Switch sehen. Darunter die gezeichnete Front eines Switches mit 48 Ports.">

<br>

<a href="https://slide789.github.io/Portrayed/"><img src="https://img.shields.io/badge/app-live-7B2F63?style=for-the-badge&labelColor=1A2127" alt="App öffnen"></a>
<a href="https://github.com/Slide789/Portrayed/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/Slide789/Portrayed/ci.yml?branch=main&style=for-the-badge&labelColor=1A2127&label=CI" alt="Stand der CI"></a>
<img src="https://img.shields.io/badge/uploads-keine-7B2F63?style=for-the-badge&labelColor=1A2127" alt="Keine Uploads">
<img src="https://img.shields.io/badge/Tracker-keine-7B2F63?style=for-the-badge&labelColor=1A2127" alt="Keine Tracker">
<img src="https://img.shields.io/badge/PWA-offline%20nutzbar-C3CCD4?style=for-the-badge&labelColor=1A2127" alt="Installierbar, offline nutzbar">
<a href="LICENSE"><img src="https://img.shields.io/badge/Lizenz-MIT-C3CCD4?style=for-the-badge&labelColor=1A2127" alt="MIT-Lizenz"></a>

<br><br>

[English](README.md) · **Deutsch**

</div>

portrayed ist eine Web-App, die aus der eingefügten Textausgabe eines
Cisco-Switches seine Front zeichnet.

Du kennst das: Jemand fragt „Welcher Port ist frei?“, und die Antwort steckt in
500 Zeilen `show running-config`. Füge sie hier ein. Eine Sekunde später siehst
du den Switch, jeden Port an seinem Platz, mit seinem VLAN, dazu Trunks, freie
Ports und alles, was einen zweiten Blick wert ist. Klickst du auf einen Port,
erklärt er sich in Klartext, direkt neben den Originalzeilen.

Gedacht ist das für Admins und für Azubis, die noch lernen, was diese Zeilen
bedeuten. Alles läuft in deinem Browser, nichts wird hochgeladen.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/overview-dark-de.png">
  <img src="docs/screenshots/overview-light-de.png" alt="portrayed mit einem 48-Port-Switch: Ports nach VLAN gefärbt und nummeriert, dazu die Details von Port Gi1/0/19 mit den Originalzeilen">
</picture>

**Nicht mit Cisco verbunden (not affiliated with Cisco).** Cisco und Catalyst
sind Marken von Cisco Systems, Inc. Die Fronten sind eigene Zeichnungen und
tragen kein Cisco-Logo.

## Auf einen Blick

| Lesen | Sehen | Prüfen |
| :--- | :--- | :--- |
| Erkennt die Teile eines eingefügten Terminal-Logs selbst, auch mit Prompts, `--More--` und fehlendem Ende. | Zeichnet die Front deines Modells mit VLANs, Trunks, Port-Channels und Link-Zustand. Stacks und mehrere Switches passen in eine Ansicht. | Weist auf Auffälliges hin, vergleicht zwei Stände Port für Port und exportiert Bilder und eine Portliste. |

## Was du einfügst

```
terminal length 0
show running-config
show interfaces status
show vlan brief
show version
```

Nötig ist nur `show running-config`. Die anderen ergänzen, was dort nicht steht:

| Befehl | Ergänzt |
| :--- | :--- |
| `show interfaces status` | welche Ports gerade verbunden sind, Geschwindigkeit, err-disabled |
| `show vlan brief` | VLAN-Namen und welche VLANs es wirklich gibt |
| `show version` | Modell und Softwareversion |

Füge alles in ein Feld ein, öffne Dateien oder zieh sie auf die Seite. Bei
mehreren Switches kommen die Ausgaben einfach nacheinander: Der Hostname hält
sie auseinander.

**Geraten wird nichts.** Was nicht im Text steht, erscheint als unbekannt, und
wo eine Voreinstellung von Cisco gilt, steht das dabei. Zeilen, die die App
nicht versteht, listet sie auf, statt sie zu verschlucken.

## Das Bild

Die App kennt 325 Catalyst-Access-Modelle, vom 2950 bis zum 9300X und C9350.
Steht das Modell im Text, wird es erkannt, sonst wählst du es aus der Liste.
Die Suche findet auch kurze Namen wie 2960G. Bei 294 davon folgt die Anordnung von Ports, Uplinks, Leuchten und Tasten den
Abbildungen und Fotos in Ciscos Hardware-Handbüchern und Datenblättern. Oft
steht eine Abbildung für alle Modelle derselben Bauform. Für die übrigen 31
gab es keine brauchbare Quelle. Sie werden neutral mit der richtigen Portzahl
gezeichnet, und die App sagt das dazu.

VLANs haben immer eine Nummer, nie nur eine Farbe. Ein Klick auf ein VLAN hebt
seine Ports hervor und die Trunks, die es führen. Oder du suchst nach einer
Beschreibung.

![Ein Zweier-Stack und ein weiterer Switch, auf allen sind die Ports von VLAN 60 hervorgehoben](docs/screenshots/stack-de.png)

## Hinweise

Es gibt drei Stufen: wichtig, prüfen und Info. Jeder Hinweis nennt Ports,
Originalzeilen, Grund und einen Befehlsvorschlag, mit einer Warnung, wenn der
Befehl etwas trennen könnte. portrayed achtet unter anderem auf:

- Telnet, die unverschlüsselte Weboberfläche, bekannte SNMP-Communitys
- `enable password`, Passwörter im Klartext und vom Typ 7
- Trunks, die alle VLANs erlauben, natives VLAN 1, Ports in VLAN 1
- PortFast ohne BPDU Guard, Ports, die Trunking aushandeln
- Ports in err-disabled, Ports ohne Link, VLANs, die es nicht gibt

Die Aussagen sind mit der Cisco-Dokumentation geprüft. Die Befehle wurden nicht
auf einem echten Switch ausprobiert, lies sie also, bevor du sie verwendest.

<details>
<summary><b>Screenshot</b></summary>

![Die Liste der Hinweise, „PortFast ohne BPDU Guard“ ist aufgeklappt: Grund, vier Ports, Originalzeilen und Befehlsvorschlag](docs/screenshots/hints-de.png)

</details>

## Zwei Stände vergleichen

Füge einen älteren Stand neben dem aktuellen ein. portrayed vergleicht, was die
Einstellungen bedeuten, nicht die Zeilen: Eine andere Reihenfolge oder eine
ausgeschriebene Voreinstellung ist keine Änderung. Geänderte Ports bekommen im
Bild ein Zeichen, und jede Änderung steht in Klartext da. Globale Einstellungen
werden nicht verglichen.

![Vergleich: 12 geänderte Ports mit Zeichen im Bild und einer Liste, was vorher galt und was jetzt gilt](docs/screenshots/compare-de.png)

## Export

- **PNG oder SVG**: die Front mit Legende, Schriften inklusive.
- **CSV**: die Portliste für Excel und andere Tabellenprogramme. Zellen, die
  als Formel ausgeführt würden, werden entschärft.

Hostname, IP- und MAC-Adressen, Beschreibungen und VLAN-Namen lassen sich
weglassen.

## Datenschutz

<img src="docs/screenshots/mobile-de.png" alt="portrayed auf dem Handy im dunklen Design" width="260" align="right">

- **Nichts verlässt dein Gerät.** Es gibt keinen Serverteil, keine Tracker,
  keine Cookies und keine externen Schriften. Eine strenge Content Security
  Policy lässt den Browser Verbindungen zu anderen Servern blockieren, und ein
  automatischer Test prüft, dass keine Anfrage die Seite verlässt.
- **Dein Text wird nicht gespeichert.** Nach dem Neuladen ist er weg. Gemerkt
  werden nur Sprache und Farbschema.
- **Geheimnisse werden schon beim Einfügen ersetzt.** Passwörter, Hashes,
  SNMP-Communitys, RADIUS- und TACACS-Schlüssel und Pre-shared Keys werden zu
  `<redacted>`, bevor etwas gezeichnet wird, und landen nie in einem Export.
  Das funktioniert über bekannte Befehle und Muster. Prüfe ein Bild also
  trotzdem, bevor du es weitergibst.
- **Hosting:** GitHub Pages liefert die Seite aus und protokolliert die
  IP-Adressen der Besucher, siehe
  [Datenschutzerklärung von GitHub](https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement).

Über das Browser-Menü installiert, funktioniert portrayed auch offline.

<br clear="right">

## Bekannte Grenzen

- Gemacht für IOS und IOS XE auf Catalyst-Access-Switches. NX-OS und modulare
  Switches wie der Catalyst 9400 werden nicht unterstützt.
- Getestet ist die App mit erfundenen Ausgaben, nicht mit einer Sammlung echter.
  Wird eine Zeile nicht verstanden oder sieht eine Front falsch aus,
  [melde es bitte](https://github.com/Slide789/Portrayed/issues/new), aber ohne
  echte Konfigurationen.
- Zwei Switches mit demselben Hostnamen gelten als einer.
- Einstellungen aus einer Vorlage (`source template`) werden nicht aufgelöst.

## Lokal entwickeln

Es gibt keinen Build-Schritt: Der Ordner `app` ist die Website.

```bash
git clone https://github.com/Slide789/Portrayed.git
cd Portrayed
npm install      # nur für die Tests nötig
npm start        # liefert app/ unter http://localhost:8080/ aus
```

| Befehl | Wirkung |
| :--- | :--- |
| `npm test` | Unit-Tests und End-to-End-Tests in Chromium |
| `npm run test:unit` | Unit-Tests (eingebauter Test-Runner von Node) |
| `npm run test:e2e:all` | End-to-End-Tests in Chromium, Firefox und WebKit |
| `npm run examples` | schreibt die erfundenen Beispielausgaben |
| `npm run precache` | aktualisiert die Offline-Dateiliste nach Änderungen in `app/` |
| `npm run readme` | erzeugt Banner und Screenshots dieser Seite |

Vor den End-to-End-Tests einmal `npx playwright install` ausführen. Die Logik
(Parser, Schwärzung, Hinweise, Vergleich, Zeichnung) liegt in `app/js/core` und
fasst die Seite nie an, die Oberfläche liegt in `app/js/ui`.

## Lizenz

[MIT](LICENSE) © Slide. Die Schriften Atkinson Hyperlegible Next und Barlow
Condensed stehen unter der SIL Open Font License 1.1, die Lizenztexte liegen in
`app/fonts`. Alle Namen, Adressen und Passwörter in den Beispielen sind erfunden.
