import type { Dashboard as DashboardData } from "@/lib/dashboard";

export function Dashboard({ dashboard }: { dashboard: DashboardData }) {
  const largest = dashboard.words[0]?.count ?? 1;

  return (
    <section className="mt-10 flex flex-col gap-10">
      <div>
        <p className="text-xs font-medium tracking-[0.22em] text-accent uppercase">The mood</p>
        <h2 className="mt-3 font-serif text-4xl leading-tight">{dashboard.mood}</h2>
        <p className="mt-2 text-muted">{dashboard.note}</p>
      </div>

      {dashboard.photos.length > 0 ? (
        <div>
          <p className="text-xs font-medium tracking-[0.22em] text-accent uppercase">Pictures</p>
          {dashboard.collageLine ? <p className="mt-2 text-muted">{dashboard.collageLine}</p> : null}
          <ul className="mt-4 grid grid-cols-2 gap-2">
            {dashboard.photos.map((photo, index) => (
              <li
                key={`${photo.url}-${index}`}
                className={`relative overflow-hidden rounded-3xl ${index % 5 === 0 ? "col-span-2" : ""}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.url}
                  alt={photo.caption ? `${photo.caption}, ${photo.name}` : photo.name}
                  className={`w-full object-cover ${index % 5 === 0 ? "h-72" : "h-44"}`}
                />
                {photo.caption ? (
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-3 pt-8 pb-3 text-sm text-white">
                    {photo.caption}
                    <span className="block text-xs text-white/80">{photo.name}</span>
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {dashboard.words.length > 0 ? (
        <div>
          <p className="text-xs font-medium tracking-[0.22em] text-accent uppercase">
            Words that kept coming up
          </p>
          <ul className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-2">
            {dashboard.words.map((word, index) => (
              <li
                key={word.text}
                className={`font-serif leading-none ${index < 3 ? "text-accent" : "text-ink"}`}
                style={{ fontSize: `${(1.05 + (word.count / largest) * 1.35).toFixed(2)}rem` }}
              >
                {word.text}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
