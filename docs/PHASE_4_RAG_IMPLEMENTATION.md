# ArchLens — Phase 4 Implementation Report & Technical Guide
## Retrieval-Augmented Generation (RAG) Knowledge Base & Semantic Evidence Engine

**Project:** ArchLens — AI-Assisted Cloud-Native Microservices Architecture Reviewer  
**Institution:** The University of Chakwal — Department of Computer Science & Information Technology (FYP)  
**Milestone:** Phase 4 (RAG Knowledge Retrieval & JSON Topology Normalization)  
**Date:** December 2026  

---

## 1. Phase 4 Objectives

Phase 4 establishes the grounded architectural knowledge retrieval layer connecting deterministic static graph analysis (Phases 1–3) with authoritative cloud engineering standards, without introducing premature LLM hallucinations or LangGraph agent loops (reserved for Phase 5).

Key deliverables completed:
1. Curated **17 technical knowledge documents** across 4 architectural domains.
2. Implemented a **reproducible, incremental document ingestion pipeline** (`backend/ingest_knowledge.py`).
3. Configured local **ONNX pretrained embeddings (`BAAI/bge-small-en-v1.5`, 384-d)** with L2 normalization.
4. Deployed persistent **ChromaDB vector storage** using Cosine HNSW indexing (`80` chunks stored).
5. Connected RAG retrieval directly with all **10 deterministic anti-pattern rules** (`AP-01` through `AP-12`).
6. Built **structured JSON topology validation & normalization** (`JSONTopologyParser`) unified into the same NetworkX graph pipeline.
7. Exposed modular FastAPI `/api/rag/*` endpoints alongside `/api/v1/architecture/*`.
8. Integrated an interactive **RAG Knowledge & Evidence Explorer** into the Next.js frontend.
9. Executed comprehensive unit tests (34 backend tests + 12 frontend tests) and quantitative retrieval evaluation (`Recall@3 = 1.00`, `MRR = 0.90`).

---

## 2. RAG Pipeline Architecture

```
+-------------------------------------------------------------------+
|                     Knowledge Base Corpus (.md)                   |
|  AWS Well-Architected | Azure | Google Cloud | OWASP | CNCF | K8s |
+---------------------------------+---------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
|              DocumentLoader & Header-Aware Chunker                |
|  - YAML frontmatter metadata extraction & markdown normalization  |
|  - Target Chunk Size: 500 approx tokens | Overlap: 80 tokens      |
|  - SHA-256 content_hash for duplicate detection & incremental sync|
+---------------------------------+---------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
|         EmbeddingService (BAAI/bge-small-en-v1.5, 384-d)          |
|  - FastEmbed local ONNX runtime with L2 normalization             |
|  - Graceful offline fallback hash vectors for isolated testing     |
+---------------------------------+---------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
|          Persistent VectorStore (ChromaDB HNSW Cosine)            |
|  - Collection: archlens_knowledge_base                            |
|  - Storage: backend/.chroma_db (excluded from Git tracking)       |
+---------------------------------+---------------------------------+
                                  |
             +--------------------+--------------------+
             |                                         |
             v                                         v
+--------------------------+             +--------------------------+
|   FindingMapper (AP-*)   |             |  Semantic Query Engine   |
| Maps AP-01..AP-12 rules  |             |  Top-K + Category Filter |
+------------+-------------+             +------------+-------------+
             |                                         |
             +--------------------+--------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
|             FastAPI Endpoints (/api/rag/*) & Next.js UI           |
+-------------------------------------------------------------------+
```

---

## 3. Curated Knowledge Sources

The knowledge base (`backend/knowledge_base/`) contains **17 structured documents** organized into 4 categories:

| Category | Documents | Chunks | Authoritative Sources Referenced |
| :--- | :---: | :---: | :--- |
| **Microservices Architecture** (`microservices/`) | 6 | 34 | Martin Fowler, AWS Architecture Center, Azure Architecture Center, Google Cloud, CNCF |
| **Scalability & Reliability** (`scalability/`) | 5 | 24 | AWS Well-Architected Reliability Pillar, Azure Architecture Center, Google Cloud |
| **Security** (`security/`) | 3 | 13 | OWASP API Security, Kubernetes Docs, Google Cloud Security Framework, CNCF |
| **Cost & Maintenance** (`cost_and_maintenance/`) | 3 | 9 | AWS Well-Architected Cost & Operational Excellence, Martin Fowler, CNCF |
| **Total Indexed Corpus** | **17** | **80** | **100% attributed with title, organization, URL, topic, section** |

---

## 4. Document Ingestion, Chunking & Incremental Updates

- **Module:** `backend/app/rag/document_loader.py` & `backend/app/rag/chunker.py`
- **Formats Supported:** `.md`, `.txt`, and optional `.pdf` (when `pypdf` is installed).
- **Chunking Strategy:**
  - Markdown sections (`#`, `##`, `###`) are parsed to preserve the active `section` heading in every chunk's metadata.
  - Paragraphs are grouped up to `CHUNK_SIZE=500` approximate tokens with paragraph-level `CHUNK_OVERLAP=80` tokens.
  - Deterministic IDs (`<doc_id>#c<index>`) and SHA-256 `content_hash` values are assigned to every chunk.
- **Incremental Sync (`backend/ingest_knowledge.py`):**
  - Compares local `content_hash` values against ChromaDB metadata.
  - Unchanged chunks are skipped (`chunks_skipped_unchanged`), modified chunks are re-embedded and upserted, and removed chunks are deleted automatically.
  - Application startup does **not** trigger full re-download or ingestion automatically.

---

## 5. Embedding Model & ChromaDB Configuration

- **Embedding Model:** `BAAI/bge-small-en-v1.5` (384-dimensional dense embeddings via quantized ONNX FastEmbed).
- **Normalization:** Unit L2 normalization applied prior to Cosine distance indexing.
- **Vector Database:** Local persistent `chromadb.PersistentClient` (`hnsw:space: cosine`) stored at `backend/.chroma_db` (configurable via `CHROMA_PERSIST_DIRECTORY`).
- **Git Hygiene:** Generated vector files (`backend/.chroma_db/`) and downloaded ONNX weights (`backend/.cache/`) are excluded from Git via `.gitignore`.

---

## 6. Deterministic Finding Integration & Phase 5 Readiness

- `backend/app/rag/finding_mapper.py` maps every deterministic rule (`AP-01` through `AP-12`) to targeted semantic query vectors and preferred knowledge categories (`microservices`, `security`, `scalability`, `cost_and_maintenance`).
- **Strict Layer Separation:** RAG never alters deterministic finding severity or creates fake findings.
- **Modular Phase 5 Agent Interface:** `RetrievalService` provides API-independent methods ready for Phase 5 LangGraph agents:
  - `retrieve_for_category(category, query, top_k)` (for Security, Scalability, and Cost & Maintenance agents)
  - `retrieve_for_finding(rule_id, rule_title, ...)`
  - `format_evidence_for_context(evidence_list)`
  - `get_source_attributions(evidence_list)`

---

## 7. JSON Topology Validation & Normalization

- **Module:** `backend/app/parser/json_parser.py` (`JSONTopologyParser`)
- Supports both canonical `nodes`/`edges` payloads and high-level `services`/`dependencies` JSON topologies.
- Validates required fields, non-blank IDs, and dangling edge endpoint references (`ValueError` on undefined `source`/`target` nodes).
- Normalizes JSON inputs into the exact same `ArchitectureGraph` Pydantic model (`source_format="json"`) consumed by `ArchitectureGraphEngine`.

---

## 8. Backend API Endpoints

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/rag/health` | Check RAG readiness, embedding model metadata, and document/chunk counts. |
| `GET` | `/api/rag/stats` | Inspect ChromaDB collection name, directory, and category distribution. |
| `POST` | `/api/rag/query` | Execute semantic search with optional `top_k`, `category`, and `min_relevance` filter. |
| `POST` | `/api/rag/analyze-finding` | Retrieve supporting architectural evidence for a deterministic finding (`AP-01`..`AP-12`). |
| `POST` | `/api/rag/ingest` | Explicitly trigger incremental or `--force` knowledge base indexing. |

---

## 9. Frontend Integration (`Next.js`)

- **`frontend/src/components/RAGEvidencePanel.tsx`:** Displays retrieved explanations, organization tags (`AWS`, `Azure`, `Google Cloud`, `OWASP`, `CNCF`), section titles, cosine similarity percentage pills, official source URLs, category scope filters, plus explicit loading, empty, and error states.
- **`frontend/src/app/page.tsx`:**
  - Clicking any finding in **Architectural Findings** highlights impacted nodes in React Flow AND triggers live RAG evidence retrieval.
  - Added a dedicated **RAG Knowledge Base** sidebar tab with vector DB diagnostics and interactive semantic search.
  - Added a **Mermaid / JSON Topology** editor toggle in Architecture Studio.

---

## 10. Testing & Retrieval Evaluation Results

### Automated Test Suites
- **Backend (`pytest -v`):** **34/34 passed** (covering Mermaid parser, JSON parser, deterministic rule engine, graph engine, document loader, chunking, embeddings, ChromaDB persistence/incremental sync, finding mapping, and FastAPI RAG endpoints).
- **Frontend (`npm test`):** **12/12 passed** (7 React Flow layout/adapter tests + 5 RAG UI state/filter/formatting tests).
- **Frontend Production Build (`npm run build`):** Compiled and generated static routes cleanly with zero TypeScript errors.
- **Phase 2 Benchmark Regression (`evaluate_benchmark.py`):** **24/24 topologies parsed cleanly (100% recall)**.

### Quantitative Retrieval Evaluation (`evaluate_rag_retrieval.py`)
Evaluated across **15 semantic architectural queries** (`datasets/rag_evaluation_dataset.json`, `K=3`, unfiltered global vector search across all 80 chunks):

| Metric | Measured Result |
| :--- | :---: |
| **Mean Recall@3** | **1.0000 (100.0%)** |
| **Mean Reciprocal Rank (MRR)** | **0.9000** |
| **Top-1 Hit Rate** | **80.0%** |
| **Mean Precision@3** | **0.6000** |

*Detailed per-query measurements are saved in `docs/rag_evaluation_results.json`.*

---

## 11. Known Limitations & Future Scope (Phase 5)

1. **Pre-chunked Paragraph Granularity:** Precision@3 reflects chunk-level granularity across closely related cloud documents (e.g., overlapping resilience concepts across *Circuit Breaker* and *Sync Chains*); reranking or hybrid BM25+vector search can further sharpen Top-1 precision.
2. **Optional PDF Extraction:** `.pdf` ingestion is supported if `pypdf` is added to the environment; the current curated corpus is clean Markdown with YAML frontmatter.
3. **LLM Synthesis Deferred to Phase 5:** Phase 4 intentionally keeps retrieval strictly grounded and non-generative. Multi-agent LangGraph orchestration (Security, Scalability, Cost & Maintenance agents) using Groq Llama 3.3 70B / Ollama will be implemented in Phase 5.

---

## 12. Windows PowerShell Execution Commands

```powershell
# 1. Install backend dependencies (inside backend/.venv)
cd E:\ArchLens\backend
.\.venv\Scripts\pip.exe install -r requirements.txt

# 2. Download/verify embedding model & ingest knowledge base
.\.venv\Scripts\python.exe download_bge_model.py
.\.venv\Scripts\python.exe ingest_knowledge.py --force

# 3. Verify RAG health & run retrieval evaluation
.\.venv\Scripts\python.exe evaluate_rag_retrieval.py
.\.venv\Scripts\pytest.exe -v

# 4. Run frontend tests & build
cd E:\ArchLens\frontend
npm test
npm run lint
npm run build

# 5. Launch complete ArchLens stack
cd E:\ArchLens
.\run_all.bat
```
