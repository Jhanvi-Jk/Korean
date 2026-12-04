import { useState } from "react";
import { useAccount } from "../lib/account";
import { Button } from "./ui";

export function AccountPanel() {
  const account = useAccount();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"login" | "signup">("login");

  if (!account.ready) {
    return <p className="text-sm text-muted">Checking this device…</p>;
  }

  if (account.inviteToken) {
    return (
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void account.finishInvite(password);
        }}
      >
        <p className="text-sm">Choose a password to open the invited account.</p>
        <PasswordField value={password} onChange={setPassword} />
        <Button className="w-full" type="submit">
          Create the account
        </Button>
        {account.notice ? <p className="text-sm text-gold">{account.notice}</p> : null}
      </form>
    );
  }

  if (account.needsNewPassword && account.user) {
    return (
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void account.setPassword(password);
        }}
      >
        <p className="text-sm">Choose a new password for {account.email}.</p>
        <PasswordField value={password} onChange={setPassword} />
        <Button className="w-full" type="submit">
          Save password
        </Button>
        {account.notice ? <p className="text-sm text-gold">{account.notice}</p> : null}
      </form>
    );
  }

  if (account.user) {
    return (
      <div className="space-y-3">
        <p className="text-sm">
          Signed in as <span className="font-bold">{account.email || "your account"}</span>
        </p>
        <p className="text-sm text-muted">{account.syncLabel}</p>
        <Button variant="quiet" className="w-full" onClick={() => void account.signOut()}>
          Log out
        </Button>
        {account.notice ? <p className="text-sm text-gold">{account.notice}</p> : null}
      </div>
    );
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (mode === "signup") void account.signUp(email, password);
        else void account.signIn(email, password);
      }}
    >
      <p className="text-sm leading-relaxed text-muted">
        Optional. Without an account, progress stays on this device. With one, the phone and the laptop share the same deck.
      </p>
      <label className="block text-sm font-bold">
        Email
        <input
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="mt-1 w-full rounded-2xl border border-line bg-paper-2 px-3 py-3 font-normal"
        />
      </label>
      <label className="block text-sm font-bold">
        Password
        <PasswordField value={password} onChange={setPassword} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <Button type="submit">{mode === "signup" ? "Create account" : "Log in"}</Button>
        <Button
          type="button"
          variant="quiet"
          onClick={() => setMode((current) => (current === "login" ? "signup" : "login"))}
          disabled={mode === "login" && account.disableSignup}
        >
          {mode === "signup" ? "I have an account" : "Create account"}
        </Button>
      </div>
      <button type="button" className="text-sm font-bold text-pine" onClick={() => void account.sendReset(email)}>
        Email a reset link
      </button>
      {account.oauth.length > 0 ? (
        <div className="space-y-2">
          {account.oauth.map((provider) => (
            <Button key={provider} type="button" variant="quiet" className="w-full" onClick={() => account.startOauth(provider)}>
              Continue with {provider}
            </Button>
          ))}
        </div>
      ) : null}
      {account.notice ? <p className="text-sm leading-relaxed text-gold">{account.notice}</p> : null}
    </form>
  );
}

function PasswordField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <input
      type="password"
      autoComplete="current-password"
      required
      minLength={6}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="mt-1 w-full rounded-2xl border border-line bg-paper-2 px-3 py-3 font-normal"
    />
  );
}
