# Technik-Quiz

Quiz-App fürs Ingenieurstudium im Tech-Design: über 38 000 Fragen zu Mathe, Physik, Technischer Mechanik, Elektrotechnik, Thermodynamik, Werkstoffkunde, Informatik, Strömungsmechanik, Maschinenelementen und Allgemeinwissen.

**App öffnen:** https://tobiasabeltshauser08-hash.github.io/technik-quiz/

## Auf dem Handy installieren
- **Android (Chrome):** Link öffnen → Menü ⋮ → **App installieren**.
- **Samsung Internet:** Menü ≡ → **Seite hinzufügen zu** → **Startbildschirm**.
- **iPhone (Safari):** Teilen → **Zum Home-Bildschirm**.

## Funktionen
- **Runden** mit 10 Fragen pro Fach oder gemischt, mit Erklärung nach jeder Antwort.
- **Tagesquiz:** jeden Tag 10 neue Fragen aus allen Fächern, mit Serie.
- **Fehler-Training:** falsch beantwortete Fragen kommen wieder, bis sie sitzen.
- **Zeitmodus:** 20 Sekunden pro Frage.
- **Statistik:** Trefferquote pro Fach, Tagesquiz der letzten 14 Tage.

## Fragen
- `js/questions.js`: rund 1 100 von Hand geschriebene und geprüfte Fragen. Quellen in `tools/src/`, bauen mit `npm run build:questions`.
- `js/generators.js`: Generatoren für Rechenaufgaben und Tabellenwissen (Hauptstädte, Periodensystem, Einheiten). Die richtige Antwort wird berechnet, falsche Antworten sind typische Fehler.
- Prüfen: `npm test`.

Alles läuft offline auf dem Gerät, ohne Konto. Fortschritt liegt im localStorage.
Nach Änderungen die Versionsnummer in `sw.js` erhöhen.
