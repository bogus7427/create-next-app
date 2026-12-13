"use client";

import { useState, useMemo } from "react";
import { Search, Printer, X } from "lucide-react";
import { LedgerEntry } from "@/types/finance";
import { formatKRW } from "@/lib/storage";

interface DonorsTabProps {
  entries: LedgerEntry[];
  fiscalYear: number;
  churchName: string;
}

export default function DonorsTab({
  entries,
  fiscalYear,
  churchName,
}: DonorsTabProps) {
  const [search, setSearch] = useState("");
  const [selectedDonor, setSelectedDonor] = useState<string | null>(null);

  const donorStats = useMemo(() => {
    const map: Record<
      string,
      { total: number; count: number; byCategory: Record<string, number> }
    > = {};

    for (const e of entries) {
      if (e.type !== "수입" || !e.date.startsWith(String(fiscalYear))) continue;
      const name = e.personOrVendor || "무명";
      if (!map[name]) {
        map[name] = { total: 0, count: 0, byCategory: {} };
      }
      map[name].total += e.amount;
      map[name].count += 1;
      map[name].byCategory[e.category] =
        (map[name].byCategory[e.category] || 0) + e.amount;
    }

    const kw = search.trim().toLowerCase();
    return Object.entries(map)
      .filter(([name]) => !kw || name.toLowerCase().includes(kw))
      .sort((a, b) => b[1].total - a[1].total);
  }, [entries, fiscalYear, search]);

  const selectedDetail = useMemo(() => {
    if (!selectedDonor) return null;
    const found = donorStats.find(([name]) => name === selectedDonor);
    if (!found) return null;
    return { name: found[0], ...found[1] };
  }, [selectedDonor, donorStats]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            {fiscalYear}년 헌금자별 집계 및 기부금 영수증
          </h2>
          <p className="text-xs text-slate-500">
            성도별 연간 헌금 합계를 조회하고 연말정산용 기부금 영수증을 출력할 수 있습니다.
          </p>
        </div>
        <div className="relative">
          <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="헌금자 이름 검색"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-xs focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
            <tr>
              <th className="px-4 py-3">헌금자</th>
              <th className="px-4 py-3 text-center">헌금 횟수</th>
              <th className="px-4 py-3 text-right">연간 합계</th>
              <th className="px-4 py-3 text-center">기부금 영수증</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {donorStats.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-4 py-10 text-center text-xs text-slate-400"
                >
                  조회된 헌금 내역이 없습니다.
                </td>
              </tr>
            ) : (
              donorStats.map(([name, stat]) => (
                <tr key={name} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-xs font-bold text-slate-800">
                    {name}
                  </td>
                  <td className="px-4 py-3 text-center text-xs text-slate-600">
                    {stat.count}회
                  </td>
                  <td className="px-4 py-3 text-right text-xs font-bold text-emerald-700">
                    {formatKRW(stat.total)}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      type="button"
                      onClick={() => setSelectedDonor(name)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      영수증 발급
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* 기부금 영수증 미리보기 모달 */}
      {selectedDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-2xl">
            <div className="no-print mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="text-sm font-bold text-slate-800">
                기부금 영수증 미리보기
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                >
                  <Printer className="h-3.5 w-3.5" />
                  인쇄하기
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDonor(null)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="space-y-4 rounded-lg border border-slate-300 p-6 text-slate-900">
              <div className="text-center">
                <h3 className="text-xl font-bold tracking-widest">
                  기 부 금 영 수 증
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  ({fiscalYear}년 귀속 연말정산용)
                </p>
              </div>

              <div className="space-y-2 border-y border-slate-200 py-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">기부자 성명</span>
                  <span className="font-bold">{selectedDetail.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">기부처 (종교단체)</span>
                  <span className="font-bold">{churchName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">기부 기간</span>
                  <span>
                    {fiscalYear}-01-01 ~ {fiscalYear}-12-31
                  </span>
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-bold text-slate-700">
                  헌금 항목별 내역
                </p>
                <div className="space-y-1 text-xs">
                  {Object.entries(selectedDetail.byCategory).map(
                    ([cat, amt]) => (
                      <div key={cat} className="flex justify-between">
                        <span className="text-slate-600">{cat}</span>
                        <span>{formatKRW(amt)}</span>
                      </div>
                    ),
                  )}
                </div>
                <div className="mt-3 flex justify-between border-t border-slate-200 pt-2 text-sm font-bold">
                  <span>총 기부금액</span>
                  <span className="text-blue-700">
                    {formatKRW(selectedDetail.total)}
                  </span>
                </div>
              </div>

              <p className="pt-4 text-center text-xs text-slate-600">
                위 금액을 정히 영수하였음을 증명합니다.
              </p>
              <p className="text-right text-xs font-bold text-slate-800">
                {churchName} 재정부
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
