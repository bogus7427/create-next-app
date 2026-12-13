"use client";

import { useState, useMemo } from "react";
import { Plus, Trash2 } from "lucide-react";
import { BudgetMap, LedgerEntry, TxType } from "@/types/finance";
import { formatKRW } from "@/lib/storage";

interface BudgetTabProps {
  entries: LedgerEntry[];
  incomeCategories: string[];
  expenseCategories: string[];
  budgets: BudgetMap;
  fiscalYear: number;
  onUpdateBudget: (category: string, amount: number) => void;
  onAddCategory: (type: TxType, name: string) => void;
  onRemoveCategory: (type: TxType, name: string) => void;
}

export default function BudgetTab({
  entries,
  incomeCategories,
  expenseCategories,
  budgets,
  fiscalYear,
  onUpdateBudget,
  onAddCategory,
  onRemoveCategory,
}: BudgetTabProps) {
  const [newCatType, setNewCatType] = useState<TxType>("지출");
  const [newCatName, setNewCatName] = useState("");

  const actuals = useMemo(() => {
    const map: Record<string, number> = {};
    for (const e of entries) {
      if (e.date.startsWith(String(fiscalYear))) {
        map[e.category] = (map[e.category] || 0) + e.amount;
      }
    }
    return map;
  }, [entries, fiscalYear]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    onAddCategory(newCatType, trimmed);
    setNewCatName("");
  };

  const renderSection = (title: string, type: TxType, categories: string[]) => (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="mb-4 text-sm font-bold text-slate-900">{title}</h3>
      <div className="space-y-4">
        {categories.map((cat) => {
          const budget = budgets[cat] || 0;
          const actual = actuals[cat] || 0;
          const pct = budget > 0 ? Math.min(100, Math.round((actual / budget) * 100)) : 0;
          const isOver = budget > 0 && actual > budget;

          return (
            <div key={cat} className="rounded-lg border border-slate-100 bg-slate-50/60 p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-800">{cat}</span>
                  <button
                    type="button"
                    title="계정과목 삭제"
                    onClick={() => {
                      if (confirm(`'${cat}' 계정과목을 삭제하시겠습니까?`)) {
                        onRemoveCategory(type, cat);
                      }
                    }}
                    className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-500">연간 예산:</span>
                  <input
                    type="number"
                    min="0"
                    step="10000"
                    value={budget}
                    onChange={(e) =>
                      onUpdateBudget(cat, Number(e.target.value) || 0)
                    }
                    className="w-32 rounded border border-slate-300 bg-white px-2 py-1 text-right font-medium"
                  />
                  <span className="text-slate-500">원</span>
                </div>
              </div>

              <div className="mb-1 flex justify-between text-xs">
                <span className="text-slate-600">
                  실적: <strong>{formatKRW(actual)}</strong>
                </span>
                <span
                  className={`font-bold ${
                    isOver ? "text-rose-600" : "text-slate-700"
                  }`}
                >
                  {budget > 0 ? `${Math.round((actual / budget) * 100)}%` : "예산 미설정"}
                </span>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`h-full rounded-full transition-all ${
                    type === "수입"
                      ? "bg-emerald-500"
                      : isOver
                        ? "bg-rose-600"
                        : "bg-blue-500"
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* 계정과목 추가 */}
      <form
        onSubmit={handleAdd}
        className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
      >
        <span className="text-xs font-bold text-slate-700">새 계정과목 추가:</span>
        <select
          value={newCatType}
          onChange={(e) => setNewCatType(e.target.value as TxType)}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium"
        >
          <option value="수입">수입</option>
          <option value="지출">지출</option>
        </select>
        <input
          type="text"
          placeholder="계정과목명 입력 (예: 청년부수련회)"
          value={newCatName}
          onChange={(e) => setNewCatName(e.target.value)}
          className="w-60 rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
        >
          <Plus className="h-3.5 w-3.5" />
          추가
        </button>
      </form>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {renderSection(`${fiscalYear}년 수입 예산 대비 실적`, "수입", incomeCategories)}
        {renderSection(`${fiscalYear}년 지출 예산 대비 실적`, "지출", expenseCategories)}
      </div>
    </div>
  );
}
