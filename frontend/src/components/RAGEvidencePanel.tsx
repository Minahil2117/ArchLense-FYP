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
  X,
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

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [manualSearchResults, setManualSearchResults] = useState<RAGEvidenceItem[] | null>(null);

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
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs flex flex-col space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600 shrink-0">
            <BookOpen className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                Retrieved Architectural Knowledge & Evidence
              </h3>
              <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-semibold">
                Phase 4 Vector RAG
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              Grounded technical documentation from AWS, Azure, Google Cloud, OWASP, CNCF, Kubernetes, and Martin Fowler.
            </p>
          </div>
        </div>

        {selectedFinding && (
          <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200 text-xs">
            <span className="text-slate-600">Evidence for:</span>
            <span className="font-mono font-bold text-indigo-700">{selectedFinding.rule_id}</span>
            <span className="text-slate-900 font-medium truncate max-w-[160px]">{selectedFinding.title}</span>
            {onClearFinding && (
              <button
                type="button"
                onClick={onClearFinding}
                className="text-slate-500 hover:text-slate-900 ml-1 p-0.5 rounded hover:bg-slate-200 cursor-pointer"
                title="Clear finding focus"
                aria-label="Clear finding focus"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Semantic Search Bar & Category Filter */}
      <div className="space-y-2.5">
        <form onSubmit={handleManualSearch} className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" aria-hidden="true" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Query ChromaDB knowledge base (e.g., database per service, circuit breaker, mTLS)..."
              aria-label="Query ChromaDB knowledge base"
              className="w-full bg-white border border-slate-300 rounded-lg pl-9 pr-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition-colors"
            />
          </div>
          <button
            type="submit"
            disabled={isSearching || !searchQuery.trim()}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
          >
            {isSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
            <span>Semantic Search</span>
          </button>
          {manualSearchResults !== null && (
            <button
              type="button"
              onClick={clearManualSearch}
              className="px-3 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-medium transition-colors cursor-pointer"
            >
              Reset
            </button>
          )}
        </form>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-slate-600 font-medium flex items-center gap-1 mr-1">
            <Filter className="w-3 h-3" aria-hidden="true" /> Scope:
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
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors border cursor-pointer ${
                selectedCategory === cat.id
                  ? "bg-indigo-50 text-indigo-700 border-indigo-300 font-semibold"
                  : "bg-slate-50 text-slate-600 border-slate-200 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Quick Example Queries in Standalone Mode */}
        {standaloneMode && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] text-slate-600 font-medium mr-1">Quick Prompts:</span>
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
                className="text-[11px] text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-2.5 py-0.5 rounded-full transition-colors cursor-pointer"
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
          <Loader2 className="w-6 h-6 text-indigo-600 animate-spin" />
          <p className="text-xs text-slate-600">
            {selectedFinding && manualSearchResults === null
              ? `Retrieving ChromaDB evidence for ${selectedFinding.rule_id}...`
              : "Computing query embeddings and searching ChromaDB..."}
          </p>
        </div>
      )}

      {/* Error State */}
      {panelState === "error" && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3 text-rose-800 text-xs">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-600" aria-hidden="true" />
          <div className="flex-1">
            <p className="font-semibold">RAG Retrieval Error</p>
            <p className="text-rose-700 mt-0.5 font-mono text-[11px]">{effectiveError}</p>
          </div>
        </div>
      )}

      {/* Empty State */}
      {panelState === "empty" && (
        <div className="p-8 bg-slate-50/70 border border-dashed border-slate-300 rounded-xl text-center flex flex-col items-center space-y-2">
          <Bookmark className="w-8 h-8 text-slate-400" aria-hidden="true" />
          <h4 className="text-xs font-bold text-slate-800">{emptyMsg.title}</h4>
          <p className="text-[11px] text-slate-600 max-w-md">{emptyMsg.subtitle}</p>
        </div>
      )}

      {/* Evidence Cards List */}
      {panelState === "ready" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-600 px-1">
            <span>
              Retrieved <span className="font-bold text-slate-900">{activeItems.length}</span> relevant chunk(s) from ChromaDB
            </span>
            <span className="text-[11px] text-indigo-700 font-mono font-medium">Cosine Similarity Ranked</span>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {activeItems.map((item) => {
              const scorePct = formatSimilarityPercentage(item.similarity_score);
              const scoreColor = getScoreBadgeClass(scorePct);

              return (
                <div
                  key={item.chunk_id}
                  className="p-4 bg-slate-50/80 border border-slate-200 rounded-xl hover:border-slate-300 transition-colors flex flex-col space-y-2.5"
                >
                  {/* Top Bar */}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex-1 min-w-[200px]">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded border uppercase tracking-wider ${getOrgBadgeClass(
                            item.organization
                          )}`}
                        >
                          {item.organization}
                        </span>
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-white text-slate-700 border border-slate-200">
                          {item.category}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-white text-slate-600 border border-slate-200 font-mono">
                          Section: {item.section}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-900 leading-snug">{item.title}</h4>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full border ${scoreColor}`}
                        title={`Cosine Similarity: ${item.similarity_score} | Distance: ${item.distance}`}
                      >
                        {scorePct}% Match
                      </span>
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="text-xs text-slate-700 leading-relaxed bg-white p-3.5 rounded-lg border border-slate-200 font-sans whitespace-pre-line max-h-48 overflow-y-auto">
                    {item.content}
                  </div>

                  {/* Footer Source Attribution */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/80 text-[11px]">
                    <span className="text-slate-500 font-mono text-[10px]">
                      Chunk: {item.chunk_id} • Distance: {item.distance.toFixed(4)}
                    </span>
                    <a
                      href={item.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-indigo-600 hover:text-indigo-800 font-semibold flex items-center gap-1 transition-colors group"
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

      {/* Pipeline Separation Footer */}
      <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
        <div className="flex items-center gap-2">
          <Cpu className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
          <span>
            <strong className="text-slate-800">Pipeline Separation:</strong>{" "}
            <span className="text-emerald-700 font-medium">1. Deterministic Rules (Active)</span> →{" "}
            <span className="text-indigo-700 font-medium">2. ChromaDB Vector RAG (Active)</span> →{" "}
            <span className="text-slate-500">3. LangGraph AI Agents (Phase 5 Planned)</span>
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] text-slate-500 font-mono">
          <Bot className="w-3 h-3" aria-hidden="true" />
          <span>BAAI/bge-small-en-v1.5 (384-d)</span>
        </div>
      </div>
    </div>
  );
}
