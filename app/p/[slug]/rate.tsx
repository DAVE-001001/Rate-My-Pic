"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function RatePhoto({
  photoId,
  ownerId,
  signedIn,
}: {
  photoId: string;
  ownerId: string;
  signedIn: boolean;
}) {
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function vote() {
    if (!score || busy) return;

    setBusy(true);
    setMessage("");

    try {
      const response = await fetch("/api/ratings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photoId, score }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Could not submit rating.");
      }

      setMessage("Your rating has been submitted!");
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not submit rating."
      );
    } finally {
      setBusy(false);
    }
  }

  if (!signedIn) {
    return (
      <div>
        <p className="muted" style={{ textAlign: "center" }}>
          Sign in to rate this picture.
        </p>
        <Link className="btn btn-primary full" href="/login">
          Log in to rate
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h3 style={{ textAlign: "center" }}>
        How would you rate this picture?
      </h3>

      <div className="rategrid" style={{ margin: "16px 0" }}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((number) => (
          <button
            key={number}
            type="button"
            className={`rate ${score === number ? "selected" : ""}`}
            onClick={() => setScore(number)}
            disabled={busy}
          >
            {number}
          </button>
        ))}
      </div>

      <button
        className="btn btn-primary full"
        disabled={!score || busy}
        onClick={vote}
      >
        {busy ? "Submitting…" : "Submit rating"}
      </button>

      {message && <div className="notice">{message}</div>}
    </div>
  );
}
