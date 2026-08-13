import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Mail, MapPin, Phone, ShoppingBag } from "lucide-react";
import { Container } from "./Container";
import { categoriesApi, settingsApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";

export function SiteFooter() {
  const { data: settings } = useQuery({
    queryKey: queryKeys.settings.all,
    queryFn: settingsApi.get,
    staleTime: 5 * 60 * 1000,
  });
  const { data: categories = [] } = useQuery({
    queryKey: queryKeys.categories.all,
    queryFn: categoriesApi.list,
    staleTime: 5 * 60 * 1000,
  });

  return (
    <footer className="mt-20 border-t border-border bg-surface">
      <Container className="py-12">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <div className="flex items-center gap-2 font-semibold">
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <ShoppingBag className="size-4" />
              </span>
              {settings?.storeName ?? "Storefront"}
            </div>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
              {settings?.tagline ?? "A minimal commerce template."}
            </p>
            <ul className="mt-5 space-y-2 text-sm text-muted-foreground">
              {settings?.supportPhone && (
                <li className="flex items-center gap-2">
                  <Phone className="size-4 shrink-0" />
                  <span className="num">{settings.supportPhone}</span>
                </li>
              )}
              {settings?.supportEmail && (
                <li className="flex items-center gap-2">
                  <Mail className="size-4 shrink-0" />
                  <span>{settings.supportEmail}</span>
                </li>
              )}
              {settings?.address && (
                <li className="flex items-start gap-2">
                  <MapPin className="mt-0.5 size-4 shrink-0" />
                  <span>{settings.address}</span>
                </li>
              )}
            </ul>
          </div>

          <FooterColumn title="Shop">
            <FooterLink to="/products">All products</FooterLink>
            {categories.slice(0, 5).map((c) => (
              <FooterLink key={c.id} to="/products" search={{ category: c.slug, page: 1 }}>
                {c.name}
              </FooterLink>
            ))}
          </FooterColumn>

          <FooterColumn title="Account">
            <FooterLink to="/account">My account</FooterLink>
            <FooterLink to="/account/orders">Order history</FooterLink>
            <FooterLink to="/account/addresses">Addresses</FooterLink>
            <FooterLink to="/cart">Cart</FooterLink>
          </FooterColumn>
        </div>

        <div className="mt-10 border-t border-border pt-6 text-center text-xs text-muted-foreground">
          © <span className="num">{new Date().getFullYear()}</span>{" "}
          {settings?.storeName ?? "Storefront"} — template project.
        </div>
      </Container>
    </footer>
  );
}

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <ul className="mt-4 space-y-2.5">{children}</ul>
    </div>
  );
}

function FooterLink({
  to,
  search,
  children,
}: {
  to: string;
  search?: Record<string, unknown>;
  children: React.ReactNode;
}) {
  return (
    <li>
      <Link
        to={to}
        search={search as never}
        className="text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        {children}
      </Link>
    </li>
  );
}
