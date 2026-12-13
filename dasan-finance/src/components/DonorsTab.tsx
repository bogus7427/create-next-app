"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import * as XLSX from "xlsx";
import {
  Search,
  Printer,
  X,
  UserCog,
  Upload,
  Trash2,
  FileSpreadsheet,
  CheckCircle2,
} from "lucide-react";
import {
  ChurchLegalInfo,
  DonationReceiptRecord,
  DonorProfile,
  LedgerEntry,
} from "@/types/finance";
import { formatKRW } from "@/lib/storage";

interface DonorsTabProps {
  entries: LedgerEntry[];
}

const LOCAL_DONORS_KEY = "dasan_finance_donors_v1";
const LOCAL_RECEIPTS_KEY = "dasan_finance_receipts_v1";
const LOCAL_CHURCH_KEY = "dasan_finance_church_info_v1";

const DEFAULT_CHURCH_INFO: ChurchLegalInfo = {
  churchName: "다산교회",
  churchRegNo: "000-82-00000",
  churchAddress: "경기도 남양주시 다산동",
  pastorName: "담임목사",
  sealImageDataUrl: "",
};

function maskResidentNo(raw: string, maskBack: boolean): string {
  if (!raw) return "________________";
  if (!maskBack) return raw;
  const digits = raw.replace(/[^0-9]/g, "");
  if (digits.length >= 7) {
    return `${digits.slice(0, 6)}-${digits[6]}******`;
  }
  return raw;
}

export default function DonorsTab({ entries }: DonorsTabProps) {
  const [search, setSearch] = useState("");
  const [fiscalYear, setFiscalYear] = useState(2027);
  const [selectedDonor, setSelectedDonor] = useState<string | null>(null);
  const [dbConnected, setDbConnected] = useState(false);

  // 교회 법정 기재 정보 & 직인
  const [churchInfo, setChurchInfo] =
    useState<ChurchLegalInfo>(DEFAULT_CHURCH_INFO);
  const sealInputRef = useRef<HTMLInputElement>(null);
  const donorExcelInputRef = useRef<HTMLInputElement>(null);

  // 교인 기본정보 맵 & 발급대장
  const [donors, setDonors] = useState<Record<string, DonorProfile>>({});
  const [receipts, setReceipts] = useState<DonationReceiptRecord[]>([]);

  // 교인 정보 등록/수정 모달
  const [editingProfile, setEditingProfile] = useState<DonorProfile | null>(
    null,
  );

  // 영수증 팝업 상태
  const [serialNo, setSerialNo] = useState("2027-0001");
  const [residentNo, setResidentNo] = useState("");
  const [donorAddress, setDonorAddress] = useState("");
  const [maskResidentBack, setMaskResidentBack] = useState(true);

  // 홈택스 엑셀 하이픈 제거 옵션
  const [stripHyphen, setStripHyphen] = useState(true);

  // 초기 로드 (Supabase -> LocalStorage 폴백)
  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch("/api/receipts");
        if (res.ok) {
          const data = await res.json();
          if (data.connected) {
            setDbConnected(true);
            if (Array.isArray(data.donors)) {
              const map: Record<string, DonorProfile> = {};
              for (const d of data.donors as DonorProfile[]) {
                map[d.name] = d;
              }
              setDonors(map);
            }
            if (Array.isArray(data.receipts)) {
              setReceipts(data.receipts);
            }
            if (data.churchInfo) {
              setChurchInfo(data.churchInfo);
            }
            return;
          }
        }
      } catch {
        // fallback
      }

      try {
        const savedDonors = window.localStorage.getItem(LOCAL_DONORS_KEY);
        if (savedDonors) setDonors(JSON.parse(savedDonors));
        const savedReceipts = window.localStorage.getItem(LOCAL_RECEIPTS_KEY);
        if (savedReceipts) setReceipts(JSON.parse(savedReceipts));
        const savedChurch = window.localStorage.getItem(LOCAL_CHURCH_KEY);
        if (savedChurch) setChurchInfo(JSON.parse(savedChurch));
      } catch {
        // ignore
      }
    };
    load();
  }, []);

  useEffect(() => {
    window.localStorage.setItem(LOCAL_DONORS_KEY, JSON.stringify(donors));
  }, [donors]);

  useEffect(() => {
    window.localStorage.setItem(LOCAL_RECEIPTS_KEY, JSON.stringify(receipts));
  }, [receipts]);

  useEffect(() => {
    window.localStorage.setItem(LOCAL_CHURCH_KEY, JSON.stringify(churchInfo));
  }, [churchInfo]);

  const saveChurchInfo = (next: ChurchLegalInfo) => {
    setChurchInfo(next);
    if (dbConnected) {
      fetch("/api/receipts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ churchInfo: next }),
      }).catch(console.error);
    }
  };

  const handleSealUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      saveChurchInfo({ ...churchInfo, sealImageDataUrl: dataUrl });
    };
    reader.readAsDataURL(file);
    if (sealInputRef.current) sealInputRef.current.value = "";
  };

  const handleSaveDonorProfile = (profile: DonorProfile) => {
    setDonors((prev) => ({ ...prev, [profile.name]: profile }));
    if (dbConnected) {
      fetch("/api/receipts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ donor: profile }),
      }).catch(console.error);
    }
    setEditingProfile(null);
  };

  const donorStats = useMemo(() => {
    // 공동명의 별칭 -> 대표 교인명 매핑
    const aliasToOwner: Record<string, string> = {};
    for (const [ownerName, profile] of Object.entries(donors)) {
      if (profile.aliases) {
        for (const rawAlias of profile.aliases.split(",")) {
          const trimmed = rawAlias.trim();
          if (trimmed) aliasToOwner[trimmed] = ownerName;
        }
      }
    }

    const map: Record<
      string,
      { total: number; count: number; byCategory: Record<string, number> }
    > = {};

    for (const e of entries) {
      if (e.type !== "수입" || !e.date.startsWith(String(fiscalYear))) continue;
      const rawName = e.personOrVendor || "무명";
      const name = aliasToOwner[rawName] || rawName;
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
  }, [entries, fiscalYear, search, donors]);

  const selectedDetail = useMemo(() => {
    if (!selectedDonor) return null;
    const found = donorStats.find(([name]) => name === selectedDonor);
    if (!found) return null;
    return { name: found[0], ...found[1] };
  }, [selectedDonor, donorStats]);

  const openReceiptModal = (name: string, idx: number) => {
    setSelectedDonor(name);
    setSerialNo(`${fiscalYear}-${String(idx + 1).padStart(4, "0")}`);
    const profile = donors[name];
    setResidentNo(profile?.residentNo || "");
    setDonorAddress(profile?.address || "");
  };

  const recordReceiptIssuance = () => {
    if (!selectedDetail) return;
    const record: DonationReceiptRecord = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      serialNo,
      fiscalYear,
      issuedDate: new Date().toISOString().slice(0, 10),
      donorName: selectedDetail.name,
      residentNo: residentNo.trim(),
      address: donorAddress.trim(),
      donationType: "종교단체기부금",
      donationCode: "41",
      amount: selectedDetail.total,
      createdAt: new Date().toISOString(),
    };
    setReceipts((prev) => [record, ...prev]);

    // 수동 입력한 주민번호/주소도 교인 정보에 자동 저장
    if (residentNo.trim() || donorAddress.trim()) {
      const profile: DonorProfile = {
        name: selectedDetail.name,
        residentNo: residentNo.trim(),
        address: donorAddress.trim(),
      };
      setDonors((prev) => ({ ...prev, [profile.name]: profile }));
      if (dbConnected) {
        fetch("/api/receipts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ donor: profile }),
        }).catch(console.error);
      }
    }

    if (dbConnected) {
      fetch("/api/receipts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ receipt: record }),
      }).catch(console.error);
    }
  };

  const handleDeleteReceipt = (id: string) => {
    setReceipts((prev) => prev.filter((r) => r.id !== id));
    if (dbConnected) {
      fetch(`/api/receipts?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      }).catch(console.error);
    }
  };

  const yearReceipts = useMemo(
    () => receipts.filter((r) => r.fiscalYear === fiscalYear),
    [receipts, fiscalYear],
  );

  const yearReceiptTotal = useMemo(
    () => yearReceipts.reduce((sum, r) => sum + r.amount, 0),
    [yearReceipts],
  );

  // 1) 홈택스 연말정산 간소화 일괄등록용 엑셀 (수식 포함)
  const handleDownloadHometaxExcel = () => {
    const rawRows =
      yearReceipts.length > 0
        ? yearReceipts.map((r) => [
            r.donorName,
            stripHyphen ? r.residentNo.replace(/[^0-9]/g, "") : r.residentNo,
            "41",
            r.amount,
            stripHyphen
              ? churchInfo.churchRegNo.replace(/[^0-9]/g, "")
              : churchInfo.churchRegNo,
          ])
        : donorStats.map(([name, stat]) => {
            const p = donors[name];
            const rno = p?.residentNo || "";
            return [
              name,
              stripHyphen ? rno.replace(/[^0-9]/g, "") : rno,
              "41",
              stat.total,
              stripHyphen
                ? churchInfo.churchRegNo.replace(/[^0-9]/g, "")
                : churchInfo.churchRegNo,
            ];
          });

    const aoa: (string | number | XLSX.CellObject)[][] = [
      ["성명", "주민등록번호", "기부금코드", "기부금액", "사업자고유번호"],
      ...rawRows,
    ];
    if (rawRows.length > 0) {
      const endRow = 1 + rawRows.length;
      aoa.push([
        "합계",
        { t: "n", f: `COUNTA(A2:A${endRow})` },
        "",
        { t: "n", f: `SUM(D2:D${endRow})` },
        "",
      ]);
    }

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = [
      { wch: 14 },
      { wch: 18 },
      { wch: 12 },
      { wch: 15 },
      { wch: 16 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "홈택스_일괄등록");
    XLSX.writeFile(wb, `홈택스_기부금_일괄등록_${fiscalYear}.xlsx`);
  };

  // 2) 세무서 제출용 기부금 영수증 발급명세서(별지 제45호의3 서식) 엑셀 (수식 연계)
  const handleDownloadStatementExcel = () => {
    const detailEndRow = Math.max(2, 1 + yearReceipts.length);

    const summaryAoa: (string | number | XLSX.CellObject)[][] = [
      ["기부금 영수증 발급명세서 총괄표 (별지 제45호의3 서식)", ""],
      [],
      ["귀속연도", fiscalYear],
      ["단체명", churchInfo.churchName],
      ["고유번호", churchInfo.churchRegNo],
      ["소재지", churchInfo.churchAddress],
      ["대표자", churchInfo.pastorName],
      [
        "총발급건수",
        yearReceipts.length > 0
          ? { t: "n", f: `COUNTA(발급명세서_상세!A2:A${detailEndRow})` }
          : 0,
      ],
      [
        "총발급금액",
        yearReceipts.length > 0
          ? { t: "n", f: `SUM(발급명세서_상세!H2:H${detailEndRow})` }
          : 0,
      ],
    ];
    const summarySheet = XLSX.utils.aoa_to_sheet(summaryAoa);
    summarySheet["!cols"] = [{ wch: 18 }, { wch: 32 }];

    const detailAoa: (string | number | XLSX.CellObject)[][] = [
      [
        "일련번호",
        "발급일자",
        "기부자성명",
        "주민등록번호",
        "주소",
        "기부유형",
        "기부금코드",
        "기부금액",
      ],
      ...yearReceipts.map((r) => [
        r.serialNo,
        r.issuedDate,
        r.donorName,
        r.residentNo,
        r.address,
        r.donationType,
        r.donationCode,
        r.amount,
      ]),
    ];
    if (yearReceipts.length > 0) {
      detailAoa.push([
        "합계",
        { t: "n", f: `COUNTA(A2:A${detailEndRow})` },
        "",
        "",
        "",
        "",
        "",
        { t: "n", f: `SUM(H2:H${detailEndRow})` },
      ]);
    }

    const detailSheet = XLSX.utils.aoa_to_sheet(detailAoa);
    detailSheet["!cols"] = [
      { wch: 14 },
      { wch: 12 },
      { wch: 12 },
      { wch: 18 },
      { wch: 28 },
      { wch: 16 },
      { wch: 12 },
      { wch: 15 },
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, summarySheet, "총괄집계표");
    XLSX.utils.book_append_sheet(wb, detailSheet, "발급명세서_상세");
    XLSX.writeFile(
      wb,
      `기부금영수증_발급명세서_별지45호의3_${fiscalYear}.xlsx`,
    );
  };

  // 3) 미발급 헌금자 전체 일괄 발급 확정
  const handleBatchIssueAll = () => {
    const existingNames = new Set(yearReceipts.map((r) => r.donorName));
    const targets = donorStats.filter(
      ([name]) => name !== "무명" && !existingNames.has(name),
    );
    if (targets.length === 0) {
      alert("새로 일괄 발급할 미발급 헌금자가 없습니다.");
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const startSeq = yearReceipts.length;
    const newRecords: DonationReceiptRecord[] = targets.map(
      ([name, stat], idx) => {
        const profile = donors[name];
        return {
          id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          serialNo: `${fiscalYear}-${String(startSeq + idx + 1).padStart(4, "0")}`,
          fiscalYear,
          issuedDate: today,
          donorName: name,
          residentNo: profile?.residentNo || "",
          address: profile?.address || "",
          donationType: "종교단체기부금",
          donationCode: "41",
          amount: stat.total,
          createdAt: new Date().toISOString(),
        };
      },
    );

    setReceipts((prev) => [...newRecords, ...prev]);
    if (dbConnected) {
      for (const rec of newRecords) {
        fetch("/api/receipts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ receipt: rec }),
        }).catch(console.error);
      }
    }
    alert(`${newRecords.length}명의 기부금 영수증을 일괄 발급 확정했습니다.`);
  };

  // 4) 홈택스 제출 서류 일괄 생성 (간소화 엑셀 + 45호의3 명세서 + CSV)
  const handleDownloadAllHometaxDocs = () => {
    handleDownloadHometaxExcel();
    handleDownloadStatementExcel();

    const rows = (
      yearReceipts.length > 0
        ? yearReceipts.map((r) => [
            r.donorName,
            stripHyphen ? r.residentNo.replace(/[^0-9]/g, "") : r.residentNo,
            "41",
            String(r.amount),
            stripHyphen
              ? churchInfo.churchRegNo.replace(/[^0-9]/g, "")
              : churchInfo.churchRegNo,
          ])
        : donorStats.map(([name, stat]) => {
            const rno = donors[name]?.residentNo || "";
            return [
              name,
              stripHyphen ? rno.replace(/[^0-9]/g, "") : rno,
              "41",
              String(stat.total),
              stripHyphen
                ? churchInfo.churchRegNo.replace(/[^0-9]/g, "")
                : churchInfo.churchRegNo,
            ];
          })
    );

    const header = ["성명", "주민등록번호", "기부금코드", "기부금액", "사업자고유번호"];
    const csvContent =
      "\uFEFF" +
      [header, ...rows]
        .map((cols) => cols.map((c) => `"${c.replace(/"/g, '""')}"`).join(","))
        .join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `홈택스_기부금_전자신고_${fiscalYear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // 5) 교인 명단 엑셀 다운로드
  const handleDownloadDonorsExcel = () => {
    const allNames = Array.from(
      new Set([
        ...Object.keys(donors),
        ...donorStats.map(([name]) => name).filter((n) => n !== "무명"),
      ]),
    );
    const rows = allNames.map((name) => ({
      성명: name,
      주민등록번호: donors[name]?.residentNo || "",
      주소: donors[name]?.address || "",
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "교인명단");
    XLSX.writeFile(
      wb,
      `다산교회_교인명단_${new Date().toISOString().slice(0, 10)}.xlsx`,
    );
  };

  // 6) 교인 명단 엑셀 업로드 (저장 및 자동 반영)
  const handleUploadDonorsExcel = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target?.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws);

        const importedList: DonorProfile[] = [];
        for (const r of rows) {
          const name = String(
            r["성명"] ?? r["이름"] ?? r["헌금자"] ?? "",
          ).trim();
          if (!name) continue;
          const residentNo = String(
            r["주민등록번호"] ?? r["주민번호"] ?? "",
          ).trim();
          const address = String(r["주소"] ?? "").trim();
          importedList.push({ name, residentNo, address });
        }

        if (importedList.length === 0) {
          alert(
            "유효한 교인 데이터를 찾지 못했습니다. (성명, 주민등록번호, 주소 컬럼 확인)",
          );
          return;
        }

        setDonors((prev) => {
          const next = { ...prev };
          for (const d of importedList) {
            next[d.name] = d;
          }
          return next;
        });

        if (dbConnected) {
          fetch("/api/receipts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ donors: importedList }),
          }).catch(console.error);
        }

        alert(`${importedList.length}명의 교인 정보를 저장했습니다.`);
      } catch {
        alert("교인 명단 엑셀 파일을 읽는 중 오류가 발생했습니다.");
      }
      if (donorExcelInputRef.current) donorExcelInputRef.current.value = "";
    };
    reader.readAsArrayBuffer(file);
  };

  return (
    <div className="space-y-6">
      {/* 기부금 단체 정보 & 직인 업로드 */}
      <div className="no-print rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-slate-700">
            기부금 단체(교회) 법정 기재 정보 및 직인 설정
          </h3>
          <div className="flex items-center gap-2">
            {churchInfo.sealImageDataUrl && (
              <div className="flex items-center gap-1.5 rounded border border-slate-200 bg-slate-50 px-2 py-1">
                <img
                  src={churchInfo.sealImageDataUrl}
                  alt="교회 직인"
                  className="h-6 w-6 object-contain"
                />
                <button
                  type="button"
                  onClick={() =>
                    saveChurchInfo({ ...churchInfo, sealImageDataUrl: "" })
                  }
                  className="text-[11px] text-rose-600 hover:underline"
                >
                  삭제
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => sealInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Upload className="h-3.5 w-3.5" />
              직인 이미지 업로드 (PNG/JPG)
            </button>
            <input
              ref={sealInputRef}
              type="file"
              accept="image/png,image/jpeg"
              onChange={handleSealUpload}
              className="hidden"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11px] text-slate-500">
              단체명
            </label>
            <input
              type="text"
              value={churchInfo.churchName}
              onChange={(e) =>
                saveChurchInfo({ ...churchInfo, churchName: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-500">
              고유번호 (사업자등록번호)
            </label>
            <input
              type="text"
              value={churchInfo.churchRegNo}
              onChange={(e) =>
                saveChurchInfo({ ...churchInfo, churchRegNo: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-500">
              소재지
            </label>
            <input
              type="text"
              value={churchInfo.churchAddress}
              onChange={(e) =>
                saveChurchInfo({ ...churchInfo, churchAddress: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-500">
              대표자 성명
            </label>
            <input
              type="text"
              value={churchInfo.pastorName}
              onChange={(e) =>
                saveChurchInfo({ ...churchInfo, pastorName: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
          </div>
        </div>
      </div>

      {/* 검색, 연도, 홈택스/세무서 엑셀 다운로드 */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            법정 기부금 영수증 발급 (별지 제45호의2 서식)
          </h2>
          <p className="text-xs text-slate-500">
            종교단체 지정기부금(코드 41) 기준 연간 헌금 내역 및 홈택스 제출용 엑셀
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="number"
            value={fiscalYear}
            onChange={(e) => setFiscalYear(Number(e.target.value) || 2026)}
            className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium"
          />
          <div className="relative">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="헌금자 성명 검색"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-xs"
            />
          </div>
          <label className="flex cursor-pointer items-center gap-1 text-[11px] text-slate-600">
            <input
              type="checkbox"
              checked={stripHyphen}
              onChange={(e) => setStripHyphen(e.target.checked)}
              className="h-3.5 w-3.5"
            />
            하이픈(-) 제거
          </label>
          <button
            type="button"
            onClick={() => donorExcelInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Upload className="h-3.5 w-3.5" />
            교인 엑셀 업로드
          </button>
          <input
            ref={donorExcelInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleUploadDonorsExcel}
            className="hidden"
          />
          <button
            type="button"
            onClick={handleDownloadDonorsExcel}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            교인 엑셀 다운로드
          </button>
          <button
            type="button"
            onClick={handleBatchIssueAll}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            전체 일괄 발급 확정
          </button>
          <button
            type="button"
            onClick={handleDownloadAllHometaxDocs}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            홈택스 서류 일괄 생성 (3종)
          </button>
          <button
            type="button"
            onClick={handleDownloadHometaxExcel}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            홈택스 일괄등록용 엑셀
          </button>
          <button
            type="button"
            onClick={handleDownloadStatementExcel}
            className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            발급명세서(45호의3) 엑셀
          </button>
        </div>
      </div>

      {/* 헌금자 목록 */}
      <div className="no-print overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 font-semibold text-slate-600">
            <tr>
              <th className="px-4 py-3">헌금자</th>
              <th className="px-4 py-3">등록 정보 (주민번호/주소)</th>
              <th className="px-4 py-3 text-center">헌금 횟수</th>
              <th className="px-4 py-3 text-right">연간 합계</th>
              <th className="px-4 py-3 text-center">관리</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {donorStats.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-10 text-center text-slate-400"
                >
                  해당 연도의 수입(헌금) 내역이 없습니다.
                </td>
              </tr>
            ) : (
              donorStats.map(([name, stat], idx) => {
                const profile = donors[name];
                return (
                  <tr key={name} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-slate-800">
                      {name}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {profile?.residentNo || profile?.address ? (
                        <span>
                          {maskResidentNo(profile.residentNo, true)} /{" "}
                          {profile.address || "주소 미등록"}
                        </span>
                      ) : (
                        <span className="text-slate-400">미등록</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center text-slate-600">
                      {stat.count}회
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-emerald-700">
                      {formatKRW(stat.total)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setEditingProfile(
                              profile || {
                                name,
                                residentNo: "",
                                address: "",
                              },
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <UserCog className="h-3.5 w-3.5" />
                          정보등록
                        </button>
                        <button
                          type="button"
                          onClick={() => openReceiptModal(name, idx)}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-slate-800"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          법정 영수증 발급
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* 연도별 기부금 영수증 발급대장 (5년 보관용) */}
      <div className="no-print overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {fiscalYear}년 기부금 영수증 발급대장 (5년 보관용)
            </h3>
            <p className="text-[11px] text-slate-500">
              총 발급 건수: <strong>{yearReceipts.length}건</strong> | 총 합계
              금액: <strong>{formatKRW(yearReceiptTotal)}</strong>
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 font-semibold text-slate-600">
              <tr>
                <th className="px-3 py-2.5">일련번호</th>
                <th className="px-3 py-2.5">발급일자</th>
                <th className="px-3 py-2.5">기부자</th>
                <th className="px-3 py-2.5">주민등록번호</th>
                <th className="px-3 py-2.5">기부유형(코드)</th>
                <th className="px-3 py-2.5 text-right">기부금액</th>
                <th className="px-3 py-2.5 text-center">삭제</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {yearReceipts.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-slate-400"
                  >
                    아직 발급 확정된 영수증이 없습니다.
                  </td>
                </tr>
              ) : (
                yearReceipts.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-medium text-slate-700">
                      {r.serialNo}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {r.issuedDate}
                    </td>
                    <td className="px-3 py-2.5 font-bold text-slate-800">
                      {r.donorName}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {maskResidentNo(r.residentNo, true)}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {r.donationType} ({r.donationCode})
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold text-emerald-700">
                      {formatKRW(r.amount)}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm("발급대장에서 이 기록을 삭제하시겠습니까?")) {
                            handleDeleteReceipt(r.id);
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

      {/* 교인 기본정보 등록/수정 모달 */}
      {editingProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                교인 기본정보 등록 ({editingProfile.name})
              </h3>
              <button
                type="button"
                onClick={() => setEditingProfile(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  주민등록번호 (13자리)
                </label>
                <input
                  type="text"
                  placeholder="예: 800101-1234567"
                  value={editingProfile.residentNo}
                  onChange={(e) =>
                    setEditingProfile({
                      ...editingProfile,
                      residentNo: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  주소
                </label>
                <input
                  type="text"
                  placeholder="예: 경기도 남양주시 다산중앙로 123"
                  value={editingProfile.address}
                  onChange={(e) =>
                    setEditingProfile({
                      ...editingProfile,
                      address: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  공동명의(별칭) — 쉼표(,)로 구분
                </label>
                <input
                  type="text"
                  placeholder="예: 홍길동·김영희, 홍길동 외 1인"
                  value={editingProfile.aliases || ""}
                  onChange={(e) =>
                    setEditingProfile({
                      ...editingProfile,
                      aliases: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingProfile(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => handleSaveDonorProfile(editingProfile)}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
              >
                저장
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 법정 기부금 영수증 모달 */}
      {selectedDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
          <div className="w-full max-w-2xl rounded-xl bg-white p-6 shadow-2xl">
            <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <span className="text-sm font-bold text-slate-800">
                기부금 영수증 (소득세법 시행규칙 별지 제45호의2 서식)
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex cursor-pointer items-center gap-1 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={maskResidentBack}
                    onChange={(e) => setMaskResidentBack(e.target.checked)}
                    className="h-3.5 w-3.5"
                  />
                  주민번호 뒷자리 마스킹
                </label>
                <button
                  type="button"
                  onClick={() => {
                    recordReceiptIssuance();
                    alert("발급대장에 기록되었습니다.");
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  발급 확정
                </button>
                <button
                  type="button"
                  onClick={() => {
                    recordReceiptIssuance();
                    window.print();
                  }}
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

            {/* 인쇄 전 기부자 정보 보완 입력 */}
            <div className="no-print mb-4 grid grid-cols-1 gap-2 rounded-lg bg-slate-50 p-3 sm:grid-cols-3">
              <input
                type="text"
                placeholder="일련번호 (예: 2026-0001)"
                value={serialNo}
                onChange={(e) => setSerialNo(e.target.value)}
                className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                placeholder="기부자 주민등록번호"
                value={residentNo}
                onChange={(e) => setResidentNo(e.target.value)}
                className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                placeholder="기부자 주소"
                value={donorAddress}
                onChange={(e) => setDonorAddress(e.target.value)}
                className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>

            {/* 실제 인쇄 양식 */}
            <div className="border-2 border-slate-800 p-5 text-xs text-slate-900">
              <div className="mb-2 flex justify-between text-[11px] text-slate-600">
                <span>[별지 제45호의2 서식]</span>
                <span>일련번호: {serialNo}</span>
              </div>
              <h3 className="mb-4 text-center text-xl font-bold tracking-[0.3em]">
                기 부 금 영 수 증
              </h3>

              <p className="mb-1 font-bold">1. 기부자</p>
              <table className="mb-3 w-full border-collapse border border-slate-500">
                <tbody>
                  <tr>
                    <td className="w-24 border border-slate-500 bg-slate-100 px-2 py-1.5 font-semibold">
                      성 명
                    </td>
                    <td className="border border-slate-500 px-2 py-1.5 font-bold">
                      {selectedDetail.name}
                    </td>
                    <td className="w-28 border border-slate-500 bg-slate-100 px-2 py-1.5 font-semibold">
                      주민등록번호
                    </td>
                    <td className="border border-slate-500 px-2 py-1.5">
                      {maskResidentNo(residentNo, maskResidentBack)}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-500 bg-slate-100 px-2 py-1.5 font-semibold">
                      주 소
                    </td>
                    <td
                      colSpan={3}
                      className="border border-slate-500 px-2 py-1.5"
                    >
                      {donorAddress ||
                        "________________________________________"}
                    </td>
                  </tr>
                </tbody>
              </table>

              <p className="mb-1 font-bold">2. 기부금 단체</p>
              <table className="mb-3 w-full border-collapse border border-slate-500">
                <tbody>
                  <tr>
                    <td className="w-24 border border-slate-500 bg-slate-100 px-2 py-1.5 font-semibold">
                      단 체 명
                    </td>
                    <td className="border border-slate-500 px-2 py-1.5 font-bold">
                      {churchInfo.churchName}
                    </td>
                    <td className="w-28 border border-slate-500 bg-slate-100 px-2 py-1.5 font-semibold">
                      고유번호
                    </td>
                    <td className="border border-slate-500 px-2 py-1.5">
                      {churchInfo.churchRegNo}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-500 bg-slate-100 px-2 py-1.5 font-semibold">
                      소 재 지
                    </td>
                    <td
                      colSpan={3}
                      className="border border-slate-500 px-2 py-1.5"
                    >
                      {churchInfo.churchAddress}
                    </td>
                  </tr>
                </tbody>
              </table>

              <p className="mb-1 font-bold">3. 기부내용</p>
              <table className="mb-4 w-full border-collapse border border-slate-500 text-center">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-500 py-1.5">유형</th>
                    <th className="border border-slate-500 py-1.5">코드</th>
                    <th className="border border-slate-500 py-1.5">기부기간</th>
                    <th className="border border-slate-500 py-1.5">항목</th>
                    <th className="border border-slate-500 py-1.5">금액</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(selectedDetail.byCategory).map(
                    ([cat, amt]) => (
                      <tr key={cat}>
                        <td className="border border-slate-500 py-1.5">
                          종교단체기부금
                        </td>
                        <td className="border border-slate-500 py-1.5">41</td>
                        <td className="border border-slate-500 py-1.5">
                          {fiscalYear}.01.01 ~ {fiscalYear}.12.31
                        </td>
                        <td className="border border-slate-500 py-1.5">{cat}</td>
                        <td className="border border-slate-500 px-2 py-1.5 text-right font-semibold">
                          {formatKRW(amt)}
                        </td>
                      </tr>
                    ),
                  )}
                  <tr className="bg-slate-50 font-bold">
                    <td colSpan={4} className="border border-slate-500 py-1.5">
                      합 계
                    </td>
                    <td className="border border-slate-500 px-2 py-1.5 text-right text-blue-700">
                      {formatKRW(selectedDetail.total)}
                    </td>
                  </tr>
                </tbody>
              </table>

              <p className="mb-6 text-center leading-relaxed text-slate-700">
                「소득세법」 제34조, 「법인세법」 제24조 및 「조세특례제한법」에
                따른 기부금을 위와 같이 기부하였음을 증명합니다.
              </p>

              <div className="flex items-end justify-between pt-2">
                <span>발급일자: {new Date().toISOString().slice(0, 10)}</span>
                <div className="relative inline-flex items-center pr-2">
                  <span className="text-sm font-bold">
                    {churchInfo.churchName} 대표자 {churchInfo.pastorName}{" "}
                    (직인)
                  </span>
                  {churchInfo.sealImageDataUrl && (
                    <img
                      src={churchInfo.sealImageDataUrl}
                      alt="교회 직인"
                      className="pointer-events-none absolute -right-1 -top-3 h-12 w-12 object-contain opacity-85"
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
