export type TxType = "수입" | "지출";

export interface LedgerEntry {
  id: string;
  date: string; // YYYY-MM-DD
  type: TxType;
  category: string;
  personOrVendor: string;
  amount: number;
  memo: string;
  createdAt?: string;
}

export interface BudgetMap {
  [category: string]: number;
}

export interface FinanceState {
  entries: LedgerEntry[];
  incomeCategories: string[];
  expenseCategories: string[];
  budgets: BudgetMap;
  churchName: string;
  fiscalYear: number;
}

export const DEFAULT_INCOME_CATEGORIES = [
  "주일헌금",
  "십일조헌금",
  "감사헌금",
  "선교헌금",
  "건축헌금",
  "절기헌금",
  "전도회/기관수입",
  "기타수입",
];

export const DEFAULT_EXPENSE_CATEGORIES = [
  "예배비",
  "교육부서비",
  "전도회지원비",
  "선교구제비",
  "사례비/목회비",
  "관리유지비",
  "공과금/통신비",
  "행사비",
  "기타지출",
];

export const DEFAULT_BUDGETS: BudgetMap = {
  주일헌금: 60000000,
  십일조헌금: 48000000,
  감사헌금: 15000000,
  선교헌금: 10000000,
  건축헌금: 20000000,
  절기헌금: 8000000,
  "전도회/기관수입": 3000000,
  기타수입: 2000000,
  예배비: 12000000,
  교육부서비: 15000000,
  전도회지원비: 6000000,
  선교구제비: 18000000,
  "사례비/목회비": 48000000,
  관리유지비: 15000000,
  "공과금/통신비": 8000000,
  행사비: 7000000,
  기타지출: 3000000,
};

export const INITIAL_ENTRIES: LedgerEntry[] = [
  {
    id: "1",
    date: "2026-12-13",
    type: "수입",
    category: "주일헌금",
    personOrVendor: "무명",
    amount: 1250000,
    memo: "12월 둘째주 주일예배",
  },
  {
    id: "2",
    date: "2026-12-13",
    type: "수입",
    category: "십일조헌금",
    personOrVendor: "홍길동",
    amount: 500000,
    memo: "12월 십일조",
  },
  {
    id: "3",
    date: "2026-12-13",
    type: "지출",
    category: "관리유지비",
    personOrVendor: "다산마트",
    amount: 84000,
    memo: "주방 및 예배실 비품 구입",
  },
  {
    id: "4",
    date: "2026-12-06",
    type: "수입",
    category: "감사헌금",
    personOrVendor: "김철수",
    amount: 300000,
    memo: "범사 감사",
  },
  {
    id: "5",
    date: "2026-12-06",
    type: "지출",
    category: "선교구제비",
    personOrVendor: "필리핀선교회",
    amount: 400000,
    memo: "12월 정기 선교비 후원",
  },
  {
    id: "6",
    date: "2026-11-29",
    type: "수입",
    category: "십일조헌금",
    personOrVendor: "이영희",
    amount: 450000,
    memo: "11월 십일조",
  },
  {
    id: "7",
    date: "2026-11-25",
    type: "지출",
    category: "공과금/통신비",
    personOrVendor: "한국전력공사",
    amount: 215000,
    memo: "11월 예배당 전기요금",
  },
];
