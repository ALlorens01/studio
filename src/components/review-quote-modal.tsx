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
import { FileText, CheckCircle, CircleAlert, Bot } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { generateQuoteSummary, GenerateQuoteSummaryOutput } from '@/ai/flows/generate-quote-summary';
import type { Project } from '@/lib/types';

// Mock function to simulate file to data URI conversion
const fileToDataUri = async (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
        resolve(reader.result as string);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
};

type ReviewQuoteModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project | null;
  onApproveQuote: (projectId: string) => void;
};

export default function ReviewQuoteModal({
  open,
  onOpenChange,
  project,
  onApproveQuote,
}: ReviewQuoteModalProps) {
  const [summary, setSummary] = useState<GenerateQuoteSummaryOutput | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (open && project?.quoteFileName) {
      const fetchSummary = async () => {
        setIsLoading(true);
        setError(null);
        setSummary(null);

        try {
          // In a real app, you would fetch the file from storage.
          // Here, we'll create a mock PDF file object.
          const mockPdfBlob = new Blob(['Mock PDF content for ' + project.quoteFileName], { type: 'application/pdf' });
          const mockPdfFile = new File([mockPdfBlob], project.quoteFileName, { type: 'application/pdf' });

          const dataUri = await fileToDataUri(mockPdfFile);

          const result = await generateQuoteSummary({ quoteDocumentDataUri: dataUri });
          setSummary(result);
        } catch (e) {
          console.error(e);
          setError('Failed to generate quote summary. Please try again.');
          toast({
            variant: 'destructive',
            title: 'AI Error',
            description: 'Could not summarize the quote document.',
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
          <AlertTitle>AI-Generated Summary</AlertTitle>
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
            Review Quote for {project?.clientName}
          </DialogTitle>
          <DialogDescription>
            Review the AI-generated summary of the quote: {project?.quoteFileName}
          </DialogDescription>
        </DialogHeader>
        <div className="py-4 min-h-[150px]">
          {isLoading && renderLoadingState()}
          {error && renderError()}
          {!isLoading && !error && summary && renderSummary()}
        </div>
        <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
                Close
            </Button>
            <Button onClick={handleApprove} disabled={isLoading || !!error}>
                <CheckCircle className="mr-2 h-4 w-4" />
                Approve Quote
            </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
