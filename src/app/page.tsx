import { redirect } from "next/navigation";

// Middleware already redirects "/" based on session/role; this is the
// unauthenticated/no-JS fallback.
export default function RootPage() {
  redirect("/login");
}
