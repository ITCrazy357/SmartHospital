import React from "react";

export function AdminLoadError({
  message,
  retry,
}: {
  message: string | null;
  retry?: () => void;
}) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="m-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
    >
      <p>{message}</p>
      {retry && (
        <button
          type="button"
          onClick={retry}
          className="mt-2 rounded-lg border border-red-300 px-3 py-1.5 font-semibold hover:bg-red-100"
        >
          Thử lại
        </button>
      )}
    </div>
  );
}
