import { deleteItem, getItem, setItem } from "./storage";

/**
 * Status pengalaman setelah register, disimpan lokal per user.
 *
 * - welcomePending : welcome + tur belum ditampilkan (di-set saat onboarding)
 * - checklist      : "active" (tampil di Home) | "dismissed" (ditutup user)
 *
 * Akun lama tidak punya flag ini, jadi tidak pernah melihat welcome/checklist.
 */

export type ChecklistState = "active" | "dismissed" | null;

const pendingKey = (uid: string) => `poketto.welcomePending.${uid}`;
const checklistKey = (uid: string) => `poketto.checklist.${uid}`;

export async function markWelcomePending(uid: string): Promise<void> {
  await setItem(pendingKey(uid), "1").catch(() => {});
}

export async function isWelcomePending(uid: string): Promise<boolean> {
  const v = await getItem(pendingKey(uid)).catch(() => null);
  return v === "1";
}

/** Welcome/tur selesai (atau dilewati): hapus flag, aktifkan checklist di Home */
export async function finishWelcome(uid: string): Promise<void> {
  await deleteItem(pendingKey(uid)).catch(() => {});
  const current = await getChecklistState(uid);
  if (current === null) {
    await setItem(checklistKey(uid), "active").catch(() => {});
  }
}

export async function getChecklistState(uid: string): Promise<ChecklistState> {
  const v = await getItem(checklistKey(uid)).catch(() => null);
  return v === "active" || v === "dismissed" ? v : null;
}

export async function dismissChecklist(uid: string): Promise<void> {
  await setItem(checklistKey(uid), "dismissed").catch(() => {});
}