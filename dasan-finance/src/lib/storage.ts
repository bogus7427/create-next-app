import {
  DEFAULT_BUDGETS,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  FinanceState,
  INITIAL_ENTRIES,
} from "@/types/finance";

const STORAGE_KEY = "dasan_finance_state_v1";

export function getDefaultFinanceState(): FinanceState {
  return {
    entries: INITIAL_ENTRIES,
    incomeCategories: DEFAULT_INCOME_CATEGORIES,
    expenseCategories: DEFAULT_EXPENSE_CATEGORIES,
    budgets: DEFAULT_BUDGETS,
    churchName: "다산교회",
    fiscalYear: 2026,
  };
}

export function loadFinanceState(): FinanceState {
  if (typeof window === "undefined") {
    return getDefaultFinanceState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultFinanceState();
    const parsed = JSON.parse(raw) as Partial<FinanceState>;
    const defaults = getDefaultFinanceState();
    return {
      entries: Array.isArray(parsed.entries) ? parsed.entries : defaults.entries,
      incomeCategories: Array.isArray(parsed.incomeCategories)
        ? parsed.incomeCategories
        : defaults.incomeCategories,
      expenseCategories: Array.isArray(parsed.expenseCategories)
        ? parsed.expenseCategories
        : defaults.expenseCategories,
      budgets:
        parsed.budgets && typeof parsed.budgets === "object"
          ? parsed.budgets
          : defaults.budgets,
      churchName: parsed.churchName || defaults.churchName,
      fiscalYear: parsed.fiscalYear || defaults.fiscalYear,
    };
  } catch {
    return getDefaultFinanceState();
  }
}

export function saveFinanceState(state: FinanceState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error("Failed to save finance state:", err);
  }
}

export function formatKRW(amount: number): string {
  return new Intl.NumberFormat("ko-KR").format(amount) + "원";
}
