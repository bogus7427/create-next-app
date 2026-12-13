"use client";

import { useMemo } from "react";
import { Printer } from "lucide-react";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  LedgerEntry,
} from "@/types/finance";
import { formatKRW } from "@/lib/storage";

interface SettlementTabProps {
  entries: LedgerEntry[];
}

export default function SettlementTab({ entries }: SettlementTabProps) {
  const { incomeRows, expenseRows, totalIncome, totalExpense, balance } =
    useMemo(() => {
      const incMap: Record<string, number> = {};
      const expMap: Record<string, number> = {};

      for (const e of entries) {
        if (e.type === "수입") {
          incMap[e.category] = (incMap[e.category] || 0) + e.amount;
        } else {
          expMap[e.category] = (expMap[e.category] || 0) + e.amount;
        }
      }

      const incKeys = Array.from(
        new Set([...INCOME_CATEGORIES, ...Object.keys(incMap)]),
      );
      const expKeys = Array.from(
        new Set([...EXPENSE_CATEGORIES, ...Object.keys(expMap)]),
      );

      const iRows = incKeys.map((cat) => ({
        category: cat,
        amount: incMap[cat] || 0,
      }));
      const eRows = expKeys.map((cat) => ({
        category: cat,
        amount: expMap[cat] || 0,
      }));

      const tInc = iRows.reduce((s, r) => s + r.amount, 0);
      const tExp = eRows.reduce((s, r) => s + r.amount, 0);

      return {
        incomeRows: iRows,
        expenseRows: eRows,
        totalIncome: tInc,
        totalExpense: tExp,
        balance: tInc - tExp,
      };
    }, [entries]);

  return (
    <div className="space-y-6">
      {/* 인쇄 전용 공식 결산표 헤더 및 결재란 */}
      <div className="hidden border-b-2 border-slate-800 pb-4 print:block">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              다산교회 재정 결산표
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              출력일: {new Date().toISOString().slice(0, 10)} | 총 전표:{" "}
              {entries.length}건
            </p>
          </div>
          <table className="border-collapse border border-slate-400 text-center text-xs">
            <thead>
              <tr className="bg-slate-100">
                <th className="w-16 border border-slate-400 py-1">담당</th>
                <th className="w-16 border border-slate-400 py-1">재정부장</th>
                <th className="w-16 border border-slate-400 py-1">담임목사</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="h-12 border border-slate-400" />
                <td className="h-12 border border-slate-400" />
                <td className="h-12 border border-slate-400" />
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center justify-between print:hidden">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            다산교회 계정별 결산표
          </h2>
          <p className="text-xs text-slate-500">
            전체 전표 {entries.length}건 기준 수입·지출 결산 요약
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="no-print inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50"
        >
          <Printer className="h-4 w-4" />
          결산표 인쇄
        </button>
      </div>

      {/* 요약 카드 */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">총 수입</p>
          <p className="mt-1 text-xl font-bold text-emerald-700">
            {formatKRW(totalIncome)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">총 지출</p>
          <p className="mt-1 text-xl font-bold text-rose-700">
            {formatKRW(totalExpense)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">차인 잔액</p>
          <p
            className={`mt-1 text-xl font-bold ${
              balance >= 0 ? "text-blue-700" : "text-rose-700"
            }`}
          >
            {formatKRW(balance)}
          </p>
        </div>
      </div>

      {/* 수입 / 지출 계정별 표 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 bg-emerald-50/70 px-4 py-3">
            <h3 className="text-sm font-bold text-emerald-900">수입 결산</h3>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-600">
              <tr>
                <th className="px-4 py-2.5 text-left">계정과목</th>
                <th className="px-4 py-2.5 text-right">금액</th>
                <th className="px-4 py-2.5 text-right">비중</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {incomeRows.map((row) => (
                <tr key={row.category}>
                  <td className="px-4 py-2.5 font-medium text-slate-800">
                    {row.category}
                  </td>
                  <td className="px-4 py-2.5 text-right font-semibold text-slate-700">
                    {formatKRW(row.amount)}
                  </td>
                  <td className="px-4 py-2.5 text-right text-slate-500">
                    {totalIncome > 0
                      ? `${((row.amount / totalIncome) * 100).toFixed(1)}%`
                      : "0.0%"}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-slate-200 bg-slate-50 text-xs font-bold">
              <tr>
                <td className="px-4 py-3">수입 합계</td>
                <td className="px-4 py-3 text-right text-emerald-700">
                  {formatKRW(totalIncome)}
                </td>
                <td className="px-4 py-3 text-right">100%</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 bg-rose-50/70 px-4 py-3">
            <h3 className="text-sm font-bold text-rose-900">지출 결산</h3>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-600">
              <tr>
                <th className="px-4 py-2.5 text-left">계정과목</th>
                <th className="px-4 py-2.5 text-right">금액</th>
                <th className="px-4 py-2.5 text-right">비중</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {expenseRows.map((row) => (
                <tr key={row.category}>
                  <td className="px-4 py-2.5 font-medium text-slate-800">
                    {row.category}
                  </td>
                  <td className="px-4 py-2.5 text-right font-semibold text-slate-700">
                    {formatKRW(row.amount)}
                  </td>
                  <td className="px-4 py-2.5 text-right text-slate-500">
                    {totalExpense > 0
                      ? `${((row.amount / totalExpense) * 100).toFixed(1)}%`
                      : "0.0%"}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-slate-200 bg-slate-50 text-xs font-bold">
              <tr>
                <td className="px-4 py-3">지출 합계</td>
                <td className="px-4 py-3 text-right text-rose-700">
                  {formatKRW(totalExpense)}
                </td>
                <td className="px-4 py-3 text-right">100%</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
