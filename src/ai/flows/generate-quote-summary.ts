'use server';

/**
 * @fileOverview This flow generates a concise summary of a quote document.
 *
 * - generateQuoteSummary - A function that generates the quote summary.
 * - GenerateQuoteSummaryInput - The input type for the generateQuoteSummary function.
 * - GenerateQuoteSummaryOutput - The return type for the generateQuoteSummary function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateQuoteSummaryInputSchema = z.object({
  quoteDocumentDataUri: z
    .string()
    .describe(
      "The quote document, as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."
    ),
});
export type GenerateQuoteSummaryInput = z.infer<typeof GenerateQuoteSummaryInputSchema>;

const GenerateQuoteSummaryOutputSchema = z.object({
  summary: z.string().describe('A concise summary of the quote document.'),
  progress: z.string().describe('Progress of the quote summarization process.'),
});
export type GenerateQuoteSummaryOutput = z.infer<typeof GenerateQuoteSummaryOutputSchema>;

export async function generateQuoteSummary(input: GenerateQuoteSummaryInput): Promise<GenerateQuoteSummaryOutput> {
  return generateQuoteSummaryFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generateQuoteSummaryPrompt',
  input: {schema: GenerateQuoteSummaryInputSchema},
  output: {schema: GenerateQuoteSummaryOutputSchema},
  prompt: `You are an AI assistant helping sales representatives summarize quote documents.

  Please provide a concise summary of the key information in the quote document, including:
  - Pricing
  - Payment terms
  - Main offerings

  Quote Document: {{media url=quoteDocumentDataUri}}
  Summary: `,
});

const generateQuoteSummaryFlow = ai.defineFlow(
  {
    name: 'generateQuoteSummaryFlow',
    inputSchema: GenerateQuoteSummaryInputSchema,
    outputSchema: GenerateQuoteSummaryOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return {
      ...output!,
      progress: 'Generated initial summary of key quote information.',
    };
  }
);
