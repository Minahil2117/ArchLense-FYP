"""
FastAPI Route Handlers for ArchLens RAG Knowledge Retrieval.
Exposes endpoints for semantic search, finding-based evidence retrieval,
knowledge base statistics, and health diagnostics.
"""
import logging
from typing import Optional
from fastapi import APIRouter, HTTPException, Query, status

from ..schemas.rag import (
    RAGQueryRequest,
    RAGQueryResponse,
    RAGFindingRequest,
    RAGFindingResponse,
    RAGHealthResponse,
    RAGStatsResponse,
    RAGEvidenceItem,
)
from ..rag.retrieval_service import RetrievalService, IngestionSummary

logger = logging.getLogger("archlens.api.rag")

router = APIRouter(prefix="/api/rag", tags=["RAG Knowledge Retrieval"])

# Singleton RetrievalService instance
_retrieval_service: Optional[RetrievalService] = None


def get_retrieval_service() -> RetrievalService:
    global _retrieval_service
    if _retrieval_service is None:
        _retrieval_service = RetrievalService()
    return _retrieval_service


@router.get(
    "/health",
    response_model=RAGHealthResponse,
    status_code=status.HTTP_200_OK,
    summary="Check RAG System Health",
    description="Returns initialization status of ChromaDB, embedding model, and collection statistics.",
)
def get_rag_health() -> RAGHealthResponse:
    try:
        service = get_retrieval_service()
        health_info = service.get_health()
        return RAGHealthResponse(**health_info)
    except Exception as e:
        logger.error(f"[RAG API] Health check failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"RAG service health check failure: {str(e)}",
        )


@router.get(
    "/stats",
    response_model=RAGStatsResponse,
    status_code=status.HTTP_200_OK,
    summary="Get Knowledge Base Statistics",
    description="Returns total documents, chunks, and category distribution in ChromaDB.",
)
def get_rag_stats() -> RAGStatsResponse:
    try:
        service = get_retrieval_service()
        stats = service.vector_store.get_stats()
        return RAGStatsResponse(**stats)
    except Exception as e:
        logger.error(f"[RAG API] Stats lookup failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to retrieve vector store statistics: {str(e)}",
        )


@router.post(
    "/query",
    response_model=RAGQueryResponse,
    status_code=status.HTTP_200_OK,
    summary="Semantic Architecture Search",
    description="Performs semantic similarity search over curated cloud-native architecture documents.",
)
def query_knowledge_base(request: RAGQueryRequest) -> RAGQueryResponse:
    try:
        service = get_retrieval_service()
        evidence_list = service.search(
            query=request.query,
            top_k=request.top_k,
            category=request.category,
            min_relevance=request.min_relevance,
        )

        items = [RAGEvidenceItem(**item.model_dump()) for item in evidence_list]
        return RAGQueryResponse(
            query=request.query,
            total_results=len(items),
            results=items,
        )
    except Exception as e:
        logger.error(f"[RAG API] Query execution failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Semantic retrieval failed: {str(e)}",
        )


@router.post(
    "/analyze-finding",
    response_model=RAGFindingResponse,
    status_code=status.HTTP_200_OK,
    summary="Retrieve Evidence for Deterministic Finding",
    description="Accepts an existing architectural finding (AP-01 to AP-06) and retrieves supporting technical guidelines.",
)
def analyze_finding(request: RAGFindingRequest) -> RAGFindingResponse:
    try:
        service = get_retrieval_service()
        evidence_list = service.retrieve_for_finding(
            rule_id=request.rule_id,
            rule_title=request.rule_title,
            finding_category=request.category,
            finding_description=request.description,
            top_k=request.top_k or 3,
            min_relevance=request.min_relevance or 0.35,
        )

        items = [RAGEvidenceItem(**item.model_dump()) for item in evidence_list]
        return RAGFindingResponse(
            rule_id=request.rule_id,
            rule_title=request.rule_title,
            total_results=len(items),
            evidence=items,
        )
    except Exception as e:
        logger.error(f"[RAG API] Analyze finding failed for {request.rule_id}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Finding-based evidence retrieval failed: {str(e)}",
        )


@router.post(
    "/ingest",
    response_model=IngestionSummary,
    status_code=status.HTTP_200_OK,
    summary="Trigger Knowledge Base Ingestion",
    description="Loads documents from the knowledge_base directory, generates embeddings, and indexes them in ChromaDB.",
)
def trigger_ingestion(
    force_refresh: bool = Query(default=False, description="Whether to drop and recreate the ChromaDB collection"),
) -> IngestionSummary:
    try:
        service = get_retrieval_service()
        summary = service.ingest_knowledge_base(force_refresh=force_refresh)
        return summary
    except Exception as e:
        logger.error(f"[RAG API] Ingestion failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Knowledge base ingestion failed: {str(e)}",
        )
