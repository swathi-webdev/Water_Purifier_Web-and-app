# AquaPure Daily Instagram Automation (n8n Setup Guide)

This workflow automatically picks **one unposted AquaPure product per day** from Google Sheets, generates an Instagram caption & hashtags with **Gemini** (or Groq), generates a product promo image via **Hugging Face Inference API**, uploads it to **Cloudinary**, publishes it via the **official Meta Instagram Graph API**, updates Google Sheets, and logs success or failure.

---

## 1. Google Sheets Setup

1. Create a Google Sheet named `AquaPure Instagram Catalog`.
2. Rename the first tab to **`Products`** and import `n8n/aquapure-products-sheet-template.csv`.
   Exact required columns:
   - `Product ID`
   - `Product Name`
   - `Category`
   - `Price`
   - `Description`
   - `Image Prompt`
   - `Generated Caption`
   - `Image URL`
   - `Posting Status` (`Pending`, `Posted`, or `Failed`)
   - `Posting Date` (`YYYY-MM-DD`)
3. Create a second tab named **`Logs`** and import `n8n/aquapure-logs-sheet-template.csv`:
   - `Timestamp`
   - `Product ID`
   - `Product Name`
   - `Step`
   - `Status`
   - `Instagram Media ID`
   - `Error Message`
4. Copy your Google Sheet ID from the URL (`https://docs.google.com/spreadsheets/d/<GOOGLE_SHEET_DOCUMENT_ID>/edit`).

---

## 2. n8n Environment Variables & Credentials

Set these environment variables inside your n8n instance (Docker `.env`, n8n Cloud Variables, or host environment):

| Variable | Purpose |
|---|---|
| `GOOGLE_SHEET_DOCUMENT_ID` | ID of your `AquaPure Instagram Catalog` spreadsheet |
| `GEMINI_API_KEY` | Google AI Studio Gemini API key (`generateContent`) |
| `HUGGINGFACE_API_TOKEN` | Hugging Face User Access Token (Read / Inference scope) |
| `CLOUDINARY_CLOUD_NAME` | Your Cloudinary Cloud Name |
| `CLOUDINARY_UPLOAD_PRESET` | Unsigned upload preset name created in Cloudinary |
| `META_IG_BUSINESS_ACCOUNT_ID` | Instagram Professional/Business Account ID linked to a Facebook Page |
| `META_INSTAGRAM_ACCESS_TOKEN` | Long-lived Meta Graph API token with `instagram_basic` & `instagram_content_publish` |

### Using Groq Instead of Gemini (Optional)
If you prefer Groq, change the URL in the **Generate Caption & Hashtags** node to:
- `POST https://api.groq.com/openai/v1/chat/completions`
- Header: `Authorization: Bearer {{ $env.GROQ_API_KEY }}`
- Body: `{"model": "llama-3.1-8b-instant", "messages": [{"role": "user", "content": $json.captionPrompt}]}`
- And read `choices[0].message.content` inside **Parse & Validate Caption**.

---

## 3. Importing the Workflow into n8n

1. Open n8n → **Workflows → Add workflow → Import from File**.
2. Select `n8n/aquapure-instagram-daily-workflow.json`.
3. Open each Google Sheets node (`Read Products from Google Sheets`, `Google Sheets: Mark Product Posted`, `Log Success to Google Sheets`, `Google Sheets: Mark Product Failed`, `Log Failure / Skip to Google Sheets`) and attach your **Google Sheets OAuth2** credential.
4. Click **Test workflow** once to verify every node end-to-end before toggling **Active** for daily 9:00 AM execution.

---

## 4. Safety Guarantees Built Into the Workflow

- **One post per day**: `Select One Unposted Product` checks whether any row already has `Posting Status = Posted` with today's ISO date (`YYYY-MM-DD`); if yes, it skips safely.
- **No duplicate posting**: Only rows where `Posting Status` is not `Posted` are eligible.
- **No false success claims**: The workflow only marks `Posting Status = Posted` when Meta's `/media_publish` response returns a real Instagram Media `id`. Any HTTP failure or empty response branches cleanly to `Build Failure / Skip Log Entry`, updates status to `Failed`, and writes the error message into the `Logs` sheet.
