/** A restricted read-only iCalendar fetcher. Never turn this into an open URL proxy. */
const approved = new Set([
  'calendar.google.com', 'calendar.googleusercontent.com',
  'outlook.office365.com','outlook.office.com','outlook.live.com',
  'fanshaweonline.ca','www.fanshaweonline.ca'
]);
export function validateCalendarUrl(input) {
  if(typeof input !== 'string' || input.length > 3500)throw new Error('Calendar link is invalid or too long.');
  const raw=input.trim().replace(/^webcal:\/\//i,'https://');
  let url;try{url=new URL(raw);}catch{throw new Error('Enter a complete HTTPS .ics subscription link.');}
  const hostname=url.hostname.toLowerCase();
  const permitted=approved.has(hostname)||hostname.endsWith('.brightspace.com');
  if(url.protocol!=='https:'||!permitted||url.username||url.password||url.port||url.hash)
    throw new Error('This provider is not supported. Use a Google, Outlook or approved Brightspace HTTPS iCalendar feed.');
  if(!url.pathname.toLowerCase().endsWith('.ics')&&!url.pathname.toLowerCase().includes('/ical/'))
    throw new Error('This is not an .ics feed. Copy the iCal subscription link, not the calendar page URL.');
  return url.href;
}
export async function fetchCalendarFeed(input, fetcher=fetch) {
  const url=validateCalendarUrl(input);
  // Hardcoded domains + redirects disabled prevent arbitrary local network reads.
  const response=await fetcher(url,{redirect:'error',signal:AbortSignal.timeout(9000),headers:{'Accept':'text/calendar'}});
  if(!response.ok)throw new Error(`Calendar provider returned HTTP ${response.status}. Check sharing permissions or refresh the feed link.`);
  const advertised=Number(response.headers.get('content-length')||0);
  if(advertised>1024*1024)throw new Error('Calendar feed exceeds 1 MB.');
  if(!response.body)throw new Error('The calendar provider returned no data.');
  const reader=response.body.getReader();const chunks=[];let length=0;
  try{
    while(true){const {done,value}=await reader.read();if(done)break;
      length+=value.byteLength;if(length>1024*1024)throw new Error('Calendar feed exceeds 1 MB.');
      chunks.push(value);
    }
  }finally{reader.releaseLock();}
  const buffer=Buffer.concat(chunks.map(v=>Buffer.from(v)));
  const content=buffer.toString('utf8');
  if(!content.includes('BEGIN:VCALENDAR')||!content.includes('END:VCALENDAR'))
    throw new Error('The link returned a web page rather than an iCalendar feed. Use the Secret address in iCal format.');
  return content;
}
