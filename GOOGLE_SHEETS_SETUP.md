# KBN Google Sheet Setup

1. Open the Google Sheet that should receive guest check-ins.
2. Go to Extensions > Apps Script.
3. Paste the contents of `google-apps-script.js`.
4. Click Deploy > New deployment.
5. Select Web app.
6. Set Execute as to Me.
7. Set Who has access to Anyone with the link.
8. Copy the Web app URL.
9. Start the KBN site server with:

```bash
/Users/benahn/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3 server.py
```

When a visitor clicks Complete check-in, the site posts the guest record to the Google Sheet.

Current guestbook columns:

- Timestamp
- Full Name
- Email Address
- Phone Number
- Occupation
- Workplace, Business, or School
- KBN Interest
- KBN Marketing Email Consent

Current connected Web App URL:

```text
https://script.google.com/macros/s/AKfycbxx7A9PfJcrISLFp4uE3EkqXnDh3qdHlCobkDfgFUySrVjkm-qqi0_eFWmmY2OA_Fz1HA/exec
```
