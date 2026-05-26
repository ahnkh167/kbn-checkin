import json
import os
import urllib.error
import urllib.request
from datetime import datetime
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock

from openpyxl import Workbook, load_workbook


BASE_DIR = Path(__file__).resolve().parent
DEFAULT_EXCEL_PATH = BASE_DIR / "KBN_Guestbook.xlsx"
EXCEL_PATH = Path(os.environ.get("KBN_GUESTBOOK_XLSX", DEFAULT_EXCEL_PATH)).expanduser()
DEFAULT_GOOGLE_SHEET_WEBHOOK = (
    "https://script.google.com/macros/s/"
    "AKfycbxx7A9PfJcrISLFp4uE3EkqXnDh3qdHlCobkDfgFUySrVjkm-qqi0_eFWmmY2OA_Fz1HA/exec"
)
GOOGLE_SHEET_WEBHOOK = os.environ.get("KBN_GOOGLE_SHEET_WEBHOOK", DEFAULT_GOOGLE_SHEET_WEBHOOK).strip()
SHEET_NAME = "Guestbook"
HEADERS = [
    "Timestamp",
    "Full Name",
    "Email Address",
    "Phone Number",
    "Occupation",
    "Workplace, Business, or School",
    "KBN Interest",
    "KBN Marketing Email Consent",
]

write_lock = Lock()


def guest_row(payload):
    return {
        "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "fullName": str(payload.get("fullName", "")).strip(),
        "email": str(payload.get("email", "")).strip(),
        "phone": str(payload.get("phone", "")).strip(),
        "occupation": str(payload.get("occupation", "")).strip(),
        "affiliation": str(payload.get("affiliation", "")).strip(),
        "kbnInterest": str(payload.get("kbnInterest", "")).strip(),
        "emailConsent": str(payload.get("emailConsent", "")).strip(),
    }


def append_google_sheet(row):
    request = urllib.request.Request(
        GOOGLE_SHEET_WEBHOOK,
        data=json.dumps(row).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        with urllib.request.urlopen(request, timeout=12) as response:
            body = response.read().decode("utf-8")
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8")
        raise RuntimeError(f"Google Sheet returned {exc.code}: {body}") from exc

    try:
        result = json.loads(body)
    except json.JSONDecodeError as exc:
        raise RuntimeError(f"Google Sheet returned an invalid response: {body}") from exc

    if not result.get("ok"):
        raise RuntimeError(result.get("error", "Google Sheet update failed."))

    return result


def ensure_workbook():
    EXCEL_PATH.parent.mkdir(parents=True, exist_ok=True)

    if EXCEL_PATH.exists():
        workbook = load_workbook(EXCEL_PATH)
        sheet = workbook[SHEET_NAME] if SHEET_NAME in workbook.sheetnames else workbook.create_sheet(SHEET_NAME)
    else:
        workbook = Workbook()
        sheet = workbook.active
        sheet.title = SHEET_NAME

    first_row = [sheet.cell(row=1, column=col).value for col in range(1, len(HEADERS) + 1)]
    second_row = [sheet.cell(row=2, column=col).value for col in range(1, len(HEADERS) + 1)]

    if first_row == [None] * len(HEADERS) and second_row == HEADERS:
        sheet.delete_rows(1)
        first_row = HEADERS

    if first_row != HEADERS:
        if first_row == [None] * len(HEADERS):
            for col, header in enumerate(HEADERS, start=1):
                sheet.cell(row=1, column=col).value = header
        else:
            sheet.insert_rows(1)
            for col, header in enumerate(HEADERS, start=1):
                sheet.cell(row=1, column=col).value = header

    sheet.freeze_panes = "A2"

    for index, width in enumerate([22, 24, 30, 20, 20, 34, 24, 28], start=1):
        sheet.column_dimensions[chr(64 + index)].width = width

    workbook.save(EXCEL_PATH)


def append_guest(payload):
    required = ["fullName", "email", "phone", "occupation", "affiliation"]
    missing = [field for field in required if not str(payload.get(field, "")).strip()]
    if missing:
        return {"ok": False, "error": f"Missing required field: {', '.join(missing)}"}, 400

    row = guest_row(payload)

    if GOOGLE_SHEET_WEBHOOK:
        result = append_google_sheet(row)
        return {"ok": True, "destination": "google_sheet", "googleResult": result}, 200

    with write_lock:
        ensure_workbook()
        workbook = load_workbook(EXCEL_PATH)
        sheet = workbook[SHEET_NAME]
        sheet.append(
            [
                row["timestamp"],
                row["fullName"],
                row["email"],
                row["phone"],
                row["occupation"],
                row["affiliation"],
                row["kbnInterest"],
                row["emailConsent"],
            ]
        )
        workbook.save(EXCEL_PATH)

    return {"ok": True, "destination": "xlsx", "excelPath": str(EXCEL_PATH)}, 200


class KBNHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BASE_DIR), **kwargs)

    def do_POST(self):
        if self.path != "/api/checkin":
            self.send_error(404, "Not found")
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            payload = json.loads(self.rfile.read(length) or b"{}")
            response, status = append_guest(payload)
        except Exception as exc:
            response, status = {"ok": False, "error": str(exc)}, 500

        body = json.dumps(response).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    if not GOOGLE_SHEET_WEBHOOK:
        ensure_workbook()
    port = int(os.environ.get("PORT", "4173"))
    host = os.environ.get("HOST", "0.0.0.0")
    server = ThreadingHTTPServer((host, port), KBNHandler)
    print(f"KBN check-in site: http://{host}:{port}")
    if GOOGLE_SHEET_WEBHOOK:
        print("Guestbook destination: Google Sheet webhook")
    else:
        print(f"Guestbook destination: {EXCEL_PATH}")
    server.serve_forever()
