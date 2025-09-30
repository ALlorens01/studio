'use server';

/**
 * @fileOverview AI-powered tool to suggest personalized follow-up actions for sales projects.
 *
 * - suggestFollowUpActions - Analyzes project status and suggests follow-up actions.
 * - SuggestFollowUpActionsInput - Input type for the function.
 * - SuggestFollowUpActionsOutput - Return type for the function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const SuggestFollowUpActionsInputSchema = z.object({
  clientProfile: z
    .string()
    .describe('Detailed profile of the client, including industry, size, and key decision-makers.'),
  interactionHistory: z
    .string()
    .describe(
      'Summary of past interactions with the client, including dates, topics discussed, and sentiment.'
    ),
  projectDetails: z
    .string()
    .describe('Comprehensive details about the project, including scope, timeline, and quote amount.'),
  daysSinceLastInteraction: z.number().describe('Number of days since the last interaction with the client.'),
});

export type SuggestFollowUpActionsInput = z.infer<typeof SuggestFollowUpActionsInputSchema>;

const SuggestFollowUpActionsOutputSchema = z.object({
  suggestedActions: z
    .array(z.string())
    .describe('A list of suggested follow-up actions, tailored to the client and project.'),
  reasoning: z
    .string()
    .describe('A brief, concise explanation of why the actions are suggested.'),
});

export type SuggestFollowUpActionsOutput = z.infer<typeof SuggestFollowUpActionsOutputSchema>;

export async function suggestFollowUpActions(
  input: SuggestFollowUpActionsInput
): Promise<SuggestFollowUpActionsOutput> {
  return suggestFollowUpActionsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'suggestFollowUpActionsPrompt',
  input: {schema: SuggestFollowUpActionsInputSchema},
  output: {schema: SuggestFollowUpActionsOutputSchema},
  prompt: `Eres un asistente de ventas con IA, experto en sugerir acciones de seguimiento efectivas. Tu respuesta DEBE estar en español.

  Basado en el perfil del cliente, el historial de interacciones, los detalles del proyecto y el tiempo desde la última interacción, sugiere una lista de acciones de seguimiento. Proporciona un razonamiento breve y conciso para las sugerencias.

  Perfil del Cliente: {{{clientProfile}}}
  Historial de Interacciones: {{{interactionHistory}}}
  Detalles del Proyecto: {{{projectDetails}}}
  Días Desde la Última Interacción: {{{daysSinceLastInteraction}}}

  Considera lo siguiente al sugerir acciones:
  - Urgencia basada en el tiempo desde la última interacción.
  - Personalización basada en el perfil del cliente y el historial de interacciones.
  - Especificidades del proyecto y posibles obstáculos.

  Formatea tu respuesta como una lista de acciones sugeridas con una explicación clara para cada una. Mantén el razonamiento corto.
  `,
});

const suggestFollowUpActionsFlow = ai.defineFlow(
  {
    name: 'suggestFollowUpActionsFlow',
    inputSchema: SuggestFollowUpActionsInputSchema,
    outputSchema: SuggestFollowUpActionsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
