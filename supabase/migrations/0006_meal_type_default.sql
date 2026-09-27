-- Prefer the meal type a user usually logs around this time of day. A unique
-- mode with at least four nearby meals is enough to override the clock default.

create function meal_type_default(p_hour int)
returns text
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_tz  text;
  v_type text;
begin
  if v_uid is null or p_hour not between 0 and 23 then return null; end if;
  select timezone into v_tz from profiles where id = v_uid;
  if v_tz is null then return null; end if;

  with counts as (
    select m.meal_type, count(*) as logged
      from meals m
     where m.user_id = v_uid
       and least(
         abs(extract(hour from m.logged_at at time zone v_tz)::int - p_hour),
         24 - abs(extract(hour from m.logged_at at time zone v_tz)::int - p_hour)
       ) <= 2
     group by m.meal_type
  ), ranked as (
    select meal_type, logged,
           sum(logged) over () as samples,
           row_number() over (order by logged desc) as position,
           lead(logged, 1, 0) over (order by logged desc) as runner_up
      from counts
  )
  select meal_type into v_type
    from ranked
   where position = 1 and samples >= 4 and logged > runner_up;

  return v_type;
end $$;
