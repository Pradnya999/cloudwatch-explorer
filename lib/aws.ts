import { CloudWatchLogsClient } from "@aws-sdk/client-cloudwatch-logs";
import { fromIni } from "@aws-sdk/credential-providers";

// Returns a CloudWatch Logs client configured for the given region and
// named AWS profile (from ~/.aws/credentials or ~/.aws/config).
export function getClient(region: string, profile: string): CloudWatchLogsClient {
  return new CloudWatchLogsClient({
    region,
    credentials: fromIni({ profile }),
  });
}
