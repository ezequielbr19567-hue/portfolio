import { NextRequest, NextResponse } from "next/server";
import { relay } from "@/lib/ponte";
import { getAdminClient } from "@/lib/supabaseAdmin";
import { rejectCrossOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const forbidden = rejectCrossOrigin(request);
  if (forbidden) return forbidden;
  const supabase = getAdminClient();

  if (!supabase) {
    return (await relay(request, "/api/visit")) ?? NextResponse.json({ visits: null, configured: false });
  }

  const { data, error } = await supabase.rpc("increment_stat", {
    stat_id: "portfolio_visits",
  });

  if (error) {
    console.error(error);
    return NextResponse.json({ error: "Could not update visit count" }, { status: 500 });
  }

  return NextResponse.json({ visits: Number(data), configured: true });
}

export async function GET(request: NextRequest) {
  const supabase = getAdminClient();

  if (!supabase) {
    return (await relay(request, "/api/visit")) ?? NextResponse.json({ visits: null, configured: false });
  }

  const { data, error } = await supabase
    .from("site_stats")
    .select("value")
    .eq("id", "portfolio_visits")
    .maybeSingle();

  if (error) {
    console.error(error);
    return NextResponse.json({ error: "Could not read visit count" }, { status: 500 });
  }

  return NextResponse.json({ visits: Number(data?.value ?? 0), configured: true });
}
