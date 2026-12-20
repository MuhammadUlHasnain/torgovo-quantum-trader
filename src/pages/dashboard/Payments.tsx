import React, { useState, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { DollarSign, Clock, CheckCircle, XCircle, AlertCircle, Copy, PlusCircle, FileText, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { paymentsApi, asList, asCoins } from "@/lib/services";
import { errorMessage } from "@/lib/api";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { PaymentCoin, PaymentCode } from "@/types/api";

const Payments = () => {
  const queryClient = useQueryClient();
  const [creatingCode, setCreatingCode] = useState(false);
  const [newCodeKind, setNewCodeKind] = useState<"telegram_signal" | "bot">("bot");
  const [newCodePlanId, setNewCodePlanId] = useState("");
  const [newCodeBillingCycle, setNewCodeBillingCycle] = useState<"monthly" | "quarterly" | "yearly">("monthly");
  const [submittingProof, setSubmittingProof] = useState<string | null>(null);
  // Inline proof form state. Backend (PaymentCodeProofSerializer) requires at
  // least one of payment_screenshot / payment_transaction_hash, so we collect
  // them here instead of posting an empty body (which always 400s).
  const [proofFor, setProofFor] = useState<string | null>(null);
  const [proofHash, setProofHash] = useState("");
  const [proofBlockchain, setProofBlockchain] = useState("");
  const [proofTelegram, setProofTelegram] = useState("");
  const [proofScreenshot, setProofScreenshot] = useState<File | null>(null);

  // Fetch payment coins
  const { data: coinsData, isLoading: coinsLoading } = useQuery({
    queryKey: ["payment-coins"],
    queryFn: paymentsApi.paymentCoins,
  });

  // Fetch blockchain addresses
  const { data: addressesData, isLoading: addressesLoading } = useQuery({
    queryKey: ["blockchain-addresses"],
    queryFn: paymentsApi.blockchainAddresses,
  });

  // Fetch payment codes
  const { data: codesData, isLoading: codesLoading } = useQuery({
    queryKey: ["payment-codes"],
    queryFn: paymentsApi.paymentCodes,
  });

  const coins = asCoins(coinsData);
  const addresses = asList(addressesData);
  const codes = asList<PaymentCode>(codesData);

  const loading = coinsLoading || addressesLoading || codesLoading;

  const createCodeMutation = useMutation({
    mutationFn: (body: { order_kind: "telegram_signal" | "bot"; plan_id: string; billing_cycle?: "monthly" | "quarterly" | "yearly" }) =>
      paymentsApi.createPaymentCode(body),
    onSuccess: () => {
      setNewCodePlanId("");
      toast.success("Payment code created!");
      queryClient.invalidateQueries({ queryKey: ["payment-codes"] });
    },
    onError: (err) => {
      toast.error(errorMessage(err));
    },
    onSettled: () => setCreatingCode(false),
  });

  /** Clear the inline proof form (after success or when switching codes). */
  const resetProofDraft = () => {
    setProofFor(null);
    setProofHash("");
    setProofBlockchain("");
    setProofTelegram("");
    setProofScreenshot(null);
  };

  const submitProofMutation = useMutation({
    mutationFn: ({ code, body, screenshot }: { code: string; body: Record<string, unknown>; screenshot?: File | null }) =>
      paymentsApi.submitProof(code, body, screenshot),
    onSuccess: () => {
      setSubmittingProof(null);
      resetProofDraft();
      toast.success("Proof submitted successfully!");
      queryClient.invalidateQueries({ queryKey: ["payment-codes"] });
    },
    onError: (err) => {
      setSubmittingProof(null);
      toast.error(errorMessage(err));
    },
  });

  const handleSubmitProof = (code: PaymentCode) => {
    const hash = proofHash.trim();
    // Mirror the backend rule so the user gets a clear message, not a 400.
    if (!hash && !proofScreenshot) {
      toast.error("Provide a transaction hash or upload a screenshot.");
      return;
    }
    // Only send non-empty fields; blank strings are accepted but noise.
    const body: Record<string, unknown> = {};
    if (hash) body.payment_transaction_hash = hash;
    if (proofBlockchain.trim()) body.payment_blockchain = proofBlockchain.trim();
    if (code.order_kind === "telegram_signal" && proofTelegram.trim()) {
      body.telegram_handle = proofTelegram.trim();
    }
    setSubmittingProof(code.code);
    submitProofMutation.mutate({ code: code.code, body, screenshot: proofScreenshot });
  };

  const handleCreateCode = () => {
    if (!newCodePlanId) {
      toast.error("Please select a plan");
      return;
    }
    setCreatingCode(true);
    createCodeMutation.mutate({
      order_kind: newCodeKind,
      plan_id: newCodePlanId,
      billing_cycle: newCodeBillingCycle,
    });
  };

  const requoteCode = async (code: string) => {
    try {
      await paymentsApi.requotePaymentCode(code);
      toast.success("Quote refreshed");
      queryClient.invalidateQueries({ queryKey: ["payment-codes"] });
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Payments</h1>
            <p className="text-muted-foreground">
              Manage deposits, withdrawals, and payment codes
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
          <h1 className="text-2xl font-bold tracking-tight">Payments</h1>
          <p className="text-muted-foreground">
            Manage deposits, withdrawals, and payment codes
          </p>
        </div>
      </div>

      {/* Blockchain Addresses */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="h-4 w-4" />
            Deposit Addresses
          </CardTitle>
          <CardDescription>Send funds to these addresses to fund your account</CardDescription>
        </CardHeader>
        <CardContent>
          {addresses.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-8">No deposit addresses configured.</p>
          ) : (
            <div className="grid gap-3 md:grid-cols-3">
              {addresses.map((addr) => (
                <div key={`${addr.coin_type}-${addr.blockchain}`} className="p-3 rounded-lg border border-border bg-muted/50">
                  <div className="flex justify-between items-start mb-1">
                    <span className="font-medium">{addr.coin_type}</span>
                    <Badge variant="secondary" className="text-xs">{addr.blockchain}</Badge>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <code className="flex-1 text-xs font-mono text-muted-foreground break-all">{addr.address}</code>
                    <Button variant="ghost" size="sm" onClick={() => {
                      navigator.clipboard.writeText(addr.address);
                      toast.success("Address copied");
                    }}>
                      <Copy className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Payment Codes */}
      <Card>
        <CardHeader className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Payment Codes
          </CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCreatingCode(true)}
            disabled={creatingCode}
            className="flex-1 md:w-auto"
          >
            <PlusCircle className="mr-2 h-3 w-3" />
            Create Code
          </Button>
        </CardHeader>
        <CardContent>
          {creatingCode && (
            <div className="mb-4 p-4 rounded-lg border border-border bg-accent/10">
              <div className="space-y-3">
                <Label htmlFor="new-code-kind">Payment for</Label>
                <Select value={newCodeKind} onValueChange={(v) => setNewCodeKind(v as "telegram_signal" | "bot")}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select purpose" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bot">Bot subscription</SelectItem>
                    <SelectItem value="telegram_signal">Telegram signal</SelectItem>
                  </SelectContent>
                </Select>
                <Label htmlFor="new-code-plan">Plan</Label>
                <Input
                  id="new-code-plan"
                  type="text"
                  placeholder="Plan ID or slug"
                  value={newCodePlanId}
                  onChange={(e) => setNewCodePlanId(e.target.value)}
                />
                <Label htmlFor="new-code-billing">Billing cycle</Label>
                <Select value={newCodeBillingCycle} onValueChange={(v) => setNewCodeBillingCycle(v as "monthly" | "quarterly" | "yearly")}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={newCodeBillingCycle} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="quarterly">Quarterly</SelectItem>
                    <SelectItem value="yearly">Yearly</SelectItem>
                  </SelectContent>
                </Select>
                <Button
                  onClick={handleCreateCode}
                  className="w-full bg-accent-primary hover:bg-accent-primary/90"
                  disabled={creatingCode || !newCodePlanId}
                >
                  {creatingCode ? "Creating..." : "Create Code"}
                </Button>
              </div>
            </div>
          )}

          <div className="space-y-4">
            {codes.length === 0 ? (
              <p className="text-center text-sm text-muted-foreground py-8">No payment codes yet. Create one to get a payment quote.</p>
            ) : (
              <div className="grid gap-3 md:grid-cols-3">
                {codes.map((code: PaymentCode) => (
                  <div key={code.code} className="p-3 rounded-lg border border-border bg-muted/50">
                    <div className="flex justify-between items-start mb-2">
                      <span className="font-mono text-sm font-bold">{code.code}</span>
                      <Badge variant={code.status === "approved" ? "success" : code.status === "submitted" ? "warning" : code.status === "rejected" ? "destructive" : "secondary"}>
                        {code.status}
                      </Badge>
                    </div>
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-muted-foreground">Amount:</span>
                      <span className="font-medium">{code.fiat_amount}</span>
                    </div>
                    {code.coin && (
                      <div className="flex justify-between text-sm mb-2">
                        <span className="text-muted-foreground">Coin:</span>
                        <span className="font-mono">{code.coin.coin} ({code.coin.chain})</span>
                      </div>
                    )}
                    {code.quote && (
                      <div className="flex justify-between text-sm mb-2">
                        <span className="text-muted-foreground">Crypto Amount:</span>
                        <span className="font-mono">{code.quote.crypto_amount}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-xs text-muted-foreground mt-2">
                      <span>Expires:</span>
                      <span>{code.quote_window_expires_at ? new Date(code.quote_window_expires_at).toLocaleDateString() : "—"}</span>
                    </div>
                    <div className="flex gap-2 mt-3">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => requoteCode(code.code)}
                        disabled={code.status !== "awaiting_payment"}
                      >
                        <RefreshCw className="h-3 w-3 mr-1" /> Re-quote
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          // Toggle the inline form; clear any stale draft on open.
                          if (proofFor === code.code) {
                            resetProofDraft();
                          } else {
                            resetProofDraft();
                            setProofFor(code.code);
                          }
                        }}
                        disabled={code.status !== "awaiting_payment" || submittingProof === code.code}
                      >
                        {proofFor === code.code ? "Cancel" : "Submit Proof"}
                      </Button>
                    </div>

                    {/* Inline proof form — mirrors PaymentCodeProofSerializer:
                        hash OR screenshot required; telegram_handle only for
                        telegram_signal orders. */}
                    {proofFor === code.code && (
                      <div className="mt-3 pt-3 border-t border-border space-y-2">
                        <div className="space-y-1">
                          <Label htmlFor={`proof-hash-${code.code}`} className="text-xs">
                            Transaction hash
                          </Label>
                          <Input
                            id={`proof-hash-${code.code}`}
                            value={proofHash}
                            onChange={(e) => setProofHash(e.target.value)}
                            placeholder="0x… or txid"
                            className="h-8 text-xs font-mono"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor={`proof-chain-${code.code}`} className="text-xs">
                            Blockchain <span className="text-muted-foreground">(optional)</span>
                          </Label>
                          <Input
                            id={`proof-chain-${code.code}`}
                            value={proofBlockchain}
                            onChange={(e) => setProofBlockchain(e.target.value)}
                            placeholder="BEP20, ERC20, TRC20…"
                            className="h-8 text-xs"
                          />
                        </div>
                        {code.order_kind === "telegram_signal" && (
                          <div className="space-y-1">
                            <Label htmlFor={`proof-tg-${code.code}`} className="text-xs">
                              Telegram handle <span className="text-muted-foreground">(optional)</span>
                            </Label>
                            <Input
                              id={`proof-tg-${code.code}`}
                              value={proofTelegram}
                              onChange={(e) => setProofTelegram(e.target.value)}
                              placeholder="@username"
                              className="h-8 text-xs"
                            />
                          </div>
                        )}
                        <div className="space-y-1">
                          <Label htmlFor={`proof-shot-${code.code}`} className="text-xs">
                            Screenshot <span className="text-muted-foreground">(or hash above)</span>
                          </Label>
                          <Input
                            id={`proof-shot-${code.code}`}
                            type="file"
                            accept="image/*"
                            onChange={(e) => setProofScreenshot(e.target.files?.[0] ?? null)}
                            className="h-8 text-xs file:mr-2 file:text-xs"
                          />
                        </div>
                        <Button
                          size="sm"
                          className="w-full"
                          onClick={() => handleSubmitProof(code)}
                          disabled={submittingProof === code.code}
                        >
                          {submittingProof === code.code ? "Submitting..." : "Confirm Proof"}
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Proof Submission */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4" />
            Payment Proof
          </CardTitle>
          <CardDescription>Submit proof of payment to activate your code</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="p-3 rounded-lg border border-border bg-muted/50">
              <p className="text-sm text-muted-foreground mb-3">
                To activate your payment code, submit proof of payment:
              </p>
              <div className="space-y-2">
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="font-medium text-sm">Option 1: Transaction Hash</p>
                    <p className="text-xs text-muted-foreground">Enter the transaction hash from your wallet</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0">
                    <Copy className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="font-medium text-sm">Option 2: Screenshot</p>
                    <p className="text-xs text-muted-foreground">Upload a screenshot of your payment</p>
                  </div>
                </div>
              </div>
              <div className="pt-4 border-t border-border">
                <p className="text-xs text-muted-foreground">
                  Once submitted, your payment code will be reviewed and activated within 24 hours.
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Payments;