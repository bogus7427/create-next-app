"use client";

import { useState, useMemo } from "react";
import * as XLSX from "xlsx";
import {
  PlusCircle,
  Search,
  Download,
  Trash2,
  CheckCircle2,
  Circle,
} from "lucide-react";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  LedgerEntry,
  RECEIPT_TYPES,
  ReceiptType,
  TxType,
} from "@/types/finance";
import { formatKRW } from "@/lib/storage";

interface LedgerMainTabProps {
  entries: LedgerEntry[];
  onAddEntry: (entry: Omit<LedgerEntry, "id">) => void;
  onUpdateEntry: (entry: LedgerEntry) => void;
  onDeleteEntry: (id: string) => void;
}

export default function LedgerMainTab({
  entries,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
}: LedgerMainTabProps) {
  // 전표 입력 폼 상태
  const [date, setDate] = useState("2026-12-13");
  const [type, setType] = useState<TxType>("수입");
  const [category, setCategory] = useState(INCOME_CATEGORIES[0]);
  const [personOrVendor, setPersonOrVendor] = useState("");
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("");
  const [receiptType, setReceiptType] = useState<ReceiptType>("미첨부");
  const [approvalNo, setApprovalNo] = useState("");
  const [receiptVerified, setReceiptVerified] = useState(false);

  // 필터 상태
  const [startDate, setStartDate] = useState("2026-01-01");
  const [endDate, setEndDate] = useState("2026-12-31");
  const [filterType, setFilterType] = useState<"전체" | TxType>("전체");
  const [filterVerified, setFilterVerified] = useState<
    "전체" | "확인" | "미확인" | "현금영수증-미확인" | "현금영수증-전체"
  >("전체");
  const [searchKeyword, setSearchKeyword] = useState("");

  const categories = type === "수입" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleTypeChange = (next: TxType) => {
    setType(next);
    setCategory(
      next === "수입" ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0],
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount.replace(/,/g, ""));
    if (!date || !category || !numAmount || numAmount <= 0) {
      alert("일자, 계정과목, 올바른 금액을 입력해주세요.");
      return;
    }
    onAddEntry({
      date,
      type,
      category,
      personOrVendor:
        personOrVendor.trim() || (type === "수입" ? "무명" : "미지정"),
      amount: numAmount,
      memo: memo.trim(),
      receiptType,
      approvalNo: approvalNo.trim(),
      receiptVerified,
    });
    setAmount("");
    setMemo("");
    setPersonOrVendor("");
    setApprovalNo("");
    setReceiptVerified(false);
  };

  const filteredEntries = useMemo(() => {
    const kw = searchKeyword.trim().toLowerCase();
    return entries
      .filter((item) => {
        if (startDate && item.date < startDate) return false;
        if (endDate && item.date > endDate) return false;
        if (filterType !== "전체" && item.type !== filterType) return false;
        if (filterVerified === "확인" && !item.receiptVerified) return false;
        if (filterVerified === "미확인" && item.receiptVerified) return false;
        if (
          filterVerified === "현금영수증-미확인" &&
          (!item.receiptType.startsWith("현금영수증") || item.receiptVerified)
        ) {
          return false;
        }
        if (
          filterVerified === "현금영수증-전체" &&
          !item.receiptType.startsWith("현금영수증")
        ) {
          return false;
        }
        if (kw) {
          const hay =
            `${item.category} ${item.personOrVendor} ${item.memo} ${item.approvalNo} ${item.receiptType}`.toLowerCase();
          if (!hay.includes(kw)) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [entries, startDate, endDate, filterType, filterVerified, searchKeyword]);

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const e of filteredEntries) {
      if (e.type === "수입") income += e.amount;
      else expense += e.amount;
    }
    return { income, expense, balance: income - expense };
  }, [filteredEntries]);

  const handleExportExcel = () => {
    const rows = filteredEntries.map((e) => ({
      일자: e.date,
      구분: e.type,
      계정과목: e.category,
      "성명/거래처": e.personOrVendor,
      금액: e.amount,
      적요: e.memo,
      증빙구분: e.receiptType,
      승인번호: e.approvalNo,
      증빙확인: e.receiptVerified ? "확인" : "미확인",
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "전표원장");
    XLSX.writeFile(wb, `다산교회_전표원장_${startDate}_${endDate}.xlsx`);
  };

  return (
    <div className="space-y-6">
      {/* 전표 입력 폼 */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900">
          <PlusCircle className="h-5 w-5 text-blue-600" />
          전표 입력
        </h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              일자
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              구분
            </label>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
              {(["수입", "지출"] as TxType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => handleTypeChange(t)}
                  className={`rounded-md py-1.5 text-xs font-bold transition ${
                    type === t
                      ? t === "수입"
                        ? "bg-emerald-600 text-white"
                        : "bg-rose-600 text-white"
                      : "text-slate-600"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              계정과목
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              성명/거래처
            </label>
            <input
              type="text"
              placeholder={type === "수입" ? "성명 (미입력시 무명)" : "거래처명"}
              value={personOrVendor}
              onChange={(e) => setPersonOrVendor(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              금액 (원)
            </label>
            <input
              type="number"
              min="1"
              placeholder="100000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              증빙구분
            </label>
            <select
              value={receiptType}
              onChange={(e) => setReceiptType(e.target.value as ReceiptType)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {RECEIPT_TYPES.map((rt) => (
                <option key={rt} value={rt}>
                  {rt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              승인번호
            </label>
            <input
              type="text"
              placeholder="승인번호 (선택)"
              value={approvalNo}
              onChange={(e) => setApprovalNo(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              적요 및 증빙확인
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="적요"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <label className="flex shrink-0 cursor-pointer items-center gap-1 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={receiptVerified}
                  onChange={(e) => setReceiptVerified(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                확인
              </label>
              <button
                type="submit"
                className="shrink-0 rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white hover:bg-blue-700"
              >
                등록
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* 필터 및 엑셀 내보내기 */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <span className="text-xs text-slate-400">~</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />

            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as "전체" | TxType)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium"
            >
              <option value="전체">구분: 전체</option>
              <option value="수입">수입</option>
              <option value="지출">지출</option>
            </select>

            <select
              value={filterVerified}
              onChange={(e) =>
                setFilterVerified(
                  e.target.value as
                    | "전체"
                    | "확인"
                    | "미확인"
                    | "현금영수증-미확인"
                    | "현금영수증-전체",
                )
              }
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium"
            >
              <option value="전체">증빙확인: 전체</option>
              <option value="확인">확인</option>
              <option value="미확인">미확인</option>
              <option value="현금영수증-미확인">현금영수증 미확인</option>
              <option value="현금영수증-전체">현금영수증 전체</option>
            </select>

            <div className="relative">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="계정, 성명, 적요, 승인번호"
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                className="rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-xs"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <Download className="h-3.5 w-3.5" />
            엑셀 내보내기 ({filteredEntries.length}건)
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-4 border-t border-slate-100 pt-3 text-xs">
          <span className="text-slate-500">
            조회 <strong>{filteredEntries.length}</strong>건
          </span>
          <span className="text-emerald-700">
            수입: <strong>{formatKRW(summary.income)}</strong>
          </span>
          <span className="text-rose-700">
            지출: <strong>{formatKRW(summary.expense)}</strong>
          </span>
          <span className="text-blue-700">
            잔액: <strong>{formatKRW(summary.balance)}</strong>
          </span>
        </div>
      </div>

      {/* 원장 테이블 */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 font-semibold text-slate-600">
              <tr>
                <th className="px-3 py-3">일자</th>
                <th className="px-3 py-3">구분</th>
                <th className="px-3 py-3">계정과목</th>
                <th className="px-3 py-3">성명/거래처</th>
                <th className="px-3 py-3 text-right">금액</th>
                <th className="px-3 py-3">증빙구분</th>
                <th className="px-3 py-3">승인번호</th>
                <th className="px-3 py-3 text-center">증빙확인</th>
                <th className="px-3 py-3">적요</th>
                <th className="px-3 py-3 text-center">삭제</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredEntries.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-4 py-10 text-center text-slate-400"
                  >
                    조회된 전표가 없습니다.
                  </td>
                </tr>
              ) : (
                filteredEntries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                      {entry.date}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          entry.type === "수입"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-rose-100 text-rose-700"
                        }`}
                      >
                        {entry.type}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 font-medium text-slate-800">
                      {entry.category}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">
                      {entry.personOrVendor}
                    </td>
                    <td
                      className={`whitespace-nowrap px-3 py-2.5 text-right font-bold ${
                        entry.type === "수입"
                          ? "text-emerald-700"
                          : "text-rose-700"
                      }`}
                    >
                      {formatKRW(entry.amount)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                      {entry.receiptType}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-slate-500">
                      {entry.approvalNo || "-"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateEntry({
                            ...entry,
                            receiptVerified: !entry.receiptVerified,
                          })
                        }
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          entry.receiptVerified
                            ? "bg-blue-50 text-blue-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {entry.receiptVerified ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" /> 확인
                          </>
                        ) : (
                          <>
                            <Circle className="h-3.5 w-3.5" /> 미확인
                          </>
                        )}
                      </button>
                    </td>
                    <td className="max-w-[180px] truncate px-3 py-2.5 text-slate-500">
                      {entry.memo}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm("이 전표를 삭제하시겠습니까?")) {
                            onDeleteEntry(entry.id);
                          }
                        }}
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
