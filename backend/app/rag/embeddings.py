"""
Embedding Service module for ArchLens RAG.
Provides high-performance pretrained text embeddings using BAAI/bge-small-en-v1.5 (384-d),
local ONNX acceleration, L2 normalization, and graceful offline fallback.
"""
import os
import math
import logging
from typing import List, Optional
import numpy as np

logger = logging.getLogger("archlens.rag.embeddings")

try:
    from fastembed import TextEmbedding
    HAS_FASTEMBED = True
except ImportError:
    HAS_FASTEMBED = False


class EmbeddingService:
    def __init__(
        self,
        model_name: str = "BAAI/bge-small-en-v1.5",
        cache_dir: Optional[str] = None,
        normalize: bool = True,
    ):
        self.model_name = model_name
        self.dimension = 384
        self.normalize = normalize
        self._model = None
        self._cache_dir = cache_dir or os.path.join(os.path.dirname(__file__), "..", "..", ".cache", "models")
        self._initialized = False

    def _initialize_model(self):
        if self._initialized:
            return

        if not HAS_FASTEMBED:
            logger.warning("[EmbeddingService] fastembed not installed. Falling back to deterministic fallback embeddings.")
            self._initialized = True
            return

        try:
            # Check if local model files exist in cache_dir
            local_model_dir = os.path.join(self._cache_dir, "bge-small-en-v1.5")
            if os.path.exists(local_model_dir) and os.path.exists(os.path.join(local_model_dir, "model_optimized.onnx")):
                logger.info(f"[EmbeddingService] Loading BAAI/bge-small-en-v1.5 from local path: {local_model_dir}")
                # fastembed supports cache_dir
                self._model = TextEmbedding(model_name=self.model_name, cache_dir=self._cache_dir)
            else:
                logger.info(f"[EmbeddingService] Initializing TextEmbedding: {self.model_name}")
                self._model = TextEmbedding(model_name=self.model_name, cache_dir=self._cache_dir)
            self._initialized = True
            logger.info("[EmbeddingService] Embedding model initialized successfully.")
        except Exception as e:
            logger.error(f"[EmbeddingService] Failed to initialize {self.model_name}: {e}. Enabling deterministic fallback.")
            self._initialized = True

    def _normalize_vector(self, vec: List[float]) -> List[float]:
        arr = np.array(vec, dtype=np.float32)
        norm = np.linalg.norm(arr)
        if norm > 0:
            arr = arr / norm
        return arr.tolist()

    def _deterministic_hash_embedding(self, text: str) -> List[float]:
        """
        Deterministic, stable fallback embedding used in testing environments
        or when pretrained weights cannot be downloaded over the network.
        Produces unit-normalized 384-dimensional vector.
        """
        import hashlib
        tokens = text.lower().split()
        vec = np.zeros(self.dimension, dtype=np.float32)
        for i, token in enumerate(tokens):
            h = int(hashlib.md5(token.encode("utf-8")).hexdigest(), 16)
            idx = h % self.dimension
            weight = 1.0 / (1.0 + math.log1p(i))
            vec[idx] += float(weight)
        norm = np.linalg.norm(vec)
        if norm > 0:
            vec = vec / norm
        else:
            vec[0] = 1.0
        return vec.tolist()

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        """
        Generates dense vector embeddings for a list of document strings.
        """
        if not texts:
            return []

        self._initialize_model()

        if self._model is not None:
            try:
                embeddings_gen = self._model.embed(texts)
                results: List[List[float]] = []
                for emb in embeddings_gen:
                    vec = emb.tolist() if hasattr(emb, "tolist") else list(emb)
                    if self.normalize:
                        vec = self._normalize_vector(vec)
                    results.append(vec)
                return results
            except Exception as e:
                logger.error(f"[EmbeddingService] Inference error: {e}. Falling back to hash vectors.")

        # Fallback
        return [self._deterministic_hash_embedding(t) for t in texts]

    def embed_query(self, text: str) -> List[float]:
        """
        Generates a dense vector embedding for a single search query.
        """
        return self.embed_documents([text])[0]

    @property
    def is_available(self) -> bool:
        self._initialize_model()
        return self._initialized
