const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const context=vm.createContext({URL,atob,TextDecoder});
for(const file of ['scripts/email/gmail-message.js','scripts/email/email-actions.js','scripts/email/email-matcher.js'])
 vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context);
const {GmailMessage,EmailMatcher}=context;
const job={id:'shop',role:'Software Engineer Intern',company:'Example Shop',url:'https://jobs.example.com/1',status:'Applied',savedAt:'2026-10-01T00:00:00Z'};
const promo={subject:'Deals on hidden gems',from:'"Example Shop" <deals@shop.example.com>',receivedAt:'2026-11-28T00:00:00Z',snippet:'Shop deals now.'};
const plain=text=>({mimeType:'text/plain',body:{data:Buffer.from(text).toString('base64url')}});
test('plain-text parts that contain HTML markup are reduced to visible words',()=>{
 const html='<!--[if mso]><table role="presentation"><tr><td><a href="https://shop.example.com/?ref=1"><img alt="Example Shop"></a></td></tr></table><![endif]--> Shop deals now.';
 const text=GmailMessage.bodyText(plain(html));
 assert.doesNotMatch(text,/role|presentation|<table/);
 assert.match(text,/Shop deals now/);
 assert.equal(EmailMatcher.analyze({...promo,bodyText:text},[job]),null);
 const ordinary='Hi Kyle,\nThanks for your note <recruiter@example.com>.\nRole: Software Engineer Intern';
 assert.equal(GmailMessage.bodyText(plain(ordinary)),ordinary.replace(/\s+/g,' '));
});
test('shopping wording from a saved employer is not treated as application activity',()=>{
 for(const bodyText of ['Limited-time offer on Example Shop devices.','Find the perfect gift. Every offer ends soon.','Download the Example Shop app.'])
  assert.equal(EmailMatcher.analyze({...promo,bodyText},[job]),null,bodyText);
});
test('employer emails with application wording still reach review',()=>{
 for(const bodyText of ['Following up on your application with Example Shop.','Your interview with Example Shop is confirmed for Tuesday.','Our hiring team at Example Shop has a question about the Software Engineer Intern position.','Example Shop recruiter checking in about your candidacy.'])
  assert.ok(EmailMatcher.analyze({...promo,subject:'Example Shop update',bodyText},[job]),bodyText);
});
test('Promotions-tab emails count only with explicit status wording',()=>{
 const update={...promo,subject:'Example Shop update',bodyText:'Following up on your application with Example Shop.'};
 assert.ok(EmailMatcher.analyze(update,[job]));
 assert.equal(EmailMatcher.analyze({...update,promotional:true},[job]),null);
 const rejection={...update,promotional:true,bodyText:'Our team has decided not to move forward with your Software Engineer Intern application at Example Shop.'};
 assert.equal(EmailMatcher.analyze(rejection,[job]).status,'Rejected');
});
