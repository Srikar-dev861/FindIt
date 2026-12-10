# FindIt — Intelligent Campus Lost & Found Platform

<p align="center">
  <strong>Lost something? Find it. Found something? Return it.</strong>
</p>

FindIt is an AI-powered campus lost-and-found platform designed to help university students report lost belongings, discover found items, and securely recover their possessions.

Instead of relying on scattered WhatsApp groups, notice boards, or word of mouth, FindIt brings the entire lost-and-found process into one centralized platform.

## Problem Statement

Every day, students lose personal belongings such as ID cards, wallets, keys, electronic devices, books, and other essential items across campus.

Traditional lost-and-found systems have several limitations:

- Lost and found information is scattered across multiple platforms.
- Students struggle to discover whether someone has found their belongings.
- Manually comparing item descriptions and images is time-consuming.
- Anyone could falsely claim ownership of a found item.
- There is no structured recovery and verification process.

## Our Solution

FindIt provides an intelligent and centralized platform that connects students who have lost belongings with students who have found them.

The platform uses AI-assisted item analysis and matching to help identify potentially related lost and found reports.

**Our key differentiator is ownership verification.**

Finding a visually similar item is not enough. FindIt incorporates private identifying details and a verification workflow to help ensure that belongings are returned to their rightful owners.

## Core Features

### 1. Lost Item Reporting
- Report lost belongings with descriptions and images.
- Provide relevant item details and identifying information.
- Track the status of submitted reports.

### 2. Found Item Reporting
- Report belongings found anywhere on campus.
- Upload images and provide item descriptions.
- Make found-item information discoverable to other students.

### 3. AI-Powered Item Analysis
- Integrates Google Gemini for AI-assisted item analysis.
- Extracts useful information from item descriptions and images.
- Helps identify relevant item characteristics for matching.

### 4. Intelligent Matching
- Compare lost and found reports.
- Identify potentially matching belongings.
- Help students discover relevant reports.

### 5. Ownership Verification
- Use private identifying information to distinguish genuine owners.
- Support a structured claim and verification process.
- Reduce the possibility of fraudulent ownership claims.

### 6. Admin Management
- Provide staff with a centralized recovery workflow.
- Review ownership claims.
- Approve legitimate claims.
- Manage item recovery status.

### 7. Recovery Tracking
- Track the progress of reported items.
- Maintain visibility into the claim and recovery process.

## How It Works

1. **Report:** A student submits a lost-item or found-item report.
2. **Analyze:** AI assists in extracting relevant information.
3. **Match:** The platform identifies potentially related reports.
4. **Claim:** A student submits a claim for a matching item.
5. **Verify:** Ownership is checked using private identifying details.
6. **Approve:** Authorized staff review and approve the claim.
7. **Recover:** The item is returned to its rightful owner.

## Technology Stack

| Technology | Purpose |
|---|---|
| React / Next.js | Frontend application (use the framework configured in the repository) |
| Tailwind CSS | Styling and responsive UI |
| Google Gemini API | AI-assisted item analysis |
| Supabase | Database and backend services |
| Supabase Storage | Item image storage |
| Vercel | Application deployment |

## Project Structure

The following is a conceptual overview. Refer to the actual repository for the implemented directory structure.

```text
FindIt/
├── src/
│   ├── app/              # Application pages and routes
│   ├── components/       # Reusable UI components
│   ├── lib/              # API and service integrations
│   │   └── gemini.ts     # Gemini integration
│   └── ...
├── public/               # Static assets
├── supabase/             # Database configuration and migrations
├── .env.local            # Local environment variables
├── package.json
└── README.md
```

## Getting Started

### Prerequisites

- Node.js (LTS recommended)
- npm
- Google AI Studio API key
- Supabase project

### 1. Clone the Repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd FindIt
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env.local` file in the project root.

Add the credentials required by your application:

```env
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash

NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Use the exact Supabase variable names expected by your existing application. Add any additional server-side credentials required by your implementation.

**Important:** Never expose secret API keys or Supabase service-role credentials in frontend code or commit them to GitHub.

### 4. Run the Development Server

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

### 5. Build for Production

```bash
npm run build
npm run start
```

## Environment Configuration

| Variable | Description |
|---|---|
| `GEMINI_API_KEY` | Google Gemini API authentication |
| `GEMINI_MODEL` | Gemini model selection |
| Supabase URL | Supabase project endpoint |
| Supabase public key | Client-side Supabase authentication |

Keep all credentials in environment variables and configure production credentials separately in your deployment platform.

## Security & Privacy

FindIt handles information related to personal belongings and ownership claims.

The application should follow these principles:

- Keep private identifying details confidential.
- Enforce authorization on the server side.
- Restrict administrative operations to authorized staff.
- Apply appropriate Supabase Row Level Security (RLS) policies.
- Validate user inputs and uploaded files.
- Never expose sensitive ownership information in public item listings.

## Deployment

FindIt can be deployed using Vercel.

1. Push the project to GitHub.
2. Import the repository into Vercel.
3. Configure the required environment variables.
4. Deploy the application.
5. Verify authentication, database connectivity, AI integration, image uploads, matching, and recovery workflows.

## Future Improvements

Potential improvements include:

- Semantic item matching using embeddings.
- Vector search using pgvector.
- Email notifications for potential matches and claim updates.
- Improved AI-assisted matching accuracy.
- Recovery analytics and reporting.

These are planned enhancements, not claims about currently implemented functionality.

## Project Vision

FindIt aims to make campus lost-and-found systems smarter, faster, and more trustworthy.

We believe recovering a lost belonging should not depend on luck, endless messages, or manually searching through scattered information.

**One platform. Smarter matching. Verified ownership. Successful recovery.**

---

<p align="center">
  <strong>FindIt — Making Lost Things Found Again.</strong>
</p>
