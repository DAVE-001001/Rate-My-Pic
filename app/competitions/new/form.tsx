"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Photo = {
  id: string;
  image_url: string;
  caption: string | null;
};

type PhotoMode = "gallery" | "upload";

export default function NewCompetitionForm({
  photos,
}: {
  photos: Photo[];
}) {
  const [username, setUsername] = useState("");
  const [photoId, setPhotoId] = useState(photos[0]?.id || "");
  const [mode, setMode] = useState<PhotoMode>(
    photos.length ? "gallery" : "upload"
  );
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const router = useRouter();
  const supabase = createClient();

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

  async function uploadCompetitionPhoto(userId: string) {
    if (!file) {
      throw new Error("Choose a photo from your device.");
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      throw new Error("Please select a JPG, PNG, or WEBP image.");
    }

    if (file.size > 5 * 1024 * 1024) {
      throw new Error("Your photo must be smaller than 5 MB.");
    }

    const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `${userId}/${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from("photos")
      .upload(path, file, {
        upsert: false,
        contentType: file.type,
      });

    if (uploadError) {
      throw new Error(`PHOTO UPLOAD FAILED: ${uploadError.message}`);
    }

    const { data: publicData } = supabase.storage
      .from("photos")
      .getPublicUrl(path);

    const { data: insertedPhoto, error: databaseError } = await supabase
      .from("photos")
      .insert({
        user_id: userId,
        image_url: publicData.publicUrl,
        caption: caption.trim() || null,
        slug: crypto.randomUUID().slice(0, 8),
      })
      .select("id,image_url,caption")
      .single();

    if (databaseError) {
      await supabase.storage.from("photos").remove([path]);
      throw new Error(`PHOTO DATABASE ERROR: ${databaseError.message}`);
    }

    return insertedPhoto.id as string;
  }

  async function createCompetition(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) throw new Error("Please log in again.");

      const opponent = username.trim().replace(/^@/, "");

      if (!opponent) {
        throw new Error("Enter your opponent's username.");
      }

      let selectedPhotoId = photoId;

      if (mode === "upload") {
        selectedPhotoId = await uploadCompetitionPhoto(user.id);
      } else if (!selectedPhotoId) {
        throw new Error("Choose a photo from your gallery.");
      }

      const { data, error } = await supabase.rpc("create_competition", {
        p_opponent_username: opponent,
        p_photo_id: selectedPhotoId,
      });

      if (error) throw error;

      const slug =
        typeof data === "string"
          ? data
          : data?.slug || data?.competition_slug;

      if (!slug) {
        throw new Error(
          "Your photo was saved, but the invitation link was not returned. Please check your competitions."
        );
      }

      router.push(`/competitions/${slug}`);
      router.refresh();
    } catch (err) {
      setMessage(
        err instanceof Error
          ? err.message
          : "Could not create your competition."
      );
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
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Enter their username"
        />
      </label>

      <div className="field">
        Choose your competition photo

        <div
          style={{
            display: "flex",
            gap: 10,
            flexWrap: "wrap",
            marginTop: 10,
            marginBottom: 16,
          }}
        >
          <button
            type="button"
            className={mode === "gallery" ? "btn btn-primary" : "btn btn-soft"}
            onClick={() => {
              setMode("gallery");
              setMessage("");
            }}
          >
            My gallery
          </button>

          <button
            type="button"
            className={mode === "upload" ? "btn btn-primary" : "btn btn-soft"}
            onClick={() => {
              setMode("upload");
              setMessage("");
            }}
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
                <select
                  required
                  value={photoId}
                  onChange={(e) => setPhotoId(e.target.value)}
                >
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
            <div className="notice">
              Your gallery is empty. Upload a new photo to continue.
            </div>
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
              onChange={(e) => {
                setFile(e.target.files?.[0] || null);
                setMessage("");
              }}
            />
          </label>

          <p className="muted" style={{ marginTop: 6, marginBottom: 14 }}>
            JPG, PNG or WEBP. Maximum file size: 5 MB.
          </p>

          <label className="field">
            Photo caption (optional)
            <input
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Add a caption to your photo"
              maxLength={150}
            />
          </label>

          {previewUrl && (
            <div style={{ marginBottom: 18 }}>
              <p className="muted">Photo preview</p>
              <img
                src={previewUrl}
                alt="New competition photo preview"
                className="photo"
                style={{ maxWidth: 320 }}
              />
            </div>
          )}
        </>
      )}

      {message && <div className="notice">{message}</div>}

      <button
        className="btn btn-primary"
        disabled={
          busy ||
          (mode === "upload" && !file) ||
          (mode === "gallery" && !photoId)
        }
      >
        {busy
          ? "Uploading and creating competition…"
          : "Create competition ↗"}
      </button>
    </form>
  );
}
