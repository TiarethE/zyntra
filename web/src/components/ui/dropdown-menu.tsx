import * as React from "react";
import { DropdownMenu as M } from "radix-ui";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export const Menu = M.Root;
export const MenuTrigger = M.Trigger;
export const MenuGroup = M.Group;

export function MenuContent({ className, align = "end", sideOffset = 6, ...props }: React.ComponentProps<typeof M.Content>) {
  return (
    <M.Portal>
      <M.Content
        align={align}
        sideOffset={sideOffset}
        className={cn(
          "z-50 min-w-52 origin-(--radix-dropdown-menu-content-transform-origin) rounded-lg border bg-popover p-1 text-popover-foreground shadow-xl",
          "data-[state=open]:animate-[menu-entra_.18s_var(--ease-out)] data-[state=closed]:animate-[menu-sale_.12s_var(--ease-out)]",
          className,
        )}
        {...props}
      />
    </M.Portal>
  );
}

const ITEM = "relative flex min-h-9 cursor-pointer select-none items-center gap-2.5 rounded-md px-2.5 text-sm outline-none data-[highlighted]:bg-muted data-[disabled]:pointer-events-none data-[disabled]:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground";

export function MenuItem({ className, peligro, ...props }: React.ComponentProps<typeof M.Item> & { peligro?: boolean }) {
  return <M.Item className={cn(ITEM, peligro && "text-destructive [&_svg]:text-destructive", className)} {...props} />;
}

export function MenuCheckbox({ className, children, ...props }: React.ComponentProps<typeof M.CheckboxItem>) {
  return (
    <M.CheckboxItem className={cn(ITEM, "pr-8", className)} {...props}>
      {children}
      <M.ItemIndicator className="absolute right-2.5"><Check className="!text-primary" /></M.ItemIndicator>
    </M.CheckboxItem>
  );
}

export function MenuEtiqueta({ className, ...props }: React.ComponentProps<typeof M.Label>) {
  return <M.Label className={cn("px-2.5 pt-2 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase", className)} {...props} />;
}

export function MenuSeparador({ className, ...props }: React.ComponentProps<typeof M.Separator>) {
  return <M.Separator className={cn("-mx-1 my-1 h-px bg-border", className)} {...props} />;
}

export function MenuAtajo({ children }: { children: React.ReactNode }) {
  return <kbd className="ml-auto font-sans text-xs text-muted-foreground">{children}</kbd>;
}
