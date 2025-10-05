
"use client";

import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { AlertTriangle, Users } from 'lucide-react';
import type { Project, User } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';

type ReassignProjectsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userToDelete: User | null;
  projectsToReassign: Project[];
  salesTeam: User[];
  onConfirm: (reassignments: Map<string, string>) => void;
};

export default function ReassignProjectsDialog({
  open,
  onOpenChange,
  userToDelete,
  projectsToReassign,
  salesTeam,
  onConfirm,
}: ReassignProjectsDialogProps) {
  const [reassignments, setReassignments] = useState<Map<string, string>>(new Map());
  const [canConfirm, setCanConfirm] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    // Reset state when dialog opens or user changes
    if (open) {
      setReassignments(new Map());
    }
  }, [open]);
  
  useEffect(() => {
    // Check if all projects have been reassigned
    setCanConfirm(reassignments.size === projectsToReassign.length);
  }, [reassignments, projectsToReassign.length]);

  const handleReassignmentChange = (projectId: string, newOwnerId: string) => {
    setReassignments(prev => new Map(prev).set(projectId, newOwnerId));
  };

  const handleBulkAssign = (newOwnerId: string) => {
    if (!newOwnerId) return;
    const newReassignments = new Map<string, string>();
    projectsToReassign.forEach(project => {
      newReassignments.set(project.id, newOwnerId);
    });
    setReassignments(newReassignments);
  };
  
  const handleConfirm = () => {
    if (!canConfirm) {
        toast({
            variant: "destructive",
            title: "Reasignación Incompleta",
            description: "Debe reasignar todos los proyectos antes de poder eliminar al vendedor."
        });
        return;
    }
    onConfirm(reassignments);
  };

  if (!userToDelete) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="font-headline text-2xl flex items-center gap-2">
            <AlertTriangle className="text-destructive" />
            Reasignar Proyectos y Eliminar Vendedor
          </DialogTitle>
          <DialogDescription>
            Para eliminar a <span className="font-semibold">{userToDelete.name}</span>, primero debe reasignar sus {projectsToReassign.length} proyectos activos a otros miembros del equipo.
          </DialogDescription>
        </DialogHeader>
        
        <div className="py-4 space-y-4">
            {salesTeam.length > 0 ? (
                <div className="flex items-center gap-4 p-4 bg-muted/50 rounded-lg">
                    <label htmlFor="bulk-assign" className="text-sm font-medium">
                        Asignar todos los proyectos a:
                    </label>
                    <Select onValueChange={handleBulkAssign}>
                        <SelectTrigger className="w-[250px]" id="bulk-assign">
                        <SelectValue placeholder="Seleccionar un vendedor..." />
                        </SelectTrigger>
                        <SelectContent>
                        {salesTeam.map(user => (
                            <SelectItem key={user.id} value={user.id}>{user.name}</SelectItem>
                        ))}
                        </SelectContent>
                    </Select>
                </div>
            ) : (
                <div className="text-center text-sm text-destructive p-4 bg-destructive/10 rounded-md">
                    No hay otros vendedores disponibles para reasignar proyectos. Por favor, añada un nuevo vendedor primero.
                </div>
            )}

            <ScrollArea className="h-72">
                <Table>
                <TableHeader>
                    <TableRow>
                    <TableHead>Proyecto</TableHead>
                    <TableHead>Cliente</TableHead>
                    <TableHead className="w-[250px]">Reasignar A</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {projectsToReassign.map(project => (
                    <TableRow key={project.id}>
                        <TableCell className="font-medium">{project.quoteTitle}</TableCell>
                        <TableCell>{project.clientName}</TableCell>
                        <TableCell>
                        <Select
                            value={reassignments.get(project.id)}
                            onValueChange={(newOwnerId) => handleReassignmentChange(project.id, newOwnerId)}
                            disabled={salesTeam.length === 0}
                        >
                            <SelectTrigger>
                                <SelectValue placeholder="Seleccionar..." />
                            </SelectTrigger>
                            <SelectContent>
                            {salesTeam.map(user => (
                                <SelectItem key={user.id} value={user.id}>{user.name}</SelectItem>
                            ))}
                            </SelectContent>
                        </Select>
                        </TableCell>
                    </TableRow>
                    ))}
                </TableBody>
                </Table>
            </ScrollArea>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            variant="destructive"
            onClick={handleConfirm}
            disabled={!canConfirm || salesTeam.length === 0}
          >
            <Users className="mr-2 h-4 w-4" />
            Reasignar y Eliminar Vendedor
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
