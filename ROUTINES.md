# The daily outreach routine

**Set up on 2026-12-08:** https://claude.ai/code/routines/trig_018f6MWXxUWxBx5VJo4Q1Pg2 (pause it, change the time or see each run's log there).

One scheduled Claude routine can keep the **Outreach** tab on the founders' page current: each morning it looks for:
- new places to post;
- threads to answer;
- events, libraries and partners for the current phase.

It runs in the cloud on your Claude account, works in this repository on GitHub, and pushes to `main`. GitHub Pages republishes the list a minute or two later.

| Routine | When (Toronto time) | What it does |
|---|---|---|
| AAD daily outreach scan | Every day 8:00am | 3 to 8 new entries for the current phase, and re-checks events in the next 14 days |

## Setting it up again (if it is ever deleted)

**Ask Claude:** "Set up the AAD outreach routine from ROUTINES.md for the repository `aadteaching/aadteaching.github.io`." Claude creates it and switches on the status line.

**Or do it yourself:**
1. Go to https://claude.ai/code/routines.
2. Create a routine with the prompt below, pick this repository, set the schedule above, and allow it to push to `main`.
3. In `data/outreach-runs.json`, set `"active": true` on the schedule entry and add `"since": "<the first day it runs, YYYY-MM-DD>"`.

The status line on the Outreach tab shows how the scan is doing:
- **green:** it reports on time;
- **amber:** a run is due;
- **red:** a run is missing. Open https://claude.ai/code/routines to see why.

Each run uses your Claude plan's usage. To use less, run it three times a week and set `"days"` to `[1, 3, 5]` to match.

---

## Prompt: AAD daily outreach scan

The routine holds its own copy of this prompt. If you change it here, change it on the routine's page too (or ask Claude to update the routine).

```
You are the daily outreach scout for AAD: Academy of Academic Distinction, a Toronto-based online tutoring academy. You work in this repository (the AAD website). Keep this run focused: about 12 to 20 searches and page fetches.

1. Read OUTREACH-GUIDE.md in full, then data/outreach.json for what is already on the list. Today's date is in Toronto time. Use section 2 of the guide to decide this month's focus.
2. Re-check on their own pages every entry of type Event whose date is in the next 14 days (still on? date, place or vendor deadline changed?).
3. Find 3 to 8 new entries that fit this month's focus, following the guide's rules exactly:
   - Thread to answer: public posts from the last 3 days asking for a tutor or for help with an Ontario Grade 11–12 course, IB/AP math or physics, or grad applications (Reddit, public forums).
   - Events in the next 45 days in the focus areas where families with high school students gather.
   - Places and partners: parent groups, libraries and community centres with programs or notice boards, partner organizations, directories.
   Only real, sourced entries. No private individuals' contact details.
4. Write the new and changed entries as one JSON array to /tmp/new.json (the guide's format).
5. Run: node tools/outreach.cjs merge --by daily --note "<1 to 3 sentences: what's new, and the best 1 or 2 things to do today>" /tmp/new.json
   If you found nothing, run it without /tmp/new.json and with --note "Nothing new today." plus any event in the next 7 days.
6. Run: node tools/outreach.cjs check  (fix anything it reports and run it again until it prints OK).
7. Commit only the outreach files, every time, even on a quiet day: git add data/outreach.json data/outreach-runs.json && git commit -m "Daily outreach scan: <one line> (<YYYY-MM-DD>)". Then git pull --rebase origin main and git push origin HEAD:main. If the push is refused, pull --rebase and push once more; if it is still refused, push to a branch named outreach-scan-<YYYY-MM-DD> and say so at the end.
   Never change any other file, and never touch data/founders.enc.json.
8. Finish with one short paragraph: what's new, and the best 1 or 2 things to do today.
```
