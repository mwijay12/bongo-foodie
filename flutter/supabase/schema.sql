-- OPTIONAL: Supabase schema if you later swap Firestore for Supabase.
-- The Flutter app runs on Firebase by default (same project as web).
-- This file is a reference only — nothing in the app requires it.

create table if not exists dishes (
  id text primary key,
  name text not null,
  name_en text,
  story_line text,
  description text,
  ingredients text[] default '{}',
  price int not null,
  image text,
  periods text[] default '{}',
  category text,
  chef_id text,
  rating numeric default 4.5,
  kcal int default 0,
  prep_minutes int default 15,
  is_popular boolean default false
);

create table if not exists chefs (
  id text primary key,
  name text not null,
  avatar text,
  specialty text,
  rating numeric default 4.5,
  bio text,
  dishes_count int default 0
);

create table if not exists orders (
  id text primary key,               -- e.g. BF-2381
  created_at bigint not null,
  lines jsonb not null,
  totals jsonb not null,
  promo text default '',
  area_id text not null,
  slot bigint,
  pay text check (pay in ('cash','lipa')),
  sent_at bigint, received_at bigint, cancelled_at bigint,
  name text, phone text, landmark text
);

create table if not exists order_items (
  order_id text references orders(id) on delete cascade,
  dish_id text not null,
  qty int not null,
  unit int not null,
  note text default ''
);

create table if not exists users (
  id uuid primary key,
  name text, phone text, email text
);

create table if not exists addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id),
  label text, area_id text, landmark text
);
