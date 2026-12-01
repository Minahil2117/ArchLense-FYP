"""
RAG Retrieval Evaluation Script for ArchLens Phase 4.
Evaluates the persistent ChromaDB + BAAI/bge-small-en-v1.5 retrieval pipeline
against datasets/rag_evaluation_dataset.json using Precision@K, Recall@K, and MRR.
"""
import json
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
BACKEND_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(BACKEND_DIR))

from app.rag.retrieval_service import RetrievalService


def evaluate():
    dataset_path = ROOT_DIR / "datasets" / "rag_evaluation_dataset.json"
    output_path = ROOT_DIR / "docs" / "rag_evaluation_results.json"

    with open(dataset_path, "r", encoding="utf-8") as f:
        dataset = json.load(f)

    k = int(dataset.get("k", 3))
    queries = dataset.get("queries", [])

    service = RetrievalService()
    stats = service.vector_store.get_stats()
    if stats["total_chunks"] == 0:
        print("[!] ChromaDB collection is empty. Run 'python ingest_knowledge.py' first.")
        sys.exit(1)

    precision_scores = []
    recall_scores = []
    reciprocal_ranks = []
    detailed_results = []

    print(f"Evaluating RAG Retrieval (K={k}, Collection Chunks={stats['total_chunks']}, Docs={stats['total_documents']})...")
    print("=" * 80)

    for item in queries:
        qid = item["id"]
        query = item["query"]
        expected_docs = set(item["relevant_doc_ids"])

        # Perform unfiltered global semantic retrieval to rigorously test vector discrimination
        retrieved = service.search(query=query, top_k=k, category=None, min_relevance=0.0)
        retrieved_doc_ids = [r.chunk_id.split("#")[0] for r in retrieved]
        unique_retrieved_docs = []
        for d in retrieved_doc_ids:
            if d not in unique_retrieved_docs:
                unique_retrieved_docs.append(d)

        # Precision@K (chunk level: fraction of top-K chunks from a relevant document)
        relevant_chunks_in_k = sum(1 for d in retrieved_doc_ids if d in expected_docs)
        p_at_k = relevant_chunks_in_k / len(retrieved) if retrieved else 0.0

        # Recall@K (document level: fraction of expected relevant documents appearing in top-K)
        matched_expected_docs = expected_docs.intersection(set(retrieved_doc_ids))
        r_at_k = len(matched_expected_docs) / len(expected_docs) if expected_docs else 0.0

        # MRR (Reciprocal Rank of the first chunk belonging to an expected document)
        rr = 0.0
        for rank_idx, doc_id in enumerate(retrieved_doc_ids, start=1):
            if doc_id in expected_docs:
                rr = 1.0 / rank_idx
                break

        precision_scores.append(p_at_k)
        recall_scores.append(r_at_k)
        reciprocal_ranks.append(rr)

        top_score = retrieved[0].similarity_score if retrieved else 0.0
        status_label = "HIT" if rr == 1.0 else ("PARTIAL" if rr > 0 else "MISS")
        print(
            f"{qid} [{status_label}] | P@{k}={p_at_k:.2f} R@{k}={r_at_k:.2f} MRR={rr:.2f} "
            f"| Top1={retrieved_doc_ids[0] if retrieved_doc_ids else 'None'} ({top_score:.4f})"
        )

        detailed_results.append(
            {
                "id": qid,
                "query": query,
                "expected_doc_ids": list(expected_docs),
                "retrieved_chunks": [
                    {
                        "chunk_id": r.chunk_id,
                        "doc_id": r.chunk_id.split("#")[0],
                        "title": r.title,
                        "section": r.section,
                        "similarity_score": r.similarity_score,
                    }
                    for r in retrieved
                ],
                "precision_at_k": round(p_at_k, 4),
                "recall_at_k": round(r_at_k, 4),
                "reciprocal_rank": round(rr, 4),
            }
        )

    avg_p = sum(precision_scores) / len(precision_scores)
    avg_r = sum(recall_scores) / len(recall_scores)
    mrr = sum(reciprocal_ranks) / len(reciprocal_ranks)
    top1_acc = sum(1 for rr in reciprocal_ranks if rr == 1.0) / len(reciprocal_ranks)

    summary = {
        "k": k,
        "total_queries": len(queries),
        "embedding_model": service.get_health()["embedding_model"],
        "collection_chunks": stats["total_chunks"],
        "collection_documents": stats["total_documents"],
        "metrics": {
            "mean_precision_at_k": round(avg_p, 4),
            "mean_recall_at_k": round(avg_r, 4),
            "mrr": round(mrr, 4),
            "top1_hit_rate": round(top1_acc, 4),
        },
        "results": detailed_results,
    }

    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2)

    print("=" * 80)
    print(f"Summary Metrics (K={k}):")
    print(f"  Mean Precision@{k}: {avg_p:.4f}")
    print(f"  Mean Recall@{k}:    {avg_r:.4f}")
    print(f"  MRR:               {mrr:.4f}")
    print(f"  Top-1 Hit Rate:    {top1_acc * 100:.1f}%")
    print(f"Saved detailed results to {output_path}")


if __name__ == "__main__":
    evaluate()
