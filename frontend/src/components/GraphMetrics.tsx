"use client";

import React from "react";
import { GraphStatistics } from "@/types/architecture";
import { Server, Database, Zap, Layers, Share2, Repeat, ShieldCheck } from "lucide-react";

interface GraphMetricsProps {
  statistics: GraphStatistics;
}

export function GraphMetrics({ statistics }: GraphMetricsProps) {
  const cards = [
    {
      label: "Total Nodes",
      value: statistics.total_nodes,
      icon: Layers,
      iconBg: "bg-blue-50 text-blue-600 border-blue-200",
      cardBorder: "border-slate-200",
    },
    {
      label: "Connections",
      value: statistics.total_edges,
      icon: Share2,
      iconBg: "bg-indigo-50 text-indigo-600 border-indigo-200",
      cardBorder: "border-slate-200",
    },
    {
      label: "Microservices",
      value: statistics.service_count,
      icon: Server,
      iconBg: "bg-emerald-50 text-emerald-600 border-emerald-200",
      cardBorder: "border-slate-200",
    },
    {
      label: "Databases",
      value: statistics.database_count,
      icon: Database,
      iconBg: "bg-amber-50 text-amber-600 border-amber-200",
      cardBorder: "border-slate-200",
    },
    {
      label: "Caches",
      value: statistics.cache_count,
      icon: Zap,
      iconBg: "bg-purple-50 text-purple-600 border-purple-200",
      cardBorder: "border-slate-200",
    },
    {
      label: "Event Brokers",
      value: statistics.broker_count,
      icon: ShieldCheck,
      iconBg: "bg-cyan-50 text-cyan-700 border-cyan-200",
      cardBorder: "border-slate-200",
    },
    {
      label: "Directed Cycles",
      value: statistics.cycle_count,
      icon: Repeat,
      iconBg:
        statistics.cycle_count > 0
          ? "bg-rose-50 text-rose-600 border-rose-200"
          : "bg-slate-100 text-slate-600 border-slate-200",
      cardBorder: statistics.cycle_count > 0 ? "border-rose-300 bg-rose-50/40" : "border-slate-200",
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
      {cards.map((card, idx) => {
        const Icon = card.icon;
        return (
          <div
            key={idx}
            className={`p-3.5 rounded-xl bg-white border ${card.cardBorder} shadow-2xs flex flex-col justify-between transition-colors`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-600 truncate">{card.label}</span>
              <span className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 ${card.iconBg}`}>
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </div>
            <div className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {card.value}
            </div>
          </div>
        );
      })}
    </div>
  );
}
