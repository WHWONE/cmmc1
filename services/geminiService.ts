import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export async function analyzeCodeWithGemini(
  code: string,
  fileName: string,
  userQuery: string
): Promise<string> {
  try {
    const prompt = `
    You are a world-class Senior React and TypeScript Engineer.
    The user has a file named "${fileName}".
    
    CODE CONTENT:
    \`\`\`
    ${code}
    \`\`\`

    USER QUERY:
    "${userQuery}"

    Please analyze the code and the query. If the user mentions an error, diagnose it and provide a fixed version of the code or a strategy to fix it.
    Be precise, technical, and concise. Use markdown for your response.
    `;

    // Using gemini-3-pro-preview for complex coding reasoning
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingBudget: 4096 }, // Allocate budget for debugging/reasoning
      }
    });

    return response.text || "No response generated.";
  } catch (error: any) {
    console.error("Gemini API Error:", error);
    return `Error diagnosing code: ${error.message || "Unknown error"}`;
  }
}