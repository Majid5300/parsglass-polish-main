import { Link } from "@tanstack/react-router";
import { LogOut, MapPin, Package, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";

const LINKS = [
  { to: "/account", label: "Overview", icon: User, exact: true },
  { to: "/account/orders", label: "Orders", icon: Package, exact: false },
  { to: "/account/addresses", label: "Addresses", icon: MapPin, exact: false },
  { to: "/account/profile", label: "Profile", icon: User, exact: false },
] as const;

export function AccountNav() {
  const { logout } = useAuth();

  return (
    <nav className="flex gap-1 overflow-x-auto lg:w-52 lg:shrink-0 lg:flex-col lg:overflow-visible">
      {LINKS.map(({ to, label, icon: Icon, exact }) => (
        <Link
          key={to}
          to={to}
          activeOptions={{ exact }}
          className="flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          activeProps={{ className: "bg-accent text-accent-foreground" }}
        >
          <Icon className="size-4" />
          {label}
        </Link>
      ))}
      <Button
        variant="ghost"
        className="shrink-0 justify-start px-3 text-muted-foreground lg:mt-2"
        onClick={logout}
      >
        <LogOut /> Sign out
      </Button>
    </nav>
  );
}
