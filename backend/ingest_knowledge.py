"""
Reproducible CLI script for ingesting the ArchLens curated knowledge base
into persistent ChromaDB vector storage.
Usage:
    python ingest_knowledge.py           # Incremental ingestion
    python ingest_knowledge.py --force   # Rebuild collection from scratch
"""
import argparse
import json
import logging
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from app.rag.retrieval_service import RetrievalService

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")


def main():
    parser = argparse.ArgumentParser(description="Ingest ArchLens knowledge base documents into ChromaDB.")
    parser.add_argument(
        "--force",
        action="store_true",
        help="Drop existing ChromaDB collection and re-index all documents from scratch.",
    )
    args = parser.parse_args()

    service = RetrievalService()
    summary = service.ingest_knowledge_base(force_refresh=args.force)
    print(json.dumps(summary.model_dump(), indent=2))


if __name__ == "__main__":
    main()
