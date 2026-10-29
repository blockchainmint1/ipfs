import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { linkHmeAccount } from "@/lib/hme.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SiteFooter } from "@/components/SiteFooter";

export const Route = createFileRoute("/sso")({
  head: () => ({ meta: [
    { title: "Honest Money sign-in — HME IPFS" },
    { name: "description", content: "Complete your secure Honest Money sign-in to HME IPFS." },
    { property: "og:title", content: "Honest Money sign-in — HME IPFS" },
    { property: "og:description", content: "Complete your secure Honest Money sign-in to HME IPFS." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: SsoPage,
});

function SsoPage() {
  const navigate = useNavigate();
  const finishLink = useServerFn(linkHmeAccount);
  const [link, setLink] = useState<{ id: string; email: string } | null>(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    window.history.replaceState(null, "", "/sso");
    const linkId = params.get("link");
    if (linkId) { setLink({ id: linkId, email: params.get("email") ?? "" }); return; }
    const tokenHash = params.get("token_hash");
    if (!tokenHash) { setError("Your sign-in link is missing. Please try again."); return; }
    void supabase.auth.verifyOtp({ token_hash: tokenHash, type: "magiclink" }).then(({ error, data }) => {
      if (error || !data.user) setError("Your sign-in link expired. Please try again.");
      else void navigate({ to: "/overview", replace: true });
    });
  }, [navigate]);
  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    if (!link) return;
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: link.email, password });
      if (error) throw error;
      await finishLink({ data: { linkId: link.id } });
      await navigate({ to: "/overview", replace: true });
    } catch (err) { setError(err instanceof Error ? err.message : "Account linking failed."); }
    finally { setBusy(false); }
  }
  return <div className="flex min-h-screen flex-col"><main className="flex flex-1 items-center justify-center px-4"><div className="w-full max-w-sm space-y-5">
    <h1 className="font-mono text-2xl font-semibold text-primary">HME IPFS</h1>
    {link ? <form onSubmit={confirm} className="space-y-4"><h2 className="text-lg font-medium">Confirm your existing account</h2><p className="text-sm text-muted-foreground">Enter your existing HME IPFS password once to connect {link.email} to Honest Money.</p><Label htmlFor="link-password">Existing password</Label><Input id="link-password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /><Button type="submit" disabled={busy}>Connect account</Button></form> : !error ? <p className="text-muted-foreground">Completing your sign-in…</p> : null}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {error && <Button asChild variant="outline"><a href="/auth">Back to sign-in</a></Button>}
  </div></main><SiteFooter /></div>;
}