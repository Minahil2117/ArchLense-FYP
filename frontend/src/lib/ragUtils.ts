import { Finding, RAGEvidenceItem } from "@/types/architecture";

export type RAGPanelState = "loading" | "error" | "empty" | "ready";

export const RAG_CATEGORIES = [
  { id: "all", label: "All Categories" },
  { id: "microservices", label: "Microservices" },
  { id: "security", label: "Security" },
  { id: "scalability", label: "Scalability" },
  { id: "cost_and_maintenance", label: "Cost & Maintenance" },
] as const;

export function determineRAGPanelState(
  isLoading: boolean,
  error: string | null,
  items: RAGEvidenceItem[]
): RAGPanelState {
  if (isLoading) return "loading";
  if (error) return "error";
  if (!items || items.length === 0) return "empty";
  return "ready";
}

export function formatSimilarityPercentage(score: number): number {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(score) ? score : 0));
  return Math.round(clamped * 100);
}

export function getOrgBadgeClass(org: string): string {
  const o = org.toLowerCase();
  if (o.includes("aws")) return "bg-amber-50 text-amber-800 border-amber-200";
  if (o.includes("azure")) return "bg-blue-50 text-blue-800 border-blue-200";
  if (o.includes("google")) return "bg-emerald-50 text-emerald-800 border-emerald-200";
  if (o.includes("owasp")) return "bg-rose-50 text-rose-800 border-rose-200";
  if (o.includes("cncf") || o.includes("kubernetes")) return "bg-cyan-50 text-cyan-800 border-cyan-200";
  return "bg-indigo-50 text-indigo-700 border-indigo-200";
}

export function getScoreBadgeClass(scorePct: number): string {
  if (scorePct >= 75) return "text-emerald-800 bg-emerald-50 border-emerald-200";
  if (scorePct >= 50) return "text-indigo-700 bg-indigo-50 border-indigo-200";
  return "text-amber-800 bg-amber-50 border-amber-200";
}

export function buildEmptyStateMessage(selectedFinding?: Finding | null, searchQuery?: string): {
  title: string;
  subtitle: string;
} {
  if (searchQuery && searchQuery.trim().length > 0) {
    return {
      title: `No architecture guidelines matched "${searchQuery.trim()}"`,
      subtitle: "Try broadening your query terms or switching the category filter to All Categories.",
    };
  }
  if (selectedFinding) {
    return {
      title: `No RAG guidelines met the similarity threshold for ${selectedFinding.rule_id}`,
      subtitle: "Click another deterministic finding or run a manual semantic search above.",
    };
  }
  return {
    title: "Select a deterministic finding or search the knowledge base",
    subtitle:
      "Click any finding in the panel to retrieve grounded documentation from AWS, Azure, Google Cloud, OWASP, CNCF, and Martin Fowler.",
  };
}

export function filterAndSortEvidence(
  items: RAGEvidenceItem[],
  category: string = "all"
): RAGEvidenceItem[] {
  const filtered =
    category === "all"
      ? items
      : items.filter((item) => item.category.toLowerCase() === category.toLowerCase());

  return [...filtered].sort((a, b) => b.similarity_score - a.similarity_score);
}
