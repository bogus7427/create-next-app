"use client";

import { useState, useMemo } from "react";
import { Search, Printer, X } from "lucide-react";
import { LedgerEntry } from "@/types/finance";
import { formatKRW } from "@/lib/storage";

interface DonorsTabProps {
  entries: LedgerEntry[];
}

export default function DonorsTab({ entries }: DonorsTabProps) {
  const [search, setSearch] = useState("");
  const [fiscalYear, setFiscalYear] = useState(2026);
  const [selectedDonor, setSelectedDonor] = useState<string | null>(null);

  // 기부금 단체(교회) 법정 기재 정보
  const [churchName, setChurchName] = useState("다산교회");
  const [churchRegNo, setChurchRegNo] = useState("000-82-00000");
  const [churchAddress, setChurchAddress] = useState(
    "경기도 남양주시 다산동",
  );
  const [pastorName, setPastorName] = useState("담임목사");

  // 선택된 기부자 추가 정보
  const [serialNo, setSerialNo] = useState("2026-0001");
  const [residentNo, setResidentNo] = useState("");
  const [donorAddress, setDonorAddress] = useState("");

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
      {/* 기부금 단체 정보 설정 */}
      <div className="no-print rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h3 className="mb-3 text-xs font-bold text-slate-700">
          기부금 단체(교회) 법정 기재 정보
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11px] text-slate-500">
              단체명
            </label>
            <input
              type="text"
              value={churchName}
              onChange={(e) => setChurchName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-500">
              고유번호 (사업자등록번호)
            </label>
            <input
              type="text"
              value={churchRegNo}
              onChange={(e) => setChurchRegNo(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-500">
              소재지
            </label>
            <input
              type="text"
              value={churchAddress}
              onChange={(e) => setChurchAddress(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-500">
              대표자 성명
            </label>
            <input
              type="text"
              value={pastorName}
              onChange={(e) => setPastorName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
          </div>
        </div>
      </div>

      {/* 검색 및 연도 */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            법정 기부금 영수증 발급 (별지 제45호의2 서식)
          </h2>
          <p className="text-xs text-slate-500">
            종교단체 지정기부금(코드 41) 기준 연간 헌금 내역을 조회하고 인쇄합니다.
          </p>
        </div>
        <div className="flex items-center gap-2">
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
        </div>
      </div>

      {/* 헌금자 목록 */}
      <div className="no-print overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 font-semibold text-slate-600">
            <tr>
              <th className="px-4 py-3">헌금자</th>
              <th className="px-4 py-3 text-center">헌금 횟수</th>
              <th className="px-4 py-3 text-right">연간 합계</th>
              <th className="px-4 py-3 text-center">영수증 발급</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {donorStats.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-4 py-10 text-center text-slate-400"
                >
                  해당 연도의 수입(헌금) 내역이 없습니다.
                </td>
              </tr>
            ) : (
              donorStats.map(([name, stat], idx) => (
                <tr key={name} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-bold text-slate-800">{name}</td>
                  <td className="px-4 py-3 text-center text-slate-600">
                    {stat.count}회
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-emerald-700">
                    {formatKRW(stat.total)}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDonor(name);
                        setSerialNo(
                          `${fiscalYear}-${String(idx + 1).padStart(4, "0")}`,
                        );
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      법정 영수증 발급
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* 법정 기부금 영수증 모달 */}
      {selectedDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
          <div className="w-full max-w-2xl rounded-xl bg-white p-6 shadow-2xl">
            <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <span className="text-sm font-bold text-slate-800">
                기부금 영수증 (소득세법 시행규칙 별지 제45호의2 서식)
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
                placeholder="기부자 주민등록번호 (예: 800101-1******)"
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

              {/* 1. 기부자 */}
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
                      {residentNo || "________________"}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-500 bg-slate-100 px-2 py-1.5 font-semibold">
                      주 소
                    </td>
                    <td colSpan={3} className="border border-slate-500 px-2 py-1.5">
                      {donorAddress || "________________________________________"}
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* 2. 기부금 단체 */}
              <p className="mb-1 font-bold">2. 기부금 단체</p>
              <table className="mb-3 w-full border-collapse border border-slate-500">
                <tbody>
                  <tr>
                    <td className="w-24 border border-slate-500 bg-slate-100 px-2 py-1.5 font-semibold">
                      단 체 명
                    </td>
                    <td className="border border-slate-500 px-2 py-1.5 font-bold">
                      {churchName}
                    </td>
                    <td className="w-28 border border-slate-500 bg-slate-100 px-2 py-1.5 font-semibold">
                      고유번호
                    </td>
                    <td className="border border-slate-500 px-2 py-1.5">
                      {churchRegNo}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-500 bg-slate-100 px-2 py-1.5 font-semibold">
                      소 재 지
                    </td>
                    <td colSpan={3} className="border border-slate-500 px-2 py-1.5">
                      {churchAddress}
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* 3. 기부금 모집처 및 내역 */}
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

              <p className="mb-4 text-center leading-relaxed text-slate-700">
                「소득세법」 제34조, 「법인세법」 제24조 및 「조세특례제한법」에
                따른 기부금을 위와 같이 기부하였음을 증명합니다.
              </p>

              <div className="flex items-end justify-between pt-2">
                <span>발급일자: {new Date().toISOString().slice(0, 10)}</span>
                <span className="text-sm font-bold">
                  {churchName} 대표자 {pastorName} (직인)
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
