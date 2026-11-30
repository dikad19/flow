import { Redirect } from "expo-router";

// Register sudah digabung ke halaman login (tab "Daftar").
// File ini dipertahankan supaya link lama ke /register dan AUTH_ROUTES di _layout tetap jalan.
export default function RegisterRedirect() {
  return (
    <Redirect href={{ pathname: "/login", params: { tab: "signup" } } as any} />
  );
}
