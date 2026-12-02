# My Taskboard

A simple, local, Jira-inspired personal task manager. No server, no build step, no dependencies.

## Features

- **Calendar** (home): monthly view, tasks shown inside each date, colour-coded by status, month navigation.
- **Daily Tasks**: click a date to open a three-column board (Ready / In Progress / Done). Create, edit, delete, drag between columns, set time spent and a reminder.
- **Performance Analysis**: totals, completion rate, time spent, daily/weekly/monthly summaries, and a completion trend chart.
- **Backup**: export/import your data as a JSON file (footer links).

## Run it

Option 1: double-click `index.html`.

Option 2 (recommended): serve it locally so the browser always treats it as the same site.

```bash
python -m http.server 8000
```

Then open <http://localhost:8000>.

## Where is my data?

In your browser's `localStorage`, on this machine only. Notes:

- Data is tied to the browser *and* the address you open it from. `file:///...` and `http://localhost:8000` have separate storage, so pick one and stick with it.
- Clearing site data or browser history removes your tasks. Use **Export backup** regularly.
- Reminders show in the app (and as a desktop notification if you allow it) while the page is open.

## Requirements

- Any modern browser (Chrome, Edge, Firefox, Safari)
- Optional: Python 3 (only for the local server option)

## Files

| File | Purpose |
|------|---------|
| `index.html` | Page structure and task dialog |
| `style.css` | Styling |
| `app.js` | All app logic |
