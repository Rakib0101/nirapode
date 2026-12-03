import { getActivePartnerCompanies } from "@/app/actions/partner-companies";

export async function PartnerCompaniesSection() {
  const companies = await getActivePartnerCompanies();
  if (companies.length === 0) return null;

  return (
    <section className="py-12 md:py-20 bg-white border-t border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <p className="text-center text-xs font-bold uppercase tracking-wider text-muted-foreground mb-8">
          Companies We Work With
        </p>
        {/* Bigger logos, each with the company name underneath. */}
        <div className="flex flex-wrap items-start justify-center gap-x-8 gap-y-8 sm:gap-x-12">
          {companies.map((c) => {
            const card = (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element -- partner logo URL, any host */}
                <img src={c.logoUrl} alt={c.name} className="h-20 sm:h-24 w-auto max-w-[160px] object-contain" />
                <span className="text-xs sm:text-sm font-semibold text-foreground text-center leading-tight">{c.name}</span>
              </>
            );
            const cls = "flex flex-col items-center gap-2 w-32 sm:w-40";
            return c.websiteUrl ? (
              <a
                key={c.id}
                href={c.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`${cls} opacity-90 hover:opacity-100 transition-opacity`}
              >
                {card}
              </a>
            ) : (
              <div key={c.id} className={cls}>
                {card}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
