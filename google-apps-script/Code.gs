/**
 * AAD website → your Gmail + Google Calendar
 *
 * Runs inside the aadteaching@gmail.com Google account (script.google.com).
 * Every form on the website is sent here. For each one it:
 *   1. emails you the details from your own Gmail (so it never lands in Spam), and
 *   2. for bookings, creates a Google Calendar event and sends an invite to
 *      INVITE_EMAIL, so it shows up in that calendar too.
 *
 * Setup steps: CALENDAR-INVITES-SETUP.md in the website repo.
 */

// ▼ Put your personal Gmail between the quotes. Booking invites go to its calendar.
const INVITE_EMAIL = "";

// Where the request emails go. "" = this Google account (aadteaching@gmail.com).
const NOTIFY_EMAIL = "";

// Your time zone (the consultation reminder lands on today's date here).
const TIME_ZONE = "America/Toronto";

// What goes on the calendar for each form:
//   "timed"  = an event at the time they picked (urgent booking)
//   "allday" = an all-day "call back" reminder on the day it came in (free consultation)
//   "none"   = email only
const CALENDAR_FOR = { urgent: "timed", consultation: "allday", contact: "none" };

// Spam brake: after this many submissions in one hour, the website falls back to Web3Forms.
const MAX_PER_HOUR = 30;


/* ---------- the website posts here ---------- */
function doPost(e) {
  let data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return reply_({ success: false, error: "Bad request" });
  }
  if (!data || typeof data.fields !== "object" || data.fields === null) return reply_({ success: false, error: "Bad request" });
  if (overLimit_()) return reply_({ success: false, error: "Too many requests" });

  const form = ["urgent", "consultation", "contact"].indexOf(data.form) !== -1 ? data.form : "contact";
  const fields = clean_(data.fields);
  const subject = clip_(String(data.subject || "Website enquiry"), 200);

  let calendar = "none";
  try {
    calendar = addToCalendar_(form, fields, data.start, data.end);
  } catch (err) {
    calendar = "error";
    console.error("Calendar: " + err);
  }

  let emailed = false;
  try {
    sendEmail_(subject, fields, calendar);
    emailed = true;
  } catch (err) {
    console.error("Email: " + err);
  }

  // If the email failed, say so: the website then sends it through Web3Forms instead.
  return reply_({ success: emailed, calendar: calendar });
}

// Opening the web app link in a browser shows this, so you can check it's live.
function doGet() {
  return ContentService.createTextOutput("AAD website forms: running.");
}


/* ---------- Google Calendar ---------- */
function addToCalendar_(form, fields, startIso, endIso) {
  const mode = CALENDAR_FOR[form] || "none";
  if (mode === "none") return "none";

  const cal = CalendarApp.getDefaultCalendar();
  const who = fields["Name"] || fields["email"] || fields["Phone"] || "website visitor";
  const options = { description: describe_(fields) };
  if (INVITE_EMAIL) {
    options.guests = INVITE_EMAIL;
    options.sendInvites = true;
  }

  if (mode === "timed") {
    const start = new Date(startIso), end = new Date(endIso), now = Date.now();
    const ok = !isNaN(start) && !isNaN(end) && end > start &&
      end - start <= 4 * 3600000 &&                 // at most 4 hours
      start.getTime() > now - 86400000 &&           // not in the past
      start.getTime() < now + 60 * 86400000;        // within 60 days
    if (!ok) return "none";
    const subj = fields["Subject area"] || "session";
    const event = cal.createEvent("⚡ Urgent request: " + subj + " — " + who + " (not confirmed yet)", start, end, options);
    event.setColor(CalendarApp.EventColor.YELLOW);
    return "added";
  }

  // All-day reminder on today's date (in TIME_ZONE).
  const d = Utilities.formatDate(new Date(), TIME_ZONE, "yyyy-MM-dd").split("-").map(Number);
  const event = cal.createAllDayEvent("📞 Call back: free consultation — " + who, new Date(d[0], d[1] - 1, d[2]), options);
  event.setColor(CalendarApp.EventColor.GREEN);
  return "added";
}

function describe_(fields) {
  const lines = Object.keys(fields).map(function (k) { return label_(k) + ": " + fields[k]; });
  if (fields["email"]) lines.push("", "Reply: mailto:" + fields["email"]);
  if (fields["Phone"]) lines.push("", "Call or text: " + fields["Phone"]);
  lines.push("", "Sent from the AAD website. Nothing is booked until you confirm with them.");
  return lines.join("\n");
}


/* ---------- Email ---------- */
function sendEmail_(subject, fields, calendar) {
  const to = NOTIFY_EMAIL || Session.getEffectiveUser().getEmail();
  const keys = Object.keys(fields);
  const rows = keys.map(function (k) {
    return '<tr><td style="padding:8px 14px 8px 0;vertical-align:top;color:#6b6b6b;white-space:nowrap">' + esc_(label_(k)) +
      '</td><td style="padding:8px 0;vertical-align:top;color:#111">' + esc_(fields[k]).replace(/\n/g, "<br>") + "</td></tr>";
  }).join("");
  const calNote = calendar === "added"
    ? "Added to Google Calendar" + (INVITE_EMAIL ? ", invite sent to " + INVITE_EMAIL : "") + "."
    : calendar === "error" ? "Couldn't add this to Google Calendar. Please add it by hand." : "";
  const html =
    '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.45">' +
    '<p style="margin:0 0 14px;font-size:17px"><b>' + esc_(subject) + "</b></p>" +
    '<table style="border-collapse:collapse">' + rows + "</table>" +
    (calNote ? '<p style="margin:18px 0 0;color:#15803d">' + esc_(calNote) + "</p>" : "") +
    '<p style="margin:18px 0 0;color:#6b6b6b;font-size:13px">Press Reply to answer them' +
    (fields["email"] ? "" : " (no email given: call or text the number above)") + ".</p></div>";
  const text = keys.map(function (k) { return label_(k) + ": " + fields[k]; }).join("\n") + (calNote ? "\n\n" + calNote : "");

  const options = { name: "AAD website", htmlBody: html };
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(fields["email"] || "")) options.replyTo = fields["email"];
  MailApp.sendEmail(to, subject, text, options);
}


/* ---------- helpers ---------- */
function clean_(obj) {
  const out = {};
  Object.keys(obj).slice(0, 40).forEach(function (k) {
    const v = obj[k];
    if (v == null || typeof v === "object") return;
    const val = clip_(String(v).trim(), 3000);
    if (val) out[clip_(String(k), 80)] = val;
  });
  return out;
}
function label_(k) { return k === "email" ? "Email" : k; }
function clip_(s, n) { return s.length > n ? s.slice(0, n) + "…" : s; }
function esc_(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function overLimit_() {
  const cache = CacheService.getScriptCache();
  const key = "count-" + Math.floor(Date.now() / 3600000);
  const n = Number(cache.get(key) || 0) + 1;
  cache.put(key, String(n), 3700);
  return n > MAX_PER_HOUR;
}
function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}


/* ---------- run this once from the editor (▶ Run) to allow access and test ---------- */
function testSetup() {
  if (!INVITE_EMAIL) throw new Error("First put your personal Gmail in INVITE_EMAIL (near the top), then press Save and Run again.");
  const start = new Date(Date.now() + 26 * 3600000);
  start.setMinutes(0, 0, 0);
  const end = new Date(start.getTime() + 3600000);
  const result = JSON.parse(doPost({
    postData: {
      contents: JSON.stringify({
        form: "urgent",
        subject: "TEST from the AAD website setup (you can delete this)",
        fields: { "Request type": "TEST", "Subject area": "Setup test", "Name": "Setup test", "Heard about us": "Setup test" },
        start: start.toISOString(),
        end: end.toISOString()
      })
    }
  }).getContent());
  console.log(JSON.stringify(result));
  if (!result.success) throw new Error("The email didn't send. See the log above.");
  if (result.calendar !== "added") throw new Error("Email sent, but the calendar event wasn't created. See the log above.");
  console.log("All good: check your inbox, and the calendar of " + INVITE_EMAIL + " for tomorrow's test event.");
}
