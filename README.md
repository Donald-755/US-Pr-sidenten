# ★ POTUS Study Guide

Lern-App für alle 47 Amtszeiten der US-Präsidenten: Nummer/Reihenfolge, Amtszeit, Partei und 2–4 Fakten pro Präsident.
Gestaltet im Stil der US-Regierung mit Neobrutalismus-Elementen. Läuft als Web-App (PWA) auf dem iPhone-Homescreen, auch offline.

**Lernmodi:**
- **Karteikarten**: Nr. → Name oder Name → Nr., mit Fakten und Vizepräsident(en) auf der Rückseite
- **Quiz**: 10 Fragen, Multiple Choice (Nummer, Name, Nachfolger, Fakten)
- **Training → Ordnen**: Präsidenten in die richtige Reihenfolge tippen
- **Training → Marathon**: alle 47 (oder gewählte Abschnitte) der Reihe nach eintippen, mit Stoppuhr, Fehlerzähler, Tipps, Rekord und Aufgeben-Knopf
- **Training → Kette**: so weit wie möglich der Reihe nach eintippen; bei einer Lücke werden die nächsten 3 gezeigt, dann geht es von vorne los
- **Abschnitte**: in allen Lernmodi lassen sich mehrere Epochen gleichzeitig auswählen
- **Lexikon → Liste**: Suche nach Name, Nummer, Jahr, Stichwort oder Vizepräsident
- **Lexikon → Statistik**: häufigste Vor- und Nachnamen, Parteien, Alter, Geburtsstaaten, Rekorde und Kurioses
- **Lexikon → Zeitstrahl**: 1776 bis heute mit Epochen, wichtigen Ereignissen und Amtsdauer als Balken

**Extras:** Intro-Animation beim Start (Tippen überspringt) · Präsident des Tages · 15 Abzeichen/Orden · Backup-Code zum Sichern und Wiederherstellen

**Fortschritt:** jeder Präsident bringt 0–5 Punkte (= Level), insgesamt 235 Punkte = 100 %. Wird lokal auf dem Gerät gespeichert (Level 0–5 pro Präsident, Quiz-Quote, Tage-Serie, Abzeichen). Schwache Präsidenten kommen öfter dran. Mit dem Filter „★ Schwächen“ übst du nur die, die noch nicht sitzen.

---

## Installation über GitHub Pages (geht komplett vom iPhone aus)

### 1. Repository anlegen
1. Auf [github.com](https://github.com) einloggen (oder kostenloses Konto erstellen).
2. Oben rechts **+ → New repository**.
3. Name z. B. `potus`, Sichtbarkeit **Public** (GitHub Pages ist bei kostenlosen Konten nur für öffentliche Repos verfügbar).
4. **Create repository**.

### 2. Dateien hochladen
1. ZIP-Datei in der **Dateien**-App antippen → sie wird automatisch entpackt.
2. Im neuen Repo auf **uploading an existing file** (bzw. **Add file → Upload files**) tippen.
3. **Alle Dateien** aus dem entpackten Ordner auswählen (alle liegen auf einer Ebene, keine Unterordner nötig):
   `index.html, style.css, app.js, data.js, sw.js, manifest.webmanifest, apple-touch-icon.png, icon-192.png, icon-512.png, splash-1206x2622.png, README.md`
4. Unten **Commit changes**.

### 3. GitHub Pages einschalten
1. Im Repo: **Settings → Pages** (am Handy ggf. über das Menü „…“ zu Settings).
2. Bei **Source**: „Deploy from a branch“, Branch **main**, Ordner **/ (root)** → **Save**.
3. 1–2 Minuten warten. Die Adresse lautet dann:
   `https://DEIN-BENUTZERNAME.github.io/potus/`

### 4. Auf den Homescreen
1. Die Adresse in **Safari** öffnen (wichtig: Safari, nicht Chrome).
2. **Teilen-Symbol** (Quadrat mit Pfeil) → **Zum Home-Bildschirm** → **Hinzufügen**.
3. Fertig – die App startet jetzt im Vollbild mit eigenem Icon und funktioniert auch offline.

---

## Hinweise

- **Fortschritt** liegt nur auf diesem Gerät. Wenn du die App vom Homescreen löschst, ist auch der Fortschritt weg – mach vorher unter **Start → Backup** eine Sicherung (Code in die Notizen kopieren).
- **Änderungen/Updates:** Datei im Repo ersetzen und in `sw.js` die Zeile `const CACHE = "potus-v14";` hochzählen (z. B. `potus-v15`). Danach die App einmal schließen und neu öffnen.
- **Fakten anpassen:** alles steht in `data.js` – Präsidenten/Fakten, Vizepräsidenten (`VPS`) und Zeitstrahl-Ereignisse (`EVENTS`).
- Grover Cleveland (22 & 24) und Donald Trump (45 & 47) haben jeweils zwei Einträge, weil sie zwei nicht aufeinanderfolgende Amtszeiten hatten. Stand der Daten: November 2026.
