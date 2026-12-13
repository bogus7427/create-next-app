export type TxType = "수입" | "지출";

export type ReceiptType =
  | "현금영수증-지출증빙"
  | "현금영수증-소득공제"
  | "카드영수증"
  | "세금계산서"
  | "간이영수증"
  | "미첨부";

export const RECEIPT_TYPES: ReceiptType[] = [
  "현금영수증-지출증빙",
  "현금영수증-소득공제",
  "카드영수증",
  "세금계산서",
  "간이영수증",
  "미첨부",
];

export interface DonorProfile {
  name: string;
  residentNo: string;
  address: string;
  aliases?: string; // 공동명의 별칭 (쉼표 구분, 예: 홍길동·김영희)
  updatedAt?: string;
}

export interface DonationReceiptRecord {
  id: string;
  serialNo: string;
  fiscalYear: number;
  issuedDate: string; // YYYY-MM-DD
  donorName: string;
  residentNo: string;
  address: string;
  donationType: string; // 종교단체기부금
  donationCode: string; // 41
  amount: number;
  createdAt?: string;
}

export interface ChurchLegalInfo {
  churchName: string;
  churchRegNo: string;
  churchAddress: string;
  pastorName: string;
  sealImageDataUrl: string;
}

export interface LedgerEntry {
  id: string;
  date: string; // YYYY-MM-DD
  type: TxType;
  category: string;
  personOrVendor: string;
  amount: number;
  memo: string;
  receiptType: ReceiptType;
  approvalNo: string;
  receiptVerified: boolean;
  createdAt?: string;
}

export const INCOME_CATEGORIES = [
  "주일헌금",
  "십일조헌금",
  "감사헌금",
  "선교헌금",
  "건축헌금",
  "절기헌금",
  "전도회/기관수입",
  "기타수입",
];

export const EXPENSE_CATEGORIES = [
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

export const INITIAL_ENTRIES: LedgerEntry[] = [
  {
    id: "1",
    date: "2026-12-13",
    type: "수입",
    category: "주일헌금",
    personOrVendor: "무명",
    amount: 1250000,
    memo: "12월 둘째주 주일예배",
    receiptType: "미첨부",
    approvalNo: "",
    receiptVerified: true,
  },
  {
    id: "2",
    date: "2026-12-13",
    type: "수입",
    category: "십일조헌금",
    personOrVendor: "홍길동",
    amount: 500000,
    memo: "12월 십일조",
    receiptType: "미첨부",
    approvalNo: "",
    receiptVerified: true,
  },
  {
    id: "3",
    date: "2026-12-13",
    type: "지출",
    category: "관리유지비",
    personOrVendor: "다산마트",
    amount: 84000,
    memo: "주방 및 예배실 비품 구입",
    receiptType: "현금영수증-지출증빙",
    approvalNo: "20261213001928",
    receiptVerified: true,
  },
];
