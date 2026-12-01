"""
ArchLens RAG Configuration module.
Centralizes ChromaDB paths, embedding model settings, chunking parameters,
and retrieval thresholds with environment variable overrides.
"""
import os
from pathlib import Path
from pydantic import ConfigDict
from pydantic_settings import BaseSettings

# Base directories
BACKEND_ROOT = Path(__file__).resolve().parent.parent.parent
DEFAULT_CHROMA_DIR = str(BACKEND_ROOT / ".chroma_db")
DEFAULT_CACHE_DIR = str(BACKEND_ROOT / ".cache" / "models")
DEFAULT_KB_DIR = str(BACKEND_ROOT / "knowledge_base")


class RAGSettings(BaseSettings):
    # ChromaDB Configuration
    CHROMA_PERSIST_DIRECTORY: str = os.getenv("CHROMA_PERSIST_DIRECTORY", DEFAULT_CHROMA_DIR)
    CHROMA_COLLECTION_NAME: str = os.getenv("CHROMA_COLLECTION_NAME", "archlens_knowledge_base")
    
    # Embedding Model Configuration
    # Preferred: BAAI/bge-small-en-v1.5 (384-d), Alternative: sentence-transformers/all-MiniLM-L6-v2
    EMBEDDING_MODEL_NAME: str = os.getenv("EMBEDDING_MODEL_NAME", "BAAI/bge-small-en-v1.5")
    EMBEDDING_DIMENSION: int = 384
    EMBEDDING_CACHE_DIR: str = os.getenv("EMBEDDING_CACHE_DIR", DEFAULT_CACHE_DIR)
    NORMALIZE_EMBEDDINGS: bool = True
    
    # Document Ingestion & Chunking
    KNOWLEDGE_BASE_DIR: str = os.getenv("KNOWLEDGE_BASE_DIR", DEFAULT_KB_DIR)
    CHUNK_SIZE: int = int(os.getenv("RAG_CHUNK_SIZE", "500"))  # Approximate token/word target
    CHUNK_OVERLAP: int = int(os.getenv("RAG_CHUNK_OVERLAP", "80"))
    
    # Semantic Retrieval Defaults
    DEFAULT_TOP_K: int = int(os.getenv("RAG_DEFAULT_TOP_K", "4"))
    RELEVANCE_THRESHOLD: float = float(os.getenv("RAG_RELEVANCE_THRESHOLD", "0.45"))  # Minimum cosine similarity
    
    model_config = ConfigDict(env_file=".env", extra="ignore")


settings = RAGSettings()
