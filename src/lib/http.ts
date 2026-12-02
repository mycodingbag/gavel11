import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";

/** An error whose message is safe to show to the user. */
export class AppError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export const ok = <T>(data: T, status = 200) => NextResponse.json(data, { status });

/** Wraps a route handler so thrown AppErrors and validation errors become JSON responses. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response> | Response) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof AppError) return NextResponse.json({ error: e.message }, { status: e.status });
      if (e instanceof ZodError) {
        const msg = e.issues[0]?.message ?? "Some fields aren’t valid.";
        return NextResponse.json({ error: msg }, { status: 422 });
      }
      console.error(e);
      return NextResponse.json({ error: "Something went wrong on the server. Try again." }, { status: 500 });
    }
  };
}

export async function body<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new AppError("The request body isn’t valid JSON.");
  }
  return schema.parse(raw);
}
