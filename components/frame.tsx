export function Frame({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col px-5 pt-8 pb-28">
      {children}
    </main>
  );
}

export function Kicker({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-xs font-medium tracking-[0.22em] text-accent uppercase">{children}</p>
  );
}
