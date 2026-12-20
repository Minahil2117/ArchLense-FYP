"use client";

import React from "react";
import { LayoutDashboard, FileCode2, History, BookOpen, CheckCircle2, AlertCircle } from "lucide-react";
import { ArchLensLogo } from "./ArchLensLogo";

export const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard Overview", icon: LayoutDashboard },
  { id: "editor", label: "Architecture Studio", icon: FileCode2 },
  { id: "rag_knowledge", label: "RAG Knowledge Base", icon: BookOpen },
  { id: "history", label: "Review History", icon: History },
] as const;

interface SidebarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  backendOnline?: boolean;
}

export function Sidebar({ currentTab, onSelectTab, backendOnline = false }: SidebarProps) {
  return (
    <aside
      aria-label="Workspace Sidebar"
      className="hidden lg:flex w-64 bg-white border-r border-slate-200 flex-col justify-between shrink-0 h-screen sticky top-0 select-none"
    >
      <div>
        {/* Brand Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-3">
          <ArchLensLogo className="w-9 h-9 shrink-0 shadow-xs rounded-lg" />
          <div className="min-w-0">
            <h1 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
              <span>ArchLens</span>
              <span className="text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 px-1.5 py-0.5 rounded">
                v0.4.0
              </span>
            </h1>
            <p className="text-xs text-slate-500 truncate">Architecture Reviewer</p>
          </div>
        </div>

        {/* Primary Navigation */}
        <nav aria-label="Primary Workspaces" className="p-3 space-y-1">
          <div className="px-3 py-2 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Workspaces
          </div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors cursor-pointer relative ${
                  isActive
                    ? "bg-indigo-50 text-indigo-700 font-semibold border border-indigo-200 shadow-2xs"
                    : "text-slate-600 font-medium hover:text-slate-900 hover:bg-slate-100 border border-transparent"
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="w-1 h-5 bg-indigo-600 rounded-full absolute left-1"
                  />
                )}
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-indigo-600" : "text-slate-500"}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer Connection & Project Context */}
      <div className="p-4 border-t border-slate-200 bg-slate-50/80 space-y-1.5">
        <div className="flex items-center gap-2 text-xs font-medium">
          {backendOnline ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="text-slate-700">FastAPI Engine Connected</span>
            </>
          ) : (
            <>
              <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
              <span className="text-rose-700">FastAPI Engine Offline</span>
            </>
          )}
        </div>
        <p className="text-[11px] text-slate-500">University of Chakwal • BSCS FYP</p>
      </div>
    </aside>
  );
}
