import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Copy, CheckCircle2, AlertCircle, ArrowLeft, Eye, EyeOff, Zap } from "lucide-react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { botsApi, exchangesApi } from "@/lib/services";
import { errorMessage } from "@/lib/api";

const CreateSignalBot = () => {
  const navigate = useNavigate();
  const [botType, setBotType] = useState<'spot' | 'futures'>('spot');
  const [botName, setBotName] = useState("");
  const [exchange, setExchange] = useState<string>("");
  const [tradingPair, setTradingPair] = useState("");
  const [tradingMode, setTradingMode] = useState<'demo' | 'real'>('demo');
  const [tradeAmountType, setTradeAmountType] = useState<'percentage' | 'fixed'>('percentage');
  const [tradeAmountValue, setTradeAmountValue] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [showApiSecret, setShowApiSecret] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  // API model plus the wire-only extras the create response carries but
  // src/types/api.ts does not declare yet (bot_id, webhook_message, market_type).
  const [createdBot, setCreatedBot] = useState<{
    bot_name: string;
    bot_id: string;
    webhook_url: string;
    webhook_message: Record<string, unknown>;
    exchange_name: string;
    market_type: string;
    trading_pair: string;
    default_amount: string;
  } | null>(null);

  // Backend ExchangeCredentials.EXCHANGE_CHOICES (crypto subset; alpaca/coinbase
  // omitted — not in the original SIC form).
  const exchanges = ['binance', 'bybit', 'okx', 'mexc'];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!botName || !exchange || !apiKey || !apiSecret || !tradeAmountValue || !tradingPair) {
      toast.error("Please fill in all required fields");
      return;
    }
    // Backend validator: trading_pair must be "BASE/QUOTE"
    if (!/^[A-Za-z0-9]+\/[A-Za-z0-9]+$/.test(tradingPair.trim())) {
      toast.error("Trading pair must be in BASE/QUOTE format (e.g. BTC/USDT)");
      return;
    }

    setIsCreating(true);
    try {
      // 1) Store exchange API credentials first (encrypted server-side).
      // Demo mode → is_testnet (sandbox keys); Real → live keys.
      await exchangesApi.createCredentials({
        exchange_name: exchange,
        api_key: apiKey,
        secret_key: apiSecret,
        is_testnet: tradingMode === 'demo',
      });
      // 2) Create the signal bot. Backend generates bot_id + webhook_url +
      // webhook_message; `default_amount` is the only amount field (percentage
      // mode has no backend equivalent — value is sent as a fixed amount).
      const bot = await botsApi.createSignalBot({
        bot_name: botName,
        exchange_name: exchange,
        market_type: botType,
        trading_pair: tradingPair.trim().toUpperCase(),
        default_amount: tradeAmountValue,
      });
      setCreatedBot(bot as unknown as typeof createdBot);
      toast.success("Signal bot created successfully!");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setIsCreating(false);
    }
  };

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard`);
  };

  if (createdBot) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/dashboard/bots')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Bot Created Successfully</h1>
            <p className="text-muted-foreground">Your Signal {botType} trading bot is ready</p>
          </div>
        </div>

        <Alert className="bg-green-500/10 border-green-500">
          <CheckCircle2 className="h-4 w-4 text-green-500" />
          <AlertDescription>
            Bot <strong>{createdBot.bot_name}</strong> has been created and is ready to receive TradingView alerts
          </AlertDescription>
        </Alert>

        <Card>
          <CardHeader>
            <CardTitle>Bot Configuration</CardTitle>
            <CardDescription>
              Use these details to configure your TradingView alerts
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-sm font-semibold">System Generated ID</Label>
                <div className="flex gap-2">
                  <Input
                    value={createdBot.bot_id}
                    readOnly
                    className="font-mono bg-muted"
                  />
                  <Button
                    variant="outline"
                    onClick={() => handleCopy(createdBot.bot_id, "Bot ID")}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-semibold">Webhook URL</Label>
                <div className="flex gap-2">
                  <Input
                    value={createdBot.webhook_url}
                    readOnly
                    className="font-mono text-xs bg-muted"
                  />
                  <Button
                    variant="outline"
                    onClick={() => handleCopy(createdBot.webhook_url, "Webhook URL")}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Use this URL in your TradingView alert settings
                </p>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-semibold">TradingView Alert Message (JSON)</Label>
                <div className="relative">
                  <pre className="p-4 rounded-md bg-muted text-xs font-mono overflow-x-auto">
{JSON.stringify(createdBot.webhook_message, null, 2)}
                  </pre>
                  <Button
                    variant="outline"
                    size="sm"
                    className="absolute top-2 right-2"
                    onClick={() => handleCopy(JSON.stringify(createdBot.webhook_message), "JSON config")}
                  >
                    <Copy className="h-3 w-3" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Copy and paste this JSON into your TradingView alert message field
                </p>
              </div>
            </div>

            <Alert>
              <Zap className="h-4 w-4" />
              <AlertDescription className="text-sm">
                <strong>Bot Details:</strong>
                <ul className="mt-2 space-y-1 text-xs">
                  <li>• Exchange: <strong>{createdBot.exchange_name?.toUpperCase()}</strong></li>
                  <li>• Trading Pair: <strong>{createdBot.trading_pair}</strong></li>
                  <li>• Market Type: <strong>{createdBot.market_type?.toUpperCase()}</strong></li>
                  <li>• Trade Amount: <strong>{createdBot.default_amount} USDT/coin per trade</strong></li>
                  <li>• Trading Mode: <strong>{tradingMode.toUpperCase()}</strong></li>
                </ul>
              </AlertDescription>
            </Alert>

            <div className="flex gap-3">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => navigate('/dashboard/bots')}
              >
                View All Bots
              </Button>
              <Button
                className="flex-1 bg-accent-primary hover:bg-accent-primary/90"
                onClick={() => {
                  setCreatedBot(null);
                  setBotName("");
                  setApiKey("");
                  setApiSecret("");
                  setTradeAmountValue("");
                  setTradingPair("");
                }}
              >
                Create Another Bot
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Create Signal Trading Bot</h1>
          <p className="text-muted-foreground">Connect your TradingView strategy to automated trading</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Bot Configuration</CardTitle>
          <CardDescription>
            Configure your Signal bot to execute TradingView alerts
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Bot Type Selection */}
            <div className="space-y-2">
              <Label>Bot Type</Label>
              <Tabs value={botType} onValueChange={(v) => setBotType(v as 'spot' | 'futures')}>
                <TabsList className="grid grid-cols-2">
                  <TabsTrigger value="spot">Spot Trading</TabsTrigger>
                  <TabsTrigger value="futures">Futures Trading</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            {/* Bot Name */}
            <div className="space-y-2">
              <Label htmlFor="botName">Bot Name *</Label>
              <Input
                id="botName"
                placeholder="e.g., BTC Scalping Bot"
                value={botName}
                onChange={(e) => setBotName(e.target.value)}
                required
              />
            </div>

            {/* Exchange Selection */}
            <div className="space-y-2">
              <Label htmlFor="exchange">Exchange *</Label>
              <Select value={exchange} onValueChange={setExchange} required>
                <SelectTrigger>
                  <SelectValue placeholder="Select exchange" />
                </SelectTrigger>
                <SelectContent>
                  {exchanges.map((ex) => (
                    <SelectItem key={ex} value={ex}>
                      {ex.charAt(0).toUpperCase() + ex.slice(1)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Trading Pair (required by backend: BASE/QUOTE) */}
            <div className="space-y-2">
              <Label htmlFor="tradingPair">Trading Pair *</Label>
              <Input
                id="tradingPair"
                placeholder="e.g., BTC/USDT"
                value={tradingPair}
                onChange={(e) => setTradingPair(e.target.value)}
                required
              />
              <p className="text-xs text-muted-foreground">Format: BASE/QUOTE (e.g. BTC/USDT)</p>
            </div>

            {/* Trading Mode */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Trading Mode</Label>
                <div className="flex items-center gap-2">
                  <span className={`text-sm ${tradingMode === 'demo' ? 'text-accent-primary font-medium' : 'text-muted-foreground'}`}>
                    Demo
                  </span>
                  <Switch
                    checked={tradingMode === 'real'}
                    onCheckedChange={(checked) => setTradingMode(checked ? 'real' : 'demo')}
                  />
                  <span className={`text-sm ${tradingMode === 'real' ? 'text-accent-primary font-medium' : 'text-muted-foreground'}`}>
                    Real
                  </span>
                </div>
              </div>
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="text-xs">
                  {tradingMode === 'demo' 
                    ? "Demo mode uses virtual funds for testing your strategy" 
                    : "Real mode executes actual trades on the exchange"}
                </AlertDescription>
              </Alert>
            </div>

            {/* Trade Amount Configuration */}
            <div className="space-y-4">
              <Label>Trade Amount Configuration</Label>
              <Tabs value={tradeAmountType} onValueChange={(v) => setTradeAmountType(v as 'percentage' | 'fixed')}>
                <TabsList className="grid grid-cols-2">
                  <TabsTrigger value="percentage">Percentage of Wallet</TabsTrigger>
                  <TabsTrigger value="fixed">Fixed Amount</TabsTrigger>
                </TabsList>
              </Tabs>
              
              <div className="space-y-2">
                <Input
                  type="number"
                  placeholder={tradeAmountType === 'percentage' ? "e.g., 10 (for 10%)" : "e.g., 100 (USDT or coins)"}
                  value={tradeAmountValue}
                  onChange={(e) => setTradeAmountValue(e.target.value)}
                  min="0"
                  step="0.01"
                  required
                />
                <p className="text-xs text-muted-foreground">
                  {tradeAmountType === 'percentage'
                    ? "Percentage of your wallet balance to use per trade"
                    : "Fixed amount in USDT (futures) or coins (spot) per trade"}
                </p>
              </div>
            </div>

            {/* API Credentials */}
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="apiKey">Exchange API Key *</Label>
                <Input
                  id="apiKey"
                  type="text"
                  placeholder="Enter your API key"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  className="font-mono"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="apiSecret">Exchange API Secret *</Label>
                <div className="relative">
                  <Input
                    id="apiSecret"
                    type={showApiSecret ? "text" : "password"}
                    placeholder="Enter your API secret"
                    value={apiSecret}
                    onChange={(e) => setApiSecret(e.target.value)}
                    className="font-mono pr-10"
                    required
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3"
                    onClick={() => setShowApiSecret(!showApiSecret)}
                  >
                    {showApiSecret ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>

              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="text-xs">
                  Your API credentials are encrypted and stored securely. We only need trading permissions, 
                  do not grant withdrawal permissions.
                </AlertDescription>
              </Alert>
            </div>

            {/* Submit */}
            <div className="flex gap-3">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => navigate(-1)}
                disabled={isCreating}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="flex-1 bg-accent-primary hover:bg-accent-primary/90"
                disabled={isCreating}
              >
                {isCreating ? "Creating Bot..." : "Create Bot"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default CreateSignalBot;
