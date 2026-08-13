import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/misc";
import { Container } from "@/components/layout/Container";
import { StorefrontLayout } from "@/components/layout/StorefrontLayout";
import { useAuth, useLogin, useRegister } from "@/hooks/use-auth";
import { ApiError } from "@/lib/api/client";

const searchSchema = z.object({
  /** Where to send the user after a successful sign-in. */
  redirect: z.string().optional(),
  tab: z.enum(["login", "register"]).optional(),
});

export const Route = createFileRoute("/auth")({
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: "Sign in — Storefront" }] }),
  component: AuthPage,
});

const PHONE_PATTERN = /^09\d{9}$/;

function AuthPage() {
  const { redirect, tab } = Route.useSearch();
  const navigate = useNavigate();
  const { isAuthenticated, isAdmin } = useAuth();

  // Single place that decides where an authenticated visitor goes, covering
  // both a fresh sign-in and someone landing here with a live session. The
  // forms deliberately do not navigate themselves: when they did, this effect
  // fired first on the cache write and beat them to it, so admins ended up on
  // the customer panel instead of /admin.
  useEffect(() => {
    if (!isAuthenticated) return;
    navigate({ to: redirect || (isAdmin ? "/admin" : "/account"), replace: true });
  }, [isAuthenticated, isAdmin, navigate, redirect]);

  return (
    <StorefrontLayout>
      <Container className="flex justify-center py-12 sm:py-20">
        <div className="w-full max-w-sm">
          <div className="mb-8 text-center">
            <span className="mx-auto flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <ShoppingBag className="size-5" />
            </span>
            <h1 className="mt-4 text-xl font-semibold tracking-tight">Welcome</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Sign in or create an account to place an order.
            </p>
          </div>

          <Tabs defaultValue={tab ?? "login"}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="login">Sign in</TabsTrigger>
              <TabsTrigger value="register">Register</TabsTrigger>
            </TabsList>

            <TabsContent value="login">
              <LoginForm />
            </TabsContent>
            <TabsContent value="register">
              <RegisterForm />
            </TabsContent>
          </Tabs>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            By continuing you agree to the store terms.{" "}
            <Link to="/products" className="underline underline-offset-2">
              Keep browsing
            </Link>
          </p>
        </div>
      </Container>
    </StorefrontLayout>
  );
}

function LoginForm() {
  const login = useLogin();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!PHONE_PATTERN.test(phone)) {
      setError("Enter an 11-digit number starting with 09");
      return;
    }
    try {
      const res = await login.mutateAsync({ phone, password });
      // Navigation is handled by AuthPage's redirect effect.
      toast.success(`Welcome back, ${res.user.name || res.user.phone}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not sign in");
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <Field label="Phone number" htmlFor="login-phone" required>
        <Input
          id="login-phone"
          className="num"
          inputMode="numeric"
          autoComplete="tel"
          placeholder="09123456789"
          value={phone}
          onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 11))}
        />
      </Field>

      <Field label="Password" htmlFor="login-password" error={error} required>
        <Input
          id="login-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </Field>

      <Button type="submit" className="w-full" loading={login.isPending}>
        Sign in
      </Button>
    </form>
  );
}

function RegisterForm() {
  const register = useRegister();
  const [form, setForm] = useState({ name: "", phone: "", password: "" });
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!form.name.trim()) return setError("Enter your name");
    if (!PHONE_PATTERN.test(form.phone)) {
      return setError("Enter an 11-digit number starting with 09");
    }
    if (form.password.length < 8) return setError("Password must be at least 8 characters");

    try {
      await register.mutateAsync(form);
      toast.success("Account created");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create the account");
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <Field label="Full name" htmlFor="reg-name" required>
        <Input
          id="reg-name"
          autoComplete="name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
      </Field>

      <Field label="Phone number" htmlFor="reg-phone" required>
        <Input
          id="reg-phone"
          className="num"
          inputMode="numeric"
          autoComplete="tel"
          placeholder="09123456789"
          value={form.phone}
          onChange={(e) =>
            setForm({ ...form, phone: e.target.value.replace(/\D/g, "").slice(0, 11) })
          }
        />
      </Field>

      <Field
        label="Password"
        htmlFor="reg-password"
        error={error}
        hint="At least 8 characters"
        required
      >
        <Input
          id="reg-password"
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
        />
      </Field>

      <Button type="submit" className="w-full" loading={register.isPending}>
        Create account
      </Button>
    </form>
  );
}
