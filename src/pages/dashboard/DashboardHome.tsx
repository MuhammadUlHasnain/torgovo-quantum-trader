import React, { useEffect, useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowUpRight, Bot, LineChart, Activity, TrendingUp, TrendingDown, Percent, DollarSign, PlusCircle, Database, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { AdminStatsCards } from "./admin/AdminPages";
import { botsApi, investmentsApi, asList } from "@/lib/services";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";

type BotRow = {
  id: string;
  name: string;
  type: string;
  profit: number;
  profitPercent: number;
  status: "active" | "paused" | "stopped" | "error";
  is_active: boolean;
  total_trades: number;
  successful_trades: number;
};

const DashboardHome = () => {
  const { isStaff } = useAuth();

  const gridQuery = useQuery({
    queryKey: ["grid-bots"],
    queryFn: () => botsApi.gridBots(1),
  });
  const martingaleQuery = useQuery({
    queryKey: ["martingale-bots"],
    queryFn: () => botsApi.martingaleBots(1),
  });
  const signalQuery = useQuery({
    queryKey: ["signal-bots"],
    queryFn: () => botsApi.signalBots(1),
  });
  const ordersQuery = useQuery({
    queryKey: ["bot-orders"],
    queryFn: () => botsApi.orders({}),
  });
  const balancesQuery = useQuery({
    queryKey: ["balances"],
    queryFn: () => investmentsApi.balances(),
  });

  const gridBots = asList(gridQuery.data);
  const martingaleBots = asList(martingaleQuery.data);
  const signalBots = asList(signalQuery.data);
  const orders = asList(ordersQuery.data);
  const balances = asList(balancesQuery.data);

  const loading =
    gridQuery.isLoading ||
    martingaleQuery.isLoading ||
    signalQuery.isLoading ||
    ordersQuery.isLoading ||
    balancesQuery.isLoading;

  // Collapse error flags to a boolean so the toast fires once per transition
  // into an error state — never during render (side effects belong in an effect).
  const hasQueryError = Boolean(
    gridQuery.error ||
      martingaleQuery.error ||
      signalQuery.error ||
      ordersQuery.error ||
      balancesQuery.error
  );

  useEffect(() => {
    if (hasQueryError) {
      toast.error("Failed to load dashboard data. Please refresh.");
    }
  }, [hasQueryError]);

  const allBots = useMemo<BotRow[]>(() => {
    const bots: BotRow[] = [];

    gridBots.forEach((b) => {
      const profit = parseFloat(b.total_profit_loss || "0");
      const totalTrades = b.total_trades || 0;
      const successfulTrades = b.successful_trades || 0;
      const profitPercent = totalTrades > 0 ? (successfulTrades / totalTrades) * 100 : 0;
      bots.push({
        id: b.id,
        name: b.bot_name,
        type: "GRID",
        profit,
        profitPercent,
        status: b.is_running ? "active" : b.status === "paused" ? "paused" : "stopped",
        is_active: b.is_active,
        total_trades: totalTrades,
        successful_trades: successfulTrades,
      });
    });

    martingaleBots.forEach((b) => {
      const profit = parseFloat(b.total_profit_loss || "0");
      const totalTrades = b.total_trades || 0;
      const successfulTrades = b.successful_trades || 0;
      const profitPercent = totalTrades > 0 ? (successfulTrades / totalTrades) * 100 : 0;
      bots.push({
        id: b.id,
        name: b.bot_name,
        type: "Martingale",
        profit,
        profitPercent,
        status: b.is_running ? "active" : b.status === "paused" ? "paused" : "stopped",
        is_active: b.is_active,
        total_trades: totalTrades,
        successful_trades: successfulTrades,
      });
    });

    signalBots.forEach((b) => {
      const profit = parseFloat(b.total_profit_loss || "0");
      const totalTrades = b.total_trades || 0;
      const successfulTrades = b.successful_trades || 0;
      const profitPercent = totalTrades > 0 ? (successfulTrades / totalTrades) * 100 : 0;
      bots.push({
        id: b.id,
        name: b.bot_name,
        type: "Signal",
        profit,
        profitPercent,
        status: b.is_active ? "active" : "stopped",
        is_active: b.is_active,
        total_trades: totalTrades,
        successful_trades: successfulTrades,
      });
    });

    return bots;
  }, [gridBots, martingaleBots, signalBots]);

  const totalProfit = useMemo(
    () => allBots.reduce((sum, b) => sum + b.profit, 0),
    [allBots]
  );

  const activeBotsCount = useMemo(
    () => allBots.filter((b) => b.is_active).length,
    [allBots]
  );

  const totalTradesCount = useMemo(
    () => allBots.reduce((sum, b) => sum + b.total_trades, 0),
    [allBots]
  );

  const winRate = useMemo(() => {
    const totalSuccessful = allBots.reduce((sum, b) => sum + b.successful_trades, 0);
    return totalTradesCount > 0 ? (totalSuccessful / totalTradesCount) * 100 : 0;
  }, [allBots, totalTradesCount]);

  return (
    <div className="space-y-6">
      {isStaff && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold">Platform overview (admin)</h2>
          <AdminStatsCards />
        </div>
      )}
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">
          Overview of your trading performance and active bots.
        </p>
      </div>

      {loading ? (
        <>
          {/* Performance Summary Cards - Loading skeletons */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Loading...</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-10 w-24 bg-muted/20 rounded animate-pulse" />
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Main content area - loading skeletons */}
          <div className="grid gap-6 md:grid-cols-6 lg:grid-cols-8">
            <Card className="col-span-full md:col-span-4 lg:col-span-5">
              <CardHeader>
                <CardTitle>Trading Performance</CardTitle>
                <CardDescription>Your profit/loss over the last 6 months</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[300px] flex items-center justify-center">
                  <div className="bg-muted/20 rounded-md border border-border w-full h-full flex items-center justify-center">
                    <LineChart className="h-16 w-16 text-muted-foreground/50" />
                    <span className="ml-2 text-muted-foreground">Performance Chart</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="col-span-full md:col-span-2 lg:col-span-3">
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
                <CardDescription>Common tasks and shortcuts</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button className="w-full bg-accent-primary hover:bg-accent-primary/90" disabled>
                  <PlusCircle className="mr-2 h-4 w-4" />
                  Create New Bot
                </Button>
                <Button variant="outline" className="w-full" disabled>
                  <Database className="mr-2 h-4 w-4" />
                  Connect Exchange
                </Button>
                <Button variant="outline" className="w-full" disabled>
                  <LineChart className="mr-2 h-4 w-4" />
                  View Analytics
                </Button>
                <Button variant="outline" className="w-full" disabled>
                  <Settings className="mr-2 h-4 w-4" />
                  Bot Settings
                </Button>
              </CardContent>
            </Card>

            <Card className="col-span-full">
              <CardHeader>
                <CardTitle>Active Bots</CardTitle>
                <CardDescription>Your currently running trading bots</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border">
                  <div className="relative w-full overflow-auto">
                    <table className="w-full caption-bottom text-sm">
                      <thead>
                        <tr className="border-b bg-muted/40">
                          <th className="h-10 px-4 text-left font-medium">Name</th>
                          <th className="h-10 px-4 text-left font-medium">Type</th>
                          <th className="h-10 px-4 text-left font-medium">Profit</th>
                          <th className="h-10 px-4 text-left font-medium">Status</th>
                          <th className="h-10 px-4 text-left font-medium">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[1, 2, 3, 4, 5].map((i) => (
                          <tr key={i} className="border-b transition-colors hover:bg-muted/50">
                            <td className="p-4 align-middle">
                              <div className="h-8 w-32 bg-muted/20 rounded animate-pulse" />
                            </td>
                            <td className="p-4 align-middle">
                              <div className="h-8 w-20 bg-muted/20 rounded animate-pulse" />
                            </td>
                            <td className="p-4 align-middle">
                              <div className="h-8 w-24 bg-muted/20 rounded animate-pulse" />
                            </td>
                            <td className="p-4 align-middle">
                              <div className="h-8 w-20 bg-muted/20 rounded animate-pulse" />
                            </td>
                            <td className="p-4 align-middle">
                              <div className="h-8 w-24 bg-muted/20 rounded animate-pulse" />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      ) : (
        <>
          {/* Performance Summary Cards */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Profit</CardTitle>
                <DollarSign className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-accent-primary-foreground">
                  ${totalProfit.toFixed(2)}
                </div>
                <div className="flex items-center pt-1 text-xs text-accent-primary-foreground">
                  <ArrowUpRight className="mr-1 h-3 w-3" />
                  <span>+12.5%</span>
                </div>
                <p className="text-xs text-muted-foreground pt-1">
                  Since last month
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Active Bots</CardTitle>
                <Bot className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {activeBotsCount}
                </div>
                <div className="flex items-center pt-1 text-xs text-accent-primary-foreground">
                  <span>
                    {allBots.filter((b) => b.type === "GRID" && b.is_active).length} GRID,
                    {allBots.filter((b) => b.type === "Martingale" && b.is_active).length} Martingale
                  </span>
                </div>
                <p className="text-xs text-muted-foreground pt-1">
                  {allBots.filter((b) => b.profit > 0 && b.is_active).length} in profit,
                  {allBots.filter((b) => b.profit < 0 && b.is_active).length} in recovery
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Trades</CardTitle>
                <Activity className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {totalTradesCount.toLocaleString()}
                </div>
                <div className="flex items-center pt-1 text-xs text-accent-primary-foreground">
                  <ArrowUpRight className="mr-1 h-3 w-3" />
                  <span>+2.5%</span>
                </div>
                <p className="text-xs text-muted-foreground pt-1">
                  {allBots.reduce((sum, b) => sum + b.successful_trades, 0)} profitable trades
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Win Rate</CardTitle>
                <Percent className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {winRate.toFixed(1)}%
                </div>
                <div className="flex items-center pt-1 text-xs text-accent-primary-foreground">
                  <ArrowUpRight className="mr-1 h-3 w-3" />
                  <span>+1.2%</span>
                </div>
                <p className="text-xs text-muted-foreground pt-1">
                  Compared to last month
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Main content area */}
          <div className="grid gap-6 md:grid-cols-6 lg:grid-cols-8">
            <Card className="col-span-full md:col-span-4 lg:col-span-5">
              <CardHeader>
                <CardTitle>Trading Performance</CardTitle>
                <CardDescription>
                  Your profit/loss over the last 6 months
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[300px] flex items-center justify-center">
                  <div className="bg-muted/20 rounded-md border border-border w-full h-full flex items-center justify-center">
                    <LineChart className="h-16 w-16 text-muted-foreground/50" />
                    <span className="ml-2 text-muted-foreground">Performance Chart</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="col-span-full md:col-span-2 lg:col-span-3">
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
                <CardDescription>
                  Common tasks and shortcuts
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button className="w-full bg-accent-primary hover:bg-accent-primary/90">
                  <PlusCircle className="mr-2 h-4 w-4" />
                  Create New Bot
                </Button>

                <Button variant="outline" className="w-full">
                  <Database className="mr-2 h-4 w-4" />
                  Connect Exchange
                </Button>

                <Button variant="outline" className="w-full">
                  <LineChart className="mr-2 h-4 w-4" />
                  View Analytics
                </Button>

                <Button variant="outline" className="w-full">
                  <Settings className="mr-2 h-4 w-4" />
                  Bot Settings
                </Button>
              </CardContent>
            </Card>

            <Card className="col-span-full">
              <CardHeader>
                <CardTitle>Active Bots</CardTitle>
                <CardDescription>
                  Your currently running trading bots
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border">
                  <div className="relative w-full overflow-auto">
                    <table className="w-full caption-bottom text-sm">
                      <thead>
                        <tr className="border-b bg-muted/40">
                          <th className="h-10 px-4 text-left font-medium">Name</th>
                          <th className="h-10 px-4 text-left font-medium">Type</th>
                          <th className="h-10 px-4 text-left font-medium">Profit</th>
                          <th className="h-10 px-4 text-left font-medium">Status</th>
                          <th className="h-10 px-4 text-left font-medium">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {allBots.map((bot) => (
                          <tr key={bot.id} className="border-b transition-colors hover:bg-muted/50">
                            <td className="p-4 align-middle font-medium">{bot.name}</td>
                            <td className="p-4 align-middle">{bot.type}</td>
                            <td className="p-4 align-middle">
                                <div className="flex items-center">
                                  <span className={bot.profit >= 0 ? "text-accent-primary-foreground" : "text-red-500"}>
                                  ${Math.abs(bot.profit).toFixed(2)}
                                </span>
                                <span className={`ml-2 flex items-center ${bot.profit >= 0 ? "text-accent-primary-foreground" : "text-red-500"}`}>
                                  {bot.profit >= 0 ? (
                                    <TrendingUp className="mr-1 h-3 w-3" />
                                  ) : (
                                    <TrendingDown className="mr-1 h-3 w-3" />
                                  )}
                                  {Math.abs(bot.profitPercent)}%
                                </span>
                              </div>
                            </td>
                            <td className="p-4 align-middle">
                              <div className="flex items-center">
                                <div className={`mr-2 h-2 w-2 rounded-full ${
                                  bot.status === "active" ? "bg-green-500" : "bg-yellow-500"
                                }`} />
                                <span className="capitalize">{bot.status}</span>
                              </div>
                            </td>
                            <td className="p-4 align-middle">
                              <div className="flex items-center gap-2">
                                <Button variant="outline" size="sm">View</Button>
                                {bot.status === "active" ? (
                                  <Button variant="outline" size="sm">Pause</Button>
                                ) : (
                                  <Button variant="outline" size="sm">Start</Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
};

export default DashboardHome;