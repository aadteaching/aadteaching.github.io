# The founders' page

**<https://www.aadteaching.com/founders.html>** opens with the founders' password. It isn't linked from the site and tells search engines not to index it.

| Tab | What it's for |
|---|---|
| **Plan** | The checklist, month by month from December 2026 to December 2027: each month's goal, milestones and tasks. Also **When it's time** (hiring, the business number and HST, incorporating) and **Later** (gausyn). |
| **This week** | The weekly routine (fresh every Monday), what's due by Sunday, the monthly review and the scorecard targets. |
| **Outreach** | Where to post and whom to contact. A daily scan can add to it (see [ROUTINES.md](ROUTINES.md)). |
| **Playbook** | Prices, places, partners, the sales call, hiring, and message templates with Copy buttons. |

## Ticking and undoing

- Tick the circle to mark a task done. Tick it again to undo.
- Every change shows a message at the bottom with **Undo**. **Ctrl+Z** (Cmd+Z on a Mac) undoes too, one step at a time.
- Click a task's title for the how and why. Inside, **Not needed** sets it aside without counting against you.
- An unfinished task from a past month moves to the current month by itself ("from Dec"), and turns red once its date has passed.
- **Hide done** keeps the list short.

## Your ticks stay in your browser

Ticks, outreach statuses and notes are saved in the browser you use, not in the published files. Nobody else sees them, but another computer or the other director's browser starts empty. Use **Backup → Save a backup**, then **Restore a backup** on the other browser. Clearing browser data erases them, so save a backup now and then.

## The password

The password isn't written anywhere. The plan is published only **encrypted with it**, in `data/founders.enc.json` (AES-256-GCM, key from PBKDF2-SHA256, the same method as the purple-planning pages). Without the password it can't be read, on the site or on GitHub. A browser stays unlocked for 30 days; **Lock** signs it out.

The readable plan, `data/founders.json`, stays on this computer only (`.gitignore` leaves it out).

- **Change the plan:** edit `data/founders.json` (or ask Claude), then run `node tools/seal.cjs` (it asks for the password), commit and push. Keep each task's `id` the same, so ticks stay attached to it.
- **On another computer:** `node tools/seal.cjs --unseal` rebuilds `data/founders.json` from the published copy.
- **Change the password:** `node tools/seal.cjs --new-password`, then push. Every browser asks for the new one.

## What's public

The repository is public (GitHub Pages needs that on the free plan). The page's code, this file, [ROUTINES.md](ROUTINES.md), [OUTREACH-GUIDE.md](OUTREACH-GUIDE.md) and the outreach list (`data/outreach.json`, `data/outreach-runs.json`) can be read by anyone who opens the repository. The plan itself, with prices, targets and templates, cannot.
