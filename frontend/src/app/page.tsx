"use client";

import React, { useState, useEffect } from "react";
import { Sidebar, NAV_ITEMS } from "@/components/Sidebar";
import { ArchLensLogo } from "@/components/ArchLensLogo";
import { MermaidViewer } from "@/components/MermaidViewer";
import { ArchitectureGraphViewer } from "@/components/flow/ArchitectureGraphViewer";
import { GraphMetrics } from "@/components/GraphMetrics";
import { FindingsPanel } from "@/components/FindingsPanel";
import { RAGEvidencePanel } from "@/components/RAGEvidencePanel";
import {
  analyzeArchitectureDiagram,
  parseArchitectureDiagram,
  analyzeJsonTopology,
  parseJsonTopology,
  checkBackendHealth,
  checkRAGHealth,
} from "@/lib/api";
import { AnalyzeResponse, Finding, ArchitectureGraph, RAGHealthResponse } from "@/types/architecture";
import { BENCHMARK_CASES, BenchmarkCase } from "@/lib/benchmarkCases";
import {
  Play,
  RotateCcw,
  Sparkles,
  AlertCircle,
  AlertTriangle,
  FileCode,
  Layers,
  Activity,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Server,
  Database,
  Search,
  Filter,
  Repeat,
  BookOpen,
  Braces,
  Loader2,
  ArrowRight,
} from "lucide-react";

interface SessionAuditEntry {
  id: string;
  label: string;
  format: "mermaid" | "json";
  timestamp: string;
  nodeCount: number;
  edgeCount: number;
  findingCount: number;
  cycleCount: number;
  rawInput: string;
}

export default function HomePage() {
  const [currentTab, setCurrentTab] = useState<string>("dashboard");
  const [mermaidCode, setMermaidCode] = useState<string>(BENCHMARK_CASES[1]?.mermaid || "");
  const [selectedCaseId, setSelectedCaseId] = useState<string>("ARCH-002");
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisResult, setAnalysisResult] = useState<AnalyzeResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [backendOnline, setBackendOnline] = useState<boolean>(false);
  const [activeResultsSubTab, setActiveResultsSubTab] = useState<
    "findings" | "graph_table" | "rules_metadata"
  >("findings");
  const [selectedFinding, setSelectedFinding] = useState<Finding | null>(null);
  const [highlightedNodes, setHighlightedNodes] = useState<string[]>([]);
  const [parsedGraph, setParsedGraph] = useState<ArchitectureGraph | null>(null);
  const [previewMode, setPreviewMode] = useState<"flow" | "mermaid">("flow");
  const [inputMode, setInputMode] = useState<"mermaid" | "json">("mermaid");
  const [jsonCode, setJsonCode] = useState<string>(
    JSON.stringify(
      {
        architecture_id: "JSON-DEMO-01",
        services: [
          { id: "gw", name: "API Gateway", type: "gateway" },
          { id: "order_svc", name: "Order Service", type: "service" },
          { id: "payment_svc", name: "Payment Service", type: "service" },
          { id: "shared_db", name: "Shared Postgres DB", type: "database" },
        ],
        dependencies: [
          { source: "gw", target: "order_svc", type: "sync", protocol: "HTTP" },
          { source: "gw", target: "payment_svc", type: "sync", protocol: "HTTP" },
          { source: "order_svc", target: "shared_db", type: "database" },
          { source: "payment_svc", target: "shared_db", type: "database" },
        ],
      },
      null,
      2
    )
  );
  const [ragHealth, setRagHealth] = useState<RAGHealthResponse | null>(null);
  const [sessionAudits, setSessionAudits] = useState<SessionAuditEntry[]>([]);

  // Automatically parse Mermaid or JSON input to keep interactive React Flow graph fresh
  useEffect(() => {
    let isCancelled = false;

    const timer = setTimeout(async () => {
      if (inputMode === "mermaid") {
        if (!mermaidCode.trim()) {
          if (!isCancelled) setParsedGraph(null);
          return;
        }
        try {
          const res = await parseArchitectureDiagram(mermaidCode);
          if (res.success && !isCancelled) {
            setParsedGraph(res.graph);
          }
        } catch {
          // Silently ignore incomplete syntax while user is typing
        }
      } else {
        if (!jsonCode.trim()) {
          if (!isCancelled) setParsedGraph(null);
          return;
        }
        try {
          const parsedObj = JSON.parse(jsonCode) as Record<string, unknown>;
          const res = await parseJsonTopology(parsedObj);
          if (res.success && !isCancelled) {
            setParsedGraph(res.graph);
          }
        } catch {
          // Silently ignore incomplete JSON while typing
        }
      }
    }, 350);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [mermaidCode, jsonCode, inputMode]);

  // Dashboard Filters
  const [domainFilter, setDomainFilter] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Check backend health & RAG knowledge base status
  useEffect(() => {
    async function checkHealth() {
      try {
        await checkBackendHealth();
        setBackendOnline(true);
        try {
          const ragStatus = await checkRAGHealth();
          setRagHealth(ragStatus);
        } catch {
          // Ignore if RAG health temporarily fails
        }
      } catch {
        setBackendOnline(false);
      }
    }
    checkHealth();
    const interval = setInterval(checkHealth, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleLoadCase = (benchmark: BenchmarkCase, runAnalysisImmediately = false) => {
    setInputMode("mermaid");
    setSelectedCaseId(benchmark.case_id);
    setMermaidCode(benchmark.mermaid);
    setAnalysisResult(null);
    setSelectedFinding(null);
    setHighlightedNodes([]);
    setErrorMessage(null);
    setCurrentTab("editor");

    if (runAnalysisImmediately) {
      setTimeout(() => {
        executeAnalysis(benchmark.mermaid, "mermaid", `${benchmark.case_id}: ${benchmark.name}`);
      }, 100);
    }
  };

  const executeAnalysis = async (
    rawInput: string,
    mode: "mermaid" | "json" = inputMode,
    auditLabel?: string
  ) => {
    if (!rawInput.trim()) {
      setErrorMessage(
        mode === "mermaid" ? "Mermaid diagram syntax is empty." : "JSON topology payload is empty."
      );
      return;
    }

    setIsAnalyzing(true);
    setErrorMessage(null);
    setSelectedFinding(null);
    setHighlightedNodes([]);

    try {
      let result: AnalyzeResponse;
      if (mode === "mermaid") {
        result = await analyzeArchitectureDiagram(rawInput);
      } else {
        const jsonObj = JSON.parse(rawInput) as Record<string, unknown>;
        result = await analyzeJsonTopology(jsonObj);
      }
      if (result.success) {
        setAnalysisResult(result);
        setParsedGraph(result.graph);
        if (result.findings.length > 0) {
          setSelectedFinding(result.findings[0]);
          setHighlightedNodes(result.findings[0].affected_nodes);
        }

        const resolvedLabel =
          auditLabel ||
          (mode === "mermaid"
            ? selectedCaseId
              ? `Studio (${selectedCaseId})`
              : "Custom Mermaid Architecture"
            : result.graph.architecture_id || "Custom JSON Topology");

        setSessionAudits((prev) => [
          {
            id: `${Date.now()}`,
            label: resolvedLabel,
            format: mode,
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
            nodeCount: result.statistics.total_nodes,
            edgeCount: result.statistics.total_edges,
            findingCount: result.findings.length,
            cycleCount: result.statistics.cycle_count,
            rawInput,
          },
          ...prev.slice(0, 9),
        ]);
      } else {
        setErrorMessage(result.error || "Failed to analyze architecture.");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMessage(msg);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const filteredCases = BENCHMARK_CASES.filter((c) => {
    const matchesDomain =
      domainFilter === "All" || c.domain.toLowerCase() === domainFilter.toLowerCase();
    const matchesSearch =
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.case_id.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesDomain && matchesSearch;
  });

  const domains = ["All", "E-commerce", "Banking", "Food Delivery", "Streaming", "Healthcare", "Social Media"];
  const featuredCases = [BENCHMARK_CASES[1], BENCHMARK_CASES[0], BENCHMARK_CASES[5]].filter(Boolean);

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-slate-900 font-sans">
      {/* Desktop Sidebar Navigation */}
      <Sidebar currentTab={currentTab} onSelectTab={setCurrentTab} backendOnline={backendOnline} />

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Top Application Header */}
        <header className="border-b border-slate-200 bg-white/95 backdrop-blur-md sticky top-0 z-20">
          <div className="h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <ArchLensLogo className="w-8 h-8 lg:hidden shrink-0 rounded-lg" />
              <div className="flex items-center gap-2.5 min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight truncate">
                  {currentTab === "dashboard" && "Architecture Review Dashboard"}
                  {currentTab === "editor" && "Architecture Studio & Auditor"}
                  {currentTab === "rag_knowledge" && "RAG Knowledge Base & Retrieval"}
                  {currentTab === "history" && "Audit Session History"}
                </h2>
                <span className="hidden md:inline text-slate-300">/</span>
                <span className="hidden md:inline text-xs font-medium text-slate-500">
                  Cloud-Native Microservices
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div
                className={`flex items-center gap-2 text-xs px-3 py-1.5 rounded-full border font-medium ${
                  backendOnline
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : "bg-rose-50 border-rose-200 text-rose-800"
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    backendOnline ? "bg-emerald-600" : "bg-rose-600 animate-pulse"
                  }`}
                />
                <span className="font-mono text-[11px] hidden sm:inline">
                  {backendOnline ? "FastAPI: Port 8000 (Online)" : "FastAPI: Offline"}
                </span>
                <span className="font-mono text-[11px] sm:hidden">
                  {backendOnline ? "API Online" : "API Offline"}
                </span>
              </div>

              {currentTab !== "editor" && (
                <button
                  type="button"
                  onClick={() => setCurrentTab("editor")}
                  className="flex items-center gap-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 px-3.5 py-2 rounded-lg shadow-2xs transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <span>Open Studio</span>
                </button>
              )}
            </div>
          </div>

          {/* Tablet / Mobile Navigation Strip */}
          <nav
            aria-label="Mobile Workspaces"
            className="lg:hidden px-4 sm:px-6 pb-2.5 flex items-center gap-1.5 overflow-x-auto"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => setCurrentTab(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs whitespace-nowrap transition-colors border cursor-pointer ${
                    isActive
                      ? "bg-indigo-50 text-indigo-700 border-indigo-200 font-semibold"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </header>

        {/* ========================================================= */}
        {/* TAB 1: DASHBOARD OVERVIEW */}
        {/* ========================================================= */}
        {currentTab === "dashboard" && (
          <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
            {/* Clean Enterprise Overview Banner */}
            <section className="bg-white border border-slate-200 rounded-xl p-6 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="space-y-1.5 max-w-2xl">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 rounded-full">
                  ArchLens v0.4.0 • Phases 1–4 Active
                </span>
                <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                  Microservices Architecture Review & Evidence Platform
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Submit Mermaid diagrams or structured JSON topologies to inspect dependency graphs interactively, evaluate 10 deterministic architectural rules (AP-01 to AP-12), and ground findings with ChromaDB RAG documentation.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setCurrentTab("editor")}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 px-4 py-2.5 rounded-lg shadow-2xs transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <span>Open Architecture Studio</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentTab("rag_knowledge")}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 px-4 py-2.5 rounded-lg transition-colors cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
                  <span>Explore Knowledge Base</span>
                </button>
              </div>
            </section>

            {/* KPI Metric Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-2xs">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Benchmark Corpus
                  </span>
                  <span className="w-7 h-7 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600">
                    <Layers className="w-4 h-4" aria-hidden="true" />
                  </span>
                </div>
                <div className="text-2xl font-bold text-slate-900 tracking-tight">
                  {BENCHMARK_CASES.length} Case Studies
                </div>
                <p className="text-xs text-slate-600 mt-1">Across 6 cloud-native domains</p>
              </div>

              <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-2xs">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Deterministic Engine
                  </span>
                  <span className="w-7 h-7 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
                    <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                  </span>
                </div>
                <div className="text-2xl font-bold text-slate-900 tracking-tight">10 Rules Active</div>
                <p className="text-xs text-slate-600 mt-1">Coupling, Shared DB, Cycles, SPOF</p>
              </div>

              <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-2xs">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Graph Topology Model
                  </span>
                  <span className="w-7 h-7 rounded-lg bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-600">
                    <Repeat className="w-4 h-4" aria-hidden="true" />
                  </span>
                </div>
                <div className="text-2xl font-bold text-slate-900 tracking-tight">Directed Cycles</div>
                <p className="text-xs text-slate-600 mt-1">Preserves cyclic NetworkX graphs</p>
              </div>

              <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-2xs">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    RAG Knowledge Store
                  </span>
                  <span className="w-7 h-7 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                    <BookOpen className="w-4 h-4" aria-hidden="true" />
                  </span>
                </div>
                <div className="text-2xl font-bold text-slate-900 tracking-tight">
                  {ragHealth ? `${ragHealth.total_chunks} Chunks` : "ChromaDB Ready"}
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  {ragHealth
                    ? `${ragHealth.total_documents} curated docs (${ragHealth.embedding_dimension}-d)`
                    : "AWS, Azure, GCP, OWASP, CNCF"}
                </p>
              </div>
            </div>

            {/* Benchmark Cases Explorer */}
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 shadow-2xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                    Architectural Benchmark Suite ({BENCHMARK_CASES.length} Cases)
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Select any benchmark architecture to load it into the Studio, inspect its graph, and run deterministic analysis.
                  </p>
                </div>

                {/* Search Input */}
                <div className="relative w-full sm:w-72">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" aria-hidden="true" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search benchmark cases..."
                    aria-label="Search benchmark cases"
                    className="w-full bg-white border border-slate-300 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
                  />
                </div>
              </div>

              {/* Domain Filter Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <Filter className="w-3.5 h-3.5 text-slate-500 mr-1 shrink-0" aria-hidden="true" />
                {domains.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDomainFilter(d)}
                    className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors border cursor-pointer ${
                      domainFilter.toLowerCase() === d.toLowerCase()
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-2xs"
                        : "bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>

              {/* Benchmark Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredCases.map((c) => (
                  <div
                    key={c.case_id}
                    className="p-4 bg-slate-50/60 border border-slate-200 hover:border-indigo-300 hover:bg-white rounded-xl transition-all flex flex-col justify-between group"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2.5">
                        <span className="text-[11px] font-mono text-indigo-700 font-semibold bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
                          {c.case_id}
                        </span>
                        <span className="text-[11px] font-medium text-slate-600 bg-white border border-slate-200 px-2 py-0.5 rounded">
                          {c.domain}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-900 group-hover:text-indigo-700 transition-colors mb-1.5">
                        {c.name}
                      </h4>
                      <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed mb-4">
                        {c.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-slate-200/80">
                      <span className="text-[11px]">
                        {c.expected_count > 0 ? (
                          <span className="inline-flex items-center gap-1 text-amber-800 font-semibold">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                            <span>Seeded Concerns</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-800 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                            <span>Clean Baseline</span>
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleLoadCase(c, true)}
                        className="flex items-center gap-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 px-3 py-1.5 rounded-lg transition-colors shadow-2xs cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                        <span>Run Audit</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Featured Benchmark Quick-Starts Table */}
            <section className="bg-white border border-slate-200 rounded-xl p-6 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                  Featured Benchmark Reference Audits
                </h3>
                <span className="text-xs text-slate-500">Click Inspect to execute live backend analysis</span>
              </div>

              <div
                tabIndex={0}
                role="region"
                aria-label="Featured benchmark reference audits"
                className="overflow-x-auto rounded-lg border border-slate-200"
              >
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] tracking-wider border-b border-slate-200">
                    <tr>
                      <th scope="col" className="py-2.5 px-4 font-semibold">Case Study</th>
                      <th scope="col" className="py-2.5 px-4 font-semibold">Domain</th>
                      <th scope="col" className="py-2.5 px-4 font-semibold">Focus Pattern</th>
                      <th scope="col" className="py-2.5 px-4 font-semibold">Expected Baseline</th>
                      <th scope="col" className="py-2.5 px-4 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs">
                    {featuredCases.map((fc) => (
                      <tr key={fc.case_id} className="hover:bg-slate-50/90 transition-colors">
                        <td className="py-3 px-4 font-semibold text-slate-900">
                          {fc.case_id}: {fc.name}
                        </td>
                        <td className="py-3 px-4 text-slate-600">{fc.domain}</td>
                        <td className="py-3 px-4 text-slate-600 max-w-xs truncate">{fc.description}</td>
                        <td className="py-3 px-4">
                          {fc.expected_count > 0 ? (
                            <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded text-[10px] font-semibold">
                              <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                              SEEDED FINDINGS ({fc.expected_count})
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded text-[10px] font-semibold">
                              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                              CLEAN BASELINE
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleLoadCase(fc, true)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                          >
                            <span>Inspect</span>
                            <ArrowRight className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: ARCHITECTURE STUDIO */}
        {/* ========================================================= */}
        {currentTab === "editor" && (
          <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
            {/* Studio Action & Selector Header */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-2xs">
              <div className="flex flex-wrap items-center gap-3 min-w-0">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <Sparkles className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                  Load Scenario:
                </span>
                <select
                  value={selectedCaseId}
                  aria-label="Load architecture benchmark scenario"
                  onChange={(e) => {
                    const c = BENCHMARK_CASES.find((item) => item.case_id === e.target.value);
                    if (c) handleLoadCase(c, false);
                  }}
                  className="bg-white border border-slate-300 rounded-lg text-xs text-slate-900 px-3 py-1.5 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 max-w-xs sm:max-w-sm truncate"
                >
                  {BENCHMARK_CASES.map((c) => (
                    <option key={c.case_id} value={c.case_id}>
                      {c.case_id}: {c.name} ({c.domain})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Input Mode Switcher */}
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200 mr-1">
                  <button
                    type="button"
                    onClick={() => setInputMode("mermaid")}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors flex items-center gap-1.5 cursor-pointer ${
                      inputMode === "mermaid"
                        ? "bg-white text-indigo-700 shadow-2xs border border-slate-200"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <FileCode className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Mermaid</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInputMode("json");
                      setPreviewMode("flow");
                    }}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors flex items-center gap-1.5 cursor-pointer ${
                      inputMode === "json"
                        ? "bg-white text-indigo-700 shadow-2xs border border-slate-200"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Braces className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>JSON Topology</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (inputMode === "mermaid") setMermaidCode("");
                    else setJsonCode("");
                    setAnalysisResult(null);
                    setParsedGraph(null);
                    setSelectedFinding(null);
                    setHighlightedNodes([]);
                    setErrorMessage(null);
                  }}
                  className="flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-300 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Clear</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    executeAnalysis(inputMode === "mermaid" ? mermaidCode : jsonCode, inputMode)
                  }
                  disabled={isAnalyzing}
                  className="flex items-center gap-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 px-4 py-1.5 rounded-lg shadow-2xs disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {isAnalyzing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  )}
                  <span>{isAnalyzing ? "Analyzing Graph..." : "Analyze Architecture"}</span>
                </button>
              </div>
            </div>

            {/* Error Banner */}
            {errorMessage && (
              <div
                role="alert"
                className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3 text-rose-900 text-xs"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" aria-hidden="true" />
                <div>
                  <p className="font-bold">Analysis Failed</p>
                  <p className="text-rose-800 font-mono text-[11px] mt-0.5">{errorMessage}</p>
                </div>
              </div>
            )}

            {/* Split Workspace: Editor Left, Interactive Canvas Right */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Mermaid or JSON Code Editor */}
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col shadow-2xs">
                <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {inputMode === "mermaid" ? (
                      <FileCode className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                    ) : (
                      <Braces className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                    )}
                    <span className="text-xs font-bold text-slate-900">
                      {inputMode === "mermaid" ? "Mermaid Syntax Editor" : "JSON Topology Editor"}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500 font-mono">
                    {inputMode === "mermaid" ? "flowchart LR / TD" : "nodes & edges"}
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col gap-2.5">
                  <textarea
                    aria-label={inputMode === "mermaid" ? "Mermaid diagram syntax input" : "JSON topology input"}
                    value={inputMode === "mermaid" ? mermaidCode : jsonCode}
                    onChange={(e) =>
                      inputMode === "mermaid"
                        ? setMermaidCode(e.target.value)
                        : setJsonCode(e.target.value)
                    }
                    placeholder={
                      inputMode === "mermaid"
                        ? "Enter Mermaid diagram syntax..."
                        : "Enter structured JSON topology..."
                    }
                    rows={16}
                    className="w-full flex-1 min-h-[430px] bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs font-mono text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 resize-none leading-relaxed"
                  />
                  {parsedGraph && parsedGraph.parse_warnings.length > 0 && (
                    <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 flex items-center gap-2">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
                      <span>{parsedGraph.parse_warnings.length} parser warning(s) detected in input.</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Visual Diagram Preview */}
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col shadow-2xs">
                <div className="px-4 py-2 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                    <span className="text-xs font-bold text-slate-900">Architecture Visualization</span>
                  </div>

                  {/* View Mode Toggle: Interactive Flow vs Mermaid SVG */}
                  <div className="flex items-center gap-1 bg-slate-200/70 p-0.5 rounded-lg border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setPreviewMode("flow")}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors flex items-center gap-1 cursor-pointer ${
                        previewMode === "flow"
                          ? "bg-white text-indigo-700 shadow-2xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <Layers className="w-3 h-3" aria-hidden="true" />
                      <span>Interactive Flow</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode("mermaid")}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors flex items-center gap-1 cursor-pointer ${
                        previewMode === "mermaid"
                          ? "bg-white text-indigo-700 shadow-2xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <FileCode className="w-3 h-3" aria-hidden="true" />
                      <span>Mermaid SVG</span>
                    </button>
                  </div>
                </div>
                <div className="p-3 flex-1 flex flex-col min-h-[500px]">
                  {previewMode === "flow" ? (
                    <ArchitectureGraphViewer
                      graph={analysisResult?.graph || parsedGraph}
                      highlightedNodeIds={highlightedNodes}
                      selectedFinding={selectedFinding}
                      findings={analysisResult?.findings || []}
                      onClearHighlight={() => {
                        setSelectedFinding(null);
                        setHighlightedNodes([]);
                      }}
                      onSelectNode={(nodeId) => {
                        setHighlightedNodes([nodeId]);
                      }}
                    />
                  ) : (
                    <MermaidViewer code={mermaidCode} highlightedNodes={highlightedNodes} />
                  )}
                </div>
              </div>
            </div>

            {/* Loading Analysis Banner */}
            {isAnalyzing && (
              <div className="p-6 bg-white border border-indigo-200 rounded-xl flex items-center justify-center gap-3 text-xs text-slate-700 shadow-2xs">
                <Loader2 className="w-5 h-5 text-indigo-600 animate-spin" aria-hidden="true" />
                <span className="font-medium">
                  Evaluating NetworkX graph topology and running deterministic architecture rules (AP-01 to AP-12)...
                </span>
              </div>
            )}

            {/* Empty Prompt Before First Run */}
            {!analysisResult && !isAnalyzing && !errorMessage && (
              <div className="p-6 bg-white border border-dashed border-slate-300 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600 shrink-0">
                    <Activity className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Ready for Architectural Analysis</h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Click <strong>Analyze Architecture</strong> above to execute the NetworkX engine, inspect findings, and retrieve grounded RAG guidance.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    executeAnalysis(inputMode === "mermaid" ? mermaidCode : jsonCode, inputMode)
                  }
                  className="shrink-0 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 px-4 py-2 rounded-lg transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <span>Run Analysis Now</span>
                </button>
              </div>
            )}

            {/* Results Section */}
            {analysisResult && (
              <div className="space-y-6 pt-6 border-t border-slate-200">
                {/* Result Summary Banner */}
                <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-white border border-slate-200 rounded-xl shadow-2xs">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-2">
                      <Activity className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                      Topological Analysis Results
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">{analysisResult.summary}</p>
                  </div>

                  <div>
                    {analysisResult.findings.length > 0 ? (
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-800 border border-rose-200 inline-flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 text-rose-600" aria-hidden="true" />
                        {analysisResult.findings.length} Architectural Concern(s) Found
                      </span>
                    ) : (
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                        All 10 Rules Passed (0 Violations)
                      </span>
                    )}
                  </div>
                </div>

                {/* Graph Metrics */}
                <GraphMetrics statistics={analysisResult.statistics} />

                {/* Sub-tabs for Results View */}
                <div className="border-b border-slate-200 flex flex-wrap gap-6">
                  <button
                    type="button"
                    onClick={() => setActiveResultsSubTab("findings")}
                    className={`pb-2.5 text-xs font-semibold transition-colors border-b-2 cursor-pointer ${
                      activeResultsSubTab === "findings"
                        ? "border-indigo-600 text-indigo-700"
                        : "border-transparent text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Architectural Findings ({analysisResult.findings.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveResultsSubTab("graph_table")}
                    className={`pb-2.5 text-xs font-semibold transition-colors border-b-2 cursor-pointer ${
                      activeResultsSubTab === "graph_table"
                        ? "border-indigo-600 text-indigo-700"
                        : "border-transparent text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Extracted Topology Table ({analysisResult.graph.nodes.length} Nodes,{" "}
                    {analysisResult.graph.edges.length} Edges)
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveResultsSubTab("rules_metadata")}
                    className={`pb-2.5 text-xs font-semibold transition-colors border-b-2 cursor-pointer ${
                      activeResultsSubTab === "rules_metadata"
                        ? "border-indigo-600 text-indigo-700"
                        : "border-transparent text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Rule Engine Diagnostics ({analysisResult.rule_metadata?.length || 10} Rules Executed)
                  </button>
                </div>

                {/* Sub-tab 1: Findings + Phase 4 RAG Evidence */}
                {activeResultsSubTab === "findings" && (
                  <div className="space-y-6">
                    <FindingsPanel
                      findings={analysisResult.findings}
                      selectedFindingId={selectedFinding?.finding_id}
                      onSelectFinding={(f) => {
                        setSelectedFinding(f);
                        setHighlightedNodes(f ? f.affected_nodes : []);
                      }}
                      onSelectNode={(nodeId) => {
                        setHighlightedNodes([nodeId]);
                      }}
                    />

                    <RAGEvidencePanel
                      selectedFinding={selectedFinding}
                      onClearFinding={() => {
                        setSelectedFinding(null);
                        setHighlightedNodes([]);
                      }}
                    />
                  </div>
                )}

                {/* Sub-tab 2: Extracted Topology Table */}
                {activeResultsSubTab === "graph_table" && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Nodes Table */}
                    <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
                      <h4 className="text-xs font-bold text-slate-900 mb-3 flex items-center gap-2">
                        <Server className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
                        Extracted Nodes ({analysisResult.graph.nodes.length})
                      </h4>
                      <div
                        tabIndex={0}
                        role="region"
                        aria-label="Extracted architecture nodes table"
                        className="max-h-72 overflow-y-auto rounded-lg border border-slate-200"
                      >
                        <table className="w-full text-left text-xs border-collapse">
                          <thead className="text-[10px] uppercase text-slate-600 bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
                            <tr>
                              <th scope="col" className="p-2.5 font-semibold">ID</th>
                              <th scope="col" className="p-2.5 font-semibold">Label</th>
                              <th scope="col" className="p-2.5 font-semibold">Type</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 font-mono text-[11px]">
                            {analysisResult.graph.nodes.map((n) => (
                              <tr key={n.id} className="hover:bg-slate-50">
                                <td className="p-2.5 text-indigo-700 font-semibold">{n.id}</td>
                                <td className="p-2.5 text-slate-800 font-sans">{n.label}</td>
                                <td className="p-2.5">
                                  <span className="text-[10px] bg-slate-100 text-slate-700 border border-slate-200 px-1.5 py-0.5 rounded">
                                    {n.type}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Edges Table */}
                    <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
                      <h4 className="text-xs font-bold text-slate-900 mb-3 flex items-center gap-2">
                        <Database className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                        Extracted Directed Edges ({analysisResult.graph.edges.length})
                      </h4>
                      <div
                        tabIndex={0}
                        role="region"
                        aria-label="Extracted directed edges table"
                        className="max-h-72 overflow-y-auto rounded-lg border border-slate-200"
                      >
                        <table className="w-full text-left text-xs border-collapse">
                          <thead className="text-[10px] uppercase text-slate-600 bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
                            <tr>
                              <th scope="col" className="p-2.5 font-semibold">Source</th>
                              <th scope="col" className="p-2.5 font-semibold">Target</th>
                              <th scope="col" className="p-2.5 font-semibold">Mode</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 font-mono text-[11px]">
                            {analysisResult.graph.edges.map((e, idx) => (
                              <tr key={idx} className="hover:bg-slate-50">
                                <td className="p-2.5 text-indigo-700 font-semibold">{e.source}</td>
                                <td className="p-2.5 text-emerald-700 font-semibold">{e.target}</td>
                                <td className="p-2.5 text-[10px] text-slate-600">{e.communication}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* Sub-tab 3: Rule Engine Diagnostics */}
                {activeResultsSubTab === "rules_metadata" && (
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-2xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                      <div>
                        <h4 className="text-xs font-bold text-slate-900 flex items-center gap-2">
                          <Activity className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                          Deterministic Rule Engine Diagnostics & Telemetry
                        </h4>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          Measured per-rule execution latency, category mapping, and findings count across the normalized graph.
                        </p>
                      </div>
                      <div className="text-[11px] font-mono text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded font-semibold">
                        Total Rules: {analysisResult.rule_metadata?.length || 10} • Engine Status: OK
                      </div>
                    </div>

                    <div
                      tabIndex={0}
                      role="region"
                      aria-label="Rule engine diagnostics table"
                      className="overflow-x-auto rounded-lg border border-slate-200"
                    >
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] tracking-wider border-b border-slate-200">
                          <tr>
                            <th scope="col" className="py-2.5 px-3 font-semibold">Rule ID</th>
                            <th scope="col" className="py-2.5 px-3 font-semibold">Rule Name</th>
                            <th scope="col" className="py-2.5 px-3 font-semibold">Category</th>
                            <th scope="col" className="py-2.5 px-3 font-semibold">Status</th>
                            <th scope="col" className="py-2.5 px-3 font-semibold">Latency</th>
                            <th scope="col" className="py-2.5 px-3 font-semibold text-right">Findings</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 font-mono text-[11px]">
                          {(analysisResult.rule_metadata || []).map((rm) => (
                            <tr key={rm.rule_id} className="hover:bg-slate-50 transition-colors">
                              <td className="py-2.5 px-3 font-bold text-indigo-700">{rm.rule_id}</td>
                              <td className="py-2.5 px-3 font-sans font-medium text-slate-900">
                                {rm.rule_name}
                              </td>
                              <td className="py-2.5 px-3 font-sans">
                                <span className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200 font-medium">
                                  {rm.category}
                                </span>
                              </td>
                              <td className="py-2.5 px-3">
                                <span className="text-[10px] font-sans font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                                  {rm.status.toUpperCase()}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-slate-600">
                                {rm.execution_time_ms.toFixed(3)} ms
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                {rm.findings_count > 0 ? (
                                  <span className="text-amber-800 font-bold bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                                    {rm.findings_count}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">0</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2B: RAG KNOWLEDGE BASE EXPLORER */}
        {/* ========================================================= */}
        {currentTab === "rag_knowledge" && (
          <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
            {/* Vector DB Diagnostics Banner */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-2xs">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Vector DB Status
                  </span>
                  <Database className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                </div>
                <div className="text-xl font-bold text-slate-900 tracking-tight">
                  {ragHealth?.status === "healthy" ? "ChromaDB Healthy" : ragHealth?.status || "Connecting..."}
                </div>
                <p className="text-[11px] text-slate-500 mt-1 font-mono truncate">
                  {ragHealth?.chroma_collection || "archlens_knowledge_base"}
                </p>
              </div>

              <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-2xs">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Curated Documents
                  </span>
                  <BookOpen className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                </div>
                <div className="text-2xl font-bold text-slate-900 tracking-tight">
                  {ragHealth?.total_documents ?? 0} Docs
                </div>
                <p className="text-[11px] text-slate-600 mt-1">AWS, Azure, GCP, OWASP, CNCF</p>
              </div>

              <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-2xs">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Indexed Vectors
                  </span>
                  <Layers className="w-4 h-4 text-cyan-600" aria-hidden="true" />
                </div>
                <div className="text-2xl font-bold text-slate-900 tracking-tight">
                  {ragHealth?.total_chunks ?? 0} Chunks
                </div>
                <p className="text-[11px] text-slate-600 mt-1">Cosine HNSW Indexed</p>
              </div>

              <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-2xs">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Embedding Model
                  </span>
                  <Activity className="w-4 h-4 text-amber-600" aria-hidden="true" />
                </div>
                <div className="text-sm font-bold text-slate-900 tracking-tight font-mono truncate">
                  {ragHealth?.embedding_model || "BAAI/bge-small-en-v1.5"}
                </div>
                <p className="text-[11px] text-slate-600 mt-1">
                  {ragHealth?.embedding_dimension ?? 384}-dimensional L2 normalized
                </p>
              </div>
            </div>

            {/* Category Distribution Breakdown */}
            {ragHealth?.categories && Object.keys(ragHealth.categories).length > 0 && (
              <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
                <span className="text-xs font-semibold text-slate-800">Indexed Chunk Distribution:</span>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(ragHealth.categories).map(([cat, count]) => (
                    <span
                      key={cat}
                      className="text-xs px-3 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 font-mono"
                    >
                      {cat}: <strong className="text-indigo-700">{count}</strong>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <RAGEvidencePanel
              selectedFinding={selectedFinding}
              onClearFinding={() => setSelectedFinding(null)}
              standaloneMode={true}
            />
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: REVIEW HISTORY */}
        {/* ========================================================= */}
        {currentTab === "history" && (
          <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
            {/* Live Session Audits */}
            <section className="bg-white border border-slate-200 rounded-xl p-6 shadow-2xs">
              <h3 className="text-sm font-bold text-slate-900 mb-1">Current Session Audits</h3>
              <p className="text-xs text-slate-600 mb-5">
                Real-time history of architectures analyzed in the current session. Click any audit to re-open and inspect it in the Studio.
              </p>

              {sessionAudits.length === 0 ? (
                <div className="p-6 bg-slate-50 border border-dashed border-slate-300 rounded-xl text-center space-y-2">
                  <p className="text-xs font-semibold text-slate-800">No session audits recorded yet</p>
                  <p className="text-[11px] text-slate-600">
                    Run any benchmark or custom diagram in the Architecture Studio to record your session audits here.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {sessionAudits.map((entry) => (
                    <div
                      key={entry.id}
                      className="p-4 bg-slate-50/70 border border-slate-200 rounded-xl flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[10px] font-mono font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded uppercase">
                            {entry.format}
                          </span>
                          <span className="text-xs font-bold text-slate-900 truncate">{entry.label}</span>
                        </div>
                        <span className="text-[11px] text-slate-600">
                          {entry.timestamp} • {entry.nodeCount} nodes, {entry.edgeCount} edges •{" "}
                          {entry.findingCount} finding(s)
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setInputMode(entry.format);
                          if (entry.format === "mermaid") setMermaidCode(entry.rawInput);
                          else setJsonCode(entry.rawInput);
                          setCurrentTab("editor");
                          setTimeout(() => executeAnalysis(entry.rawInput, entry.format, entry.label), 100);
                        }}
                        className="shrink-0 text-xs text-indigo-700 hover:bg-indigo-100 font-semibold px-3 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 transition-colors cursor-pointer"
                      >
                        Re-Audit
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Quick-Launch Reference Baselines */}
            <section className="bg-white border border-slate-200 rounded-xl p-6 shadow-2xs">
              <h3 className="text-sm font-bold text-slate-900 mb-1">Quick-Launch Benchmark Baselines</h3>
              <p className="text-xs text-slate-600 mb-5">
                Standard reference cases from the ArchLens corpus ready for immediate deterministic and RAG evaluation.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {BENCHMARK_CASES.slice(0, 6).map((c) => (
                  <div
                    key={c.case_id}
                    className="p-4 bg-slate-50/70 border border-slate-200 rounded-xl flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] font-mono font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded">
                          {c.case_id}
                        </span>
                        <span className="text-xs font-bold text-slate-900 truncate">{c.name}</span>
                      </div>
                      <span className="text-[11px] text-slate-600">{c.domain} • Verified Reference Case</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleLoadCase(c, true)}
                      className="shrink-0 text-xs text-indigo-700 hover:bg-indigo-100 font-semibold px-3 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 transition-colors cursor-pointer"
                    >
                      Run Audit
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
