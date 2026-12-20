import React, { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { DollarSign, Clock, CheckCircle, XCircle, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { paymentsApi, investmentsApi, asList } from "@/lib/services";
import { errorMessage } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";

const Withdrawals = () => {
  const [withdrawalAmount, setWithdrawalAmount] = useState("");
  const [toAddress, setToAddress] = useState("");
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const withdrawalsQuery = useQuery({
    queryKey: ["withdrawals"],
    queryFn: () => paymentsApi.withdrawals(),
  });

  const ordersQuery = useQuery({
    queryKey: ["my-orders"],
    queryFn: () => investmentsApi.myOrders(),
  });

  const withdrawals = asList(withdrawalsQuery.data);
  const orders = asList(ordersQuery.data);

  const loading = withdrawalsQuery.isLoading || ordersQuery.isLoading;

  const handleSubmitWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!withdrawalAmount || !toAddress.trim() || !twoFactorCode.trim()) {
      toast.error("Please fill in all fields");
      return;
    }

    const amount = parseFloat(withdrawalAmount);
    if (amount < 50) {
      toast.error("Minimum withdrawal amount is $50");
      return;
    }

    setIsSubmitting(true);
    try {
      await paymentsApi.createWithdrawal({
        amount: withdrawalAmount,
        currency: "USDT",
        blockchain: "TRC20",
        to_address: toAddress.trim(),
        two_factor_code: twoFactorCode.trim(),
      });
      toast.success("Withdrawal request submitted successfully! It will be processed within 24-48 hours.");
      setIsDialogOpen(false);
      setWithdrawalAmount("");
      setToAddress("");
      setTwoFactorCode("");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "pending":
        return <Clock className="h-4 w-4" />;
      case "completed":
        return <CheckCircle className="h-4 w-4" />;
      case "rejected":
        return <XCircle className="h-4 w-4" />;
      case "processing":
        return <Clock className="h-4 w-4" />;
      case "cancelled":
        return <XCircle className="h-4 w-4" />;
      default:
        return <AlertCircle className="h-4 w-4" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending":
        return "bg-yellow-500/10 text-yellow-500 border-yellow-500/20";
      case "completed":
        return "bg-green-500/10 text-green-500 border-green-500/20";
      case "rejected":
        return "bg-red-500/10 text-red-500 border-red-500/20";
      case "processing":
        return "bg-blue-500/10 text-blue-500 border-blue-500/20";
      case "cancelled":
        return "bg-gray-500/10 text-gray-500 border-gray-500/20";
      default:
        return "bg-muted text-muted-foreground";
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Withdrawals</h1>
          <p className="text-muted-foreground">
            Request withdrawals from your managed bot investments
          </p>
        </div>

        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-accent-primary hover:bg-accent-primary/90" disabled={isSubmitting}>
              <DollarSign className="mr-2 h-4 w-4" />
              Request Withdrawal
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Request Withdrawal</DialogTitle>
              <DialogDescription>
                Withdraw funds from your managed bot investments
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmitWithdrawal} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="to_address">Destination Address (USDT / TRC20)</Label>
                <Input
                  id="to_address"
                  placeholder="Your TRC20 wallet address"
                  value={toAddress}
                  onChange={(e) => setToAddress(e.target.value)}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Funds will be sent to this address. Double-check it before submitting.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="two_factor_code">2FA Code</Label>
                <Input
                  id="two_factor_code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="Authenticator / SMS code"
                  value={twoFactorCode}
                  onChange={(e) => setTwoFactorCode(e.target.value)}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Required for every withdrawal. Enable 2FA in settings if you haven't already.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="amount">Withdrawal Amount ($)</Label>
                <Input
                  id="amount"
                  type="number"
                  placeholder="Minimum: $50"
                  value={withdrawalAmount}
                  onChange={(e) => setWithdrawalAmount(e.target.value)}
                  min="50"
                  step="0.01"
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Minimum withdrawal amount is $50
                </p>
              </div>

              <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-md p-3">
                <p className="text-xs text-yellow-600 dark:text-yellow-500">
                  <strong>Note:</strong> Withdrawal requests are processed within 24-48 hours. 
                  A 2% processing fee may apply.
                </p>
              </div>

              <div className="flex gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={() => setIsDialogOpen(false)}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="flex-1 bg-accent-primary hover:bg-accent-primary/90"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Submitting..." : "Submit Request"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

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
          {/* Active Investments (Orders) */}
          <Card>
            <CardHeader>
              <CardTitle>Active Orders</CardTitle>
              <CardDescription>
                Your recent trading orders
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {orders.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">No orders found.</p>
                ) : (
                  <table className="w-full caption-bottom text-sm">
                    <thead>
                      <tr className="border-b bg-muted/40">
                        <th className="h-10 px-4 text-left font-medium">Pair</th>
                        <th className="h-10 px-4 text-left font-medium">Side</th>
                        <th className="h-10 px-4 text-left font-medium">Quantity</th>
                        <th className="h-10 px-4 text-left font-medium">Price</th>
                        <th className="h-10 px-4 text-left font-medium">Status</th>
                        <th className="h-10 px-4 text-left font-medium">Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.map((order) => (
                        <tr key={order.id} className="border-b transition-colors hover:bg-muted/50">
                          <td className="p-4 align-middle">{order.pair || "—"}</td>
                          <td className="p-4 align-middle">{order.side || "—"}</td>
                          <td className="p-4 align-middle">{order.quantity || "—"}</td>
                          <td className="p-4 align-middle">{order.price || "—"}</td>
                          <td className="p-4 align-middle">
                            <Badge variant={order.status === "executed" ? "default" : order.status === "cancelled" ? "destructive" : "secondary"}>
                              {order.status}
                            </Badge>
                          </td>
                          <td className="p-4 align-middle">{order.created_at ? new Date(order.created_at).toLocaleDateString() : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Withdrawal History */}
          <Card>
            <CardHeader>
              <CardTitle>Withdrawal History</CardTitle>
              <CardDescription>
                Your recent withdrawal requests and their status
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {withdrawals.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">No withdrawal requests found.</p>
                ) : (
                  <table className="w-full caption-bottom text-sm">
                    <thead>
                      <tr className="border-b bg-muted/40">
                        <th className="h-10 px-4 text-left font-medium">Amount</th>
                        <th className="h-10 px-4 text-left font-medium">Currency</th>
                        <th className="h-10 px-4 text-left font-medium">Blockchain</th>
                        <th className="h-10 px-4 text-left font-medium">Status</th>
                        <th className="h-10 px-4 text-left font-medium">Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {withdrawals.map((w) => (
                        <tr key={w.id} className="border-b transition-colors hover:bg-muted/50">
                          <td className="p-4 align-middle">{w.amount || "—"}</td>
                          <td className="p-4 align-middle">{w.currency || "—"}</td>
                          <td className="p-4 align-middle">{w.blockchain || "—"}</td>
                          <td className="p-4 align-middle">
                            <Badge variant="outline" className={getStatusColor(w.status || "")}>
                              <span className="flex items-center gap-1">
                                {getStatusIcon(w.status || "")}
                                {w.status}
                              </span>
                            </Badge>
                          </td>
                          <td className="p-4 align-middle">{w.created_at ? new Date(w.created_at).toLocaleDateString() : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
};

export default Withdrawals;