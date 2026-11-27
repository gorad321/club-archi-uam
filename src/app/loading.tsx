export default function Chargement() {
  return (
    <div
      className="mx-auto w-full max-w-6xl px-6 py-24"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="h-4 w-48 animate-pulse bg-neutral-100" />
      <div className="mt-6 h-12 w-2/3 animate-pulse bg-neutral-100" />
      <div className="mt-4 h-12 w-1/2 animate-pulse bg-neutral-100" />
    </div>
  );
}
