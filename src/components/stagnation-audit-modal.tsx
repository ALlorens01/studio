
"use client";

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { AlertCircle } from 'lucide-react';
import type { Project } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';

type StagnationAuditModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project | null;
  onSave: (projectId: string, log: string) => void;
};

export default function StagnationAuditModal({
  open,
  onOpenChange,
  project,
  onSave,
}: StagnationAuditModalProps) {
  const [log, setLog] = useState('');
  const { toast } = useToast();

  const handleSave = () => {
    if (project && log.trim()) {
        onSave(project.id, log);
        setLog(''); // Reset log after saving
    } else {
        toast({
            variant: "destructive",
            title: "Explicación Requerida",
            description: "Debe proporcionar una explicación para el estancamiento del proyecto."
        });
    }
  };
  
  const handleOpenChange = (isOpen: boolean) => {
      // Prevent closing via overlay click or escape key if the log is not filled
      if (!isOpen && !log.trim() && open) {
          toast({
              variant: "destructive",
              title: "Acción Requerida",
              description: "Por favor, complete el registro de auditoría de estancamiento antes de cerrar."
          });
          return;
      }
      onOpenChange(isOpen);
      if (isOpen) {
        setLog(''); // Clear log when opening
      }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="border-red-500 bg-red-50 flex flex-col"
        onInteractOutside={(e) => {
            if (!log.trim()) {
                e.preventDefault();
                toast({
                    variant: "destructive",
                    title: "Acción Requerida",
                    description: "Por favor, complete el registro de auditoría de estancamiento."
                });
            }
        }}
      >
        <DialogHeader>
          <DialogTitle className="font-headline text-2xl text-red-800 flex items-center gap-2">
            <AlertCircle className="h-6 w-6" />
            CRÍTICO: Auditoría de Estancamiento Requerida
          </DialogTitle>
          <DialogDescription className="text-red-700">
            El proyecto <span className="font-semibold">{project?.clientName}</span> ha estado inactivo por más de 48 horas.
          </DialogDescription>
        </DialogHeader>
        <div className="py-4 space-y-4 text-red-900">
          <Label htmlFor="stagnation-log" className="font-semibold text-base">
            Por favor, documente la razón del estancamiento y los próximos pasos. Esta entrada es obligatoria.
          </Label>
          <Textarea
            id="stagnation-log"
            className="bg-white"
            placeholder="Ej: Esperando la aprobación del cliente en el punto X. Próximo paso: Llamar al cliente mañana para seguimiento..."
            value={log}
            onChange={(e) => setLog(e.target.value)}
            rows={5}
          />
        </div>
        <DialogFooter className="mt-auto">
          <Button onClick={handleSave} variant="destructive" disabled={!log.trim()}>
            Guardar Registro y Actualizar Interacción
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
