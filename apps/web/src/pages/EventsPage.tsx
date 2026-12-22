import {
  AlertCircle,
  CalendarDays,
  Drama,
  Heart,
  MapPin,
  Music,
  Presentation,
  Search,
  SlidersHorizontal,
  Ticket,
  Trophy,
} from "lucide-react";
import type { EventItem, PaginationMeta } from "../api/client.ts";
import { formatDate } from "../utils/formatters.ts";

export type SortOption = "starts_at_asc" | "starts_at_desc" | "created_at_desc";

interface EventsPageProps {
  featuredEvent: EventItem | undefined;
  events: EventItem[];
  pagination: PaginationMeta;
  loading: boolean;
  error: string | null;
  search: string;
  cityFilter: string;
  dateFilter: string;
  category: string;
  sort: SortOption;
  favorites: Record<string, boolean>;
  onSearchChange: (value: string) => void;
  onCityFilterChange: (value: string) => void;
  onDateFilterChange: (value: string) => void;
  onCategoryChange: (value: string) => void;
  onSortChange: (value: SortOption) => void;
  onFetchEvents: (page: number, q: string, sort: SortOption) => void;
  onClearFilters: () => void;
  onToggleFavorite: (eventId: string) => void;
  onOpenEvent: (eventId: string) => void;
}

export function EventsPage({
  featuredEvent,
  events,
  pagination,
  loading,
  error,
  search,
  cityFilter,
  dateFilter,
  category,
  sort,
  favorites,
  onSearchChange,
  onCityFilterChange,
  onDateFilterChange,
  onCategoryChange,
  onSortChange,
  onFetchEvents,
  onClearFilters,
  onToggleFavorite,
  onOpenEvent,
}: EventsPageProps) {
  return (
    <>
      {/* LANDING PAGE HERO & FLOATING SEARCH */}
      <section className="relative bg-[#17202E]">
        <div className="relative mx-auto h-[280px] max-w-[1200px] overflow-hidden sm:h-[380px]">
          <img
            src="https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1400&q=80"
            alt="Banner event unggulan"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-[#17202E]/70" />
          <div className="absolute inset-0 flex flex-col justify-center px-4 pb-10 sm:px-6">
            <span className="inline-flex w-fit items-center rounded-full bg-[#FFB000] px-3 py-1 text-xs font-bold text-[#17202E]">
              Event Pilihan
            </span>
            <h1 className="mt-3 max-w-2xl text-[28px] leading-tight font-extrabold text-white sm:text-[40px]">
              {featuredEvent ? featuredEvent.title : "Temukan Workshop & Event Terbaik"}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-4 text-[13px] font-medium text-white/90">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays size={16} strokeWidth={1.75} aria-hidden="true" />
                {featuredEvent ? formatDate(featuredEvent.startsAt) : "Jadwal terbaru"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={16} strokeWidth={1.75} aria-hidden="true" />
                {featuredEvent ? featuredEvent.venue : "Jakarta & Sekitarnya"}
              </span>
            </div>
            {featuredEvent && (
              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => onOpenEvent(featuredEvent.id)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] bg-[#1746A2] px-5 text-sm font-semibold text-white hover:bg-[#103578]"
                >
                  <Ticket size={20} strokeWidth={1.75} aria-hidden="true" />
                  <span>Beli tiket</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Floating Search Bar */}
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const combined = [search.trim(), cityFilter.trim()].filter(Boolean).join(" ");
              onFetchEvents(1, combined, sort);
            }}
            style={{ boxShadow: "var(--shadow-float)" }}
            className="relative z-10 -mt-8 grid gap-2 rounded-[12px] border border-[#E2E6ED] bg-white p-3 sm:grid-cols-4"
          >
            <div className="relative">
              <Search
                size={20}
                strokeWidth={1.75}
                aria-hidden="true"
                className="pointer-events-none absolute top-3 left-3 text-[#5A6577]"
              />
              <input
                placeholder="Cari nama event atau topik"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                className="min-h-[44px] w-full rounded-[8px] border border-[#E2E6ED] bg-white pr-3 pl-10 text-sm text-[#17202E] placeholder:text-[#5A6577]"
              />
            </div>
            <div className="relative">
              <MapPin
                size={20}
                strokeWidth={1.75}
                aria-hidden="true"
                className="pointer-events-none absolute top-3 left-3 text-[#5A6577]"
              />
              <input
                placeholder="Kota (mis. Jakarta)"
                value={cityFilter}
                onChange={(e) => onCityFilterChange(e.target.value)}
                className="min-h-[44px] w-full rounded-[8px] border border-[#E2E6ED] bg-white pr-3 pl-10 text-sm text-[#17202E] placeholder:text-[#5A6577]"
              />
            </div>
            <div className="relative">
              <CalendarDays
                size={20}
                strokeWidth={1.75}
                aria-hidden="true"
                className="pointer-events-none absolute top-3 left-3 text-[#5A6577]"
              />
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => onDateFilterChange(e.target.value)}
                className="min-h-[44px] w-full rounded-[8px] border border-[#E2E6ED] bg-white pr-3 pl-10 text-sm text-[#17202E]"
              />
            </div>
            <button
              type="submit"
              className="min-h-[44px] rounded-[8px] bg-[#1746A2] px-4 text-sm font-semibold text-white hover:bg-[#103578]"
            >
              Cari event
            </button>
          </form>
        </div>
      </section>

      {/* EVENTS CATALOG */}
      <div className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 sm:px-6">
        <div className="space-y-6">
          {/* Sticky Filter Bar */}
          <div className="sticky top-16 z-20 -mx-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E6ED] bg-[#F6F7F9]/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
              {(
                [
                  { label: "Semua", icon: Ticket },
                  { label: "Musik", icon: Music },
                  { label: "Olahraga", icon: Trophy },
                  { label: "Workshop", icon: Presentation },
                  { label: "Teater", icon: Drama },
                ] as const
              ).map(({ label, icon: Icon }) => {
                const active = category === label;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => {
                      onCategoryChange(label);
                      const q = label === "Semua" ? search : label;
                      onFetchEvents(1, q, sort);
                    }}
                    className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition ${
                      active
                        ? "bg-[#E8EEFA] text-[#1746A2]"
                        : "border border-[#E2E6ED] bg-white text-[#5A6577] hover:border-[#1746A2] hover:text-[#17202E]"
                    }`}
                  >
                    <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5A6577]">
                <SlidersHorizontal size={16} strokeWidth={1.75} aria-hidden="true" />
                Urutkan:
              </span>
              <select
                value={sort}
                onChange={(e) => {
                  const nextSort = e.target.value as SortOption;
                  onSortChange(nextSort);
                  onFetchEvents(1, search, nextSort);
                }}
                className="min-h-[38px] rounded-[8px] border border-[#E2E6ED] bg-white px-3 text-xs font-semibold text-[#17202E]"
              >
                <option value="starts_at_asc">Event terdekat</option>
                <option value="starts_at_desc">Jadwal terjauh</option>
                <option value="created_at_desc">Terbaru</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <h2 className="text-[20px] font-bold text-[#17202E] sm:text-[24px]">
              Event terdekat
            </h2>
            <span className="text-[13px] font-medium text-[#5A6577]">
              {pagination.total} event tersedia
            </span>
          </div>

          {/* Event Grid States: Loading / Error / Empty / Data */}
          {loading ? (
            <div className="grid grid-cols-1 gap-5 min-[560px]:grid-cols-2 min-[860px]:grid-cols-3 min-[1100px]:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-72 animate-pulse rounded-[12px] border border-[#E2E6ED] bg-white"
                >
                  <div className="aspect-video w-full rounded-t-[12px] bg-[#E2E6ED]" />
                  <div className="space-y-3 p-4">
                    <div className="h-4 w-3/4 rounded bg-[#E2E6ED]" />
                    <div className="h-3 w-1/2 rounded bg-[#E2E6ED]" />
                    <div className="h-3 w-2/3 rounded bg-[#E2E6ED]" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="rounded-[12px] border border-[#E2E6ED] bg-white p-10 text-center">
              <AlertCircle
                size={32}
                strokeWidth={1.75}
                aria-hidden="true"
                className="mx-auto text-[#B42318]"
              />
              <p className="mt-3 text-base font-bold text-[#17202E]">Event gagal dimuat.</p>
              <button
                type="button"
                onClick={() => onFetchEvents(pagination.page, search, sort)}
                className="mt-4 inline-flex min-h-[44px] items-center rounded-[8px] bg-[#1746A2] px-5 text-sm font-semibold text-white hover:bg-[#103578]"
              >
                Coba lagi
              </button>
            </div>
          ) : events.length === 0 ? (
            <div className="rounded-[12px] border border-[#E2E6ED] bg-white p-10 text-center">
              <Ticket
                size={32}
                strokeWidth={1.75}
                aria-hidden="true"
                className="mx-auto text-[#5A6577]"
              />
              <p className="mt-3 text-base font-bold text-[#17202E]">
                Belum ada event yang cocok. Coba ubah kota atau tanggal.
              </p>
              <button
                type="button"
                onClick={onClearFilters}
                className="mt-4 inline-flex min-h-[44px] items-center rounded-[8px] border border-[#E2E6ED] bg-white px-5 text-sm font-semibold text-[#17202E] hover:border-[#1746A2]"
              >
                Hapus filter
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-5 min-[560px]:grid-cols-2 min-[860px]:grid-cols-3 min-[1100px]:grid-cols-4">
                {events.map((ev) => {
                  const isFav = Boolean(favorites[ev.id]);
                  return (
                    <article
                      key={ev.id}
                      className="group relative flex flex-col overflow-hidden rounded-[12px] border border-[#E2E6ED] bg-white transition hover:border-[#1746A2]"
                    >
                      <button
                        type="button"
                        aria-label="Simpan favorit"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(ev.id);
                        }}
                        className="absolute top-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#17202E] hover:text-[#B42318]"
                      >
                        <Heart
                          size={16}
                          strokeWidth={1.75}
                          aria-hidden="true"
                          className={isFav ? "fill-[#B42318] text-[#B42318]" : ""}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenEvent(ev.id)}
                        className="flex flex-1 flex-col text-left"
                      >
                        <div className="relative aspect-video w-full overflow-hidden bg-[#E2E6ED]">
                          <img
                            src={(() => {
                              try {
                                const raw = localStorage.getItem("event_banner_map");
                                const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
                                return map[ev.title] || "https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=800&q=80";
                              } catch {
                                return "https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=800&q=80";
                              }
                            })()}
                            alt={ev.title}
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute bottom-2.5 left-2.5 rounded-full bg-[#FFB000] px-2.5 py-0.5 text-[11px] font-bold text-[#17202E]">
                            Tersedia
                          </span>
                        </div>

                        <div className="flex flex-1 flex-col justify-between p-4">
                          <div>
                            <h3 className="line-clamp-2 text-[16px] leading-snug font-bold text-[#17202E] group-hover:text-[#1746A2]">
                              {ev.title}
                            </h3>
                            <p className="mt-2.5 flex items-center gap-1.5 text-[13px] font-medium text-[#5A6577]">
                              <CalendarDays size={16} strokeWidth={1.75} aria-hidden="true" />
                              <span>{formatDate(ev.startsAt)}</span>
                            </p>
                            <p className="mt-1 flex items-center gap-1.5 text-[13px] font-medium text-[#5A6577]">
                              <MapPin size={16} strokeWidth={1.75} aria-hidden="true" />
                              <span className="truncate">{ev.venue}</span>
                            </p>
                          </div>

                          <div className="mt-4 border-t border-[#E2E6ED] pt-3">
                            <p className="text-[12px] font-medium text-[#5A6577]">Tiket &amp; jadwal</p>
                            <p className="text-[18px] font-extrabold text-[#1746A2]">
                              Lihat tiket
                            </p>
                          </div>
                        </div>
                      </button>
                    </article>
                  );
                })}
              </div>

              {/* Pagination */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#E2E6ED] bg-white px-4 py-3 text-sm text-[#5A6577]">
                <span>
                  Halaman <strong className="text-[#17202E]">{pagination.page}</strong> dari{" "}
                  <strong className="text-[#17202E]">{pagination.totalPages}</strong> · Total{" "}
                  {pagination.total} event
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={pagination.page <= 1}
                    onClick={() => onFetchEvents(pagination.page - 1, search, sort)}
                    className="min-h-[40px] rounded-[8px] border border-[#E2E6ED] bg-white px-3.5 font-semibold text-[#17202E] hover:border-[#1746A2] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Sebelumnya
                  </button>
                  <button
                    type="button"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => onFetchEvents(pagination.page + 1, search, sort)}
                    className="min-h-[40px] rounded-[8px] border border-[#E2E6ED] bg-white px-3.5 font-semibold text-[#17202E] hover:border-[#1746A2] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Berikutnya
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
