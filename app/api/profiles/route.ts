import { NextResponse } from "next/server";
import { listProfiles } from "@/lib/profiles";

export async function GET() {
  const profiles = listProfiles();
  return NextResponse.json(profiles);
}
