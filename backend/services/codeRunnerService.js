const vm = require("vm");

const normalizeOutput = (str = "") =>
    String(str)
        .replace(/\r\n/g, "\n")
        .trim()
        .split("\n")
        .map((line) => line.trimEnd())
        .join("\n");

const runJavaScriptInSandbox = (code, input = "", timeoutMs = 2000) => {
    return new Promise((resolve) => {
        const outputs = [];
        let stderr = "";

        const sandbox = {
            console: {
                log: (...args) => outputs.push(args.map(String).join(" ")),
                error: (...args) => {
                    stderr += args.map(String).join(" ") + "\n";
                }
            },
            __INPUT__: String(input),
            require: (mod) => {
                if (mod === "fs") {
                    return {
                        readFileSync: () => String(input)
                    };
                }
                throw new Error(`Module "${mod}" is disabled in the sandbox`);
            }
        };

        try {
            const context = vm.createContext(sandbox);
            const script = new vm.Script(code, { filename: "solution.js" });
            script.runInContext(context, { timeout: timeoutMs });
            resolve({
                stdout: outputs.join("\n"),
                stderr: stderr.trim(),
                error: stderr.trim() || null
            });
        } catch (err) {
            resolve({
                stdout: outputs.join("\n"),
                stderr: err.message || "Runtime error",
                error: err.message || "Runtime error"
            });
        }
    });
};

const PISTON_LANGUAGE_MAP = {
    python: { language: "python", version: "3.10.0", filename: "main.py" },
    javascript: { language: "javascript", version: "18.15.0", filename: "main.js" },
    java: { language: "java", version: "15.0.2", filename: "Main.java" }
};

const runWithPiston = async (language, code, input = "") => {
    const spec = PISTON_LANGUAGE_MAP[language];
    if (!spec) {
        return { stdout: "", stderr: `Unsupported language: ${language}`, error: `Unsupported language: ${language}` };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);

    try {
        const response = await fetch("https://emkc.org/api/v2/piston/execute", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
                language: spec.language,
                version: spec.version,
                files: [{ name: spec.filename, content: code }],
                stdin: String(input)
            })
        });

        if (!response.ok) {
            throw new Error(`Code runner returned HTTP ${response.status}`);
        }

        const data = await response.json();
        const run = data.run || {};
        const compileErr = data.compile?.stderr || "";
        return {
            stdout: run.stdout || "",
            stderr: (compileErr + (run.stderr || "")).trim(),
            error: (run.code !== 0 && run.code !== undefined) ? (compileErr || run.stderr || "Runtime error") : null
        };
    } catch (err) {
        return {
            stdout: "",
            stderr: err.message || "Unable to reach code execution service",
            error: err.message || "Unable to reach code execution service"
        };
    } finally {
        clearTimeout(timer);
    }
};

const evaluateCodeAgainstTests = async (language, code, testCases = []) => {
    const safeLang = (language || "python").toLowerCase();
    const safeCode = String(code || "").trim();

    const results = [];
    for (let i = 0; i < testCases.length; i++) {
        const tc = testCases[i];
        if (!safeCode) {
            results.push({
                index: i + 1,
                input: tc.isHidden ? "[Hidden]" : tc.input,
                expectedOutput: tc.isHidden ? "[Hidden]" : tc.expectedOutput,
                actualOutput: "",
                passed: false,
                isHidden: Boolean(tc.isHidden),
                error: "No code submitted"
            });
            continue;
        }

        let execResult;
        if (safeLang === "javascript") {
            execResult = await runJavaScriptInSandbox(safeCode, tc.input);
        } else {
            execResult = await runWithPiston(safeLang, safeCode, tc.input);
        }

        const actual = normalizeOutput(execResult.stdout);
        const expected = normalizeOutput(tc.expectedOutput);
        const passed = !execResult.error && actual === expected;

        results.push({
            index: i + 1,
            input: tc.isHidden ? "[Hidden]" : tc.input,
            expectedOutput: tc.isHidden ? "[Hidden]" : tc.expectedOutput,
            actualOutput: tc.isHidden ? (passed ? "[Matched]" : "[Mismatch]") : actual,
            passed,
            isHidden: Boolean(tc.isHidden),
            error: execResult.error || null
        });
    }

    const passedCount = results.filter((r) => r.passed).length;
    return {
        results,
        passedCount,
        totalCount: results.length
    };
};

module.exports = { evaluateCodeAgainstTests };
