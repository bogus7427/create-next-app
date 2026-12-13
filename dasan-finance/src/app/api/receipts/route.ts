import { NextRequest, NextResponse } from "next/server";
import { fetchAllRows, getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { isAuthenticated } from "@/lib/auth";
import {
  ChurchLegalInfo,
  DonationReceiptRecord,
  DonorProfile,
} from "@/types/finance";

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
    const [donorRows, receiptRows, churchRes] = await Promise.all([
      fetchAllRows((from, to) =>
        supabase.from("donor_profiles").select("*").order("name").range(from, to),
      ),
      fetchAllRows((from, to) =>
        supabase
          .from("donation_receipts")
          .select("*")
          .order("issued_date", { ascending: false })
          .order("serial_no", { ascending: false })
          .order("id")
          .range(from, to),
      ),
      supabase
        .from("church_legal_info")
        .select("*")
        .eq("id", "default")
        .maybeSingle(),
    ]);

    if (churchRes.error) throw new Error(churchRes.error.message);

    const donors: DonorProfile[] = donorRows.map((r) => ({
      name: String(r.name),
      residentNo: String(r.resident_no || ""),
      address: String(r.address || ""),
      aliases: String(r.aliases || ""),
      updatedAt: r.updated_at ? String(r.updated_at) : undefined,
    }));

    const receipts: DonationReceiptRecord[] = receiptRows.map(
      (r) => ({
        id: String(r.id),
        serialNo: String(r.serial_no),
        fiscalYear: Number(r.fiscal_year) || 2026,
        issuedDate: String(r.issued_date),
        donorName: String(r.donor_name),
        residentNo: String(r.resident_no || ""),
        address: String(r.address || ""),
        donationType: String(r.donation_type || "종교단체기부금"),
        donationCode: String(r.donation_code || "41"),
        amount: Number(r.amount) || 0,
        createdAt: r.created_at ? String(r.created_at) : undefined,
      }),
    );

    const churchInfo: ChurchLegalInfo | null = churchRes.data
      ? {
          churchName: String(churchRes.data.church_name || "다산교회"),
          churchRegNo: String(churchRes.data.church_reg_no || "000-82-00000"),
          churchAddress: String(
            churchRes.data.church_address || "경기도 남양주시 다산동",
          ),
          pastorName: String(churchRes.data.pastor_name || "담임목사"),
          sealImageDataUrl: String(churchRes.data.seal_image_data_url || ""),
        }
      : null;

    return NextResponse.json({ connected: true, donors, receipts, churchInfo });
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

  if (body.donor) {
    const d: DonorProfile = body.donor;
    const { error } = await supabase.from("donor_profiles").upsert({
      name: d.name,
      resident_no: d.residentNo || "",
      address: d.address || "",
      aliases: d.aliases || "",
      updated_at: new Date().toISOString(),
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }

  if (Array.isArray(body.donors) && body.donors.length > 0) {
    const rows = (body.donors as DonorProfile[]).map((d) => ({
      name: d.name,
      resident_no: d.residentNo || "",
      address: d.address || "",
      aliases: d.aliases || "",
      updated_at: new Date().toISOString(),
    }));
    const { error } = await supabase.from("donor_profiles").upsert(rows);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }

  if (Array.isArray(body.receipts) && body.receipts.length > 0) {
    const rows = (body.receipts as DonationReceiptRecord[]).map((r) => ({
      id: r.id,
      serial_no: r.serialNo,
      fiscal_year: r.fiscalYear,
      issued_date: r.issuedDate,
      donor_name: r.donorName,
      resident_no: r.residentNo || "",
      address: r.address || "",
      donation_type: r.donationType || "종교단체기부금",
      donation_code: r.donationCode || "41",
      amount: r.amount,
    }));
    const { error } = await supabase.from("donation_receipts").upsert(rows);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }

  if (body.churchInfo) {
    const c: ChurchLegalInfo = body.churchInfo;
    const { error } = await supabase.from("church_legal_info").upsert({
      id: "default",
      church_name: c.churchName,
      church_reg_no: c.churchRegNo,
      church_address: c.churchAddress,
      pastor_name: c.pastorName,
      seal_image_data_url: c.sealImageDataUrl || "",
      updated_at: new Date().toISOString(),
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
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

  const { error } = await supabase
    .from("donation_receipts")
    .delete()
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
