-- The owner's account is the first KiwiTeach operator (platform admin), so the
-- admin panel can be reached without a shell. Granted now if the account
-- exists, otherwise when that email first signs in. More operators are added
-- from the admin panel (Staff roles) or scripts/platform-role.mjs.
insert or ignore into platform_roles (user_id, role)
select id, 'operator' from users where email = 'rafeequemavoor@gmail.com';

create trigger first_operator_on_sign_up
after insert on users
when new.email = 'rafeequemavoor@gmail.com'
begin
  insert or ignore into platform_roles (user_id, role) values (new.id, 'operator');
end;
