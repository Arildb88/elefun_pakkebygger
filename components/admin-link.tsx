"use client";
import { usePathname } from "next/navigation";
import { ShieldCheck } from "lucide-react";

/** Small admin entry next to Kundeservice. Highlighted while an admin page is open. */
export default function AdminLink(){
  const current=(usePathname()??"").startsWith("/admin");
  // Plain anchor (full page load), like the cart link: client-side Link navigation to /admin did not respond.
  return <a href="/admin/pakkeforslag" className="admin-link" aria-current={current?"page":undefined}><ShieldCheck size={22} aria-hidden/><span>Admin</span></a>;
}
