import { useState } from "react";

export function SettingsView({
  hnUsername,
  pollIntervalMinutes,
  onSave,
  onReset,
  onPollNow,
}: {
  hnUsername: string;
  pollIntervalMinutes: number;
  onSave: (s: { hnUsername?: string; pollIntervalMinutes?: number }) => void;
  onReset: () => void;
  onPollNow: () => void;
}) {
  const [username, setUsername] = useState(hnUsername);
  const [interval, setInterval] = useState(String(pollIntervalMinutes));
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="p-4 flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <label className="text-sm font-medium">Hacker News username</label>
        <input
          className="input input-bordered input-sm"
          value={username}
          placeholder="e.g. pg"
          onChange={(e) => setUsername(e.target.value)}
          onBlur={() => onSave({ hnUsername: username.trim() })}
        />
        <span className="text-xs opacity-60">
          Used to identify you. The public HN API needs no key.
        </span>
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-sm font-medium">Poll interval (minutes)</label>
        <input
          type="number"
          min={1}
          className="input input-bordered input-sm"
          value={interval}
          onChange={(e) => setInterval(e.target.value)}
          onBlur={() => {
            const n = Math.max(1, Math.round(Number(interval) || 1));
            setInterval(String(n));
            onSave({ pollIntervalMinutes: n });
          }}
        />
        <button type="button" className="btn btn-sm mt-1" onClick={onPollNow}>
          Check for updates now
        </button>
      </div>

      <div className="divider my-0" />

      <div className="flex flex-col gap-1">
        <label className="text-sm font-medium text-error">Danger zone</label>
        {confirming ? (
          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-error btn-sm"
              onClick={() => {
                onReset();
                setConfirming(false);
              }}
            >
              Confirm reset
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setConfirming(false)}
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="btn btn-outline btn-error btn-sm"
            onClick={() => setConfirming(true)}
          >
            Reset local database
          </button>
        )}
        <span className="text-xs opacity-60">
          Deletes all follows and updates stored on this device.
        </span>
      </div>
    </div>
  );
}
