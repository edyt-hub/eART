"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { getSupabase } from "../../lib/supabase";

// ---------------------------------------------------------------------------
// PASSWORD STRENGTH
// ---------------------------------------------------------------------------

const passwordRules = [
  { key: "length", label: "At least 8 characters", test: (p: string) => p.length >= 8 },
  { key: "lower", label: "A lowercase letter", test: (p: string) => /[a-z]/.test(p) },
  { key: "upper", label: "An uppercase letter", test: (p: string) => /[A-Z]/.test(p) },
  { key: "number", label: "A number", test: (p: string) => /[0-9]/.test(p) },
  { key: "symbol", label: "A symbol (e.g. ! ? # %)", test: (p: string) => /[^A-Za-z0-9]/.test(p) },
];

// 0 = empty, 1 = weak, 2 = fair, 3 = good, 4 = strong
function passwordStrength(password: string) {
  if (!password) return { score: 0, label: "", color: "bg-gray-300", text: "text-gray-500" };

  const passed = passwordRules.filter((r) => r.test(password)).length;
  let score = 1;
  if (passed >= 3) score = 2;
  if (passed >= 4 && password.length >= 8) score = 3;
  if (passed === 5 && password.length >= 10) score = 4;
  // Too short can never be better than weak.
  if (password.length < 8) score = 1;

  const levels = [
    { label: "", color: "bg-gray-300", text: "text-gray-500" },
    { label: "Weak", color: "bg-red-500", text: "text-red-500" },
    { label: "Fair", color: "bg-orange-500", text: "text-orange-500" },
    { label: "Good", color: "bg-yellow-500", text: "text-yellow-600" },
    { label: "Strong", color: "bg-green-500", text: "text-green-600" },
  ];

  return { score, ...levels[score] };
}

function EyeIcon({ open }: { open: boolean }) {
  return open ? (
    // Eye with a slash: password is visible, click to hide.
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  ) : (
    // Plain eye: password is hidden, click to show.
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// PAGE
// ---------------------------------------------------------------------------

export default function LoginPage() {
  const router = useRouter();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const strength = passwordStrength(password);

  // After any successful sign-in: finished profile -> home, otherwise onboarding.
  async function routeAfterAuth(userId: string) {
    const supabase = getSupabase();
    if (!supabase) return;

    const { data } = await supabase
      .from("profiles")
      .select("username, country")
      .eq("id", userId)
      .maybeSingle();

    router.replace(data?.username && data?.country ? "/" : "/onboarding");
  }

  // Already signed in (or just confirmed their email)? Skip the form.
  useEffect(() => {
    async function checkSession() {
      const supabase = getSupabase();
      if (!supabase) return;

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) routeAfterAuth(user.id);
    }

    checkSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");

    const supabase = getSupabase();
    if (!supabase) {
      setError("Supabase is not configured. Check your environment variables.");
      return;
    }

    if (!email.trim()) {
      setError("Please enter your email.");
      return;
    }

    if (mode === "signin") {
      // Sign-in stays lenient so people with older, shorter passwords can still get in.
      if (password.length < 6) {
        setError("Enter your email and your password.");
        return;
      }
    } else {
      // New accounts must have a reasonably strong password.
      if (password.length < 8) {
        setError("Your password must be at least 8 characters.");
        return;
      }
      if (strength.score < 2) {
        setError("That password is too weak. Add uppercase letters, numbers or symbols.");
        return;
      }
    }

    setBusy(true);

    try {
      if (mode === "signin") {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) throw signInError;
        if (data.user) await routeAfterAuth(data.user.id);
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: `${window.location.origin}/login` },
        });
        if (signUpError) throw signUpError;

        if (data.session) {
          // Email confirmation is off: they are signed in already.
          router.replace("/onboarding");
        } else {
          setMessage("Check your email and click the confirmation link, then sign in.");
          setMode("signin");
          setPassword("");
          setShowPassword(false);
        }
      }
    } catch (err: any) {
      setError(err?.message || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const input =
    "w-full border border-black/15 bg-white rounded-xl px-4 py-3 outline-none mt-2 text-black focus:border-[#d6a437]";

  return (
    <main className="min-h-screen bg-[#faf9f6] text-[#191919] flex items-center justify-center px-5 py-12">
      <div className="w-full max-w-md">
        <h1 className="text-4xl font-black tracking-tight text-center">
          e-ART<span className="text-[#d6a437]">.</span>
        </h1>
        <p className="text-center text-sm text-gray-500 mt-3">
          A world of visual expression
        </p>

        <form
          onSubmit={submit}
          className="bg-white border border-black/10 rounded-2xl p-6 md:p-8 mt-8 space-y-5"
        >
          <h2 className="text-xl font-semibold">
            {mode === "signin" ? "Welcome back." : "Create your account."}
          </h2>

          <label className="block text-sm font-medium">
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              className={input}
            />
          </label>

          <div>
            <label htmlFor="password" className="block text-sm font-medium">
              Password
            </label>

            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                className={`${input} pr-12`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute right-3 top-1/2 -translate-y-1/2 mt-1 p-1 text-gray-500 hover:text-[#b1842d] transition"
              >
                <EyeIcon open={showPassword} />
              </button>
            </div>

            {/* STRENGTH CHECK (new accounts only) */}

            {mode === "signup" && password.length > 0 && (
              <div className="mt-3">
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4].map((step) => (
                    <div
                      key={step}
                      className={`h-1.5 flex-1 rounded-full transition-colors ${
                        strength.score >= step ? strength.color : "bg-gray-200"
                      }`}
                    />
                  ))}
                </div>
                <p className={`text-xs mt-2 font-medium ${strength.text}`}>
                  Password strength: {strength.label}
                </p>

                <ul className="mt-2 space-y-1">
                  {passwordRules.map((rule) => {
                    const ok = rule.test(password);
                    return (
                      <li
                        key={rule.key}
                        className={`text-xs flex items-center gap-2 ${
                          ok ? "text-green-600" : "text-gray-500"
                        }`}
                      >
                        <span aria-hidden="true">{ok ? "✓" : "○"}</span>
                        {rule.label}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          {error && <p className="text-sm text-red-500">{error}</p>}
          {message && <p className="text-sm text-[#a17a29]">{message}</p>}

          <button
            type="submit"
            disabled={busy}
            className="w-full bg-[#d6a437] text-black rounded-full py-3 text-sm font-semibold hover:bg-[#e5bd55] transition disabled:opacity-50"
          >
            {busy ? "Please wait..." : mode === "signin" ? "Sign in" : "Create account"}
          </button>

          <p className="text-sm text-center text-gray-500">
            {mode === "signin" ? "New to e-ART?" : "Already have an account?"}{" "}
            <button
              type="button"
              onClick={() => {
                setMode(mode === "signin" ? "signup" : "signin");
                setError("");
                setMessage("");
                setShowPassword(false);
              }}
              className="text-[#b1842d] font-medium hover:underline"
            >
              {mode === "signin" ? "Create an account" : "Sign in"}
            </button>
          </p>
        </form>
      </div>
    </main>
  );
}