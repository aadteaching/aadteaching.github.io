# Put website bookings in your Google Calendar

This takes about 5 minutes and you only do it once. Afterwards, every form on the website goes through a small script that runs inside the **aadteaching@gmail.com** Google account. For each submission it:

- **Emails you** from your own Gmail. Because it's sent from your own account, it doesn't land in Spam the way Web3Forms emails can.
- **Adds the booking to Google Calendar** and sends an invite to your personal Gmail, so it shows up in that calendar too:

| Form | What appears in the calendar |
|---|---|
| Urgent booking | `⚡ Urgent request: Mathematics — Sam (not confirmed yet)`, at the time they picked, in yellow |
| Free consultation | `📞 Call back: free consultation — Sam`, an all-day reminder on the day it came in, in green |
| Contact | Nothing (email only) |

Each event's description holds everything they filled in, including how they heard about us.

Web3Forms stays as the backup: if the script ever fails, the website sends the email through Web3Forms like before.

## 1. Create the script (signed in as aadteaching@gmail.com)

1. In Chrome, sign in to **aadteaching@gmail.com**. If you have more than one Google account, use a separate Chrome profile or an Incognito window, so the script is created in the right account.
2. Go to **<https://script.google.com>** and click **New project**.
3. Click **Untitled project** at the top and rename it to `AAD website forms`.
4. Delete everything in the code box.
5. In VS Code, open `google-apps-script/Code.gs` from this website folder. Copy all of it (Ctrl+A, Ctrl+C) and paste it into the code box.
6. Near the top, put your personal Gmail between the quotes:

   ```js
   const INVITE_EMAIL = "your.personal@gmail.com";
   ```

   (It's left blank in the website folder on purpose: that folder is public on GitHub.)
7. Press **Ctrl+S** to save.

## 2. Allow it and test it

1. In the toolbar, open the function menu (it may say `doPost`) and choose **testSetup**. Click **Run**.
2. Google asks for permission:
   1. Click **Review permissions** and pick **aadteaching@gmail.com**.
   2. You'll see "Google hasn't verified this app". This is normal for your own script. Click **Advanced**, then **Go to AAD website forms (unsafe)**.
   3. Click **Allow**. The script asks for two permissions: send email as you, and manage your calendars.
3. The log at the bottom should end with **All good**. Within a minute:
   - aadteaching@gmail.com gets an email: *TEST from the AAD website setup*.
   - Your personal Gmail gets a calendar invite, and a 1-hour test event appears tomorrow in your personal Google Calendar.

   Delete the test event once you've seen it.

If the event doesn't show up in your personal calendar, open Google Calendar there and go to **Settings → Event settings → Add invitations to my calendar**. Choose **From everyone**.

## 3. Publish it as a web app

1. Click **Deploy** (top right), then **New deployment**.
2. Click the gear next to "Select type" and choose **Web app**.
3. Set these three fields:
   - **Description:** `AAD website`
   - **Execute as:** **Me (aadteaching@gmail.com)**
   - **Who has access:** **Anyone**. This lets the website reach it. Visitors don't sign in, and they can't see your calendar or email.
4. Click **Deploy**. Copy the **Web app URL**. It looks like `https://script.google.com/macros/s/AKfy…/exec`.

## 4. Put the URL on the website

Open `assets/js/config.js` and paste the URL between the quotes:

```js
googleScriptUrl: "https://script.google.com/macros/s/AKfy…/exec",
```

Then publish (or just send the URL to Claude and ask it to add the URL and push):

```bash
git add -A
git commit -m "Send forms through Google Apps Script"
git push
```

After about 2 minutes, press **Ctrl+F5** on <https://www.aadteaching.com/book-now.html> and send one test booking. You should get the email in aadteaching@gmail.com and the invite in your personal calendar.

## Changing it later

- **Edit the script** (e.g. another invite address, or `CALENDAR_FOR` to change what goes on the calendar): edit, press **Ctrl+S**, then **Deploy → Manage deployments**. Click the pencil, set **Version** to **New version**, and click **Deploy**. The URL stays the same, so the website doesn't need changing.
- **Several invitees:** separate them with commas: `"a@gmail.com,b@gmail.com"`.
- **Turn it off:** set `googleScriptUrl` back to `""` in `config.js`. The forms then email through Web3Forms only.
- **Limits:** a free Gmail account can send about 100 of these emails a day. After 30 submissions in one hour, the script stops accepting them for that hour (a brake against spam bots), and Web3Forms takes over.
