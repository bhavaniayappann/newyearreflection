import { Suspense } from "react";
import { Frame } from "@/components/frame";
import { LoginForm } from "@/components/login-form";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return (
    <Frame>
      <Suspense>
        <LoginForm />
      </Suspense>
    </Frame>
  );
}
