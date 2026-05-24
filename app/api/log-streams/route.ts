import { NextRequest, NextResponse } from "next/server";
import { DescribeLogStreamsCommand } from "@aws-sdk/client-cloudwatch-logs";
import { getClient } from "@/lib/aws";

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const region = searchParams.get("region") ?? "us-east-1";
  const profile = searchParams.get("profile") ?? "default";
  const logGroup = searchParams.get("logGroup");

  if (!logGroup) {
    return NextResponse.json({ error: "logGroup is required" }, { status: 400 });
  }

  try {
    const client = getClient(region, profile);
    const res = await client.send(
      new DescribeLogStreamsCommand({
        logGroupName: logGroup,
        orderBy: "LastEventTime",
        descending: true,
        limit: 50,
      })
    );

    const streams = (res.logStreams ?? []).map((s) => ({
      name: s.logStreamName,
      lastEventTime: s.lastEventTimestamp ?? null,
    }));

    return NextResponse.json(streams);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
