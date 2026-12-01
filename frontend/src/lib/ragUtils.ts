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
  if (o.includes("aws")) return "bg-amber-500/10 text-amber-300 border-amber-500/30";
  if (o.includes("azure")) return "bg-blue-500/10 text-blue-300 border-blue-500/30";
  if (o.includes("google")) return "bg-emerald-500/10 text-emerald-300 border-emerald-500/30";
  if (o.includes("owasp")) return "bg-rose-500/10 text-rose-300 border-rose-500/30";
  if (o.includes("cncf") || o.includes("kubernetes")) return "bg-cyan-500/10 text-cyan-300 border-cyan-500/30";
  return "bg-indigo-500/10 text-indigo-300 border-indigo-500/30";
}

export function getScoreBadgeClass(scorePct: number): string {
  if (scorePct >= 75) return "text-emerald-300 bg-emerald-500/15 border-emerald-500/30";
  if (scorePct >= 50) return "text-indigo-300 bg-indigo-500/15 border-indigo-500/30";
  return "text-amber-300 bg-amber-500/15 border-amber-500/30";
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
