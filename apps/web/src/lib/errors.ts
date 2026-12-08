export class AppError extends Error {
  public readonly code: string;
  public readonly statusCode: number;

  constructor(code: string, message: string, statusCode = 400) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export function toSafeErrorPayload(err: unknown): {
  statusCode: number;
  code: string;
  message: string;
} {
  if (err instanceof AppError) {
    return {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
    };
  }
  return {
    statusCode: 500,
    code: "INTERNAL_ERROR",
    message: "An unexpected error occurred.",
  };
}
