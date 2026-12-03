// Seed a TEST database (never point this at real data): node tests/seed.js <dataDir> <rows>
// Creates 3 businesses, owner/manager/staff/viewer logins (password pass1234) and <rows> leads.
const path=require('path'),fs=require('fs'),crypto=require('crypto');
const repo=path.join(__dirname,'..');
const {createCore}=require(repo+'/public/js/core.js');
const hash=(pw,salt=crypto.randomBytes(16).toString('hex'))=>salt+':'+crypto.scryptSync(String(pw),salt,64).toString('hex');
const dir=process.argv[2], N=+process.argv[3]||1000; fs.mkdirSync(dir,{recursive:true});
const db={};const core=createCore(db,{hash});
db.users.push({id:'u_admin',name:'Admin',username:'admin',email:'admin@rarevo.local',role:'super',businessId:'',password:hash('admin123'),createdAt:Date.now()});
const sup=db.users[0];
(async()=>{
 const H=(m,p,b)=>core.handle(m,p,b,sup).then(r=>{if(r.status>=400)throw new Error(p+' '+JSON.stringify(r.body));return r.body;});
 const bizs=[];
 for(const [n,ind,st] of [['Varrun Bags','Retail','active'],['Promo Gifts','Gifting','onboarding'],['MeatHub','Food','paused']]){const b=(await H("POST","/businesses",{name:n,industry:ind,status:st})).business;bizs.push(b);}
 const b=bizs[0];
 const sh=(await H('POST','/sheets',{businessId:b.id,name:'Leads',columns:[{name:'City',type:'text'},{name:'Interest',type:'select',options:['Website','SEO','Marketing']}]}));
 for(const [n,r] of [['Ravi Owner','owner'],['Maya Manager','manager'],['Sam Staff','staff'],['Vik Viewer','viewer']]) await H('POST','/users',{name:n,role:r,businessId:b.id,password:'pass1234'});
 const cities=['Hyderabad','Pune','Delhi','Mumbai','Chennai'],st=['New','Contacted','Interested','Won','Lost'];
 const rows=[];for(let i=0;i<N;i++)rows.push({name:'Lead '+i,phone:'9'+String(100000000+i),email:'lead'+i+'@x.com',status:st[i%5],priority:['High','Medium','Low'][i%3],source:'Import',data:{},followUp:i%50===0?Date.now()+i*1000:null});
 const t=Date.now(); for(let i=0;i<rows.length;i+=5000) await H('POST','/rows/bulk',{sheetId:sh.id,rows:rows.slice(i,i+5000),dedupe:false});
 console.log('insert ms',Date.now()-t);
 db.users.forEach(u=>u.mustChange=false);
 fs.writeFileSync(path.join(dir,'db.json'),JSON.stringify(db));
 console.log('seeded',db.rows.length,'rows',db.businesses.length,'biz');
})().catch(e=>{console.error(e);process.exit(1)});
