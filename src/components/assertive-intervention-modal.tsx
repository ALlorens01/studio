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
    toast({
      title: 'Manager Sync Requested',
      description: `A 5-minute sync has been requested with your manager for project: ${project?.clientName}.`,
    });
    onOpenChange(false);
  };
  
  // This modal is persistent (non-dismissible) by not calling onOpenChange on overlay click or escape key.
  // The only way to close it is by interacting with its content.
  // We will allow closing it for now to not block the user completely in this prototype.

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-md border-red-500 bg-red-50"
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="font-headline text-2xl text-red-800 flex items-center gap-2">
            <AlertCircle className="h-6 w-6" />
            CRITICAL: Quote Submission Overdue
          </DialogTitle>
          <DialogDescription className="text-red-700">
            For project: <span className="font-semibold">{project?.clientName}</span>
          </DialogDescription>
        </DialogHeader>
        <div className="py-4 space-y-4">
          <p className="text-red-900 font-semibold">
            What is the precise obstacle preventing this quote from being sent?
          </p>
          <p className="text-red-900 font-semibold">
            How can immediate team or managerial assistance be provided?
          </p>
        </div>
        <DialogFooter className="sm:justify-start">
          <Button onClick={handleRequestSync} variant="destructive">
            Request a 5-minute manager sync
          </Button>
          <Button onClick={() => onOpenChange(false)} variant="outline">
            I will action this now
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
