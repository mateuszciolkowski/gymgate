import type { Response } from "express";
import { Prisma } from "@prisma/client";

export class AppError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = this.constructor.name;
    this.status = status;
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Not found") {
    super(message, 404);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "Forbidden") {
    super(message, 403);
  }
}

export class ConflictError extends AppError {
  constructor(message = "Conflict") {
    super(message, 409);
  }
}

export class BadRequestError extends AppError {
  constructor(message = "Bad request") {
    super(message, 400);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Unauthorized") {
    super(message, 401);
  }
}

// Prisma errors caused by the request itself (same mapping as sync's toRejection): a 4xx, not a 500.
const prismaStatus = (error: unknown): { status: number; message: string } | null => {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2025") return { status: 404, message: "Rekord nie istnieje" };
    if (error.code === "P2003") return { status: 400, message: "Powiązany rekord nie istnieje" };
    if (error.code === "P2002") return { status: 409, message: "Rekord już istnieje" };
    if (["P2000", "P2006", "P2007", "P2020", "P2033"].includes(error.code)) {
      return { status: 400, message: "Nieprawidłowa wartość" };
    }
  }
  return null;
};

export const sendError = (res: Response, error: unknown) => {
  if (error instanceof AppError) {
    return res
      .status(error.status)
      .json({ success: false, error: error.message });
  }

  const mapped = prismaStatus(error);
  if (mapped) {
    return res.status(mapped.status).json({ success: false, error: mapped.message });
  }

  console.error("Unhandled error:", error);
  return res
    .status(500)
    .json({ success: false, error: "Wewnętrzny błąd serwera" });
};
