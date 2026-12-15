import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Navigate, useLocation } from "react-router-dom";
import { AuthLayout } from "../layouts/AuthLayout.jsx";
import { useAuth } from "../hooks/useAuth.js";

export function LoginPage() {
    const { status, signIn } = useAuth();
    const location = useLocation();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [remember, setRemember] = useState(false);
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    if (status === "authenticated") {
        return <Navigate to={location.state?.from?.pathname || "/"} replace />;
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");
        setSubmitting(true);
        try {
            await signIn({ email: email.trim(), password, remember });
        } catch (loginError) {
            const fieldError =
                loginError.errors?.email?.[0] ||
                loginError.errors?.password?.[0];
            setError(
                fieldError ||
                    loginError.message ||
                    "We couldn’t sign you in. Check your details and try again.",
            );
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <AuthLayout>
            <div className="mb-8 text-center">
                {/* <p className="font-display text-[26px] leading-none text-ink">Allyria</p> */}
                <h1 className="mt-6 font-display text-[32px] leading-tight tracking-[-0.02em] text-ink">
                    Welcome back
                </h1>
                <p className="mt-2 text-sm leading-6 text-muted">
                    Sign in to your library
                </p>
            </div>
            <form className="space-y-5" onSubmit={handleSubmit}>
                {error && (
                    <p
                        role="alert"
                        aria-live="polite"
                        className="rounded-lg border border-[#ead1d1] bg-[#fbf1ef] px-3 py-2.5 text-sm leading-5 text-[#994b50]"
                    >
                        {error}
                    </p>
                )}
                <label className="block">
                    <span className="mb-2 block text-sm font-medium text-ink">
                        Email
                    </span>
                    <input
                        autoCapitalize="none"
                        autoComplete="email"
                        className="h-12 w-full rounded-lg border border-line bg-paper px-4 text-sm text-ink outline-none transition placeholder:text-[#9a968d] focus:border-brown focus:ring-3 focus:ring-[#76604d]/10"
                        inputMode="email"
                        onChange={(event) => setEmail(event.target.value)}
                        placeholder="you@example.com"
                        required
                        type="email"
                        value={email}
                    />
                </label>
                <label className="block">
                    <span className="mb-2 block text-sm font-medium text-ink">
                        Password
                    </span>
                    <input
                        autoComplete="current-password"
                        className="h-12 w-full rounded-lg border border-line bg-paper px-4 text-sm text-ink outline-none transition placeholder:text-[#9a968d] focus:border-brown focus:ring-3 focus:ring-[#76604d]/10"
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder="Enter your password"
                        required
                        type="password"
                        value={password}
                    />
                </label>
                <label className="flex min-h-8 cursor-pointer items-center gap-2.5 text-sm text-muted">
                    <input
                        checked={remember}
                        className="h-4 w-4 accent-[#76604d]"
                        onChange={(event) => setRemember(event.target.checked)}
                        type="checkbox"
                    />
                    <span>Remember me</span>
                </label>
                <button
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-ink text-sm font-semibold text-paper transition hover:bg-[#454347] disabled:cursor-wait disabled:opacity-65"
                    disabled={submitting}
                    type="submit"
                >
                    {submitting ? "Signing in…" : "Sign in"}
                    {!submitting && <ArrowRight size={16} />}
                </button>
            </form>
        </AuthLayout>
    );
}
