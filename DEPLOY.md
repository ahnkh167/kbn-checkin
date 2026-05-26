# KBN Check-In Deployment

This site needs a small Python server because the check-in form posts to `/api/checkin`, and that server forwards each record to the Google Sheet Apps Script webhook.

## Recommended: Render

1. Create a new GitHub repository and upload this folder.
2. Go to Render and create a new Web Service.
3. Connect the GitHub repository.
4. Use these settings:
   - Runtime: Python
   - Build command: `pip install -r requirements.txt`
   - Start command: `python server.py`
5. Add this environment variable:
   - `KBN_GOOGLE_SHEET_WEBHOOK`
   - Value: your Google Apps Script Web App URL. Keep this private.
6. Deploy.

The app will serve the check-in page and save each submission to Google Sheet.

## Important

Do not deploy this as a static-only website unless the form is rewritten to call a backend elsewhere. Static hosting alone cannot run `/api/checkin`.
