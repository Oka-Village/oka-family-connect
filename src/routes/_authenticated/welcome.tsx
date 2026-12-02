import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { CalendarHeart, Home as HomeIcon, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WELCOME_TALK_URL } from "@/lib/welcome-email";

/** Two optional, skippable slides shown after a trial starts or a payment completes, before Home. */
export const Route = createFileRoute("/_authenticated/welcome")({
  head: () => ({ meta: [{ title: "Welcome · One World Family" }] }),
  component: WelcomeSlides,
});

const WAYS = [
  { to: "/events", icon: CalendarHeart, title: "Events", join: "Join gatherings and circles", give: "Host your own" },
  { to: "/skills", icon: Sparkles, title: "Skills", join: "Discover what members offer", give: "Facilitate or share yours" },
  { to: "/houses", icon: HomeIcon, title: "Homes", join: "Stay with the family", give: "Open your home" },
] as const;

function WelcomeSlides() {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2>(1);
  const goHome = () => void navigate({ to: "/home", replace: true });

  return (
    <main className="mx-auto flex min-h-[80vh] max-w-2xl flex-col justify-center px-5 py-10">
      <p className="text-center text-xs font-medium uppercase tracking-[0.25em] text-muted-foreground">
        Step {step} of 2 · Optional
      </p>

      {step === 1 ? (
        <section className="mt-4">
          <h1 className="text-center font-serif text-4xl text-foreground">Make yourself at home</h1>
          <p className="mt-2 text-center text-muted-foreground">Ways to take part — receiving and giving, at your own pace.</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {WAYS.map(({ to, icon: Icon, title, join, give }) => (
              <Link key={to} to={to} className="rounded-2xl border border-border bg-card p-5 shadow-sm transition-colors hover:bg-sage-light/40">
                <Icon className="size-6 text-terracotta" strokeWidth={1.5} />
                <h2 className="mt-3 font-serif text-2xl text-foreground">{title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{join}</p>
                <p className="mt-1 text-sm text-sage">{give}</p>
              </Link>
            ))}
          </div>
          <p className="mt-6 text-center text-sm text-muted-foreground">
            Giving earns credits you can use to receive.{" "}
            <Link to="/credits" className="text-terracotta underline underline-offset-4">How credits work</Link>
          </p>
          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button variant="ghost" className="rounded-full" onClick={goHome}>Skip for now</Button>
            <Button className="rounded-full bg-terracotta px-8 text-white hover:bg-terracotta/90" onClick={() => setStep(2)}>Continue</Button>
          </div>
        </section>
      ) : (
        <section className="mt-4 rounded-3xl border border-terracotta/35 bg-card p-8 text-center shadow-sm">
          <h1 className="font-serif text-4xl text-foreground">Say hello to Guy</h1>
          <p className="mt-1 text-sm font-medium text-muted-foreground">Community Care &amp; Coordination</p>
          <p className="mx-auto mt-4 max-w-md text-muted-foreground">
            Here to help you find your way, connect, and share. A short call to get to know each other.
          </p>
          <Button asChild className="mt-6 h-12 rounded-full bg-sage px-8 text-cream hover:bg-sage/90">
            <a href={WELCOME_TALK_URL} target="_blank" rel="noopener noreferrer">Book a Welcome Call</a>
          </Button>
          <p className="mt-2 text-xs text-muted-foreground">Optional</p>
          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
            <Button variant="ghost" className="rounded-full" onClick={() => setStep(1)}>Back</Button>
            <Button className="rounded-full bg-terracotta px-8 text-white hover:bg-terracotta/90" onClick={goHome}>Explore Oka</Button>
          </div>
        </section>
      )}
    </main>
  );
}
