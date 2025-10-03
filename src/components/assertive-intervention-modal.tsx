"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertCircle } from 'lucide-react';
import type { Project } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';
import { addNotification } from '@/lib/notifications';

type AssertiveInterventionModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project | null;
};

export default function AssertiveInterventionModal({
  open,
  onOpenChange,
  project,
}: AssertiveInterventionModalProps) {
  const { toast } = useToast();

  const handleRequestSync = () => {
    if(project) {
        addNotification({
            id: `sync-${Date.now()}`,
            type: 'sync_request',
            message: `Se ha solicitado una sincronización de 5 minutos con su gerente para el proyecto: ${project.clientName}.`,
            projectId: project.id,
            requestor: project.assignedTo,
            date: new Date().toISOString(),
            read: false,
        });
        toast({
            title: 'Sincronización con Gerente Solicitada',
            description: `Se ha notificado a su gerente para el proyecto: ${project.clientName}.`,
        });
    }
    onOpenChange(false);
  };
  
  // This modal is persistent (non-dismissible) by not calling onOpenChange on overlay click or escape key.
  // The only way to close it is by interacting with its content.
  // We will allow closing it for now to not block the user completely in this prototype.

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="border-red-500 bg-red-50 sm:max-w-lg flex flex-col"
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="font-headline text-2xl text-red-800 flex items-center gap-2">
            <AlertCircle className="h-6 w-6" />
            CRÍTICO: Envío de Cotización Vencido
          </DialogTitle>
          <DialogDescription className="text-red-700">
            Para el proyecto: <span className="font-semibold">{project?.clientName}</span>. Se ha superado el límite de 24 horas.
          </DialogDescription>
        </DialogHeader>
        <div className="py-4 space-y-4 text-red-900">
          <p className="font-semibold">
            ¿Cuál es el obstáculo preciso que impide que se envíe esta cotización?
          </p>
          <p>
            ¿Cómo se puede proporcionar asistencia inmediata del equipo o de la gerencia?
          </p>
        </div>
        <DialogFooter className="flex-col gap-2 mt-auto">
          <Button onClick={handleRequestSync} variant="destructive" className="h-auto whitespace-normal">
            Solicitar una sincronización de 5 minutos con el gerente
          </Button>
          <Button onClick={() => onOpenChange(false)} variant="outline">
            Me encargaré de esto ahora
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
