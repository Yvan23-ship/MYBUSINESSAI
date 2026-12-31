import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

// Écran de démarrage façon app native : wordmark Économia + barre lime,
// fondu de sortie automatique après ~950 ms. Rendu par-dessus le contenu,
// n'affiche jamais rien de bloquant après coup.
export function BootSplash() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 950);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="boot-splash"
          className="pointer-events-none fixed inset-0 z-[300] grid place-items-center bg-emerald-950"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.45, ease: "easeOut" } }}
          aria-hidden="true"
        >
          <div className="flex flex-col items-center">
            <motion.p
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.2, 0.75, 0.2, 1] }}
              className="text-[10px] font-black uppercase tracking-[0.42em] text-lime-300/80"
            >
              Marketplace locale
            </motion.p>
            <motion.h1
              initial={{ opacity: 0, scale: 0.94, filter: "blur(6px)" }}
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
              transition={{ duration: 0.7, delay: 0.08, ease: [0.2, 0.75, 0.2, 1] }}
              className="mt-4 font-display text-6xl font-semibold tracking-[-0.05em] text-white sm:text-7xl"
            >
              Économia<span className="text-lime-300">.</span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.35 }}
              className="mt-4 text-xs font-semibold text-white/55 sm:text-sm"
            >
              L'économie locale, enfin visible.
            </motion.p>
            <div className="mt-8 h-[3px] w-44 overflow-hidden rounded-full bg-white/10">
              <motion.div
                className="h-full rounded-full bg-lime-300"
                initial={{ width: "0%" }}
                animate={{ width: "100%" }}
                transition={{ duration: 0.82, delay: 0.1, ease: [0.3, 0.9, 0.3, 1] }}
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
