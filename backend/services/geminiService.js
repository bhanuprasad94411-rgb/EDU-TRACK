const { GoogleGenAI } = require("@google/genai");

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

const generateAIQuestions = async (
    topic,
    count = 5,
    difficulty = "Medium",
    materialContext = null
) => {
    try {
        const materialSection = materialContext
            ? `
        Base the questions primarily on the following learning material:
        - Title: ${materialContext.title}
        - Type: ${materialContext.type || "Resource"}
        - Description: ${materialContext.description || "N/A"}
        ${materialContext.resourceUrl ? `- Reference URL: ${materialContext.resourceUrl}` : ""}
        `
            : "";

        const prompt = `
        Generate ${count} ${difficulty}-level multiple-choice questions about ${topic}.
        ${materialSection}
        Return ONLY valid JSON in this format:
        {
            "questions": [
                {
                    "questionText": "Question here",
                    "options": [
                        "Option A",
                        "Option B",
                        "Option C",
                        "Option D"
                    ],
                    "correctAnswer": 0,
                    "explanation": "Explanation here",
                    "difficulty": "${difficulty}"
                }
            ]
        }

        Rules:
        - Each question must have exactly 4 options.
        - correctAnswer must be an index from 0 to 3.
        - Difficulty must match: ${difficulty}.
        - Questions must be educational and accurate.
        - Do not include Markdown formatting.
        `;

        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt
        });

        const rawText = (response.text || "").trim();
        const cleanedText = rawText
            .replace(/^```(?:json)?\s*/i, "")
            .replace(/\s*```$/, "")
            .trim();

        const result = JSON.parse(cleanedText);

        if (!result || !Array.isArray(result.questions)) {
            throw new Error("Invalid JSON structure from Gemini AI");
        }

        return result.questions;

    } catch (error) {
        console.error("Gemini AI Error:", error.message);
        throw new Error("Unable to generate AI questions");
    }
};

module.exports = { generateAIQuestions };