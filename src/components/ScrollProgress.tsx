import { motion, useScroll } from "framer-motion";

// Barre de progression de lecture, fine, en haut de l'écran (signature des articles immersifs).
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[70] h-[3px] w-full origin-left bg-lime-300"
      style={{ scaleX: scrollYProgress }}
    />
  );
}
