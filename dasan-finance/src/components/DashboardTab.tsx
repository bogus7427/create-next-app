"use client";

import { useMemo } from "react";
import { Printer, TrendingUp, TrendingDown, Wallet, FileText } from "lucide-react";
import { BudgetMap, LedgerEntry } from "@/types/finance";
import { formatKRW } from "@/lib/storage";

interface DashboardTabProps {
  entries: LedgerEntry[];
  budgets: BudgetMap;
  fiscalYear: number;
  churchName: string;
}

export default function DashboardTab({
  entries,
  budgets,
  fiscalYear,
  churchName,
}: DashboardTabProps) {
  const yearEntries = useMemo(
    () => entries.filter((e) => e.date.startsWith(String(fiscalYear))),
    [entries, fiscalYear],
  );

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const e of yearEntries) {
      if (e.type === "수입") income += e.amount;
      else expense += e.amount;
    }
    return { income, expense, balance: income - expense };
  }, [yearEntries]);

  const monthlyData = useMemo(() => {
    const months = Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      label: `${i + 1}월`,
      income: 0,
      expense: 0,
    }));
    for (const e of yearEntries) {
      const m = parseInt(e.date.slice(5, 7), 10);
      if (m >= 1 && m <= 12) {
        if (e.type === "수입") months[m - 1].income += e.amount;
        else months[m - 1].expense += e.amount;
      }
    }
    const maxVal = Math.max(
      1,
      ...months.map((m) => Math.max(m.income, m.expense)),
    );
    return { months, maxVal };
  }, [yearEntries]);

  const categoryBreakdown = useMemo(() => {
    const incomeMap: Record<string, number> = {};
    const expenseMap: Record<string, number> = {};
    for (const e of yearEntries) {
      if (e.type === "수입") {
        incomeMap[e.category] = (incomeMap[e.category] || 0) + e.amount;
      } else {
        expenseMap[e.category] = (expenseMap[e.category] || 0) + e.amount;
      }
    }
    const sortEntries = (m: Record<string, number>) =>
      Object.entries(m).sort((a, b) => b[1] - a[1]);

    return {
      income: sortEntries(incomeMap),
      expense: sortEntries(expenseMap),
    };
  }, [yearEntries]);

  const totalBudgetExpense = useMemo(
    () =>
      Object.entries(budgets)
        .filter(([cat]) =>
          yearEntries.some((e) => e.type === "지출" && e.category === cat),
        )
        .reduce((acc, [, v]) => acc + v, 0),
    [budgets, yearEntries],
  );

  return (
    <div className="space-y-6">
      {/* 상단 헤더 & 인쇄 버튼 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            {fiscalYear}년 {churchName} 재정 결산 대시보드
          </h2>
          <p className="text-xs text-slate-500">
            총 {yearEntries.length}건의 전표 기준 실시간 집계
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="no-print inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50"
        >
          <Printer className="h-4 w-4" />
          결산 보고서 인쇄
        </button>
      </div>

      {/* KPI 카드 */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>연간 총 수입</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700">
            {formatKRW(totals.income)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>연간 총 지출</span>
            <TrendingDown className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-700">
            {formatKRW(totals.expense)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>현재 잔액 (이월금 제외)</span>
            <Wallet className="h-4 w-4 text-blue-600" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold ${
              totals.balance >= 0 ? "text-blue-700" : "text-rose-700"
            }`}
          >
            {formatKRW(totals.balance)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>지출 예산 집행률</span>
            <FileText className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-800">
            {totalBudgetExpense > 0
              ? `${Math.round((totals.expense / totalBudgetExpense) * 100)}%`
              : "-"}
          </p>
        </div>
      </div>

      {/* 월별 수입/지출 막대 차트 */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800">
            월별 수입 · 지출 추이
          </h3>
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-sm bg-emerald-500" />
              수입
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-sm bg-rose-400" />
              지출
            </span>
          </div>
        </div>
        <div className="grid grid-cols-12 items-end gap-2 pt-4" style={{ height: 220 }}>
          {monthlyData.months.map((m) => {
            const incH = Math.round((m.income / monthlyData.maxVal) * 160);
            const expH = Math.round((m.expense / monthlyData.maxVal) * 160);
            return (
              <div key={m.month} className="flex flex-col items-center gap-1">
                <div className="flex w-full items-end justify-center gap-1" style={{ height: 165 }}>
                  <div
                    title={`수입: ${formatKRW(m.income)}`}
                    className="w-2.5 rounded-t bg-emerald-500 transition-all sm:w-3.5"
                    style={{ height: Math.max(incH, m.income > 0 ? 4 : 0) }}
                  />
                  <div
                    title={`지출: ${formatKRW(m.expense)}`}
                    className="w-2.5 rounded-t bg-rose-400 transition-all sm:w-3.5"
                    style={{ height: Math.max(expH, m.expense > 0 ? 4 : 0) }}
                  />
                </div>
                <span className="text-[11px] text-slate-500">{m.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 계정과목별 집계 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-sm font-bold text-slate-800">
            수입 계정과목별 현황
          </h3>
          {categoryBreakdown.income.length === 0 ? (
            <p className="text-xs text-slate-400">수입 내역이 없습니다.</p>
          ) : (
            <div className="space-y-3">
              {categoryBreakdown.income.map(([cat, amt]) => {
                const pct =
                  totals.income > 0 ? Math.round((amt / totals.income) * 100) : 0;
                return (
                  <div key={cat}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-medium text-slate-700">{cat}</span>
                      <span className="text-slate-600">
                        {formatKRW(amt)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-sm font-bold text-slate-800">
            지출 계정과목별 현황
          </h3>
          {categoryBreakdown.expense.length === 0 ? (
            <p className="text-xs text-slate-400">지출 내역이 없습니다.</p>
          ) : (
            <div className="space-y-3">
              {categoryBreakdown.expense.map(([cat, amt]) => {
                const pct =
                  totals.expense > 0
                    ? Math.round((amt / totals.expense) * 100)
                    : 0;
                return (
                  <div key={cat}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-medium text-slate-700">{cat}</span>
                      <span className="text-slate-600">
                        {formatKRW(amt)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-rose-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
