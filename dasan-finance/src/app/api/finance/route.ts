import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { isAuthenticated } from "@/lib/auth";
import { LedgerEntry, RECEIPT_TYPES, ReceiptType } from "@/types/finance";

function normalizeReceiptType(val: unknown): ReceiptType {
  const s = String(val || "미첨부");
  return (RECEIPT_TYPES as string[]).includes(s)
    ? (s as ReceiptType)
    : "미첨부";
}

export async function GET() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({
      connected: false,
      error: "Supabase 환경변수가 설정되지 않았습니다.",
    });
  }

  try {
    const { data, error } = await supabase
      .from("ledger_entries")
      .select("*")
      .order("date", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ connected: false, error: error.message });
    }

    const entries: LedgerEntry[] = (data || []).map((row) => ({
      id: String(row.id),
      date: String(row.date),
      type: row.type === "지출" ? "지출" : "수입",
      category: String(row.category),
      personOrVendor: String(row.person_or_vendor || "무명"),
      amount: Number(row.amount) || 0,
      memo: String(row.memo || ""),
      receiptType: normalizeReceiptType(row.receipt_type),
      approvalNo: String(row.approval_no || ""),
      receiptVerified: Boolean(row.receipt_verified),
      createdAt: row.created_at ? String(row.created_at) : undefined,
    }));

    return NextResponse.json({ connected: true, entries });
  } catch (err) {
    return NextResponse.json({
      connected: false,
      error: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

export async function POST(req: NextRequest) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ error: "Not configured" }, { status: 500 });
  }

  const body = await req.json();
  const items: LedgerEntry[] = Array.isArray(body.entries)
    ? body.entries
    : body.entry
      ? [body.entry]
      : [];

  if (items.length === 0) {
    return NextResponse.json({ error: "No entries provided" }, { status: 400 });
  }

  const rows = items.map((e) => ({
    id: e.id,
    date: e.date,
    type: e.type,
    category: e.category,
    person_or_vendor: e.personOrVendor,
    amount: e.amount,
    memo: e.memo || "",
    receipt_type: e.receiptType || "미첨부",
    approval_no: e.approvalNo || "",
    receipt_verified: Boolean(e.receiptVerified),
  }));

  const { error } = await supabase.from("ledger_entries").insert(rows);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

export async function PUT(req: NextRequest) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ error: "Not configured" }, { status: 500 });
  }

  const body = await req.json();
  if (!body.entry) {
    return NextResponse.json({ error: "Missing entry" }, { status: 400 });
  }

  const e: LedgerEntry = body.entry;
  const { error } = await supabase
    .from("ledger_entries")
    .update({
      date: e.date,
      type: e.type,
      category: e.category,
      person_or_vendor: e.personOrVendor,
      amount: e.amount,
      memo: e.memo || "",
      receipt_type: e.receiptType || "미첨부",
      approval_no: e.approvalNo || "",
      receipt_verified: Boolean(e.receiptVerified),
    })
    .eq("id", e.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ error: "Not configured" }, { status: 500 });
  }

  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  const { error } = await supabase.from("ledger_entries").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
