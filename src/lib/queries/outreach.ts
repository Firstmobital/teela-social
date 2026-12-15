import "server-only";
import { db } from "../db/sql";
import type { Contact } from "../outreach";

export async function loadOutreach(): Promise<Contact[]> {
  return db()<Contact[]>`
    select c.id, c.kind, c.source, c.name, c.handle, c.ig_url, c.outlet, c.role, c.beat, c.tier, c.priority,
           c.followers, c.city, c.focus, c.why, c.phone, c.manager, c.email, c.status, c.owner, c.notes,
           c.last_contacted_on::text as last_contacted_on, c.next_follow_up::text as next_follow_up,
           coalesce((select json_agg(json_build_object('on_date', l.on_date::text, 'channel', l.channel, 'note', l.note, 'by', m.email)
                                     order by l.on_date desc, l.created_at desc)
                     from social.outreach_log l left join social.members m on m.id = l.created_by
                     where l.contact_id = c.id), '[]'::json) as log
    from social.outreach_contacts c
    order by c.kind, c.name`;
}
