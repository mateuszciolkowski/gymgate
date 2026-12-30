import type { Request, Response } from "express";
import { sendError } from "../../common/errors.js";
import type { AuthRequest } from "../../common/middleware/auth.js";
import * as authService from "./auth.service.js";
import * as mobileService from "./auth.mobile.service.js";
import * as accountService from "./auth.account.service.js";
import { recordAccount } from "../activity/activity.service.js";
import { getUserById } from "../user/user.service.js";

export const register = async (req: Request, res: Response) => {
  try {
    const result = await authService.register(req.body);
    recordAccount(req, result.user.id, "account.register");
    res.status(201).json({ success: true, data: result });
  } catch (error) {
    sendError(res, error);
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const result = await authService.login(req.body);
    recordAccount(req, result.user.id, "account.login");
    res.json({ success: true, data: result });
  } catch (error) {
    sendError(res, error);
  }
};

export const getCurrentUser = async (req: AuthRequest, res: Response) => {
  try {
    const user = await getUserById(req.userId!);
    res.json({ success: true, data: user });
  } catch (error) {
    sendError(res, error);
  }
};

export const mobileRegister = async (req: Request, res: Response) => {
  try {
    const result = await mobileService.register(req.body);
    recordAccount(req, result.user.id, "account.register");
    res.status(201).json({ success: true, data: result });
  } catch (error) {
    sendError(res, error);
  }
};

export const mobileLogin = async (req: Request, res: Response) => {
  try {
    const result = await mobileService.login(req.body);
    recordAccount(req, result.user.id, "account.login");
    res.json({ success: true, data: result });
  } catch (error) {
    sendError(res, error);
  }
};

export const mobileRefresh = async (req: Request, res: Response) => {
  try {
    res.json({ success: true, data: await mobileService.refresh(req.body.refreshToken) });
  } catch (error) {
    sendError(res, error);
  }
};

export const mobileLogout = async (req: Request, res: Response) => {
  try {
    await mobileService.logout(req.body.refreshToken);
    res.json({ success: true, data: null });
  } catch (error) {
    sendError(res, error);
  }
};

export const deleteAccount = async (req: AuthRequest, res: Response) => {
  try {
    await authService.deleteAccount(req.userId!, req.body.password);
    res.json({ success: true, data: null });
  } catch (error) {
    sendError(res, error);
  }
};

// Account self-service. Handlers are thin: `ok` answers `{ success: true, data }` or maps the error.
const ok = async (res: Response, work: () => Promise<unknown>) => {
  try {
    res.json({ success: true, data: (await work()) ?? null });
  } catch (error) {
    sendError(res, error);
  }
};

export const forgotPassword = (req: Request, res: Response) =>
  ok(res, () => accountService.requestPasswordReset(req.body.email));
export const resetPassword = (req: Request, res: Response) =>
  ok(res, async () => recordAccount(req, await accountService.resetPassword(req.body.token, req.body.password), "account.resetPassword"));
export const changePassword = (req: AuthRequest, res: Response) =>
  ok(res, () => accountService.changePassword(req.userId!, req.body));
export const changeEmail = (req: AuthRequest, res: Response) =>
  ok(res, () => accountService.requestEmailChange(req.userId!, req.body.password, req.body.newEmail));
export const confirmEmail = (req: Request, res: Response) =>
  ok(res, async () => {
    const { userId, email } = await accountService.confirmEmailChange(req.body.token);
    recordAccount(req, userId, "account.confirmEmail");
    return { email };
  });
export const updateProfile = (req: AuthRequest, res: Response) =>
  ok(res, () => accountService.updateProfile(req.userId!, req.body));
export const renewSession = (req: AuthRequest, res: Response) =>
  ok(res, () => accountService.renewSession(req.userId!));
export const exportData = (req: AuthRequest, res: Response) =>
  ok(res, () => accountService.exportData(req.userId!));
