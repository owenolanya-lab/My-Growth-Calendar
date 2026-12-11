# My Growth Calendar

A personal habit, goals, calendar, and countdown dashboard. It runs in your browser and saves data automatically to that browser's local storage; there is no server or account.

## Run locally

1. Open this folder in VS Code.
2. Open `index.html` in a browser. For the best local development experience, use the **Live Server** VS Code extension and choose **Open with Live Server**.
3. Your information is saved automatically in the browser where you use the app.

No package installation or build step is required. An internet connection is only needed to load the optional Google Fonts; the application itself works offline after the page files are available.

## Your data and backups

- The app saves habits, check-ins, goals, countdowns, settings, and notes in browser local storage.
- Go to **Settings → Export backup** to download a JSON backup.
- Use **Import backup** to restore a previously exported backup. Import replaces the current data in this browser.
- Browser storage is device- and browser-specific. Export a backup before clearing browser data or moving to another browser/device.

## Tracking

- On the overview, click a habit's check button to mark it done for today.
- In the calendar, navigate across months and years, select a date, then mark habits done, missed, or clear their status.
- Add and edit notes for past or current dates from the selected-day calendar panel.
- Daily completion is the percentage of your current habits completed. Calendar indicators show all-done, partial, or missed check-ins.
- The overall streak counts consecutive days on which every current habit is marked done. Individual habit streaks are shown in the habit list.

## Notes

This is a static, local-first app. It does not sync data between browsers or devices. Avoid using private browsing if you want data to persist after closing the browser.
