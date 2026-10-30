import { createFileRoute, Link, Outlet, redirect, useNavigate, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { SiteFooter } from "@/components/SiteFooter";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: data.user.id, _role: "admin" });
    return { user: data.user, isAdmin: !!isAdmin };
  },
  component: Layout,
});

const nav = [
  { to: "/overview", label: "Overview" },
  { to: "/pins", label: "Pins" },
  { to: "/health", label: "Health" },
  { to: "/pinata", label: "Pinata mirror" },
  { to: "/keys", label: "App keys" },
  { to: "/settings", label: "Settings" },
] as const;

function Layout() {
  const { user, isAdmin } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const router = useRouter();

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await router.invalidate();
    navigate({ to: "/auth", replace: true });
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen flex-col">
        <main className="flex flex-1 items-center justify-center px-4">
          <div className="panel max-w-sm p-8 text-center">
            <Lock className="mx-auto h-10 w-10 text-warning" />
            <h1 className="mt-4 font-mono text-xl font-semibold">Locked</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              You're signed in as {user.user_metadata?.["hme_contact_email"] ?? user.email}, but this control room is for admins only. Ask an admin to grant you access.
            </p>
            <Button variant="outline" className="mt-6" onClick={signOut}>Sign out</Button>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-border bg-sidebar/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-6 py-3">
          <Link to="/overview" className="font-mono font-semibold text-primary">HME&nbsp;IPFS</Link>
          <nav className="flex flex-1 gap-1">
            {nav.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                className="rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
                activeProps={{ className: "bg-sidebar-accent text-foreground" }}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <span className="hidden text-xs text-muted-foreground md:inline">{user.user_metadata?.["hme_contact_email"] ?? user.email}</span>
          <Button size="sm" variant="ghost" onClick={signOut}>Sign out</Button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}
