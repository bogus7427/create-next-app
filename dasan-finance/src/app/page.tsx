"use client";

import { useState, useEffect } from "react";
import {
  BookOpen,
  FileSpreadsheet,
  Lock,
  LogOut,
  PieChart,
  Receipt,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { INITIAL_ENTRIES, LedgerEntry } from "@/types/finance";
import LedgerMainTab from "@/components/LedgerMainTab";
import SettlementTab from "@/components/SettlementTab";
import DimodeHometaxTab from "@/components/DimodeHometaxTab";
import DonorsTab from "@/components/DonorsTab";

type TabId = "ledger" | "settlement" | "excel" | "receipt";

const LOCAL_KEY = "dasan_finance_entries_v2";
const COADMINS_KEY = "dasan_finance_coadmins_v1";

interface CoAdmin {
  id: string;
  name: string;
  role: string;
  password: string;
}

export default function DasanFinanceApp() {
  const [authState, setAuthState] = useState<
    "checking" | "locked" | "unlocked"
  >("checking");
  const [adminName, setAdminName] = useState("대표관리자");
  const [coAdmins, setCoAdmins] = useState<CoAdmin[]>([]);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [newAdminName, setNewAdminName] = useState("");
  const [newAdminRole, setNewAdminRole] = useState("재정부원");
  const [newAdminPassword, setNewAdminPassword] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");

  const [activeTab, setActiveTab] = useState<TabId>("ledger");
  const [entries, setEntries] = useState<LedgerEntry[]>(INITIAL_ENTRIES);
  const [dbConnected, setDbConnected] = useState(false);

  const loadEntries = async () => {
    try {
      const res = await fetch("/api/finance");
      if (res.status === 401) {
        setAuthState("locked");
        return;
      }
      const data = await res.json();
      if (data.connected && Array.isArray(data.entries)) {
        setDbConnected(true);
        if (data.entries.length > 0) {
          setEntries(data.entries);
          return;
        }
      }
    } catch {
      // fallback to localStorage
    }
    const saved = window.localStorage.getItem(LOCAL_KEY);
    if (saved) {
      try {
        setEntries(JSON.parse(saved));
      } catch {
        // ignore
      }
    }
  };

  useEffect(() => {
    try {
      const savedAdmins = window.localStorage.getItem(COADMINS_KEY);
      if (savedAdmins) setCoAdmins(JSON.parse(savedAdmins));
    } catch {
      // ignore
    }
    fetch("/api/auth")
      .then((res) => res.json())
      .then((data) => {
        if (data.authenticated) {
          if (data.adminName) setAdminName(data.adminName);
          setAuthState("unlocked");
          loadEntries();
        } else {
          setAuthState("locked");
        }
      })
      .catch(() => setAuthState("locked"));
  }, []);

  useEffect(() => {
    window.localStorage.setItem(COADMINS_KEY, JSON.stringify(coAdmins));
  }, [coAdmins]);

  useEffect(() => {
    if (authState === "unlocked") {
      window.localStorage.setItem(LOCAL_KEY, JSON.stringify(entries));
    }
  }, [entries, authState]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password, coAdmins }),
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.adminName) setAdminName(data.adminName);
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
    setAuthState("locked");
  };

  const handleAddEntry = (entry: Omit<LedgerEntry, "id">) => {
    const newEntry: LedgerEntry = {
      ...entry,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    setEntries((prev) => [newEntry, ...prev]);
    if (dbConnected) {
      fetch("/api/finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entry: newEntry }),
      }).catch(console.error);
    }
  };

  const handleImportEntries = (items: Omit<LedgerEntry, "id">[]) => {
    const now = Date.now();
    const newEntries: LedgerEntry[] = items.map((item, idx) => ({
      ...item,
      id: `${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    }));
    setEntries((prev) => [...newEntries, ...prev]);
    if (dbConnected) {
      fetch("/api/finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entries: newEntries }),
      }).catch(console.error);
    }
  };

  const handleUpdateEntry = (updated: LedgerEntry) => {
    setEntries((prev) =>
      prev.map((e) => (e.id === updated.id ? updated : e)),
    );
    if (dbConnected) {
      fetch("/api/finance", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entry: updated }),
      }).catch(console.error);
    }
  };

  const handleDeleteEntry = (id: string) => {
    setEntries((prev) => prev.filter((e) => e.id !== id));
    if (dbConnected) {
      fetch(`/api/finance?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      }).catch(console.error);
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
          <span className="hidden text-[11px] font-medium text-slate-600 sm:inline">
            접속: <strong>{adminName}</strong>
          </span>
          <span className="text-[11px] font-medium text-slate-500">
            {dbConnected ? (
              <span className="text-emerald-600">● Supabase</span>
            ) : (
              <span className="text-amber-600">● 로컬</span>
            )}
          </span>
          <button
            type="button"
            onClick={() => setShowAdminModal(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            공동관리자
          </button>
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

      {showAdminModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                공동관리자 등록 및 관리
              </h3>
              <button
                type="button"
                onClick={() => setShowAdminModal(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-4 space-y-2 rounded-lg bg-slate-50 p-3">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="이름 (예: 김재정)"
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="역할 (예: 회계)"
                  value={newAdminRole}
                  onChange={(e) => setNewAdminRole(e.target.value)}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="password"
                  placeholder="개별 접속 비밀번호"
                  value={newAdminPassword}
                  onChange={(e) => setNewAdminPassword(e.target.value)}
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newAdminName.trim() || !newAdminPassword.trim()) {
                      alert("이름과 비밀번호를 입력해주세요.");
                      return;
                    }
                    setCoAdmins((prev) => [
                      ...prev,
                      {
                        id: String(Date.now()),
                        name: newAdminName.trim(),
                        role: newAdminRole.trim() || "재정부원",
                        password: newAdminPassword.trim(),
                      },
                    ]);
                    setNewAdminName("");
                    setNewAdminPassword("");
                  }}
                  className="shrink-0 rounded bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                >
                  등록
                </button>
              </div>
            </div>

            <div className="max-h-52 space-y-1.5 overflow-y-auto text-xs">
              {coAdmins.length === 0 ? (
                <p className="py-4 text-center text-slate-400">
                  등록된 공동관리자가 없습니다.
                </p>
              ) : (
                coAdmins.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2"
                  >
                    <div>
                      <span className="font-bold text-slate-800">{a.name}</span>{" "}
                      <span className="text-slate-500">({a.role})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setCoAdmins((prev) => prev.filter((x) => x.id !== a.id))
                      }
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
