import * as React from "react";
import { Tooltip as T } from "radix-ui";
import { cn } from "@/lib/utils";

export const TooltipProvider = T.Provider;

export function Tooltip({ contenido, children, lado = "top" }: { contenido: React.ReactNode; children: React.ReactNode; lado?: "top" | "right" | "bottom" | "left" }) {
  return (
    <T.Root delayDuration={150}>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content
          side={lado}
          sideOffset={6}
          className={cn("z-50 max-w-64 rounded-md bg-noche px-3 py-2 text-sm text-white shadow-lg data-[state=delayed-open]:animate-in")}
        >
          {contenido}
          <T.Arrow className="fill-noche" />
        </T.Content>
      </T.Portal>
    </T.Root>
  );
}
