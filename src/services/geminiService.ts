import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export interface WorkoutSuggestion {
  exerciseName: string;
  sets: number;
  reps: string;
  reasoning: string;
  tips: string[];
  method: string[];
}

export const geminiService = {
  async getDailyWorkout(userLevel: string, goals: string, recentLogs: any[], availableExercises: any[]): Promise<WorkoutSuggestion[]> {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `
        You are an expert fitness coach. Suggest a beginner weightlifting workout.
        
        USER CONTEXT:
        - Level: ${userLevel}
        - Goals: ${goals}
        
        RECENT HISTORY (Last 10 sets):
        ${JSON.stringify(recentLogs)}
        
        AVAILABLE EXERCISES (Use these exact names):
        ${JSON.stringify(availableExercises)}
        
        INSTRUCTIONS:
        1. Analyze the recent history to identify which muscle groups were worked.
        2. Avoid overworking the same muscle groups worked in the last 24-48 hours.
        3. Prioritize muscle groups that have been neglected or are fresh.
        4. Ensure a balanced full-body or split-based progression.
        5. IMPORTANT: You MUST only suggest exercises from the "AVAILABLE EXERCISES" list provided above. Use the exact names.
        6. For each exercise, provide a detailed "method" which is a step-by-step guide (array of strings) on how to perform the lift safely.
        7. Return a JSON array of exercises.
      `,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              exerciseName: { type: Type.STRING },
              sets: { type: Type.NUMBER },
              reps: { type: Type.STRING },
              reasoning: { type: Type.STRING },
              tips: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              method: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Step-by-step instructions for proper form"
              }
            },
            required: ["exerciseName", "sets", "reps", "reasoning", "tips", "method"]
          }
        }
      }
    });

    return JSON.parse(response.text || "[]");
  },

  async getAIGoals(currentLogs: any[]): Promise<{ shortTerm: string[]; longTerm: string[] }> {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Based on these workout logs: ${JSON.stringify(currentLogs)}, suggest 3 short-term and 2 long-term fitness goals.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            shortTerm: { type: Type.ARRAY, items: { type: Type.STRING } },
            longTerm: { type: Type.ARRAY, items: { type: Type.STRING } }
          },
          required: ["shortTerm", "longTerm"]
        }
      }
    });

    return JSON.parse(response.text || '{"shortTerm":[], "longTerm":[]}');
  }
};
