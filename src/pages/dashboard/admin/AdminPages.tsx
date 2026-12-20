import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Check, X, Ban, Send } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { adminApi, asList } from "@/lib/services";
import { errorMessage } from "@/lib/api";
import type { AdminChannel, AdminUser, InvestorDeposit, PayoutRequestRow } from "@/types/api";

const Shell = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="space-y-6">
    <h1 className="text-2xl font-bold">{title}</h1>
    {children}
  </div>
);

const State = ({ loading, error, empty }: { loading: boolean; error: unknown; empty: boolean }) => {
  if (loading) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  if (error) return <p className="text-destructive py-8 text-center">{errorMessage(error)}</p>;
  if (empty) return <p className="text-muted-foreground py-8 text-center">Nothing to show yet.</p>;
  return null;
};

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Renders any API scalar or nested JSON value as a cell string. */
const fmt = (v: unknown): string =>
  v === null || v === undefined || v === "" ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v);
const fmtDate = (v?: string) => (v ? new Date(v).toLocaleString() : "—");

/**
 * Normalises any list-shaped admin payload into plain rows.
 * Handles bare arrays, `{ results }`, `{ bots }`, `{ logs }`, `{ data }`,
 * and the by-type summary map returned by bots/overview/.
 */
const rowsOf = (data: unknown): Record<string, unknown>[] => {
  if (Array.isArray(data)) return data.filter(isRecord);
  if (!isRecord(data)) return [];
  for (const key of ["results", "bots", "logs", "data"] as const) {
    const value = data[key];
    if (Array.isArray(value)) return value.filter(isRecord);
  }
  if (isRecord(data.by_type)) {
    return Object.entries(data.by_type)
      .filter(([, stats]) => isRecord(stats))
      .map(([type, stats]) => ({ type, ...(stats as Record<string, unknown>) }));
  }
  return [];
};

/** Renders an unknown list of rows as a table using their own keys. */
const GenericTable = ({ rows }: { rows: Record<string, unknown>[] }) => {
  const cols = Array.from(new Set(rows.flatMap((r) => Object.keys(r)))).slice(0, 8);
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader><TableRow>{cols.map((c) => <TableHead key={c} className="capitalize">{c.replace(/_/g, " ")}</TableHead>)}</TableRow></TableHeader>
        <TableBody>
          {rows.map((r, i) => (
            <TableRow key={String(r.id ?? i)}>{cols.map((c) => <TableCell key={c} className="max-w-[220px] truncate">{fmt(r[c])}</TableCell>)}</TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

/** Admin KPI cards — shown on the dashboard home for staff. */
export const AdminStatsCards = () => {
  const { data, isLoading, error } = useQuery({ queryKey: ["admin", "stats"], queryFn: adminApi.stats });
  if (isLoading || error || !data) return <State loading={isLoading} error={error} empty={!data} />;
  const entries = Object.entries(data).filter(([, v]) => typeof v !== "object" || v === null);
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {entries.map(([k, v]) => (
        <Card key={k} className="glass card-3d">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground capitalize">{k.replace(/_/g, " ")}</CardTitle></CardHeader>
          <CardContent><div className="text-2xl font-bold">{fmt(v)}</div></CardContent>
        </Card>
      ))}
    </div>
  );
};

export const AdminDashboard = () => <Shell title="Admin Overview"><AdminStatsCards /></Shell>;

export const AdminUsers = () => {
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ["admin", "users"], queryFn: () => adminApi.users() });
  const restrict = useMutation({
    mutationFn: (id: string) => adminApi.restrictUser(id),
    onSuccess: () => { toast.success("User restricted"); qc.invalidateQueries({ queryKey: ["admin", "users"] }); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const users = asList<AdminUser>(data);
  return (
    <Shell title="Users">
      <Card><CardContent className="pt-6">
        <State loading={isLoading} error={error} empty={!users.length} />
        {!!users.length && (
          <Table>
            <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Joined</TableHead><TableHead>Role</TableHead><TableHead /></TableRow></TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>{u.full_name || u.username || "—"}</TableCell>
                  <TableCell>{u.email}</TableCell>
                  <TableCell>{fmtDate(u.date_joined)}</TableCell>
                  <TableCell>{u.is_staff ? <Badge>Admin</Badge> : <Badge variant="secondary">User</Badge>}</TableCell>
                  <TableCell className="text-right">
                    {!u.is_staff && (
                      <Button size="sm" variant="outline" disabled={restrict.isPending}
                        onClick={() => confirm(`Restrict ${u.email}?`) && restrict.mutate(u.id)}>
                        <Ban className="h-4 w-4 mr-1" /> Restrict
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent></Card>
    </Shell>
  );
};

const ListPage = ({ title, queryKey, fn }: { title: string; queryKey: string; fn: () => Promise<unknown> }) => {
  const { data, isLoading, error } = useQuery({ queryKey: ["admin", queryKey], queryFn: fn });
  const rows = rowsOf(data);
  return (
    <Shell title={title}>
      <Card><CardContent className="pt-6">
        <State loading={isLoading} error={error} empty={!rows.length} />
        {!!rows.length && <GenericTable rows={rows} />}
      </CardContent></Card>
    </Shell>
  );
};

export const AdminBots = () => <ListPage title="All Bots" queryKey="bots" fn={adminApi.botsOverview} />;
export const AdminTradeLogs = () => <ListPage title="Trade Logs" queryKey="trade-logs" fn={() => adminApi.tradeLogs()} />;

export const AdminDeposits = () => {
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ["admin", "deposits"], queryFn: adminApi.deposits, refetchInterval: 30000 });
  const act = useMutation({
    mutationFn: ({ id, approve }: { id: string; approve: boolean }) =>
      approve ? adminApi.approveDeposit(id) : adminApi.rejectDeposit(id, prompt("Reason for rejection (optional)") || undefined),
    onSuccess: (_d, v) => { toast.success(v.approve ? "Deposit approved" : "Deposit rejected"); qc.invalidateQueries({ queryKey: ["admin", "deposits"] }); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const deps = asList<InvestorDeposit>(data);
  const variant = (s: string): BadgeProps["variant"] => (s === "approved" ? "default" : s === "rejected" ? "destructive" : "secondary");
  return (
    <Shell title="Deposit Approvals">
      <AddressForm />
      <Card><CardContent className="pt-6">
        <State loading={isLoading} error={error} empty={!deps.length} />
        {!!deps.length && (
          <Table>
            <TableHeader><TableRow><TableHead>Bot</TableHead><TableHead>Amount</TableHead><TableHead>Network</TableHead><TableHead>TX hash</TableHead><TableHead>Date</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
            <TableBody>
              {deps.map((d) => (
                <TableRow key={d.id}>
                  <TableCell>{d.bot_name}</TableCell>
                  <TableCell>{d.amount} {d.currency}</TableCell>
                  <TableCell>{d.blockchain}</TableCell>
                  <TableCell className="max-w-[160px] truncate font-mono text-xs">{d.transaction_hash}</TableCell>
                  <TableCell>{fmtDate(d.created_at)}</TableCell>
                  <TableCell><Badge variant={variant(d.status)} className="capitalize">{d.status}</Badge></TableCell>
                  <TableCell className="text-right space-x-2 whitespace-nowrap">
                    {d.status === "pending" && (<>
                      <Button size="sm" disabled={act.isPending} onClick={() => act.mutate({ id: d.id, approve: true })}><Check className="h-4 w-4" /></Button>
                      <Button size="sm" variant="destructive" disabled={act.isPending} onClick={() => act.mutate({ id: d.id, approve: false })}><X className="h-4 w-4" /></Button>
                    </>)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent></Card>
    </Shell>
  );
};

/** Deposit wallet address the payment page hands out (POST users/admin/blockchain-addresses/). */
const AddressForm = () => {
  const qc = useQueryClient();
  const [coinType, setCoinType] = useState("");
  const [blockchain, setBlockchain] = useState("");
  const [address, setAddress] = useState("");
  const create = useMutation({
    mutationFn: () => adminApi.createBlockchainAddress({ coin_type: coinType, blockchain, address }),
    onSuccess: () => {
      toast.success("Address added");
      setCoinType(""); setBlockchain(""); setAddress("");
      qc.invalidateQueries({ queryKey: ["blockchain-addresses"] });
      qc.invalidateQueries({ queryKey: ["payment-coins"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <Card><CardHeader><CardTitle>Add Deposit Address</CardTitle></CardHeader>
      <CardContent className="pt-6 space-y-3">
        <div className="grid gap-3 md:grid-cols-3">
          <Input placeholder="Coin (e.g. USDT)" value={coinType} onChange={(e) => setCoinType(e.target.value.toUpperCase())} />
          <Input placeholder="Network (e.g. TRC20)" value={blockchain} onChange={(e) => setBlockchain(e.target.value.toUpperCase())} />
          <Input placeholder="Wallet address" value={address} onChange={(e) => setAddress(e.target.value)} className="font-mono" />
        </div>
        <Button disabled={!coinType || !blockchain || !address || create.isPending} onClick={() => create.mutate()}>
          {create.isPending ? "Adding…" : "Add address"}
        </Button>
      </CardContent></Card>
  );
};

export const AdminEmails = () => {
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [recipients, setRecipients] = useState("");
  const send = useMutation({
    mutationFn: () => {
      const list = recipients.split(",").map((s) => s.trim()).filter(Boolean);
      return adminApi.sendEmail({ subject, message, ...(list.length ? { recipients: list } : { send_to_all: true }) });
    },
    onSuccess: () => { toast.success("Email sent"); setSubject(""); setMessage(""); setRecipients(""); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <Shell title="Send Email">
      <Card className="max-w-2xl"><CardContent className="pt-6 space-y-4">
        <Input placeholder="Recipients (comma-separated). Leave empty to send to all users" value={recipients} onChange={(e) => setRecipients(e.target.value)} />
        <Input placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
        <Textarea placeholder="Message" rows={8} value={message} onChange={(e) => setMessage(e.target.value)} />
        <Button disabled={!subject || !message || send.isPending}
          onClick={() => (recipients.trim() || confirm("Send this email to ALL users?")) && send.mutate()}>
          <Send className="h-4 w-4 mr-2" /> {send.isPending ? "Sending…" : "Send"}
        </Button>
      </CardContent></Card>
    </Shell>
  );
};

export const AdminChannels = () => {
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ["admin", "channels"], queryFn: adminApi.adminChannels });
  const [name, setName] = useState("");
  const [channel_id, setChannelId] = useState("");
  const [description, setDescription] = useState("");
  const channels = asList<AdminChannel>(data);

  const create = useMutation({
    mutationFn: (vars: { name: string; channel_id: string; description: string }) =>
      adminApi.createAdminChannel(vars),
    onSuccess: () => { toast.success("Channel created"); qc.invalidateQueries({ queryKey: ["admin", "channels"] }); setName(""); setChannelId(""); setDescription(""); },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <Shell title="Telegram Channels">
      <Card><CardContent className="pt-6">
        <State loading={isLoading} error={error} empty={!channels.length} />
        {!!channels.length && (
          <Table>
            <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Channel ID</TableHead><TableHead>Description</TableHead><TableHead>Actions</TableHead></TableRow></TableHeader>
            <TableBody>
              {channels.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>{c.name}</TableCell>
                  <TableCell className="font-mono text-xs">{c.channel_id}</TableCell>
                  <TableCell>{c.description || "—"}</TableCell>
                  <TableCell className="text-right text-xs text-muted-foreground">{fmt(c.status ?? "active")}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent></Card>

      <Card><CardHeader><CardTitle>Create Channel</CardTitle></CardHeader>
      <CardContent className="pt-6">
        <form onSubmit={(e) => { e.preventDefault(); create.mutate({ name, channel_id, description }); }} className="space-y-3">
          <Input placeholder="Channel name" value={name} onChange={(e) => setName(e.target.value)} />
          <Input placeholder="Channel ID (e.g. @mychannel)" value={channel_id} onChange={(e) => setChannelId(e.target.value)} />
          <Input placeholder="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} />
          <Button type="submit" disabled={create.isPending || !name || !channel_id}>
            {create.isPending ? "Creating..." : "Create Channel"}
          </Button>
        </form>
      </CardContent></Card>
      </Shell>
    );
  };

/** G5 / FR A7 — referral commission payouts. Approve books the paid amount. */
export const AdminPayouts = () => {
  const qc = useQueryClient();
  const [status, setStatus] = useState<"pending" | "approved" | "rejected" | "all">("pending");
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "payouts", status],
    queryFn: () => adminApi.payoutRequests(status),
    refetchInterval: 30000,
  });
  const act = useMutation({
    mutationFn: (v: { id: string; approve: boolean; amount?: string; notes?: string }) =>
      v.approve
        ? adminApi.approvePayoutRequest(v.id, { payout_amount: v.amount!, notes: v.notes })
        : adminApi.rejectPayoutRequest(v.id, { notes: v.notes }),
    onSuccess: (_d, v) => {
      toast.success(v.approve ? "Payout approved" : "Payout rejected");
      qc.invalidateQueries({ queryKey: ["admin", "payouts"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const approve = (row: PayoutRequestRow) => {
    const amount = prompt(`Amount actually paid to ${row.user_email ?? "the referrer"} (incl. fees), requested ${row.amount_requested}:`);
    if (!amount) return;
    act.mutate({ id: row.id, approve: true, amount, notes: prompt("Notes (optional)") ?? "" });
  };

  const rows = Array.isArray(data) ? data : [];
  const variant = (s: string): "success" | "destructive" | "warning" =>
    s === "approved" ? "success" : s === "rejected" ? "destructive" : "warning";

  return (
    <Shell title="Referral Payouts">
      <Card><CardContent className="pt-6 space-y-4">
        <div className="flex items-center gap-2">
          {(["pending", "approved", "rejected", "all"] as const).map((s) => (
            <Button key={s} size="sm" variant={status === s ? "default" : "outline"} className="capitalize" onClick={() => setStatus(s)}>
              {s}
            </Button>
          ))}
        </div>
        <State loading={isLoading} error={error} empty={!rows.length} />
        {!!rows.length && (
          <Table>
            <TableHeader><TableRow><TableHead>Referrer</TableHead><TableHead>Requested</TableHead><TableHead>Paid</TableHead><TableHead>Requested at</TableHead><TableHead>Notes</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{r.user_email ?? "—"}</TableCell>
                  <TableCell>{r.amount_requested}</TableCell>
                  <TableCell>{r.admin_entered_payout ?? "—"}</TableCell>
                  <TableCell>{fmtDate(r.requested_at)}</TableCell>
                  <TableCell className="max-w-[200px] truncate" title={r.admin_notes ?? ""}>{r.admin_notes || "—"}</TableCell>
                  <TableCell><Badge variant={variant(r.status)} className="capitalize">{r.status}</Badge></TableCell>
                  <TableCell className="text-right space-x-2 whitespace-nowrap">
                    {r.status === "pending" && (<>
                      <Button size="sm" disabled={act.isPending} onClick={() => approve(r)}><Check className="h-4 w-4" /></Button>
                      <Button size="sm" variant="destructive" disabled={act.isPending}
                        onClick={() => act.mutate({ id: r.id, approve: false, notes: prompt("Reason (optional)") ?? "" })}>
                        <X className="h-4 w-4" />
                      </Button>
                    </>)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent></Card>
    </Shell>
  );
};
