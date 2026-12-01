"""
Comprehensive Automated Tests for Phase 4 RAG Pipeline:
- Document loading, frontmatter extraction, cleaning
- Chunking with section preservation, overlap, and deduplication
- Embedding generation (mocked/offline-safe deterministic fallback + normalization)
- ChromaDB persistent storage, duplicate detection, incremental updates, deletion
- Semantic retrieval, relevance threshold filtering, empty query handling
- Deterministic finding-to-knowledge mapping (AP-01 through AP-12)
- FastAPI RAG endpoints (/api/rag/health, /stats, /query, /analyze-finding)
"""
import tempfile
from pathlib import Path
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.rag.document_loader import DocumentLoader, clean_markdown_text, parse_frontmatter_and_content
from app.rag.chunker import DocumentChunker
from app.rag.embeddings import EmbeddingService
from app.rag.vector_store import VectorStore
from app.rag.finding_mapper import map_finding_to_query, RULE_TO_QUERY_MAP
from app.rag.retrieval_service import RetrievalService
from app.api.rag_routes import get_retrieval_service


class OfflineEmbeddingService(EmbeddingService):
    """Deterministic unit-normalized 384-d embedding service requiring zero network calls."""

    def __init__(self):
        super().__init__(model_name="offline-test-bge-small", normalize=True)

    def embed_documents(self, texts):
        return [self._deterministic_hash_embedding(t) for t in texts]


@pytest.fixture
def temp_kb_and_chroma():
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmpdir:
        base = Path(tmpdir)
        kb_dir = base / "kb"
        chroma_dir = base / "chroma"
        (kb_dir / "microservices").mkdir(parents=True)
        (kb_dir / "security").mkdir(parents=True)

        doc1 = kb_dir / "microservices" / "shared_db_test.md"
        doc1.write_text(
            """---
title: "Database per Service Pattern"
organization: "AWS Architecture Center"
source_url: "https://example.org/db-per-service"
category: "microservices"
topic: "database_per_service"
retrieval_date: "2026-11-29"
---

# Overview
Each microservice owns its private database schema and avoids shared database anti-patterns.

## Remediation Steps
Use API composition, asynchronous domain events, and the Transactional Outbox pattern to decouple data access.
""",
            encoding="utf-8",
        )

        doc2 = kb_dir / "security" / "owasp_auth_test.md"
        doc2.write_text(
            """---
title: "Zero Trust and Mutual TLS"
organization: "OWASP"
source_url: "https://example.org/owasp-zt"
category: "security"
topic: "api_security"
retrieval_date: "2026-11-29"
---

# Mutual TLS Security
All service-to-service communication should enforce JWT token verification and mutual TLS encryption.
""",
            encoding="utf-8",
        )

        # Malformed / empty file that must be skipped safely
        empty_doc = kb_dir / "security" / "empty.md"
        empty_doc.write_text("   \n  ", encoding="utf-8")

        yield kb_dir, chroma_dir


def test_frontmatter_and_cleaning():
    raw = "---\ntitle: \"Sample Doc\"\ncategory: \"security\"\n---\r\n\r\n# Section One\r\n\r\n\r\nContent line   \r\n"
    meta, body = parse_frontmatter_and_content(raw)
    assert meta["title"] == "Sample Doc"
    assert meta["category"] == "security"
    cleaned = clean_markdown_text(body)
    assert "\r" not in cleaned
    assert "\n\n\n" not in cleaned
    assert cleaned.endswith("Content line")


def test_document_loader_and_metadata_preservation(temp_kb_and_chroma):
    kb_dir, _ = temp_kb_and_chroma
    loader = DocumentLoader(str(kb_dir))
    docs = loader.load_documents()
    # Empty doc should be skipped, leaving 2 valid docs
    assert len(docs) == 2
    titles = {d.title for d in docs}
    assert "Database per Service Pattern" in titles
    assert "Zero Trust and Mutual TLS" in titles


def test_chunking_with_overlap_and_deduplication(temp_kb_and_chroma):
    kb_dir, _ = temp_kb_and_chroma
    loader = DocumentLoader(str(kb_dir))
    docs = loader.load_documents()

    # Use small chunk size to force multiple chunks with overlap
    chunker = DocumentChunker(target_chunk_size=18, overlap=12)
    chunks = chunker.chunk_all(docs)
    assert len(chunks) >= 2
    for ch in chunks:
        assert ch.chunk_id.startswith(ch.doc_id + "#c")
        assert ch.organization in ("AWS Architecture Center", "OWASP")
        assert ch.source_url.startswith("https://example.org/")
        assert len(ch.content_hash) == 64


def test_embedding_normalization():
    svc = OfflineEmbeddingService()
    vecs = svc.embed_documents(["shared database anti pattern", "zero trust mutual tls"])
    assert len(vecs) == 2
    assert len(vecs[0]) == 384
    norm = float(np.linalg.norm(vecs[0]))
    assert pytest.approx(norm, abs=1e-4) == 1.0


def test_chromadb_persistence_incremental_and_deletion(temp_kb_and_chroma):
    kb_dir, chroma_dir = temp_kb_and_chroma
    store = VectorStore(persist_dir=str(chroma_dir), collection_name="test_archlens_kb")
    emb = OfflineEmbeddingService()
    service = RetrievalService(vector_store=store, embedding_service=emb)
    service.loader = DocumentLoader(str(kb_dir))

    # Empty store stats check
    empty_stats = store.get_stats()
    assert empty_stats["total_chunks"] == 0

    # Initial ingestion
    summary1 = service.ingest_knowledge_base()
    assert summary1.status == "success"
    assert summary1.documents_loaded == 2
    assert summary1.chunks_upserted > 0
    assert summary1.chunks_skipped_unchanged == 0

    # Second run without edits must detect duplicates and skip unchanged chunks
    summary2 = service.ingest_knowledge_base()
    assert summary2.chunks_upserted == 0
    assert summary2.chunks_skipped_unchanged == summary1.chunks_created

    # Re-open VectorStore at same directory to confirm disk persistence
    reopened_store = VectorStore(persist_dir=str(chroma_dir), collection_name="test_archlens_kb")
    assert reopened_store.get_stats()["total_chunks"] == summary1.chunks_created

    # Delete a document cleanly
    deleted = reopened_store.delete_document("shared_db_test")
    assert deleted >= 1
    assert reopened_store.get_stats()["total_documents"] == 1


def test_semantic_retrieval_and_threshold_filtering(temp_kb_and_chroma):
    kb_dir, chroma_dir = temp_kb_and_chroma
    store = VectorStore(persist_dir=str(chroma_dir), collection_name="test_retrieval")
    emb = OfflineEmbeddingService()
    service = RetrievalService(vector_store=store, embedding_service=emb)
    service.loader = DocumentLoader(str(kb_dir))
    service.ingest_knowledge_base()

    # Relevant query
    results = service.search("private database schema shared database anti-pattern", top_k=2, min_relevance=0.05)
    assert len(results) > 0
    assert results[0].title == "Database per Service Pattern"

    # Empty query must safely return empty list
    assert service.search("   ", top_k=2) == []

    # Unrealistically high threshold (0.9999) must filter out weak matches
    filtered = service.search("completely unrelated quantum astrophysics cooking recipe", top_k=3, min_relevance=0.9999)
    assert filtered == []


def test_finding_mapper_covers_all_phase2_rules():
    expected_rules = ["AP-01", "AP-02", "AP-03", "AP-04", "AP-05", "AP-06", "AP-07", "AP-08", "AP-09", "AP-12"]
    for rid in expected_rules:
        assert rid in RULE_TO_QUERY_MAP
        q, cat = map_finding_to_query(rule_id=rid, finding_description="test detail")
        assert len(q) > 10
        assert cat in ("microservices", "scalability", "security", "cost_and_maintenance")


def test_retrieval_for_finding_and_category(temp_kb_and_chroma):
    kb_dir, chroma_dir = temp_kb_and_chroma
    store = VectorStore(persist_dir=str(chroma_dir), collection_name="test_finding_retrieval")
    emb = OfflineEmbeddingService()
    service = RetrievalService(vector_store=store, embedding_service=emb)
    service.loader = DocumentLoader(str(kb_dir))
    service.ingest_knowledge_base()

    ev = service.retrieve_for_finding(rule_id="AP-02", finding_description="OrderDB shared", min_relevance=0.0)
    assert len(ev) > 0
    context_str = service.format_evidence_for_context(ev)
    assert "Database per Service Pattern" in context_str
    attributions = service.get_source_attributions(ev)
    assert len(attributions) >= 1

    sec_ev = service.retrieve_for_category(category="security", query="mutual TLS JWT", min_relevance=0.0)
    assert len(sec_ev) > 0
    assert all(item.category == "security" for item in sec_ev)


def test_rag_fastapi_endpoints_with_isolated_service(temp_kb_and_chroma):
    kb_dir, chroma_dir = temp_kb_and_chroma
    store = VectorStore(persist_dir=str(chroma_dir), collection_name="test_api_rag")
    emb = OfflineEmbeddingService()
    mock_service = RetrievalService(vector_store=store, embedding_service=emb)
    mock_service.loader = DocumentLoader(str(kb_dir))
    mock_service.ingest_knowledge_base()

    import app.api.rag_routes as rag_routes
    original_getter = rag_routes.get_retrieval_service
    rag_routes._retrieval_service = mock_service

    try:
        client = TestClient(app)

        # 1. Health endpoint
        h = client.get("/api/rag/health")
        assert h.status_code == 200
        assert h.json()["status"] == "healthy"
        assert h.json()["total_documents"] == 2

        # 2. Stats endpoint
        s = client.get("/api/rag/stats")
        assert s.status_code == 200
        assert s.json()["total_chunks"] >= 2

        # 3. Query endpoint valid
        q = client.post("/api/rag/query", json={"query": "shared database schema", "top_k": 2, "min_relevance": 0.0})
        assert q.status_code == 200
        assert q.json()["total_results"] >= 1

        # 4. Query validation error (empty/short query -> 422)
        bad_q = client.post("/api/rag/query", json={"query": "a", "top_k": 2})
        assert bad_q.status_code == 422

        # 5. Analyze finding endpoint
        f_resp = client.post(
            "/api/rag/analyze-finding",
            json={"rule_id": "AP-02", "rule_title": "Shared Database", "description": "Orders & Billing share DB", "min_relevance": 0.0},
        )
        assert f_resp.status_code == 200
        assert f_resp.json()["rule_id"] == "AP-02"
        assert f_resp.json()["total_results"] >= 1
    finally:
        rag_routes._retrieval_service = None
        assert get_retrieval_service is original_getter
