"""
Retrieval Service module for ArchLens RAG.
Orchestrates semantic query retrieval, deterministic finding mapping,
category-based retrieval (for Phase 5 LangGraph agents), and incremental ingestion.
"""
import logging
from typing import Any, Dict, List, Optional
from pydantic import BaseModel

from app.rag.chunker import DocumentChunk, DocumentChunker
from app.rag.config import settings
from app.rag.document_loader import DocumentLoader
from app.rag.embeddings import EmbeddingService
from app.rag.finding_mapper import map_finding_to_query
from app.rag.vector_store import VectorStore

logger = logging.getLogger("archlens.rag.retrieval_service")


class RetrievedEvidence(BaseModel):
    chunk_id: str
    content: str
    title: str
    organization: str
    source_url: str
    category: str
    topic: str
    section: str
    similarity_score: float
    distance: float


class IngestionSummary(BaseModel):
    status: str
    documents_loaded: int
    chunks_created: int
    chunks_upserted: int
    chunks_skipped_unchanged: int = 0
    chunks_deleted_stale: int = 0
    collection_total: int
    categories: Dict[str, int]


class RetrievalService:
    """
    Core RAG retrieval & ingestion facade.
    Designed to operate independently of FastAPI routes so Phase 5 LangGraph agents
    (Security, Scalability, Cost & Maintenance) can query it directly.
    """

    def __init__(
        self,
        vector_store: Optional[VectorStore] = None,
        embedding_service: Optional[EmbeddingService] = None,
    ):
        self.vector_store = vector_store or VectorStore()
        self.embedding_service = embedding_service or EmbeddingService(
            model_name=settings.EMBEDDING_MODEL_NAME,
            cache_dir=settings.EMBEDDING_CACHE_DIR,
            normalize=settings.NORMALIZE_EMBEDDINGS,
        )
        self.chunker = DocumentChunker(
            target_chunk_size=settings.CHUNK_SIZE,
            overlap=settings.CHUNK_OVERLAP,
        )
        self.loader = DocumentLoader(kb_dir=settings.KNOWLEDGE_BASE_DIR)

    def search(
        self,
        query: str,
        top_k: Optional[int] = None,
        category: Optional[str] = None,
        min_relevance: Optional[float] = None,
    ) -> List[RetrievedEvidence]:
        """Executes semantic query search over ChromaDB knowledge base."""
        k = top_k or settings.DEFAULT_TOP_K
        threshold = min_relevance if min_relevance is not None else settings.RELEVANCE_THRESHOLD

        clean_query = query.strip()
        if not clean_query:
            return []

        query_vec = self.embedding_service.embed_query(clean_query)
        raw_results = self.vector_store.search_similar(
            query_embedding=query_vec,
            top_k=k,
            category=category,
            min_relevance=threshold,
        )

        return [RetrievedEvidence(**res) for res in raw_results]

    def retrieve_for_category(
        self,
        category: str,
        query: str,
        top_k: int = 4,
        min_relevance: float = 0.35,
    ) -> List[RetrievedEvidence]:
        """
        Category-scoped retrieval interface designed for Phase 5 LangGraph specialist agents:
        - Security Agent -> category="security"
        - Scalability Agent -> category="scalability"
        - Cost & Maintenance Agent -> category="cost_and_maintenance"
        """
        return self.search(
            query=query,
            top_k=top_k,
            category=category,
            min_relevance=min_relevance,
        )

    def retrieve_for_finding(
        self,
        rule_id: Optional[str] = None,
        rule_title: Optional[str] = None,
        finding_category: Optional[str] = None,
        finding_description: Optional[str] = None,
        top_k: int = 3,
        min_relevance: float = 0.35,
    ) -> List[RetrievedEvidence]:
        """
        Retrieves authoritative architectural guidance matching a deterministic finding.
        Used by FastAPI endpoints and future Phase 5 LangGraph specialist agents.
        """
        semantic_query, mapped_category = map_finding_to_query(
            rule_id=rule_id,
            rule_title=rule_title,
            category=finding_category,
            finding_description=finding_description,
        )

        results = self.search(
            query=semantic_query,
            top_k=top_k,
            category=mapped_category,
            min_relevance=min_relevance,
        )

        if not results and mapped_category:
            results = self.search(
                query=semantic_query,
                top_k=top_k,
                category=None,
                min_relevance=min_relevance,
            )

        return results

    @staticmethod
    def format_evidence_for_context(evidence_list: List[RetrievedEvidence]) -> str:
        """Formats retrieved evidence chunks into grounded context blocks for LLM prompts."""
        if not evidence_list:
            return "No supporting architectural guidelines retrieved."

        blocks = []
        for idx, item in enumerate(evidence_list, start=1):
            blocks.append(
                f"[{idx}] {item.title} ({item.organization}) — Section: {item.section}\n"
                f"Source: {item.source_url}\n"
                f"Relevance: {item.similarity_score:.2f}\n"
                f"{item.content}"
            )
        return "\n\n---\n\n".join(blocks)

    @staticmethod
    def get_source_attributions(evidence_list: List[RetrievedEvidence]) -> List[Dict[str, str]]:
        """Extracts deduplicated source attribution references from retrieved evidence."""
        seen = set()
        attributions: List[Dict[str, str]] = []
        for item in evidence_list:
            key = (item.title, item.source_url)
            if key not in seen:
                seen.add(key)
                attributions.append(
                    {
                        "title": item.title,
                        "organization": item.organization,
                        "source_url": item.source_url,
                        "category": item.category,
                    }
                )
        return attributions

    def ingest_knowledge_base(self, force_refresh: bool = False) -> IngestionSummary:
        """
        Executes incremental or full document ingestion:
        1. Loads markdown/text/PDF files
        2. Chunks documents and preserves metadata
        3. Detects unchanged vs updated vs stale chunks
        4. Computes embeddings only for new/updated chunks
        5. Upserts new/changed chunks and deletes stale chunks in ChromaDB
        """
        logger.info(f"[RetrievalService] Starting knowledge base ingestion (force_refresh={force_refresh})...")
        if force_refresh:
            self.vector_store.clear()

        docs = self.loader.load_documents()
        if not docs:
            logger.warning("[RetrievalService] No documents found in knowledge base directory.")
            stats = self.vector_store.get_stats()
            return IngestionSummary(
                status="no_documents_found",
                documents_loaded=0,
                chunks_created=0,
                chunks_upserted=0,
                collection_total=stats["total_chunks"],
                categories={},
            )

        chunks = self.chunker.chunk_all(docs)
        if not chunks:
            stats = self.vector_store.get_stats()
            return IngestionSummary(
                status="no_chunks_created",
                documents_loaded=len(docs),
                chunks_created=0,
                chunks_upserted=0,
                collection_total=stats["total_chunks"],
                categories={},
            )

        existing_hashes = {} if force_refresh else self.vector_store.get_existing_chunk_hashes()
        new_or_changed_chunks: List[DocumentChunk] = []
        skipped_count = 0

        current_chunk_ids = {c.chunk_id for c in chunks}
        stale_chunk_ids = [cid for cid in existing_hashes.keys() if cid not in current_chunk_ids]

        for chunk in chunks:
            if existing_hashes.get(chunk.chunk_id) == chunk.content_hash:
                skipped_count += 1
            else:
                new_or_changed_chunks.append(chunk)

        deleted_count = self.vector_store.delete_chunks(stale_chunk_ids) if stale_chunk_ids else 0

        upserted_count = 0
        if new_or_changed_chunks:
            texts = [c.content for c in new_or_changed_chunks]
            embeddings = self.embedding_service.embed_documents(texts)
            upserted_count = self.vector_store.upsert_chunks(new_or_changed_chunks, embeddings)

        stats = self.vector_store.get_stats()
        logger.info(
            f"[RetrievalService] Ingestion complete: upserted={upserted_count}, "
            f"skipped_unchanged={skipped_count}, deleted_stale={deleted_count}, total={stats['total_chunks']}."
        )
        return IngestionSummary(
            status="success",
            documents_loaded=len(docs),
            chunks_created=len(chunks),
            chunks_upserted=upserted_count,
            chunks_skipped_unchanged=skipped_count,
            chunks_deleted_stale=deleted_count,
            collection_total=stats["total_chunks"],
            categories=stats["categories"],
        )

    def get_health(self) -> Dict[str, Any]:
        """Reports system diagnostics for RAG pipeline."""
        stats = self.vector_store.get_stats()
        return {
            "status": "healthy" if stats["total_chunks"] > 0 else "uninitialized",
            "embedding_model": settings.EMBEDDING_MODEL_NAME,
            "embedding_dimension": settings.EMBEDDING_DIMENSION,
            "chroma_collection": settings.CHROMA_COLLECTION_NAME,
            "chroma_persist_dir": settings.CHROMA_PERSIST_DIRECTORY,
            "total_chunks": stats["total_chunks"],
            "total_documents": stats["total_documents"],
            "categories": stats["categories"],
        }
