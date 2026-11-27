import { NavAdmin } from "./NavAdmin";

export default function LayoutAdmin({ children }: LayoutProps<"/admin">) {
  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-12">
      <p className="text-xs uppercase tracking-[0.15em] text-neutral-500">
        Espace admin
      </p>
      <div className="mt-4">
        <NavAdmin />
      </div>
      <div className="pt-8">{children}</div>
    </div>
  );
}
