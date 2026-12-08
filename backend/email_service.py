import os
import json
import base64
import re

from pathlib import Path
from email.message import EmailMessage

from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build


BASE_DIR = Path(__file__).resolve().parent

OWNER_EMAIL = os.getenv(
    "OWNER_EMAIL",
    "shrshpathak@gmail.com"
)

SCOPES = [
    "https://www.googleapis.com/auth/gmail.send"
]


def get_gmail_service():
    token_json = os.getenv("GOOGLE_TOKEN_JSON")

    if token_json:
        token_info = json.loads(token_json)
    else:
        token_path = BASE_DIR / "token.json"

        if not token_path.exists():
            raise FileNotFoundError(
                "Gmail token not found. Configure GOOGLE_TOKEN_JSON."
            )

        token_info = json.loads(
            token_path.read_text(encoding="utf-8")
        )

    # Some token files may not contain client details.
    credentials_json = os.getenv("GOOGLE_CREDENTIALS_JSON")

    if credentials_json:
        client_data = json.loads(credentials_json)

        client_config = (
            client_data.get("installed")
            or client_data.get("web")
            or {}
        )

        token_info.setdefault(
            "client_id", client_config.get("client_id")
        )

        token_info.setdefault(
            "client_secret", client_config.get("client_secret")
        )

        token_info.setdefault(
            "token_uri",
            client_config.get(
                "token_uri",
                "https://oauth2.googleapis.com/token"
            )
        )

    credentials = Credentials.from_authorized_user_info(
        token_info,
        SCOPES
    )

    if credentials.expired and credentials.refresh_token:
        credentials.refresh(Request())

    if not credentials.valid:
        raise RuntimeError(
            "Gmail authorization is invalid. Re-authorize Gmail."
        )

    return build(
        "gmail",
        "v1",
        credentials=credentials,
        cache_discovery=False
    )


def send_email(
    to_email,
    subject,
    body,
    reply_to=None,
    attachment_path=None
):
    if not to_email or not re.fullmatch(
        r"[^@\s]+@[^@\s]+\.[^@\s]+",
        to_email
    ):
        raise ValueError("A valid recipient email is required.")

    message = EmailMessage()

    message["To"] = to_email
    message["From"] = OWNER_EMAIL
    message["Subject"] = subject[:180]

    if reply_to:
        message["Reply-To"] = reply_to

    message.set_content(body)

    if attachment_path:
        path = Path(attachment_path)

        if not path.is_file():
            raise FileNotFoundError(
                f"Attachment not found: {path}"
            )

        if path.stat().st_size > 10 * 1024 * 1024:
            raise ValueError("Attachment exceeds 10 MB.")

        message.add_attachment(
            path.read_bytes(),
            maintype="application",
            subtype="pdf",
            filename=path.name
        )

    raw_message = base64.urlsafe_b64encode(
        message.as_bytes()
    ).decode("utf-8")

    service = get_gmail_service()

    result = service.users().messages().send(
        userId="me",
        body={"raw": raw_message}
    ).execute()

    return result.get("id")


def send_contact_email(
    visitor_name,
    visitor_email,
    subject,
    body
):
    if not visitor_name or not visitor_name.strip():
        raise ValueError("Visitor name is required.")

    if not visitor_email or not re.fullmatch(
        r"[^@\s]+@[^@\s]+\.[^@\s]+",
        visitor_email.strip()
    ):
        raise ValueError("Valid visitor email is required.")

    if not body or not body.strip():
        raise ValueError("Message is required.")

    if len(body) > 5000:
        raise ValueError("Message exceeds 5,000 characters.")

    safe_body = (
        f"Public contact request from: {visitor_name.strip()}\n"
        f"Visitor email: {visitor_email.strip()}\n\n"
        f"{body.strip()}"
    )

    # Visitors can only send messages to the portfolio owner.
    return send_email(
        to_email=OWNER_EMAIL,
        subject=(subject or "Contact request").strip()[:180],
        body=safe_body,
        reply_to=visitor_email.strip(),
        attachment_path=None
    )