import sanitizeHtml from 'sanitize-html';
export function sanitizeCmsHtml(input:string){
  return sanitizeHtml(input,{allowedTags:['p','br','b','strong','em','i','u','s','ol','ul','li','h2','h3','h4','blockquote','a','table','thead','tbody','th','tr','td'],
    allowedAttributes:{a:['href','title']},allowedSchemes:['https','mailto','tel'],allowProtocolRelative:false});
}
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}
