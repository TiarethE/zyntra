/* Aparición al entrar en pantalla: una sola vez, corta y con ease-out.
   Con «reducir movimiento», MotionConfig quita el desplazamiento y deja solo el fundido. */
import type { ReactNode } from "react";
import { motion, type HTMLMotionProps } from "motion/react";

const SALIDA = [0.23, 1, 0.32, 1] as const;

export const grupoRevelar = {
  oculto: {},
  visible: { transition: { staggerChildren: 0.06 } }, // 60 ms entre elementos
};
export const itemRevelar = {
  oculto: { opacity: 0, y: 14 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: SALIDA } },
};

/** Contenedor que revela a sus hijos (con `variants={itemRevelar}`) en cascada. */
export function Revelar({ children, ...props }: { children: ReactNode } & HTMLMotionProps<"div">) {
  return (
    <motion.div variants={grupoRevelar} initial="oculto" whileInView="visible" viewport={{ once: true, margin: "0px 0px -80px 0px" }} {...props}>
      {children}
    </motion.div>
  );
}
