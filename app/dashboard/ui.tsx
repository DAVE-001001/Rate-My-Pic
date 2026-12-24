
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Photo = {
  id: string;
  user_id?: string;
  image_url: string;
  caption: string | null;
  slug: string;
  ratings: {
    id: string;
    score: number;
    created_at: string;
    rater: { display_name: string; username: string } | null;
  }[];
};

export default function DashboardClient({
  profile,
  photos: initialPhotos,
  email,
}: {
  profile: any;
  photos: Photo[];
  email: string;
}) {
  const [photos, setPhotos] = useState(initialPhotos);
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const router = useRouter();
  const sb = createClient();

  const total = photos.reduce((n, p) => n + p.ratings.length, 0);

  const avg = total
    ? photos.reduce(
        (n, p) =>
          n + p.ratings.reduce((a, r) => a + r.score, 0),
        0
      ) / total
    : 0;

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;

    setBusy(true);
    setMsg("");

    let uploadedPath: string | null = null;

    try {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        throw new Error("Please select a JPG, PNG, or WEBP image.");
      }

      if (file.size > 5 * 1024 * 1024) {
        throw new Error("Image must be smaller than 5 MB.");
      }

      const {
        data: { user },
        error: authError,
      } = await sb.auth.getUser();

      if (authError) throw new Error(authError.message);
      if (!user) throw new Error("Please log in again.");

      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${user.id}/${crypto.randomUUID()}.${ext}`;

      const { error: uploadError } = await sb.storage
        .from("photos")
        .upload(path, file, {
          upsert: false,
          contentType: file.type,
        });

      if (uploadError) {
        throw new Error(`STORAGE UPLOAD FAILED: ${uploadError.message}`);
      }

      uploadedPath = path;

      const { data: publicData } = sb.storage
        .from("photos")
        .getPublicUrl(path);

      const slug = crypto.randomUUID().slice(0, 8);

      const { data: insertedPhoto, error: databaseError } = await sb
        .from("photos")
        .insert({
          user_id: user.id,
          image_url: publicData.publicUrl,
          caption: caption.trim() || null,
          slug,
        })
        .select("id,image_url,caption,slug")
        .single();

      if (databaseError) {
        throw new Error(`DATABASE INSERT FAILED: ${databaseError.message}`);
      }

      setPhotos((current) => [
        { ...insertedPhoto, ratings: [] },
        ...current,
      ]);

      uploadedPath = null;
      setFile(null);
      setCaption("");
      setMsg("Your picture is live!");
      router.refresh();
    } catch (error: any) {
      console.error("PHOTO UPLOAD ERROR:", error);

      if (uploadedPath) {
        const { error: cleanupError } = await sb.storage
          .from("photos")
          .remove([uploadedPath]);

        if (cleanupError) {
          console.error("IMAGE CLEANUP ERROR:", cleanupError);
        }
      }

      setMsg(error?.message || "An unexpected upload error occurred.");
    } finally {
      setBusy(false);
    }
  }

  async function deletePhoto(photo: Photo) {
    const confirmed = window.confirm(
      "Permanently delete this picture? Its ratings will also be deleted. This cannot be undone."
    );

    if (!confirmed) return;

    setDeletingId(photo.id);
    setMsg("");

    try {
      const {
        data: { user },
        error: authError,
      } = await sb.auth.getUser();

      if (authError || !user) {
        throw new Error("Please log in again.");
      }

      // Confirm that the current user owns this picture.
      const { data: ownedPhoto, error: checkError } = await sb
        .from("photos")
        .select("id,image_url")
        .eq("id", photo.id)
        .eq("user_id", user.id)
        .single();

      if (checkError || !ownedPhoto) {
        throw new Error("You cannot delete this picture.");
      }

      const marker = "/storage/v1/object/public/photos/";
      const imagePart = ownedPhoto.image_url.split(marker)[1];

      if (!imagePart) {
        throw new Error("Could not identify the uploaded image.");
      }

      const imagePath = decodeURIComponent(imagePart.split("?")[0]);

      // Delete the database row first. RLS verifies ownership.
      // Cascading foreign keys also delete associated ratings.
      const { data: deletedRows, error: dbError } = await sb
        .from("photos")
        .delete()
        .eq("id", photo.id)
        .eq("user_id", user.id)
        .select("id");

      if (dbError) {
        throw new Error(`PHOTO DATABASE DELETE FAILED: ${dbError.message}`);
      }

      if (!deletedRows || deletedRows.length === 0) {
        throw new Error("The picture was not deleted. Please try again.");
      }

      // Remove the corresponding Storage image.
      const { error: storageError } = await sb.storage
        .from("photos")
        .remove([imagePath]);

      if (storageError) {
        console.error("STORAGE CLEANUP ERROR:", storageError);
        setMsg("Picture deleted from your account, but image cleanup failed: " + storageError.message);
      } else {
        setMsg("Your picture was successfully deleted.");
      }

      setPhotos((current) => current.filter((p) => p.id !== photo.id));
      router.refresh();
    } catch (error: any) {
      console.error("PHOTO DELETE ERROR:", error);
      setMsg(error?.message || "Could not delete this picture.");
    } finally {
      setDeletingId(null);
    }
  }

  async function logout() {
    await sb.auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <main className="shell">
      <div className="container">
        <nav className="nav">
          <Link className="logo" href="/">
            RATE<span>MY</span>PIC.
          </Link>

          <div className="actions">
            <span className="muted hide-mobile">
              {profile?.display_name || email}
            </span>
            <button className="btn btn-soft" onClick={logout}>
              Log out
            </button>
          </div>
        </nav>

        <section className="section">
          <span className="eyebrow">YOUR DASHBOARD</span>

          <h1 style={{ fontSize: 38, letterSpacing: -2 }}>
            Hey, {profile?.display_name || "there"} 👋
          </h1>

          <p className="muted">
            Manage your photos, share your link and see your ratings.
          </p>

          <div className="cards">
            <div className="card">
              <p className="muted">Your photos</p>
              <div className="score">{photos.length}</div>
            </div>

            <div className="card">
              <p className="muted">Average score</p>
              <div className="score">
                {total ? avg.toFixed(1) : "—"}/10
              </div>
            </div>

            <div className="card">
              <p className="muted">Total ratings</p>
              <div className="score">{total}</div>
            </div>
          </div>

          <div className="card" style={{ marginTop: 22 }}>
            <h2 className="section-title">Upload a picture</h2>

            <form onSubmit={upload}>
              <label className="field">
                Choose photo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  required
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </label>

              <label className="field">
                Caption (optional)
                <input
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  maxLength={120}
                  placeholder="A little about this picture"
                />
              </label>

              <button
                className="btn btn-primary"
                disabled={busy || !file}
              >
                {busy ? "Uploading…" : "Upload picture ↗"}
              </button>
            </form>
          </div>

          <div className="card" style={{ marginTop: 22 }}>
            <h2 className="section-title">1 vs 1 photo competitions</h2>
            <p className="muted">
              Challenge another member, collect votes for 24 hours,
              and see who wins.
            </p>
            <Link className="btn btn-primary" href="/competitions/new">
              Create a competition ↗
            </Link>
          </div>

          {msg && (
            <div className="notice" style={{ marginTop: 16 }}>
              {msg}
            </div>
          )}

          <h2 className="section-title" style={{ marginTop: 32 }}>
            Your pictures & ratings
          </h2>

          {photos.length === 0 ? (
            <div className="card">
              <p className="muted">
                You haven't uploaded a picture yet. Upload your first one above.
              </p>
            </div>
          ) : (
            <div className="grid2" style={{ marginTop: 18 }}>
              {photos.map((p) => {
                const count = p.ratings.length;
                const score = count
                  ? p.ratings.reduce((a, r) => a + r.score, 0) / count
                  : 0;

                const url =
                  typeof window !== "undefined"
                    ? `${window.location.origin}/p/${p.slug}`
                    : `/p/${p.slug}`;

                return (
                  <article className="card" key={p.id}>
                    <img
                      className="photo"
                      src={p.image_url}
                      alt="Your uploaded picture"
                    />

                    <p className="muted">
                      {p.caption || "Your picture"}
                    </p>

                    <div className="score">
                      {count ? score.toFixed(1) : "—"}
                      <small style={{ fontSize: 14 }}> / 10</small>
                    </div>

                    <p className="muted">{count} ratings</p>

                    <div
                      className="actions"
                      style={{ justifyContent: "flex-start", flexWrap: "wrap" }}
                    >
                      <button
                        className="btn btn-primary"
                        onClick={async () => {
                          try {
                            setMsg("Preparing your picture...");

                            const response = await fetch(p.image_url);
                            if (!response.ok) {
                              throw new Error("Could not download your picture.");
                            }

                            const blob = await response.blob();
                            const extension =
                              blob.type.includes("png") ? "png" :
                              blob.type.includes("webp") ? "webp" : "jpg";

                            const file = new File(
                              [blob],
                              `rate-my-pic-${p.slug}.${extension}`,
                              { type: blob.type || "image/jpeg" }
                            );

                            const shareText =
                              `My picture scored ${count ? score.toFixed(1) : "No ratings yet"}/10 from ${count} ${count === 1 ? "person" : "people"} on Rate My Pic!`;

                            if (
                              navigator.share &&
                              navigator.canShare &&
                              navigator.canShare({ files: [file] })
                            ) {
                              await navigator.share({
                                title: "My Rate My Pic Results",
                                text: shareText,
                                files: [file],
                              });
                              setMsg("Picture shared successfully.");
                            } else {
                              const objectUrl = URL.createObjectURL(blob);
                              const link = document.createElement("a");
                              link.href = objectUrl;
                              link.download = file.name;
                              document.body.appendChild(link);
                              link.click();
                              link.remove();

                              setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
                              setMsg("Picture downloaded. Open WhatsApp and attach it to your Status.");
                            }
                          } catch (error) {
                            if (error instanceof Error && error.name === "AbortError") {
                              setMsg("Sharing cancelled.");
                            } else {
                              console.error("IMAGE SHARE ERROR:", error);
                              setMsg("Could not share the image. Please try again.");
                            }
                          }
                        }}
                      >
                        ↗ Share my picture
                      </button>

                      <button
                        className="btn btn-soft"
                        onClick={() => {
                          navigator.clipboard.writeText(url);
                          setMsg("Picture link copied.");
                        }}
                      >
                        Copy link
                      </button>

                      <button
                        className="btn"
                        style={{
                          background: "#dc2626",
                          color: "white",
                          border: "none",
                        }}
                        disabled={deletingId === p.id}
                        onClick={() => deletePhoto(p)}
                      >
                        {deletingId === p.id ? "Deleting…" : "Delete photo"}
                      </button>
                    </div>

                    <h3 style={{ marginTop: 22 }}>Who rated you?</h3>

                    {p.ratings.length === 0 ? (
                      <p className="muted">No ratings yet.</p>
                    ) : (
                      <table className="table">
                        <tbody>
                          {p.ratings.map((r) => (
                            <tr key={r.id}>
                              <td>{r.rater?.display_name || "Member"}</td>
                              <td>
                                <b>{r.score}/10</b>
                              </td>
                              <td className="muted">
                                {new Date(r.created_at).toLocaleDateString()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          <p className="muted" style={{ fontSize: 12, marginTop: 24 }}>
            Your voter names and individual scores are private to you.
          </p>
        </section>
      </div>
    </main>
  );
}
