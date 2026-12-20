"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  ReactFlow,
  ReactFlowProvider,
  Controls,
  MiniMap,
  Background,
  BackgroundVariant,
  useNodesState,
  useEdgesState,
  useReactFlow,
  Panel,
  NodeMouseHandler,
  EdgeMouseHandler,
  OnNodesChange,
} from "@xyflow/react";
import {
  RotateCcw,
  Maximize2,
  X,
  Layers,
  Sparkles,
  ArrowRightLeft,
  ArrowUpDown,
  AlertTriangle,
} from "lucide-react";
import { ArchitectureGraph, Finding, NodeType } from "@/types/architecture";
import { CustomArchitectureNode } from "./CustomArchitectureNode";
import { CustomArchitectureEdge } from "./CustomArchitectureEdge";
import { NodeDetailsDrawer } from "./NodeDetailsDrawer";
import { convertArchitectureGraphToReactFlow } from "./graphAdapter";
import {
  ArchitectureNodeData,
  ArchitectureEdgeData,
  CustomNodeType,
  CustomEdgeType,
} from "./types";

interface ArchitectureGraphViewerProps {
  graph: ArchitectureGraph | null | undefined;
  highlightedNodeIds?: string[];
  selectedFinding?: Finding | null;
  onClearHighlight?: () => void;
  onSelectNode?: (nodeId: string) => void;
  findings?: Finding[];
}

const nodeTypes = {
  architectureNode: CustomArchitectureNode,
};

const edgeTypes = {
  architectureEdge: CustomArchitectureEdge,
};

function miniMapNodeColor(node: CustomNodeType): string {
  const type = (node.data as ArchitectureNodeData)?.type as NodeType;
  switch (type) {
    case "database":
      return "#059669"; // emerald-600
    case "api_gateway":
      return "#9333ea"; // purple-600
    case "cache":
      return "#d97706"; // amber-600
    case "message_broker":
      return "#0891b2"; // cyan-600
    case "client":
      return "#0284c7"; // sky-600
    case "external_service":
      return "#e11d48"; // rose-600
    case "service":
    default:
      return "#4f46e5"; // indigo-600
  }
}

function InnerGraphViewer({
  graph,
  highlightedNodeIds = [],
  selectedFinding = null,
  onClearHighlight,
  onSelectNode,
  findings = [],
}: ArchitectureGraphViewerProps) {
  const { fitView } = useReactFlow();

  const [direction, setDirection] = useState<"LR" | "TB">("LR");
  const [selectedNodeData, setSelectedNodeData] = useState<ArchitectureNodeData | null>(null);
  const [selectedEdgeData, setSelectedEdgeData] = useState<ArchitectureEdgeData | null>(null);
  const [userPositions, setUserPositions] = useState<Map<string, { x: number; y: number }>>(new Map());

  const findingLabelsMap = useMemo(() => {
    const map = new Map<string, string[]>();
    findings.forEach((f) => {
      f.affected_nodes.forEach((nodeId) => {
        const existing = map.get(nodeId) || [];
        if (!existing.includes(f.rule_id)) {
          existing.push(f.rule_id);
          map.set(nodeId, existing);
        }
      });
    });
    return map;
  }, [findings]);

  const initialConversion = useMemo(() => {
    return convertArchitectureGraphToReactFlow({
      graph,
      highlightedNodeIds,
      selectedNodeId: selectedNodeData?.id,
      existingPositions: userPositions.size > 0 ? userPositions : undefined,
      layoutOptions: { direction },
      findingLabelsMap,
    });
  }, [graph, highlightedNodeIds, selectedNodeData?.id, direction, findingLabelsMap, userPositions]);

  const [nodes, setNodes, onNodesChange] = useNodesState<CustomNodeType>(initialConversion.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<CustomEdgeType>(initialConversion.edges);

  useEffect(() => {
    setNodes(initialConversion.nodes);
    setEdges(initialConversion.edges);
  }, [initialConversion, setNodes, setEdges]);

  const handleNodesChange: OnNodesChange<CustomNodeType> = useCallback(
    (changes) => {
      onNodesChange(changes);
      setUserPositions((prev) => {
        const next = new Map(prev);
        let changed = false;
        for (const c of changes) {
          if (c.type === "position" && c.position && c.id) {
            next.set(c.id, c.position);
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    },
    [onNodesChange]
  );

  useEffect(() => {
    if (nodes.length > 0) {
      const timer = setTimeout(() => {
        if (highlightedNodeIds.length > 0) {
          const targetNodes = nodes.filter((n) =>
            highlightedNodeIds.some(
              (id) => id.toLowerCase().trim() === n.id.toLowerCase().trim()
            )
          );
          if (targetNodes.length > 0) {
            fitView({
              nodes: targetNodes,
              padding: 0.4,
              duration: 450,
            });
            return;
          }
        }
        fitView({ padding: 0.26, duration: 350 });
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [graph, highlightedNodeIds, fitView, nodes]);

  const handleNodeClick: NodeMouseHandler = useCallback(
    (_, node) => {
      const archNode = node.data as ArchitectureNodeData;
      setSelectedNodeData(archNode);
      setSelectedEdgeData(null);
      if (onSelectNode) {
        onSelectNode(archNode.id);
      }
    },
    [onSelectNode]
  );

  const handleEdgeClick: EdgeMouseHandler = useCallback((_, edge) => {
    const archEdge = edge.data as ArchitectureEdgeData;
    setSelectedEdgeData(archEdge);
    setSelectedNodeData(null);
  }, []);

  const handlePaneClick = useCallback(() => {
    setSelectedNodeData(null);
    setSelectedEdgeData(null);
  }, []);

  const handleResetLayout = useCallback(() => {
    setUserPositions(new Map());
    const fresh = convertArchitectureGraphToReactFlow({
      graph,
      highlightedNodeIds,
      selectedNodeId: selectedNodeData?.id,
      layoutOptions: { direction },
      findingLabelsMap,
    });
    setNodes(fresh.nodes);
    setEdges(fresh.edges);
    setTimeout(() => {
      fitView({ padding: 0.26, duration: 350 });
    }, 50);
  }, [graph, highlightedNodeIds, selectedNodeData?.id, direction, findingLabelsMap, fitView, setNodes, setEdges]);

  const { incomingNodes, outgoingNodes } = useMemo(() => {
    if (!selectedNodeData || !graph || !graph.edges) {
      return { incomingNodes: [], outgoingNodes: [] };
    }
    const incoming: string[] = [];
    const outgoing: string[] = [];

    graph.edges.forEach((e) => {
      if (e.target.toLowerCase() === selectedNodeData.id.toLowerCase()) {
        incoming.push(e.source);
      }
      if (e.source.toLowerCase() === selectedNodeData.id.toLowerCase()) {
        outgoing.push(e.target);
      }
    });

    return { incomingNodes: incoming, outgoingNodes: outgoing };
  }, [selectedNodeData, graph]);

  const toggleDirection = useCallback(() => {
    setUserPositions(new Map());
    setDirection((prev) => (prev === "LR" ? "TB" : "LR"));
  }, []);

  if (!graph || !graph.nodes || graph.nodes.length === 0) {
    return (
      <div className="w-full h-full min-h-[480px] bg-slate-50 rounded-xl border border-slate-200 p-8 flex flex-col justify-center items-center text-center">
        <div className="w-12 h-12 rounded-full bg-white border border-slate-200 flex items-center justify-center text-indigo-600 mb-3 shadow-xs">
          <Layers className="w-6 h-6" aria-hidden="true" />
        </div>
        <h4 className="text-sm font-bold text-slate-900">No Architecture Topology Loaded</h4>
        <p className="text-xs text-slate-600 max-w-sm mt-1 leading-relaxed">
          Select a benchmark scenario from the selector above or enter Mermaid / JSON syntax to render an interactive diagram.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full h-full min-h-[520px] bg-slate-50 rounded-xl border border-slate-200 overflow-hidden relative flex flex-col">
      {/* Top Action Toolbar */}
      <div className="min-h-10 px-3 py-1.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs z-10 select-none">
        {/* Left: Graph Metrics Badges */}
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-mono text-indigo-700 font-semibold bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
            {nodes.length} Nodes
          </span>
          <span className="text-[11px] font-mono text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">
            {edges.length} Edges
          </span>
        </div>

        {/* Center: Active Finding Banner if highlighted */}
        {selectedFinding && (
          <div className="hidden sm:flex items-center gap-1.5 text-[11px] px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-800">
            <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" aria-hidden="true" />
            <span className="font-mono font-bold">{selectedFinding.rule_id}:</span>
            <span className="truncate max-w-[130px] font-medium">{selectedFinding.title}</span>
            {onClearHighlight && (
              <button
                type="button"
                onClick={onClearHighlight}
                className="ml-0.5 p-0.5 hover:bg-rose-200/70 rounded text-rose-700 cursor-pointer"
                title="Clear Highlighting"
                aria-label="Clear Highlighting"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        )}

        {/* Right: View Controls */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleDirection}
            className="flex items-center gap-1 px-1.5 py-1 rounded-md border border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100 hover:border-slate-200 transition-colors cursor-pointer"
            title={`Toggle Layout Direction: Currently ${direction === "LR" ? "Left-to-Right" : "Top-to-Bottom"}`}
          >
            {direction === "LR" ? (
              <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span className="text-[10px] font-mono font-semibold">{direction}</span>
          </button>

          <button
            type="button"
            onClick={handleResetLayout}
            className="flex items-center gap-1 px-1.5 py-1 rounded-md border border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100 hover:border-slate-200 transition-colors cursor-pointer"
            title="Reset Node Layout"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="text-[11px] font-medium">Reset</span>
          </button>

          <button
            type="button"
            onClick={() => fitView({ padding: 0.26, duration: 350 })}
            className="flex items-center gap-1 px-1.5 py-1 rounded-md border border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100 hover:border-slate-200 transition-colors cursor-pointer"
            title="Fit Diagram to Viewport"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="text-[11px] font-medium">Fit</span>
          </button>

          {highlightedNodeIds.length > 0 && onClearHighlight && (
            <button
              type="button"
              onClick={onClearHighlight}
              className="flex items-center gap-1 px-2 py-1 rounded-md bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer font-medium"
              title="Clear active highlight"
            >
              <X className="w-3 h-3" aria-hidden="true" />
              <span className="text-[11px]">Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* React Flow Canvas Container */}
      <div className="flex-1 w-full h-full relative">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={handleNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeClick={handleNodeClick}
          onEdgeClick={handleEdgeClick}
          onPaneClick={handlePaneClick}
          fitView
          fitViewOptions={{ padding: 0.26 }}
          minZoom={0.2}
          maxZoom={2.5}
          proOptions={{ hideAttribution: true }}
          className="!bg-[#F8FAFC]"
        >
          <Background variant={BackgroundVariant.Dots} color="#cbd5e1" gap={20} size={1.25} />
          <Controls
            className="!bg-white !border !border-slate-200 !rounded-lg !shadow-sm"
            showInteractive={false}
          />
          <MiniMap
            style={{ width: 132, height: 84 }}
            className="!bg-white/95 !border !border-slate-200 !rounded-lg overflow-hidden !shadow-xs"
            nodeColor={miniMapNodeColor}
            maskColor="rgba(241, 245, 249, 0.72)"
            zoomable
            pannable
          />

          {/* Instructions & Edge Legend */}
          <Panel position="bottom-left" className="m-3">
            <div className="px-3 py-1.5 rounded-lg bg-white/95 border border-slate-200 backdrop-blur-sm text-[10px] text-slate-600 select-none shadow-xs flex flex-wrap items-center gap-3">
              <span className="flex items-center gap-1.5 font-medium text-slate-700">
                <Sparkles className="w-3 h-3 text-indigo-600" aria-hidden="true" />
                Drag nodes • Click node/edge to inspect
              </span>
              <span className="hidden md:flex items-center gap-2 border-l border-slate-200 pl-2.5 text-[10px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-0.5 bg-indigo-600 inline-block" /> Sync
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-0.5 bg-emerald-600 inline-block" /> DB
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-0.5 border-t border-dashed border-sky-600 inline-block" /> Async
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-0.5 bg-rose-600 inline-block" /> Finding
                </span>
              </span>
            </div>
          </Panel>
        </ReactFlow>

        {/* Selected Component Inspector Drawer */}
        <NodeDetailsDrawer
          selectedNode={selectedNodeData}
          selectedEdge={selectedEdgeData}
          findings={findings}
          incomingNodes={incomingNodes}
          outgoingNodes={outgoingNodes}
          onClose={() => {
            setSelectedNodeData(null);
            setSelectedEdgeData(null);
          }}
          onSelectNode={(nodeId) => {
            const target = nodes.find((n) => n.id.toLowerCase() === nodeId.toLowerCase());
            if (target) {
              setSelectedNodeData(target.data as ArchitectureNodeData);
              setSelectedEdgeData(null);
            }
          }}
        />
      </div>
    </div>
  );
}

export function ArchitectureGraphViewer(props: ArchitectureGraphViewerProps) {
  return (
    <ReactFlowProvider>
      <InnerGraphViewer {...props} />
    </ReactFlowProvider>
  );
}
