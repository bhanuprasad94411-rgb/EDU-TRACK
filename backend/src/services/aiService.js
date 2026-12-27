/**
 * AI Question Generation Service
 * Supports Google Gemini API, OpenAI API, and an intelligent deterministic fallback
 * when credentials are absent or the external AI service is temporarily unavailable.
 * Never exposes API keys to the frontend.
 */

const buildPrompt = ({ courseTitle, topicTitle, subtopic, difficulty, count, materialContext }) => {
  const focus = subtopic ? `${topicTitle} (subtopic: ${subtopic})` : topicTitle;
  const contextSection = materialContext
    ? `\nUse the following uploaded learning material excerpt to ground the questions accurately:\n---\n${materialContext.slice(0, 6000)}\n---\n`
    : '';

  return `You are an expert academic assessment designer for the course "${courseTitle}".
Generate exactly ${count} unique multiple-choice questions (MCQs) on the topic "${focus}" at "${difficulty}" difficulty level.${contextSection}

STRICT OUTPUT REQUIREMENTS:
- Return ONLY a valid JSON array (no markdown fences, no commentary).
- Each item in the array MUST have this exact structure:
{
  "questionText": "Clear, unambiguous question text",
  "options": ["Option A", "Option B", "Option C", "Option D"],
  "correctAnswerIndex": 0,
  "explanation": "Concise explanation of why the correct option is right",
  "difficulty": "${difficulty}"
}
- Provide exactly 4 distinct options per question.
- "correctAnswerIndex" must be an integer from 0 to 3.
- Ensure questions test real conceptual understanding appropriate for ${difficulty} level.`;
};

const parseJsonArray = (rawText) => {
  if (!rawText) throw new Error('Empty response from AI provider.');
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const start = cleaned.indexOf('[');
  const end = cleaned.lastIndexOf(']');
  if (start === -1 || end === -1) {
    throw new Error('AI response did not contain a valid JSON array.');
  }
  const parsed = JSON.parse(cleaned.slice(start, end + 1));
  if (!Array.isArray(parsed)) throw new Error('Parsed AI response is not an array.');
  return parsed;
};

const normalizeQuestions = (items, difficulty, providerLabel) =>
  items
    .filter((q) => q && q.questionText && Array.isArray(q.options) && q.options.length === 4)
    .map((q) => {
      const idx = Number(q.correctAnswerIndex);
      return {
        questionText: String(q.questionText).trim(),
        options: q.options.map((o) => String(o).trim()),
        correctAnswerIndex: Number.isInteger(idx) && idx >= 0 && idx <= 3 ? idx : 0,
        explanation: String(q.explanation || 'Review the topic learning material for a deeper explanation.').trim(),
        difficulty: ['Easy', 'Medium', 'Hard'].includes(q.difficulty) ? q.difficulty : difficulty,
        aiProvider: providerLabel,
      };
    });

const callGemini = async (prompt) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is not configured');

  const candidates = [
    process.env.GEMINI_MODEL || 'gemini-3.8-flash',
    'gemini-3.8-flash',
    'gemini-2.5-flash',
  ].filter((m, idx, arr) => m && arr.indexOf(m) === idx);

  let lastError = null;
  for (const model of candidates) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.6 },
      }),
    });

    if (res.ok) {
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      return parseJsonArray(text);
    }

    const errText = await res.text();
    let cleanMsg = errText.slice(0, 180);
    try {
      const parsed = JSON.parse(errText);
      cleanMsg = parsed?.error?.message || cleanMsg;
    } catch (_e) {
      // keep raw snippet
    }
    lastError = new Error(`Gemini API (${model}, ${res.status}): ${cleanMsg}`);
    // Only retry next model on 404 (model unavailable)
    if (res.status !== 404) break;
  }

  throw lastError || new Error('Gemini API request failed');
};

const callOpenAI = async (prompt) => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('OPENAI_API_KEY is not configured');
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.6,
      messages: [
        { role: 'system', content: 'You are an expert academic MCQ generator. Output valid JSON arrays only.' },
        { role: 'user', content: prompt },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI API error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content || '';
  return parseJsonArray(text);
};

const QUESTION_TEMPLATES = {
  Easy: [
    (focus, course) => ({
      questionText: `Which statement best defines the primary purpose of ${focus} in ${course}?`,
      options: [
        `To organize logic and solve problems systematically within ${focus}`,
        `To completely replace the underlying hardware architecture`,
        `To disable error handling and input validation permanently`,
        `To prevent code reuse across modules`,
      ],
      correctAnswerIndex: 0,
      explanation: `${focus} is a foundational concept in ${course} designed to structure logic cleanly and solve problems reliably.`,
    }),
    (focus) => ({
      questionText: `When first learning ${focus}, what is the most recommended best practice?`,
      options: [
        `Skip fundamentals and immediately memorize advanced edge cases`,
        `Understand core syntax, rules, and practice with small focused examples`,
        `Avoid testing code until the entire application is finished`,
        `Hardcode every input value to avoid dynamic behavior`,
      ],
      correctAnswerIndex: 1,
      explanation: `Building a solid grasp of core rules with small, verifiable examples leads to faster mastery of ${focus}.`,
    }),
    (focus) => ({
      questionText: `Which of the following is commonly considered a key benefit of applying ${focus} properly?`,
      options: [
        `Higher runtime crashes and unpredictable outputs`,
        `Complete elimination of documentation needs`,
        `Improved readability, maintainability, and correctness`,
        `Mandatory manual memory allocation on every line`,
      ],
      correctAnswerIndex: 2,
      explanation: `Properly applied ${focus} directly improves readability, maintainability, and overall correctness.`,
    }),
    (focus) => ({
      questionText: `What typically happens when a fundamental rule of ${focus} is violated?`,
      options: [
        `The program always executes twice as fast`,
        `Syntax or logical errors occur during compilation or execution`,
        `The database automatically rewrites the specification`,
        `No observable effect can ever happen`,
      ],
      correctAnswerIndex: 1,
      explanation: `Violating core rules of ${focus} commonly causes syntax errors, runtime exceptions, or subtle logical bugs.`,
    }),
    (focus) => ({
      questionText: `Which resource type is most effective for reviewing the basics of ${focus}?`,
      options: [
        `Structured topic notes paired with hands-on practice exercises`,
        `Unverified random configuration files`,
        `Deprecated binary installers without documentation`,
        `Blank production logs`,
      ],
      correctAnswerIndex: 0,
      explanation: `Combining structured notes with active hands-on exercises reinforces recall and practical skill in ${focus}.`,
    }),
  ],
  Medium: [
    (focus) => ({
      questionText: `In a real-world implementation involving ${focus}, which trade-off should developers evaluate first?`,
      options: [
        `Balancing clarity and maintainability against performance requirements`,
        `Choosing variable names based solely on alphabetical order`,
        `Disabling all logging in development environments`,
        `Avoiding modular decomposition for larger teams`,
      ],
      correctAnswerIndex: 0,
      explanation: `Effective use of ${focus} weighs readability and maintainability alongside runtime efficiency and scalability.`,
    }),
    (focus) => ({
      questionText: `Why is validating edge cases especially important when working with ${focus}?`,
      options: [
        `Edge cases can safely be ignored in production software`,
        `Empty, null, or boundary inputs often expose hidden logic flaws`,
        `Modern runtimes automatically fix all logic bugs`,
        `Edge cases only affect UI color palettes`,
      ],
      correctAnswerIndex: 1,
      explanation: `Boundary conditions and unexpected inputs are the most frequent sources of defects in ${focus}-based logic.`,
    }),
    (focus) => ({
      questionText: `Which debugging strategy is most efficient when a ${focus} workflow produces unexpected results?`,
      options: [
        `Delete the module and rewrite everything blindly`,
        `Randomly change multiple unrelated parameters at once`,
        `Isolate a minimal reproducible example and inspect intermediate states`,
        `Ignore the failing test until release day`,
      ],
      correctAnswerIndex: 2,
      explanation: `Isolating a minimal reproducible case and inspecting intermediate state pinpoints root causes quickly.`,
    }),
    (focus) => ({
      questionText: `How does proper abstraction complement ${focus} inside a growing codebase?`,
      options: [
        `It hides unnecessary complexity while exposing clear, reusable interfaces`,
        `It forces every component to share mutable global state`,
        `It duplicates business logic across every controller`,
        `It prevents automated unit testing`,
      ],
      correctAnswerIndex: 0,
      explanation: `Clear abstractions encapsulate implementation details in ${focus}, enabling safe reuse and easier testing.`,
    }),
    (focus) => ({
      questionText: `Which metric best indicates that a team's use of ${focus} is healthy over time?`,
      options: [
        `Total number of lines of code added per day`,
        `Low defect rate, clear test coverage, and predictable performance`,
        `Frequency of emergency hotfixes`,
        `Number of commented-out legacy blocks`,
      ],
      correctAnswerIndex: 1,
      explanation: `Low defect rates, solid tests, and predictable performance indicate maintainable mastery of ${focus}.`,
    }),
  ],
  Hard: [
    (focus) => ({
      questionText: `When scaling a system that relies heavily on ${focus}, which bottleneck pattern should you anticipate first?`,
      options: [
        `Compounded complexity, unintended coupling, or exponential cost under peak load`,
        `Too many unit tests executing in under a second`,
        `Excessive clarity in API contracts`,
        `Strict separation of concerns between layers`,
      ],
      correctAnswerIndex: 0,
      explanation: `At scale, subtle coupling and algorithmic or resource bottlenecks in ${focus} compound rapidly under peak traffic.`,
    }),
    (focus) => ({
      questionText: `How would you ensure reliability when refactoring a critical legacy module built on ${focus}?`,
      options: [
        `Deploy directly to production without staging validation`,
        `Remove existing error checks to simplify the diff`,
        `Add characterization tests first, refactor incrementally, and monitor regressions`,
        `Avoid peer review to accelerate merging`,
      ],
      correctAnswerIndex: 2,
      explanation: `Characterization tests lock down existing behavior so ${focus} refactoring can proceed incrementally and safely.`,
    }),
    (focus) => ({
      questionText: `In an automated assessment evaluating mastery of ${focus}, what distinguishes an advanced scenario from a basic recall question?`,
      options: [
        `Asking for exact dictionary spelling of a term`,
        `Requiring multi-step diagnosis, constraint analysis, and trade-off justification`,
        `Using longer sentences without changing the underlying logic`,
        `Providing only one plausible option`,
      ],
      correctAnswerIndex: 1,
      explanation: `Advanced mastery of ${focus} is demonstrated by analyzing constraints, diagnosing failures, and justifying trade-offs.`,
    }),
    (focus) => ({
      questionText: `Which architectural practice best prevents silent failure modes related to ${focus}?`,
      options: [
        `Swallowing all exceptions with empty catch blocks`,
        `Explicit invariants, structured error propagation, and deterministic fallback behavior`,
        `Relying exclusively on manual QA once per quarter`,
        `Storing secrets directly in client bundles`,
      ],
      correctAnswerIndex: 1,
      explanation: `Explicit invariants and structured error handling surface issues early rather than letting ${focus} fail silently.`,
    }),
    (focus) => ({
      questionText: `When optimizing a high-throughput ${focus} pipeline, which step should precede any code optimization?`,
      options: [
        `Rewriting the entire service in a different language`,
        `Profiling with representative workloads to measure actual bottlenecks`,
        `Removing database indexes to save disk space`,
        `Increasing timeouts indefinitely`,
      ],
      correctAnswerIndex: 1,
      explanation: `Evidence-based profiling prevents premature optimization and targets the true bottleneck inside ${focus}.`,
    }),
  ],
};

const extractKeywords = (text = '') => {
  const stop = new Set([
    'about', 'above', 'after', 'again', 'along', 'among', 'being', 'between', 'could',
    'during', 'every', 'first', 'found', 'great', 'having', 'including', 'into', 'large',
    'never', 'other', 'should', 'since', 'small', 'still', 'study', 'their', 'there',
    'these', 'thing', 'think', 'those', 'through', 'under', 'using', 'where', 'which',
    'while', 'within', 'without', 'would', 'years',
  ]);
  const counts = new Map();
  const words = text.toLowerCase().match(/\b[a-z][a-z0-9_-]{4,}\b/g) || [];
  for (const w of words) {
    if (stop.has(w)) continue;
    counts.set(w, (counts.get(w) || 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([w]) => w);
};

const generateFallbackQuestions = ({ courseTitle, topicTitle, subtopic, difficulty, count, materialContext }) => {
  const focus = subtopic ? `${topicTitle} – ${subtopic}` : topicTitle;
  const templates = QUESTION_TEMPLATES[difficulty] || QUESTION_TEMPLATES.Medium;
  const keywords = extractKeywords(materialContext);
  const generated = [];

  for (let i = 0; i < count; i += 1) {
    const base = templates[i % templates.length](focus, courseTitle);
    const variantSuffix = i >= templates.length ? ` (Scenario ${Math.floor(i / templates.length) + 1})` : '';
    const keywordNote =
      keywords.length > 0 && i === 0
        ? ` Consider concepts highlighted in the attached material such as "${keywords.slice(0, 3).join('", "')}".`
        : '';

    generated.push({
      questionText: `${base.questionText}${variantSuffix}`,
      options: base.options,
      correctAnswerIndex: base.correctAnswerIndex,
      explanation: `${base.explanation}${keywordNote}`,
      difficulty,
      aiProvider: 'fallback-smart-generator',
    });
  }

  return generated;
};

const generateMCQs = async ({
  courseTitle,
  topicTitle,
  subtopic = '',
  difficulty = 'Medium',
  count = 3,
  materialContext = '',
}) => {
  const safeCount = Math.min(Math.max(Number(count) || 3, 1), 15);
  const provider = (process.env.AI_PROVIDER || 'auto').toLowerCase();
  const prompt = buildPrompt({ courseTitle, topicTitle, subtopic, difficulty, count: safeCount, materialContext });

  const errors = [];

  if (provider === 'gemini' || (provider === 'auto' && process.env.GEMINI_API_KEY)) {
    try {
      const items = await callGemini(prompt);
      const normalized = normalizeQuestions(items, difficulty, 'gemini').slice(0, safeCount);
      if (normalized.length > 0) {
        return { questions: normalized, providerUsed: 'gemini', fallbackUsed: false };
      }
    } catch (err) {
      errors.push(err.message);
    }
  }

  if (provider === 'openai' || (provider === 'auto' && process.env.OPENAI_API_KEY)) {
    try {
      const items = await callOpenAI(prompt);
      const normalized = normalizeQuestions(items, difficulty, 'openai').slice(0, safeCount);
      if (normalized.length > 0) {
        return { questions: normalized, providerUsed: 'openai', fallbackUsed: false };
      }
    } catch (err) {
      errors.push(err.message);
    }
  }

  // Graceful fallback so instructors can always generate, edit, review, and approve MCQs
  const fallbackQuestions = generateFallbackQuestions({
    courseTitle,
    topicTitle,
    subtopic,
    difficulty,
    count: safeCount,
    materialContext,
  });

  return {
    questions: fallbackQuestions,
    providerUsed: 'fallback-smart-generator',
    fallbackUsed: true,
    notice:
      errors.length > 0
        ? `External AI unavailable (${errors[0]}). Generated using the built-in smart template engine. Please review before approving.`
        : 'No external AI API key configured. Generated using the built-in smart template engine (set GEMINI_API_KEY or OPENAI_API_KEY in backend/.env for live LLM generation). Please review before approving.',
  };
};

module.exports = { generateMCQs };
