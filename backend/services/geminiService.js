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

const generateAICodingQuestion = async (
    topic,
    difficulty = "Medium",
    language = "python",
    materialContext = null
) => {
    try {
        const materialSection = materialContext
            ? `
        Base the coding problem primarily on this learning material:
        - Title: ${materialContext.title}
        - Type: ${materialContext.type || "Resource"}
        - Description: ${materialContext.description || "N/A"}
        ${materialContext.resourceUrl ? `- Reference URL: ${materialContext.resourceUrl}` : ""}
        `
            : "";

        const prompt = `
        Generate 1 ${difficulty}-level programming coding question about "${topic}" in ${language}.
        ${materialSection}
        The problem MUST read input from standard input (stdin) and print the final answer to standard output (stdout).

        Return ONLY valid JSON in this exact format:
        {
            "title": "Short problem title",
            "questionText": "Full clear problem statement including input and output format.",
            "constraints": "e.g., 1 <= N <= 10^4",
            "starterCode": "Clean starter template in ${language} reading stdin and printing result.",
            "solutionCode": "Complete, working, accurate solution code in ${language} that passes all sample and hidden test cases.",
            "suggestedMarks": ${difficulty === "Hard" ? 15 : difficulty === "Medium" ? 10 : 5},
            "explanation": "Brief approach explanation",
            "testCases": [
                {
                    "input": "sample input 1",
                    "expectedOutput": "exact stdout 1",
                    "isHidden": false,
                    "explanation": "Why this output is expected"
                },
                {
                    "input": "sample input 2",
                    "expectedOutput": "exact stdout 2",
                    "isHidden": false,
                    "explanation": "Why this output is expected"
                },
                {
                    "input": "hidden edge case 1",
                    "expectedOutput": "exact stdout 3",
                    "isHidden": true,
                    "explanation": ""
                },
                {
                    "input": "hidden edge case 2",
                    "expectedOutput": "exact stdout 4",
                    "isHidden": true,
                    "explanation": ""
                },
                {
                    "input": "hidden edge case 3",
                    "expectedOutput": "exact stdout 5",
                    "isHidden": true,
                    "explanation": ""
                }
            ]
        }

        Rules:
        - Provide EXACTLY 2 sample test cases (isHidden: false) and 3 hidden test cases (isHidden: true).
        - Every expectedOutput must be 100% mathematically accurate for the given input.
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

        if (!result || !result.questionText || !Array.isArray(result.testCases) || result.testCases.length < 2) {
            throw new Error("Invalid coding question structure from Gemini AI");
        }

        return result;
    } catch (error) {
        console.error("Gemini AI Coding Error:", error.message);
        throw new Error("Unable to generate AI coding question");
    }
};

const generateSolutionForCodingQuestion = async (question) => {
    try {
        const sampleTests = (question.testCases || [])
            .map((tc, i) => `Test ${i + 1}: Input="${tc.input}" -> Expected="${tc.expectedOutput}"`)
            .join("\n");

        const prompt = `
        Write the complete, accurate, working solution code in ${question.language || "python"} for this programming problem.
        It must read from stdin and print the exact expected output to stdout.

        Title: ${question.topic}
        Problem: ${question.questionText}
        Constraints: ${question.constraints || "N/A"}
        Starter Code:
        ${question.starterCode || ""}
        Test Cases:
        ${sampleTests}

        Return ONLY the raw ${question.language || "python"} source code with NO Markdown fences and NO extra explanation.
        `;

        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt
        });

        const raw = (response.text || "").trim();
        return raw
            .replace(/^```(?:[a-zA-Z0-9+#-]+)?\s*/i, "")
            .replace(/\s*```$/, "")
            .trim();
    } catch (error) {
        console.error("Gemini AI Solution Error:", error.message);
        return "";
    }
};

module.exports = { generateAIQuestions, generateAICodingQuestion, generateSolutionForCodingQuestion };