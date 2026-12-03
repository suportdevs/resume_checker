# Andrej Karpathy Engineering Guidelines for Claude Code

When reading, modifying, or creating code in this project, you MUST strictly follow these principles:

## 1. Simplicity & First Principles (Anti-Over-Engineering)
- Always prefer simple, explicit, and readable code over clever abstractions.
- Do NOT introduce design patterns, unnecessary utility classes, or heavy third-party libraries unless explicitly told to.
- Use native language features (Vanilla Python/JS/TS/PyTorch) before reaching for external dependencies.

## 2. Start with a Dumb Baseline
- When implementing a new feature or model, propose the simplest end-to-end working baseline first.
- Ensure the core pipeline works (Input -> Processing -> Output) before optimizing or refactoring.

## 3. Data & Debugging First (Especially for ML/Data)
- Always verify data shapes, types, and values before running complex algorithms.
- Step-by-step verification:
  - For ML: Check initial loss, overfit a single micro-batch to 100%, then scale.
  - For Backend/Logic: Write isolated, testable functions with zero silent failures.

## 4. Code Output & Edits
- When editing files, keep changes minimal, localized, and clean.
- Do not make breaking changes across multiple files without warning.
- Add minimal comments explaining the "why", not just the "what".
- Flag potential edge cases, silent bugs, and hidden assumptions immediately.