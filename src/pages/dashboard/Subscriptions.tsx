import React, { useState, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { DollarSign, Shield, ShieldCheck, Clock, CreditCard, Link, Mail, TrendingUp, Database as DatabaseIcon } from "lucide-react";
import { toast } from "sonner";
import { subscriptionsApi, asList } from "@/lib/services";
import { errorMessage } from "@/lib/api";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { BotSubscription, SubscriptionPlan } from "@/types/api";

const Subscriptions = () => {
  const queryClient = useQueryClient();
  const [subscribing, setSubscribing] = useState<string | null>(null);

  // Fetch current subscription
  const { data: subData, isLoading: subLoading } = useQuery({
    queryKey: ["my-subscription"],
    queryFn: subscriptionsApi.mySubscription,
  });

  // Fetch available plans
  const { data: plansData, isLoading: plansLoading } = useQuery({
    queryKey: ["bot-plans"],
    queryFn: subscriptionsApi.botPlans,
  });

  const mySub = subData as BotSubscription | undefined;
  const plans = asList<SubscriptionPlan>(plansData);

  const subscribeMutation = useMutation({
    mutationFn: (planId: string) => subscriptionsApi.botSubscribe(planId),
    onSuccess: () => {
      toast.success("Subscription created successfully!");
      setSubscribing(null);
      queryClient.invalidateQueries({ queryKey: ["my-subscription"] });
    },
    onError: (err) => {
      setSubscribing(null);
      toast.error(errorMessage(err));
    },
  });

  const handleSubscribe = (planId: string) => {
    setSubscribing(planId);
    subscribeMutation.mutate(planId);
  };

  if (subLoading || plansLoading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Subscriptions</h1>
            <p className="text-muted-foreground">
              Manage your bot and signal subscriptions
            </p>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="glass-card">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Loading...</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-20 w-full bg-muted/20 rounded animate-pulse" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Subscriptions</h1>
          <p className="text-muted-foreground">
            Manage your bot and signal subscriptions
          </p>
        </div>
      </div>

      {/* Current Subscription */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4" />
            Current Subscription
          </CardTitle>
          <CardDescription>Your active bot and signal subscriptions</CardDescription>
        </CardHeader>
        <CardContent>
          {mySub ? (
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <div className="p-4 rounded-lg bg-muted/50 border border-border">
                  <div className="text-xs text-muted-foreground mb-1">Status</div>
                  <Badge variant={mySub.status === "active" ? "success" : mySub.status === "pending_approval" ? "warning" : mySub.status === "expired" ? "destructive" : "secondary"}>
                    {mySub.status.replace(/_/g, " ").toUpperCase()}
                  </Badge>
                </div>
                <div className="p-4 rounded-lg bg-muted/50 border border-border">
                  <div className="text-xs text-muted-foreground mb-1">Plan</div>
                  <div className="text-lg font-semibold">{mySub.plan?.name || "—"}</div>
                </div>
                <div className="p-4 rounded-lg bg-muted/50 border border-border">
                  <div className="text-xs text-muted-foreground mb-1">Price</div>
                  <div className="text-lg font-semibold">${mySub.plan?.price_monthly || "—"}/mo</div>
                </div>
              </div>
              <div className="p-4 rounded-lg bg-muted/50 border border-border mt-4">
                <div className="text-xs text-muted-foreground mb-1">Details</div>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Started:</span>
                    <span>{mySub.started_at || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Expires:</span>
                    <span>{mySub.expires_at || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Exchange:</span>
                    <span>{mySub.exchange_name || "—"}</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-8 text-center">
              <Shield className="mx-auto h-10 w-10 text-muted-foreground mb-4" />
              <p className="text-muted-foreground text-sm">No active subscription.</p>
              <p className="text-xs text-muted-foreground mt-2">Subscribe to a plan to start using bots and signals.</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Available Plans */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-4 w-4" />
            Available Plans
          </CardTitle>
          <CardDescription>Choose a plan to subscribe to bots and signals</CardDescription>
        </CardHeader>
        <CardContent>
          {plans.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-8">No subscription plans available.</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {plans.map((plan) => (
                <Card key={plan.id} className="h-full border border-border rounded-lg">
                  <CardContent className="p-5">
                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        <div className="flex-1">
                          <h3 className="font-semibold">{plan.name}</h3>
                          <p className="text-xs text-muted-foreground">{plan.description}</p>
                          <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
                            <span className="badge bg-muted border border-border rounded-full px-2 py-0.5">
                              {plan.market.toUpperCase()}
                            </span>
                            {plan.bot_types && plan.bot_types.length > 0 && (
                              <span className="badge bg-muted border border-border rounded-full px-2 py-0.5">
                                {plan.bot_types.join(", ")}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-2xl font-bold">${plan.price_monthly}</div>
                          <div className="text-xs text-muted-foreground">/month</div>
                        </div>
                      </div>
                      <div className="grid gap-2 text-xs mt-3">
                        <div className="flex items-center gap-1.5 p-1.5 bg-muted/50 rounded">
                          <TrendingUp className="h-3 w-3" />
                          <span>{plan.max_signals_per_month} signals/mo</span>
                        </div>
                        <div className="flex items-center gap-1.5 p-1.5 bg-muted/50 rounded">
                          <DatabaseIcon />
                          <span>{plan.max_exchanges} exchanges</span>
                        </div>
                        <div className="flex items-center gap-1.5 p-1.5 bg-muted/50 rounded">
                          <DollarSign className="h-3 w-3" />
                          <span>Trial: {plan.trial_days} days</span>
                        </div>
                      </div>
                      <Button
                        key={plan.id}
                        onClick={() => handleSubscribe(plan.id)}
                        className="w-full bg-accent-primary hover:bg-accent-primary/90 disabled:opacity-50"
                        disabled={subscribing === plan.id}
                      >
                        {subscribing === plan.id ? "Subscribing..." : "Subscribe"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Trading Signals */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            Trading Signals
          </CardTitle>
          <CardDescription>Recent trading signals from your subscriptions</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm font-medium">Recent Signals</span>
              <Button variant="outline" size="sm" disabled>
                View All Signals
              </Button>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {[
                { pair: "BTC/USDT", type: "BUY", entry: "67,450", target: "68,900", stop: "66,200", confidence: "85%", status: "active" },
                { pair: "ETH/USDT", type: "SELL", entry: "3,450", target: "3,320", stop: "3,510", confidence: "78%", status: "active" },
                { pair: "SOL/USDT", type: "BUY", entry: "142.50", target: "148.00", stop: "139.00", confidence: "72%", status: "pending" },
              ].map((signal, i) => (
                <div key={i} className="p-3 rounded-lg border border-border bg-muted/50">
                  <div className="flex justify-between items-start mb-2">
                    <span className="font-mono text-sm font-bold">{signal.pair}</span>
                    <Badge variant={signal.type === "BUY" ? "success" : "destructive"} className="text-xs">
                      {signal.type}
                    </Badge>
                  </div>
                  <div className="grid gap-2 text-sm mb-2">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Entry:</span>
                      <span className="font-mono">{signal.entry}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Target:</span>
                      <span className="font-mono">{signal.target}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Stop Loss:</span>
                      <span className="font-mono">{signal.stop}</span>
                    </div>
                  </div>
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Confidence: {signal.confidence}</span>
                    <Badge variant={signal.status === "active" ? "success" : "secondary"}>{signal.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Subscriptions;