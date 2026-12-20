"use client";

import React, { memo } from "react";
import {
  BaseEdge,
  EdgeLabelRenderer,
  EdgeProps,
  getBezierPath,
} from "@xyflow/react";
import { CustomEdgeType } from "./types";

export const CustomArchitectureEdge = memo(function CustomArchitectureEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style = {},
  markerEnd,
  data,
  selected,
}: EdgeProps<CustomEdgeType>) {
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const isHighlighted = data?.highlightState === "highlighted";
  const isDimmed = data?.highlightState === "dimmed";
  const commType = data?.communication || "sync_http";

  let badgeText = data?.label || "";
  if (!badgeText) {
    if (commType === "async_message") badgeText = "async";
    else if (commType === "database_access") badgeText = "db";
    else if (commType === "grpc") badgeText = "gRPC";
    else if (commType === "sync_http") badgeText = "HTTP";
  }

  let badgeStyle = "bg-white border-slate-300 text-slate-700";
  if (isHighlighted) {
    badgeStyle = "bg-rose-50 border-rose-400 text-rose-800 font-semibold ring-1 ring-rose-300";
  } else if (selected) {
    badgeStyle = "bg-indigo-50 border-indigo-500 text-indigo-800 font-semibold ring-1 ring-indigo-300";
  } else if (commType === "async_message") {
    badgeStyle = "bg-sky-50 border-sky-300 text-sky-800";
  } else if (commType === "database_access") {
    badgeStyle = "bg-emerald-50 border-emerald-300 text-emerald-800";
  }

  const containerOpacity = isDimmed ? "opacity-35" : "opacity-100";

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          ...style,
          strokeWidth: isHighlighted ? 2.8 : selected ? 2.4 : 1.75,
        }}
      />
      {badgeText && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: "all",
            }}
            className={`px-2 py-0.5 rounded-full border text-[9px] font-mono tracking-tight font-medium shadow-2xs transition-all select-none cursor-pointer ${badgeStyle} ${containerOpacity}`}
            title={`Communication: ${commType}${data?.protocol ? ` (${data.protocol})` : ""}`}
          >
            {badgeText}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
});
