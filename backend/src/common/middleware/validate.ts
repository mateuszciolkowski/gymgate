import type { Request, Response, NextFunction } from 'express';
import '../zodLocale.js';
import { z, type ZodSchema } from 'zod';

export const validate = (schema: ZodSchema) =>
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = (await schema.parseAsync({
        body: req.body,
        query: req.query,
        params: req.params,
      })) as { body?: unknown; query?: unknown; params?: unknown };
      // Handlers get the PARSED data: unknown keys are stripped (no mass assignment into Prisma)
      // and transforms/defaults apply. Only the parts a schema declares are replaced.
      if (parsed.body !== undefined) req.body = parsed.body;
      if (parsed.params !== undefined) req.params = parsed.params as Request["params"];
      // Express 5 exposes req.query through a getter, so it has to be redefined.
      if (parsed.query !== undefined) {
        Object.defineProperty(req, "query", { value: parsed.query, writable: true, configurable: true });
      }
      return next();
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: 'Nieprawidłowe dane',
          details: error.issues?.map(e => ({
            path: e.path?.join('.') || 'unknown',
            message: e.message
          })) || [],
        });
      }
      console.error("Validation middleware error:", error);
      return res.status(500).json({ success: false, error: 'Wewnętrzny błąd serwera' });
    }
  };
