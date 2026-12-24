
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Competition = {
  id: string;
  slug: string;
  creator_id: string;
  opponent_id: string;
  status: string;
  starts_at: string | null;
  ends_at: string | null;
  winner_id: string | null;
};

type Entry = {
  user_id: string;
  photo: {
    id: string;
    image_url: string;
    caption: string | null;
  } | null;
  profile: {
    display_name: string | null;
    username: string | null;
  } | null;
};

type Photo = {
  id: string;
  image_url: string;
  caption: string | null;
};

export default function CompetitionClient({
  competition,
  entries,
  results,
  currentUserId,
  myPhotos,
}: {
  competition: Competition;
  entries: Entry[];
  results: any;
  currentUserId: string | null;
  myPhotos: Photo[];
}) {
  const router = useRouter();
  const supabase = createClient();

  const [selectedPhoto, setSelectedPhoto] = useState(myPhotos[0]?.id || "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(0);

  const resultObject = Array.isArray(results) ? results[0] : results;

  const resultEntries = Array.isArray(resultObject?.entries)
    ? resultObject.entries
    : [];

  function resultFor(userId: string) {
    return resultEntries.find(
      (entry: any) =>
        entry.user_id === userId ||
        entry.entry_user_id === userId ||
        entry.participant_id === userId
    );
  }

  function averageFor(userId: string) {
    const result = resultFor(userId);
    return Number(
      result?.average_score ??
      result?.average ??
      result?.avg_score ??
      0
    );
  }

  function countFor(userId: string) {
    const result = resultFor(userId);
    return Number(
      result?.rating_count ??
      result?.votes_count ??
      result?.total_ratings ??
      result?.count ??
      0
    );
  }

  const deadline = competition.ends_at
    ? new Date(competition.ends_at).getTime()
    : 0;

  useEffect(() => {
    if (!deadline || competition.status !== "active") return;

    const update = () => {
      const remaining = Math.max(
        0,
        Math.floor((deadline - Date.now()) / 1000)
      );
      setSecondsLeft(remaining);

      if (remaining === 0) {
        router.refresh();
      }
    };

    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [deadline, competition.status, router]);

  const countdown = useMemo(() => {
    const hours = Math.floor(secondsLeft / 3600);
    const minutes = Math.floor((secondsLeft % 3600) / 60);
    const seconds = secondsLeft % 60;

    return [hours, minutes, seconds]
      .map((value) => String(value).padStart(2, "0"))
      .join(":");
  }, [secondsLeft]);

  async function acceptInvitation() {
    if (!selectedPhoto) {
      setMessage("Choose one of your photos first.");
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      const { error } = await supabase.rpc("accept_competition", {
        p_slug: competition.slug,
        p_photo_id: selectedPhoto,
      });

      if (error) throw error;

      setMessage("Competition accepted! The 24-hour voting period has started.");
      router.refresh();
    } catch (error: any) {
      setMessage(error?.message || "Could not accept this invitation.");
    } finally {
      setBusy(false);
    }
  }

  async function submitVote(entryUserId: string, score: number) {
    if (!currentUserId) {
      setMessage("Please log in to vote.");
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      const { error } = await supabase.rpc("submit_competition_rating", {
        p_slug: competition.slug,
        p_entry_user_id: entryUserId,
        p_score: score,
      });

      if (error) throw error;

      setMessage(`Your score of ${score}/10 has been submitted.`);
      router.refresh();
    } catch (error: any) {
      setMessage(error?.message || "Could not submit your vote.");
    } finally {
      setBusy(false);
    }
  }

  async function shareCompetition() {
    const url = window.location.href;
    const completed = competition.status === "completed" ||
      competition.status === "draw";

    const winner = entries.find(
      (entry) => entry.user_id === competition.winner_id
    );

    const announcement =
      competition.status === "draw"
        ? "Our Rate My Pic competition ended in a draw!"
        : completed
          ? `${winner?.profile?.display_name || "The winner"} won our Rate My Pic competition!`
          : "Vote in our Rate My Pic photo competition!";

    try {
      if (navigator.share) {
        await navigator.share({
          title: "Rate My Pic Competition",
          text: announcement,
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
        setMessage("Competition link copied.");
      }
    } catch {
      // Sharing was cancelled or unavailable.
    }
  }

  const isPendingOpponent =
    competition.status === "pending" &&
    currentUserId === competition.opponent_id;

  const isParticipant = entries.some(
    (entry) => entry.user_id === currentUserId
  );

  const completed =
    competition.status === "completed" ||
    competition.status === "draw";

  const winner = entries.find(
    (entry) => entry.user_id === competition.winner_id
  );

  return (
    <section className="section">
      <span className="eyebrow">1 VS 1 PHOTO CHALLENGE</span>

      <h1>Photo competition</h1>

      <p className="muted">
        Two photos. One competition. Let the community decide.
      </p>

      <div className="card" style={{ marginTop: 20 }}>
        <p className="muted">Competition status</p>
        <div className="score" style={{ fontSize: 25 }}>
          {competition.status.toUpperCase()}
        </div>

        {competition.status === "active" && (
          <>
            <p className="muted">Voting time remaining</p>
            <div className="score" style={{ fontSize: 34 }}>
              {countdown}
            </div>
          </>
        )}

        {competition.status === "pending" && (
          <p className="muted">
            Waiting for the invited member to accept and upload their photo.
          </p>
        )}

        {completed && (
          <div style={{ marginTop: 12 }}>
            <h2>
              {competition.status === "draw"
                ? "It's a DRAW!"
                : `${winner?.profile?.display_name || "The winner"} wins!`}
            </h2>
            <p className="muted">
              {competition.status === "draw"
                ? "Both participants finished with equal average scores."
                : "Congratulations to the winner!"}
            </p>
          </div>
        )}

        <button
          className="btn btn-primary"
          style={{ marginTop: 12 }}
          onClick={shareCompetition}
        >
          ↗ Share competition
        </button>
      </div>

      {isPendingOpponent && (
        <div className="card" style={{ marginTop: 20 }}>
          <h2 className="section-title">Accept your invitation</h2>
          <p className="muted">
            Choose one of your uploaded photos. Your acceptance starts the
            24-hour voting period.
          </p>

          {myPhotos.length === 0 ? (
            <p className="notice">
              Upload a photo on your dashboard before accepting.
            </p>
          ) : (
            <>
              <label className="field">
                Choose your competition photo
                <select
                  value={selectedPhoto}
                  onChange={(event) => setSelectedPhoto(event.target.value)}
                >
                  {myPhotos.map((photo) => (
                    <option key={photo.id} value={photo.id}>
                      {photo.caption || "My photo"}
                    </option>
                  ))}
                </select>
              </label>

              {selectedPhoto && (
                <img
                  className="photo"
                  style={{ maxWidth: 320 }}
                  src={myPhotos.find((photo) => photo.id === selectedPhoto)?.image_url}
                  alt="Your selected competition photo"
                />
              )}

              <button
                className="btn btn-primary"
                disabled={busy || !selectedPhoto}
                onClick={acceptInvitation}
              >
                {busy ? "Accepting…" : "Accept competition"}
              </button>
            </>
          )}
        </div>
      )}

      <h2 className="section-title" style={{ marginTop: 30 }}>
        Participants
      </h2>

      <div className="grid2" style={{ marginTop: 16 }}>
        {entries.map((entry) => {
          const isMe = entry.user_id === currentUserId;
          const average = averageFor(entry.user_id);
          const count = countFor(entry.user_id);

          return (
            <article className="card" key={entry.user_id}>
              {entry.photo ? (
                <img
                  className="photo"
                  src={entry.photo.image_url}
                  alt="Competition entry"
                />
              ) : (
                <div className="photo card">
                  Photo not submitted yet
                </div>
              )}

              <h3>
                {entry.profile?.display_name || "Participant"}
                {isMe ? " (You)" : ""}
              </h3>

              {entry.photo?.caption && (
                <p className="muted">{entry.photo.caption}</p>
              )}

              <div className="score">
                {count ? average.toFixed(1) : "—"}
                <small style={{ fontSize: 14 }}> / 10</small>
              </div>

              <p className="muted">
                {count} {count === 1 ? "rating" : "ratings"}
              </p>

              {competition.status === "active" &&
                !isMe &&(
                  <div style={{ marginTop: 16 }}>
                    <p className="muted">Rate this photo</p>
                    <div className="actions" style={{ flexWrap: "wrap" }}>
                      {Array.from({ length: 10 }, (_, index) => index + 1).map(
                        (score) => (
                          <button
                            key={score}
                            className="btn btn-soft"
                            disabled={busy || secondsLeft <= 0}
                            onClick={() => submitVote(entry.user_id, score)}
                          >
                            {score}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                )}

              {isMe && competition.status === "active" && (
                <p className="muted">
                  You cannot vote for your own photo.
                </p>
              )}
            </article>
          );
        })}
      </div>

      {message && (
        <div className="notice" style={{ marginTop: 18 }}>
          {message}
        </div>
      )}

      {!currentUserId && (
        <p className="muted" style={{ marginTop: 20 }}>
          <a href="/login">Log in</a> to participate in voting.
        </p>
      )}

      {completed && (
        <div className="card" style={{ marginTop: 24 }}>
          <h2>Competition result</h2>
          <p>
            {competition.status === "draw"
              ? "The competition ended in a draw."
              : `${winner?.profile?.display_name || "The winner"} is the winner.`}
          </p>
          <button className="btn btn-primary" onClick={shareCompetition}>
            Share result ↗
          </button>
        </div>
      )}
    </section>
  );
}

