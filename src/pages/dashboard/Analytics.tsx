import React, { useMemo, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  BarChart,
  LineChart,
  PieChart,
  Bar,
  Line,
  Pie,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { Button } from "@/components/ui/button";
import { DollarSign, Loader2 } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { analyticsApi, investmentsApi, asList } from "@/lib/services";
import { useQuery } from "@tanstack/react-query";
import type { TechnicalIndicatorRow } from "@/types/api";

const COLORS = ["#9b87f5", "#7E69AB", "#1EAEDB", "#6E59A5", "#D6BCFA"];

const Analytics = () => {
  const [period, setPeriod] = useState<string>("30");
  // Single source for the `days` query param sent to every analytics endpoint.
  const days = Number(period);

  const financialQuery = useQuery({
    queryKey: ["analytics", "financial", days],
    queryFn: () => analyticsApi.financial(days),
  });
  const usersQuery = useQuery({
    queryKey: ["analytics", "users", days],
    queryFn: () => analyticsApi.users(days),
  });
  const tradingQuery = useQuery({
    queryKey: ["analytics", "trading", days],
    queryFn: () => analyticsApi.trading(days),
  });
  const exchangesQuery = useQuery({
    queryKey: ["analytics", "exchanges", days],
    queryFn: () => analyticsApi.exchanges(days),
  });
  // Webhook-pushed indicator snapshots (investments/technical-indicators/).
  const indicatorsQuery = useQuery({
    queryKey: ["analytics", "indicators"],
    queryFn: () => investmentsApi.technicalIndicators({ page: 1 }),
    refetchInterval: 30000,
  });
  const indicators = asList<TechnicalIndicatorRow>(indicatorsQuery.data).slice(0, 10);

  const loading =
    financialQuery.isLoading ||
    usersQuery.isLoading ||
    tradingQuery.isLoading ||
    exchangesQuery.isLoading;
  // Any failed analytics call (auth, 404, 500) surfaces instead of showing zeros.
  const errorMessage =
    financialQuery.error?.message ??
    usersQuery.error?.message ??
    tradingQuery.error?.message ??
    exchangesQuery.error?.message;

  const financial = financialQuery.data ?? {};
  const trading = tradingQuery.data ?? {};
  const users = usersQuery.data ?? {};
  const exchanges = exchangesQuery.data ?? {};

  const revenue = financial.revenue ?? {};
  const netRevenue = Number(revenue.net_revenue ?? 0);
  const totalDeposits = Number(revenue.total_deposits ?? 0);
  const totalWithdrawals = Number(revenue.total_withdrawals ?? 0);

  const depositTrend = financial.deposit_trend ?? [];
  const withdrawalTrend = financial.withdrawal_trend ?? [];

  const totalOrders = Number(trading.total_orders ?? 0);
  const closedOrders = Number(trading.closed_orders ?? 0);
  const realizedPnl = Number(trading.realized_pnl_total ?? 0);
  const winRate = Number(trading.win_rate ?? 0);
  const exchangeVolume = exchanges.exchange_volume ?? [];
  const activeBotsPerExchange = exchanges.active_bots_per_exchange ?? {};
  const strategyBreakdown = trading.strategy_breakdown ?? {};
  const topPairs = trading.top_pairs ?? [];
  const currencyBreakdown = financial.currency_breakdown ?? [];

  const totalUsers = Number(users.total_users ?? 0);
  const activeUsers = users.active_users ?? {};

  // Cash-flow chart data — deposits and withdrawals merged by date.
  // These are payment amounts, NOT trading profit; keeping them separate
  // avoids implying a PnL series the financial endpoint does not provide.
  const performanceData = useMemo(() => {
    const byDate: Record<string, { date: string; deposits: number; withdrawals: number }> = {};
    depositTrend.forEach((d) => {
      const date = d.date ?? "";
      byDate[date] = {
        date,
        deposits: Number(d.total ?? 0),
        withdrawals: byDate[date]?.withdrawals ?? 0,
      };
    });
    withdrawalTrend.forEach((d) => {
      const date = d.date ?? "";
      const existing = byDate[date] ?? { date, deposits: 0, withdrawals: 0 };
      byDate[date] = { ...existing, withdrawals: Number(d.total ?? 0) };
    });
    return Object.values(byDate).sort((a, b) => a.date.localeCompare(b.date));
  }, [depositTrend, withdrawalTrend]);

  // Top pairs by traded volume and their share of all orders in the period.
  const botPerformanceData = useMemo(() => {
    return topPairs.map((p, i) => ({
      name: p.pair ?? `Pair ${i + 1}`,
      volume: Number(p.volume ?? 0),
      share: p.count && totalOrders ? Math.min(100, Math.round((Number(p.count) / totalOrders) * 100)) : 0,
    }));
  }, [topPairs, totalOrders]);

  // Active signal / grid / martingale bots per exchange (backend keys:
  // <exchange>, <exchange>_grid, <exchange>_martingale).
  const exchangeBotData = useMemo(() => {
    return Object.entries(activeBotsPerExchange).map(([key, count]) => ({
      name: key.replace(/_/g, " "),
      bots: Number(count),
    }));
  }, [activeBotsPerExchange]);

  // Asset distribution pie data — from currency_breakdown
  const assetDistribution = useMemo(() => {
    return currencyBreakdown.map((c, i) => ({
      name: c.currency ?? `Asset ${i + 1}`,
      value: Number(c.total ?? 0),
    }));
  }, [currencyBreakdown]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold tracking-tight">Analytics</h2>
        <div className="flex items-center gap-2">
          <Select defaultValue="30" onValueChange={setPeriod}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Select time period" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Last 7 days</SelectItem>
              <SelectItem value="30">Last 30 days</SelectItem>
              <SelectItem value="90">Last 90 days</SelectItem>
              <SelectItem value="365">Last year</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" disabled>
            Export
          </Button>
        </div>
      </div>

      {errorMessage && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Failed to load analytics: {errorMessage}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="glass-card">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">Loading...</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-20 w-full bg-muted/20 rounded animate-pulse" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card className="glass-card">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">Realized P&L</CardTitle>
                <DollarSign className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-torgovo-purple">
                  {realizedPnl >= 0 ? "" : "-"}${Math.abs(realizedPnl).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </div>
                <p className="text-xs text-muted-foreground">
                  Net revenue: ${netRevenue.toLocaleString()} · Closed: {closedOrders}
                </p>
              </CardContent>
            </Card>
            <Card className="glass-card">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">Win Rate</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-torgovo-blue">
                  {closedOrders ? `${winRate.toFixed(1)}%` : "—"}
                </div>
                <p className="text-xs text-muted-foreground">
                  {closedOrders ? `${trading.winning_orders ?? 0} of ${closedOrders} closed trades` : "No closed trades yet"}
                </p>
              </CardContent>
            </Card>
            <Card className="glass-card">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">Total Trades</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{totalOrders.toLocaleString()}</div>
                <p className="text-xs text-muted-foreground">
                  Closed: {closedOrders} · Deposits: ${totalDeposits.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </p>
              </CardContent>
            </Card>
            <Card className="glass-card">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">Total Users</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{totalUsers.toLocaleString()}</div>
                <p className="text-xs text-muted-foreground">
                  DAU: {activeUsers.dau ?? 0} · WAU: {activeUsers.wau ?? 0} · MAU: {activeUsers.mau ?? 0}
                </p>
              </CardContent>
            </Card>
          </div>

          <Tabs defaultValue="performance" className="w-full">
            <TabsList className="grid w-full max-w-xl grid-cols-4 mb-4">
              <TabsTrigger value="performance">Performance</TabsTrigger>
              <TabsTrigger value="bots">Bot Analysis</TabsTrigger>
              <TabsTrigger value="assets">Assets</TabsTrigger>
              <TabsTrigger value="exchanges">Exchanges</TabsTrigger>
            </TabsList>

            <TabsContent value="performance" className="space-y-4">
              <Card className="glass-card">
                <CardHeader>
                  <CardTitle>Cash Flow</CardTitle>
                  <CardDescription>Deposits and withdrawals over the selected period</CardDescription>
                </CardHeader>
                <CardContent className="pl-2">
                  <ResponsiveContainer width="100%" height={350}>
                    <LineChart data={performanceData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#2A2B37" />
                      <XAxis dataKey="date" stroke="#7E869A" />
                      <YAxis yAxisId="left" stroke="#9b87f5" />
                      <YAxis yAxisId="right" orientation="right" stroke="#1EAEDB" />
                      <Tooltip contentStyle={{ background: "#1A1F2C", border: "none", borderRadius: "8px" }} />
                      <Legend />
                      <Line
                        yAxisId="left"
                        type="monotone"
                        dataKey="deposits"
                        stroke="#9b87f5"
                        strokeWidth={2}
                        activeDot={{ r: 8 }}
                        name="Deposits ($)"
                      />
                      <Line
                        yAxisId="right"
                        type="monotone"
                        dataKey="withdrawals"
                        stroke="#1EAEDB"
                        strokeWidth={2}
                        name="Withdrawals ($)"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="bots" className="space-y-4">
              <Card className="glass-card">
                <CardHeader>
                  <CardTitle>Top Trading Pairs</CardTitle>
                  <CardDescription>Traded volume and share of orders by pair</CardDescription>
                </CardHeader>
                <CardContent className="pl-2">
                  <ResponsiveContainer width="100%" height={350}>
                    <BarChart data={botPerformanceData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#2A2B37" />
                      <XAxis dataKey="name" stroke="#7E869A" />
                      <YAxis yAxisId="left" stroke="#9b87f5" />
                      <YAxis yAxisId="right" orientation="right" stroke="#1EAEDB" />
                      <Tooltip contentStyle={{ background: "#1A1F2C", border: "none", borderRadius: "8px" }} />
                      <Legend />
                      <Bar yAxisId="left" dataKey="volume" fill="#9b87f5" name="Volume" />
                      <Bar yAxisId="right" dataKey="share" fill="#1EAEDB" name="Share of Orders (%)" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="assets" className="space-y-4">
              <Card className="glass-card">
                <CardHeader>
                  <CardTitle>Deposit Distribution</CardTitle>
                  <CardDescription>Deposits by currency over the selected period</CardDescription>
                </CardHeader>
                <CardContent className="flex justify-center">
                  <div className="w-[350px] h-[350px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={assetDistribution}
                          cx="50%"
                          cy="50%"
                          labelLine={false}
                          outerRadius={130}
                          fill="#8884d8"
                          dataKey="value"
                          label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        >
                          {assetDistribution.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={{ background: "#1A1F2C", border: "none", borderRadius: "8px" }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="exchanges" className="space-y-4">
              <Card className="glass-card">
                <CardHeader>
                  <CardTitle>Active Bots per Exchange</CardTitle>
                  <CardDescription>Running signal, grid and martingale bots by exchange</CardDescription>
                </CardHeader>
                <CardContent className="pl-2">
                  {!exchangeBotData.length ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">No running bots right now.</p>
                  ) : (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={exchangeBotData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#2A2B37" />
                        <XAxis dataKey="name" stroke="#7E869A" />
                        <YAxis stroke="#9b87f5" allowDecimals={false} />
                        <Tooltip contentStyle={{ background: "#1A1F2C", border: "none", borderRadius: "8px" }} />
                        <Bar dataKey="bots" fill="#9b87f5" name="Active bots" />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>

              <Card className="glass-card">
                <CardHeader>
                  <CardTitle>Exchange Volume</CardTitle>
                  <CardDescription>Orders and traded volume per exchange</CardDescription>
                </CardHeader>
                <CardContent>
                  {!exchangeVolume.length ? (
                    <p className="py-4 text-sm text-muted-foreground">No orders in the selected period.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Exchange</TableHead>
                            <TableHead className="text-right">Orders</TableHead>
                            <TableHead className="text-right">Volume</TableHead>
                            <TableHead className="text-right">Avg Quantity</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {exchangeVolume.map((row) => (
                            <TableRow key={row.exchange ?? "unknown"}>
                              <TableCell className="font-medium capitalize">{row.exchange}</TableCell>
                              <TableCell className="text-right">{Number(row.total_orders ?? 0).toLocaleString()}</TableCell>
                              <TableCell className="text-right">{Number(row.total_volume ?? 0).toLocaleString()}</TableCell>
                              <TableCell className="text-right">{Number(row.avg_quantity ?? 0).toLocaleString()}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          <Card className="glass-card">
            <CardHeader>
              <CardTitle>Indicator Feed</CardTitle>
              <CardDescription>Latest indicator snapshots pushed by the webhooks (EMA / RSI / MACD / BB)</CardDescription>
            </CardHeader>
            <CardContent>
              {indicatorsQuery.isLoading ? (
                <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
              ) : !indicators.length ? (
                <p className="text-sm text-muted-foreground py-4">No indicator data yet — no webhook has pushed a snapshot.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader><TableRow><TableHead>Type</TableHead><TableHead>Pair</TableHead><TableHead>Exchange</TableHead><TableHead>Values</TableHead><TableHead>Signal</TableHead><TableHead>Triggered</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {indicators.map((row) => (
                        <TableRow key={row.id}>
                          <TableCell className="font-medium">{row.indicator_type}</TableCell>
                          <TableCell>{row.pair}</TableCell>
                          <TableCell>{row.exchange_name}</TableCell>
                          <TableCell className="max-w-[260px] truncate font-mono text-xs" title={JSON.stringify(row.values)}>{JSON.stringify(row.values)}</TableCell>
                          <TableCell className="text-xs">{row.color ?? "—"}{row.prev_color ? ` (was ${row.prev_color})` : ""}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {row.triggered_at ? new Date(row.triggered_at).toLocaleString() : "—"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
};

export default Analytics;