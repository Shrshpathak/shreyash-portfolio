"""
Run once during the Render BUILD step so the embedding model (about 90 MB)
is already on disk when the server starts, instead of downloading on the
first chat request.
"""
import os
from pathlib import Path

from fastembed import TextEmbedding

BASE_DIR = Path(__file__).resolve().parent

TextEmbedding(
    model_name=os.getenv(
        "EMBEDDING_MODEL",
        "sentence-transformers/all-MiniLM-L6-v2"
    ),
    cache_dir=str(BASE_DIR / "models"),
    threads=1
)

print("Embedding model is ready.")
