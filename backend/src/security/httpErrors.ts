import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { ZodError } from "zod";

/** An error with an HTTP status and a message that is safe to show to the user. */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
  }
}

export const notFound = (what = "Not found.") => new HttpError(404, what);

/**
 * Central error handler. Known errors become clear 4xx answers; anything else is logged
 * on the server and answered with a generic 500, so stack traces never reach the browser.
 */
export function handleError(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, details: err.details });
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json({ error: "Some fields are not valid.", details: err.flatten().fieldErrors });
    return;
  }
  if (err instanceof multer.MulterError) {
    const message = err.code === "LIMIT_FILE_SIZE" ? "Please upload a file of 10 MB or less." : "Please upload one file.";
    res.status(400).json({ error: message });
    return;
  }
  if (err instanceof SyntaxError && "body" in err) {
    res.status(400).json({ error: "The request body is not valid JSON." });
    return;
  }
  console.error(err);
  res.status(500).json({ error: "Something went wrong on our side." });
}
