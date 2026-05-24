import { NextRequest, NextResponse } from "next/server";
import { FilterLogEventsCommand } from "@aws-sdk/client-cloudwatch-logs";
import { getClient } from "@/lib/aws";

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const region  = searchParams.get("region")   ?? "us-east-1";
  const profile = searchParams.get("profile")  ?? "default";
  const logGroups = searchParams.getAll("logGroup");
  const filter   = searchParams.get("filter")  ?? "";
  const start    = searchParams.get("start");
  const end      = searchParams.get("end");
  const streamsParam = searchParams.get("streams");

  if (logGroups.length === 0) {
    return NextResponse.json({ error: "logGroup is required" }, { status: 400 });
  }

  try {
    const client = getClient(region, profile);
    const perGroupLimit = Math.max(50, Math.ceil(200 / logGroups.length));

    const results = await Promise.allSettled(
      logGroups.map((lg) =>
        client.send(
          new FilterLogEventsCommand({
            logGroupName: lg,
            // stream filter only makes sense for a single-group query
            logStreamNames: logGroups.length === 1 && streamsParam ? streamsParam.split(",") : undefined,
            filterPattern: filter || undefined,
            startTime: start ? Number(start) : undefined,
            endTime:   end   ? Number(end)   : undefined,
            limit: perGroupLimit,
          })
        )
      )
    );

    const events = results
      .flatMap((result, i) => {
        if (result.status === "rejected") return [];
        return (result.value.events ?? []).map((e) => ({
          id: `${logGroups[i]}\x00${e.eventId}`,
          timestamp: e.timestamp,
          message: e.message,
          stream: e.logStreamName,
          logGroup: logGroups.length > 1 ? logGroups[i] : undefined,
        }));
      })
      .sort((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0));

    return NextResponse.json(events);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
