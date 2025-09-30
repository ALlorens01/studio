"use client";

import { useState, useEffect, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Bot, Lightbulb } from 'lucide-react';
import { differenceInDays, parseISO } from 'date-fns';
import { suggestFollowUpActions, SuggestFollowUpActionsOutput } from '@/ai/flows/suggest-follow-up-actions';
import type { Project } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';

type AiSuggestionModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project | null;
};

export default function AiSuggestionModal({ open, onOpenChange, project }: AiSuggestionModalProps) {
  const [suggestion, setSuggestion] = useState<SuggestFollowUpActionsOutput | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  const inputPayload = useMemo(() => {
    if (!project) return null;
    return {
      clientProfile: project.clientProfile,
      interactionHistory: project.last3Interactions,
      projectDetails: project.projectDetails,
      daysSinceLastInteraction: differenceInDays(new Date(), parseISO(project.lastInteractionDate)),
    };
  }, [project]);

  useEffect(() => {
    if (open && project && inputPayload) {
      const fetchSuggestion = async () => {
        setIsLoading(true);
        setError(null);
        setSuggestion(null);

        try {
          const result = await suggestFollowUpActions(inputPayload);
          setSuggestion(result);
        } catch (e) {
          console.error(e);
          setError('No se pudieron obtener sugerencias de la IA. Por favor, inténtelo de nuevo más tarde.');
           toast({
            variant: 'destructive',
            title: 'Error de IA',
            description: 'No se pudieron obtener sugerencias de la IA en este momento.',
          });
        } finally {
          setIsLoading(false);
        }
      };
      fetchSuggestion();
    }
  }, [open, project, inputPayload, toast]);

  const renderLoadingState = () => (
    <div className="space-y-4">
      <Skeleton className="h-4 w-1/3" />
      <div className="space-y-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>
      <Skeleton className="h-4 w-1/4" />
      <div className="space-y-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    </div>
  );

  const renderSuggestion = () => {
    if (!suggestion) return null;
    return (
      <div className="space-y-6 text-sm">
        <div>
            <h3 className="font-semibold text-base mb-2 flex items-center gap-2"><Lightbulb className="h-5 w-5 text-primary" /> Acciones Sugeridas</h3>
            <ul className="list-disc list-inside space-y-2 pl-2">
                {suggestion.suggestedActions.map((action, index) => (
                    <li key={index}>{action}</li>
                ))}
            </ul>
        </div>
        <div>
            <h3 className="font-semibold text-base mb-2 flex items-center gap-2"><Bot className="h-5 w-5 text-primary"/> Razonamiento</h3>
            <p className="text-muted-foreground leading-relaxed">{suggestion.reasoning}</p>
        </div>
      </div>
    );
  };
  
  const renderError = () => (
    <Alert variant="destructive">
      <AlertTitle>Error</AlertTitle>
      <AlertDescription>{error}</AlertDescription>
    </Alert>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-headline text-2xl">
            Asistente de Seguimiento con IA
          </DialogTitle>
          <DialogDescription>
            Sugerencias inteligentes para su proyecto con{' '}
            <span className="font-semibold text-primary">{project?.clientName}</span>.
          </DialogDescription>
        </DialogHeader>
        <div className="py-4">
          {isLoading && renderLoadingState()}
          {error && renderError()}
          {!isLoading && !error && suggestion && renderSuggestion()}
        </div>
      </DialogContent>
    </Dialog>
  );
}
