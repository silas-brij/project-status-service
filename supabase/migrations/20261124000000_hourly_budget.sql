-- A project's budget is either a fixed total (`budget`) or an hourly rate with
-- optional budgeted hours; rate × hours then gives the total.
-- Existing projects become 'fixed' and keep their budget.

alter table public.projects
  add column budget_type text not null default 'fixed'
    constraint projects_budget_type_check check (budget_type in ('fixed', 'hourly')),
  add column hourly_rate numeric(14, 2)
    constraint projects_hourly_rate_check check (hourly_rate is null or hourly_rate >= 0),
  add column budget_hours numeric(10, 2)
    constraint projects_budget_hours_check check (budget_hours is null or budget_hours >= 0);
