import { Router } from "express";
import * as authController from "./auth.controller.js";
import { validate } from "../../common/middleware/validate.js";
import { authMiddleware } from "../../common/middleware/auth.js";
import { authRateLimiter, emailRateLimiter } from "../../common/middleware/rateLimit.js";
import {
  registerSchema,
  loginSchema,
  mobileRegisterSchema,
  mobileLoginSchema,
  refreshTokenSchema,
  deleteAccountSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  changeEmailSchema,
  confirmEmailSchema,
  updateProfileSchema,
} from "./auth.schema.js";

const router = Router();

router.post(
  "/register",
  authRateLimiter,
  validate(registerSchema),
  authController.register,
);
router.post(
  "/login",
  authRateLimiter,
  validate(loginSchema),
  authController.login,
);
router.get("/me", authMiddleware, authController.getCurrentUser);
// Account deletion (D4): password confirmation; same brute-force limit as login.
router.delete("/account", authMiddleware, authRateLimiter, validate(deleteAccountSchema), authController.deleteAccount);

// Account self-service (both clients). Reset and confirmation links open pages hosted by the PWA.
router.post("/forgot-password", authRateLimiter, validate(forgotPasswordSchema), emailRateLimiter, authController.forgotPassword);
router.post("/reset-password", authRateLimiter, validate(resetPasswordSchema), authController.resetPassword);
router.post("/confirm-email", authRateLimiter, validate(confirmEmailSchema), authController.confirmEmail);
router.post("/change-password", authMiddleware, authRateLimiter, validate(changePasswordSchema), authController.changePassword);
router.post("/change-email", authMiddleware, authRateLimiter, validate(changeEmailSchema), authController.changeEmail);
router.patch("/me", authMiddleware, validate(updateProfileSchema), authController.updateProfile);
router.post("/renew", authMiddleware, authController.renewSession);
router.get("/export", authMiddleware, authRateLimiter, authController.exportData);

// Mobile sessions (access JWT 1 h + rotating refresh token). Same rate limit as login/register.
router.post("/mobile/register", authRateLimiter, validate(mobileRegisterSchema), authController.mobileRegister);
router.post("/mobile/login", authRateLimiter, validate(mobileLoginSchema), authController.mobileLogin);
router.post("/mobile/refresh", validate(refreshTokenSchema), authController.mobileRefresh);
router.post("/mobile/logout", validate(refreshTokenSchema), authController.mobileLogout);

export default router;
