import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DrawerContent, DialogTitle } from "@/components/ui/dialog";
import { AdminSidebar } from "./AdminSidebar";

/** Fixed sidebar on desktop, drawer on mobile. */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-surface">
      <aside className="hidden w-60 shrink-0 border-e border-border bg-card lg:block">
        <div className="sticky top-0 h-screen">
          <AdminSidebar />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-3 border-b border-border bg-card px-4 lg:hidden">
          <Button variant="ghost" size="icon" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="size-5" />
          </Button>
          <span className="font-semibold">Admin</span>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DrawerContent side="start" className="bg-card" aria-describedby={undefined}>
          <DialogTitle className="sr-only">Admin navigation</DialogTitle>
          <Button
            variant="ghost"
            size="icon-sm"
            className="absolute end-3 top-3.5 z-10"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
          >
            <X />
          </Button>
          <AdminSidebar onNavigate={() => setOpen(false)} />
        </DrawerContent>
      </Dialog>
    </div>
  );
}

/** Page title row used at the top of every admin screen. */
export function AdminPageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
        {description && (
          <p className="mt-1 text-sm text-muted-foreground">
            <span>{description}</span>
          </p>
        )}
      </div>
      {action}
    </div>
  );
}
