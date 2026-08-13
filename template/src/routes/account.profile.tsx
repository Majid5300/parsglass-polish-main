import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { authApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import { ApiError } from "@/lib/api/client";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/account/profile")({
  component: ProfilePage,
});

function ProfilePage() {
  return (
    <div className="space-y-6">
      <ProfileCard />
      <PasswordCard />
    </div>
  );
}

function ProfileCard() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");

  const save = useMutation({
    mutationFn: () => authApi.updateProfile({ name, email: email || null }),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.auth.me, updated);
      toast.success("Profile updated");
    },
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : "Could not update profile"),
  });

  return (
    <Card>
      <CardContent className="p-5 pt-5">
        <h2 className="mb-4 text-sm font-semibold">Profile details</h2>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <Field
            label="Phone number"
            htmlFor="profile-phone"
            hint="Your phone is your login and cannot be changed here"
          >
            <Input id="profile-phone" className="num" value={user?.phone ?? ""} disabled />
          </Field>
          <Field label="Full name" htmlFor="profile-name" required>
            <Input id="profile-name" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Email" htmlFor="profile-email" hint="Optional">
            <Input
              id="profile-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <Button type="submit" loading={save.isPending}>
            Save changes
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function PasswordCard() {
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNext] = useState("");
  const [error, setError] = useState<string | null>(null);

  const change = useMutation({
    mutationFn: () => authApi.changePassword({ currentPassword, newPassword }),
    onSuccess: () => {
      setCurrent("");
      setNext("");
      setError(null);
      toast.success("Password changed");
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : "Could not change password"),
  });

  return (
    <Card>
      <CardContent className="p-5 pt-5">
        <h2 className="mb-4 text-sm font-semibold">Change password</h2>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (newPassword.length < 8) {
              setError("New password must be at least 8 characters");
              return;
            }
            change.mutate();
          }}
        >
          <Field label="Current password" htmlFor="pw-current" required>
            <Input
              id="pw-current"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrent(e.target.value)}
            />
          </Field>
          <Field
            label="New password"
            htmlFor="pw-new"
            error={error}
            hint="At least 8 characters"
            required
          >
            <Input
              id="pw-new"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNext(e.target.value)}
            />
          </Field>
          <Button type="submit" loading={change.isPending}>
            Change password
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
