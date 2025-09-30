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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { AlertCircle } from 'lucide-react';
import type { Project, User } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';

type ReassignProjectsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userToDelete: User;
  users: User[];
  projectsToReassign: Project[];
  onReassignAndClose: (fromUserId: string, toUserId: string) => void;
};

export default function ReassignProjectsDialog({
  open,
  onOpenChange,
  userToDelete,
  users,
  projectsToReassign,
  onReassignAndClose,
}: ReassignProjectsDialogProps) {
  const [reassignTo, setReassignTo] = useState<string | undefined>();
  const { toast } = useToast();

  const handleReassign = () => {
    if (!reassignTo) {
      toast({
        variant: 'destructive',
        title: 'Ningún Vendedor Seleccionado',
        description: 'Por favor, seleccione un vendedor para reasignar los proyectos.',
      });
      return;
    }
    onReassignAndClose(userToDelete.id, reassignTo);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-headline text-2xl flex items-center gap-2">
            <AlertCircle className="h-6 w-6 text-orange-500" />
            Reasignar Proyectos
          </DialogTitle>
          <DialogDescription>
            {userToDelete.name} tiene {projectsToReassign.length} proyecto(s) asignado(s). Por favor, reasígnelos antes de eliminar a este empleado.
          </DialogDescription>
        </DialogHeader>
        <div className="py-4 space-y-4">
          <div>
            <h3 className="text-sm font-medium mb-2">Proyectos a reasignar:</h3>
            <ul className="text-sm text-muted-foreground list-disc list-inside max-h-40 overflow-y-auto">
              {projectsToReassign.map(p => <li key={p.id}>{p.clientName} - {p.quoteTitle}</li>)}
            </ul>
          </div>
          <Select onValueChange={setReassignTo} value={reassignTo}>
            <SelectTrigger>
              <SelectValue placeholder="Reasignar a..." />
            </SelectTrigger>
            <SelectContent>
              {users.map(user => (
                <SelectItem key={user.id} value={user.id}>{user.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleReassign} disabled={!reassignTo}>
            Reasignar y Eliminar Empleado
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
