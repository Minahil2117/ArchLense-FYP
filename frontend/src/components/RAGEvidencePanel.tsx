"use client";

import React, { useState, useEffect } from "react";
import { Finding, RAGEvidenceItem } from "@/types/architecture";
import { retrieveFindingEvidence, queryRAGKnowledge } from "@/lib/api";
import {
  RAG_CATEGORIES,
  determineRAGPanelState,
  formatSimilarityPercentage,
  getOrgBadgeClass,
  getScoreBadgeClass,
  buildEmptyStateMessage,
  filterAndSortEvidence,
} from "@/lib/ragUtils";
import {
  BookOpen,
  Search,
  ExternalLink,
  AlertCircle,
  Loader2,
  Bookmark,
  Cpu,
  Bot,
  Filter,
} from "lucide-react";

interface RAGEvidencePanelProps {
  selectedFinding?: Finding | null;
  onClearFinding?: () => void;
  standaloneMode?: boolean;
}

export function RAGEvidencePanel({
  selectedFinding,
  onClearFinding,
  standaloneMode = false,
}: RAGEvidencePanelProps) {
  const [evidenceList, setEvidenceList] = useState<RAGEvidenceItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Manual search & category filter
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [manualSearchResults, setManualSearchResults] = useState<RAGEvidenceItem[] | null>(null);

  // Fetch evidence whenever a finding is selected
  useEffect(() => {
    if (!selectedFinding) {
      return;
    }

    let isCancelled = false;
    const currentFinding = selectedFinding;

    async function fetchEvidence() {
      setIsLoading(true);
      setError(null);
      setManualSearchResults(null);
      try {
        const res = await retrieveFindingEvidence(
          currentFinding.rule_id,
          currentFinding.title,
          currentFinding.category,
          currentFinding.description
        );
        if (!isCancelled) {
          setEvidenceList(res.evidence || []);
        }
      } catch (err: unknown) {
        if (!isCancelled) {
          const msg = err instanceof Error ? err.message : "Failed to retrieve evidence from RAG service.";
          setError(msg);
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    fetchEvidence();

    return () => {
      isCancelled = true;
    };
  }, [selectedFinding]);

  const executeSemanticSearch = async (queryText: string, categorySlug: string) => {
    if (!queryText.trim()) return;

    setIsSearching(true);
    setError(null);
    try {
      const catParam = categorySlug === "all" ? undefined : categorySlug;
      const res = await queryRAGKnowledge(queryText.trim(), 5, catParam);
      setManualSearchResults(res.results || []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Semantic search failed.";
      setError(msg);
    } finally {
      setIsSearching(false);
    }
  };

  const handleManualSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    await executeSemanticSearch(searchQuery, selectedCategory);
  };

  const clearManualSearch = () => {
    setSearchQuery("");
    setManualSearchResults(null);
    setError(null);
  };

  const effectiveFindingEvidence = selectedFinding ? evidenceList : [];
  const rawItems = manualSearchResults !== null ? manualSearchResults : effectiveFindingEvidence;
  const activeItems =
    manualSearchResults !== null
      ? filterAndSortEvidence(rawItems, "all")
      : filterAndSortEvidence(rawItems, selectedCategory);

  const effectiveError = selectedFinding || manualSearchResults !== null ? error : null;
  const panelState = determineRAGPanelState(isLoading || isSearching, effectiveError, activeItems);
  const emptyMsg = buildEmptyStateMessage(
    selectedFinding,
    manualSearchResults !== null ? searchQuery : undefined
  );

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shadow-inner">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white tracking-wide">
                Retrieved Architectural Knowledge & Evidence
              </h3>
              <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-semibold">
                Phase 4 Vector RAG
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Grounded technical documentation from AWS, Azure, Google Cloud, OWASP, CNCF, Kubernetes, and Martin Fowler.
            </p>
          </div>
        </div>

        {selectedFinding && (
          <div className="flex items-center gap-2 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800 text-xs">
            <span className="text-slate-400">Evidence for:</span>
            <span className="font-mono font-bold text-indigo-400">{selectedFinding.rule_id}</span>
            <span className="text-slate-200 truncate max-w-[160px]">{selectedFinding.title}</span>
            {onClearFinding && (
              <button
                onClick={onClearFinding}
                className="text-slate-400 hover:text-white ml-1 text-xs"
                title="Clear finding focus"
              >
                ✕
              </button>
            )}
          </div>
        )}
      </div>

      {/* Semantic Search Bar & Category Filter */}
      <div className="space-y-2.5">
        <form onSubmit={handleManualSearch} className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Query ChromaDB knowledge base (e.g., database per service, circuit breaker, mTLS)..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
            />
          </div>
          <button
            type="submit"
            disabled={isSearching || !searchQuery.trim()}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer"
          >
            {isSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
            <span>Semantic Search</span>
          </button>
          {manualSearchResults !== null && (
            <button
              type="button"
              onClick={clearManualSearch}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium transition-colors"
            >
              Reset
            </button>
          )}
        </form>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-slate-500 flex items-center gap-1 mr-1">
            <Filter className="w-3 h-3" /> Scope:
          </span>
          {RAG_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setSelectedCategory(cat.id);
                if (manualSearchResults !== null && searchQuery.trim()) {
                  executeSemanticSearch(searchQuery, cat.id);
                }
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors border ${
                selectedCategory === cat.id
                  ? "bg-indigo-600/20 text-indigo-300 border-indigo-500/40"
                  : "bg-slate-950/60 text-slate-400 border-slate-800 hover:text-slate-200"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Quick Example Queries in Standalone Mode */}
        {standaloneMode && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] text-slate-500 mr-1">Quick Prompts:</span>
            {[
              "Shared database anti-pattern",
              "Zero trust mTLS service security",
              "Queue-based load leveling",
              "OpenTelemetry distributed tracing",
            ].map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => {
                  setSearchQuery(prompt);
                  executeSemanticSearch(prompt, selectedCategory);
                }}
                className="text-[11px] text-indigo-300 bg-indigo-950/30 hover:bg-indigo-900/40 border border-indigo-500/20 px-2.5 py-0.5 rounded-full transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Loading State */}
      {panelState === "loading" && (
        <div className="p-8 text-center flex flex-col items-center justify-center space-y-2">
          <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
          <p className="text-xs text-slate-400">
            {selectedFinding && manualSearchResults === null
              ? `Retrieving ChromaDB evidence for ${selectedFinding.rule_id}...`
              : "Computing query embeddings and searching ChromaDB..."}
          </p>
        </div>
      )}

      {/* Error State */}
      {panelState === "error" && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-start gap-3 text-rose-300 text-xs">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-400" />
          <div className="flex-1">
            <p className="font-semibold">RAG Retrieval Error</p>
            <p className="text-rose-400/90 mt-0.5 font-mono text-[11px]">{effectiveError}</p>
          </div>
        </div>
      )}

      {/* Empty State */}
      {panelState === "empty" && (
        <div className="p-8 border border-dashed border-slate-800 rounded-xl text-center flex flex-col items-center space-y-2">
          <Bookmark className="w-8 h-8 text-slate-600" />
          <h4 className="text-xs font-bold text-slate-300">{emptyMsg.title}</h4>
          <p className="text-[11px] text-slate-500 max-w-md">{emptyMsg.subtitle}</p>
        </div>
      )}

      {/* Evidence Cards List */}
      {panelState === "ready" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400 px-1">
            <span>
              Retrieved <span className="font-semibold text-white">{activeItems.length}</span> relevant chunk(s) from ChromaDB
            </span>
            <span className="text-[11px] text-indigo-400 font-mono">Cosine Similarity Ranked</span>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {activeItems.map((item) => {
              const scorePct = formatSimilarityPercentage(item.similarity_score);
              const scoreColor = getScoreBadgeClass(scorePct);

              return (
                <div
                  key={item.chunk_id}
                  className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl hover:border-slate-700 transition-all flex flex-col space-y-2.5"
                >
                  {/* Top Bar: Title, Org, Similarity Score */}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex-1 min-w-[200px]">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded border uppercase tracking-wider ${getOrgBadgeClass(
                            item.organization
                          )}`}
                        >
                          {item.organization}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                          {item.category}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800/80 text-slate-400 border border-slate-700/60 font-mono">
                          Section: {item.section}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-white leading-snug">{item.title}</h4>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-full border ${scoreColor}`}
                        title={`Cosine Similarity: ${item.similarity_score} | Distance: ${item.distance}`}
                      >
                        {scorePct}% Match
                      </span>
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="text-xs text-slate-300/90 leading-relaxed bg-slate-900/60 p-3 rounded-lg border border-slate-800/80 font-sans whitespace-pre-line max-h-48 overflow-y-auto">
                    {item.content}
                  </div>

                  {/* Footer Source Attribution */}
                  <div className="flex items-center justify-between pt-1 border-t border-slate-800/50 text-[11px]">
                    <span className="text-slate-500 font-mono text-[10px]">
                      Chunk: {item.chunk_id} • Distance: {item.distance.toFixed(4)}
                    </span>
                    <a
                      href={item.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-indigo-400 hover:text-indigo-300 font-medium flex items-center gap-1 transition-colors group"
                    >
                      <span>Official Source Reference</span>
                      <ExternalLink className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Three-Layer Transparency Footer */}
      <div className="p-3 bg-slate-950/60 border border-slate-800/80 rounded-xl flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <div className="flex items-center gap-2">
          <Cpu className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
          <span>
            <strong className="text-slate-300">Pipeline Separation:</strong>{" "}
            <span className="text-emerald-400">1. Deterministic Rules (Active)</span> →{" "}
            <span className="text-indigo-400">2. ChromaDB Vector RAG (Active)</span> →{" "}
            <span className="text-slate-500">3. LangGraph AI Agents (Phase 5 Planned)</span>
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] text-slate-500 font-mono">
          <Bot className="w-3 h-3" />
          <span>BAAI/bge-small-en-v1.5 (384-d)</span>
        </div>
      </div>
    </div>
  );
}
