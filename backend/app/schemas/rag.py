"""
Pydantic schemas for ArchLens RAG API endpoints.
Defines strict request/response validation for semantic retrieval,
finding-based evidence lookups, and system health checks.
"""
from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class RAGQueryRequest(BaseModel):
    query: str = Field(..., min_length=2, max_length=1000, description="Natural language search query")
    top_k: Optional[int] = Field(default=4, ge=1, le=20, description="Maximum number of chunks to return")
    category: Optional[str] = Field(default=None, description="Optional category filter: microservices, security, scalability, cost_and_maintenance")
    min_relevance: Optional[float] = Field(default=0.40, ge=0.0, le=1.0, description="Minimum cosine similarity score")


class RAGFindingRequest(BaseModel):
    rule_id: str = Field(..., description="Deterministic rule ID, e.g. AP-01, AP-02, AP-03, AP-04, AP-05, AP-06")
    rule_title: Optional[str] = Field(default=None, description="Rule title or name")
    category: Optional[str] = Field(default=None, description="Rule category")
    description: Optional[str] = Field(default=None, description="Finding description or context")
    top_k: Optional[int] = Field(default=3, ge=1, le=10, description="Maximum number of evidence chunks")
    min_relevance: Optional[float] = Field(default=0.35, ge=0.0, le=1.0, description="Minimum similarity threshold")


class RAGEvidenceItem(BaseModel):
    chunk_id: str = Field(..., description="Deterministic chunk ID")
    content: str = Field(..., description="Retrieved technical guidance excerpt")
    title: str = Field(..., description="Source document title")
    organization: str = Field(..., description="Source organization (AWS, Azure, Google Cloud, OWASP, CNCF, Martin Fowler)")
    source_url: str = Field(..., description="Official public source URL")
    category: str = Field(..., description="Architecture category")
    topic: str = Field(..., description="Architectural topic tag")
    section: str = Field(..., description="Section / heading inside document")
    similarity_score: float = Field(..., description="Cosine similarity score (0.0 to 1.0, higher is more relevant)")
    distance: float = Field(..., description="Cosine distance metric")


class RAGQueryResponse(BaseModel):
    query: str
    total_results: int
    results: List[RAGEvidenceItem]


class RAGFindingResponse(BaseModel):
    rule_id: str
    rule_title: Optional[str] = None
    total_results: int
    evidence: List[RAGEvidenceItem]


class RAGHealthResponse(BaseModel):
    status: str
    embedding_model: str
    embedding_dimension: int
    chroma_collection: str
    chroma_persist_dir: str
    total_chunks: int
    total_documents: int
    categories: Dict[str, int]


class RAGStatsResponse(BaseModel):
    collection_name: str
    persist_directory: str
    total_chunks: int
    total_documents: int
    categories: Dict[str, int]
