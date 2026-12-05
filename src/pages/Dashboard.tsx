import { useEffect, useMemo, useState } from "react";
import { useData } from "../lib/data";
import {
  ago,
  dayLabel,
  money,
  shares as fmtShares,
  signedMoney,
  signedPercent,
  timeLabel,
  today,
} from "../lib/format";
import {
  historyFor,
  incomeSummary,
  positions,
  summarize,
  type Range,
} from "../lib/portfolio";
import { usePrices } from "../lib/prices";
import { LABEL_DEFAULTS } from "../lib/types";
import {
  Card,
  CardTitle,
  ChartFrame,
  Delta,
  Quiet,
  Segmented,
  Skeleton,
  Stat,
} from "../ui";
import { LineChart } from "./dashboard/LineChart";
import { MonthBars } from "./dashboard/MonthBars";

const RANGES: Range[] = ["1D", "1W", "1M", "1Y", "All"];

/** Re-render on a slow tick so "updated 3 min ago" stays true. */
function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(t);
  }, [ms]);
  return now;
}

/** Display only: nothing on this page can be typed into or edited. */
export function Dashboard() {
  const { holdings, income, settings, ready, error, stale } = useData();
  const prices = usePrices();
  const [range, setRange] = useState<Range>("1M");
  const now = useNow();
  const day = today();
  const label = { ...LABEL_DEFAULTS, ...settings.labels };

  const pos = useMemo(() => positions(holdings, prices), [holdings, prices]);
  const sum = useMemo(() => summarize(pos), [pos]);
  const points = useMemo(
    () => historyFor(range, holdings, prices, day),
    [range, holdings, prices, day],
  );
  const inc = useMemo(() => incomeSummary(income, day), [income, day]);

  const loading = !ready || (holdings.length > 0 && !prices.ready);
  const none = ready && holdings.length === 0;
  const delayed = prices.delayed || stale;
  const anyPriced = pos.some((p) => p.priced);
  const dayPct =
    sum.dayChangePct !== null ? ` (${signedPercent(sum.dayChangePct)})` : "";
  const gainPct =
    sum.gainPct !== null ? ` (${signedPercent(sum.gainPct)})` : "";

  return (
    <div className="flex flex-col gap-[var(--gap)]">
      <Card glass className="!p-7 sm:!p-10">
        {loading ? (
          <div className="flex flex-col gap-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-14 w-72 max-w-full" />
            <Skeleton className="h-4 w-56" />
          </div>
        ) : (
          <Stat
            label={label.portfolio}
            value={none ? null : sum.value}
            format={money}
            size="hero"
          >
            {!none && !anyPriced && (
              <p className="text-[13px] text-muted">
                Shown at what you paid until prices arrive.
              </p>
            )}
            {!none && anyPriced && (
              <div className="mt-2 flex flex-wrap gap-x-8 gap-y-2">
                <span className="flex items-baseline gap-2">
                  <Delta
                    value={sum.dayChange}
                    text={`${signedMoney(sum.dayChange)}${dayPct}`}
                    className="text-[14px]"
                  />
                  <span className="label">today</span>
                </span>
                <span className="flex items-baseline gap-2">
                  <Delta
                    value={sum.gain}
                    text={`${signedMoney(sum.gain)}${gainPct}`}
                    className="text-[14px]"
                  />
                  <span className="label">all time</span>
                </span>
              </div>
            )}
            {none && (
              <p className="text-[13px] text-muted">
                No holdings yet. Add them from the menu in the top corner.
              </p>
            )}
          </Stat>
        )}
      </Card>

      <ChartFrame
        glass
        title="Value over time"
        height={300}
        controls={
          <Segmented
            id="range"
            label="Chart range"
            value={range}
            onChange={setRange}
            options={RANGES.map((v) => ({ value: v, label: v }))}
          />
        }
        state={loading ? "loading" : points.length < 2 ? "empty" : "ready"}
        emptyTitle={
          none
            ? "Nothing to chart yet"
            : range === "1D"
              ? "Today's prices are not in yet"
              : "Not enough history yet"
        }
        emptyHint={
          none
            ? "The chart builds itself from your holdings."
            : range === "1D"
              ? "Try a longer range for now."
              : "The line appears once there are two days to compare."
        }
      >
        <LineChart
          points={points}
          drawKey={`${range}-${points.length}`}
          formatValue={money}
          formatTime={(t) =>
            range === "1D"
              ? `${timeLabel(t)}, ${dayLabel(t.slice(0, 10), { month: "short", day: "numeric" })}`
              : dayLabel(t)
          }
          formatTick={(t) =>
            range === "1D"
              ? timeLabel(t)
              : dayLabel(
                  t,
                  range === "All" || range === "1Y"
                    ? { month: "short", year: "numeric" }
                    : { month: "short", day: "numeric" },
                )
          }
        />
      </ChartFrame>

      <div className="grid gap-[var(--gap)] lg:grid-cols-[1.7fr_1fr]">
        <Card pad={false} className="overflow-hidden">
          <CardTitle className="px-6 pt-6 sm:px-7 sm:pt-7">
            {label.holdings}
          </CardTitle>
          {loading ? (
            <div className="flex flex-col gap-3 p-6 sm:p-7">
              <Skeleton className="h-5" />
              <Skeleton className="h-5" />
              <Skeleton className="h-5" />
            </div>
          ) : none ? (
            <Quiet title="No holdings yet">
              Each stock you own shows here with its price, value and gain.
            </Quiet>
          ) : (
            <>
              <ul className="mt-3 sm:hidden">
                {pos.map((p) => (
                  <li
                    key={p.ticker}
                    className="flex items-center justify-between gap-4 border-t border-line px-6 py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="num text-[13px] text-text">{p.ticker}</p>
                      <p className="num mt-1 text-[12px] text-muted">
                        {fmtShares(p.shares)} ×{" "}
                        {p.priced ? money(p.price) : "—"}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="num text-[13px] text-text">
                        {money(p.value)}
                      </p>
                      {p.priced && (
                        <Delta
                          className="mt-1 !text-[12px]"
                          value={p.gain}
                          text={`${signedMoney(p.gain)}${p.gainPct !== null ? ` (${signedPercent(p.gainPct)})` : ""}`}
                        />
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-3 hidden pb-2 sm:block">
                <table className="w-full">
                  <thead>
                    <tr>
                      {["Stock", "Shares", "Price", "Value", "Gain / loss"].map(
                        (h, i) => (
                          <th
                            key={h}
                            className={`h-9 px-6 text-[12px] font-normal text-muted sm:px-7 ${i ? "text-right" : "text-left"}`}
                          >
                            {h}
                          </th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {pos.map((p) => (
                      <tr
                        key={p.ticker}
                        className="border-t border-line transition-colors duration-300 hover:bg-white/[0.02]"
                      >
                        <td className="num h-[52px] px-6 text-[13px] text-text sm:px-7">
                          {p.ticker}
                        </td>
                        <td className="num px-6 text-right text-[13px] text-text-2 sm:px-7">
                          {fmtShares(p.shares)}
                        </td>
                        <td className="num px-6 text-right text-[13px] text-text-2 sm:px-7">
                          {p.priced ? money(p.price) : "—"}
                        </td>
                        <td className="num px-6 text-right text-[13px] text-text sm:px-7">
                          {money(p.value)}
                        </td>
                        <td className="px-6 text-right sm:px-7">
                          {p.priced ? (
                            <Delta
                              value={p.gain}
                              text={`${signedMoney(p.gain)}${p.gainPct !== null ? ` (${signedPercent(p.gainPct)})` : ""}`}
                            />
                          ) : (
                            <span className="num text-[13px] text-muted">
                              —
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {prices.unknown.length > 0 && (
            <p className="border-t border-line px-6 py-3 text-[12px] text-muted sm:px-7">
              No price found for {prices.unknown.join(", ")}. Shown at what you
              paid.
            </p>
          )}
        </Card>

        <Card className="flex flex-col gap-6">
          <CardTitle>{label.income}</CardTitle>
          {!ready ? (
            <div className="flex flex-col gap-3">
              <Skeleton className="h-8 w-40" />
              <Skeleton className="h-24" />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4">
                <Stat
                  label="This month"
                  value={inc.month}
                  format={money}
                  size="lg"
                />
                <Stat
                  label="All time"
                  value={inc.allTime}
                  format={money}
                  size="lg"
                />
              </div>
              {income.length === 0 ? (
                <Quiet title="No income yet" className="py-6">
                  Sales and other income show here by month.
                </Quiet>
              ) : (
                <>
                  <p className="text-[12px] text-muted">
                    This month:{" "}
                    <span className="num text-text-2">
                      {money(inc.monthSales)}
                    </span>{" "}
                    from sales,{" "}
                    <span className="num text-text-2">
                      {money(inc.monthOther)}
                    </span>{" "}
                    other
                  </p>
                  <MonthBars data={inc.byMonth} />
                </>
              )}
            </>
          )}
        </Card>
      </div>

      <p className="text-center text-[12px] text-muted" aria-live="polite">
        {error && !stale
          ? "Could not reach your data."
          : none
            ? "Up to date"
            : prices.updatedAt
              ? `Prices updated ${ago(prices.updatedAt, now)}`
              : loading
                ? " "
                : "Prices are not available right now"}
        {delayed && ready && prices.updatedAt && !none && (
          <span> · delayed</span>
        )}
      </p>
    </div>
  );
}
