import { NextResponse } from "next/server";
import { DPDP_POLICY } from "@/lib/dpdp";

/**
 * DPDP compliance endpoint: since we do not persist user audio or personal data,
 * deletion requests are acknowledged immediately with no stored records to remove.
 */
export async function POST() {
  return NextResponse.json({
    status: "acknowledged",
    message:
      "No personal data or audio recordings are stored by this application. " +
      "All uploads are processed ephemerally in memory and discarded after analysis. " +
      "There is nothing to delete from our systems.",
    policy: DPDP_POLICY,
    timestamp: new Date().toISOString(),
  });
}

export async function GET() {
  return NextResponse.json({
    dataStored: false,
    records: [],
    policy: DPDP_POLICY,
  });
}
