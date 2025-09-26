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
  prompt: `You are an AI-powered sales assistant, skilled at suggesting effective follow-up actions.

  Based on the client profile, interaction history, project details, and time since last interaction, suggest a list of follow-up actions. Provide a brief and concise reasoning for the suggestions.

  Client Profile: {{{clientProfile}}}
  Last 3 Interactions: {{{interactionHistory}}}
  Project Details: {{{projectDetails}}}
  Days Since Last Interaction: {{{daysSinceLastInteraction}}}

  Consider the following when suggesting actions:
  - Urgency based on time since last interaction.
  - Personalization based on client profile and interaction history.
  - Project specifics and potential roadblocks.

  Format your response as a list of suggested actions with a clear explanation for each. Keep the reasoning short.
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
