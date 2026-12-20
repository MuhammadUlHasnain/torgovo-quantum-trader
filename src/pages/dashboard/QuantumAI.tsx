import React, { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { DollarSign, Clock, CheckCircle, XCircle, AlertCircle, PlusCircle } from "lucide-react";
import { toast } from "sonner";
import {
  investmentsApi,
  paymentsApi,
  asList,
  asCoins,
} from "@/lib/services";
import { errorMessage } from "@/lib/api";
import type { QuantumLock } from "@/types/api";
import { useQuery, useMutation } from "@tanstack/react-query";

const QuantumAI = () => {
  const [creatingLock, setCreatingLock] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lockName, setLockName] = useState("");
  const [lockAmount, setLockAmount] = useState("");
  const [selectedCoin, setSelectedCoin] = useState("");

  const [withdrawLockId, setWithdrawLockId] = useState("");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);

  const [creditLockId, setCreditLockId] = useState("");
  const [creditAmount, setCreditAmount] = useState("");
  const [creditModalOpen, setCreditModalOpen] = useState(false);

  // Fetch quantum locks
  const { data: locksData, isLoading: locksLoading } = useQuery({
    queryKey: ["quantum-locks"],
    queryFn: investmentsApi.quantumLocks,
  });

  // Fetch payment coins for coin selector
  const { data: coinsData, isLoading: coinsLoading } = useQuery({
    queryKey: ["payment-coins"],
    queryFn: paymentsApi.paymentCoins,
  });

  const locks = asList<QuantumLock>(locksData);
  const coins = asCoins(coinsData);

  const loading = locksLoading || coinsLoading;

  const handleCreateLock = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingLock(true);
    try {
      await investmentsApi.createQuantumLock({
        name: lockName,
        amount: parseFloat(lockAmount),
        coin_type: selectedCoin,
      });
      toast.success("Quantum AI lock created successfully!");
      setLockName("");
      setLockAmount("");
      setSelectedCoin("");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setCreatingLock(false);
    }
  };

  const handleWithdrawLock = (lockId: string) => {
    setWithdrawLockId(lockId);
    setWithdrawModalOpen(true);
  };

  const handleSubmitWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await investmentsApi.withdrawQuantumLock(withdrawLockId, {
        amount: parseFloat(withdrawAmount),
      });
      toast.success("Withdrawal request submitted successfully!");
      setWithdrawLockId("");
      setWithdrawAmount("");
      setWithdrawModalOpen(false);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreditLock = async (lockId: string, amount: string) => {
    setIsSubmitting(true);
    try {
      await investmentsApi.creditQuantumLock(lockId, {
        amount: parseFloat(amount),
      });
      toast.success("Credit added successfully!");
      setCreditLockId("");
      setCreditAmount("");
      setCreditModalOpen(false);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const lockStatusColor = (status: string) => {
    switch (status) {
      case "active":
        return "bg-green-500/10 text-green-500 border-green-500/20";
      case "locked":
        return "bg-yellow-500/10 text-yellow-500 border-yellow-500/20";
      case "completed":
        return "bg-green-500/10 text-green-500 border-green-500/20";
      case "cancelled":
        return "bg-red-500/10 text-red-500 border-red-500/20";
      default:
        return "bg-muted text-muted-foreground border-border";
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Quantum AI</h1>
            <p className="text-muted-foreground">
              Manage your Quantum AI lock investments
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
          <h1 className="text-2xl font-bold tracking-tight">Quantum AI</h1>
          <p className="text-muted-foreground">
            Manage your Quantum AI lock investments
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setCreatingLock(true)} disabled={creatingLock || loading}>
          <PlusCircle className="mr-2 h-3 w-3" />
          Create Lock
        </Button>
      </div>

      {/* Create Lock Dialog */}
      <div className={`fixed inset-0 z-50 ${creatingLock ? "flex" : "hidden"}`}>
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setCreatingLock(false)} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md p-6 bg-card/30 backdrop-blur-xl rounded-xl border border-border/50 shadow-xl">
          <CardHeader>
            <CardTitle>Create Quantum AI Lock</CardTitle>
            <CardDescription>Lock funds in Quantum AI for automated trading</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleCreateLock} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="lock-name">Lock Name</Label>
                <Input id="lock-name" placeholder="My Quantum Lock" value={lockName} onChange={(e) => setLockName(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lock-amount">Amount</Label>
                <Input id="lock-amount" type="number" placeholder="Minimum: 500" value={lockAmount} onChange={(e) => setLockAmount(e.target.value)} min="500" step="0.01" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lock-coin">Coin</Label>
                <Select value={selectedCoin} onValueChange={setSelectedCoin} required>
                  <SelectTrigger>
                    <SelectValue placeholder="Select coin" />
                  </SelectTrigger>
                  <SelectContent>
                    {coins.map((coin) => (
                      <SelectItem key={coin.coin} value={coin.coin}>
                        {coin.coin} ({coin.chain})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button type="submit" className="w-full bg-accent-primary hover:bg-accent-primary/90" disabled={creatingLock || !lockName || !lockAmount || !selectedCoin}>
                {creatingLock ? "Creating..." : "Create Lock"}
              </Button>
            </form>
          </CardContent>
        </div>
      </div>

      {/* Withdraw Lock Dialog */}
      <div className={`fixed inset-0 z-50 ${withdrawModalOpen ? "flex" : "hidden"}`}>
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setWithdrawModalOpen(false)} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md p-6 bg-card/30 backdrop-blur-xl rounded-xl border border-border/50 shadow-xl">
          <CardHeader>
            <CardTitle>Withdraw from Lock</CardTitle>
            <CardDescription>Withdraw funds from your Quantum AI lock</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleSubmitWithdraw} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="withdraw-amount">Withdrawal Amount</Label>
                <Input id="withdraw-amount" type="number" placeholder="Enter amount" value={withdrawAmount} onChange={(e) => setWithdrawAmount(e.target.value)} min="0" step="0.01" required />
              </div>
              <Button type="submit" className="w-full bg-accent-primary hover:bg-accent-primary/90" disabled={isSubmitting || !withdrawAmount}>
                {isSubmitting ? "Withdrawing..." : "Withdraw"}
              </Button>
            </form>
          </CardContent>
        </div>
      </div>

      {/* Credit Lock Dialog */}
      <div className={`fixed inset-0 z-50 ${creditModalOpen ? "flex" : "hidden"}`}>
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setCreditModalOpen(false)} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md p-6 bg-card/30 backdrop-blur-xl rounded-xl border border-border/50 shadow-xl">
          <CardHeader>
            <CardTitle>Credit Lock</CardTitle>
            <CardDescription>Add funds to your Quantum AI lock</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={(e) => {
              e.preventDefault();
              handleCreditLock(creditLockId, creditAmount);
            }} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="credit-amount">Credit Amount</Label>
                <Input id="credit-amount" type="number" placeholder="Enter amount" value={creditAmount} onChange={(e) => setCreditAmount(e.target.value)} min="0" step="0.01" required />
              </div>
              <Button type="submit" className="w-full bg-accent-primary hover:bg-accent-primary/90" disabled={isSubmitting || !creditAmount}>
                {isSubmitting ? "Crediting..." : "Credit"}
              </Button>
            </form>
          </CardContent>
        </div>
      </div>

      {/* Locks List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="h-4 w-4" />
            Quantum AI Locks
          </CardTitle>
          <CardDescription>Your active Quantum AI investment locks</CardDescription>
        </CardHeader>
        <CardContent>
          {locks.length === 0 ? (
            <div className="text-center py-8">
              <PlusCircle className="mx-auto h-12 w-12 text-muted-foreground" />
              <p className="text-sm text-muted-foreground mt-2">No Quantum AI locks yet.</p>
              <p className="text-xs text-muted-foreground mt-2">Create your first lock to start automated quantum trading.</p>
            </div>
          ) : (
            <div className="rounded-md border">
              <div className="relative w-full overflow-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40">
                      <th className="h-10 px-4 text-left font-medium">Name</th>
                      <th className="h-10 px-4 text-left font-medium">Amount</th>
                      <th className="h-10 px-4 text-left font-medium">Lock Days</th>
                      <th className="h-10 px-4 text-left font-medium">Status</th>
                      <th className="h-10 px-4 text-left font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {locks.map((lock) => (
                      <tr key={lock.id} className="border-b transition-colors hover:bg-muted/50">
                        <td className="p-4 align-middle font-medium">{(lock as QuantumLock & { lock_name?: string }).lock_name || lock.name || "—"}</td>
                        <td className="p-4 align-middle">${lock.amount}</td>
                        <td className="p-4 align-middle">{lock.lock_days}</td>
                        <td className="p-4 align-middle">
                          <Badge variant="outline" className={lockStatusColor(lock.status)}>{lock.status}</Badge>
                        </td>
                        <td className="p-4 align-middle">
                          <div className="flex gap-2">
                            <Button variant="outline" size="sm" onClick={() => handleWithdrawLock(lock.id)}>
                              Withdraw
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => {
                              setCreditLockId(lock.id);
                              setCreditModalOpen(true);
                            }}>
                              Credit
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Withdrawal Requests */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-4 w-4" />
            Withdrawal Requests
          </CardTitle>
          <CardDescription>Your pending and completed withdrawal requests</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <p className="text-sm text-muted-foreground">No withdrawal requests yet.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default QuantumAI;