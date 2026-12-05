import { useRouter } from "expo-router";
import { authErrorMessage, ForgotPasswordScreen, FORGOT_FAILED_TEXT } from "@/features/auth";
import { useSession } from "@/providers";

export default function ForgotPassword() {
  const router = useRouter();
  const { session } = useSession();
  const submit = (email: string) =>
    session.forgotPassword(email).catch((error: unknown) => {
      throw new Error(authErrorMessage(error, FORGOT_FAILED_TEXT));
    });
  return <ForgotPasswordScreen onSubmit={submit} onBackToLogin={() => router.replace("/login")} />;
}
