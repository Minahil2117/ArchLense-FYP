"use client";

import React from "react";
import {
  X,
  ArrowRight,
  ArrowDownRight,
  ArrowUpRight,
  AlertTriangle,
  Info,
} from "lucide-react";
import { ArchitectureNodeData, ArchitectureEdgeData } from "./types";
import { Finding } from "@/types/architecture";

interface NodeDetailsDrawerProps {
  selectedNode: ArchitectureNodeData | null;
  selectedEdge: ArchitectureEdgeData | null;
  findings: Finding[];
  incomingNodes: string[];
  outgoingNodes: string[];
  onClose: () => void;
  onSelectNode?: (nodeId: string) => void;
}

export function NodeDetailsDrawer({
  selectedNode,
  selectedEdge,
  findings,
  incomingNodes,
  outgoingNodes,
  onClose,
  onSelectNode,
}: NodeDetailsDrawerProps) {
  if (!selectedNode && !selectedEdge) return null;

  const relatedFindings = selectedNode
    ? findings.filter((f) =>
        f.affected_nodes.some(
          (n) =>
            n.toLowerCase() === selectedNode.id.toLowerCase() ||
            n.toLowerCase() === selectedNode.label.toLowerCase()
        )
      )
    : [];

  return (
    <div
      role="region"
      aria-label={selectedNode ? "Component Inspector" : "Relationship Inspector"}
      className="absolute right-3 top-3 bottom-3 w-[calc(100%-1.5rem)] sm:w-80 bg-white/98 border border-slate-200 rounded-xl shadow-lg backdrop-blur-md flex flex-col z-30 overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50">
        <div className="flex items-center gap-2">
          <Info className="w-4 h-4 text-indigo-600" aria-hidden="true" />
          <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">
            {selectedNode ? "Component Inspector" : "Relationship Inspector"}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
          title="Close Inspector"
          aria-label="Close Inspector"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        {selectedNode && (
          <>
            {/* Node Identification */}
            <div className="space-y-1.5 pb-3 border-b border-slate-200">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase tracking-wider">
                  {selectedNode.type.replace("_", " ")}
                </span>
                <span className="text-[10px] font-mono text-slate-500">id: {selectedNode.id}</span>
              </div>
              <h3 className="text-sm font-bold text-slate-900 break-words">{selectedNode.label}</h3>
            </div>

            {/* In / Out Degrees */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-slate-600 text-[11px] font-medium">
                  <ArrowDownRight className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  <span>In-Degree</span>
                </div>
                <span className="font-mono font-bold text-slate-900">{selectedNode.inDegree}</span>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-slate-600 text-[11px] font-medium">
                  <ArrowUpRight className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
                  <span>Out-Degree</span>
                </div>
                <span className="font-mono font-bold text-slate-900">{selectedNode.outDegree}</span>
              </div>
            </div>

            {/* Related Findings */}
            {relatedFindings.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-rose-700 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-600" aria-hidden="true" />
                    Architectural Concerns ({relatedFindings.length})
                  </span>
                </div>
                <div className="space-y-2">
                  {relatedFindings.map((rf) => (
                    <div
                      key={rf.finding_id}
                      className="p-2.5 bg-rose-50/70 border border-rose-200 rounded-lg space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono font-bold text-rose-800">
                          {rf.rule_id}
                        </span>
                        <span className="text-[9px] uppercase font-semibold px-1.5 py-0.5 bg-rose-100 text-rose-800 border border-rose-200 rounded">
                          {rf.severity}
                        </span>
                      </div>
                      <p className="text-[11px] font-semibold text-slate-900 leading-tight">{rf.title}</p>
                      <p className="text-[10px] text-slate-700 line-clamp-2 leading-relaxed">
                        {rf.recommendation}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Connected Dependencies */}
            <div className="space-y-3 pt-1">
              {/* Incoming Callers */}
              <div>
                <span className="text-[11px] font-semibold text-slate-700 block mb-1.5">
                  Direct Inbound Callers ({incomingNodes.length}):
                </span>
                {incomingNodes.length === 0 ? (
                  <p className="text-[10px] text-slate-500 italic">No inbound callers</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {incomingNodes.map((caller) => (
                      <button
                        key={caller}
                        type="button"
                        onClick={() => onSelectNode && onSelectNode(caller)}
                        className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100 transition-colors cursor-pointer"
                      >
                        {caller}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Outgoing Targets */}
              <div>
                <span className="text-[11px] font-semibold text-slate-700 block mb-1.5">
                  Direct Downstream Dependencies ({outgoingNodes.length}):
                </span>
                {outgoingNodes.length === 0 ? (
                  <p className="text-[10px] text-slate-500 italic">No downstream dependencies</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {outgoingNodes.map((target) => (
                      <button
                        key={target}
                        type="button"
                        onClick={() => onSelectNode && onSelectNode(target)}
                        className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer"
                      >
                        {target}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {selectedEdge && (
          <div className="space-y-3">
            <div className="space-y-1.5 pb-3 border-b border-slate-200">
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 uppercase tracking-wider">
                {selectedEdge.communication.replace("_", " ")}
              </span>
              <div className="flex items-center gap-1.5 font-mono text-slate-900 text-xs pt-1.5 flex-wrap">
                <span className="font-semibold text-indigo-700">{selectedEdge.source}</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                <span className="font-semibold text-emerald-700">{selectedEdge.target}</span>
              </div>
            </div>

            <div className="space-y-2 bg-slate-50 p-3 rounded-lg border border-slate-200 font-mono text-[11px]">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 font-sans">Communication Mode:</span>
                <span className="text-slate-900 font-sans font-medium capitalize">
                  {selectedEdge.communication.replace("_", " ")}
                </span>
              </div>
              {selectedEdge.protocol && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-sans">Protocol:</span>
                  <span className="text-slate-900 font-medium">{selectedEdge.protocol}</span>
                </div>
              )}
              {selectedEdge.label && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-sans">Edge Label:</span>
                  <span className="text-slate-900 font-medium">{selectedEdge.label}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
        <span className="text-[10px] text-slate-500">Click canvas to deselect</span>
        <button
          type="button"
          onClick={onClose}
          className="px-3 py-1 text-[11px] font-medium rounded-md bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer"
        >
          Close
        </button>
      </div>
    </div>
  );
}
