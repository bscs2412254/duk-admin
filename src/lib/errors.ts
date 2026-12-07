import { ZodError } from "zod";

/** Error carrying an HTTP status, safe to show to the user. */
export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
    public fieldErrors?: Record<string, string>,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const notFound = (what = "Record") => new AppError(404, `${what} not found`);
export const forbidden = (msg = "You do not have permission to do this") => new AppError(403, msg);
export const unauthorized = () => new AppError(401, "Please log in again");
export const badRequest = (msg: string, fieldErrors?: Record<string, string>) => new AppError(400, msg, fieldErrors);

export function zodFieldErrors(err: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".") || "_form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export interface ErrorInfo {
  status: number;
  message: string;
  fieldErrors?: Record<string, string>;
}

/** Convert any thrown value to a user-safe error description (never leaks internals). */
export function toErrorInfo(err: unknown): ErrorInfo {
  if (err instanceof AppError) return { status: err.status, message: err.message, fieldErrors: err.fieldErrors };
  if (err instanceof ZodError) {
    return { status: 400, message: "Please correct the highlighted fields", fieldErrors: zodFieldErrors(err) };
  }
  if (typeof err === "object" && err !== null && "code" in err) {
    const code = (err as { code?: string }).code;
    if (code === "P2002") return { status: 409, message: "A record with these details already exists" };
    if (code === "P2025") return { status: 404, message: "Record not found" };
    if (code === "P2003") return { status: 409, message: "This record is still linked to other records" };
  }
  console.error(err);
  return { status: 500, message: "Something went wrong. Please try again." };
}
