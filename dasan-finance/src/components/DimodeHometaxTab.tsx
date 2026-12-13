"use client";

import { useState, useRef } from "react";
import * as XLSX from "xlsx";
import { Upload, CheckCircle2, FileSpreadsheet } from "lucide-react";
import { LedgerEntry, ReceiptType, TxType } from "@/types/finance";
import { formatKRW } from "@/lib/storage";

interface DimodeHometaxTabProps {
  onImportEntries: (entries: Omit<LedgerEntry, "id">[]) => Promise<boolean>;
}

function normalizeDate(raw: unknown): string {
  const s = String(raw || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if (/^\d{4}\.\d{2}\.\d{2}$/.test(s)) return s.replace(/\./g, "-");
  if (/^\d{8}$/.test(s)) {
    return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
  }
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) {
    return d.toISOString().slice(0, 10);
  }
  return "2026-12-13";
}

function parseAmount(raw: unknown): number {
  const n = Number(String(raw || "0").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? Math.abs(Math.round(n)) : 0;
}

interface HometaxMapping {
  date: string;
  vendor: string;
  amount: string;
  approvalNo: string;
  usage: string;
  memo: string;
}

export default function DimodeHometaxTab({
  onImportEntries,
}: DimodeHometaxTabProps) {
  const [preview, setPreview] = useState<Omit<LedgerEntry, "id">[]>([]);
  const [sourceLabel, setSourceLabel] = useState<string>("");
  const [hometaxRawRows, setHometaxRawRows] = useState<
    Record<string, unknown>[]
  >([]);
  const [hometaxHeaders, setHometaxHeaders] = useState<string[]>([]);
  const [hometaxFileName, setHometaxFileName] = useState<string>("");
  const [mapping, setMapping] = useState<HometaxMapping>({
    date: "",
    vendor: "",
    amount: "",
    approvalNo: "",
    usage: "",
    memo: "",
  });
  const dimodeRef = useRef<HTMLInputElement>(null);
  const hometaxRef = useRef<HTMLInputElement>(null);

  const handleDimodeUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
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
          const date = normalizeDate(
            r["일자"] ?? r["날짜"] ?? r["헌금일자"] ?? r["거래일자"],
          );
          const rawType = String(r["구분"] ?? "수입").trim();
          const type: TxType = rawType === "지출" ? "지출" : "수입";
          const category = String(
            r["계정과목"] ?? r["헌금종류"] ?? r["항목"] ?? "주일헌금",
          ).trim();
          const personOrVendor = String(
            r["성명"] ?? r["성명/거래처"] ?? r["헌금자"] ?? r["거래처"] ?? "무명",
          ).trim();
          const amount = parseAmount(r["금액"] ?? r["헌금액"] ?? r["합계금액"]);
          const memo = String(r["적요"] ?? r["비고"] ?? r["메모"] ?? "").trim();

          if (amount > 0) {
            parsed.push({
              date,
              type,
              category,
              personOrVendor,
              amount,
              memo,
              receiptType: "미첨부",
              approvalNo: "",
              receiptVerified: type === "수입",
            });
          }
        }
        setPreview(parsed);
        setSourceLabel(`디모데 엑셀 (${file.name})`);
      } catch {
        alert("디모데 엑셀 파일을 파싱하는 중 오류가 발생했습니다.");
      }
      if (dimodeRef.current) dimodeRef.current.value = "";
    };
    reader.readAsArrayBuffer(file);
  };

  const handleHometaxUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target?.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws);
        if (rows.length === 0) {
          alert("엑셀 파일에 데이터가 없습니다.");
          return;
        }
        const headers = Object.keys(rows[0]);
        const pick = (candidates: string[]) =>
          candidates.find((c) => headers.includes(c)) || headers[0] || "";

        setHometaxRawRows(rows);
        setHometaxHeaders(headers);
        setHometaxFileName(file.name);
        setMapping({
          date: pick(["거래일시", "매입일시", "일자", "날짜"]),
          vendor: pick(["가맹점명", "상호", "거래처"]),
          amount: pick(["총금액", "합계금액", "금액", "공급대가"]),
          approvalNo: pick(["승인번호", "현금영수증승인번호"]),
          usage: pick(["용도구분", "발행구분"]),
          memo: pick(["품목명", "적요"]),
        });
        setPreview([]);
      } catch {
        alert("홈택스 엑셀 파일을 파싱하는 중 오류가 발생했습니다.");
      }
      if (hometaxRef.current) hometaxRef.current.value = "";
    };
    reader.readAsArrayBuffer(file);
  };

  const handleApplyHometaxMapping = () => {
    const parsed: Omit<LedgerEntry, "id">[] = [];
    for (const r of hometaxRawRows) {
      const date = normalizeDate(r[mapping.date]);
      const vendor = String(r[mapping.vendor] ?? "홈택스 가맹점").trim();
      const amount = parseAmount(r[mapping.amount]);
      const approvalNo = String(r[mapping.approvalNo] ?? "").trim();
      const usage = String(r[mapping.usage] ?? "").trim();
      const receiptType: ReceiptType = usage.includes("소득공제")
        ? "현금영수증-소득공제"
        : "현금영수증-지출증빙";
      const memo = String(r[mapping.memo] ?? "홈택스 현금영수증").trim();

      if (amount > 0) {
        parsed.push({
          date,
          type: "지출",
          category: "관리유지비",
          personOrVendor: vendor,
          amount,
          memo,
          receiptType,
          approvalNo,
          receiptVerified: Boolean(approvalNo),
        });
      }
    }
    setPreview(parsed);
    setSourceLabel(`홈택스 현금영수증 엑셀 (${hometaxFileName})`);
  };

  const handleApply = async () => {
    if (preview.length === 0) return;
    if (!(await onImportEntries(preview))) return;
    alert(`${preview.length}건의 전표를 원장에 반영했습니다.`);
    setPreview([]);
    setSourceLabel("");
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-2 flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900">
              디모데 엑셀 업로드
            </h3>
          </div>
          <p className="mb-4 text-xs text-slate-500">
            일자, 구분(수입/지출), 계정과목, 성명/거래처, 금액, 적요 컬럼이 포함된
            디모데 엑셀(.xlsx/.xls/.csv)을 업로드합니다.
          </p>
          <button
            type="button"
            onClick={() => dimodeRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
          >
            <Upload className="h-4 w-4" />
            디모데 파일 선택
          </button>
          <input
            ref={dimodeRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleDimodeUpload}
            className="hidden"
          />
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-2 flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900">
              홈택스 현금영수증 엑셀 업로드
            </h3>
          </div>
          <p className="mb-4 text-xs text-slate-500">
            거래일시, 가맹점명, 총금액, 승인번호 컬럼이 포함된 홈택스 현금영수증
            내역 엑셀을 업로드하면 지출 전표로 자동 변환됩니다.
          </p>
          <button
            type="button"
            onClick={() => hometaxRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <Upload className="h-4 w-4" />
            홈택스 파일 선택
          </button>
          <input
            ref={hometaxRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleHometaxUpload}
            className="hidden"
          />
        </div>
      </div>

      {hometaxHeaders.length > 0 && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                홈택스 엑셀 컬럼 매핑 ({hometaxFileName})
              </h3>
              <p className="text-xs text-slate-500">
                엑셀의 각 컬럼을 전표 항목에 맞게 연결한 뒤 미리보기를 생성하세요.
              </p>
            </div>
            <button
              type="button"
              onClick={handleApplyHometaxMapping}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              매핑 적용하여 미리보기
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {(
              [
                ["date", "거래일자"],
                ["vendor", "가맹점명(거래처)"],
                ["amount", "총금액"],
                ["approvalNo", "승인번호"],
                ["usage", "용도구분"],
                ["memo", "품목명(적요)"],
              ] as [keyof HometaxMapping, string][]
            ).map(([key, label]) => (
              <div key={key}>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  {label}
                </label>
                <select
                  value={mapping[key]}
                  onChange={(e) =>
                    setMapping((prev) => ({ ...prev, [key]: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                >
                  {hometaxHeaders.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {preview.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                파싱 미리보기: {sourceLabel} ({preview.length}건)
              </h3>
              <p className="text-xs text-slate-500">
                아래 내역을 확인한 뒤 [원장에 일괄 반영] 버튼을 눌러주세요.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setPreview([]);
                  setSourceLabel("");
                }}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleApply}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
              >
                <CheckCircle2 className="h-4 w-4" />
                원장에 일괄 반영 ({preview.length}건)
              </button>
            </div>
          </div>

          <div className="max-h-96 overflow-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2">일자</th>
                  <th className="px-3 py-2">구분</th>
                  <th className="px-3 py-2">계정과목</th>
                  <th className="px-3 py-2">성명/거래처</th>
                  <th className="px-3 py-2 text-right">금액</th>
                  <th className="px-3 py-2">증빙구분</th>
                  <th className="px-3 py-2">승인번호</th>
                  <th className="px-3 py-2">적요</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {preview.map((row, idx) => (
                  <tr key={idx}>
                    <td className="px-3 py-2">{row.date}</td>
                    <td className="px-3 py-2 font-bold">{row.type}</td>
                    <td className="px-3 py-2">{row.category}</td>
                    <td className="px-3 py-2">{row.personOrVendor}</td>
                    <td className="px-3 py-2 text-right font-bold">
                      {formatKRW(row.amount)}
                    </td>
                    <td className="px-3 py-2">{row.receiptType}</td>
                    <td className="px-3 py-2">{row.approvalNo || "-"}</td>
                    <td className="px-3 py-2 text-slate-500">{row.memo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
