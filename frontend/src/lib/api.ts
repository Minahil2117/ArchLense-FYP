import {
  ParseResponse,
  AnalyzeResponse,
  RAGQueryResponse,
  RAGFindingResponse,
  RAGHealthResponse,
  RAGStatsResponse,
} from "@/types/architecture";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";

export async function checkBackendHealth(): Promise<{ status: string; service: string }> {
  const res = await fetch(`${API_BASE_URL}/health`, {
    method: "GET",
    headers: { "Content-Type": "application/json" },
  });
  if (!res.ok) {
    throw new Error(`Health check failed with status: ${res.status}`);
  }
  return res.json();
}

export async function parseArchitectureDiagram(mermaidCode: string): Promise<ParseResponse> {
  const res = await fetch(`${API_BASE_URL}/api/v1/architecture/parse`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mermaid_code: mermaidCode }),
  });
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Failed to parse diagram: ${errorText}`);
  }
  return res.json();
}

export async function parseJsonTopology(jsonData: Record<string, unknown>): Promise<ParseResponse> {
  const res = await fetch(`${API_BASE_URL}/api/v1/architecture/parse`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ json_data: jsonData }),
  });
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Failed to parse JSON topology: ${errorText}`);
  }
  return res.json();
}

export async function analyzeArchitectureDiagram(mermaidCode: string): Promise<AnalyzeResponse> {
  const res = await fetch(`${API_BASE_URL}/api/v1/architecture/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mermaid_code: mermaidCode }),
  });
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Analysis failed with status ${res.status}: ${errorText}`);
  }
  return res.json();
}

export async function analyzeJsonTopology(jsonData: Record<string, unknown>): Promise<AnalyzeResponse> {
  const res = await fetch(`${API_BASE_URL}/api/v1/architecture/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ json_data: jsonData }),
  });
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`JSON Analysis failed with status ${res.status}: ${errorText}`);
  }
  return res.json();
}

export async function checkRAGHealth(): Promise<RAGHealthResponse> {
  const res = await fetch(`${API_BASE_URL}/api/rag/health`, {
    method: "GET",
    headers: { "Content-Type": "application/json" },
  });
  if (!res.ok) {
    throw new Error(`RAG health check failed with status: ${res.status}`);
  }
  return res.json();
}

export async function getRAGStats(): Promise<RAGStatsResponse> {
  const res = await fetch(`${API_BASE_URL}/api/rag/stats`, {
    method: "GET",
    headers: { "Content-Type": "application/json" },
  });
  if (!res.ok) {
    throw new Error(`RAG stats failed with status: ${res.status}`);
  }
  return res.json();
}

export async function queryRAGKnowledge(
  query: string,
  topK: number = 4,
  category?: string
): Promise<RAGQueryResponse> {
  const res = await fetch(`${API_BASE_URL}/api/rag/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, top_k: topK, category }),
  });
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`RAG query failed with status ${res.status}: ${errorText}`);
  }
  return res.json();
}

export async function retrieveFindingEvidence(
  ruleId: string,
  ruleTitle?: string,
  category?: string,
  description?: string,
  topK: number = 3
): Promise<RAGFindingResponse> {
  const res = await fetch(`${API_BASE_URL}/api/rag/analyze-finding`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      rule_id: ruleId,
      rule_title: ruleTitle,
      category,
      description,
      top_k: topK,
    }),
  });
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Finding evidence retrieval failed with status ${res.status}: ${errorText}`);
  }
  return res.json();
}
