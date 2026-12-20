import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Mail, CheckCircle, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { authApi } from "@/lib/services";
import { errorMessage } from "@/lib/api";
import { toast } from "sonner";

const VerifyEmail = () => {
  const [params] = useSearchParams();
  const token = params.get("token");
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const r = await authApi.verifyEmail();
      toast.success(r.message || "Verification email sent! Check your inbox.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmEmail = async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      await authApi.verifyEmailConfirm(token);
      setVerified(true);
      toast.success("Email verified successfully!");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    if (token) {
      handleConfirmEmail();
    }
  }, [token]);

  const verifiedContent = (
    <div className="text-center space-y-4">
      <div className="flex items-center justify-center">
        <CheckCircle className="h-12 w-12 text-green-500" />
      </div>
      <h2 className="text-2xl font-bold tracking-tight">Email Verified</h2>
      <p className="text-muted-foreground text-sm">
        Your email has been verified successfully. You can now sign in.
      </p>
      <Button
        className="w-full bg-accent-primary hover:bg-accent-primary/90"
        onClick={() => navigate("/auth/login")}
      >
        Sign In
      </Button>
    </div>
  );

  const unverifiedContent = (
    <>
      <div className="text-center space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">Verify Email</h1>
        <p className="text-muted-foreground text-sm">
          {token
            ? "Confirm your email address to complete registration."
            : "Enter your email and we'll send you a verification link."}
        </p>
      </div>
      {error && (
        <div className="p-3 rounded-md bg-red-50/10 border border-red-50/20 text-red-500 text-sm">
          {error}
        </div>
      )}
      {token ? (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            A verification link has been sent to your email. Click below to confirm.
          </p>
          <Button
            className="w-full bg-accent-primary hover:bg-accent-primary/90"
            onClick={handleConfirmEmail}
            disabled={loading}
          >
            {loading ? "Verifying..." : "Confirm Email Address"}
          </Button>
        </div>
      ) : (
        <form onSubmit={handleVerifyEmail} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                className="pl-10"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>
          </div>
          <Button
            type="submit"
            className="w-full bg-torgovo-purple hover:bg-torgovo-purple/90"
            disabled={loading}
          >
            {loading ? "Sending..." : "Send Verification Email"}
          </Button>
        </form>
      )}
      <p className="text-center text-sm mt-4">
        <span className="text-muted-foreground">Already verified? </span>
        <Link to="/auth/login" className="text-torgovo-purple hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-background/80 p-4">
      <div className="w-full max-w-md p-6 md:p-8 space-y-6 bg-card/30 backdrop-blur-xl rounded-xl border border-border/50 shadow-xl">
        {verified ? verifiedContent : unverifiedContent}
      </div>
    </div>
  );
};

export default VerifyEmail;