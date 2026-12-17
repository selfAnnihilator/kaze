import { useRef, useState, type ChangeEvent } from "react";
import type { AppViewsContext } from "../components/layout/appViews/context";
import { dispatchCommand } from "../services/api";
import { shrinkPhoto } from "../services/photoUpload";

type Ctx = Pick<AppViewsContext, "currentUser" | "setCurrentUser">;

/** Change Photo / Remove: the system's image picker, the photo shrunk and sent as base64. Shared by the phone and Sakuga. */
export function useProfilePhoto(c: Ctx) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (send: () => Promise<{ data?: unknown } | undefined>) => {
    setBusy(true);
    setError(null);
    try {
      const res = await send();
      if (res?.data) c.setCurrentUser(res.data as Ctx["currentUser"]);
    } catch (e) {
      setError(typeof e === "string" ? e : "Couldn’t change your photo. Try another image.");
    } finally {
      setBusy(false);
    }
  };
  const picked = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) void run(async () => dispatchCommand({ command: "UploadAvatar", payload: { image_base64: await shrinkPhoto(file) } }));
  };
  return {
    input, busy, error, picked,
    choose: () => input.current?.click(),
    remove: () => void run(() => dispatchCommand({ command: "RemoveAvatar" })),
  };
}
