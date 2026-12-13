"use client";

import { useState, useEffect } from "react";
import {
  BookOpen,
  FileSpreadsheet,
  Lock,
  LogOut,
  PieChart,
  Receipt,
} from "lucide-react";
import { INITIAL_ENTRIES, LedgerEntry } from "@/types/finance";
import { readLocal, saveRemote } from "@/lib/remote";
import LedgerMainTab from "@/components/LedgerMainTab";
import SettlementTab from "@/components/SettlementTab";
import DimodeHometaxTab from "@/components/DimodeHometaxTab";
import DonorsTab from "@/components/DonorsTab";

type TabId = "ledger" | "settlement" | "excel" | "receipt";

const LOCAL_KEY = "dasan_finance_entries_v2";

export default function DasanFinanceApp() {
  const [authState, setAuthState] = useState<
    "checking" | "locked" | "unlocked"
  >("checking");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");

  const [activeTab, setActiveTab] = useState<TabId>("ledger");
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [dbConnected, setDbConnected] = useState(false);
  const [dbError, setDbError] = useState("");

  const loadEntries = async () => {
    // 이전 버전이 브라우저에만 보관하던 전표 (예시 전표는 제외)
    const sampleIds = new Set(INITIAL_ENTRIES.map((e) => e.id));
    const localEntries = (readLocal<LedgerEntry[]>(LOCAL_KEY) ?? []).filter(
      (e) => !sampleIds.has(e.id),
    );

    let reason = "서버에 연결할 수 없습니다.";
    try {
      const res = await fetch("/api/finance");
      if (res.status === 401) {
        setAuthState("locked");
        return;
      }
      const data = await res.json();
      if (data.connected && Array.isArray(data.entries)) {
        setDbConnected(true);
        setDbError("");
        if (data.entries.length > 0 || localEntries.length === 0) {
          setEntries(data.entries);
          return;
        }
        // DB가 비어 있으면 브라우저 자료를 한 번만 옮긴다.
        setEntries(localEntries);
        if (
          await saveRemote("/api/finance", "POST", { entries: localEntries })
        ) {
          window.localStorage.removeItem(LOCAL_KEY);
        }
        return;
      }
      reason = data.error || reason;
    } catch {
      // 아래에서 연결 실패로 처리
    }
    setDbConnected(false);
    setDbError(reason);
    setEntries(localEntries);
  };

  useEffect(() => {
    fetch("/api/auth")
      .then((res) => res.json())
      .then((data) => {
        if (data.authenticated) {
          setAuthState("unlocked");
          loadEntries();
        } else {
          setAuthState("locked");
        }
      })
      .catch(() => setAuthState("locked"));
  }, []);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (res.ok) {
      setPassword("");
      setAuthState("unlocked");
      loadEntries();
    } else {
      const data = await res.json().catch(() => ({}));
      setAuthError(data.error || "비밀번호가 올바르지 않습니다.");
    }
  };

  const handleLock = async () => {
    await fetch("/api/auth", { method: "DELETE" });
    setEntries([]);
    setAuthState("locked");
  };

  // 모든 변경은 Supabase 저장에 성공한 뒤에만 화면에 반영한다.
  const handleImportEntries = async (
    items: Omit<LedgerEntry, "id">[],
  ): Promise<boolean> => {
    const now = Date.now();
    const newEntries: LedgerEntry[] = items.map((item, idx) => ({
      ...item,
      id: `${now}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
    }));
    const ok = await saveRemote("/api/finance", "POST", {
      entries: newEntries,
    });
    if (ok) setEntries((prev) => [...newEntries, ...prev]);
    return ok;
  };

  const handleAddEntry = (entry: Omit<LedgerEntry, "id">) =>
    handleImportEntries([entry]);

  const handleUpdateEntry = async (updated: LedgerEntry) => {
    if (await saveRemote("/api/finance", "PUT", { entry: updated })) {
      setEntries((prev) =>
        prev.map((e) => (e.id === updated.id ? updated : e)),
      );
    }
  };

  const handleDeleteEntry = async (id: string) => {
    const url = `/api/finance?id=${encodeURIComponent(id)}`;
    if (await saveRemote(url, "DELETE")) {
      setEntries((prev) => prev.filter((e) => e.id !== id));
    }
  };

  if (authState === "checking") {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-slate-500">
        세션 확인 중...
      </div>
    );
  }

  if (authState === "locked") {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <form
          onSubmit={handleUnlock}
          className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-lg"
        >
          <div className="mb-4 flex flex-col items-center text-center">
            <div className="mb-3 rounded-full bg-slate-900 p-3 text-white">
              <Lock className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              다산교회 재정관리 잠금 해제
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              재정부 공용 비밀번호를 입력해주세요.
            </p>
          </div>

          <input
            type="password"
            placeholder="공용 비밀번호 입력"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
            required
          />
          {authError && (
            <p className="mt-2 text-xs font-medium text-rose-600">
              {authError}
            </p>
          )}
          <button
            type="submit"
            className="mt-4 w-full rounded-lg bg-slate-900 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
          >
            잠금 해제
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <nav className="no-print flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
        <button
          type="button"
          onClick={() => setActiveTab("ledger")}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
            activeTab === "ledger"
              ? "bg-slate-900 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <BookOpen className="h-4 w-4" />
          전표입력/원장조회
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("settlement")}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
            activeTab === "settlement"
              ? "bg-slate-900 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <PieChart className="h-4 w-4" />
          계정별 결산표
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("excel")}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
            activeTab === "excel"
              ? "bg-slate-900 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <FileSpreadsheet className="h-4 w-4" />
          디모데/홈택스 엑셀 연동
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("receipt")}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
            activeTab === "receipt"
              ? "bg-slate-900 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Receipt className="h-4 w-4" />
          기부금 영수증
        </button>

        <div className="ml-auto flex items-center gap-2 pr-1">
          <span className="text-[11px] font-medium text-slate-500">
            {dbConnected ? (
              <span className="text-emerald-600">● Supabase</span>
            ) : (
              <span className="text-amber-600">● DB 미연결</span>
            )}
          </span>
          <button
            type="button"
            onClick={handleLock}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
          >
            <LogOut className="h-3.5 w-3.5" />
            잠금
          </button>
        </div>
      </nav>

      {dbError && (
        <div className="no-print rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
          <strong>Supabase에 연결되지 않아 자료를 저장할 수 없습니다.</strong>
          <p className="mt-1">{dbError}</p>
          <p className="mt-1">
            테이블이 없다는 오류라면 Supabase SQL Editor에서
            supabase/schema.sql을 실행한 뒤 새로고침해주세요.
          </p>
        </div>
      )}

      {activeTab === "ledger" && (
        <LedgerMainTab
          entries={entries}
          onAddEntry={handleAddEntry}
          onImportEntries={handleImportEntries}
          onUpdateEntry={handleUpdateEntry}
          onDeleteEntry={handleDeleteEntry}
        />
      )}

      {activeTab === "settlement" && <SettlementTab entries={entries} />}

      {activeTab === "excel" && (
        <DimodeHometaxTab onImportEntries={handleImportEntries} />
      )}

      {activeTab === "receipt" && <DonorsTab entries={entries} />}
    </div>
  );
}
