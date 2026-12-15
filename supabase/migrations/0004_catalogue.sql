-- Phase C: the public catalogue (destinations, hotels, rooms, local partners) lives in the database.
--
-- Sample listings exist before their real owners sign up, so owner_id may be null. A listing with no
-- owner can only be changed by an admin: every owner check compares owner_id = auth.uid(), which is
-- never true for null. Rows marked is_sample are placeholder content to delete before launch.

alter table properties alter column owner_id drop not null;
alter table businesses alter column owner_id drop not null;

alter table destinations add column is_sample boolean not null default false;
alter table destinations add column sort_order int not null default 0;

alter table properties add column is_sample boolean not null default false;
alter table properties add column sort_order int not null default 0;
-- Guest reviews shown on the hotel page. Real reviews get their own table once bookings are live (phase D).
alter table properties add column reviews jsonb not null default '[]'::jsonb
  check (jsonb_typeof(reviews) = 'array');

alter table businesses add column is_sample boolean not null default false;
alter table businesses add column sort_order int not null default 0;

-- Stable short key for a room ("deluxe-river"), used in booking links. Unique within its hotel.
alter table room_types add column code text;
create unique index room_types_code on room_types (property_id, code) where code is not null;

create index properties_destination on properties (destination_slug) where status = 'live';
create index businesses_destination on businesses (destination_slug) where status = 'live';
create index offers_business on offers (business_id);
create index room_types_property on room_types (property_id);
