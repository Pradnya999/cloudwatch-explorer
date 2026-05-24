import { NextRequest, NextResponse } from "next/server";
import { FilterLogEventsCommand } from "@aws-sdk/client-cloudwatch-logs";
import { getClient } from "@/lib/aws";

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const region  = searchParams.get("region")   ?? "us-east-1";
  const profile = searchParams.get("profile")  ?? "default";
  const logGroup = searchParams.get("logGroup");
  const filter   = searchParams.get("filter")  ?? "";
  const start    = searchParams.get("start");
  const end      = searchParams.get("end");
  // Comma-separated list of stream names to scope the query
  const streamsParam = searchParams.get("streams");

  if (!logGroup) {
    return NextResponse.json({ error: "logGroup is required" }, { status: 400 });
  }

  try {
    const client = getClient(region, profile);

    const res = await client.send(
      new FilterLogEventsCommand({
        logGroupName: logGroup,
        logStreamNames: streamsParam ? streamsParam.split(",") : undefined,
        filterPattern: filter || undefined,
        startTime: start ? Number(start) : undefined,
        endTime:   end   ? Number(end)   : undefined,
        limit: 200,
      })
    );

    const events = (res.events ?? []).map((e) => ({
      id: e.eventId,
      timestamp: e.timestamp,
      message: e.message,
      stream: e.logStreamName,
    }));

    return NextResponse.json(events);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
