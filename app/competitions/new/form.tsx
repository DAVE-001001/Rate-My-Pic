"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Photo = {
  id: string;
  image_url: string;
  caption: string | null;
};

type PhotoMode = "gallery" | "upload";

export default function NewCompetitionForm({ photos }: { photos: Photo[] }) {
  const [username, setUsername] = useState("");
  const [photoId, setPhotoId] = useState(photos[0]?.id || "");
  const [mode, setMode] = useState<PhotoMode>(photos.length ? "gallery" : "upload");
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const router = useRouter();
  const selectedPhoto = photos.find((photo) => photo.id === photoId);

  useEffect(() => {
    if (!file) {
      setPreviewUrl("");
      return;
    }

    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function uploadCompetitionPhoto() {
    if (!file) throw new Error("Choose a photo from your device.");

    const form = new FormData();
    form.append("file", file);
    form.append("caption", caption);

    const response = await fetch("/api/competition-photo", {
      method: "POST",
      body: form,
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Photo upload failed.");

    return data.photo.id as string;
  }

  async function createCompetition(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");

    try {
      const opponent = username.trim().replace(/^@/, "").toLowerCase();

      if (!opponent) throw new Error("Enter your opponent's username.");

      let selectedPhotoId = photoId;

      if (mode === "upload") {
        if (!file) throw new Error("Choose a photo from your device.");

        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
          throw new Error("Please select a JPG, PNG, or WEBP image.");
        }

        if (file.size > 5 * 1024 * 1024) {
          throw new Error("Your photo must be smaller than 5 MB.");
        }

        selectedPhotoId = await uploadCompetitionPhoto();
      } else if (!selectedPhotoId) {
        throw new Error("Choose a photo from your gallery.");
      }

      const response = await fetch("/api/competitions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: opponent, photoId: selectedPhotoId }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not create competition.");
      if (!data.slug) throw new Error("Competition was created without a link.");

      router.push(`/competitions/${data.slug}`);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create your competition.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card" onSubmit={createCompetition}>
      <label className="field">
        Opponent's username
        <input
          required
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          placeholder="Enter their username"
        />
      </label>

      <div className="field">
        Choose your competition photo
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 10, marginBottom: 16 }}>
          <button
            type="button"
            className={mode === "gallery" ? "btn btn-primary" : "btn btn-soft"}
            onClick={() => { setMode("gallery"); setMessage(""); }}
          >
            My gallery
          </button>
          <button
            type="button"
            className={mode === "upload" ? "btn btn-primary" : "btn btn-soft"}
            onClick={() => { setMode("upload"); setMessage(""); }}
          >
            + Upload new photo
          </button>
        </div>
      </div>

      {mode === "gallery" && (
        <>
          {photos.length > 0 ? (
            <>
              <label className="field">
                Select a photo
                <select required value={photoId} onChange={(event) => setPhotoId(event.target.value)}>
                  {photos.map((photo) => (
                    <option key={photo.id} value={photo.id}>
                      {photo.caption || "My photo"} — {photo.id.slice(0, 8)}
                    </option>
                  ))}
                </select>
              </label>
              {selectedPhoto && (
                <img
                  src={selectedPhoto.image_url}
                  alt="Selected gallery photo"
                  className="photo"
                  style={{ maxWidth: 320, marginBottom: 18 }}
                />
              )}
            </>
          ) : (
            <div className="notice">Your gallery is empty. Upload a new photo to continue.</div>
          )}
        </>
      )}

      {mode === "upload" && (
        <>
          <label className="field">
            Choose a photo from your device
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              required
              onChange={(event) => { setFile(event.target.files?.[0] || null); setMessage(""); }}
            />
          </label>
          <p className="muted" style={{ marginTop: 6, marginBottom: 14 }}>
            JPG, PNG or WEBP. Maximum file size: 5 MB.
          </p>
          <label className="field">
            Photo caption (optional)
            <input
              value={caption}
              onChange={(event) => setCaption(event.target.value)}
              placeholder="Add a caption to your photo"
              maxLength={150}
            />
          </label>
          {previewUrl && (
            <div style={{ marginBottom: 18 }}>
              <p className="muted">Photo preview</p>
              <img src={previewUrl} alt="New competition photo preview" className="photo" style={{ maxWidth: 320 }} />
            </div>
          )}
        </>
      )}

      {message && <div className="notice">{message}</div>}

      <button
        className="btn btn-primary"
        disabled={busy || (mode === "upload" && !file) || (mode === "gallery" && !photoId)}
      >
        {busy ? "Uploading and creating competition…" : "Create competition ↗"}
      </button>
    </form>
  );
}
