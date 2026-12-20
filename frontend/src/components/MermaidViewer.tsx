"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, FileCode } from "lucide-react";

interface MermaidViewerProps {
  code: string;
  highlightedNodes?: string[];
}

export function MermaidViewer({ code, highlightedNodes = [] }: MermaidViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [svgContent, setSvgContent] = useState<string>("");
  const [renderError, setRenderError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function renderDiagram() {
      if (!code || !code.trim()) {
        setSvgContent("");
        setRenderError("Empty diagram source.");
        return;
      }

      try {
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          theme: "default",
          securityLevel: "loose",
          fontFamily: "var(--font-geist-sans), ui-sans-serif, system-ui",
          flowchart: {
            curve: "basis",
            htmlLabels: true,
          },
        });

        const id = `mermaid-svg-${Date.now()}`;
        const { svg } = await mermaid.render(id, code);

        if (isMounted) {
          setSvgContent(svg);
          setRenderError(null);
        }
      } catch (err: unknown) {
        if (isMounted) {
          const message = err instanceof Error ? err.message : String(err);
          setRenderError(message);
        }
      }
    }

    renderDiagram();

    return () => {
      isMounted = false;
    };
  }, [code]);

  // Apply node highlighting dynamically to SVG elements
  useEffect(() => {
    if (!containerRef.current || !svgContent) return;

    // Reset previous highlights
    const allSvgNodes = containerRef.current.querySelectorAll(".node");
    allSvgNodes.forEach((node) => {
      const el = node as HTMLElement;
      el.style.removeProperty("filter");
      const shape = el.querySelector("rect, circle, polygon, path") as HTMLElement | null;
      if (shape) {
        shape.style.removeProperty("stroke");
        shape.style.removeProperty("stroke-width");
      }
    });

    if (!highlightedNodes || highlightedNodes.length === 0) return;

    const normalizedTargets = highlightedNodes.map((n) => n.toLowerCase().trim());

    allSvgNodes.forEach((node) => {
      const el = node as HTMLElement;
      const nodeId = (el.id || "").toLowerCase();
      const nodeText = (el.textContent || "").toLowerCase();

      const isMatch = normalizedTargets.some(
        (target) =>
          nodeId.includes(`flowchart-${target}-`) ||
          nodeId === target ||
          nodeText.includes(target)
      );

      if (isMatch) {
        el.style.filter = "drop-shadow(0 0 6px rgba(225, 29, 72, 0.35))";
        const shape = el.querySelector("rect, circle, polygon, path") as HTMLElement | null;
        if (shape) {
          shape.style.stroke = "#e11d48";
          shape.style.strokeWidth = "3px";
        }
      }
    });
  }, [svgContent, highlightedNodes]);

  return (
    <div className="w-full h-full min-h-[480px] bg-slate-50 rounded-xl border border-slate-200 p-5 flex flex-col justify-center items-center overflow-auto relative">
      {renderError ? (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs max-w-md text-center space-y-1.5">
          <div className="flex items-center justify-center gap-1.5 font-semibold text-amber-800">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <span>Diagram Preview Warning</span>
          </div>
          <p className="text-slate-700 font-mono text-[11px] break-words">{renderError}</p>
        </div>
      ) : svgContent ? (
        <div
          ref={containerRef}
          className="w-full h-full flex justify-center items-center [&>svg]:max-w-full [&>svg]:h-auto transition-all"
          dangerouslySetInnerHTML={{ __html: svgContent }}
        />
      ) : (
        <div className="flex flex-col items-center gap-2 text-slate-500 text-xs">
          <FileCode className="w-6 h-6 text-slate-400" />
          <span>Enter Mermaid syntax to preview architecture</span>
        </div>
      )}
    </div>
  );
}
