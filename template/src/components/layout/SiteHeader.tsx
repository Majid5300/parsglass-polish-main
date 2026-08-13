import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { LayoutDashboard, LogOut, Menu, Search, ShoppingBag, User, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Container } from "./Container";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { categoriesApi, settingsApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export function SiteHeader() {
  const navigate = useNavigate();
  const { itemCount } = useCart();
  const { isAuthenticated, isAdmin, user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [term, setTerm] = useState("");

  const { data: categories = [] } = useQuery({
    queryKey: queryKeys.categories.all,
    queryFn: categoriesApi.list,
    staleTime: 5 * 60 * 1000,
  });
  const { data: settings } = useQuery({
    queryKey: queryKeys.settings.all,
    queryFn: settingsApi.get,
    staleTime: 5 * 60 * 1000,
  });

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    setMobileOpen(false);
    navigate({ to: "/products", search: { q: term || undefined, page: 1 } });
  }

  return (
    <>
      {settings?.announcement && (
        <div className="bg-primary px-4 py-2 text-center text-xs font-medium text-primary-foreground">
          {settings.announcement}
        </div>
      )}

      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
        <Container>
          <div className="flex h-16 items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle menu"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </Button>

            <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <ShoppingBag className="size-4" />
              </span>
              <span className="hidden text-base sm:inline">
                {settings?.storeName ?? "Storefront"}
              </span>
            </Link>

            <nav className="hidden items-center gap-1 lg:flex">
              <HeaderLink to="/products">All products</HeaderLink>
              {categories.slice(0, 4).map((c) => (
                <HeaderLink key={c.id} to="/products" search={{ category: c.slug, page: 1 }}>
                  {c.name}
                </HeaderLink>
              ))}
            </nav>

            <form onSubmit={submitSearch} className="ms-auto hidden max-w-xs flex-1 md:block">
              <div className="relative">
                <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                  placeholder="Search products"
                  className="ps-9"
                  aria-label="Search products"
                />
              </div>
            </form>

            <div className="ms-auto flex items-center gap-1 md:ms-0">
              <Button
                variant="ghost"
                size="icon"
                className="relative"
                onClick={() => setCartOpen(true)}
                aria-label={`Cart, ${itemCount} items`}
              >
                <ShoppingBag className="size-5" />
                {itemCount > 0 && (
                  <span className="num absolute -end-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-primary-foreground">
                    {itemCount > 99 ? "99+" : itemCount}
                  </span>
                )}
              </Button>

              {isAuthenticated ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" aria-label="Account menu">
                      <User className="size-5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuLabel>{user?.name || user?.phone}</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link to="/account">
                        <User /> My account
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/account/orders">
                        <ShoppingBag /> Orders
                      </Link>
                    </DropdownMenuItem>
                    {isAdmin && (
                      <DropdownMenuItem asChild>
                        <Link to="/admin">
                          <LayoutDashboard /> Admin panel
                        </Link>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={() => logout()}>
                      <LogOut /> Sign out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
                  <Link to="/auth">Sign in</Link>
                </Button>
              )}
            </div>
          </div>

          {mobileOpen && (
            <div className="border-t border-border py-4 lg:hidden">
              <form onSubmit={submitSearch} className="mb-4 md:hidden">
                <div className="relative">
                  <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={term}
                    onChange={(e) => setTerm(e.target.value)}
                    placeholder="Search products"
                    className="ps-9"
                  />
                </div>
              </form>
              <nav className="grid gap-1">
                <MobileLink to="/products" onNavigate={() => setMobileOpen(false)}>
                  All products
                </MobileLink>
                {categories.map((c) => (
                  <MobileLink
                    key={c.id}
                    to="/products"
                    search={{ category: c.slug, page: 1 }}
                    onNavigate={() => setMobileOpen(false)}
                  >
                    {c.name}
                  </MobileLink>
                ))}
                {!isAuthenticated && (
                  <MobileLink to="/auth" onNavigate={() => setMobileOpen(false)}>
                    Sign in
                  </MobileLink>
                )}
              </nav>
            </div>
          )}
        </Container>
      </header>

      <CartDrawer open={cartOpen} onOpenChange={setCartOpen} />
    </>
  );
}

function HeaderLink({
  to,
  search,
  children,
}: {
  to: string;
  search?: Record<string, unknown>;
  children: React.ReactNode;
}) {
  return (
    <Link
      to={to}
      search={search as never}
      className="rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
      activeProps={{ className: "text-foreground" }}
    >
      {children}
    </Link>
  );
}

function MobileLink({
  to,
  search,
  onNavigate,
  children,
}: {
  to: string;
  search?: Record<string, unknown>;
  onNavigate: () => void;
  children: React.ReactNode;
}) {
  return (
    <Link
      to={to}
      search={search as never}
      onClick={onNavigate}
      className={cn(
        "rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground",
        "transition-colors hover:bg-accent hover:text-accent-foreground",
      )}
    >
      {children}
    </Link>
  );
}
