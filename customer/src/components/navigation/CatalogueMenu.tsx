import { Link } from 'react-router-dom';
import { ArrowRight, ChevronRight, FlaskConical, Home, Package, Star } from 'lucide-react';
import type { DiagnosticTest, HealthPackage } from '../../types/marketplace';
import { formatInr, formatTurnaround } from '../../utils/format';
import { PackageCard } from '../packages/PackageCard';

function recommend<T extends { name: string; shortName?: string }>(rows: T[], patterns: RegExp[]) {
  const names = (row: T) => row.name + ' ' + (row.shortName ?? '');
  const preferred = patterns.map((pattern) => rows.find((row) => pattern.test(names(row))));
  return Array.from(new Set([...preferred.filter((row): row is T => !!row), ...rows])).slice(0, 2);
}

function TestOffer({ test }: { test: DiagnosticTest }) {
  return (
    <article className="relative overflow-hidden rounded-2xl border border-[#EDDFB8] bg-white p-4 text-xs shadow-sm">
      <span aria-hidden className="absolute -right-6 top-2 h-3 w-20 rotate-45 bg-[#FDEC00]" />
      {test.parameterCount > 0 && (
        <strong className="text-[#946200]">
          {test.parameterCount} {test.parameterCount === 1 ? 'parameter' : 'parameters'}
        </strong>
      )}
      <h4 className="mt-1 text-base font-bold">{test.name}</h4>
      <p className="my-1 line-clamp-2 leading-4 text-slate-500">{test.catalogueDescription}</p>
      <div className="flex flex-wrap gap-2 py-1 text-[11px] text-slate-600">
        {test.collectionOffered && (
          <span className="flex items-center gap-1 text-green-700">
            <Home size={12} /> Home Collection
          </span>
        )}
        <span>{test.sampleType}</span>
        {!!test.reportTurnaroundHours && (
          <span>Reports in {formatTurnaround(test.reportTurnaroundHours)}</span>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t pt-2 font-bold">
        <strong className="text-lg">{formatInr(test.pricePaise)}</strong>
        <Link className="text-[#946200] hover:underline" to={'/tests/' + test.slug}>
          Know More
        </Link>
        <Link
          className="rounded-lg bg-[#FDEC00] px-3 py-2 hover:bg-amber-400"
          to={'/booking?testId=' + test.id + '&memberCount=1'}
        >
          Book Now
        </Link>
      </div>
    </article>
  );
}

export function CatalogueMenu({
  kind,
  tests,
  packages,
  loading,
}: {
  kind: 'tests' | 'packages';
  tests: DiagnosticTest[];
  packages: HealthPackage[];
  loading: boolean;
}) {
  const lab = kind === 'tests';
  const rows = lab ? tests : packages;
  const Icon = lab ? FlaskConical : Package;
  return (
    <div className="absolute inset-x-10 top-full z-40 mx-auto max-w-[1280px]">
      <section className="max-h-[calc(100dvh-150px)] overflow-y-auto overscroll-contain rounded-2xl border border-[#E8E3D7] bg-white text-[#101828] shadow-2xl">
        <div className="flex items-center gap-3 border-b px-6 py-4 text-sm font-bold tracking-wide">
          {lab ? 'POPULAR TESTS' : 'HEALTH PACKAGES'}
          <span className="rounded-full bg-[#FFF2BC] px-2.5 py-1 text-[10px] text-[#865700]">
            RECOMMENDED
          </span>
          <Link
            className="ml-auto flex items-center gap-1 text-xs text-[#946200] hover:underline"
            to={'/' + kind}
          >
            View All {lab ? 'Lab Tests' : 'Health Packages'} <ArrowRight size={15} />
          </Link>
        </div>
        {!rows.length ? (
          <p className="p-6 text-sm">{loading ? 'Loading catalogue...' : 'No items available.'}</p>
        ) : (
          <div className={lab ? 'grid grid-cols-[72%_28%]' : 'grid grid-cols-[28%_72%]'}>
            <div className="min-w-0 p-5">
              <h3 className="mb-4 font-bold">
                All {lab ? 'Popular Tests' : 'Health Packages'} ({rows.length})
              </h3>
              <div
                className={
                  'grid max-h-[min(440px,55dvh)] gap-2 overflow-y-auto overscroll-contain p-1 ' +
                  (lab ? 'grid-cols-3' : '')
                }
              >
                {rows.map((item) => (
                  <Link
                    key={item.id}
                    to={(lab ? '/tests/' : '/health-packages/') + item.slug}
                    className="flex min-w-0 items-center gap-2 rounded-xl border border-[#EBE8DF] p-3 text-xs font-semibold transition hover:border-amber-300 hover:bg-[#FFF8DA] focus-visible:bg-[#FFF8DA] focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <Icon size={17} className="shrink-0 text-[#946200]" />
                    <span className="min-w-0 break-words">{item.name}</span>
                    <ChevronRight size={15} className="ml-auto shrink-0 text-slate-400" />
                  </Link>
                ))}
              </div>
            </div>
            <aside className="border-l bg-[#FFFCF5] p-4">
              <h3 className="mb-3 flex items-center gap-2 text-xs font-bold tracking-wide">
                <Star size={16} fill="#FDEC00" color="#D49E00" />{' '}
                {lab ? 'RECOMMENDED FOR YOU' : 'FEATURED RECOMMENDED PACKAGES'}
              </h3>
              <div className={lab ? 'grid gap-3' : 'grid grid-cols-2 gap-4'}>
                {lab
                  ? recommend(
                      tests.filter((t) => t.availableInLocation !== false),
                      [
                        /\bcbc\b|complete blood count/i,
                        /\bfbs\b|fasting.*glucose|glucose.*fasting/i,
                      ],
                    ).map((test) => <TestOffer key={test.id} test={test} />)
                  : recommend(
                      [...packages].sort((a, b) => Number(!!b.featured) - Number(!!a.featured)),
                      [/health profile 2\.0/i, /comprehensive full body checkup/i],
                    ).map((pkg) => <PackageCard key={pkg.id} variant="menu" pkg={pkg} />)}
              </div>
            </aside>
          </div>
        )}
      </section>
    </div>
  );
}
