import os
import re
import gc
import hashlib
import logging
import threading
import time
from pathlib import Path
from functools import wraps

# Memory and CPU optimization for Render Free
os.environ["OMP_NUM_THREADS"] = "1"
os.environ["MKL_NUM_THREADS"] = "1"
os.environ["OPENBLAS_NUM_THREADS"] = "1"
os.environ["TOKENIZERS_PARALLELISM"] = "false"
os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"
os.environ["LANGCHAIN_TRACING_V2"] = "false"
os.environ["LANGSMITH_TRACING"] = "false"
os.environ["ANONYMIZED_TELEMETRY"] = "False"   # ChromaDB telemetry off
os.environ.setdefault("MALLOC_ARENA_MAX", "2")  # less memory fragmentation

from flask import Flask, request, jsonify
from flask_cors import CORS
from dotenv import load_dotenv
from itsdangerous import URLSafeTimedSerializer, BadSignature, SignatureExpired

from prompts import SYSTEM_PROMPT, WELCOME_MESSAGE
from email_service import send_email, send_contact_email


# --------------------------------------------------
# CONFIG
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"

RESUME_PATH = DATA_DIR / "Shreyash_Pathak_Resume.pdf"
PROFILE_PATH = DATA_DIR / "profile.txt"

MODEL_CACHE_DIR = BASE_DIR / "models"

load_dotenv(BASE_DIR / ".env")

logging.basicConfig(level=logging.INFO)


def rss_mb():
    """Current memory used by this process in MB (Linux only; None elsewhere)."""
    try:
        with open("/proc/self/status", encoding="utf-8") as status_file:
            for line in status_file:
                if line.startswith("VmRSS:"):
                    return int(line.split()[1]) / 1024
    except OSError:
        pass
    return None

app = Flask(__name__)

app.config["MAX_CONTENT_LENGTH"] = 1 * 1024 * 1024

origins = [
    item.strip()
    for item in os.getenv(
        "FRONTEND_ORIGINS",
        "https://shrshpathak.github.io"
    ).split(",")
    if item.strip()
]

CORS(
    app,
    resources={r"/api/*": {"origins": origins}},
    methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"]
)

AUTH_SECRET = os.getenv("OWNER_AUTH_SECRET")

if not AUTH_SECRET:
    raise RuntimeError("OWNER_AUTH_SECRET is not configured.")

serializer = URLSafeTimedSerializer(AUTH_SECRET)

TOKEN_TTL = int(
    os.getenv("OWNER_TOKEN_TTL_SECONDS", "3600")
)

OWNER_PASSWORD = os.getenv("OWNER_PASSWORD", "")


# --------------------------------------------------
# VALIDATION
# --------------------------------------------------

def valid_email(value):
    return bool(
        re.fullmatch(
            r"[^@\s]+@[^@\s]+\.[^@\s]+",
            value or ""
        )
    )


def owner_required(function):
    @wraps(function)
    def wrapper(*args, **kwargs):

        auth_header = request.headers.get("Authorization", "")

        if not auth_header.startswith("Bearer "):
            return jsonify({"error": "Login required."}), 401

        token = auth_header.replace("Bearer ", "", 1).strip()

        try:
            data = serializer.loads(
                token,
                max_age=TOKEN_TTL
            )

            if data.get("role") != "owner":
                return jsonify({"error": "Unauthorized."}), 401

        except (BadSignature, SignatureExpired):
            return jsonify({
                "error": "Session expired. Please login again."
            }), 401

        return function(*args, **kwargs)

    return wrapper


# --------------------------------------------------
# BUILD RAG KNOWLEDGE BASE
# --------------------------------------------------

def create_assistant():

    # Heavy libraries are imported only when the chatbot is first used, so the
    # server boots light and /api/contact + /api/health never pay this cost.
    from langchain_community.document_loaders import PyPDFLoader, TextLoader
    from langchain_text_splitters import RecursiveCharacterTextSplitter
    from langchain_chroma import Chroma
    from langchain_groq import ChatGroq

    from assistant import PortfolioAssistant, LightEmbeddings

    logging.info("Memory before RAG imports finished: %s MB", rss_mb())

    if not RESUME_PATH.exists():
        raise FileNotFoundError(
            f"Resume PDF not found: {RESUME_PATH}"
        )

    if not PROFILE_PATH.exists():
        raise FileNotFoundError(
            f"profile.txt not found: {PROFILE_PATH}"
        )

    hasher = hashlib.sha256()

    hasher.update(RESUME_PATH.read_bytes())
    hasher.update(PROFILE_PATH.read_bytes())

    fingerprint = hasher.hexdigest()[:16]

    resume_docs = PyPDFLoader(
        str(RESUME_PATH)
    ).load()

    profile_docs = TextLoader(
        str(PROFILE_PATH),
        encoding="utf-8"
    ).load()

    documents = resume_docs + profile_docs

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=900,
        chunk_overlap=150
    )

    chunks = splitter.split_documents(documents)

    # Same model as before (all-MiniLM-L6-v2), but run with ONNX Runtime
    # instead of PyTorch. This is the main memory saving.
    embeddings = LightEmbeddings(
        model_name=os.getenv(
            "EMBEDDING_MODEL",
            "sentence-transformers/all-MiniLM-L6-v2"
        ),
        cache_dir=str(MODEL_CACHE_DIR),
        threads=1,
        batch_size=8
    )

    database_path = BASE_DIR / "chroma_db" / fingerprint

    vector_store = Chroma(
        collection_name="shreyash_portfolio",
        embedding_function=embeddings,
        persist_directory=str(database_path)
    )

    if vector_store._collection.count() == 0:
        vector_store.add_documents(chunks)

    logging.info("Memory after embeddings + vector store: %s MB", rss_mb())

    # Release temporary document-processing objects
    del resume_docs
    del profile_docs
    del documents
    del splitter
    del chunks

    gc.collect()

    api_key = os.getenv("GROQ_API_KEY")

    if not api_key:
        raise RuntimeError("GROQ_API_KEY is missing.")

    llm = ChatGroq(
        model=os.getenv(
            "GROQ_MODEL",
            "openai/gpt-oss-120b"
        ),
        api_key=api_key,
        temperature=0.2,
        max_retries=2
    )

    return PortfolioAssistant(
        llm=llm,
        vector_store=vector_store,
        system_prompt=SYSTEM_PROMPT
    )


# Load the RAG pipeline only when it is first needed. This keeps Render's
# health checks and Gunicorn startup from waiting for PyTorch/model loading.
_assistant_instance = None
_assistant_lock = threading.Lock()


def get_assistant():
    global _assistant_instance

    if _assistant_instance is not None:
        return _assistant_instance

    with _assistant_lock:
        if _assistant_instance is None:
            started_at = time.monotonic()
            logging.info("Initializing portfolio RAG assistant (first use)...")
            _assistant_instance = create_assistant()
            elapsed = time.monotonic() - started_at
            logging.info(
                "Portfolio RAG assistant initialized in %.1f seconds "
                "(memory now: %s MB).",
                elapsed,
                rss_mb()
            )

    return _assistant_instance


@app.get("/")
def home():
    return jsonify({
        "status": "ok",
        "message": "Shreyash Portfolio API is running.",
        "health": "/api/health"
    })


# --------------------------------------------------
# HEALTH CHECK
# --------------------------------------------------

@app.get("/api/health")
def health():
    return jsonify({
        "status": "ok",
        "service": "Shreyash Portfolio API"
    })


@app.get("/api/welcome")
def welcome():
    return jsonify({
        "message": WELCOME_MESSAGE
    })


# --------------------------------------------------
# PUBLIC CHATBOT
# --------------------------------------------------

@app.post("/api/chat")
def chat():

    data = request.get_json(silent=True) or {}

    question = str(data.get("message", "")).strip()

    history = data.get("history", [])

    if not question:
        return jsonify({"error": "Message is required."}), 400

    if len(question) > 1000:
        return jsonify({"error": "Message is too long."}), 400

    if not isinstance(history, list):
        history = []

    safe_history = []

    for item in history[-10:]:
        if not isinstance(item, dict):
            continue

        role = item.get("role")
        content = item.get("content")

        if role in ("user", "assistant") and isinstance(content, str):
            safe_history.append({
                "role": role,
                "content": content[:2000]
            })

    try:
        started_at = time.monotonic()
        logging.info("Chat request started.")

        portfolio_assistant = get_assistant()
        answer = portfolio_assistant.get_response(
            question,
            safe_history
        )

        logging.info(
            "Chat request completed in %.1f seconds.",
            time.monotonic() - started_at
        )

        return jsonify({"answer": answer})

    except Exception:
        logging.exception("Chat request failed.")

        return jsonify({
            "error": "Assistant is temporarily unavailable."
        }), 500


# --------------------------------------------------
# PUBLIC CONTACT FORM
# --------------------------------------------------

@app.post("/api/contact")
def contact():

    data = request.get_json(silent=True) or {}

    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip()
    subject = str(data.get("subject", "Portfolio contact")).strip()
    message = str(data.get("message", "")).strip()

    if not name or not valid_email(email) or not message:
        return jsonify({
            "error": "Please provide a name, valid email and message."
        }), 400

    if len(message) > 5000:
        return jsonify({"error": "Message is too long."}), 400

    try:
        send_contact_email(
            visitor_name=name,
            visitor_email=email,
            subject=subject,
            body=message
        )

        return jsonify({
            "success": True,
            "message": "Your message has been sent."
        })

    except Exception:
        logging.exception("Contact email failed.")

        return jsonify({
            "error": "Message could not be sent. Please try again later."
        }), 500


# --------------------------------------------------
# OWNER LOGIN
# --------------------------------------------------

@app.post("/api/owner/login")
def owner_login():

    data = request.get_json(silent=True) or {}

    password = str(data.get("password", ""))

    if not OWNER_PASSWORD:
        return jsonify({
            "error": "Owner login is not configured."
        }), 503

    if not password or password != OWNER_PASSWORD:
        return jsonify({"error": "Incorrect password."}), 401

    token = serializer.dumps({
        "role": "owner"
    })

    return jsonify({
        "success": True,
        "token": token,
        "expires_in": TOKEN_TTL
    })


# --------------------------------------------------
# OWNER: GENERATE HR EMAIL DRAFT
# --------------------------------------------------

@app.post("/api/owner/email/draft")
@owner_required
def create_email_draft():

    data = request.get_json(silent=True) or {}

    recipient = str(data.get("recipient", "")).strip()
    company = str(data.get("company", "")).strip()
    role = str(data.get("role", "")).strip()
    details = str(data.get("extra_details", "")).strip()

    if not valid_email(recipient):
        return jsonify({
            "error": "Enter a valid HR email address."
        }), 400

    if len(company) > 150 or len(role) > 150 or len(details) > 2000:
        return jsonify({"error": "Input is too long."}), 400

    portfolio_assistant = get_assistant()
    context = portfolio_assistant.retrieve_context(
        "Shreyash Pathak resume education skills projects internship experience"
    )

    prompt = f"""
Write a concise, professional internship/job application email
from Shreyash Pathak.

Use only the factual profile context below.
Do not invent experience, skills, company facts, dates or achievements.
Mention that his resume is attached.
If company or role details are missing, keep the wording general.

Recipient: {recipient}
Company: {company or "Not provided"}
Role: {role or "Not provided"}
Additional instructions: {details or "None"}

Profile context:
{context}

Return exactly this format:

SUBJECT: <email subject>

BODY:
<email body>
"""

    try:
        result = portfolio_assistant.llm.invoke(prompt)
        generated = result.content.strip()

        if "SUBJECT:" not in generated or "BODY:" not in generated:
            return jsonify({
                "error": "Could not format the email draft. Try again."
            }), 500

        subject_part = generated.split("SUBJECT:", 1)[1]
        subject, body = subject_part.split("BODY:", 1)

        subject = subject.strip().splitlines()[0][:180]
        body = body.strip()

        return jsonify({
            "recipient": recipient,
            "subject": subject,
            "body": body,
            "attachment": RESUME_PATH.name
        })

    except Exception:
        logging.exception("Email draft generation failed.")

        return jsonify({
            "error": "Could not generate the email draft."
        }), 500


# --------------------------------------------------
# OWNER: SEND EMAIL AFTER CONFIRMATION
# --------------------------------------------------

@app.post("/api/owner/email/send")
@owner_required
def send_owner_email():

    data = request.get_json(silent=True) or {}

    recipient = str(data.get("recipient", "")).strip()
    subject = str(data.get("subject", "")).strip()
    body = str(data.get("body", "")).strip()

    if data.get("confirm") is not True:
        return jsonify({
            "error": "Explicit confirmation is required."
        }), 400

    if not valid_email(recipient):
        return jsonify({"error": "Invalid recipient email."}), 400

    if not subject or not body:
        return jsonify({
            "error": "Subject and message are required."
        }), 400

    if len(body) > 10000:
        return jsonify({"error": "Email body is too long."}), 400

    if not RESUME_PATH.exists():
        return jsonify({
            "error": "Resume PDF is missing from backend/data."
        }), 500

    try:
        message_id = send_email(
            to_email=recipient,
            subject=subject,
            body=body,
            reply_to=None,
            attachment_path=RESUME_PATH
        )

        return jsonify({
            "success": True,
            "message": "Email sent successfully.",
            "message_id": message_id
        })

    except Exception:
        logging.exception("Owner email sending failed.")

        return jsonify({
            "error": "Email could not be sent. Check Gmail authorization."
        }), 500


# --------------------------------------------------
# START SERVER
# --------------------------------------------------

if __name__ == "__main__":
    app.run(
        host="0.0.0.0",
        port=int(os.getenv("PORT", 5000)),
        debug=False
    )
