// A daily calendar event, sent as a real file because iPhones may not open one made inside the page.
// `start` is the first reminder in the phone's own time, such as 20261230T170000. It has no time zone,
// so the reminder stays at the same clock time.
export function GET(request) {
  const url = new URL(request.url), start = url.searchParams.get('start') ?? '';
  const [, y, mo, d, h, mi] = (/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)00$/.exec(start) ?? []).map(Number);
  const stamp = date => date.toISOString().replace(/[-:]|\.\d+Z/g, '');
  const at = new Date(Date.UTC(y, mo - 1, d, h, mi));
  if (Number.isNaN(at.getTime()) || stamp(at) !== start) return new Response('Bad start time', { status: 400 });
  const title = "Check tonight's rug", page = url.origin + '/';
  const file = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Horse rug//EN', 'BEGIN:VEVENT', `UID:${start}@horse-rug`,
    `DTSTAMP:${stamp(new Date())}Z`, `DTSTART:${start}`, `DTEND:${stamp(new Date(at.getTime() + 10 * 60000))}`, 'RRULE:FREQ=DAILY',
    'TRANSP:TRANSPARENT', `SUMMARY:${title}`, `DESCRIPTION:${page}`, `URL:${page}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${title}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  return new Response(file, { headers: { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': 'inline; filename="horse-rug-reminder.ics"' } });
}
