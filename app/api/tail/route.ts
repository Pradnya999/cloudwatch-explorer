import { NextRequest } from "next/server";
import { FilterLogEventsCommand } from "@aws-sdk/client-cloudwatch-logs";
import { getClient } from "@/lib/aws";

// Streams new log events to the client using Server-Sent Events.
// Polls FilterLogEvents every 2 seconds and pushes any new events.
// The client closes the connection to stop the stream.
export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const region   = searchParams.get("region")   ?? "us-east-1";
  const profile  = searchParams.get("profile")  ?? "default";
  const logGroup = searchParams.get("logGroup");
  const filter   = searchParams.get("filter")   ?? "";

  if (!logGroup) {
    return new Response("logGroup is required", { status: 400 });
  }

  const client = getClient(region, profile);

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: object) => {
        controller.enqueue(`data: ${JSON.stringify(data)}\n\n`);
      };

      // Track the latest event time seen so we don't re-send old events
      let since = Date.now() - 10_000; // start with last 10s

      const poll = async () => {
        try {
          const res = await client.send(
            new FilterLogEventsCommand({
              logGroupName: logGroup,
              filterPattern: filter || undefined,
              startTime: since,
              limit: 100,
            })
          );

          for (const event of res.events ?? []) {
            send({
              id: event.eventId,
              timestamp: event.timestamp,
              message: event.message,
              stream: event.logStreamName,
            });
            if (event.timestamp && event.timestamp > since) {
              since = event.timestamp + 1;
            }
          }
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          send({ error: message });
          controller.close();
          return;
        }

        // Schedule next poll unless the client disconnected
        if (!req.signal.aborted) {
          setTimeout(poll, 2000);
        } else {
          controller.close();
        }
      };

      req.signal.addEventListener("abort", () => controller.close());
      poll();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
