import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Phone, CheckCircle, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { authApi } from "@/lib/services";
import { errorMessage } from "@/lib/api";
import { toast } from "sonner";

const VerifyPhone = () => {
  const [params] = useSearchParams();
  const token = params.get("token");
  const navigate = useNavigate();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"request" | "confirm" | "verified">("request");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await authApi.verifyPhone(phone);
      setStep("confirm");
      toast.success("Verification code sent to your phone.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await authApi.verifyPhoneConfirm(code, phone);
      setStep("verified");
      toast.success("Phone verified successfully!");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-background/80 p-4">
      <div className="w-full max-w-md p-6 md:p-8 space-y-6 bg-card/30 backdrop-blur-xl rounded-xl border border-border/50 shadow-xl">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold tracking-tight">Verify Phone</h1>
          <p className="text-muted-foreground text-sm">
            {step === "request"
              ? "Enter your phone number and we'll send you a verification code."
              : step === "confirm"
              ? "Enter the verification code sent to your phone."
              : "Your phone number has been verified successfully."}
          </p>
        </div>
        {error && (
          <div className="p-3 rounded-md bg-destructive/10 border border-destructive/20 text-destructive-foreground text-sm">
            {error}
          </div>
        )}
        {step === "request" ? (
          <form onSubmit={handleRequestCode} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="phone">Phone Number</Label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="phone"
                  type="tel"
                  className="pl-10"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 (555) 123-4567"
                  required
                />
              </div>
            </div>
            <Button
              type="submit"
              className="w-full bg-accent-primary hover:bg-accent-primary/90"
              disabled={loading}
            >
              {loading ? "Sending..." : "Send Verification Code"}
            </Button>
          </form>
        ) : step === "confirm" ? (
          <form onSubmit={handleConfirmCode} className="space-y-4">
<div className="space-y-2">
              <Label htmlFor="code">Verification Code</Label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="code"
                  type="text"
                  className="pl-10"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="123456"
                  maxLength={6}
                  required
                />
              </div>
            </div>
            <Button
              type="submit"
              className="w-full bg-accent-primary hover:bg-accent-primary/90"
              disabled={loading}
            >
              {loading ? "Verifying..." : "Verify Code"}
            </Button>
          </form>
        ) : (
          <div className="text-center space-y-4">
            <div className="flex items-center justify-center">
              <CheckCircle className="h-12 w-12 text-green-500" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight">Phone Verified</h2>
            <p className="text-muted-foreground text-sm">
              Your phone number has been verified successfully.
            </p>
            <Button
              className="w-full bg-accent-primary hover:bg-accent-primary/90"
              onClick={() => navigate("/auth/login")}
            >
              Sign In
            </Button>
          </div>
        )}
        <p className="text-center text-sm mt-4">
          <span className="text-muted-foreground">Already verified? </span>
          <Link to="/auth/login" className="font-medium text-accent-primary-foreground hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
};

export default VerifyPhone;