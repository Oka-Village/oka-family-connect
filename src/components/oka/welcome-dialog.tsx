import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { CalendarHeart, Home as HomeIcon, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { WELCOME_TALK_URL } from "@/lib/welcome-email";
import familyIllustration from "@/assets/loader-giving-circle.png";

const WAYS = [
  { to: "/events", icon: CalendarHeart, title: "Events", join: "Join gatherings and circles", give: "Host your own" },
  { to: "/skills", icon: Sparkles, title: "Skills", join: "Discover what members offer", give: "Facilitate or share yours" },
  { to: "/houses", icon: HomeIcon, title: "Homes", join: "Stay with the family", give: "Open your home" },
] as const;

export function WelcomeDialog({ onClose }: { onClose: (discover?: boolean) => void }) {
  const [step, setStep] = useState<1 | 2>(1);
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl gap-0 overflow-y-auto rounded-2xl border-sand bg-background p-5 shadow-xl sm:p-8">
        <p className="pr-6 text-center text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">Step {step} of 2 · Optional</p>
        <div key={step} className="mt-4 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300">
          {step === 1 ? (
            <>
              <img src={familyIllustration} alt="" className="mx-auto mb-3 h-24 w-32 object-contain" />
              <DialogTitle className="text-center font-serif text-3xl font-normal tracking-normal sm:text-4xl">Make yourself at home</DialogTitle>
              <DialogDescription className="mt-2 text-center">Ways to take part — receiving and giving, at your own pace.</DialogDescription>
              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                {WAYS.map(({ to, icon: Icon, title, join, give }) => (
                  <Link key={to} to={to} onClick={() => onClose(true)} className="rounded-2xl border border-border bg-card p-4 shadow-sm transition-colors hover:bg-sage-light/40 max-sm:flex max-sm:items-start max-sm:gap-3">
                    <Icon className="size-6 shrink-0 text-terracotta" strokeWidth={1.5} />
                    <div><h2 className="font-serif text-2xl text-foreground sm:mt-3">{title}</h2><p className="mt-1 text-sm text-muted-foreground">{join}</p><p className="mt-1 text-sm text-sage">{give}</p></div>
                  </Link>
                ))}
              </div>
              <p className="mt-5 text-center text-sm text-muted-foreground">Giving earns credits you can use to receive. <Link to="/credits" onClick={() => onClose(true)} className="text-terracotta underline underline-offset-4">How credits work</Link></p>
              <div className="mt-6 flex items-center justify-between gap-3">
                <Button variant="ghost" className="rounded-full" onClick={() => onClose()}>Skip for now</Button>
                <Button className="rounded-full px-8" onClick={() => setStep(2)}>Continue</Button>
              </div>
            </>
          ) : (
            <div className="py-5 text-center sm:py-8">
              <DialogTitle className="font-serif text-3xl font-normal tracking-normal sm:text-4xl">Say hello to Guy</DialogTitle>
              <p className="mt-2 text-sm font-medium text-muted-foreground">Community Care &amp; Coordination</p>
              <DialogDescription className="mx-auto mt-5 max-w-md">Here to help you find your way, connect, and share. A short call to get to know each other.</DialogDescription>
              <Button asChild className="mt-7 h-12 rounded-full bg-sage px-6 text-cream hover:bg-sage/90"><a href={WELCOME_TALK_URL} target="_blank" rel="noopener noreferrer">Book a Welcome Call</a></Button>
              <p className="mt-2 text-xs text-muted-foreground">Optional</p>
              <div className="mt-8 flex items-center justify-between gap-3">
                <Button variant="ghost" className="rounded-full" onClick={() => setStep(1)}>Back</Button>
                <Button className="rounded-full px-6" onClick={() => onClose()}>Explore Oka</Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}