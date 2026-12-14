import { expect, it } from "vitest";
import { limitKey } from "./limit";

it.each<[unknown, string | null]>([
  [{ statusCode: 429, responseBody: '{"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier"}' }, "busyToday"],
  [{ statusCode: 429, responseBody: '{"quotaId":"GenerateRequestsPerMinutePerProjectPerModel-FreeTier"}' }, "busy"],
  [{ statusCode: 429 }, "busy"],
  [{ statusCode: 503, responseBody: "PerDay" }, null],
  [{ statusCode: 500 }, null],
  [undefined, null],
])("limitKey(%o) is %s", (e, key) => expect(limitKey(e)).toBe(key));
