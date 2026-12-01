"""
Vector Store module for ArchLens RAG using ChromaDB.
Manages persistent local vector storage, incremental deduplicated chunk indexing,
document updates/deletions, cosine similarity queries, and collection diagnostics.
"""
import os
import logging
from typing import Dict, List, Optional, Any
import chromadb
from chromadb.config import Settings
from app.rag.chunker import DocumentChunk
from app.rag.config import settings

logger = logging.getLogger("archlens.rag.vector_store")


class VectorStore:
    def __init__(
        self,
        persist_dir: Optional[str] = None,
        collection_name: Optional[str] = None,
    ):
        self.persist_dir = persist_dir or settings.CHROMA_PERSIST_DIRECTORY
        self.collection_name = collection_name or settings.CHROMA_COLLECTION_NAME
        os.makedirs(self.persist_dir, exist_ok=True)

        self.client = chromadb.PersistentClient(
            path=self.persist_dir,
            settings=Settings(anonymized_telemetry=False, is_persistent=True),
        )
        self.collection = self.client.get_or_create_collection(
            name=self.collection_name,
            metadata={"hnsw:space": "cosine"},
        )
        logger.info(f"[VectorStore] Connected to ChromaDB collection '{self.collection_name}' at {self.persist_dir}")

    def get_existing_chunk_hashes(self) -> Dict[str, str]:
        """
        Returns a mapping of {chunk_id: content_hash} currently stored in ChromaDB
        to support duplicate detection and incremental ingestion.
        """
        count = self.collection.count()
        if count == 0:
            return {}

        existing = self.collection.get(include=["metadatas"])
        result: Dict[str, str] = {}
        ids = existing.get("ids") or []
        metadatas = existing.get("metadatas") or []

        for cid, meta in zip(ids, metadatas):
            if meta and "content_hash" in meta:
                result[cid] = str(meta["content_hash"])
        return result

    def get_document_chunk_ids(self, doc_id: str) -> List[str]:
        """Returns all chunk IDs associated with a given doc_id."""
        if self.collection.count() == 0:
            return []
        res = self.collection.get(where={"doc_id": doc_id}, include=[])
        return list(res.get("ids") or [])

    def delete_document(self, doc_id: str) -> int:
        """
        Deletes all stored chunks belonging to the specified document ID.
        Returns the number of deleted chunks.
        """
        chunk_ids = self.get_document_chunk_ids(doc_id)
        if not chunk_ids:
            return 0
        self.collection.delete(ids=chunk_ids)
        logger.info(f"[VectorStore] Deleted {len(chunk_ids)} chunks for document '{doc_id}'.")
        return len(chunk_ids)

    def delete_chunks(self, chunk_ids: List[str]) -> int:
        """Deletes specific chunks by chunk_id."""
        if not chunk_ids:
            return 0
        self.collection.delete(ids=chunk_ids)
        logger.info(f"[VectorStore] Deleted {len(chunk_ids)} stale chunks.")
        return len(chunk_ids)

    def upsert_chunks(
        self,
        chunks: List[DocumentChunk],
        embeddings: List[List[float]],
    ) -> int:
        """
        Upserts document chunks and their precomputed embeddings into ChromaDB.
        Validates matching lengths between chunks and embeddings.
        """
        if not chunks or not embeddings:
            return 0
        if len(chunks) != len(embeddings):
            raise ValueError(f"Chunk count ({len(chunks)}) does not match embedding count ({len(embeddings)}).")

        ids = [c.chunk_id for c in chunks]
        documents = [c.content for c in chunks]
        metadatas = [
            {
                "doc_id": c.doc_id,
                "title": c.title,
                "organization": c.organization,
                "source_url": c.source_url,
                "category": c.category,
                "topic": c.topic,
                "section": c.section,
                "content_hash": c.content_hash,
                "chunk_index": c.chunk_index,
                "tokens": c.token_count_approx,
            }
            for c in chunks
        ]

        self.collection.upsert(
            ids=ids,
            embeddings=embeddings,
            documents=documents,
            metadatas=metadatas,
        )
        logger.info(f"[VectorStore] Successfully upserted {len(chunks)} chunks into '{self.collection_name}'.")
        return len(chunks)

    def search_similar(
        self,
        query_embedding: List[float],
        top_k: int = 4,
        category: Optional[str] = None,
        min_relevance: float = 0.0,
    ) -> List[Dict[str, Any]]:
        """
        Executes approximate nearest neighbor (ANN) cosine search in ChromaDB.
        Returns list of structured chunk dicts sorted by descending similarity score.
        """
        count = self.collection.count()
        if count == 0:
            return []

        effective_k = min(top_k, count)
        where_filter = {"category": category} if category else None

        results = self.collection.query(
            query_embeddings=[query_embedding],
            n_results=effective_k,
            where=where_filter,
            include=["documents", "metadatas", "distances"],
        )

        formatted: List[Dict[str, Any]] = []
        if not results or not results["ids"] or not results["ids"][0]:
            return []

        ids = results["ids"][0]
        docs = results["documents"][0] if results["documents"] else []
        metas = results["metadatas"][0] if results["metadatas"] else []
        distances = results["distances"][0] if results["distances"] else []

        for chunk_id, doc_text, meta, distance in zip(ids, docs, metas, distances):
            sim_score = max(0.0, min(1.0, 1.0 - float(distance)))
            if sim_score < min_relevance:
                continue

            formatted.append(
                {
                    "chunk_id": chunk_id,
                    "content": doc_text,
                    "title": meta.get("title", ""),
                    "organization": meta.get("organization", ""),
                    "source_url": meta.get("source_url", ""),
                    "category": meta.get("category", ""),
                    "topic": meta.get("topic", ""),
                    "section": meta.get("section", ""),
                    "similarity_score": round(sim_score, 4),
                    "distance": round(float(distance), 4),
                }
            )

        return formatted

    def get_stats(self) -> Dict[str, Any]:
        """Returns diagnostic statistics about the ChromaDB collection."""
        total_chunks = self.collection.count()
        sample = self.collection.get(include=["metadatas"]) if total_chunks > 0 else {"metadatas": []}
        unique_docs = set()
        category_counts: Dict[str, int] = {}

        if sample and sample.get("metadatas"):
            for meta in sample["metadatas"]:
                if meta and "doc_id" in meta:
                    unique_docs.add(meta["doc_id"])
                cat = meta.get("category", "unknown") if meta else "unknown"
                category_counts[cat] = category_counts.get(cat, 0) + 1

        return {
            "collection_name": self.collection_name,
            "persist_directory": self.persist_dir,
            "total_chunks": total_chunks,
            "total_documents": len(unique_docs),
            "categories": category_counts,
        }

    def clear(self):
        """Drops and recreates the collection cleanly."""
        self.client.delete_collection(self.collection_name)
        self.collection = self.client.get_or_create_collection(
            name=self.collection_name,
            metadata={"hnsw:space": "cosine"},
        )
