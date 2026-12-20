import React, { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DollarSign } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { adminApi, asList } from "@/lib/services";
import { errorMessage } from "@/lib/api";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { AdminChannel } from "@/types/api";

export const AdminChannels = () => {
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "channels"],
    queryFn: adminApi.adminChannels,
  });

  const [name, setName] = useState("");
  const [channel_id, setChannelId] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const channels = asList<AdminChannel>(data);

  const createChannel = useMutation({
    mutationFn: (vars: { name: string; channel_id: string; description: string }) =>
      adminApi.createAdminChannel(vars),
    onSuccess: () => {
      toast.success("Channel created successfully!");
      qc.invalidateQueries({ queryKey: ["admin", "channels"] });
      setName("");
      setChannelId("");
      setDescription("");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Telegram Channels</CardTitle>
        <CardDescription>Manage Telegram channel subscriptions for signal distribution</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-6">
          <h2 className="text-lg font-semibold">Create Channel</h2>
          <form onSubmit={(e) => { e.preventDefault(); createChannel.mutate({ name, channel_id, description }); }} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="channel-name">Channel Name</Label>
              <Input id="channel-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Channel name" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="channel-id">Channel ID</Label>
              <Input id="channel-id" value={channel_id} onChange={(e) => setChannelId(e.target.value)} placeholder="@mychannel" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="channel-description">Description (optional)</Label>
              <Input id="channel-description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Channel description" />
            </div>
            <Button type="submit" disabled={submitting || !name || !channel_id} className="w-full bg-torgovo-purple hover:bg-torgovo-purple/90">
              {submitting ? "Creating..." : "Create Channel"}
            </Button>
          </form>
        </div>

        <Separator />

        <h3 className="text-lg font-semibold mb-4">Active Channels</h3>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Channel Name</TableHead>
                <TableHead className="font-mono text-sm">Channel ID</TableHead>
                <TableHead>Description</TableHead>
                <TableHead className="text-right">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {channels.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-muted-foreground py-4">
                    No channels yet. Create your first channel below.
                  </TableCell>
                </TableRow>
              ) : (
                channels.map((ch) => (
                  <TableRow key={ch.id}>
                    <TableCell className="font-medium">{ch.name}</TableCell>
                    <TableCell className="font-mono text-xs">{ch.channel_id}</TableCell>
                    <TableCell>{ch.description || "—"}</TableCell>
                    <TableCell className="text-right">
                      <Badge variant="success">{ch.status || "active"}</Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
};

export default AdminChannels;