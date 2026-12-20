"use client";

import React, { memo } from "react";
import { Handle, Position, NodeProps } from "@xyflow/react";
import {
  Server,
  Database,
  Zap,
  Shield,
  Layers,
  Smartphone,
  Cloud,
  Share2,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
} from "lucide-react";
import { NodeType } from "@/types/architecture";
import { CustomNodeType } from "./types";

interface NodeVisualConfig {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  borderColor: string;
  iconBoxBg: string;
  badgeBg: string;
  textColor: string;
  accentDot: string;
}

function getNodeConfig(type: NodeType): NodeVisualConfig {
  switch (type) {
    case "api_gateway":
      return {
        label: "API Gateway",
        icon: Shield,
        borderColor: "border-purple-200 hover:border-purple-400",
        iconBoxBg: "bg-purple-50 border-purple-200",
        badgeBg: "bg-purple-50 text-purple-700 border-purple-200",
        textColor: "text-purple-600",
        accentDot: "bg-purple-600",
      };
    case "database":
      return {
        label: "Database",
        icon: Database,
        borderColor: "border-emerald-200 hover:border-emerald-400",
        iconBoxBg: "bg-emerald-50 border-emerald-200",
        badgeBg: "bg-emerald-50 text-emerald-800 border-emerald-200",
        textColor: "text-emerald-600",
        accentDot: "bg-emerald-600",
      };
    case "cache":
      return {
        label: "Cache",
        icon: Zap,
        borderColor: "border-amber-200 hover:border-amber-400",
        iconBoxBg: "bg-amber-50 border-amber-200",
        badgeBg: "bg-amber-50 text-amber-800 border-amber-200",
        textColor: "text-amber-600",
        accentDot: "bg-amber-500",
      };
    case "message_broker":
      return {
        label: "Message Broker",
        icon: Layers,
        borderColor: "border-cyan-200 hover:border-cyan-400",
        iconBoxBg: "bg-cyan-50 border-cyan-200",
        badgeBg: "bg-cyan-50 text-cyan-800 border-cyan-200",
        textColor: "text-cyan-700",
        accentDot: "bg-cyan-600",
      };
    case "client":
      return {
        label: "Client Ingress",
        icon: Smartphone,
        borderColor: "border-sky-200 hover:border-sky-400",
        iconBoxBg: "bg-sky-50 border-sky-200",
        badgeBg: "bg-sky-50 text-sky-800 border-sky-200",
        textColor: "text-sky-600",
        accentDot: "bg-sky-600",
      };
    case "external_service":
      return {
        label: "External Service",
        icon: Cloud,
        borderColor: "border-rose-200 hover:border-rose-400",
        iconBoxBg: "bg-rose-50 border-rose-200",
        badgeBg: "bg-rose-50 text-rose-700 border-rose-200",
        textColor: "text-rose-600",
        accentDot: "bg-rose-600",
      };
    case "load_balancer":
      return {
        label: "Load Balancer",
        icon: Share2,
        borderColor: "border-blue-200 hover:border-blue-400",
        iconBoxBg: "bg-blue-50 border-blue-200",
        badgeBg: "bg-blue-50 text-blue-700 border-blue-200",
        textColor: "text-blue-600",
        accentDot: "bg-blue-600",
      };
    case "service":
    default:
      return {
        label: "Microservice",
        icon: Server,
        borderColor: "border-indigo-200 hover:border-indigo-400",
        iconBoxBg: "bg-indigo-50 border-indigo-200",
        badgeBg: "bg-indigo-50 text-indigo-700 border-indigo-200",
        textColor: "text-indigo-600",
        accentDot: "bg-indigo-600",
      };
  }
}

export const CustomArchitectureNode = memo(function CustomArchitectureNode({
  data,
  selected,
}: NodeProps<CustomNodeType>) {
  const config = getNodeConfig(data.type);
  const Icon = config.icon;

  const isHighlighted = data.highlightState === "highlighted";
  const isDimmed = data.highlightState === "dimmed";
  const isSelected = selected || data.isSelected;

  let containerStyles = `bg-white ${config.borderColor} text-slate-900 shadow-xs`;
  if (isHighlighted) {
    containerStyles =
      "bg-rose-50/40 border-rose-500 ring-2 ring-rose-500/25 shadow-md text-slate-900";
  } else if (isSelected) {
    containerStyles =
      "bg-white border-indigo-600 ring-2 ring-indigo-600/20 shadow-md text-slate-900";
  }

  const opacityClass = isDimmed ? "opacity-35 saturate-50 transition-opacity" : "opacity-100 transition-opacity";

  return (
    <div
      className={`relative rounded-xl border p-3 w-[224px] bg-white transition-all cursor-grab active:cursor-grabbing ${containerStyles} ${opacityClass}`}
    >
      {/* React Flow Connection Handles */}
      <Handle
        type="target"
        position={Position.Left}
        id="target-left"
        className="w-2.5 h-2.5 !bg-indigo-600 !border-2 !border-white"
      />
      <Handle
        type="source"
        position={Position.Right}
        id="source-right"
        className="w-2.5 h-2.5 !bg-indigo-600 !border-2 !border-white"
      />
      <Handle
        type="target"
        position={Position.Top}
        id="target-top"
        className="w-2.5 h-2.5 !bg-indigo-600 !border-2 !border-white"
      />
      <Handle
        type="source"
        position={Position.Bottom}
        id="source-bottom"
        className="w-2.5 h-2.5 !bg-indigo-600 !border-2 !border-white"
      />

      {/* Affected Finding Pill */}
      {isHighlighted && (
        <div className="absolute -top-2.5 left-3 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[9px] font-bold tracking-wider flex items-center gap-1 shadow-xs uppercase">
          <AlertTriangle className="w-2.5 h-2.5" aria-hidden="true" />
          <span>Affected</span>
        </div>
      )}

      {/* Node Header: Type badge & In/Out degree */}
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <span
          className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border uppercase tracking-wider flex items-center gap-1.5 ${config.badgeBg}`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${config.accentDot}`} />
          {config.label}
        </span>

        {/* Degree telemetry */}
        <div
          className="flex items-center gap-1.5 text-[10px] font-mono text-slate-600"
          title={`In-degree: ${data.inDegree}, Out-degree: ${data.outDegree}`}
        >
          <span className="flex items-center">
            <ArrowDownRight className="w-3 h-3 text-emerald-600 inline" aria-hidden="true" />
            {data.inDegree}
          </span>
          <span className="flex items-center">
            <ArrowUpRight className="w-3 h-3 text-indigo-600 inline" aria-hidden="true" />
            {data.outDegree}
          </span>
        </div>
      </div>

      {/* Main Component Title & Icon */}
      <div className="flex items-start gap-2.5">
        <div className={`p-2 rounded-lg border shrink-0 ${config.iconBoxBg}`}>
          <Icon className={`w-4 h-4 ${config.textColor}`} />
        </div>
        <div className="min-w-0 flex-1">
          <h4 className="text-xs font-bold text-slate-900 leading-tight truncate" title={data.label}>
            {data.label}
          </h4>
          <p className="text-[10px] font-mono text-slate-500 truncate mt-0.5" title={data.id}>
            id: {data.id}
          </p>
        </div>
      </div>

      {/* Rule Flags if any */}
      {data.findingLabels && data.findingLabels.length > 0 && (
        <div className="mt-2.5 pt-2 border-t border-slate-100 flex flex-wrap gap-1">
          {data.findingLabels.map((lbl) => (
            <span
              key={lbl}
              className="text-[9px] font-mono font-semibold px-1.5 py-0.5 bg-rose-50 text-rose-700 border border-rose-200 rounded"
            >
              {lbl}
            </span>
          ))}
        </div>
      )}
    </div>
  );
});
