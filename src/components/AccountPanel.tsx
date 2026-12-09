import { useState } from "react";
import { useAccount } from "../lib/account";
import { Button } from "./ui";

export function AccountPanel() {
  const account = useAccount();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [mode, setMode] = useState<"login" | "signup" | "recover">("login");

  if (!account.ready) return <p className="text-sm text-muted">Checking this device…</p>;

  if (account.user && account.recoveryCode) {
    return (
      <div className="space-y-3">
        <p className="text-sm">
          Signed in as <span className="font-bold">{account.email}</span>
        </p>
        <p className="rounded-2xl border border-dashed border-persimmon bg-seal px-3 py-3 text-sm leading-relaxed">
          Write down this recovery code. There is no email reset. <span className="ko-display text-2xl font-bold">{account.recoveryCode}</span>
        </p>
        <Button className="w-full" onClick={account.dismissRecovery}>
          I wrote it down
        </Button>
      </div>
    );
  }

  if (account.user) {
    return (
      <div className="space-y-3">
        <p className="text-sm">
          Signed in as <span className="font-bold">{account.email}</span>
        </p>
        <p className="text-sm text-muted">{account.syncLabel}</p>
        <Button variant="quiet" className="w-full" onClick={() => account.signOut()}>
          Log out
        </Button>
        {account.notice ? <Notice text={account.notice} /> : null}
      </div>
    );
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (mode === "signup") void account.signUp(email, password);
        else if (mode === "recover") void account.recover(email, code, password);
        else void account.signIn(email, password);
      }}
    >
      <p className="text-sm leading-relaxed text-muted">
        Optional. Without an account, progress stays on this device. With one, the phone and the laptop share the same deck. No extra Netlify setup.
      </p>
      <label className="block text-sm font-bold">
        Email
        <input
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="mt-1 w-full rounded-2xl border border-line bg-paper px-3 py-3 font-normal"
        />
      </label>
      {mode === "recover" ? (
        <label className="block text-sm font-bold">
          Recovery code
          <input
            required
            value={code}
            autoComplete="off"
            onChange={(event) => setCode(event.target.value)}
            className="ko-display mt-1 w-full rounded-2xl border border-line bg-paper px-3 py-3 font-normal tracking-widest"
          />
        </label>
      ) : null}
      <label className="block text-sm font-bold">
        {mode === "recover" ? "New password" : "Password"}
        <input
          type="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          required
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="mt-1 w-full rounded-2xl border border-line bg-paper px-3 py-3 font-normal"
        />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <Button type="submit">{mode === "signup" ? "Create account" : mode === "recover" ? "Set password" : "Log in"}</Button>
        <Button type="button" variant="quiet" onClick={() => setMode((current) => (current === "login" ? "signup" : "login"))}>
          {mode === "signup" ? "I have an account" : "Create account"}
        </Button>
      </div>
      <button type="button" className="text-sm font-bold text-brand" onClick={() => setMode("recover")}>
        I have a recovery code
      </button>
      {account.notice ? <Notice text={account.notice} /> : null}
    </form>
  );
}

function Notice({ text }: { text: string }) {
  return (
    <p role="alert" className="text-sm leading-relaxed text-danger">
      {text}
    </p>
  );
}
