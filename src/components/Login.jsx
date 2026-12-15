import React, { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, Mail, X } from "lucide-react";
import { FactoryScene } from "./LoginScene.jsx";
import "../login.css";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DEMO_PASSWORD = "demo1234";
const DEMO_ACCOUNTS = [
  { role: "Administrator", email: "admin@supplyguard.demo" },
  { role: "Procurement manager", email: "manager@supplyguard.demo" },
];

/* Brand mark: hex shield with a live signal trace. */
export function BrandMark({ size = 24, className = "" }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M16 2.6 27.4 9.2v12.4L16 28.4 4.6 21.6V9.2L16 2.6Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M16 7.2 23.2 11.4v8L16 23.6 8.8 19.4v-8L16 7.2Z"
        stroke="currentColor"
        strokeOpacity="0.36"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <path
        d="M9.4 16.4h3.8l1.9-4.2 2.4 8.2 2.1-4h3"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* Media-query hook (SSR safe, cleans up its listener). */
function useMediaQuery(query, fallback = false) {
  const [matches, setMatches] = useState(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return fallback;
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return undefined;
    const mql = window.matchMedia(query);
    const onChange = (event) => setMatches(event.matches);
    setMatches(mql.matches);
    if (typeof mql.addEventListener === "function") {
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    }
    mql.addListener(onChange);
    return () => mql.removeListener(onChange);
  }, [query, fallback]);

  return matches;
}

/* Page visibility hook: lets the scene freeze its CSS + SMIL animation while
   the tab is hidden (saves battery / CPU, resumes exactly where it paused). */
function usePageVisible() {
  const [visible, setVisible] = useState(() => {
    if (typeof document === "undefined") return true;
    return document.visibilityState !== "hidden";
  });

  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    const onChange = () => setVisible(document.visibilityState !== "hidden");
    onChange();
    document.addEventListener("visibilitychange", onChange);
    window.addEventListener("pageshow", onChange);
    window.addEventListener("focus", onChange);
    return () => {
      document.removeEventListener("visibilitychange", onChange);
      window.removeEventListener("pageshow", onChange);
      window.removeEventListener("focus", onChange);
    };
  }, []);

  return visible;
}

function validateCredentials(email, password) {
  const errors = {};
  const trimmed = email.trim();
  if (!trimmed) errors.email = "Work email is required.";
  else if (!EMAIL_PATTERN.test(trimmed)) errors.email = "Enter a valid work email address.";
  if (!password) errors.password = "Password is required.";
  return errors;
}

export default function Login({ onLogin, busy = false, error = "", onClearError }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [localError, setLocalError] = useState("");
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const sceneRef = useRef(null);

  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const compact = useMediaQuery("(max-width: 720px)");
  const tablet = useMediaQuery("(max-width: 1260px)");
  const pageVisible = usePageVisible();
  const allowMotion = !reducedMotion;

  // Freeze SMIL timelines in the visible scene SVG(s) whenever the tab is
  // hidden; CSS animation is paused through the .sg-login--paused class.
  useEffect(() => {
    const root = sceneRef.current;
    if (!root) return undefined;
    const svgs = Array.from(root.querySelectorAll("svg.sg-scene"));
    for (const svg of svgs) {
      try {
        if (pageVisible) svg.unpauseAnimations?.();
        else svg.pauseAnimations?.();
      } catch {
        /* ignore browsers without SMIL timeline control */
      }
    }
    return undefined;
  }, [pageVisible, compact, allowMotion]);

  const clearServerError = useCallback(() => {
    if (error && onClearError) onClearError();
  }, [error, onClearError]);

  const handleEmailChange = (event) => {
    setEmail(event.target.value);
    if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
    if (localError) setLocalError("");
    clearServerError();
  };

  const handlePasswordChange = (event) => {
    setPassword(event.target.value);
    if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
    if (localError) setLocalError("");
    clearServerError();
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (busy) return;
    const nextErrors = validateCredentials(email, password);
    if (nextErrors.email || nextErrors.password) {
      setFieldErrors(nextErrors);
      setLocalError("");
      if (nextErrors.email) emailRef.current?.focus();
      else passwordRef.current?.focus();
      return;
    }
    setFieldErrors({});
    setLocalError("");
    // Delegates to the existing App#login -> POST /api/login flow.
    onLogin(email, password);
  };

  const fillDemo = (accountEmail) => {
    setEmail(accountEmail);
    setPassword(DEMO_PASSWORD);
    setFieldErrors({});
    setLocalError("");
    clearServerError();
  };

  const dismissErrors = () => {
    setLocalError("");
    setFieldErrors({});
    clearServerError();
  };

  const bannerError = localError || error;
  const year = new Date().getFullYear();

  return (
    <div
      className={`sg-login${allowMotion ? "" : " sg-login--static"}${pageVisible ? "" : " sg-login--paused"}`}
      data-paused={pageVisible ? undefined : "true"}
    >
      <div className="sg-login__scene" ref={sceneRef} aria-hidden="true">
        <FactoryScene motion={allowMotion} compact={compact} tablet={tablet} />
      </div>
      <div className="sg-login__scrim" aria-hidden="true" />
      <div className="sg-login__grain" aria-hidden="true" />

      <div className="sg-login__content">
        <header className="sg-top">
          <span className="sg-top__tag">
            <i aria-hidden="true" /> LIVE SUPPLIER NETWORK · 6 DOMAINS SYNCED
          </span>
          <span className="sg-top__secure">
            <Lock size={12} aria-hidden="true" /> SECURE ACCESS
          </span>
        </header>

        <main className="sg-stage">
          <section className="sg-intro" aria-label="SupplyGuard AI">
            <p className="sg-intro__eyebrow">
              <span className="sg-intro__line" aria-hidden="true" /> AUTOMOTIVE SUPPLIER INTELLIGENCE
            </p>
            <h1 className="sg-intro__title">
              Trust, engineered
              <br />
              into every <span>vehicle.</span>
            </h1>
            <p className="sg-intro__sub">From raw material to finished vehicle.</p>
          </section>

          <section className="sg-card" aria-labelledby="sg-login-title">
            <span className="sg-card__corner sg-card__corner--tl" aria-hidden="true" />
            <span className="sg-card__corner sg-card__corner--br" aria-hidden="true" />

            <header className="sg-card__head">
              <div className="sg-card__brand">
                <span className="sg-card__logo" aria-hidden="true">
                  <i className="sg-card__logoPing" />
                  <BrandMark size={25} />
                </span>
                <span className="sg-card__wordmark">
                  SUPPLYGUARD <em>AI</em>
                </span>
              </div>
              <p className="sg-card__tagline">Driving Trust Across the Automotive Supply Chain.</p>
            </header>

            <div className="sg-card__rule" aria-hidden="true" />

            <h2 id="sg-login-title" className="sg-card__title">
              Welcome back
            </h2>
            <p className="sg-card__sub">Sign in to your supplier intelligence workspace.</p>

            <form className="sg-form" onSubmit={handleSubmit} noValidate aria-busy={busy ? "true" : "false"}>
              <div className={`sg-field${fieldErrors.email ? " is-invalid" : ""}`}>
                <label htmlFor="login-email">Work email</label>
                <div className="sg-input">
                  <Mail size={16} aria-hidden="true" />
                  <input
                    ref={emailRef}
                    id="login-email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="username"
                    spellCheck="false"
                    autoCapitalize="none"
                    placeholder="you@company.com"
                    value={email}
                    onChange={handleEmailChange}
                    aria-invalid={fieldErrors.email ? "true" : "false"}
                    aria-describedby={fieldErrors.email ? "login-email-error" : undefined}
                  />
                </div>
                {fieldErrors.email && (
                  <p className="sg-field__error" id="login-email-error" role="alert">
                    <AlertCircle size={13} aria-hidden="true" /> {fieldErrors.email}
                  </p>
                )}
              </div>

              <div className={`sg-field${fieldErrors.password ? " is-invalid" : ""}`}>
                <div className="sg-field__labelrow">
                  <label htmlFor="login-password">Password</label>
                </div>
                <div className="sg-input">
                  <Lock size={16} aria-hidden="true" />
                  <input
                    ref={passwordRef}
                    id="login-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={handlePasswordChange}
                    aria-invalid={fieldErrors.password ? "true" : "false"}
                    aria-describedby={fieldErrors.password ? "login-password-error" : undefined}
                  />
                  <button
                    type="button"
                    className="sg-eye"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    title={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="sg-field__error" id="login-password-error" role="alert">
                    <AlertCircle size={13} aria-hidden="true" /> {fieldErrors.password}
                  </p>
                )}
              </div>

              {bannerError && (
                <div className="sg-alert" role="alert" aria-live="assertive">
                  <AlertCircle size={16} aria-hidden="true" />
                  <span>{bannerError}</span>
                  <button type="button" className="sg-alert__close" onClick={dismissErrors} aria-label="Dismiss sign-in error">
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              )}

              <button type="submit" className="sg-submit" disabled={busy}>
                {busy ? (
                  <>
                    <span className="sg-spinner" aria-hidden="true" />
                    <span>Authenticating…</span>
                  </>
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight size={18} aria-hidden="true" />
                  </>
                )}
              </button>
            </form>

            <div className="sg-demo">
              <div className="sg-demo__head">
                <span>Demo workspace</span>
                <code>password · {DEMO_PASSWORD}</code>
              </div>
              <div className="sg-demo__grid">
                {DEMO_ACCOUNTS.map((account) => (
                  <button
                    key={account.email}
                    type="button"
                    className="sg-demo__btn"
                    onClick={() => fillDemo(account.email)}
                    title={`Fill the form with ${account.email}`}
                  >
                    <strong>{account.role}</strong>
                    <small>{account.email}</small>
                  </button>
                ))}
              </div>
            </div>

            <p className="sg-card__legal">
              <Lock size={11} aria-hidden="true" /> Protected workspace · Role-based access
            </p>
          </section>
        </main>

        <footer className="sg-foot">
          <span>© {year} SupplyGuard AI</span>
          <span className="sg-foot__mid" aria-hidden="true">
            DRIVING TRUST ACROSS THE AUTOMOTIVE SUPPLY CHAIN
          </span>
          <span>Session protected</span>
        </footer>
      </div>
    </div>
  );
}
