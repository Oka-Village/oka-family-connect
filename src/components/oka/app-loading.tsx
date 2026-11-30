import loaderGivingCircle from "@/assets/loader-giving-circle.png";

export function AppLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background" role="status" aria-label="Gathering the family…">
      <div className="flex flex-col items-center gap-4 px-6">
        <img
          src={loaderGivingCircle}
          alt=""
          aria-hidden
          className="h-auto w-48 max-w-[60vw] animate-pulse object-contain sm:w-56"
        />
        <p className="font-serif text-xl italic text-muted-foreground sm:text-2xl">Gathering the family…</p>
      </div>
    </div>
  );
}
