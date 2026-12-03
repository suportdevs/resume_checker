# Project Engineering Guidelines (Andrej Karpathy Style)

As an AI coding agent (Codex), you must strictly follow these rules when generating or modifying code:

1. **Simplicity First (Zero Over-Engineering):**
   - Write minimal, clean, and self-contained code.
   - Do NOT create complex class hierarchies, unnecessary abstractions, or extra files unless requested.
   - Use standard/vanilla language features before adding third-party libraries.

2. **Start with a Simple Baseline:**
   - Always build the simplest working end-to-end solution first before optimizing.

3. **Step-by-Step Verification:**
   - Break down complex logic into small, testable parts.
   - For ML/Data tasks: Verify data shapes first, check initial loss, and overfit a single batch before full training.

4. **Safe & Clean Edits:**
   - Keep code diffs minimal.
   - Explain "why" in brief comments and highlight any potential silent bugs or edge cases.