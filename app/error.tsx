'use client';

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card my-8 text-center">
      <h2 className="section-title">Something went wrong</h2>
      <p className="text-sm text-sage-400">Sleeper may be having a moment.</p>
      <button onClick={() => reset()} className="mt-2 text-gold-400 hover:underline">
        Try again
      </button>
    </div>
  );
}
