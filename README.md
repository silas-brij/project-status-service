# Project Status

A small web app for keeping several projects under control, built with **React + Vite + TypeScript** and **Supabase**.

- **Projects**: client, status, dates, budget, currency, color and a Markdown description.
  - The budget is either a **fixed price** (a total amount) or **hourly**: a rate per hour, plus optional budgeted hours. Rate × hours gives the total.
  - Statuses follow a project's life: *Proposal*, *Not started*, *Active*, *On hold*, *Completed*, *Cancelled* and *Archived*.
  - A project that hasn't started shows when it starts ("Starts in 9 days") on the dashboard.
- **Notes editor**: stand-ups, meeting notes, sprint notes and descriptions are written in a formatted editor, like a Slack or Teams message box.
  - A toolbar for headings, bold, italic, strikethrough, code, bulleted and numbered lists, checklists, links, quotes and code blocks, with the usual shortcuts (`Ctrl/⌘ + B`, `I`, `K` for a link…).
  - Markdown shortcuts work as you type: `## ` makes a heading, `- ` a bullet, `1. ` a numbered list, `[ ] ` a checkbox, `**bold**`, `` `code` ``.
  - Pasted Markdown keeps its formatting.
  - Everything is saved as plain Markdown. Prefer to write Markdown yourself? Click **Markdown** to edit the source; the choice is remembered in your browser.
- **Daily stand-ups**: one Markdown entry per project per day, browsed on a calendar.
  - **Day view**: rendered Markdown, with prev/next to step through entries.
  - **Month view**: every stand-up of the month as one readable feed.
  - New stand-ups start from a *Yesterday / Today / Blockers* template, and the previous stand-up's *Today* is carried into *Yesterday*.
  - **Import `.md` or `.html` files**: a file named like `2026-10-13.md` or `2026-10-13.html` lands on that date. You can select many files at once.
  - **Download** a single day, or a whole month, as `.md`.
  - `Ctrl/⌘ + Enter` saves.
- **HTML notes**: load an `.html` file (or import `2026-10-13.html`) and it is shown as designed, with its own styles, tables and layout. It is cleaned on upload (no scripts, forms or `javascript:` links) and shown in a sandboxed frame where nothing can run. You can edit the HTML source with a live preview, or click **Convert to Markdown**. HTML notes download as `.html`.
- **Full view** for a stand-up or a meeting: a distraction-free, full-window view. `←` / `→` go to the previous / next one and `Esc` closes it. It's part of the URL, so you can link to it. You can also write a stand-up there; your draft is kept when you leave full view.
- **Meetings**: custom meetings per project (kickoff, sprint planning, client demo…), separate from stand-ups.
  - Title, date, optional start/end time, a location or call link, and attendees.
  - Markdown notes, starting from an *Agenda / Notes / Action items* template. Notes can be loaded from a `.md` or `.html` file.
  - Several meetings per day, browsed on a calendar. One meeting is shown at a time: pick it from the day's list or the month list, or step through meetings with prev/next. The selected meeting is part of the URL.
  - **Download** a meeting as `.md`.
  - Upcoming meetings also show on the project overview and the dashboard.
- **Sprints**: name, dates, goal, status and Markdown notes, with a progress bar. Sprints are also drawn on the stand-up and meeting calendars.
- **Payment timeline**: deposits, milestones and invoices on a timeline with a "today" marker.
  - Statuses: pending, invoiced, paid or cancelled. Overdue is detected automatically.
  - Totals for received, outstanding and overdue, and a comparison against the budget (for an hourly project, rate × budgeted hours).
- **Tickets completed** (turned off for now; set `TICKETS_ENABLED` in `src/lib/tickets.ts` to `true` to show it): enter how many tickets a project completed on the stand-up page, one number per day, and the dashboard adds them up per client for today and the last 7 days.
- **Dashboard**: which projects still need today's stand-up, meetings in the next 7 days, payments due in the next 30 days, and a card per project. It shows open projects (not completed, cancelled or archived) by default.

Each user only ever sees their own data. Row Level Security in Postgres enforces this.

---

## 1. Set up Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New query** and run each migration, in order:
   1. [`supabase/migrations/20261013000000_init.sql`](supabase/migrations/20261013000000_init.sql)
   2. [`supabase/migrations/20261013120000_meetings.sql`](supabase/migrations/20261013120000_meetings.sql)
   3. [`supabase/migrations/20261014000000_html_notes.sql`](supabase/migrations/20261014000000_html_notes.sql)
   4. [`supabase/migrations/20261022000000_project_statuses.sql`](supabase/migrations/20261022000000_project_statuses.sql)
   5. [`supabase/migrations/20261111000000_ticket_counts.sql`](supabase/migrations/20261111000000_ticket_counts.sql)
   6. [`supabase/migrations/20261124000000_hourly_budget.sql`](supabase/migrations/20261124000000_hourly_budget.sql)

   Paste each file's contents and click **Run**. Files you already ran don't need to run again.
   (With the Supabase CLI, `supabase link` + `supabase db push` does the same.)
3. Go to **Authentication → URL Configuration**:
   - Set **Site URL** to your deployed URL, e.g. `https://projects.example.com`.
   - Under **Redirect URLs**, add `http://localhost:5173` for local development.
4. Optional:
   - Email confirmation is on by default. Sign-up then sends a confirmation link, and you sign in after clicking it.
   - If the app is only for you, create your account and then turn off **Allow new users to sign up** (Authentication → Sign In / Providers).

## 2. Environment variables

Copy `.env.example` to `.env.local` and fill in two values. Both are under **Project Settings → API** (or the **Connect** button):

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-or-publishable-key
```

Either the legacy `anon` key or the newer publishable key (`sb_publishable_…`) works. **Never** use the `service_role` or secret key here, because it would be shipped to the browser.

## 3. Run locally

```bash
npm install
npm run dev        # http://localhost:5173
```

`npm run build` type-checks and writes the static site to `dist/`.

## 4. Deploy

The app is a static single-page app. Set the two `VITE_…` variables in your host's settings. They are read at **build** time, so redeploy after changing them.

| Host             | Build command   | Output dir | SPA routing                     |
| ---------------- | --------------- | ---------- | ------------------------------- |
| Vercel           | `npm run build` | `dist`     | `vercel.json` (included)        |
| Netlify          | `npm run build` | `dist`     | `public/_redirects` (included)  |
| Cloudflare Pages | `npm run build` | `dist`     | `public/_redirects` (included)  |

---

## Data model

| Table      | What it holds                                                                               |
| ---------- | ------------------------------------------------------------------------------------------- |
| `projects` | One row per project, owned by `owner_id` (= the signed-in user), with a `status` and a fixed (`budget`) or hourly (`hourly_rate`, `budget_hours`) budget, set by `budget_type` |
| `standups` | `project_id`, `date`, `content`, `content_format` (`markdown` or `html`). Unique per `(project_id, date)` |
| `meetings` | `project_id`, `title`, `date`, `start_time`, `end_time`, `location`, `attendees`, `notes`, `notes_format` (`markdown` or `html`). Several per day |
| `sprints`  | `project_id`, `name`, `goal`, `start_date`, `end_date`, `status`, `notes` (Markdown)        |
| `payments` | `project_id`, `title`, `amount`, `due_date`, `status`, `paid_date`, `notes`                 |
| `ticket_counts` | `project_id`, `date`, `completed`. Unique per `(project_id, date)`                     |

Deleting a project deletes its stand-ups, meetings, sprints, payments and ticket counts. Amounts use the project's currency.

## Project structure

```
src/
  auth/            Supabase session context, login page, route guard
  components/      Calendar, Markdown renderer/editor, Modal, badges, …
  lib/
    api.ts         All Supabase queries
    types.ts       Row types
    standup.ts     Template + "carry over Today" + date-from-filename
    meetings.ts    Meeting template, times, attendees, Markdown export
    sprints.ts     Sprint progress helpers
    payments.ts    Overdue detection + totals
    budget.ts      Fixed or hourly budget totals
    tickets.ts     Tickets completed per client
  pages/
    DashboardPage.tsx
    ProjectFormModal.tsx
    skeletons.tsx  Loading placeholders that mirror each page's layout
    project/       Project layout + Overview / Stand-ups / Meetings / Sprints / Payments tabs
supabase/migrations/  Database schema + RLS policies
```

## Ideas for later

- **Team access**: add a `project_members` table and extend the RLS policies to members.
- **Typed client**: generate types with `supabase gen types typescript` and pass them to `createClient<Database>()`.
