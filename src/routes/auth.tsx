import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteFooter } from "@/components/SiteFooter";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — HME IPFS" },
      { name: "description", content: "Sign in to the HME IPFS control room." },
      { property: "og:title", content: "Sign in — HME IPFS" },
      { property: "og:description", content: "Sign in to the HME IPFS control room." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const [error, setError] = useState("");
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("error");
    if (code) {
      setError(code === "state" ? "Please start sign-in again from this page." : "We couldn't verify your Honest Money sign-in. Please try again.");
      window.history.replaceState(null, "", "/auth");
    }
  }, []);

  return (
    <div className="flex min-h-screen flex-col">
      <main className="flex flex-1 items-center justify-center px-4">
        <div className="panel w-full max-w-sm p-8 shadow-glow">
          <p className="label-mono">Honest Money · node.ipfs</p>
          <h1 className="mt-2 font-mono text-2xl font-semibold text-primary">HME IPFS</h1>
          <p className="mt-1 text-sm text-muted-foreground">Sign in to the control room.</p>
          <Button asChild className="mt-6 w-full"><a href="/api/public/hme/start">Sign in with Honest Money <ArrowRight /></a></Button>
          {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
