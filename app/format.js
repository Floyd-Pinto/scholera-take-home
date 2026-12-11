export const kind = (name) => name.split(".").pop().toUpperCase();

export const fileSize = (bytes) =>
  bytes < 1024
    ? `${bytes} B`
    : bytes < 1048576
      ? `${Math.round(bytes / 1024)} KB`
      : `${(bytes / 1048576).toFixed(1)} MB`;

export const day = (iso) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });