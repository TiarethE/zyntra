import * as React from "react";
import { AlertDialog as A } from "radix-ui";
import { Button } from "./button";

/** Confirmación para acciones que no se pueden deshacer (p. ej. cancelar un envío). */
export function Confirmar({
  titulo, descripcion, accion, onConfirmar, children,
}: { titulo: string; descripcion: string; accion: string; onConfirmar: () => void; children: React.ReactNode }) {
  return (
    <A.Root>
      <A.Trigger asChild>{children}</A.Trigger>
      <A.Portal>
        <A.Overlay className="fixed inset-0 z-50 bg-noche/60 backdrop-blur-sm" />
        <A.Content className="fixed top-1/2 left-1/2 z-50 w-[calc(100%-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border bg-card p-6 shadow-2xl">
          <A.Title className="text-lg font-bold">{titulo}</A.Title>
          <A.Description className="mt-2 text-muted-foreground">{descripcion}</A.Description>
          <div className="mt-6 flex justify-end gap-2">
            <A.Cancel asChild><Button variant="outline">Volver</Button></A.Cancel>
            <A.Action asChild><Button variant="destructive" onClick={onConfirmar}>{accion}</Button></A.Action>
          </div>
        </A.Content>
      </A.Portal>
    </A.Root>
  );
}
