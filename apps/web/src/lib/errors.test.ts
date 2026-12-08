import { describe, expect, it } from "vitest";
import { AppError, toSafeErrorPayload } from "./errors";

describe("Safe error serialization", () => {
  it("preserves AppError code and status", () => {
    const payload = toSafeErrorPayload(
      new AppError("APPOINTMENT_SLOT_UNAVAILABLE", "Slot taken", 409),
    );
    expect(payload).toEqual({
      statusCode: 409,
      code: "APPOINTMENT_SLOT_UNAVAILABLE",
      message: "Slot taken",
    });
  });

  it("hides unknown internal errors and stack traces", () => {
    const payload = toSafeErrorPayload(new Error("relation \"patients\" does not exist"));
    expect(payload).toEqual({
      statusCode: 500,
      code: "INTERNAL_ERROR",
      message: "An unexpected error occurred.",
    });
  });
});
