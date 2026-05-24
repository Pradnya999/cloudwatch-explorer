import { NextRequest, NextResponse } from "next/server";
import { DescribeLogGroupsCommand } from "@aws-sdk/client-cloudwatch-logs";
import { getClient } from "@/lib/aws";

function isAccessDenied(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const name = (err as { name?: string }).name ?? "";
  const msg = err.message ?? "";
  return name === "AccessDeniedException" || msg.includes("not authorized") || msg.includes("AccessDenied");
}

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const region = searchParams.get("region") ?? "us-east-1";
  const profile = searchParams.get("profile") ?? "default";

  try {
    const client = getClient(region, profile);
    const groups = [];
    let nextToken: string | undefined;

    do {
      const res = await client.send(
        new DescribeLogGroupsCommand({ nextToken, limit: 50 })
      );
      for (const g of res.logGroups ?? []) {
        groups.push({
          name: g.logGroupName,
          retentionDays: g.retentionInDays ?? null,
          storedBytes: g.storedBytes ?? 0,
        });
      }
      nextToken = res.nextToken;
    } while (nextToken);

    return NextResponse.json({ groups });
  } catch (err: unknown) {
    if (isAccessDenied(err)) {
      return NextResponse.json({ groups: [], accessDenied: true });
    }
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
