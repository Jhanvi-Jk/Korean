import { useAccount } from "../lib/account";

export function AccountPanel() {
  const account = useAccount();
  if (!account.ready) return <p className="text-sm text-muted">Checking this device…</p>;
  if (!account.user) {
    return (
      <p className="text-sm leading-relaxed text-muted">
        Progress stays on this device until you open the private app while signed in. Then the phone and the laptop share the same deck. You can still export or import a progress file from the old site.
      </p>
    );
  }
  return (
    <div className="space-y-2">
      <p className="text-sm">
        Signed in as <span className="font-bold">{account.email}</span>
      </p>
      <p className="text-sm text-muted">{account.syncLabel}</p>
    </div>
  );
}
