# Trainings-App

Installierbare Web-App ohne Server und ohne Build-Schritt. Alle Trainingsdaten bleiben in der IndexedDB des Geräts.

## Veröffentlichen (GitHub Pages)

1. Auf github.com ein neues **öffentliches** Repository anlegen, zum Beispiel `training`.
2. „uploading an existing file“ wählen und den **Inhalt** dieses Ordners hineinziehen (`index.html` muss ganz oben liegen), dann „Commit changes“.
3. **Settings → Pages**: Source „Deploy from a branch“, Branch `main`, Ordner `/ (root)`, speichern.
4. Nach ein paar Minuten läuft die App unter `https://NAME.github.io/training/`.

## Auf dem iPhone installieren

1. Adresse in **Safari** öffnen.
2. Teilen → „Zum Home-Bildschirm“ → „Als Web-App öffnen“ eingeschaltet lassen → Hinzufügen.
3. App einmal mit Internet vom Home-Bildschirm starten. Danach geht sie offline.

Trainings immer in der App vom Home-Bildschirm eintragen, nicht im Safari-Tab: Beide haben getrennte Daten.

## Ändern

- Übungen, Sätze, Wiederholungen, Pausen, Ausweichübungen: `js/plan.js`
- Animationen und Tipps: `js/anim/exercises.js`
- **Bei jeder Änderung** die Versionsnummer in `sw.js` (`VERSION`) und `js/app.js` (`APP_VERSION`) erhöhen, sonst behält das iPhone den alten Stand. Neue Dateien in `sw.js` unter `FILES` eintragen.
- Animationen prüfen: `vorschau.html` lokal öffnen (`python3 -m http.server 8090`), Prüfbogen mit `vorschau.html?pruef=0,0.5,1&spalten=6&h=280`
