# Outreach research guide

The rules every outreach run follows. The results appear on the founders' page under **Outreach**: where to post and whom to contact.

## 1. AAD in short

- Live 1:1 **online** tutoring in math and science, Grade 3 to PhD, by tutors who all hold a Master's, PhD or MD. Based in Toronto.
- Marketing focus for the first half of 2027:
  - **Segment A:** Grade 11–12 Ontario STEM (MHF4U, MCV4U, SPH4U, SCH4U, SBI4U).
  - **Segment B:** IB and AP students (IB Math AA HL, IB Physics HL, AP Calc BC, AP Physics C).
  - **Grad:** grad-school applications and research mentorship, online, anywhere.
- In person, the founders visit these areas:
  - North York (Willowdale, Bayview Village, York Mills, Don Mills)
  - York Region (Markham/Unionville, Richmond Hill, Thornhill)
  - Central Toronto (Leaside, Lawrence Park, Forest Hill, Rosedale, the Annex)
  - West (Etobicoke/Kingsway, Mississauga/Erin Mills, Oakville)
  - Downtown (UofT, TMU, OCAD)

## 2. What to look for, by month

| When | Focus |
|---|---|
| Dec – early Feb | January exams: Grade 12 exam help, parent groups, libraries and community centres for posters and free talks, Lunar New Year events (early Feb) |
| Feb – Mar | Semester 2, March Break, Grade 11 course selection, Nowruz events (around Mar 20), school council talks |
| Apr – mid-Jun | AP and IB exams (May), June finals, SAT season |
| Mid-Jun – Aug | Summer programs, research programs for high school students, first-year university prep, grad application sprints |
| Sep – Dec | Back to school, university fairs and education expos, OUAC applications, grad-school deadlines, Diwali events |

Any time:
- **Partners:** admissions and immigration consultants, newcomer agencies, parent associations, music, art, coding and sports academies, grad student associations.
- **Directories:** tutor directories and listing sites for Toronto.

## 3. Types

Use exactly one of:
- Thread to answer
- Facebook group
- Reddit
- WeChat or WhatsApp group
- Forum
- Library
- Community centre
- Event
- School council
- Partner
- Directory
- Study spot
- University group
- Media

A **Thread to answer** is one public post from the last 3 days where someone asks for a tutor or for help AAD can give (an Ontario Grade 12 course, IB/AP math or physics, grad applications). It drops off the list 7 days after it was posted.

## 4. Rules

1. **Real and checked.** Only places, groups, events and organizations whose page you opened in this run. Every entry has a working `url`. Never invent a group, an event or a date.
2. **No private individuals' contact details.** List an organization and its own published channel (a contact form, a general email on its own site, a public group link). An email address needs `contact_source`, the page that publishes it. Never a personal phone number or a private person's email.
3. **Schools, the right way.** Never suggest approaching students on school grounds or flyering school property. School councils and parent associations only through their published channels.
4. **Group rules.** Say in `rules` what the group or subreddit allows (self-promotion, posting days), when you can see it.
5. **Spam law (CASL).** Suggest emailing an organization only about its own work, at an address it publishes. Never suggest emailing individuals who haven't opted in.
6. **No duplicates.** Check `data/outreach.json` first. To refresh an entry, reuse its exact `type` and `name`.
7. **Priority.**
   - **A:** the best fits for the current month (Segment A or B, in a focus area, active).
   - **B:** good fits.
   - **C:** worth knowing.

## 5. Entry format

One JSON array. Required: `type`, `name`, `url`, `why`.

```json
[
  {
    "type": "Event",
    "name": "Markham Lunar New Year Festival 2027",
    "url": "https://…",
    "area": "York Region",
    "segment": "A",
    "priority": "A",
    "date": "2027-02-06",
    "phase": "Phase 1",
    "why": "Families from Unionville and Markham high schools; booths for local businesses.",
    "how": "Ask about a booth; bring the print kit and book consultations on a tablet.",
    "rules": "Vendor applications close Jan 15.",
    "contact": "events@… (vendor inquiries)",
    "contact_source": "https://…/vendors"
  }
]
```

- `area` is one of: Online, GTA-wide, Downtown, Central, North York, Scarborough, York Region, West, Durham, Other.
- `segment` is one of: A, B, grad, all.
- `date` (YYYY-MM-DD) is only for events (the day it happens) and threads (the day it was posted).
