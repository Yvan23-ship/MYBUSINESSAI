import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { X } from "lucide-react";

// Coque modale commune (fond assombri + panneau coulissant bas sur mobile / centré sur desktop).
export function ModalShell({
  children,
  onClose,
  label,
  wide = false,
}: {
  children: ReactNode;
  onClose: () => void;
  label: string;
  wide?: boolean;
}) {
  return (
    <motion.div
      className="fixed inset-0 z-[80] flex items-end justify-center overflow-hidden bg-emerald-950/65 p-0 backdrop-blur-sm sm:items-center sm:p-4 lg:p-5"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={label}
    >
      <motion.div
        initial={{ opacity: 0, y: 32, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.98 }}
        transition={{ type: "spring", stiffness: 340, damping: 30 }}
        className={`relative max-h-[calc(100dvh-env(safe-area-inset-top))] w-full overflow-y-auto overscroll-contain rounded-t-[1.5rem] bg-[#faf9f4] shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:rounded-[2rem] ${
          wide ? "max-w-5xl" : "max-w-xl"
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full bg-white/90 text-stone-700 shadow-sm backdrop-blur transition hover:bg-white"
          aria-label="Fermer"
        >
          <X size={20} />
        </button>
        {children}
      </motion.div>
    </motion.div>
  );
}
