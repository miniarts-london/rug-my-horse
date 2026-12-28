import { createHash, timingSafeEqual } from 'node:crypto';
import nodemailer from 'nodemailer';
import { SEND_HOUR, sendAll, ukHour } from '../lib/evening.mjs';

const hash = s => createHash('sha256').update(s).digest();

// Vercel calls this at 16:00 and 17:00 UTC. Only the one that falls at 5 pm in the UK sends, summer or winter.
export async function GET(request) {
  const { CRON_SECRET, GMAIL_USER, GMAIL_APP_PASSWORD, PEOPLE } = process.env;
  // Without the secret, anyone could make this send emails.
  if (!CRON_SECRET || !timingSafeEqual(hash(request.headers.get('authorization') ?? ''), hash(`Bearer ${CRON_SECRET}`)))
    return Response.json({ error: 'Not allowed' }, { status: 401 });

  const test = new URL(request.url).searchParams.has('test');
  if (!test && ukHour(Date.now()) !== SEND_HOUR) return Response.json({ skipped: 'Not 5 pm in the UK' });

  let people;
  try { people = JSON.parse(PEOPLE); } catch {}
  if (!GMAIL_USER || !GMAIL_APP_PASSWORD) return Response.json({ error: 'GMAIL_USER or GMAIL_APP_PASSWORD is missing' }, { status: 500 });
  if (!Array.isArray(people) || !people.length || !people.every(p => typeof p?.email === 'string' && typeof p.place === 'string'))
    return Response.json({ error: 'PEOPLE must be a list, each with an email and a place' }, { status: 500 });

  const mail = nodemailer.createTransport({ service: 'gmail', auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD.replaceAll(' ', '') } });
  const result = await sendAll(people, m => mail.sendMail({ from: { name: 'Horse rug', address: GMAIL_USER }, ...m }));
  return Response.json(result, { status: result.failed ? 500 : 200 });
}
