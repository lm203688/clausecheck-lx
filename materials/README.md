# ClauseCheck
> AI-assisted contract review, local-first
Paste or import a contract (.txt) and get clause-level risk flags (High/Medium/Low) with plain-language explanations and negotiation suggestions. AI output is informational only and may miss risks. Local-first, bring your own Gemini key. No servers, no accounts, no telemetry.
## Features
- Paste contract text or import a .txt file (v1 reads plain text; .docx and .pdf arrive in v2)
- Clause extraction: splits your contract into numbered clauses
- Risk classification High/Medium/Low with basic highlighting
- Plain-language explanations of what each risky clause means (Pro, with your own Gemini key)
- Suggested negotiation language you can copy (Pro)
- Export the review report (.md, opens in Word) and print to PDF (Pro)
- All data stays on your device (IndexedDB, offline first)
- Installable PWA (Windows, macOS, Linux, Android, iOS browsers)
## Privacy
All data stays on your device. No servers, no accounts, no telemetry. AI features use your own key (Google Gemini (bring your own key)): requests go directly from your browser to the provider you configure. We are not in the middle.
## Pricing
- **Free**: Contract review with clause extraction and basic risk highlighting, up to 3 reviews per week
- Free includes up to 3 reviews per week.
- **Pro**: Everything in Free, unlimited reviews, plain-language explanations, negotiation suggestions, and export — $19.99.
## Install
- **PWA**: deploy to any static host and install from the browser.
- **Microsoft Store**: packaged via PWABuilder (MSIX).
## License
MIT.
