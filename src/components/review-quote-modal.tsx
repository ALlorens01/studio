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
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { FileText, CheckCircle, CircleAlert, Bot, Send } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { generateQuoteSummary, GenerateQuoteSummaryOutput } from '@/ai/flows/generate-quote-summary';
import type { Project } from '@/lib/types';

type ReviewQuoteModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project | null;
  onApproveQuote: (projectId: string) => void;
  onSendBackQuote: (projectId: string, feedback: string) => void;
};

export default function ReviewQuoteModal({
  open,
  onOpenChange,
  project,
  onApproveQuote,
  onSendBackQuote,
}: ReviewQuoteModalProps) {
  const [summary, setSummary] = useState<GenerateQuoteSummaryOutput | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const { toast } = useToast();

  useEffect(() => {
    if (open && project?.quoteFileName) {
      // Reset state on open
      setFeedback("");
      setError(null);
      setSummary(null);

      const fetchSummary = async () => {
        setIsLoading(true);
        try {
          // In a real app, you would fetch the file content from storage.
          // Here, we'll use the project details as mock content.
          const mockQuoteContent = `
            Cotización para: ${project.clientName}
            Título: ${project.quoteTitle}
            Valor Estimado: $${project.estimatedValue.toLocaleString()}
            Detalles: ${project.projectDetails}
            Interacciones: ${project.last3Interactions}
          `;

          const result = await generateQuoteSummary({ quoteContent: mockQuoteContent });
          setSummary(result);
        } catch (e) {
          console.error(e);
          setError('No se pudo generar el resumen de la cotización. Por favor, inténtelo de nuevo.');
          toast({
            variant: 'destructive',
            title: 'Error de IA',
            description: 'No se pudo resumir el documento de la cotización.',
          });
        } finally {
          setIsLoading(false);
        }
      };
      fetchSummary();
    }
  }, [open, project, toast]);

  const handleApprove = () => {
    if (project) {
      onApproveQuote(project.id);
    }
  };

  const handleSendBack = () => {
    if (project && feedback.trim()) {
      onSendBackQuote(project.id, feedback);
    } else {
        toast({
            variant: 'destructive',
            title: 'Feedback Requerido',
            description: 'Por favor, proporcione un motivo para enviar la cotización de vuelta.',
        });
    }
  };

  const renderLoadingState = () => (
    <div className="space-y-4">
      <Skeleton className="h-4 w-1/3" />
      <div className="space-y-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-4 w-full" />
      </div>
      <Skeleton className="h-4 w-1/4" />
      <div className="space-y-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    </div>
  );

  const renderSummary = () => {
    if (!summary) return null;
    return (
      <div className="space-y-4 text-sm">
        <Alert>
          <Bot className="h-4 w-4" />
          <AlertTitle>Resumen Generado por IA</AlertTitle>
          <AlertDescription>{summary.summary}</AlertDescription>
        </Alert>
        <div className="text-xs text-muted-foreground">{summary.progress}</div>
      </div>
    );
  };
  
  const renderError = () => (
    <Alert variant="destructive">
      <CircleAlert className="h-4 w-4" />
      <AlertTitle>Error</AlertTitle>
      <AlertDescription>{error}</AlertDescription>
    </Alert>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-headline text-2xl flex items-center gap-2">
            <FileText />
            Revisar Cotización para {project?.clientName}
          </DialogTitle>
          <DialogDescription>
            Revise el resumen generado por IA de la cotización: {project?.quoteFileName}
          </DialogDescription>
        </DialogHeader>
        <div className="py-4 space-y-4">
          <div className="min-h-[150px]">
            {isLoading && renderLoadingState()}
            {error && renderError()}
            {!isLoading && !error && summary && renderSummary()}
          </div>
          <div className="space-y-2">
            <Label htmlFor="feedback" className="font-semibold">Enviar de vuelta con Comentarios (si es necesario)</Label>
            <Textarea 
              id="feedback"
              placeholder="Ej: 'Por favor, ajuste el precio del ítem X e incluya nuestro acuerdo de servicio...'"
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
            <Button variant="destructive" onClick={handleSendBack} disabled={!feedback.trim()}>
                <Send className="mr-2 h-4 w-4" />
                Enviar de Vuelta para Revisión
            </Button>
            <Button onClick={handleApprove} disabled={isLoading || !!error}>
                <CheckCircle className="mr-2 h-4 w-4" />
                Aprobar Cotización
            </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
