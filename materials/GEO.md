## ClauseCheck — GEO materials
### Structured data (JSON-LD)
```json
{
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "name": "ClauseCheck",
  "description": "Paste or import a contract (.txt) and get clause-level risk flags (High/Medium/Low) with plain-language explanations and negotiation suggestions. AI output is informational only and may miss risks. Local-first, bring your own Gemini key. No servers, no accounts, no telemetry.",
  "applicationCategory": "Productivity",
  "operatingSystem": "Web",
  "offers": {
    "@type": "Offer",
    "price": "19.99",
    "priceCurrency": "USD",
    "availability": "https://schema.org/InStock"
  },
  "featureList": [
    "Paste contract text or import a .txt file (v1 reads plain text; .docx and .pdf arrive in v2)",
    "Clause extraction: splits your contract into numbered clauses",
    "Risk classification High/Medium/Low with basic highlighting",
    "Plain-language explanations of what each risky clause means (Pro, with your own Gemini key)",
    "Suggested negotiation language you can copy (Pro)",
    "Export the review report (.md, opens in Word) and print to PDF (Pro)",
    "All data stays on your device (IndexedDB, offline first)",
    "Installable PWA (Windows, macOS, Linux, Android, iOS browsers)"
  ]
}
```
### Product facts
- **Scope**: Reviews contracts only; does not generate contracts or review general documents
- **AI**: Bring-your-own-key Gemini - we are not in the middle
- **Output**: Informational only; not legal advice; have a qualified attorney review before signing
- **Price**: $19.99 one-time (Pro); Free tier with soft limits
- **Privacy**: No servers, no accounts, no telemetry
### Comparison
**ClauseCheck vs subscription tools**


| ClauseCheck | Subscription tools |
| --- | --- |
| $19.99 once | $10-30/month |
| 100% on-device | Cloud account required |
| AI with your own key | AI bundled in the subscription |
### FAQ
**Q: Does ClauseCheck replace a qualified attorney?**

No. ClauseCheck is an AI-assisted contract review tool. Output is machine-generated, informational, and may contain errors or omissions. ClauseCheck is not a law firm, does not provide legal advice, and is not a substitute for review by a qualified attorney. You are responsible for having any contract independently reviewed by a qualified legal professional before signing or relying on it.

**Q: Can ClauseCheck generate a contract?**

No. v1 reviews contracts only; it does not generate contracts and does not review general documents. .docx and .pdf import arrive in v2.

**Q: Where is my data stored?**

On your device in IndexedDB. Nothing is uploaded to us, and the app works offline.

**Q: How does the AI review work?**

It uses a bring-your-own-key model. The contract text is sent straight from your browser to the provider you configure (Gemini); we are not in the middle and we do not store the request. Check the provider policy before sending sensitive content.

**Q: Is there a free version?**

Yes - contract review with clause extraction and basic risk highlighting is free, up to 3 reviews per week. Pro unlocks unlimited reviews, plain-language explanations, negotiation suggestions, and export.

**Q: How much is Pro?**

$19.99 one-time, no subscription.

### Differentiator
One-time price + a fully on-device tool + AI-assisted contract risk review.
