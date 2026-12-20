"use client";

import React, { useState, useMemo } from "react";
import { Finding } from "@/types/architecture";
import {
  AlertTriangle,
  AlertOctagon,
  Info,
  CheckCircle2,
  ArrowRight,
  Search,
  X,
  ChevronDown,
  ChevronUp,
  Layers,
} from "lucide-react";

interface FindingsPanelProps {
  findings: Finding[];
  selectedFindingId?: string | null;
  onSelectFinding?: (finding: Finding | null) => void;
  onSelectNode?: (nodeId: string) => void;
}

export function FindingsPanel({
  findings,
  selectedFindingId,
  onSelectFinding,
  onSelectNode,
}: FindingsPanelProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [selectedSeverity, setSelectedSeverity] = useState<string>("All");
  const [selectedStatus, setSelectedStatus] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [expandedEvidence, setExpandedEvidence] = useState<Record<string, boolean>>({});

  const severityCounts = useMemo(() => {
    const counts = { Critical: 0, High: 0, Medium: 0, Low: 0 };
    findings.forEach((f) => {
      const sev = f.severity;
      if (sev in counts) {
        counts[sev as keyof typeof counts]++;
      }
    });
    return counts;
  }, [findings]);

  const filteredFindings = useMemo(() => {
    return findings.filter((f) => {
      const matchesCategory =
        selectedCategory === "All" || f.category.toLowerCase() === selectedCategory.toLowerCase();
      const matchesSeverity =
        selectedSeverity === "All" || f.severity.toLowerCase() === selectedSeverity.toLowerCase();
      const matchesStatus =
        selectedStatus === "All" || f.status.toLowerCase() === selectedStatus.toLowerCase();
      const matchesSearch =
        searchQuery === "" ||
        f.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        f.rule_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        f.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        f.affected_nodes.some((n) => n.toLowerCase().includes(searchQuery.toLowerCase()));

      return matchesCategory && matchesSeverity && matchesStatus && matchesSearch;
    });
  }, [findings, selectedCategory, selectedSeverity, selectedStatus, searchQuery]);

  const hasActiveFilters =
    selectedCategory !== "All" ||
    selectedSeverity !== "All" ||
    selectedStatus !== "All" ||
    searchQuery !== "";

  const resetFilters = () => {
    setSelectedCategory("All");
    setSelectedSeverity("All");
    setSelectedStatus("All");
    setSearchQuery("");
  };

  const toggleEvidence = (findingId: string) => {
    setExpandedEvidence((prev) => ({
      ...prev,
      [findingId]: !prev[findingId],
    }));
  };

  if (findings.length === 0) {
    return (
      <div className="p-8 bg-white border border-emerald-200 rounded-xl text-center flex flex-col items-center shadow-2xs">
        <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 mb-3">
          <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
        </div>
        <h4 className="text-base font-bold text-slate-900">Clean Architecture Baseline</h4>
        <p className="text-xs text-slate-600 max-w-lg mt-1 leading-relaxed">
          Zero anti-patterns or architectural risks were detected by the deterministic rule engine (AP-01 through AP-12). All analyzed services conform to isolated boundaries and single-responsibility constraints.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Filter & Severity Summary Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3.5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-900">
              Findings Overview ({findings.length} total)
            </span>
            {hasActiveFilters && (
              <span className="text-[11px] text-indigo-700 font-mono font-medium bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                {filteredFindings.length} showing
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setSelectedSeverity(selectedSeverity === "Critical" ? "All" : "Critical")}
              className={`px-2.5 py-1 rounded-md text-[11px] border transition-colors cursor-pointer ${
                selectedSeverity === "Critical"
                  ? "bg-rose-600 text-white border-rose-600"
                  : "bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100"
              }`}
            >
              {severityCounts.Critical} Critical
            </button>
            <button
              type="button"
              onClick={() => setSelectedSeverity(selectedSeverity === "High" ? "All" : "High")}
              className={`px-2.5 py-1 rounded-md text-[11px] border transition-colors cursor-pointer ${
                selectedSeverity === "High"
                  ? "bg-amber-600 text-white border-amber-600"
                  : "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100"
              }`}
            >
              {severityCounts.High} High
            </button>
            <button
              type="button"
              onClick={() => setSelectedSeverity(selectedSeverity === "Medium" ? "All" : "Medium")}
              className={`px-2.5 py-1 rounded-md text-[11px] border transition-colors cursor-pointer ${
                selectedSeverity === "Medium"
                  ? "bg-blue-600 text-white border-blue-600"
                  : "bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100"
              }`}
            >
              {severityCounts.Medium} Medium
            </button>
            <button
              type="button"
              onClick={() => setSelectedSeverity(selectedSeverity === "Low" ? "All" : "Low")}
              className={`px-2.5 py-1 rounded-md text-[11px] border transition-colors cursor-pointer ${
                selectedSeverity === "Low"
                  ? "bg-slate-700 text-white border-slate-700"
                  : "bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200"
              }`}
            >
              {severityCounts.Low} Low
            </button>
          </div>
        </div>

        {/* Filter Controls Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" aria-hidden="true" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search findings or nodes..."
              aria-label="Search findings or nodes"
              className="w-full bg-white border border-slate-300 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
            />
          </div>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            aria-label="Filter by category"
            className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
          >
            <option value="All">All Categories</option>
            <option value="Security">Security</option>
            <option value="Scalability">Scalability</option>
            <option value="Cost & Maintenance">Cost & Maintenance</option>
            <option value="Reliability">Reliability</option>
            <option value="Architecture">Architecture</option>
          </select>

          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            aria-label="Filter by status"
            className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
          >
            <option value="All">All Statuses</option>
            <option value="confirmed">Confirmed</option>
            <option value="potential">Potential</option>
            <option value="not_evidenced">Not Evidenced</option>
          </select>

          <div className="flex items-center gap-2">
            <select
              value={selectedSeverity}
              onChange={(e) => setSelectedSeverity(e.target.value)}
              aria-label="Filter by severity"
              className="flex-1 bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
            >
              <option value="All">All Severities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 transition-colors cursor-pointer"
                title="Reset Filters"
                aria-label="Reset Filters"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* No Matches Fallback */}
      {filteredFindings.length === 0 && (
        <div className="p-8 bg-white border border-slate-200 rounded-xl text-center shadow-2xs">
          <p className="text-xs text-slate-600">No architectural findings match the selected filters.</p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-2 text-xs text-indigo-600 hover:text-indigo-800 underline font-semibold cursor-pointer"
          >
            Clear all filters
          </button>
        </div>
      )}

      {/* Findings Cards */}
      <div className="space-y-3.5">
        {filteredFindings.map((f) => {
          const isSelected = selectedFindingId === f.finding_id;
          const sevLower = f.severity.toLowerCase();
          const isCritical = sevLower === "critical";
          const isHigh = sevLower === "high";
          const isMedium = sevLower === "medium";
          const isInfo = sevLower === "info";

          const severityBadge = isCritical
            ? "bg-rose-50 text-rose-800 border-rose-200"
            : isHigh
            ? "bg-amber-50 text-amber-800 border-amber-200"
            : isMedium
            ? "bg-blue-50 text-blue-800 border-blue-200"
            : "bg-slate-100 text-slate-700 border-slate-300";

          const leftAccent = isCritical
            ? "border-l-4 border-l-rose-500"
            : isHigh
            ? "border-l-4 border-l-amber-500"
            : isMedium
            ? "border-l-4 border-l-blue-500"
            : "border-l-4 border-l-slate-400";

          const categoryStyle =
            f.category === "Security"
              ? "text-rose-700 bg-rose-50 border-rose-200"
              : f.category === "Scalability"
              ? "text-blue-700 bg-blue-50 border-blue-200"
              : f.category === "Cost & Maintenance"
              ? "text-amber-800 bg-amber-50 border-amber-200"
              : "text-indigo-700 bg-indigo-50 border-indigo-200";

          const statusBadge =
            f.status === "confirmed"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : f.status === "potential"
              ? "bg-amber-50 text-amber-800 border-amber-200"
              : "bg-slate-100 text-slate-700 border-slate-300";

          const isEvidenceExpanded = !!expandedEvidence[f.finding_id];

          return (
            <div
              key={f.finding_id}
              onClick={() => {
                if (onSelectFinding) onSelectFinding(isSelected ? null : f);
              }}
              className={`p-5 bg-white border rounded-xl transition-all shadow-2xs cursor-pointer ${leftAccent} ${
                isSelected
                  ? "border-indigo-500 ring-2 ring-indigo-600/15 bg-indigo-50/15 shadow-sm"
                  : "border-slate-200 hover:border-slate-300 hover:shadow-xs"
              }`}
            >
              {/* Header Badges */}
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-mono font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-300">
                    {f.rule_id}
                  </span>

                  <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${categoryStyle}`}>
                    {f.category}
                  </span>

                  <span className={`text-[11px] font-bold uppercase px-2 py-0.5 rounded border ${severityBadge}`}>
                    {f.severity}
                  </span>

                  <span className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded border ${statusBadge}`}>
                    {f.status.replace("_", " ")}
                  </span>

                  {isSelected && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-600 text-white inline-flex items-center gap-1">
                      <Layers className="w-2.5 h-2.5" aria-hidden="true" />
                      Highlighted on Canvas
                    </span>
                  )}
                </div>

                <span className="text-[10px] font-mono text-slate-500">{f.finding_id}</span>
              </div>

              {/* Title & Description */}
              <h4 className="text-sm font-bold text-slate-900 mb-1.5 flex items-center gap-2">
                {isCritical ? (
                  <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
                ) : isInfo ? (
                  <Info className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                )}
                <span>{f.title}</span>
              </h4>
              <p className="text-xs text-slate-700 leading-relaxed mb-3">
                {f.description || f.summary}
              </p>

              {/* Affected Nodes Pills */}
              {f.affected_nodes && f.affected_nodes.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 mb-3">
                  <span className="text-[11px] text-slate-600 font-semibold mr-1">Affected Components:</span>
                  {f.affected_nodes.map((node) => (
                    <button
                      key={node}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onSelectNode) onSelectNode(node);
                      }}
                      className="text-[11px] font-mono font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 hover:border-indigo-300 px-2 py-0.5 rounded transition-colors cursor-pointer"
                      title="Click to inspect and highlight component"
                    >
                      {node}
                    </button>
                  ))}
                </div>
              )}

              {/* Empirical Graph Evidence */}
              {f.evidence && Object.keys(f.evidence).length > 0 && (
                <div
                  className="bg-slate-50 rounded-lg p-3 border border-slate-200 mb-3 text-xs"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-slate-700 font-semibold text-[11px]">Empirical Graph Evidence</span>
                    <button
                      type="button"
                      onClick={() => toggleEvidence(f.finding_id)}
                      className="text-[11px] font-medium text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                    >
                      {isEvidenceExpanded ? (
                        <>Hide JSON <ChevronUp className="w-3 h-3" /></>
                      ) : (
                        <>Raw Details <ChevronDown className="w-3 h-3" /></>
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 font-mono text-[11px]">
                    {Object.entries(f.evidence).map(([key, val]) => (
                      <div key={key} className="flex items-baseline gap-1.5 truncate">
                        <span className="text-slate-500 shrink-0">{key.replace(/_/g, " ")}:</span>
                        <span className="text-slate-800 font-medium truncate">
                          {Array.isArray(val)
                            ? val.join(", ")
                            : typeof val === "object" && val !== null
                            ? JSON.stringify(val)
                            : String(val)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {isEvidenceExpanded && (
                    <pre className="mt-2.5 p-2.5 bg-white border border-slate-200 rounded text-[10px] text-slate-700 font-mono overflow-x-auto">
                      {JSON.stringify(f.evidence, null, 2)}
                    </pre>
                  )}
                </div>
              )}

              {/* Actionable Remediation */}
              <div className="flex items-start gap-2 text-xs bg-indigo-50/70 border border-indigo-200 rounded-lg p-3 text-slate-800">
                <ArrowRight className="w-4 h-4 text-indigo-600 mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <span className="font-semibold text-indigo-800">Actionable Remediation: </span>
                  <span className="leading-relaxed text-slate-700">{f.recommendation}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
