"use client";

import { useState, useEffect, useRef } from "react";
import {
  LayoutDashboard,
  BookOpen,
  PieChart,
  Users,
  Database,
  Download,
  Upload,
  RotateCcw,
} from "lucide-react";
import {
  FinanceState,
  LedgerEntry,
  TxType,
} from "@/types/finance";
import {
  getDefaultFinanceState,
  loadFinanceState,
  saveFinanceState,
} from "@/lib/storage";
import DashboardTab from "@/components/DashboardTab";
import LedgerTab from "@/components/LedgerTab";
import BudgetTab from "@/components/BudgetTab";
import DonorsTab from "@/components/DonorsTab";

type TabId = "dashboard" | "ledger" | "budget" | "donors" | "backup";

export default function DasanFinanceApp() {
  const [activeTab, setActiveTab] = useState<TabId>("dashboard");
  const [state, setState] = useState<FinanceState>(getDefaultFinanceState);
  const [hydrated, setHydrated] = useState(false);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setState(loadFinanceState());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) {
      saveFinanceState(state);
    }
  }, [state, hydrated]);

  const handleAddEntry = (entry: Omit<LedgerEntry, "id">) => {
    const newEntry: LedgerEntry = {
      ...entry,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      entries: [newEntry, ...prev.entries],
    }));
  };

  const handleBulkAddEntries = (items: Omit<LedgerEntry, "id">[]) => {
    const now = Date.now();
    const newEntries: LedgerEntry[] = items.map((item, idx) => ({
      ...item,
      id: `${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    }));
    setState((prev) => ({
      ...prev,
      entries: [...newEntries, ...prev.entries],
    }));
  };

  const handleUpdateEntry = (updated: LedgerEntry) => {
    setState((prev) => ({
      ...prev,
      entries: prev.entries.map((e) => (e.id === updated.id ? updated : e)),
    }));
  };

  const handleDeleteEntry = (id: string) => {
    setState((prev) => ({
      ...prev,
      entries: prev.entries.filter((e) => e.id !== id),
    }));
  };

  const handleUpdateBudget = (category: string, amount: number) => {
    setState((prev) => ({
      ...prev,
      budgets: { ...prev.budgets, [category]: amount },
    }));
  };

  const handleAddCategory = (type: TxType, name: string) => {
    setState((prev) => {
      if (type === "수입") {
        if (prev.incomeCategories.includes(name)) return prev;
        return {
          ...prev,
          incomeCategories: [...prev.incomeCategories, name],
        };
      }
      if (prev.expenseCategories.includes(name)) return prev;
      return {
        ...prev,
        expenseCategories: [...prev.expenseCategories, name],
      };
    });
  };

  const handleRemoveCategory = (type: TxType, name: string) => {
    setState((prev) => ({
      ...prev,
      incomeCategories:
        type === "수입"
          ? prev.incomeCategories.filter((c) => c !== name)
          : prev.incomeCategories,
      expenseCategories:
        type === "지출"
          ? prev.expenseCategories.filter((c) => c !== name)
          : prev.expenseCategories,
    }));
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dasan_finance_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const parsed = JSON.parse(String(evt.target?.result)) as FinanceState;
        if (!Array.isArray(parsed.entries)) {
          throw new Error("Invalid format");
        }
        setState(parsed);
        alert("백업 데이터를 성공적으로 복원했습니다.");
      } catch {
        alert("올바른 JSON 백업 파일이 아닙니다.");
      }
      if (jsonInputRef.current) jsonInputRef.current.value = "";
    };
    reader.readAsText(file);
  };

  const handleReset = () => {
    if (
      confirm(
        "모든 데이터를 초기 샘플 상태로 되돌리시겠습니까? (현재 데이터는 삭제됩니다)",
      )
    ) {
      setState(getDefaultFinanceState());
    }
  };

  const tabs: { id: TabId; label: string; icon: React.ReactNode }[] = [
    {
      id: "dashboard",
      label: "결산 대시보드",
      icon: <LayoutDashboard className="h-4 w-4" />,
    },
    {
      id: "ledger",
      label: "전표 장부",
      icon: <BookOpen className="h-4 w-4" />,
    },
    {
      id: "budget",
      label: "예산 · 계정관리",
      icon: <PieChart className="h-4 w-4" />,
    },
    {
      id: "donors",
      label: "헌금자 · 영수증",
      icon: <Users className="h-4 w-4" />,
    },
    {
      id: "backup",
      label: "백업 · 설정",
      icon: <Database className="h-4 w-4" />,
    },
  ];

  return (
    <div className="space-y-6">
      {/* 상단 탭 네비게이션 */}
      <nav className="no-print flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              activeTab === tab.id
                ? "bg-slate-900 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
        <span className="ml-auto hidden pr-2 text-[11px] text-slate-400 sm:inline">
          로컬 자동저장 활성 (Supabase 연동 전 단계)
        </span>
      </nav>

      {/* 탭 컨텐츠 */}
      {activeTab === "dashboard" && (
        <DashboardTab
          entries={state.entries}
          budgets={state.budgets}
          fiscalYear={state.fiscalYear}
          churchName={state.churchName}
        />
      )}

      {activeTab === "ledger" && (
        <LedgerTab
          entries={state.entries}
          incomeCategories={state.incomeCategories}
          expenseCategories={state.expenseCategories}
          onAddEntry={handleAddEntry}
          onUpdateEntry={handleUpdateEntry}
          onDeleteEntry={handleDeleteEntry}
          onBulkAddEntries={handleBulkAddEntries}
        />
      )}

      {activeTab === "budget" && (
        <BudgetTab
          entries={state.entries}
          incomeCategories={state.incomeCategories}
          expenseCategories={state.expenseCategories}
          budgets={state.budgets}
          fiscalYear={state.fiscalYear}
          onUpdateBudget={handleUpdateBudget}
          onAddCategory={handleAddCategory}
          onRemoveCategory={handleRemoveCategory}
        />
      )}

      {activeTab === "donors" && (
        <DonorsTab
          entries={state.entries}
          fiscalYear={state.fiscalYear}
          churchName={state.churchName}
        />
      )}

      {activeTab === "backup" && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-base font-bold text-slate-900">
              기본 설정
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  교회명 (영수증 및 보고서 표기)
                </label>
                <input
                  type="text"
                  value={state.churchName}
                  onChange={(e) =>
                    setState((prev) => ({ ...prev, churchName: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  회계연도
                </label>
                <input
                  type="number"
                  value={state.fiscalYear}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      fiscalYear: Number(e.target.value) || 2026,
                    }))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-2 text-base font-bold text-slate-900">
              데이터 백업 및 복원 (JSON)
            </h2>
            <p className="mb-4 text-xs text-slate-500">
              현재 브라우저의 LocalStorage에 자동 저장됩니다. 다른 PC로 옮기거나
              Supabase 연동 전 데이터를 안전하게 보관하려면 JSON 파일로 백업하세요.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
              >
                <Download className="h-4 w-4" />
                전체 데이터 백업 (.json)
              </button>
              <button
                type="button"
                onClick={() => jsonInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Upload className="h-4 w-4" />
                백업 파일 복원
              </button>
              <input
                ref={jsonInputRef}
                type="file"
                accept=".json"
                onChange={handleImportJson}
                className="hidden"
              />
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
              >
                <RotateCcw className="h-4 w-4" />
                초기 샘플로 리셋
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
