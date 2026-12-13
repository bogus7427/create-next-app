"use client";

import { useState, useMemo, useRef } from "react";
import * as XLSX from "xlsx";
import {
  PlusCircle,
  Search,
  Trash2,
  Edit3,
  Copy,
  Download,
  Upload,
  FileSpreadsheet,
  X,
} from "lucide-react";
import { LedgerEntry, TxType } from "@/types/finance";
import { formatKRW } from "@/lib/storage";

interface LedgerTabProps {
  entries: LedgerEntry[];
  incomeCategories: string[];
  expenseCategories: string[];
  onAddEntry: (entry: Omit<LedgerEntry, "id">) => void;
  onUpdateEntry: (entry: LedgerEntry) => void;
  onDeleteEntry: (id: string) => void;
  onBulkAddEntries: (entries: Omit<LedgerEntry, "id">[]) => void;
}

export default function LedgerTab({
  entries,
  incomeCategories,
  expenseCategories,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
  onBulkAddEntries,
}: LedgerTabProps) {
  // 입력 폼 상태
  const [date, setDate] = useState("2026-12-13");
  const [type, setType] = useState<TxType>("수입");
  const [category, setCategory] = useState(incomeCategories[0] || "주일헌금");
  const [personOrVendor, setPersonOrVendor] = useState("");
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("");

  // 수정 모달 상태
  const [editingEntry, setEditingEntry] = useState<LedgerEntry | null>(null);

  // 필터 & 정렬 상태
  const [filterType, setFilterType] = useState<"전체" | TxType>("전체");
  const [filterCategory, setFilterCategory] = useState("전체");
  const [searchKeyword, setSearchKeyword] = useState("");
  const [startDate, setStartDate] = useState("2026-01-01");
  const [endDate, setEndDate] = useState("2026-12-31");
  const [sortBy, setSortBy] = useState<"date-desc" | "date-asc" | "amount-desc">(
    "date-desc",
  );

  const fileInputRef = useRef<HTMLInputElement>(null);

  const currentCategories =
    type === "수입" ? incomeCategories : expenseCategories;

  const handleTypeChange = (nextType: TxType) => {
    setType(nextType);
    const list = nextType === "수입" ? incomeCategories : expenseCategories;
    setCategory(list[0] || "");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount.replace(/,/g, ""));
    if (!date || !category || !numAmount || numAmount <= 0) {
      alert("날짜, 계정과목, 올바른 금액을 입력해주세요.");
      return;
    }
    onAddEntry({
      date,
      type,
      category,
      personOrVendor: personOrVendor.trim() || (type === "수입" ? "무명" : "미지정"),
      amount: numAmount,
      memo: memo.trim(),
    });
    setAmount("");
    setMemo("");
    setPersonOrVendor("");
  };

  const handleDuplicate = (entry: LedgerEntry) => {
    onAddEntry({
      date: entry.date,
      type: entry.type,
      category: entry.category,
      personOrVendor: entry.personOrVendor,
      amount: entry.amount,
      memo: entry.memo ? `${entry.memo} (복사)` : "(복사)",
    });
  };

  const filteredEntries = useMemo(() => {
    const kw = searchKeyword.trim().toLowerCase();
    const list = entries.filter((item) => {
      if (filterType !== "전체" && item.type !== filterType) return false;
      if (filterCategory !== "전체" && item.category !== filterCategory)
        return false;
      if (startDate && item.date < startDate) return false;
      if (endDate && item.date > endDate) return false;
      if (kw) {
        const hay =
          `${item.category} ${item.personOrVendor} ${item.memo}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "date-desc") return b.date.localeCompare(a.date);
      if (sortBy === "date-asc") return a.date.localeCompare(b.date);
      return b.amount - a.amount;
    });
  }, [
    entries,
    filterType,
    filterCategory,
    startDate,
    endDate,
    searchKeyword,
    sortBy,
  ]);

  const filteredTotals = useMemo(() => {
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
      날짜: e.date,
      구분: e.type,
      계정과목: e.category,
      "헌금자/거래처": e.personOrVendor,
      금액: e.amount,
      비고: e.memo,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "재정장부");
    XLSX.writeFile(wb, `다산교회_재정장부_${startDate}_${endDate}.xlsx`);
  };

  const handleDownloadTemplate = () => {
    const sample = [
      {
        날짜: "2026-12-20",
        구분: "수입",
        계정과목: "주일헌금",
        "헌금자/거래처": "무명",
        금액: 1000000,
        비고: "주일예배 헌금",
      },
      {
        날짜: "2026-12-20",
        구분: "지출",
        계정과목: "관리유지비",
        "헌금자/거래처": "다산마트",
        금액: 50000,
        비고: "소모품 구입",
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "업로드양식");
    XLSX.writeFile(wb, "다산교회_전표업로드_양식.xlsx");
  };

  const handleImportExcel = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target?.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws);
        const parsed: Omit<LedgerEntry, "id">[] = [];
        for (const r of rows) {
          const rDate = String(r["날짜"] || "").trim();
          const rType = String(r["구분"] || "").trim() as TxType;
          const rCat = String(r["계정과목"] || "").trim();
          const rPerson = String(r["헌금자/거래처"] || "무명").trim();
          const rAmount = Number(String(r["금액"] || "0").replace(/,/g, ""));
          const rMemo = String(r["비고"] || "").trim();
          if (
            rDate &&
            (rType === "수입" || rType === "지출") &&
            rCat &&
            rAmount > 0
          ) {
            parsed.push({
              date: rDate,
              type: rType,
              category: rCat,
              personOrVendor: rPerson,
              amount: rAmount,
              memo: rMemo,
            });
          }
        }
        if (parsed.length === 0) {
          alert("유효한 전표 데이터를 찾지 못했습니다. 샘플 양식을 확인해주세요.");
        } else {
          onBulkAddEntries(parsed);
          alert(`${parsed.length}건의 전표를 일괄 등록했습니다.`);
        }
      } catch {
        alert("엑셀 파일을 읽는 중 오류가 발생했습니다.");
      }
      if (fileInputRef.current) fileInputRef.current.value = "";
    };
    reader.readAsArrayBuffer(file);
  };

  const allCategories = useMemo(
    () => Array.from(new Set([...incomeCategories, ...expenseCategories])),
    [incomeCategories, expenseCategories],
  );

  return (
    <div className="space-y-6">
      {/* 전표 입력 폼 */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <PlusCircle className="h-5 w-5 text-blue-600" />
            새 전표 입력
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
              양식 받기
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Upload className="h-3.5 w-3.5 text-blue-600" />
              엑셀 일괄등록
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleImportExcel}
              className="hidden"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              날짜
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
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
                        ? "bg-emerald-600 text-white shadow-sm"
                        : "bg-rose-600 text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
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
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              {currentCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              {type === "수입" ? "헌금자" : "거래처"}
            </label>
            <input
              type="text"
              placeholder={type === "수입" ? "예: 홍길동 (미입력시 무명)" : "예: 다산마트"}
              value={personOrVendor}
              onChange={(e) => setPersonOrVendor(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              금액 (원)
            </label>
            <input
              type="number"
              min="1"
              step="1"
              placeholder="100000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              비고 (메모)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="적요 입력"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
              <button
                type="submit"
                className="shrink-0 rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-blue-700"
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
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium"
            >
              <option value="전체">계정과목: 전체</option>
              {allCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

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

            <div className="relative">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="헌금자, 거래처, 비고 검색"
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                className="rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-xs focus:border-blue-500 focus:outline-none"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(
                  e.target.value as "date-desc" | "date-asc" | "amount-desc",
                )
              }
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium"
            >
              <option value="date-desc">최신순</option>
              <option value="date-asc">과거순</option>
              <option value="amount-desc">금액 높은순</option>
            </select>
          </div>

          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
          >
            <Download className="h-3.5 w-3.5" />
            엑셀 다운로드 ({filteredEntries.length}건)
          </button>
        </div>

        {/* 조회 합계 요약 바 */}
        <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-xs">
          <span className="text-slate-500">
            조회 결과 <strong>{filteredEntries.length}</strong>건
          </span>
          <span className="text-emerald-700">
            수입 합계: <strong>{formatKRW(filteredTotals.income)}</strong>
          </span>
          <span className="text-rose-700">
            지출 합계: <strong>{formatKRW(filteredTotals.expense)}</strong>
          </span>
          <span className="text-blue-700">
            차액: <strong>{formatKRW(filteredTotals.balance)}</strong>
          </span>
        </div>
      </div>

      {/* 전표 테이블 */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">날짜</th>
                <th className="px-4 py-3">구분</th>
                <th className="px-4 py-3">계정과목</th>
                <th className="px-4 py-3">헌금자/거래처</th>
                <th className="px-4 py-3 text-right">금액</th>
                <th className="px-4 py-3">비고</th>
                <th className="px-4 py-3 text-center">관리</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredEntries.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-xs text-slate-400"
                  >
                    조건에 맞는 전표가 없습니다.
                  </td>
                </tr>
              ) : (
                filteredEntries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/80">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                      {entry.date}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          entry.type === "수입"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-rose-100 text-rose-700"
                        }`}
                      >
                        {entry.type}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-slate-800">
                      {entry.category}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                      {entry.personOrVendor}
                    </td>
                    <td
                      className={`whitespace-nowrap px-4 py-3 text-right text-xs font-bold ${
                        entry.type === "수입"
                          ? "text-emerald-700"
                          : "text-rose-700"
                      }`}
                    >
                      {entry.type === "수입" ? "+" : "-"}
                      {formatKRW(entry.amount)}
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-xs text-slate-500">
                      {entry.memo}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-center">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="수정"
                          onClick={() => setEditingEntry(entry)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-blue-600"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="복제"
                          onClick={() => handleDuplicate(entry)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-emerald-600"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="삭제"
                          onClick={() => {
                            if (confirm("이 전표를 삭제하시겠습니까?")) {
                              onDeleteEntry(entry.id);
                            }
                          }}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 전표 수정 모달 */}
      {editingEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">전표 수정</h3>
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  날짜
                </label>
                <input
                  type="date"
                  value={editingEntry.date}
                  onChange={(e) =>
                    setEditingEntry({ ...editingEntry, date: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  구분
                </label>
                <select
                  value={editingEntry.type}
                  onChange={(e) => {
                    const nextType = e.target.value as TxType;
                    const list =
                      nextType === "수입"
                        ? incomeCategories
                        : expenseCategories;
                    setEditingEntry({
                      ...editingEntry,
                      type: nextType,
                      category: list[0] || "",
                    });
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="수입">수입</option>
                  <option value="지출">지출</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  계정과목
                </label>
                <select
                  value={editingEntry.category}
                  onChange={(e) =>
                    setEditingEntry({
                      ...editingEntry,
                      category: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {(editingEntry.type === "수입"
                    ? incomeCategories
                    : expenseCategories
                  ).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  헌금자/거래처
                </label>
                <input
                  type="text"
                  value={editingEntry.personOrVendor}
                  onChange={(e) =>
                    setEditingEntry({
                      ...editingEntry,
                      personOrVendor: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  금액 (원)
                </label>
                <input
                  type="number"
                  value={editingEntry.amount}
                  onChange={(e) =>
                    setEditingEntry({
                      ...editingEntry,
                      amount: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  비고
                </label>
                <input
                  type="text"
                  value={editingEntry.memo}
                  onChange={(e) =>
                    setEditingEntry({ ...editingEntry, memo: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateEntry(editingEntry);
                  setEditingEntry(null);
                }}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
              >
                저장
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
