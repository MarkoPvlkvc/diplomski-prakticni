import type { Response } from "express";
import {
  ServiceError,
  httpStatusForErrorCode,
} from "../errors.js";

export function renderData<T>(res: Response, value: T): void {
  res.status(200).json({ data: value });
}

export function renderErrors(
  res: Response,
  errors: ServiceError | ServiceError[],
): void {
  const list = Array.isArray(errors) ? errors : [errors];
  const status = list
    .map((e) => httpStatusForErrorCode(e.code))
    .reduce((a, b) => Math.max(a, b), 0);
  res.status(status).json({
    errors: list.map((e) => {
      const body: { code: string; message: string; field?: string } = {
        code: e.code,
        message: e.message,
      };
      if (e.field !== undefined) body.field = e.field;
      return body;
    }),
  });
}
