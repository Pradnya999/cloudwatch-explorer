import { NextRequest, NextResponse } from "next/server";
import { DescribeLogGroupsCommand } from "@aws-sdk/client-cloudwatch-logs";
import { getClient } from "@/lib/aws";

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const region = searchParams.get("region") ?? "us-east-1";
  const profile = searchParams.get("profile") ?? "default";

  try {
    const client = getClient(region, profile);
    const groups = [];
    let nextToken: string | undefined;

    // DescribeLogGroups is paginated — fetch all pages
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

    return NextResponse.json(groups);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
