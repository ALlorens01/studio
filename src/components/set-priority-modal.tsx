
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
import { Badge } from '@/components/ui/badge';
import type { Project, Priority } from '@/lib/types';
import { Star } from 'lucide-react';

type SetPriorityModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project | null;
  onSetPriority: (projectId: string, priority: Priority) => void;
};

const priorityOptions: Priority[] = ['High', 'Medium', 'Low'];
const priorityTranslations: { [key in Priority]: string } = {
  High: 'Alta',
  Medium: 'Media',
  Low: 'Baja',
  Pending: 'Pendiente',
};

export default function SetPriorityModal({
  open,
  onOpenChange,
  project,
  onSetPriority,
}: SetPriorityModalProps) {

  const handleSetPriority = (priority: Priority) => {
    if (project) {
      onSetPriority(project.id, priority);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-headline text-2xl flex items-center gap-2">
            <Star className="text-primary" />
            Asignar Prioridad y Aprobar
          </DialogTitle>
          <DialogDescription>
            Revise los detalles y asigne una prioridad para mover el proyecto a 'Cotización Pendiente'.
          </DialogDescription>
        </DialogHeader>
        {project && (
            <div className="py-4 space-y-4">
                <div className="p-4 bg-muted/50 rounded-lg border">
                    <h4 className="font-semibold text-lg">{project.clientName}</h4>
                    <p className="text-sm text-muted-foreground">{project.quoteTitle}</p>
                    <div className="mt-2 text-xl font-bold text-primary">
                        ${project.estimatedValue.toLocaleString()}
                    </div>
                </div>
                 <div className="space-y-2">
                    <p className="text-sm font-medium text-center">Seleccione la prioridad para este proyecto:</p>
                    <div className="flex justify-center gap-2">
                        {priorityOptions.map((priority) => (
                        <Button
                            key={priority}
                            variant={project.priority === priority ? 'default' : 'outline'}
                            onClick={() => handleSetPriority(priority)}
                        >
                            {priorityTranslations[priority]}
                        </Button>
                        ))}
                    </div>
                </div>
            </div>
        )}
        <DialogFooter>
          <Button onClick={() => onOpenChange(false)} variant="outline">
            Cerrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
