// Credit-based adapters are only available in an explicitly separate build.
export const strictFree =
  import.meta.env.VITE_ALLOW_PAID !== "true" ||
  import.meta.env.VITE_STUDIO === "true";
export const CHAT_ENABLED = false;
export const CONTACT_EMAIL =
  import.meta.env.VITE_CONTACT_EMAIL || "ssaim3456@gmail.com";
export const REPOSITORY =
  import.meta.env.VITE_REPOSITORY || "Tajoor621/Anaraan-Akhroot";
