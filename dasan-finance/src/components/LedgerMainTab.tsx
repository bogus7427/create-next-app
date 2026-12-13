"use client";

import { useState, useMemo, useRef } from "react";
import * as XLSX from "xlsx";
import {
  PlusCircle,
  Search,
  Download,
  Upload,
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
  onAddEntry: (entry: Omit<LedgerEntry, "id">) => Promise<boolean>;
  onImportEntries: (entries: Omit<LedgerEntry, "id">[]) => Promise<boolean>;
  onUpdateEntry: (entry: LedgerEntry) => void;
  onDeleteEntry: (id: string) => void;
}

export default function LedgerMainTab({
  entries,
  onAddEntry,
  onImportEntries,
  onUpdateEntry,
  onDeleteEntry,
}: LedgerMainTabProps) {
  const excelUploadRef = useRef<HTMLInputElement>(null);
  // 전표 입력 폼 상태
  const [date, setDate] = useState("2027-01-01");
  const [type, setType] = useState<TxType>("수입");
  const [category, setCategory] = useState(INCOME_CATEGORIES[0]);
  const [personOrVendor, setPersonOrVendor] = useState("");
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("");
  const [receiptType, setReceiptType] = useState<ReceiptType>("미첨부");
  const [approvalNo, setApprovalNo] = useState("");
  const [receiptVerified, setReceiptVerified] = useState(false);

  // 필터 상태
  const [startDate, setStartDate] = useState("2027-01-01");
  const [endDate, setEndDate] = useState("2027-12-31");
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount.replace(/,/g, ""));
    if (!date || !category || !numAmount || numAmount <= 0) {
      alert("일자, 계정과목, 올바른 금액을 입력해주세요.");
      return;
    }
    const saved = await onAddEntry({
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
    if (!saved) return;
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
    const wb = XLSX.utils.book_new();

    // 1) 전표원장 시트 (제목 + 헤더 + 데이터 + SUM/COUNTA 수식 합계행)
    const aoa: (string | number | XLSX.CellObject)[][] = [
      ["다산교회 재정 전표원장", "", "", "", "", "", "", "", ""],
      [`조회기간: ${startDate} ~ ${endDate}`, "", "", "", "", "", "", "", ""],
      [],
      [
        "일자",
        "구분",
        "계정과목",
        "성명/거래처",
        "금액",
        "적요",
        "증빙구분",
        "승인번호",
        "증빙확인",
      ],
      ...filteredEntries.map((e) => [
        e.date,
        e.type,
        e.category,
        e.personOrVendor,
        e.amount,
        e.memo,
        e.receiptType,
        e.approvalNo,
        e.receiptVerified ? "확인" : "미확인",
      ]),
    ];

    const dataStartRow = 5;
    const dataEndRow = 4 + filteredEntries.length;
    const sumRowIdx = dataEndRow + 1;

    if (filteredEntries.length > 0) {
      aoa.push([
        "합계",
        { t: "n", f: `COUNTA(A${dataStartRow}:A${dataEndRow})` },
        "",
        "",
        { t: "n", f: `SUM(E${dataStartRow}:E${dataEndRow})` },
        {
          t: "n",
          f: `SUMIF(B${dataStartRow}:B${dataEndRow},"수입",E${dataStartRow}:E${dataEndRow})`,
        },
        {
          t: "n",
          f: `SUMIF(B${dataStartRow}:B${dataEndRow},"지출",E${dataStartRow}:E${dataEndRow})`,
        },
        "",
        "",
      ]);
    }

    const wsLedger = XLSX.utils.aoa_to_sheet(aoa);
    wsLedger["!cols"] = [
      { wch: 12 },
      { wch: 8 },
      { wch: 16 },
      { wch: 16 },
      { wch: 14 },
      { wch: 24 },
      { wch: 20 },
      { wch: 16 },
      { wch: 10 },
    ];
    XLSX.utils.book_append_sheet(wb, wsLedger, "전표원장");

    // 2) 계정별_결산요약 시트 (전표원장 시트를 참조하는 SUMIFS 수식)
    const rangeEnd = Math.max(dataStartRow, dataEndRow);
    const summaryAoa: (string | number | XLSX.CellObject)[][] = [
      ["다산교회 계정별 결산 요약표", "", ""],
      [`기준기간: ${startDate} ~ ${endDate}`, "", ""],
      [],
      ["구분", "계정과목", "합계금액"],
      ...INCOME_CATEGORIES.map((cat, idx) => [
        "수입",
        cat,
        {
          t: "n" as const,
          f: `SUMIFS(전표원장!E${dataStartRow}:E${rangeEnd},전표원장!B${dataStartRow}:B${rangeEnd},"수입",전표원장!C${dataStartRow}:C${rangeEnd},B${5 + idx})`,
        },
      ]),
    ];

    const incStart = 5;
    const incEnd = 4 + INCOME_CATEGORIES.length;
    const incTotalRow = incEnd + 1;
    summaryAoa.push([
      "수입소계",
      "",
      { t: "n" as const, f: `SUM(C${incStart}:C${incEnd})` },
    ]);

    const expStart = incTotalRow + 1;
    EXPENSE_CATEGORIES.forEach((cat, idx) => {
      summaryAoa.push([
        "지출",
        cat,
        {
          t: "n" as const,
          f: `SUMIFS(전표원장!E${dataStartRow}:E${rangeEnd},전표원장!B${dataStartRow}:B${rangeEnd},"지출",전표원장!C${dataStartRow}:C${rangeEnd},B${expStart + idx})`,
        },
      ]);
    });

    const expEnd = expStart + EXPENSE_CATEGORIES.length - 1;
    const expTotalRow = expEnd + 1;
    summaryAoa.push([
      "지출소계",
      "",
      { t: "n" as const, f: `SUM(C${expStart}:C${expEnd})` },
    ]);
    summaryAoa.push([
      "차인잔액",
      "",
      { t: "n" as const, f: `C${incTotalRow}-C${expTotalRow}` },
    ]);

    const wsSummary = XLSX.utils.aoa_to_sheet(summaryAoa);
    wsSummary["!cols"] = [{ wch: 12 }, { wch: 18 }, { wch: 16 }];
    XLSX.utils.book_append_sheet(wb, wsSummary, "계정별_결산요약");

    void sumRowIdx;
    XLSX.writeFile(wb, `다산교회_전표원장_${startDate}_${endDate}.xlsx`);
  };

  const handleImportExcel = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const data = new Uint8Array(evt.target?.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws);
        const parsed: Omit<LedgerEntry, "id">[] = [];
        for (const r of rows) {
          const rDate = String(r["일자"] ?? r["날짜"] ?? "").trim();
          const rawType = String(r["구분"] ?? "").trim();
          if (rDate === "합계" || (rawType !== "수입" && rawType !== "지출")) {
            continue;
          }
          const rCat = String(r["계정과목"] ?? "").trim();
          const rPerson = String(
            r["성명/거래처"] ?? r["헌금자/거래처"] ?? r["성명"] ?? "무명",
          ).trim();
          const rAmount = Number(
            String(r["금액"] ?? "0").replace(/[^0-9.-]/g, ""),
          );
          const rMemo = String(r["적요"] ?? r["비고"] ?? "").trim();
          const rReceipt = String(r["증빙구분"] ?? "미첨부").trim();
          const rApproval = String(r["승인번호"] ?? "").trim();
          const rVerified =
            String(r["증빙확인"] ?? "").trim() === "확인" ||
            rawType === "수입";

          if (rDate && rCat && rAmount > 0) {
            parsed.push({
              date: rDate,
              type: rawType as TxType,
              category: rCat,
              personOrVendor: rPerson,
              amount: Math.abs(Math.round(rAmount)),
              memo: rMemo,
              receiptType: (RECEIPT_TYPES as string[]).includes(rReceipt)
                ? (rReceipt as ReceiptType)
                : "미첨부",
              approvalNo: rApproval,
              receiptVerified: rVerified,
            });
          }
        }
        if (parsed.length === 0) {
          alert("업로드할 유효한 전표 데이터를 찾지 못했습니다.");
        } else if (await onImportEntries(parsed)) {
          alert(`${parsed.length}건의 기존 자료를 원장에 업로드했습니다.`);
        }
      } catch {
        alert("엑셀 파일을 읽는 중 오류가 발생했습니다.");
      }
      if (excelUploadRef.current) excelUploadRef.current.value = "";
    };
    reader.readAsArrayBuffer(file);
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

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => excelUploadRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Upload className="h-3.5 w-3.5" />
              기존 자료 업로드
            </button>
            <input
              ref={excelUploadRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleImportExcel}
              className="hidden"
            />
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <Download className="h-3.5 w-3.5" />
              엑셀 내보내기 ({filteredEntries.length}건)
            </button>
          </div>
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
