-- Medousa Developers Realty — initial schema
create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

-- ---------------------------------------------------------------- listings
create table if not exists listings (
  id               uuid primary key default gen_random_uuid(),
  listing_id       text unique,
  mls_number       text unique,
  slug             text not null unique,
  status           text not null default 'active'
                   check (status in ('active','coming_soon','pending','sold','withdrawn','inactive')),
  price            numeric(14,2),
  street_address   text not null,
  city             text not null,
  state            text not null default 'MI',
  zip_code         text not null,
  neighborhood     text,
  property_type    text,
  bedrooms         numeric(4,1),
  bathrooms        numeric(4,1),
  square_feet      integer,
  lot_size         text,
  year_built       integer,
  annual_taxes     numeric(12,2),
  description      text,
  features         text[] not null default '{}',
  latitude         numeric(9,6),
  longitude        numeric(9,6),
  waterfront       boolean,
  new_construction boolean,
  is_featured      boolean not null default false,
  is_published     boolean not null default true,
  is_demo          boolean not null default false,
  listing_date     date,
  open_house_date  date,
  open_house_time  text,
  review_flag      text,          -- e.g. 'missing_from_import'
  review_batch_id  uuid,
  last_import_batch_id uuid,
  last_imported_at timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists listings_status_idx on listings (status, is_published);
create index if not exists listings_city_idx on listings (lower(city));
create index if not exists listings_price_idx on listings (price);
create index if not exists listings_search_trgm on listings using gin
  ((coalesce(street_address,'') || ' ' || coalesce(city,'') || ' ' || coalesce(zip_code,'') || ' ' || coalesce(neighborhood,'')) gin_trgm_ops);

create table if not exists files (
  id           uuid primary key default gen_random_uuid(),
  filename     text not null,
  content_type text not null,
  size         integer not null,
  data         bytea not null,
  created_at   timestamptz not null default now()
);

create table if not exists listing_images (
  id         uuid primary key default gen_random_uuid(),
  listing_id uuid not null references listings(id) on delete cascade,
  url        text not null,
  alt        text,
  position   integer not null default 0,
  source     text not null default 'manual' check (source in ('manual','import','demo')),
  created_at timestamptz not null default now()
);
create index if not exists listing_images_listing_idx on listing_images (listing_id, position);

-- ---------------------------------------------------------------- inquiries
create table if not exists showing_requests (
  id                  uuid primary key default gen_random_uuid(),
  listing_uuid        uuid references listings(id) on delete set null,
  property_address    text not null,
  listing_ref         text,
  mls_number          text,
  full_name           text not null,
  email               text not null,
  phone               text not null,
  preferred_date      date not null,
  preferred_time      text not null,
  alt_date            date not null,
  alt_time            text not null,
  comments            text not null,
  status              text not null default 'new' check (status in ('new','contacted','scheduled','completed')),
  notes               text,
  notification_status text not null default 'pending' check (notification_status in ('pending','sent','failed')),
  notification_error  text,
  ip_hash             text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index if not exists showing_requests_created_idx on showing_requests (created_at desc);

create table if not exists seller_inquiries (
  id                  uuid primary key default gen_random_uuid(),
  kind                text not null default 'consultation' check (kind in ('consultation','valuation')),
  full_name           text not null,
  email               text not null,
  phone               text not null,
  property_address    text not null,
  property_type       text,
  timeline            text,
  comments            text,
  status              text not null default 'new' check (status in ('new','contacted','scheduled','completed')),
  notes               text,
  notification_status text not null default 'pending' check (notification_status in ('pending','sent','failed')),
  notification_error  text,
  ip_hash             text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create table if not exists contact_inquiries (
  id                  uuid primary key default gen_random_uuid(),
  kind                text not null default 'contact' check (kind in ('contact','consultation')),
  full_name           text not null,
  email               text not null,
  phone               text,
  interest            text,
  preferred_contact   text,
  message             text not null,
  status              text not null default 'new' check (status in ('new','contacted','scheduled','completed')),
  notes               text,
  notification_status text not null default 'pending' check (notification_status in ('pending','sent','failed')),
  notification_error  text,
  ip_hash             text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

-- ---------------------------------------------------------------- admin
create table if not exists admins (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique,
  name          text,
  password_hash text not null,
  session_version integer not null default 1,
  created_at    timestamptz not null default now(),
  last_login_at timestamptz
);

-- key/value settings: brokerage information, site content, launch state
create table if not exists settings (
  key         text primary key,
  value       jsonb not null,
  verified    boolean not null default false,
  verified_by text,
  verified_at timestamptz,
  updated_at  timestamptz not null default now()
);

create table if not exists legal_documents (
  slug              text primary key,
  title             text not null,
  summary           text,
  body              text not null default '',
  file_id           uuid references files(id) on delete set null,
  sort_order        integer not null default 0,
  reviewed_broker   boolean not null default false,
  reviewed_counsel  boolean not null default false,
  reviewed_by       text,
  reviewed_at       timestamptz,
  updated_at        timestamptz not null default now()
);

-- ---------------------------------------------------------------- imports
create table if not exists import_batches (
  id               uuid primary key default gen_random_uuid(),
  filename         text not null,
  file_type        text not null,
  file_size        integer not null,
  status           text not null default 'draft'
                   check (status in ('draft','committed','rolled_back','failed','discarded')),
  headers          jsonb not null default '[]',
  mapping          jsonb not null default '{}',
  total_rows       integer not null default 0,
  summary          jsonb,
  report           jsonb,
  error            text,
  created_by       text,
  created_at       timestamptz not null default now(),
  committed_at     timestamptz,
  rolled_back_at   timestamptz
);

create table if not exists import_rows (
  id          uuid primary key default gen_random_uuid(),
  batch_id    uuid not null references import_batches(id) on delete cascade,
  row_number  integer not null,
  raw         jsonb not null,
  edited      jsonb not null default '{}',
  excluded    boolean not null default false,
  analysis    jsonb,
  outcome     text,
  listing_uuid uuid
);
create index if not exists import_rows_batch_idx on import_rows (batch_id, row_number);

create table if not exists import_errors (
  id          uuid primary key default gen_random_uuid(),
  batch_id    uuid not null references import_batches(id) on delete cascade,
  row_number  integer,
  field       text,
  message     text not null,
  created_at  timestamptz not null default now()
);

-- remembers which website field each spreadsheet header was mapped to
create table if not exists import_column_memory (
  header_norm text primary key,
  field       text not null,
  updated_at  timestamptz not null default now()
);

create table if not exists listing_snapshots (
  id          uuid primary key default gen_random_uuid(),
  batch_id    uuid not null references import_batches(id) on delete cascade,
  listing_uuid uuid not null,
  existed     boolean not null,
  data        jsonb,
  images      jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists listing_snapshots_batch_idx on listing_snapshots (batch_id);

-- ---------------------------------------------------------------- logs
create table if not exists audit_log (
  id         bigserial primary key,
  actor      text,
  action     text not null,
  entity     text,
  entity_id  text,
  details    jsonb,
  created_at timestamptz not null default now()
);

create table if not exists email_log (
  id         bigserial primary key,
  kind       text not null,
  recipient  text not null,
  subject    text not null,
  status     text not null,
  error      text,
  provider_id text,
  ref_table  text,
  ref_id     uuid,
  created_at timestamptz not null default now()
);

create table if not exists rate_limits (
  key          text not null,
  window_start timestamptz not null,
  count        integer not null default 0,
  primary key (key, window_start)
);

-- ---------------------------------------------------------------- Row Level Security
-- The application connects with a privileged server-side role. RLS is enabled on every
-- table so that Supabase's public "anon"/"authenticated" API roles cannot read customer
-- records or admin data. Only published, non-private listing data is readable publicly.
do $$
declare t text;
begin
  foreach t in array array['listings','listing_images','files','showing_requests','seller_inquiries',
    'contact_inquiries','admins','settings','legal_documents','import_batches','import_rows',
    'import_errors','import_column_memory','listing_snapshots','audit_log','email_log','rate_limits']
  loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on all tables in schema public from anon';
    execute 'grant select on listings, listing_images to anon';
    if not exists (select 1 from pg_policies where policyname = 'public_read_published_listings') then
      execute $p$create policy public_read_published_listings on listings for select to anon
               using (is_published and status in ('active','coming_soon','pending','sold'))$p$;
      execute $p$create policy public_read_listing_images on listing_images for select to anon
               using (exists (select 1 from listings l where l.id = listing_id and l.is_published))$p$;
    end if;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on all tables in schema public from authenticated';
  end if;
end $$;
