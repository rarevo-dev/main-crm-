/* RAREVO CRM — shared data core.
   Runs on the Node server (data/db.json) and in the browser demo (localStorage).
   Roles:  super = System admin (RAREVO, sees everything)
           owner = Business admin (client, manages one business + its staff)
           staff = sees only records assigned to them
   handle(method, path, body, user) -> Promise<{status, body}> */
(function (root) {
  'use strict';
  const STATUSES = ['New', 'Contacted', 'Interested', 'Meeting set', 'Negotiation', 'Won', 'Lost', 'Junk', 'Repeated'];
  const PRIOS = ['Hot', 'Warm', 'Cold'];
  const PRIO_OLD = { high: 'Hot', medium: 'Warm', low: 'Cold' };   // older records used High / Medium / Low
  const COLORS = ['red', 'orange', 'yellow', 'green', 'blue', 'purple'];
  const ROLES = ['super', 'owner', 'manager', 'staff', 'viewer'];
  const BSTATUS = ['active', 'onboarding', 'paused', 'revoked'];
  const BUILTIN = ['name', 'phone', 'email', 'source', 'status', 'priority', 'owner', 'added', 'followUp', 'closed', 'price', 'notes', 'budget'];
  // ---------- business categories: main category → business types, each with its own master-sheet template ----------
  // cols: [name, type, options?]  (type: text | number | price | date | select).  src: lead sources added for this category.
  const T = (n, t, o) => o ? [n, t, o] : [n, t];
  const BASE_SRC = ['WhatsApp', 'Meta Ads', 'Instagram', 'Facebook', 'Google Ads', 'Website', 'Referral', 'Walk-in', 'Phone call', 'Email', 'Manual', 'Import'];
  // cats: Category dropdown options → keywords (the option name itself always matches); prods: Product / service options.
  // cols: only a couple of extra columns per category (value + stage); rep: how the category report reads.
  const BIZ_CATS = [
    { k: 'fashion', n: 'Fashion & Lifestyle', subs: ['Dresses', 'Bags', 'Shoes', 'Jewellery', 'Boutique'], src: ['Amazon', 'Flipkart', 'Meesho', 'Myntra', 'Shopify store'],
      cats: { Dresses: 'dress,kurti,saree,gown,lehenga,top,jeans,shirt,tshirt,t-shirt', Bags: 'bag,tote,sling,backpack,clutch,purse,handbag,wallet', Shoes: 'shoe,sneaker,sandal,heel,slipper,boot,footwear', Jewellery: 'jewellery,jewelry,ring,necklace,earring,bangle,bracelet,chain,pendant', Boutique: 'boutique,designer,stitching,tailor,custom' },
      prods: ['Tote bag', 'Sling bag', 'Backpack', 'Clutch', 'Handbag', 'Kurti', 'Saree', 'Sneakers', 'Earrings'],
      cols: [T('Order value', 'price'), T('Order status', 'select', ['Enquiry', 'Order placed', 'Shipped', 'Delivered', 'Returned', 'Cancelled'])], rep: { unit: 'Orders', val: 'Order value', pipe: 'Order status' } },
    { k: 'beauty', n: 'Beauty & Cosmetics', subs: ['Skincare', 'Makeup', 'Salon', 'Perfumes'], src: ['Nykaa', 'Amazon', 'Justdial', 'Google Maps'],
      cats: { Skincare: 'skin,skincare,serum,cream,facewash,face wash,sunscreen,moisturizer,acne', Makeup: 'makeup,lipstick,foundation,kajal,mascara,bridal makeup', Salon: 'salon,haircut,hair,facial,waxing,spa,manicure,pedicure,threading', Perfumes: 'perfume,fragrance,deo,deodorant,attar,body mist' },
      prods: ['Facial', 'Haircut', 'Bridal makeup', 'Serum', 'Sunscreen', 'Lipstick', 'Perfume'],
      cols: [T('Order value', 'price'), T('Appointment date', 'date')], rep: { unit: 'Orders / bookings', val: 'Order value' } },
    { k: 'electronics', n: 'Electronics', subs: ['Mobiles', 'Laptops', 'Gadgets'], src: ['Amazon', 'Flipkart', 'Justdial', 'Google Maps'],
      cats: { Mobiles: 'mobile,phone,iphone,samsung,redmi,oneplus,vivo,oppo,smartphone', Laptops: 'laptop,macbook,notebook,dell,hp,lenovo,asus,acer', Gadgets: 'gadget,earbuds,headphone,smartwatch,watch,speaker,charger,tablet,ipad,camera' },
      prods: ['iPhone', 'Samsung phone', 'Laptop', 'MacBook', 'Earbuds', 'Smartwatch'],
      cols: [T('Budget', 'price'), T('Purchase type', 'select', ['New', 'Exchange', 'EMI', 'Repair'])], rep: { unit: 'Orders', val: 'Budget', pipe: 'Purchase type' } },
    { k: 'food', n: 'Food & Beverage', subs: ['Restaurants', 'Cafes', 'Bakeries'], src: ['Zomato', 'Swiggy', 'Google Maps', 'Justdial'],
      cats: { Restaurants: 'restaurant,dinner,lunch,biryani,thali,party,catering,buffet', Cafes: 'cafe,coffee,tea,shake,sandwich,pizza,burger', Bakeries: 'bakery,cake,pastry,cookies,bread,birthday cake,cupcake' },
      prods: ['Birthday cake', 'Catering', 'Party booking', 'Table booking', 'Coffee', 'Pizza'],
      cols: [T('Order value', 'price'), T('Order type', 'select', ['Dine-in', 'Takeaway', 'Delivery', 'Catering', 'Party booking'])], rep: { unit: 'Orders', val: 'Order value', pipe: 'Order type' } },
    { k: 'marketing', n: 'Marketing & Advertising', subs: ['Digital Marketing', 'SEO', 'Social Media', 'Ads'], src: ['LinkedIn', 'Justdial', 'Clutch', 'Upwork'], same: 1,
      // tested on real marketing-agency leads: call results (busy, junk, no response) match nothing and stay empty
      cats: { Website: 'website,websites,webiste,websiste,web,webpage,web page,web site,web development,wordpress,landing page,ecommerce site,e-commerce,domain,hosting,web design', 'Digital Marketing': 'digital marketing,marketing,lead generation,promotion,promotions,performance marketing,seo,google ranking', 'Meta / Google Ads': 'meta ads,facebook ads,instagram ads,google ads,ad campaign,ads campaign,ppc,paid ads', 'Social Media': 'social media,instagram,reels,ugc,content creation,page management,facebook page,youtube channel,insta page', 'Design & Branding': 'graphic design,logo,branding,brand identity,poster,brochure,catalog design,design', Video: 'video shoot,ad film,product video,videos,video', 'App Development': 'mobile app,app development,android app,ios app,application development,software', 'Job / Collaboration': 'looking for job,job vacancy,job,jobs,freelance,freelancer,video editor,video editing,editor,developer,internship,hiring,resume,collaborate,collaboration', 'Bag enquiry': 'bag,bags,tote,sling,wallet,handbag,purse,clutch' },
      prods: ['Website', 'SEO', 'Social media management', 'Meta Ads', 'Google Ads', 'Branding'],
      pkw: { Website: 'website,landing page,wordpress,shopify', SEO: 'seo,ranking,google ranking,keywords', 'Social media management': 'social media,instagram,reels,posts,facebook page', 'Meta Ads': 'meta ads,facebook ads,instagram ads,leads campaign', 'Google Ads': 'google ads,ppc,search ads', Branding: 'branding,logo,brand identity' },
      cols: [], rep: { unit: 'Leads' } },
    { k: 'realestate', n: 'Real Estate', subs: ['Property Sales', 'Rentals', 'Builders'], src: ['99acres', 'MagicBricks', 'Housing.com', 'NoBroker', 'Site visit'],
      cats: { 'Property Sales': 'buy,purchase,sale,resale,flat,apartment,villa,plot', Rentals: 'rent,rental,lease,pg,tenant', Builders: 'builder,project,new launch,under construction,possession' },
      prods: ['1 BHK', '2 BHK', '3 BHK', 'Villa', 'Plot', 'Commercial shop', 'Office space'],
      cols: [T('Budget', 'price'), T('Buy / rent', 'select', ['Buy', 'Rent', 'Lease'])], rep: { unit: 'Enquiries', val: 'Budget', pipe: 'Buy / rent' } },
    { k: 'education', n: 'Education', subs: ['Schools', 'Coaching', 'Training'], src: ['Justdial', 'Shiksha', 'Sulekha', 'Google Maps'],
      cats: { Schools: 'school,admission,nursery,kg,class,cbse,icse', Coaching: 'coaching,tuition,neet,jee,upsc,exam,classes', Training: 'training,course,certification,workshop,skill,internship,python,digital marketing course' },
      prods: ['School admission', 'NEET coaching', 'JEE coaching', 'Spoken English', 'Computer course'],
      cols: [T('Fee', 'price'), T('Counselling', 'select', ['Not done', 'Scheduled', 'Done', 'Admission confirmed'])], rep: { unit: 'Enquiries', val: 'Fee', pipe: 'Counselling' } },
    // Study abroad consulting (Indian students going to study in other countries): Category = destination country, Product = course / service
    { k: 'studyabroad', n: 'Study Abroad Consulting', subs: ['Study Abroad', 'Student Visa', 'IELTS / PTE Coaching', 'Education Loans'], src: ['Education fair', 'Seminar / webinar', 'Shiksha', 'Yocket', 'College tie-up', 'Agent / sub-agent'],
      cats: { UK: 'uk,united kingdom,england,london,scotland,wales', Canada: 'canada,toronto,vancouver,ontario', USA: 'usa,america,united states,new york,california', Australia: 'australia,sydney,melbourne,brisbane', 'New Zealand': 'new zealand,auckland', Ireland: 'ireland,dublin', Germany: 'germany,german,berlin,munich', 'France / Europe': 'france,paris,italy,netherlands,poland,spain,europe,schengen,latvia,lithuania,malta', Dubai: 'dubai,uae,abu dhabi', 'Russia / Georgia (MBBS)': 'russia,georgia,kazakhstan,kyrgyzstan,uzbekistan,philippines' },
      prods: ['Bachelors (UG)', 'Masters (PG)', 'MBA', 'MBBS abroad', 'Diploma / PG Diploma', 'PhD', 'IELTS / PTE coaching', 'Student visa', 'Education loan', 'Accommodation'],
      pkw: { 'Bachelors (UG)': 'bachelors,bachelor,undergraduate,ug course,after 12th,bsc,bba,btech,b.tech', 'Masters (PG)': 'masters,master,postgraduate,post graduate,msc,m.sc,mtech,m.tech', MBA: 'mba,business administration', 'MBBS abroad': 'mbbs,medical,neet,medicine', 'Diploma / PG Diploma': 'diploma,pg diploma,pgdm,certificate course', PhD: 'phd,doctorate,research', 'IELTS / PTE coaching': 'ielts,pte,toefl,duolingo,gre,gmat,english test', 'Student visa': 'visa,student visa,dependent visa,spouse visa,visa interview,visa refusal', 'Education loan': 'loan,education loan,bank loan,collateral', Accommodation: 'accommodation,hostel,housing,stay abroad' },
      cols: [T('Application stage', 'select', ['Enquiry', 'Counselling done', 'Documents collected', 'Applied', 'Offer received', 'Deposit / fee paid', 'Visa applied', 'Visa approved', 'Visa refused', 'Flew / enrolled', 'Deferred']),
        T('Intake', 'select', ['January', 'May / June', 'September', 'Not decided']), T('Intake year', 'number'),
        T('Highest qualification', 'select', ['12th', 'Diploma', 'Bachelors', 'Masters', 'Working professional']), T('Marks / CGPA', 'text'),
        T('English test', 'select', ['Not taken', 'Planning', 'IELTS', 'PTE', 'TOEFL', 'Duolingo', 'Waiver / MOI']), T('Test score', 'text'),
        T('Passport', 'select', ['Yes', 'No', 'Applied']), T('Funding', 'select', ['Self / family', 'Education loan', 'Scholarship', 'Not sure']),
        T('Preferred university', 'text'), T('Counselling date', 'date'), T('Parent name', 'text'), T('Parent phone', 'text'), T('Service fee', 'price')],
      rep: { unit: 'Students', val: 'Service fee', pipe: 'Application stage' } },
    { k: 'healthcare', n: 'Healthcare', subs: ['Clinics', 'Hospitals', 'Diagnostics'], src: ['Practo', 'Justdial', 'Google Maps'],
      cats: { Clinics: 'clinic,consultation,doctor,dental,dentist,skin clinic,physio', Hospitals: 'hospital,surgery,admission,operation,icu,delivery', Diagnostics: 'test,lab,blood test,scan,mri,ct scan,x-ray,xray,checkup,diagnostic' },
      prods: ['Consultation', 'Full body checkup', 'Blood test', 'MRI scan', 'Dental treatment', 'Surgery'],
      cols: [T('Bill amount', 'price'), T('Appointment date', 'date')], rep: { unit: 'Patients', val: 'Bill amount' } },
    { k: 'automotive', n: 'Automotive', subs: ['Car Dealers', 'Bike Dealers', 'Repair'], src: ['CarDekho', 'CarWale', 'BikeDekho', 'OLX', 'Google Maps'],
      cats: { 'Car Dealers': 'car,suv,sedan,hatchback,test drive', 'Bike Dealers': 'bike,scooter,scooty,motorcycle,activa,ev scooter', Repair: 'repair,service,servicing,denting,painting,garage,tyre,battery' },
      prods: ['New car', 'Used car', 'Bike', 'Scooter', 'Car service', 'Insurance'],
      cols: [T('Budget', 'price'), T('New / used', 'select', ['New', 'Used', 'Service'])], rep: { unit: 'Enquiries', val: 'Budget', pipe: 'New / used' } },
    { k: 'travel', n: 'Travel & Tourism', subs: ['Travel Agency', 'Hotels', 'Tour Operators'], src: ['MakeMyTrip', 'Booking.com', 'TripAdvisor', 'Justdial'],
      cats: { 'Travel Agency': 'flight,ticket,visa,passport,train,bus', Hotels: 'hotel,room,stay,resort,booking,homestay', 'Tour Operators': 'tour,package,trip,holiday,honeymoon,goa,kashmir,manali,dubai,thailand' },
      prods: ['Domestic package', 'International package', 'Honeymoon package', 'Hotel booking', 'Flight tickets', 'Visa'],
      cols: [T('Budget', 'price'), T('Travel date', 'date')], rep: { unit: 'Bookings', val: 'Budget' } },
    { k: 'logistics', n: 'Logistics', subs: ['Courier', 'Delivery', 'Transportation'], src: ['IndiaMART', 'Justdial', 'TradeIndia'],
      cats: { Courier: 'courier,parcel,document,international courier', Delivery: 'delivery,last mile,same day,express', Transportation: 'truck,transport,shifting,packers,movers,full load,part load,tempo' },
      prods: ['Document courier', 'Parcel', 'Part load', 'Full truck load', 'House shifting'],
      cols: [T('Quote amount', 'price'), T('Frequency', 'select', ['One-time', 'Weekly', 'Monthly', 'Contract'])], rep: { unit: 'Shipments', val: 'Quote amount', pipe: 'Frequency' } },
    { k: 'manufacturing', n: 'Manufacturing', subs: ['Garments', 'Furniture', 'Industrial Products'], src: ['IndiaMART', 'TradeIndia', 'Alibaba', 'Exhibition'],
      cats: { Garments: 'garment,fabric,t-shirt,tshirt,uniform,cloth,textile', Furniture: 'furniture,chair,table,sofa,wardrobe,bed,cabinet', 'Industrial Products': 'machine,machinery,steel,pipe,valve,pump,industrial,spare,part' },
      prods: ['Uniforms', 'T-shirts', 'Office chairs', 'Steel pipes', 'Machine parts'],
      cols: [T('Order value', 'price'), T('Quote status', 'select', ['Requested', 'Sent', 'Negotiation', 'Approved', 'Rejected'])], rep: { unit: 'Orders', val: 'Order value', pipe: 'Quote status' } },
    { k: 'retail', n: 'Retail & Wholesale', subs: ['General Trading', 'Distributors', 'Dealers'], src: ['IndiaMART', 'Justdial', 'Udaan', 'Amazon', 'Flipkart'],
      cats: { 'General Trading': 'trading,retail,shop,store,kirana,grocery', Distributors: 'distributor,distribution,wholesale,bulk,stockist', Dealers: 'dealer,dealership,franchise,authorised,authorized' },
      prods: ['Grocery', 'FMCG goods', 'Electronics stock', 'Garments stock', 'Hardware'],
      cols: [T('Order value', 'price'), T('Buyer type', 'select', ['Retailer', 'Wholesaler', 'Distributor', 'End customer'])], rep: { unit: 'Orders', val: 'Order value', pipe: 'Buyer type' } },
    { k: 'services', n: 'Professional Services', subs: ['Consulting', 'Legal', 'Accounting', 'Recruitment'], src: ['LinkedIn', 'Justdial', 'Sulekha'],
      cats: { Consulting: 'consulting,consultant,advisory,strategy', Legal: 'legal,lawyer,advocate,court,agreement,notice,trademark', Accounting: 'accounting,ca,gst,tax,itr,audit,bookkeeping,tally', Recruitment: 'recruitment,hiring,job,jobs,candidate,manpower,staffing,resume' },
      prods: ['GST filing', 'ITR filing', 'Company registration', 'Trademark', 'Legal notice', 'Hiring'],
      cols: [T('Fee quote', 'price'), T('Meeting date', 'date')], rep: { unit: 'Clients', val: 'Fee quote' } },
    { k: 'home', n: 'Home & Interior', subs: ['Furniture', 'Decor', 'Interior Design'], src: ['Houzz', 'Pinterest', 'Justdial', 'Urban Company'],
      cats: { Furniture: 'furniture,sofa,bed,wardrobe,dining,table,chair', Decor: 'decor,curtain,lamp,wallpaper,painting,rug,carpet', 'Interior Design': 'interior,design,modular kitchen,kitchen,false ceiling,renovation,full home,2bhk,3bhk' },
      prods: ['Modular kitchen', 'Full home interior', 'Wardrobe', 'Sofa', 'False ceiling', 'Wallpaper'],
      cols: [T('Budget', 'price'), T('Site visit date', 'date')], rep: { unit: 'Projects', val: 'Budget' } }
  ];
  const TEMP_OPTS = ['Hot', 'Warm', 'Cold'];
  const IND_OPTS = BIZ_CATS.map(c => c.n);
  // Business (the lead's industry): specific business words only — generic words (sale, service, phone, job) gave wrong matches on real leads
  const IND_KW = {"Fashion & Lifestyle": "fashion,boutique,clothing,garments shop,saree,sarees,kurti,dresses,handbag,handbags,footwear,jewellery,jewelry,silver jewellery", "Beauty & Cosmetics": "salon,beauty parlour,parlour,beauty clinic,skincare,cosmetics,makeup artist,perfume,perfumes,pefumes", "Electronics": "electronics,mobile shop,mobile store,laptop,laptops,gadgets,computer shop", "Food & Beverage": "restaurant,restaurants,cafe,bakery,cake shop,cakes,food business,catering,herbal tea,tea,coffee,sweets,cloud kitchen,farms", "Marketing & Advertising": "marketing agency,advertising agency,digital agency,media agency", "Real Estate": "real estate,realty,realtor,property,properties,plots,villas,apartments,builder,builders,construction,flats", "Study Abroad Consulting": "study abroad,overseas education,abroad education,overseas consultant,overseas consultants,visa consultant,visa consultants,immigration,ielts coaching", "Education": "school,college,coaching,academy,tuition,tuitions,institute,education,courses,skill development", "Healthcare": "clinic,hospital,doctor,dental,diagnostic,diagnostics,pharmacy,physiotherapy,healthcare", "Automotive": "car dealer,cars,bike showroom,automobile,automobiles,garage,car rental,car wash,two wheeler", "Travel & Tourism": "travel,travels,tours,tourism,holiday packages,visa,hotel,hotels,resort,bus rentals,tempo travels", "Logistics": "logistics,courier,transport,transportation,packers,movers,cargo", "Manufacturing": "manufacturing,manufacturer,factory,industries,industrial,machines,machinery,chemicals,chem,cabins,sterilization", "Retail & Wholesale": "kirana,supermarket,wholesale,distributor,distributors,trading,stationery,xerox,general store", "Professional Services": "consultancy,consulting,chartered accountant,lawyer,advocate,legal,gst,accounting,recruitment,event planning,events,franchise,franchises", "Home & Interior": "interior,interiors,furniture,sofa,decor,modular kitchen,home decor,recliners"};   // lead temperature, every business

  const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  const digits = p => String(p || '').replace(/\D/g, '').slice(-10);
  // Indian numbers: +91 98765 43210, 919876543210, 09876543210 and 9876543210 are the same person
  const ph10 = p => { const d = String(p ?? '').replace(/\D/g, ''); return d.length === 12 && d.startsWith('91') ? d.slice(2) : d.length === 11 && d.startsWith('0') ? d.slice(1) : d.length === 13 && d.startsWith('091') ? d.slice(3) : d; };
  const fixPhone = p => { const t = String(p ?? '').trim(); if (!t || /[a-z@]/i.test(t)) return t; const d = t.replace(/\D/g, ''); return d.length === 12 && d.startsWith('91') ? d.slice(2) : t; };
  const slugify = t => String(t || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'biz';
  const clone = o => JSON.parse(JSON.stringify(o));
  const DAY = 864e5;
  const okColor = v => COLORS.includes(v) || /^k\d{1,2}$/.test(String(v || ''));
  const ymd = t => new Date(t).toISOString().slice(0, 10);
  // any way a person writes a date -> 2026-09-26. 26/9/2026, 26-Sept-2026, 2026/09/26, 20260926, 26092026, "26 nov", "Nov 26, 2026".
  // Numbers are read day first (India); a missing year is this year. Anything that is not a real date is left exactly as typed.
  const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  function normDate(v) {
    if (v == null) return v; const raw = String(v), t = raw.trim(); if (!t || t.length > 40) return v;
    if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
    const ok = (y, m, d) => { if (y < 100) y += 2000; if (m > 12 && d <= 12) [m, d] = [d, m]; if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1 || d > 31) return null; const x = new Date(Date.UTC(y, m - 1, d)); if (x.getUTCMonth() !== m - 1) return null; return y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0'); };
    let m;
    if ((m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})[ T]\d{1,2}:\d{2}/))) return ok(+m[1], +m[2], +m[3]) || v;   // 2026-09-26 10:30 (time dropped)
    if (/^\d{8}$/.test(t)) return (/^(19|20)/.test(t) && ok(+t.slice(0, 4), +t.slice(4, 6), +t.slice(6))) || ok(+t.slice(4), +t.slice(2, 4), +t.slice(0, 2)) || v;
    const tok = t.toLowerCase().replace(/(\d)(st|nd|rd|th)\b/g, '$1').split(/[\s\/\-.,]+/).filter(Boolean);
    if (tok.length < 2 || tok.length > 3) return v;
    let mon = null; const nums = [];
    for (const x of tok) { if (/^\d+$/.test(x)) { nums.push(x); continue; } const k = x.slice(0, 3); if (MON[k] && !mon && /^[a-z]+$/.test(x)) { mon = MON[k]; continue; } return v; }
    const Y = new Date().getFullYear();
    if (mon) { if (nums.length === 2) { const y = nums.find(n => n.length === 4) || nums[1], d = nums.find(n => n !== y) || nums[0]; return ok(+y, mon, +d) || v; } if (nums.length === 1 && nums[0].length <= 2) return ok(Y, mon, +nums[0]) || v; return v; }
    if (nums.length === 3) return (nums[0].length === 4 ? ok(+nums[0], +nums[1], +nums[2]) : nums[2].length === 4 || nums[2].length === 2 ? ok(+nums[2], +nums[1], +nums[0]) : null) || v;
    return v;
  }
  const dateLike = c => c && (c.type === 'date' || /(^|[^a-z])(date|dob)([^a-z]|$)/i.test(String(c.name || '')));

  // columns where the team writes what happened on a call ("Comments", "Remarks", "19/11/26"); a lead with something there was already called
  const IS_NOTE = n => /comment|remark|note|update|feedback|response/i.test(n) || /^\s*\d{1,2}[\/.-]\d{1,2}([\/.-]\d{2,4})?\s*$/.test(n);
  const hasComment = (r, sh) => ((sh && sh.columns) || []).some(c => IS_NOTE(c.name) && String((r.data || {})[c.id] ?? '').trim() !== '');
  function createCore(db, opt) {
    opt = opt || {};
    const save = opt.save || (() => {});
    const integ = opt.integrations || {};
    const hash = opt.hash || null;
    const now = () => Date.now();
    ['users', 'businesses', 'sheets', 'rows', 'spend', 'emails'].forEach(k => { if (!Array.isArray(db[k])) db[k] = []; });
    ['contacts', 'summaries'].forEach(k => { if (!db[k] || typeof db[k] !== 'object') db[k] = {}; });
    // migrate old roles
    db.users.forEach(u => { if (u.role === 'admin') u.role = 'super'; if (u.role === 'poc') u.role = 'staff'; if (!ROLES.includes(u.role)) u.role = 'staff'; if (u.role === 'super') u.businessId = ''; });
    db.sheets.forEach(s => { s.labels = s.labels || {}; s.hidden = s.hidden || []; s.widths = s.widths || {}; s.access = s.access || { view: [], edit: [] }; s.bin = s.bin || []; s.order = s.order || []; });
    { const bySheet = {}; db.rows.forEach(r => { (bySheet[r.sheetId] = bySheet[r.sheetId] || []).push(r); }); for (const k in bySheet) { const list = bySheet[k]; if (list.some(r => r.pos == null)) { list.sort((a, b) => (a.pos ?? 1e15) - (b.pos ?? 1e15) || (a.added || 0) - (b.added || 0)); list.forEach((r, i) => { r.pos = i + 1; }); } } }
    if (!Array.isArray(db.requests)) db.requests = [];
    if (!Array.isArray(db.forms)) db.forms = [];
    const uniqueSlug = (name, selfId) => { const base = slugify(name); let x = base, i = 2; while (db.businesses.some(b => b.slug === x && b.id !== selfId)) x = base + '-' + i++; return x; };
    const newKey = () => 'wk_' + uid() + uid();
    db.businesses.forEach(b => { if (!b.slug) b.slug = uniqueSlug(b.name, b.id); b.masterAccess = b.masterAccess || { view: [] }; b.masterAccess.edit = b.masterAccess.edit || []; b.web = b.web || { key: newKey(), sheetId: '', enabled: true, count: 0, lastAt: null }; });
    const uniqueUser = base => { base = base.replace(/[^a-z0-9._-]/g, '').replace(/^\.+|\.+$/g, '') || 'user'; let x = base, i = 2; while (db.users.some(u => u.username === x)) x = base + i++; return x; };
    db.users.forEach(u => { if (!u.username) { const b = db.businesses.find(x => x.id === u.businessId); u.username = uniqueUser(u.role === 'super' ? String(u.email || 'admin').split('@')[0] : (b ? b.slug + '.' : '') + (u.role === 'owner' ? 'admin' : slugify(String(u.name).split(' ')[0]))); } });

    const E = (status, error) => { const e = new Error(error); e.status = status; return e; };
    const need = (c, s, m) => { if (!c) throw E(s, m); };
    const biz = id => db.businesses.find(b => b.id === id);
    const ssOf = s => s.ssId || ((String(s.url || '').match(/spreadsheets\/d\/([\w-]+)/) || [])[1] || '');
    const gidOf = s => s.gid != null && s.gid !== '' ? String(s.gid) : ((String(s.url || '').match(/gid=(\d+)/) || [])[1] || '');
    const sheet = id => db.sheets.find(s => s.id === id);
    // id -> row index (rebuilt only when db.rows is replaced or changes length) — avoids O(n) scans on every edit
    let rIdx = null, rRef = null, rLen = -1;
    const row = id => {
      if (rRef !== db.rows || rLen !== db.rows.length) { rIdx = new Map(); for (const r of db.rows) rIdx.set(r.id, r); rRef = db.rows; rLen = db.rows.length; }
      const r = rIdx.get(id); if (r && r.id === id) return r;
      const x = db.rows.find(q => q.id === id); if (x) rIdx.set(id, x); return x;
    };
    const userById = id => db.users.find(u => u.id === id);
    const uname = id => (userById(id) || {}).name || 'Unassigned';

    const isSuper = u => !!u && u.role === 'super';
    const isFull = u => isSuper(u) && !u.limited;
    const SPERMS = ['businesses', 'users', 'audit', 'backup'];
    const sp = (u, perm) => isFull(u) || (isSuper(u) && (u.perms || []).includes(perm));
    const superIn = (u, bid) => isSuper(u) && (!u.limited || !(u.bizIds || []).length || u.bizIds.includes(bid));
    const PPERMS = { add: true, delete: false, upload: false, export: true, reports: true };
    const pp = (u, k) => { const x = (u.perms && typeof u.perms === 'object' && !Array.isArray(u.perms)) ? u.perms : {}; return k in x ? !!x[k] : PPERMS[k]; };
    const canManage = (u, bid) => superIn(u, bid) || (u.role === 'owner' && u.businessId === bid);
    // managers work on every sheet and lead of their business (edit, import, assign) but cannot change team, settings or connections
    const canWork = (u, bid) => canManage(u, bid) || (u.role === 'manager' && u.businessId === bid);
    const isViewer = u => !!u && u.role === 'viewer';
    const canSeeBiz = (u, bid) => superIn(u, bid) || u.businessId === bid || (!u.businessId && db.rows.some(r => r.businessId === bid && r.owner === u.id));
    const sheetPerm0 = (u, sh) => { if (!sh) return 'none'; if (canWork(u, sh.businessId)) return 'edit'; const a = sh.access || {}; if ((a.edit || []).includes(u.id)) return 'edit'; if ((a.view || []).includes(u.id)) return 'view'; return 'none'; };
    const sheetPerm = (u, sh) => { const p = sheetPerm0(u, sh); return isViewer(u) && p === 'edit' ? 'view' : p; };
    // master sheet "Can view" (team members / viewers): every row that is in the master sheet, view only
    // master sheet access: view = sees every row there; edit = also edits every row there and adds dropdown options (never deletes, never changes access or settings)
    const inMA = (x, k, id) => !!(x && x.masterAccess && (x.masterAccess[k] || []).includes(id));
    const masterEdit = (u, bid) => { const x = biz(bid); return !!(x && u && u.role === 'staff' && u.businessId === bid && inMA(x, 'edit', u.id) && !inMA(x, 'none', u.id)); };
    const masterView = (u, bid) => { const x = biz(bid); return (inMA(x, 'view', u.id) && !inMA(x, 'none', u.id)) || masterEdit(u, bid); };
    // master sheet for one person: none / view / edit. While team members see only their own leads, everybody may open it for the own
    // leads, unless the admin chose No access (list none) or View (list ro = read-only)
    function masterLevel(x, t) { if (['owner', 'manager', 'super'].includes(t.role)) return 'edit'; if (inMA(x, 'none', t.id)) return 'none'; if (t.role === 'staff' && x.staffAll !== true) return inMA(x, 'ro', t.id) ? 'view' : 'edit'; return t.role === 'staff' && inMA(x, 'edit', t.id) ? 'edit' : inMA(x, 'edit', t.id) || inMA(x, 'view', t.id) ? 'view' : 'none'; }
    function setMaster(x, t, lvl) {
      const m = x.masterAccess = x.masterAccess || {}, was = masterLevel(x, t); if (!['none', 'view', 'edit'].includes(lvl) || lvl === was || !['staff', 'viewer'].includes(t.role)) return false;
      for (const k of ['view', 'edit', 'none', 'ro']) m[k] = (m[k] || []).filter(i => i !== t.id);
      if (lvl === 'none') m.none.push(t.id); else if (lvl === 'view' || t.role === 'viewer') { m.view.push(t.id); if (t.role === 'staff') m.ro.push(t.id); } else m[x.staffAll === true ? 'edit' : 'view'].push(t.id);   // "own leads only": Edit means the own leads, never all rows
      return true;
    }
    const inMasterR = r => { const sh = sheet(r.sheetId); return !sh || !sh.master || sh.master.on !== false; };
    // team members see and change only the leads assigned to them, whatever sheet or master access they have.
    // The admin can open this up per business (Permissions & access → Team members see: all leads in their sheets).
    const ownOnly = (u, bid) => { const x = biz(bid); return !!u && u.role === 'staff' && !!x && x.staffAll !== true; };
    const canSeeRow = (u, r) => canWork(u, r.businessId) || r.owner === u.id || (!ownOnly(u, r.businessId) && canSeeShared(u, r));
    const canSeeShared = (u, r) => sheetPerm(u, sheet(r.sheetId)) !== 'none' || (u.businessId === r.businessId && masterView(u, r.businessId) && (() => { const sh = sheet(r.sheetId); return !sh || !sh.master || sh.master.on !== false; })());
    const canRow = (u, r) => !isViewer(u) && (canWork(u, r.businessId) || r.owner === u.id || (!ownOnly(u, r.businessId) && (sheetPerm(u, sheet(r.sheetId)) === 'edit' || (masterEdit(u, r.businessId) && inMasterR(r)))));
    // WhatsApp contacts and chats follow the same rule: null = every contact, else the numbers of this person's own leads
    const myNumbers = (u, bid) => ownOnly(u, bid) ? new Set(db.rows.filter(r => r.businessId === bid && r.owner === u.id).map(r => ph10(r.phone)).filter(Boolean)) : null;

    /* ---- column permissions: sh.colPerm[key] = { lock, req, role: {manager|staff|viewer: 'edit'|'view'|'hide'}, user: {uid: same} }
       key = built-in field name ('phone', 'status' …) or 'd:<customColumnId>'. Admins always edit; a locked column is admin-only. */
    const CP_LEVEL = { edit: 2, view: 1, hide: 0 };
    function colAccess(u, sh, key) {
      if (!sh || canManage(u, sh.businessId)) return 'edit';
      const cp = (sh.colPerm || {})[key]; let lvl = 'edit';
      if (cp) {
        const byUser = cp.user && cp.user[u.id], byRole = cp.role && cp.role[u.role];
        lvl = CP_LEVEL[byUser] != null ? byUser : CP_LEVEL[byRole] != null ? byRole : 'edit';
        if (cp.lock && lvl === 'edit') lvl = 'view';
      }
      if (isViewer(u) && lvl === 'edit') lvl = 'view';
      return lvl;
    }
    // keys (built-in + 'd:id') this person may not see / may not edit, per sheet — cached per request
    function colMask(u, sh) {
      const m = colMask0(u, sh);
      if (sh && u && u.id !== 'system' && !canManage(u, sh.businessId)) { if (!can(u, sh.businessId, 'fin.viewDeal') && !m.hide.includes('price')) m.hide.push('price'); if (!can(u, sh.businessId, 'fin.viewBudget') && !m.hide.includes('budget')) m.hide.push('budget'); }
      return m;
    }
    function colMask0(u, sh) {
      const hide = [], view = [];
      if (!sh || canManage(u, sh.businessId) || !sh.colPerm) { if (sh && isViewer(u)) return { hide, view: ['*'] }; return { hide, view }; }
      for (const k in sh.colPerm) { const a = colAccess(u, sh, k); if (a === 'hide') hide.push(k); else if (a === 'view') view.push(k); }
      if (isViewer(u)) view.push('*');
      return { hide, view };
    }
    const FIELD_KEYS = ['name', 'phone', 'email', 'source', 'status', 'priority', 'owner', 'followUp', 'closed', 'price', 'notes', 'added', 'budget'];
    // strip hidden columns from a row copy before it leaves the server
    function maskRow(r, hide) {
      if (!hide || !hide.length) return r;
      const o = { ...r, data: { ...(r.data || {}) } };
      for (const k of hide) { if (k.startsWith('d:')) delete o.data[k.slice(2)]; else if (FIELD_KEYS.includes(k)) o[k] = k === 'owner' ? '' : (typeof r[k] === 'number' ? null : ''); }
      if (o.fmt) { o.fmt = { ...o.fmt }; hide.forEach(k => delete o.fmt[k]); }
      if (o.log) o.log = undefined;
      return o;
    }
    const canAssignTo = (bid, uidv) => !uidv || (() => { const t = userById(uidv); return !!t && (t.role === 'super' || !t.businessId || t.businessId === bid); })();

    const pubUser = u => ({ id: u.id, name: u.name, username: u.username || '', email: u.email || '', phone: u.phone || '', role: u.role, businessId: u.businessId || '', createdAt: u.createdAt, lastLogin: u.lastLogin || null, mustChange: !!u.mustChange, disabled: !!u.disabled, limited: !!u.limited, bizIds: u.bizIds || [], perms: u.perms || (['staff', 'manager', 'viewer'].includes(u.role) ? { ...PPERMS } : []), pwAt: u.pwAt || null, logins: (u.logins || []).slice(0, 10) });
    function setPerms(u, t, b) {
      if (t.role === 'super') {
        if (b.limited !== undefined || b.perms !== undefined || b.bizIds !== undefined) need(isFull(u), 403, 'Only the main system admin can change admin permissions');
        if (b.limited !== undefined) { need(!(b.limited && t.id === u.id), 400, 'You cannot limit yourself'); t.limited = !!b.limited; }
        if (Array.isArray(b.perms)) t.perms = b.perms.filter(x => SPERMS.includes(x));
        if (Array.isArray(b.bizIds)) t.bizIds = b.bizIds.filter(id => biz(id));
        if (!t.limited) { delete t.perms; delete t.bizIds; }
        need(db.users.some(x => x.role === 'super' && !x.limited && !x.disabled), 400, 'Keep at least one full system admin');
      } else if (['staff', 'manager', 'viewer'].includes(t.role) && b.perms && typeof b.perms === 'object' && !Array.isArray(b.perms)) { t.perms = {}; for (const k in PPERMS) t.perms[k] = b.perms[k] === undefined ? PPERMS[k] : !!b.perms[k]; if (t.role === 'viewer') { t.perms.add = false; t.perms.delete = false; t.perms.upload = false; } }
      else if (!['staff', 'manager', 'viewer'].includes(t.role)) delete t.perms;
    }
    const hint = s => s ? '••••' + String(s).slice(-4) : '';
    const pubBiz = b => {
      const o = clone(b);
      if (o.rarevo) { o.rarevo.keyHint = hint(o.rarevo.key); delete o.rarevo.key; delete o.rarevo.password; }
      if (o.meta) { o.meta.tokenHint = hint(o.meta.token); delete o.meta.token; }
      delete o.waGone; o.contactCount = (db.contacts[b.id] || []).length;
      o.summary = db.summaries[b.id] || null;
      return o;
    };
    function log(r, u, text) { r.log = r.log || []; r.log.unshift({ t: now(), by: u ? u.name : 'System', text }); r.log = r.log.slice(0, 60); }

    // force: someone picked round-robin for this very action (whole sheet, automation rule), whatever the setting for new leads is
    function autoOwner(b, force) {
      const a = b.assign || {};
      if (a.mode !== 'round' && !force) return '';
      const pool = (a.pool || []).filter(id => canAssignTo(b.id, id) && userById(id));
      if (!pool.length) return '';
      const id = pool[(a.idx || 0) % pool.length];
      a.idx = (a.idx || 0) + 1; b.assign = a;
      return id;
    }
    function parseTime(v) {
      if (v == null || v === '') return null;
      if (typeof v === 'number') return v > 1e11 ? v : v * 1000;
      const s = String(v).trim();
      const m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})(?:[ ,T]+(\d{1,2}):(\d{2})(?:\s*([ap]m))?)?/i);
      if (m) {
        let y = +m[3]; if (y < 100) y += 2000;
        let h = +(m[4] || 0); if (m[6] && /pm/i.test(m[6]) && h < 12) h += 12; if (m[6] && /am/i.test(m[6]) && h === 12) h = 0;
        const d = new Date(y, +m[2] - 1, +m[1], h, +(m[5] || 0));
        return isNaN(d) ? null : d.getTime();
      }
      const t = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(s) ? s + 'T00:00' : s);
      return isNaN(t) ? null : t;
    }
    const squash = x => String(x ?? '').toLowerCase().replace(/[^a-z0-9\u0900-\u0fff]+/g, '');
    function matchOpt(v, opts, kw) {
      const t = String(v ?? '').trim(); if (!t || !(opts || []).length) return null; const lo = t.toLowerCase(), sq = squash(t);
      let o = opts.find(x => String(x).toLowerCase() === lo) || (sq && opts.find(x => squash(x) === sq)); if (o) return o;
      if (sq.length >= 3) { o = opts.find(x => squash(x).startsWith(sq)) || opts.find(x => { const q = squash(x); return q.length >= 3 && sq.startsWith(q); }); if (o) return o; }
      if (kw) { let best = null, at = Infinity; for (const op of opts) for (const w of [op, ...String(kw[op] || '').split(',')].map(x => x.trim().toLowerCase()).filter(x => x.length > 1)) { const i = hasWord(lo, w); if (i >= 0 && i < at) { at = i; best = op; } } if (best) return best; }
      return null;
    }
    // Status and Priority lists can be changed per business (Configuration → Lists); a value is valid if any list has it
    const allOf = (k, def) => [...new Set([...def, ...(((db.cfg || {})[k]) || []), ...(db.businesses || []).flatMap(b => ((b.cfg || {})[k]) || [])])];
    const normStatus = v => matchOpt(v, allOf('status', STATUSES)) || null;
    const normPrio = v => { const o = PRIO_OLD[String(v || '').trim().toLowerCase()]; return matchOpt(o || v, allOf('prio', PRIOS)) || null; };
    function ownerFrom(v, bid) {
      if (!v) return '';
      const s = String(v).trim().toLowerCase();
      let u = db.users.find(x => x.id === v || String(x.email).toLowerCase() === s || String(x.name).toLowerCase() === s);
      if (!u || !canAssignTo(bid, u.id)) { const L = db.users.filter(x => !x.disabled && canAssignTo(bid, x.id)), sq = squash(s);
        u = L.find(x => squash(x.name) === sq || String(x.username || '').toLowerCase() === s || squash(String(x.username || '').split('.').pop()) === sq) || null;
        if (!u && sq.length >= 3) { const F = L.filter(x => squash(String(x.name).split(/\s+/)[0]) === sq || squash(x.name).startsWith(sq)); if (F.length === 1) u = F[0]; } }
      return u && canAssignTo(bid, u.id) ? u.id : '';
    }
    const num = v => { if (v === '' || v == null) return null; const n = Number(String(v).replace(/[^\d.-]/g, '')); return isNaN(n) ? null : n; };

    function makeRow(sh, d, u, opt2) {
      const b = biz(sh.businessId);
      const r = {
        id: uid(), sheetId: sh.id, businessId: sh.businessId,
        name: String(d.name || '').trim(), phone: fixPhone(d.phone), email: String(d.email || '').trim(),
        source: d.source || 'Manual', status: normStatus(d.status) || 'New', priority: normPrio(d.priority) || 'Warm',
        color: okColor(d.color) ? d.color : '', owner: '',
        added: parseTime(d.added) || now(), followUp: parseTime(d.followUp), closed: parseTime(d.closed),
        price: num(d.price), budget: num(d.budget), notes: String(d.notes || ''), data: {}, ref: d.ref || '', log: [], updated: now(),
        pos: (opt2 && opt2.pos != null) ? opt2.pos : db.rows.reduce((m, x) => x.sheetId === sh.id && x.pos > m ? x.pos : m, 0) + 1
      };
      if (d.wa && typeof d.wa === 'object') r.wa = { msg: String(d.wa.msg || ''), at: d.wa.at || null, auto: String(d.wa.auto || '') };
      if (d.fmt && typeof d.fmt === 'object') { r.fmt = {}; for (const ck in d.fmt) { const o = cleanFmt(d.fmt[ck]); if (o) r.fmt[ck] = o; } }
      if (canWork(u, sh.businessId)) { const own = ownerFrom(d.owner, sh.businessId), viaSh = !own && (d.owner === undefined || d.owner === '') && sh.assignTo && sh.assignTo !== 'round' && canAssignTo(sh.businessId, sh.assignTo);
        // new leads stay unassigned until a manager or admin assigns them, unless the admin chose otherwise: this sheet's
        // new rows go to one person, or Settings → Lead assignment shares new leads out (not rows typed by hand, not repeats)
        const real = !!(r.name || r.phone || r.email || Object.values(d.data || {}).some(Boolean)) && r.status !== 'Repeated';
        r.owner = own || (viaSh && real ? sh.assignTo : (d.owner === undefined || d.owner === '') && real && r.source !== 'Manual' ? autoOwner(b) : '');
        if (r.owner) r.asg = own ? { by: u.id, at: now(), how: 'By hand' } : viaSh ? { by: sh.assignBy || u.id, at: now(), how: 'Whole sheet' } : { by: '', at: now(), how: 'Round-robin' }; }
      else r.owner = u.id;
      if (d.data && typeof d.data === 'object') for (const k in d.data) if (sh.columns.some(c => c.id === k)) r.data[k] = d.data[k];
      if (sh.master && sh.master.raw && sh.master.on) { try { masterApply(sh, r, u, Object.keys(r.data).filter(k => !emptyV(r.data[k]))); } catch (e) {} }
      try { const ad = autoDetect(r); if (ad && sh.master && sh.master.map) masterBack(sh, r, ['m'], ad); } catch (e) {}
      if (!['Won', 'Lost'].includes(r.status)) r.closed = null; else if (!r.closed) r.closed = now();
      if (u && u.name) { r.cBy = r.eBy = u.name; r.cAt = r.eAt = now(); }
      log(r, u, `Added to ${sh.name} (${r.source})` + (r.owner ? ' → ' + uname(r.owner) : ''));
      try { applyRules(r, 'new'); } catch (e) {}
      try { fixDates(r); } catch (e) {}
      return r;
    }

    const HEX = /^#[0-9a-f]{6}$/i;
    function cleanFmt(f) {
      f = f || {}; const o = { b: !!f.b, i: !!f.i, c: COLORS.includes(f.c) ? f.c : '' };
      if (f.u) o.u = true; if (['l', 'c', 'r'].includes(f.a)) o.a = f.a;
      if (HEX.test(f.bg || '') && !/^#ffffff$/i.test(f.bg)) o.bg = f.bg.toLowerCase();
      if (HEX.test(f.fg || '') && !/^#000000$/i.test(f.fg)) o.fg = f.fg.toLowerCase();
      return (o.b || o.i || o.c || o.bg || o.fg || o.u || o.a) ? o : null;
    }
    // ---------- automation rules ----------
    const SRC_OF = r => { const s = String(r.source || '').toLowerCase(); if (s.includes('whatsapp')) return 'whatsapp'; if (/meta|facebook|instagram|\bfb\b|\big\b/.test(s)) return 'meta'; if (/website|form|web|landing/.test(s)) return 'web'; if (!s || s === 'manual') return 'manual'; return 'sheet'; };
    function cleanRules(x, list) {
      return list.slice(0, 50).map(q => ({
        id: String(q.id || uid()), on: q.on !== false, name: String(q.name || 'Rule').slice(0, 80),
        trigger: ['new', 'status'].includes(q.trigger) ? q.trigger : 'new', src: ['any', 'whatsapp', 'web', 'meta', 'sheet', 'manual'].includes(q.src) ? q.src : 'any',
        statusIs: normStatus(q.statusIs) || '', field: String(q.field || '').slice(0, 60), contains: String(q.contains || '').slice(0, 120), inSheet: sheet(q.inSheet) && sheet(q.inSheet).businessId === x.id ? q.inSheet : '',
        act: { sheet: sheet((q.act || {}).sheet) && sheet(q.act.sheet).businessId === x.id ? q.act.sheet : '', owner: canAssignTo(x.id, (q.act || {}).owner) && (q.act || {}).owner ? q.act.owner : ((q.act || {}).owner === 'round' ? 'round' : ''), status: normStatus((q.act || {}).status) || '', priority: normPrio((q.act || {}).priority) || '', color: okColor((q.act || {}).color) ? q.act.color : '', fuHours: Math.max(0, Math.min(24 * 60, +(q.act || {}).fuHours || 0)), note: String((q.act || {}).note || '').slice(0, 200) }
      }));
    }
    function fieldVal(r, f) {
      const k = String(f || '').toLowerCase(); if (!k) return [r.name, r.phone, r.email, r.notes, r.source, r.wa && r.wa.msg, r.wa && r.wa.auto, ...Object.values(r.data || {})].join(' ');
      if (k === 'message' || k === 'whatsapp') return r.wa ? r.wa.msg || '' : ''; if (k === 'automation') return r.wa ? r.wa.auto || '' : '';
      if (['name', 'phone', 'email', 'notes', 'source', 'status', 'priority'].includes(k)) return r[k] || '';
      const sh = sheet(r.sheetId), c = sh && sh.columns.find(x => x.name.toLowerCase() === k); return c ? (r.data || {})[c.id] || '' : '';
    }
    function applyRules(r, trig) {
      const b = biz(r.businessId); if (!b || !Array.isArray(b.rules) || !b.rules.length) return;
      r.auto = r.auto || [];
      for (const q of b.rules) {
        if (!q.on || q.trigger !== trig) continue;
        const key = q.id + ':' + trig + (trig === 'status' ? ':' + r.status : '');
        if (r.auto.includes(key)) continue;   // never run the same rule twice on the same record
        if (q.src !== 'any' && SRC_OF(r) !== q.src) continue;
        if (q.inSheet && r.sheetId !== q.inSheet) continue;
        if (trig === 'status' && q.statusIs && r.status !== q.statusIs) continue;
        if (q.contains && !String(fieldVal(r, q.field)).toLowerCase().includes(q.contains.toLowerCase())) continue;
        const a = q.act, done = [];
        if (a.sheet && a.sheet !== r.sheetId) { r.sheetId = a.sheet; done.push('moved to ' + (sheet(a.sheet) || {}).name); }
        if (a.owner) { const o = a.owner === 'round' ? autoOwner(b, true) : a.owner; if (o && o !== r.owner) { r.owner = o; r.asg = { by: '', at: now(), how: 'Automation' }; done.push('assigned to ' + uname(o)); } }
        if (a.status && a.status !== r.status) { r.status = a.status; done.push('status ' + a.status); }
        if (a.priority) { r.priority = a.priority; done.push('priority ' + a.priority); }
        if (a.color) { r.color = a.color; done.push('colour'); }
        if (a.fuHours) { r.followUp = now() + a.fuHours * 36e5; done.push('follow-up in ' + a.fuHours + 'h'); }
        if (a.note) { r.notes = r.notes ? r.notes + ' · ' + a.note : a.note; }
        r.auto.push(key); r.auto = r.auto.slice(-40); if (done.length) syncBack(r, ['owner', 'status', 'priority', 'followUp', 'color']);
        log(r, { name: 'Automation' }, `Rule “${q.name}”: ${done.join(', ') || 'ran'}`);
        b.autoLog = b.autoLog || []; b.autoLog.unshift({ at: now(), rule: q.name, rid: r.id, who: r.name || r.phone || '', did: done.join(', ') }); b.autoLog = b.autoLog.slice(0, 300);
      }
    }
    // cell history (old -> new) for every user edit; capped so the database stays small
    const HIST_KEYS = ['name', 'phone', 'email', 'source', 'status', 'priority', 'owner', 'followUp', 'closed', 'price', 'notes', 'sheetId', 'budget', 'added', 'color'];
    const HIST_MAX = 40000, HIST_SYS = 10000;   // edits by people are kept longest; changes by a sheet sync are the first to go
    let deniedCount = 0;
    function histPush(e) {
      db.hist = db.hist || []; db.hist.push(e); if (db.hist.length <= HIST_MAX + 1000) return;
      const sys = db.hist.filter(h => h.uid === 'system'), cut = sys.length > HIST_SYS ? sys[sys.length - HIST_SYS].at : 0;
      if (cut) db.hist = db.hist.filter(h => h.uid !== 'system' || h.at >= cut);
      if (db.hist.length > HIST_MAX) db.hist.splice(0, db.hist.length - HIST_MAX);
    }
    // changes that live outside the row itself (deal, payments, appointments, commission): same history, same "last update"
    // k: 'x:Label' everybody, 'v:Label' deal money, 'c:Label' commission
    function recTouch(u, r, list, counted) {
      const ch = list.filter(([k, o, n]) => JSON.stringify(o ?? '') !== JSON.stringify(n ?? '')); if (!r || !ch.length) return;
      const t = now(); ch.forEach(([k, o, n]) => histPush({ at: t, bid: r.businessId, sid: r.sheetId, rid: r.id, uid: u ? u.id : 'system', by: u ? u.name : 'System', k, o: o ?? null, n: n ?? null }));
      if (u && u.id !== 'system') delete r.repNew;
      r.updated = t; if (u && u.id !== 'system') { r.eBy = u.name; r.eAt = t; if (!counted) try { workHit(u, r, {}, r.status); } catch (e) {} }
    }
    const emptyV = v => v == null || v === '' || (Array.isArray(v) && !v.length);
    // which keys of a patch this person may not change (column permissions + required columns)
    // What a team member may change on a lead (Settings → Admin options, or per person in Permissions & access): empty fields can always be
    // filled; changing who the lead is (name, phone, email, source, dates) needs lead.who; emptying a filled field needs lead.clear.
    // Deleting a lead is only for the business admin.
    const WHO_KEYS = ['name', 'phone', 'email', 'source', 'added'];
    const WHO_COL = /phone|mobile|whats ?app|^number|assignee|\bpoc\b|^(full |lead |customer |client )?name$|^(lead |enquiry )?date( added)?$/i;
    function protectedKeys(r, p, u) {
      if (!u || u.role !== 'staff' || !biz(r.businessId)) return []; const who = can(u, r.businessId, 'lead.who'), clr = can(u, r.businessId, 'lead.clear'), asg = can(u, r.businessId, 'lead.assign');
      const out = [], sh = sheet(r.sheetId), map = (sh && sh.master && sh.master.map) || {}, dc = (mcols(r.businessId).find(c => c.fx === 'date') || {}).id, same = (a, b) => String(a ?? '').trim() === String(b ?? '').trim();
      const bad = (cur, val, w) => !emptyV(cur) && !same(cur, val) && ((w && !who) || (emptyV(val) && !clr));
      for (const k of Object.keys(p)) {
        if (k === 'data' && p.data && typeof p.data === 'object') { for (const c in p.data) { const col = sh && (sh.columns || []).find(x => x.id === c), t = map[c]; if ((t === 'owner' && !asg && !same((r.data || {})[c], p.data[c]) && !emptyV((r.data || {})[c])) || bad((r.data || {})[c], p.data[c], WHO_KEYS.includes(t) || t === 'owner' || (dc && t === 'm:' + dc) || (col && WHO_COL.test(String(col.name).trim())))) out.push('d:' + c); } }
        else if (k === 'm' && p.m && typeof p.m === 'object') { for (const id in p.m) if (bad((r.m || {})[id], p.m[id], id === dc)) out.push('m:' + id); }
        else if (k === 'sheetId') { if (p.sheetId !== r.sheetId && !(who && clr)) out.push(k); }
        else if (k === 'added') { if (r.added && parseTime(p.added) !== r.added && (!who || (!parseTime(p.added) && !clr))) out.push(k); }
        else if (WHO_KEYS.includes(k) || ['notes', 'price', 'budget', 'closed'].includes(k)) { if (bad(r[k], p[k], WHO_KEYS.includes(k))) out.push(k); }
      }
      return out;
    }
    function deniedKeys(r, p, u) {
      const sh = sheet(r.sheetId), out = [];
      const req = k => !!((sh && sh.colPerm || {})[k] || {}).req;
      for (const k of Object.keys(p)) {
        if (k === 'data' && p.data && typeof p.data === 'object') { for (const c in p.data) { const key = 'd:' + c; if (colAccess(u, sh, key) !== 'edit' || (req(key) && emptyV(p.data[c]))) out.push(key); } continue; }
        if (k === 'm' && p.m && typeof p.m === 'object') { for (const id in p.m) { const key = 'm:' + id; if (colAccess(u, sh, key) !== 'edit' || (req(key) && emptyV(p.m[id]))) out.push(key); } continue; }
        const key = k === 'followUp' || FIELD_KEYS.includes(k) ? k : null;
        if (key && (colAccess(u, sh, key) !== 'edit' || (req(key) && emptyV(p[k])))) out.push(key);
        else if (u && u.id !== 'system' && biz(r.businessId)) {
          if (k === 'price' && num(p.price) !== (r.price ?? null) && !can(u, r.businessId, 'fin.editDeal')) out.push(k);
          // emptying a follow-up is cancelling it; marking it done is not
          if (k === 'followUp' && r.followUp && !parseTime(p.followUp) && !p.fuDone && !can(u, r.businessId, 'fu.delete')) out.push(k);
        }
      }
      return out;
    }
    // master fields of a row: snapshot + diff, so changes made outside the sheet (master sheet, record panel,
    // conversions, follow-ups, automation) are written back into the connected sheet columns
    const M_KEYS = ['name', 'phone', 'email', 'source', 'status', 'priority', 'owner', 'followUp', 'closed', 'added', 'price', 'budget', 'notes', 'color'];
    const mSnap = r => M_KEYS.map(k => r[k] ?? null);
    const mChanged = (r, before) => M_KEYS.filter((k, i) => String(before[i] ?? '') !== String(r[k] ?? ''));
    function syncBack(r, keys) { try { const sh = sheet(r.sheetId); if (sh && sh.master && sh.master.raw && sh.master.map) masterBack(sh, r, keys || M_KEYS.concat('m')); } catch (e) {} }
    // repeats of this lead that nobody has go to the same person (Settings: Copy from the first lead); a repeat somebody already has stays
    const SAME_OWN = { id: 'system', name: 'Same number (automatic)', role: 'super', businessId: '' };
    function ownRepeats(first, u) {
      if ((biz(first.businessId) || {}).repCopy === false) return 0; let n = 0;
      for (const q of db.rows) if (q.dupOf === first.id && q.status === 'Repeated' && !q.owner && ph10(q.phone) === ph10(first.phone)) { q.owner = first.owner; q.asg = { by: (u && u.id !== 'system' && u.id) || '', at: now(), how: 'Same person as the first lead' }; log(q, u || SAME_OWN, 'Assigned to ' + uname(q.owner) + ' (same person as the first lead with this number)'); recTouch(SAME_OWN, q, [['owner', '', q.owner]]); syncBack(q, ['owner']); n++; }
      return n;
    }
    // once (asked for by the admin, 30 Dec 2026): repeats without a person get the person of the first lead
    function repOwnUpgrade() { if (db.repOwn) return; db.repOwn = 1; let n = 0; const ids = new Set(db.rows.filter(r => r.status === 'Repeated' && r.dupOf && !r.owner).map(r => r.dupOf)); for (const f of db.rows.filter(r => ids.has(r.id) && r.owner)) n += ownRepeats(f, null); if (n) console.log('gave ' + n + ' repeated leads to the person of the first lead'); try { save(); } catch (e) {} }
    function patchRow(r, p, u, o) {
      o = o || {}; if (p && p.phone !== undefined) p = { ...p, phone: fixPhone(p.phone) };
      if (p && p.data) { const shp = sheet(r.sheetId); const pd = { ...p.data }; let ch = false; for (const c of (shp && shp.columns) || []) if (pd[c.id] != null && /phone|mobile|whats ?app|contact (no|number)|^number$|^tel|cell/i.test(c.name)) { const v = fixPhone(pd[c.id]); if (v !== pd[c.id]) { pd[c.id] = v; ch = true; } } if (ch) p = { ...p, data: pd }; }
      const sh0 = sheet(r.sheetId);
      const den = [...new Set([...deniedKeys(r, p, u), ...protectedKeys(r, p, u)])];
      if (den.length) {
        if (o.strict) throw E(403, 'You cannot change or clear: ' + den.map(k => k.startsWith('m:') ? (mcols(r.businessId).find(c => c.id === k.slice(2)) || {}).name || 'a column' : k.startsWith('d:') ? ((sh0 && sh0.columns.find(c => c.id === k.slice(2))) || {}).name || 'a column' : ((sh0 && sh0.labels || {})[k] || ({ price: 'Final deal value', followUp: 'Next follow-up' })[k] || k)).join(', '));
        p = { ...p }; if (p.data) p.data = { ...p.data }; if (p.m) p.m = { ...p.m };
        den.forEach(k => { if (k.startsWith('d:')) delete p.data[k.slice(2)]; else if (k.startsWith('m:')) delete p.m[k.slice(2)]; else delete p[k]; });
        deniedCount += den.length;
      }
      if (r.repNew && u && u.id !== 'system' && Object.keys(p).some(k => !['pos', 'h', 'fmt'].includes(k))) delete r.repNew;   // somebody works on it: from now on it has the colour of Repeated
      const hist = !!u;
      const before = hist ? HIST_KEYS.reduce((m, k) => { m[k] = r[k]; return m; }, {}) : null, bdata = { ...(r.data || {}) }, bm = { ...(r.m || {}) }, bDone = r.fuDone || null;
      const sh = sh0, mBefore = mSnap(r), wSt0 = r.status;
      for (const k of Object.keys(p)) {
        const v = p[k];
        if (k === 'data') { for (const c in v) if (sh && sh.columns.some(x => x.id === c)) r.data[c] = v[c]; continue; }
        if (k === 'owner') { if (!can(u, r.businessId, 'lead.assign')) continue; if (!canAssignTo(r.businessId, v)) throw E(400, 'That person is not part of this business'); if (r.owner !== v) { r.owner = v || ''; r.asg = { by: u && u.id || '', at: now(), how: o.how || (r.owner ? 'By hand' : 'Unassigned') }; log(r, u, 'Assigned to ' + uname(r.owner)); if (r.owner && r.status !== 'Repeated') ownRepeats(r, u); } continue; }
        if (k === 'status') { const s = normStatus(v); if (!s || s === r.status) continue; log(r, u, `Status: ${r.status} → ${s}`); r.status = s; if (['Won', 'Lost'].includes(s)) { if (!r.closed) r.closed = now(); } else r.closed = null; if (['Won', 'Lost', 'Junk'].includes(s) && r.followUp) { r.followUp = null; try { fuSync(r, u); } catch (e) {} } try { applyRules(r, 'status'); } catch (e) {} continue; }
        if (k === 'followUp') { if (u && u.id !== 'system' && r.businessId && biz(r.businessId) && !can(u, r.businessId, 'fu.edit')) { deniedCount++; continue; } r.followUp = parseTime(v); if (r.followUp) delete r.fuDone; try { fuSync(r, u); } catch (e) {} log(r, u, r.followUp ? 'Follow-up set: ' + new Date(r.followUp).toLocaleString('en-IN') : 'Follow-up cleared'); continue; }
        if (k === 'closed' || k === 'added') { r[k] = parseTime(v); continue; }
        if (k === 'price') { if (u && u.id !== 'system' && r.businessId && biz(r.businessId) && !can(u, r.businessId, 'fin.viewDeal')) { deniedCount++; continue; } r.price = num(v); if (r.price != null) log(r, u, 'Sale price: ' + r.price); continue; }
        if (k === 'budget') { if (!can(u, r.businessId, 'fin.editBudget')) { deniedCount++; continue; } const nb = num(v); if (nb !== r.budget) { log(r, u, 'Client budget: ' + (nb ?? '—')); r.budget = nb; } continue; }
        if (k === 'priority') { r.priority = normPrio(v) || r.priority; continue; }
        if (k === 'color') { r.color = okColor(v) ? v : ''; continue; }
        if (k === 'sheetId') { const t = sheet(v); if (t && t.businessId === r.businessId && t.id !== r.sheetId) { log(r, u, `Moved from ${sh ? sh.name : '?'} to ${t.name}`); r.sheetId = t.id; } continue; }
        if (k === 'm' && v && typeof v === 'object') { const ok = new Set(mcols(r.businessId).map(c => c.id)); r.m = r.m || {}; for (const id in v) if (ok.has(id)) { r.m[id] = String(v[id] ?? '').slice(0, 5000); if (r.mAuto && u && u.id !== 'system') delete r.mAuto[id]; } continue; }
        if (k === 'note') { log(r, u, String(v)); continue; }
        if (k === 'fuDone') { if (v) { r.fuDone = now(); r.fuDoneBy = u.name; fuSync(r, u, 'done'); } continue; }
        if (k === 'pos') { const n = Number(v); if (isFinite(n)) r.pos = n; continue; }
        if (k === 'h') { const n = Number(v); r.h = v == null || v === '' || !isFinite(n) ? null : Math.max(24, Math.min(400, Math.round(n))); continue; }
        if (k === 'fmt' && v && typeof v === 'object') { r.fmt = r.fmt || {}; for (const ck in v) { const o = cleanFmt(v[ck]); if (!o) delete r.fmt[ck]; else r.fmt[ck] = o; } continue; }
        if (['name', 'phone', 'email', 'source', 'notes'].includes(k)) r[k] = String(v ?? '');
      }
      if (sh && sh.master && sh.master.raw && sh.master.map) { try {
        const dch = Object.keys(p.data || {}).filter(c => sh.master.map[c] && JSON.stringify(bdata[c] ?? '') !== JSON.stringify((r.data || {})[c] ?? ''));
        if (dch.length && sh.master.on) masterApply(sh, r, u, dch);
        // every master field that changed (directly, or as a side effect: status → closed / follow-up, automation rules) goes back into its sheet column
        const fed = new Set(dch.map(c => sh.master.map[c]));   // fields just filled FROM the sheet keep the typed text
        const ks = mChanged(r, mBefore).filter(k => !fed.has(k)); const mch = {}; for (const id in p.m || {}) if (String(bm[id] ?? '') !== String((r.m || {})[id] ?? '')) mch[id] = true;
        if (Object.keys(mch).length) ks.push('m'); if (ks.length) masterBack(sh, r, ks, mch);
      } catch (e) {} }
      // a person emptying / choosing a dropdown master column by hand is never overridden by auto-detect
      try { const fresh = [p.name, p.notes, p.email, ...Object.values(p.data || {})].filter(x => x != null && x !== '').map(x => Array.isArray(x) ? x.join(' ') : String(x)).join(' \n '); const ad = !p.m && autoDetect(r, fresh); if (ad && sh && sh.master && sh.master.map) masterBack(sh, r, ['m'], ad); } catch (e) {}
      try { fixDates(r); } catch (e) {}
      r.updated = now();
      // "Edited" column: who last changed this row (layout-only changes such as row height / order / formatting do not count)
      if (u && u.id !== 'system' && u.name && Object.keys(p).some(k => !['pos', 'h', 'fmt'].includes(k))) { if (!r.cBy) { const f = (r.log || [])[(r.log || []).length - 1]; r.cBy = (f && f.by) || u.name; r.cAt = (f && f.t) || r.added || now(); } r.eBy = u.name; r.eAt = now(); try { workHit(u, r, p, wSt0); } catch (e) {} }
      if (hist) {
        const base = { at: r.updated, bid: r.businessId, sid: r.sheetId, rid: r.id, uid: u.id, by: u.name };
        for (const k of HIST_KEYS) if (String(before[k] ?? '') !== String(r[k] ?? '')) histPush({ ...base, k, o: before[k] ?? null, n: r[k] ?? null });
        for (const c in r.data || {}) if (JSON.stringify(bdata[c] ?? null) !== JSON.stringify(r.data[c] ?? null)) { if (emptyV(bdata[c]) && emptyV(r.data[c])) continue; histPush({ ...base, k: 'd:' + c, o: bdata[c] ?? null, n: r.data[c] ?? null }); }
        for (const c in r.m || {}) if (String(bm[c] ?? '') !== String(r.m[c] ?? '')) histPush({ ...base, by: (r.mAuto || {})[c] ? 'Filled automatically' : base.by, k: 'm:' + c, o: bm[c] ?? null, n: r.m[c] ?? null });
        if (r.fuDone && r.fuDone !== bDone) histPush({ ...base, k: 'fuDone', o: null, n: r.fuDone });
      }
      return r;
    }

    function addColumns(sh, names) {
      const map = {};
      for (const n of names) {
        const name = String(n).trim(); if (!name) continue;
        let c = sh.columns.find(x => x.name.toLowerCase() === name.toLowerCase());
        if (!c) { c = { id: 'c' + uid(), name, type: 'text' }; sh.columns.push(c); }
        map[name] = c.id;
      }
      return map;
    }

    function bulkInsert(sh, list, u, dedupe, blank) {
      const mine = db.rows.filter(r => r.sheetId === sh.id);
      const seen = new Set(mine.flatMap(r => [digits(r.phone), r.ref].filter(Boolean)));
      let pos = mine.reduce((m, x) => x.pos > m ? x.pos : m, 0);
      const out = []; let skipped = 0;
      for (const d of list) {
        const key = digits(d.phone);
        if (dedupe && ((key && seen.has(key)) || (d.ref && seen.has(d.ref)))) { skipped++; continue; }
        if (!blank && !d.name && !d.phone && !d.email && !(d.data && Object.values(d.data).some(Boolean))) { skipped++; continue; }
        const r = makeRow(sh, d, u, { pos: ++pos }); db.rows.push(r); out.push(r);
        if (key) seen.add(key); if (d.ref) seen.add(d.ref);
      }
      sh.updated = now();
      return { rows: out, skipped };
    }

    function upsert(list, businessId, items, source, fields) {
      let n = 0;
      for (const s of items) {
        const date = String(s.date || '').slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
        const campaign = String(s.campaign || 'Manual entry').trim() || 'Manual entry';
        let e = list.find(x => x.businessId === businessId && x.date === date && x.campaign === campaign);
        if (!e) { e = { id: uid(), businessId, date, campaign }; list.push(e); }
        for (const f of fields) e[f] = num(s[f]) || 0;
        if (s.subject !== undefined) e.subject = String(s.subject || '');
        e.source = source || s.source || 'manual'; e.updated = now();
        n++;
      }
      return n;
    }
    const SPEND_F = ['spend', 'impressions', 'clicks', 'leads'];
    const EMAIL_F = ['sent', 'delivered', 'opened', 'clicked', 'replies', 'leads', 'unsubscribed', 'cost'];

    const metaConf = b => { need(b.meta && b.meta.token, 400, 'Meta is not connected for this business'); return b.meta; };
    const rvConf = b => { need(b.rarevo && b.rarevo.key, 400, 'Rarevo WhatsApp is not connected for this business'); return b.rarevo; };
    function syncLog(b, kind, ok, msg, extra) { b.syncs = b.syncs || []; b.syncs.unshift({ at: now(), kind, ok: !!ok, msg: String(msg || '').slice(0, 300), ...(extra || {}) }); b.syncs = b.syncs.slice(0, 150); }
    async function guard(b, key, fn) {
      const kind = key === 'rarevo' ? 'WhatsApp' : key === 'meta' ? 'Meta' : key;
      try { const r = await fn(); b[key].status = 'ok'; b[key].error = ''; b[key].lastSync = now(); syncLog(b, kind, true, r && r.count != null ? `${r.count} contacts · ${r.added || 0} new · ${r.updated || 0} updated${r.failed ? ' · ' + r.failed + ' failed' : ''}` : (r && r.imported != null ? `${r.imported} leads imported` : 'OK'), { added: (r && r.added) || 0, failed: (r && r.failed) || 0 }); return r; }
      catch (e) { if (e.status) throw e; b[key].status = 'error'; b[key].error = e.message; syncLog(b, kind, false, e.message); save(); throw E(502, e.message); }
    }

    /* ---------------- routes ---------------- */
    const R = [];
    const on = (m, p, f) => R.push([m, new RegExp('^' + p.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), f]);
    const superOnly = u => need(isFull(u), 403, 'Only the main system admin can do this');
    const superPerm = (u, perm) => need(sp(u, perm), 403, 'You do not have permission for this — ask the main system admin');
    const manage = (u, bid) => { need(biz(bid), 404, 'Business not found'); need(canManage(u, bid), 403, 'Only the business admin can do this'); return biz(bid); };
    const work = (u, bid) => { need(biz(bid), 404, 'Business not found'); need(canWork(u, bid), 403, 'Only the business admin or a manager can do this'); return biz(bid); };
    function revokeSessions(uidv, keep) { const s = db.sessions || {}; let n = 0; for (const k in s) if (s[k].uid === uidv && k !== keep) { delete s[k]; n++; } return n; }
    const see = (u, bid) => { need(biz(bid), 404, 'Business not found'); need(canSeeBiz(u, bid), 403, 'You do not have access to this business'); return biz(bid); };

    // epoch: changes whenever the server restarts or updates; a browser copy from another epoch is thrown away and loaded fresh
    const EPOCH = Date.now().toString(36);
    on('GET', '/bootstrap', u => bootData(u, 0));
    // only what changed since the browser's copy: rows edited after `since`, the ids of every row still visible (to drop deleted ones), and the small lists
    on('GET', '/changes', (u, p, b, q) => { const since = +(q && q.get('since')) || 0; need(since > 0, 400, 'since is required'); if ((db.wAt || 0) < since - 3000 && !db.rows.some(r => (r.updated || 0) >= since - 3000)) return { same: true, epoch: EPOCH, now: now(), me: { id: u.id } }; return bootData(u, since); });
    function bootData(u, since) {
      const bizs = db.businesses.filter(b => canSeeBiz(u, b.id)), ids = new Set(bizs.map(b => b.id));
      const users = isFull(u) ? db.users : isSuper(u) ? db.users.filter(x => x.role === 'super' || ids.has(x.businessId) || x.id === u.id) : db.users.filter(x => x.id === u.id || (u.businessId && x.businessId === u.businessId) || (!x.businessId && x.role === 'staff' && db.rows.some(r => ids.has(r.businessId) && r.owner === x.id)));
      // rows go out without their activity log (fetched per record) and without columns this person may not see
      const masks = new Map(); db.sheets.forEach(s => { if (ids.has(s.businessId)) masks.set(s.id, colMask(u, s)); });
      const lite = r => { const o = {}; for (const k in r) if (k !== 'log' && k !== 'auto') o[k] = r[k]; const m = masks.get(r.sheetId); return m && m.hide.length ? maskRow(o, m.hide) : o; };
      return {
        me: pubUser(u), users: users.map(pubUser), bizCats: BIZ_CATS, baseSources: BASE_SRC,
        businesses: bizs.map(b => { const o = pubBiz(b); if (!canManage(u, b.id)) { delete o.web; delete o.rarevo; delete o.meta; delete o.waFailed; } return o; }), forms: db.forms.filter(f => canManage(u, f.businessId)),
        sheets: db.sheets.filter(s => ids.has(s.businessId)).map(s => ({ ...s, myCols: masks.get(s.id) || { hide: [], view: [] } })),
        ...(() => { const vis = db.rows.filter(r => ids.has(r.businessId) && canSeeRow(u, r)); return since ? { delta: true, ids: vis.map(r => r.id), rows: vis.filter(r => (r.updated || 0) >= since - 3000).map(lite) } : { rows: vis.map(lite) }; })(),
        epoch: EPOCH, now: now(), rev: db.rev || 0,
        requests: db.requests.filter(q => ids.has(q.businessId) && (canManage(u, q.businessId) || q.userId === u.id)),
        spend: db.spend.filter(s => canManage(u, s.businessId)), emails: db.emails.filter(s => canManage(u, s.businessId)),
        statuses: STATUSES, priorities: PRIOS, colors: COLORS, brand: pubBrand(),
        srcAlerts: srcAlerts(u), msReady: msReady(),
        ...v8Boot(u, ids, new Set(db.rows.filter(r => ids.has(r.businessId) && canSeeRow(u, r)).map(r => r.id)))
      };
    }

    // team
    on('POST', '/users', async (u, p, b) => {
      need(isSuper(u) || u.role === 'owner', 403, 'Only admins can add people'); if (isSuper(u)) superPerm(u, 'users');
      need(String(b.name || '').trim(), 400, 'Name is required');
      let role = ROLES.includes(b.role) ? b.role : 'staff', businessId = String(b.businessId || '');
      if (!isSuper(u)) { need(['manager', 'staff', 'viewer'].includes(role), 403, 'Business admins can add managers, team members and viewers'); businessId = u.businessId; }
      if (role === 'super') { need(isFull(u), 403, 'Only the main system admin can add RAREVO team logins'); businessId = ''; }
      if (isSuper(u) && businessId) need(superIn(u, businessId), 403, 'You do not have access to that business');
      if (role === 'owner') need(biz(businessId), 400, 'Choose the business for this business admin');
      if (businessId) need(biz(businessId), 400, 'Business not found');
      const email = String(b.email || '').trim().toLowerCase();
      if (email) need(!db.users.some(x => String(x.email || '').toLowerCase() === email || x.username === email), 400, 'That email is already used');
      let username = String(b.username || '').trim().toLowerCase();
      if (username) need(!db.users.some(x => x.username === username || String(x.email || '').toLowerCase() === username), 400, 'That username is already used');
      else { const bb = biz(businessId); username = uniqueUser(role === 'super' ? slugify(b.name).replace(/-/g, '.') : (bb ? bb.slug + '.' : '') + (role === 'owner' ? 'admin' : slugify(String(b.name).split(' ')[0]))); }
      if (hash) need(String(b.password || '').length >= 8, 400, 'Password must be at least 8 characters');
      const x = { id: 'u' + uid(), name: String(b.name).trim(), username, email, phone: String(b.phone || ''), role, businessId, createdAt: now() };
      if (hash) x.password = await hash(b.password);
      x.mustChange = true;
      db.users.push(x); setPerms(u, x, b);
      if (role === 'staff' && businessId && b.pool !== false) { const bb = biz(businessId); bb.assign = bb.assign || { mode: 'manual', pool: [], idx: 0 }; bb.assign.pool = [...new Set([...(bb.assign.pool || []), x.id])]; }
      return pubUser(x);
    });
    const canEditUser = (u, t) => isFull(u) || t.id === u.id || (isSuper(u) && sp(u, 'users') && t.role !== 'super' && (!t.businessId || superIn(u, t.businessId))) || (u.role === 'owner' && t.businessId === u.businessId && t.role !== 'super');
    on('PUT', '/users/:id', async (u, p, b) => {
      const t = userById(p.id); need(t, 404, 'User not found'); need(canEditUser(u, t), 403, 'You cannot change this person');
      if (b.name) t.name = String(b.name).trim();
      if (b.email !== undefined) { const l = String(b.email).trim().toLowerCase(); if (l) need(!db.users.some(x => x.id !== t.id && (String(x.email || '').toLowerCase() === l || x.username === l)), 400, 'That email is already used'); t.email = l; }
      if (b.username) { const l = String(b.username).trim().toLowerCase().replace(/[^a-z0-9._-]/g, ''); need(l && !db.users.some(x => x.id !== t.id && (x.username === l || String(x.email || '').toLowerCase() === l)), 400, 'That username is already used'); t.username = l; }
      if (b.phone !== undefined) t.phone = String(b.phone || '');
      if (b.role && t.id !== u.id && ROLES.includes(b.role)) { if (b.role === 'super') { superOnly(u); t.businessId = ''; } if (!isSuper(u)) need(['manager', 'staff', 'viewer'].includes(b.role), 403, 'Business admins can set manager, team member or viewer'); if (t.role !== b.role) revokeSessions(t.id); t.role = b.role; }
      if (isSuper(u) && b.businessId !== undefined && t.role !== 'super') { need(!b.businessId || biz(b.businessId), 400, 'Business not found'); t.businessId = b.businessId || ''; }
      if (t.role === 'owner') need(t.businessId, 400, 'A business admin needs a business');
      if (b.password) { need(String(b.password).length >= 8, 400, 'Password must be at least 8 characters'); if (hash) t.password = await hash(b.password); t.mustChange = t.id !== u.id; t.pwAt = now(); if (t.id !== u.id) revokeSessions(t.id); }
      if (b.disabled !== undefined) { need(t.id !== u.id, 400, 'You cannot block yourself'); t.disabled = !!b.disabled; if (t.disabled) revokeSessions(t.id); }
      setPerms(u, t, b);
      return pubUser(t);
    });
    on('DELETE', '/users/:id', (u, p) => {
      const t = userById(p.id); need(t, 404, 'User not found'); need(canEditUser(u, t), 403, 'You cannot remove this person'); need(t.id !== u.id, 400, 'You cannot remove yourself');
      need(!(t.role === 'super' && db.users.filter(x => x.role === 'super').length < 2), 400, 'Keep at least one system admin');
      db.users = db.users.filter(x => x.id !== t.id);
      db.rows.forEach(r => { if (r.owner === t.id) { r.owner = ''; syncBack(r, ['owner']); } });
      db.businesses.forEach(b => { if (b.assign) b.assign.pool = (b.assign.pool || []).filter(x => x !== t.id); if (b.masterAccess) b.masterAccess.view = (b.masterAccess.view || []).filter(x => x !== t.id); b.masterAccess.edit = (b.masterAccess.edit || []).filter(x => x !== t.id); ['none', 'ro'].forEach(k => { if (b.masterAccess[k]) b.masterAccess[k] = b.masterAccess[k].filter(x => x !== t.id); }); });
      db.sheets.forEach(s => { s.access.view = s.access.view.filter(x => x !== t.id); s.access.edit = s.access.edit.filter(x => x !== t.id); });
      db.requests = db.requests.filter(q => q.userId !== t.id);
      return { ok: true };
    });

    // businesses
    function applyCategory(x, mainK, sub) {
      const c = BIZ_CATS.find(q => q.k === mainK); need(c, 400, 'Choose a main category');
      x.mainCat = c.k; x.subCat = c.subs.includes(sub) ? sub : (sub ? String(sub).trim().slice(0, 60) : '');
      if (x.subCat) x.industry = x.subCat;
      const L = x.masterCols = x.masterCols || [], have = new Set(L.map(m => String(m.name).trim().toLowerCase())), added = [];
      for (const [name, type, ops] of c.cols) { if (have.has(name.toLowerCase()) || MASTER_FIELDS.some(f => f[1].toLowerCase() === name.toLowerCase())) continue; const o = { id: 'mc' + uid(), name, type, cat: c.k }; if (ops) o.options = ops.slice(); L.push(o); added.push(name); }
      x.sources = [...new Set([...(x.sources || []), ...BASE_SRC, ...c.src])];
      const fill = (fx, list, kw) => { const col = L.find(m => m.fx === fx); if (!col) return; col.type = 'select'; col.options = [...new Set([...(col.options || []), ...list])].slice(0, 200); col.kw = col.kw || {}; for (const k in (kw || {})) if (!col.kw[k]) col.kw[k] = kw[k]; for (const o of list) if (!(o in col.kw)) col.kw[o] = o.toLowerCase(); if (col.auto === undefined) col.auto = true; };
      fill('category', Object.keys(c.cats || {}), c.cats); fill('product', c.prods || [], c.pkw);
      return added;
    }
    // auto-detect: an empty dropdown master column is filled when a word of the row (name, notes, any cell) matches an option or its keywords
    const isWc = ch => !!ch && ((ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9'));
    // whole-word match, plural "s" / "es" allowed: "bags" matches "bag", "bagpack" does not
    const hasWord = (t, w) => { for (let i = t.indexOf(w); i >= 0; i = t.indexOf(w, i + 1)) { if (isWc(t[i - 1])) continue; const e = i + w.length; if (!isWc(t[e]) || (t[e] === 's' && !isWc(t[e + 1])) || (t[e] === 'e' && t[e + 1] === 's' && !isWc(t[e + 2]))) return i; } return -1; };
    // text of a row that auto-detect reads (sheet cells that feed master columns are left out)
    function rowText(r, b) { const sh = sheet(r.sheetId), mp = (sh && sh.master && sh.master.map) || {};
      return [r.name, r.notes, r.email, ...Object.entries(r.data || {}).filter(([k]) => !String(mp[k] || '').startsWith('m:')).map(e => e[1]), ...Object.entries(r.m || {}).filter(([id]) => !b.masterCols.some(x => x.id === id && x.type === 'select')).map(e => e[1]), (sh && sh.name) || ''].map(v => Array.isArray(v) ? v.join(' ') : String(v ?? '')).join(' \n ').toLowerCase(); }
    // the option of column c that the text mentions first (longer keyword wins a tie: "video editor" over "video")
    function bestOpt(c, text) { if (!text || !text.trim()) return null; let best = null, at = Infinity, bl = 0;
      for (const op of c.options || []) { if (!Object.prototype.hasOwnProperty.call(c.kw || {}, op)) continue; const ws = [op, ...String((c.kw || {})[op] || '').split(',')].map(x => x.trim().toLowerCase()).filter(x => x.length > 1);
        for (const w of ws) { const i = hasWord(text, w); if (i >= 0 && (i < at || (i === at && w.length > bl))) { at = i; best = op; bl = w.length; } } }
      return best; }
    // fills empty dropdown master columns from the row's words. A value auto-detect set itself (r.mAuto) follows new text:
    // `fresh` = the words just typed / synced, tried first, so "… 05/11/2026 web" moves the row to Website. A value a person
    // picked by hand is never changed.
    function autoDetect(r, fresh) {
      const b = biz(r.businessId); if (!b || !b.masterCols) return false; let ch = false, text = null; const was = {}, fr = String(fresh || '').toLowerCase();
      for (const c of b.masterCols) { if (c.type !== 'select' || c.auto === false || c.fx === 'temp' || !(c.options || []).length) continue; r.m = r.m || {};
        const cur = String(r.m[c.id] || '').trim(), auto = !!(r.mAuto && r.mAuto[c.id]); if (cur && !(auto && fr)) continue;
        let best = fr ? bestOpt(c, fr) : null;
        if (!best && !cur) { if (text == null) text = rowText(r, b); best = bestOpt(c, text); }
        if (best && best !== cur) { was[c.id] = cur; r.m[c.id] = best; (r.mAuto = r.mAuto || {})[c.id] = 1; ch = true; } }
      return ch ? was : false;   // the changed columns with their old values
    }
    function detectAll(x) { let n = 0; for (const r of db.rows) if (r.businessId === x.id && !r.deleted) { const ad = autoDetect(r); if (ad) { n++; const sh = sheet(r.sheetId); if (sh && sh.master && sh.master.map) masterBack(sh, r, ['m'], ad); r.updated = now(); } } return n; }
    on('POST', '/businesses/:id/autodetect', (u, p, b) => { const x = manage(u, p.id); let n = 0; const t0 = now();
      for (const r of db.rows) if (r.businessId === x.id && !r.deleted) { const ad = autoDetect(r); if (ad) { n++; const sh = sheet(r.sheetId); if (sh && sh.master && sh.master.map) masterBack(sh, r, ['m'], ad); r.updated = now(); } }
      return { updated: n, rows: db.rows.filter(r => r.businessId === x.id && r.updated >= t0) }; });
    on('POST', '/businesses/:id/source', (u, p, b) => { const x = biz(p.id); need(x, 404, 'Business not found'); see(u, x.id); need(canWork(u, x.id), 403, 'You cannot add sources here');
      const n = String(b.name || '').trim().slice(0, 60); need(n, 400, 'Enter a name'); x.sources = x.sources || []; if (!x.sources.some(s => s.toLowerCase() === n.toLowerCase())) x.sources.push(n); return { business: pubBiz(x) }; });
    // anyone who works in the business can add a new option (category / product) to a dropdown master column, with keywords
    on('POST', '/businesses/:id/mopt', (u, p, b) => { const x = biz(p.id); need(x, 404, 'Business not found'); see(u, x.id); need(canWork(u, x.id) || masterEdit(u, x.id), 403, 'You cannot add options here');
      const c = (x.masterCols || []).find(m => m.id === b.col && m.type === 'select'); need(c, 404, 'Column not found'); const name = String(b.name || '').trim().slice(0, 60); need(name, 400, 'Enter a name');
      c.options = c.options || []; if (!c.options.some(o => o.toLowerCase() === name.toLowerCase())) c.options.push(name); c.kw = c.kw || {}; if (b.kw || !(name in c.kw)) c.kw[name] = String(b.kw || name.toLowerCase()).slice(0, 1000);
      return { masterCols: x.masterCols }; });
    on('GET', '/biz-cats', () => ({ cats: BIZ_CATS, base: BASE_SRC }));
    on('PUT', '/businesses/:id/category', (u, p, b) => { const x = manage(u, p.id); ensureFixed(); const added = applyCategory(x, b.main, b.sub); const n = detectAll(x); return { business: pubBiz(x), added, detected: n, rows: n ? db.rows.filter(r => r.businessId === x.id) : [] }; });
    on('POST', '/businesses', (u, p, b) => {
      superPerm(u, 'businesses'); need(b && String(b.name || '').trim(), 400, 'Business name is required');
      const x = { id: uid(), slug: '', masterAccess: { view: [], edit: [] }, name: String(b.name).trim(), industry: b.industry || '', phone: b.phone || '', status: b.status || 'active', color: b.color || '', currency: b.currency || 'INR',
        meetEmails: b.meetEmails || '', colorLabels: { red: 'Hot', orange: 'Urgent', yellow: 'Waiting', green: 'Ready to close', blue: 'Info sent', purple: 'VIP' },
        assign: { mode: 'manual', pool: [], idx: 0 }, rarevo: null, meta: null, web: { key: newKey(), sheetId: '', enabled: true, count: 0, lastAt: null }, createdAt: now() };
      x.slug = uniqueSlug(b.slug || x.name, x.id);
      db.businesses.push(x); ensureFixed(); if (b.main) applyCategory(x, b.main, b.sub); if (u.limited && (u.bizIds || []).length) u.bizIds.push(x.id);
      const sh = { id: uid(), businessId: x.id, name: 'Sheet 1', category: 'General', columns: [], labels: {}, hidden: [], widths: {}, order: [], bin: [], access: { view: [], edit: [] }, source: 'manual', createdAt: now(), updated: now() };
      db.sheets.push(sh);
      return { business: pubBiz(x), sheet: sh };
    });
    on('PUT', '/businesses/:id', (u, p, b) => {
      const x = manage(u, p.id);
      for (const k of ['name', 'industry', 'color', 'currency', 'meetEmails', 'colorLabels', 'colorHex', 'assign', 'phone']) if (b[k] !== undefined) x[k] = b[k];
      if (b.status !== undefined && sp(u, 'businesses')) { need(BSTATUS.includes(b.status), 400, 'Unknown status'); x.status = b.status; if (b.status === 'revoked') db.users.forEach(t => { if (t.businessId === x.id) revokeSessions(t.id); }); }
      if (b.work && typeof b.work === 'object') { const n = (v, lo, hi, df) => { v = Number(v); return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : df; }; const c = workCfg(x); x.work = { newH: n(b.work.newH, 0.25, 72, c.newH), idleH: n(b.work.idleH, 0.5, 12, c.idleH), targetAll: n(b.work.targetAll, 0, 1000, c.targetAll), fuTarget: n(b.work.fuTarget, 0, 1000, c.fuTarget) }; }
      if (Array.isArray(b.rules) && canManage(u, x.id)) x.rules = cleanRules(x, b.rules);
      if (Array.isArray(b.masterOrder) && canManage(u, x.id)) { x.masterOrder = b.masterOrder.map(String).slice(0, 300); x.ordAt = now(); }
      if (canManage(u, x.id)) for (const k of ['staffAll', 'staffSheets', 'staffFull', 'waMonthly', 'repMark', 'repColor', 'repCopy', 'repCol', 'stCell']) { if (typeof b[k] === 'boolean') x[k] = b[k]; else if (k === 'staffFull' && b[k] === 'edit') delete x.staffFull; }   // Settings → Admin options
      // the colour of the whole row by status: a palette name, grey, an own colour (#rrggbb) or '' for none
      if (canManage(u, x.id) && b.stColors && typeof b.stColors === 'object') { x.stColors = x.stColors || {}; for (const k of Object.keys(b.stColors).slice(0, 60)) { const v = b.stColors[k], n = String(k).slice(0, 60); if (['__proto__', 'constructor', 'prototype'].includes(n)) continue; if (v === null) delete x.stColors[n]; else if (v === '' || v === 'grey' || COLORS.includes(v) || /^#[0-9a-f]{6}$/i.test(String(v))) x.stColors[n] = v; } }
      if (b.slug !== undefined && sp(u, 'businesses') && String(b.slug).trim()) x.slug = uniqueSlug(b.slug, x.id);
      return pubBiz(x);
    });
    on('DELETE', '/businesses/:id', (u, p, b) => {
      superOnly(u); need(biz(p.id), 404, 'Business not found');
      need(String((b || {}).confirm || '').trim().toLowerCase() === biz(p.id).name.trim().toLowerCase(), 400, 'Type the business name exactly to delete it');
      db.businesses = db.businesses.filter(x => x.id !== p.id); db.sheets = db.sheets.filter(x => x.businessId !== p.id);
      db.rows = db.rows.filter(x => x.businessId !== p.id); db.spend = db.spend.filter(x => x.businessId !== p.id); db.emails = db.emails.filter(x => x.businessId !== p.id); db.forms = db.forms.filter(x => x.businessId !== p.id);
      // logins of a deleted business are blocked (never left as free-floating accounts)
      db.users.forEach(x => { if (x.businessId === p.id) { x.disabled = true; revokeSessions(x.id); x.businessId = ''; if (x.role === 'owner' || x.role === 'manager') x.role = 'staff'; } });
      db.hist = (db.hist || []).filter(h => h.bid !== p.id);
      delete db.contacts[p.id]; delete db.summaries[p.id]; return { ok: true };
    });

    // connections
    on('PUT', '/businesses/:id/rarevo', async (u, p, b) => {
      const x = manage(u, p.id);
      need(b.url && b.key && b.password, 400, 'API URL, API key and API password are all required');
      x.rarevo = { url: String(b.url).trim().replace(/\/+$/, ''), key: String(b.key).trim(), password: String(b.password).trim(), connectedAt: now(), status: 'pending', error: '', lastSync: null };
      try { if (integ.rarevo) { db.summaries[x.id] = await integ.rarevo.summary(x.rarevo); x.rarevo.status = 'ok'; } }
      catch (e) { x.rarevo.status = 'error'; x.rarevo.error = e.message; }
      return pubBiz(x);
    });
    on('DELETE', '/businesses/:id/rarevo', (u, p) => { const x = manage(u, p.id); x.rarevo = null; delete db.contacts[x.id]; delete db.summaries[x.id]; return pubBiz(x); });
    on('PUT', '/businesses/:id/meta', async (u, p, b) => {
      const x = manage(u, p.id);
      need(b.adAccountId && b.token, 400, 'Ad account ID and access token are required');
      x.meta = { adAccountId: String(b.adAccountId).trim(), token: String(b.token).trim(), pageId: String(b.pageId || '').trim(), version: String(b.version || 'v23.0').trim(), connectedAt: now(), status: 'pending', error: '', lastSync: null };
      try { if (integ.meta) { const a = await integ.meta.account(x.meta); x.meta.accountName = a.name || ''; if (a.currency) x.currency = a.currency; x.meta.status = 'ok'; } }
      catch (e) { x.meta.status = 'error'; x.meta.error = e.message; }
      return pubBiz(x);
    });
    on('DELETE', '/businesses/:id/meta', (u, p) => { const x = manage(u, p.id); x.meta = null; return pubBiz(x); });

    // Rarevo WhatsApp (read-only)
    on('POST', '/businesses/:id/rarevo/sync', async (u, p) => {
      const x = see(u, p.id); const c = rvConf(x);
      return guard(x, 'rarevo', async () => {
        const [list, sum] = await Promise.all([integ.rarevo.contacts(c), integ.rarevo.summary(c).catch(() => db.summaries[x.id] || null)]);
        db.contacts[x.id] = list; db.summaries[x.id] = sum;
        const auto = x.waAuto !== false ? waAuto(x, list) : { added: 0, updated: 0 };
        return { count: list.length, ...auto };
      }).then(r => { r.business = pubBiz(x); return r; });
    });
    on('GET', '/businesses/:id/contacts', (u, p) => { const x = see(u, p.id), mine = myNumbers(u, x.id); return { contacts: (db.contacts[x.id] || []).filter(c => !mine || mine.has(ph10(c.number))), summary: db.summaries[x.id] || null }; });
    on('GET', '/businesses/:id/contacts/:number/messages', async (u, p) => {
      const x = see(u, p.id), mine = myNumbers(u, x.id); need(!mine || mine.has(ph10(decodeURIComponent(p.number))), 403, 'This lead is not assigned to you'); const c = rvConf(x);
      return guard(x, 'rarevo', async () => ({ messages: await integ.rarevo.messages(c, decodeURIComponent(p.number)) }));
    });
    on('POST', '/businesses/:id/contacts/import', (u, p, b) => {
      const x = see(u, p.id); const sh = sheet(b.sheetId); need(sh && sh.businessId === x.id, 400, 'Choose a sheet');
      const mine = myNumbers(u, x.id), nums = new Set((b.numbers || []).map(String).filter(n => !mine || mine.has(ph10(n))));
      const list = (db.contacts[x.id] || []).filter(c => nums.has(String(c.number))).map(c => ({ name: c.name || c.number, phone: c.number, source: 'WhatsApp', notes: c.lastMessage ? 'Last WhatsApp: ' + c.lastMessage : '', added: c.firstAt || c.lastAt || null, ref: 'wa:' + digits(c.number) }));
      return bulkInsert(sh, list, u, true);
    });

    // Meta (spend + lead forms)
    on('POST', '/businesses/:id/meta/sync-spend', async (u, p, b) => {
      const x = manage(u, p.id); const c = metaConf(x);
      const until = b.until || ymd(now()), since = b.since || ymd(now() - 29 * DAY);
      return guard(x, 'meta', async () => {
        const list = await integ.meta.insights(c, since, until);
        db.spend = db.spend.filter(s => !(s.businessId === x.id && s.source === 'meta' && s.date >= since && s.date <= until));
        const n = upsert(db.spend, x.id, list, 'meta', SPEND_F);
        return { count: n, spend: db.spend.filter(s => s.businessId === x.id) };
      }).then(r => { r.business = pubBiz(x); return r; });
    });
    on('GET', '/businesses/:id/meta/forms', async (u, p) => {
      const x = manage(u, p.id); const c = metaConf(x); need(c.pageId, 400, 'Add the Facebook Page ID in the Meta connection to read lead forms');
      return guard(x, 'meta', async () => ({ forms: await integ.meta.forms(c) }));
    });
    on('POST', '/businesses/:id/meta/import-leads', async (u, p, b) => {
      const x = manage(u, p.id); const c = metaConf(x);
      const sh = sheet(b.sheetId); need(sh && sh.businessId === x.id, 400, 'Choose a sheet');
      const forms = b.formIds && b.formIds.length ? b.formIds : [];
      need(forms.length, 400, 'Choose at least one lead form');
      return guard(x, 'meta', async () => {
        let all = [];
        for (const f of forms) all = all.concat(await integ.meta.leads(c, f, b.since ? parseTime(b.since) : null));
        const extra = new Set(); all.forEach(l => Object.keys(l.fields || {}).forEach(k => extra.add(k)));
        const map = addColumns(sh, [...extra]);
        const list = all.map(l => { const data = {}; for (const k in l.fields || {}) data[map[k]] = l.fields[k]; return { name: l.name, phone: l.phone, email: l.email, source: 'Meta Ads', notes: [l.campaign, l.ad].filter(Boolean).join(' · '), added: l.created, ref: 'meta:' + l.id, data }; });
        return bulkInsert(sh, list, u, true);
      }).then(r => ({ ...r, sheet: sh }));
    });
    on('POST', '/spend/bulk', (u, p, b) => { manage(u, b.businessId); const n = upsert(db.spend, b.businessId, b.rows || [], 'manual', SPEND_F); return { count: n, spend: db.spend.filter(s => s.businessId === b.businessId) }; });
    on('DELETE', '/spend/:id', (u, p) => { const s = db.spend.find(x => x.id === p.id); need(s, 404, 'Not found'); manage(u, s.businessId); db.spend = db.spend.filter(x => x.id !== p.id); return { ok: true }; });

    // Email marketing results
    on('POST', '/emails/bulk', (u, p, b) => { manage(u, b.businessId); const n = upsert(db.emails, b.businessId, b.rows || [], b.source || 'manual', EMAIL_F); return { count: n, emails: db.emails.filter(s => s.businessId === b.businessId) }; });
    on('DELETE', '/emails/:id', (u, p) => { const s = db.emails.find(x => x.id === p.id); need(s, 404, 'Not found'); manage(u, s.businessId); db.emails = db.emails.filter(x => x.id !== p.id); return { ok: true }; });

    // sheets
    const cleanCols = cols => cols.map(c => { const o = { id: c.id || 'c' + uid(), name: String(c.name || '').trim() || 'Column', type: ['text', 'number', 'date', 'select', 'multi', 'yesno', 'check'].includes(c.type) ? c.type : 'text', options: Array.isArray(c.options) ? c.options.map(String) : [] }; if (c.dd) o.dd = String(c.dd).slice(0, 40); if (c.dep && typeof c.dep === 'object' && c.dep.col) { o.dep = { col: String(c.dep.col).slice(0, 40), map: {} }; for (const k in c.dep.map || {}) if (Array.isArray(c.dep.map[k])) o.dep.map[String(k).slice(0, 120)] = c.dep.map[k].map(String).slice(0, 200); } return o; });
    on('POST', '/sheets', (u, p, b) => {
      work(u, b.businessId);
      const sh = { id: uid(), businessId: b.businessId, name: String(b.name || 'Untitled sheet').trim(), category: String(b.category || 'General').trim() || 'General', columns: cleanCols(b.columns || []), labels: {}, hidden: [], widths: {}, order: [], bin: [], access: { view: [], edit: [] }, source: b.source || 'manual', createdAt: now(), updated: now() };
      sh.createdBy = u.id; sh.createdByName = u.name; db.sheets.push(sh); return sh;
    });
    on('PUT', '/sheets/:id', (u, p, b) => {
      const sh = sheet(p.id); need(sh, 404, 'Sheet not found'); work(u, sh.businessId);
      if (b.name !== undefined) sh.name = String(b.name).trim() || sh.name;
      if (b.category !== undefined) sh.category = String(b.category).trim() || 'General';
      if (Array.isArray(b.columns)) sh.columns = cleanCols(b.columns);
      if (b.labels && typeof b.labels === 'object') { sh.labels = {}; for (const k of BUILTIN) if (b.labels[k] && String(b.labels[k]).trim()) sh.labels[k] = String(b.labels[k]).trim(); }
      if (Array.isArray(b.hidden)) sh.hidden = b.hidden.filter(k => BUILTIN.includes(k) && k !== 'name');
      if (Array.isArray(b.order)) { sh.order = b.order.map(String).slice(0, 300); sh.ordAt = now(); }
      if (b.cellv && typeof b.cellv === 'object') { sh.cellv = sh.cellv || {}; for (const k in b.cellv) { const x = b.cellv[k]; if (!x) { delete sh.cellv[k]; continue; } if (!['select', 'yesno', 'multi'].includes(x.type)) continue; sh.cellv[String(k).slice(0, 80)] = { type: x.type, options: Array.isArray(x.options) ? x.options.map(String).slice(0, 100) : [] }; } }
      if (b.widths && typeof b.widths === 'object') { sh.widths = sh.widths || {}; for (const k in b.widths) { const w = Math.round(+b.widths[k]); if (w >= 40 && w <= 900) sh.widths[k] = w; } }
      sh.updated = now(); return sh;
    });
    // delete many sheets in one request (missing ones are skipped, not an error)
    on('POST', '/businesses/:id/sheets/delete', (u, p, b) => {
      see(u, p.id); manage(u, p.id); const ids = Array.isArray(b.ids) ? b.ids.slice(0, 500) : []; const done = [], missing = []; let trashed = 0;
      for (const id of ids) { const sh = sheet(id); if (!sh || sh.businessId !== p.id) { missing.push(id); continue; }
        const rs = db.rows.filter(r => r.sheetId === sh.id); if (sh.source === 'gsheet') db.rows = db.rows.filter(r => r.sheetId !== sh.id); else if (rs.length) { trashRows(rs, u); trashed += rs.length; }
        db.sheets = db.sheets.filter(s => s.id !== sh.id); if (db.snaps) delete db.snaps[sh.id];
        (db.sources || []).filter(x => x.tab === sh.id && x.type === 'gsheet').forEach(x => killSource(x, false));
        (db.sources || []).forEach(x => { if (x.tab === sh.id) delete x.tab; if (x.sheetId === sh.id) x.sheetId = ''; });
        const bb = biz(sh.businessId); if (bb && bb.web && bb.web.sheetId === sh.id) bb.web.sheetId = ''; done.push(id); }
      return { ok: true, deleted: done, missing, trashed };
    });
    on('DELETE', '/sheets/:id', (u, p) => {
      const sh = sheet(p.id); need(sh, 404, 'Sheet not found'); manage(u, sh.businessId);
      // any sheet can be deleted, even the last one (the master sheet is then simply empty). Its rows go to Deleted rows and stay there.
      const rs = db.rows.filter(r => r.sheetId === sh.id); const gs = sh.source === 'gsheet'; if (gs) db.rows = db.rows.filter(r => r.sheetId !== sh.id); else if (rs.length) trashRows(rs, u);
      db.sheets = db.sheets.filter(s => s.id !== sh.id); if (db.snaps) delete db.snaps[sh.id];
      (db.sources || []).filter(x => x.tab === sh.id && x.type === 'gsheet').forEach(x => killSource(x, false));
        (db.sources || []).forEach(x => { if (x.tab === sh.id) delete x.tab; if (x.sheetId === sh.id) x.sheetId = ''; });
      const bb = biz(sh.businessId); if (bb && bb.web && bb.web.sheetId === sh.id) bb.web.sheetId = '';
      return { ok: true, trashed: gs ? 0 : rs.length, removed: gs ? rs.length : 0 };
    });

    // access: per-sheet view/edit + master sheet view
    const bizMember = (bid, id) => { const t = userById(id); return !!t && t.businessId === bid && t.role !== 'super'; };
    on('PUT', '/sheets/:id/access', (u, p, b) => {
      const sh = sheet(p.id); need(sh, 404, 'Sheet not found'); manage(u, sh.businessId);
      const edit = [...new Set((b.edit || []).filter(id => bizMember(sh.businessId, id)))];
      const view = [...new Set((b.view || []).filter(id => bizMember(sh.businessId, id) && !edit.includes(id)))];
      sh.access = { view, edit }; return sh;
    });
    on('PUT', '/businesses/:id/master-access', (u, p, b) => {
      const x = manage(u, p.id); if (b.levels && typeof b.levels === 'object') { for (const id in b.levels) { const t = userById(id); if (t && t.businessId === x.id) setMaster(x, t, b.levels[id]); } return pubBiz(x); }
      const isStaff = id => (db.users.find(t => t.id === id) || {}).role === 'staff', ed = [...new Set((b.edit || []).filter(id => bizMember(x.id, id) && isStaff(id)))]; b.view = [...(b.view || []), ...(b.edit || []).filter(id => !ed.includes(id))]; { const vw = [...new Set((b.view || []).filter(id => bizMember(x.id, id) && !ed.includes(id)))], old = x.masterAccess || {}, given = new Set([...vw, ...ed]); x.masterAccess = { view: vw, edit: ed, none: (old.none || []).filter(i => !given.has(i)), ro: (old.ro || []).filter(i => vw.includes(i)) }; } return pubBiz(x);
    });
    on('POST', '/requests', (u, p, b) => {
      const x = see(u, b.businessId); const target = b.sheetId === 'master' ? 'master' : (sheet(b.sheetId) && sheet(b.sheetId).businessId === x.id ? b.sheetId : null);
      need(target, 400, 'Sheet not found');
      const level = b.level === 'edit' && target !== 'master' ? 'edit' : 'view';
      let q = db.requests.find(r => r.userId === u.id && r.sheetId === target && r.status === 'pending');
      if (!q) { q = { id: uid(), businessId: x.id, sheetId: target, userId: u.id, at: now() }; db.requests.push(q); }
      Object.assign(q, { level, note: String(b.note || '').slice(0, 300), status: 'pending', at: now() });
      return q;
    });
    on('PUT', '/requests/:id', (u, p, b) => {
      const q = db.requests.find(r => r.id === p.id); need(q, 404, 'Request not found'); manage(u, q.businessId);
      q.status = b.status === 'approved' ? 'approved' : 'denied'; q.decidedBy = u.name; q.decidedAt = now();
      const level = b.level === 'edit' ? 'edit' : b.level === 'view' ? 'view' : q.level;
      if (q.status === 'approved') {
        if (q.sheetId === 'master') { const x = biz(q.businessId), k = level === 'edit' && (db.users.find(t => t.id === q.userId) || {}).role === 'staff' ? 'edit' : 'view'; x.masterAccess.edit = (x.masterAccess.edit || []).filter(i => i !== q.userId); x.masterAccess.view = (x.masterAccess.view || []).filter(i => i !== q.userId); x.masterAccess[k].push(q.userId); ['none', 'ro'].forEach(z => { x.masterAccess[z] = (x.masterAccess[z] || []).filter(i => i !== q.userId); }); }
        else { const sh = sheet(q.sheetId); if (sh) { sh.access.view = sh.access.view.filter(i => i !== q.userId); sh.access.edit = sh.access.edit.filter(i => i !== q.userId); sh.access[level === 'edit' ? 'edit' : 'view'].push(q.userId); } }
      }
      return { request: q, sheet: q.sheetId !== 'master' ? sheet(q.sheetId) : null, business: pubBiz(biz(q.businessId)) };
    });

    // website collector settings
    on('PUT', '/businesses/:id/web', (u, p, b) => {
      const x = manage(u, p.id); x.web = x.web || {};
      if (b.sheetId !== undefined) { need(!b.sheetId || (sheet(b.sheetId) && sheet(b.sheetId).businessId === x.id), 400, 'Choose a sheet of this business'); x.web.sheetId = b.sheetId; }
      if (b.enabled !== undefined) x.web.enabled = !!b.enabled;
      if (b.newKey) x.web.key = newKey();
      return pubBiz(x);
    });
    // forms
    const FTYPES = ['text', 'email', 'phone', 'textarea', 'select', 'date', 'number', 'check'];
    const cleanForm = (f, b) => {
      if (b.name !== undefined) f.name = String(b.name).trim() || 'Untitled form';
      for (const k of ['title', 'intro', 'thanks', 'color', 'button']) if (b[k] !== undefined) f[k] = String(b[k]);
      if (b.active !== undefined) f.active = !!b.active;
      if (b.sheetId !== undefined) { need(sheet(b.sheetId) && sheet(b.sheetId).businessId === f.businessId, 400, 'Choose a sheet of this business'); f.sheetId = b.sheetId; }
      if (Array.isArray(b.fields)) f.fields = b.fields.slice(0, 40).map(x => ({ id: x.id || 'f' + uid(), label: String(x.label || 'Question').trim().slice(0, 120), type: FTYPES.includes(x.type) ? x.type : 'text', required: !!x.required, options: Array.isArray(x.options) ? x.options.map(String).filter(Boolean).slice(0, 50) : [] }));
      return f;
    };
    on('POST', '/forms', (u, p, b) => {
      const x = manage(u, b.businessId);
      const f = { id: 'fm' + uid(), businessId: x.id, name: 'Enquiry form', title: 'Get in touch', intro: 'Leave your details and we will contact you shortly.', thanks: 'Thank you! We will get back to you soon.', button: 'Submit', color: x.color || '#111827', active: true, sheetId: (db.sheets.find(s => s.businessId === x.id) || {}).id, submissions: 0, createdAt: now(),
        fields: [{ id: 'f' + uid(), label: 'Name', type: 'text', required: true, options: [] }, { id: 'f' + uid(), label: 'Phone', type: 'phone', required: true, options: [] }, { id: 'f' + uid(), label: 'Email', type: 'email', required: false, options: [] }, { id: 'f' + uid(), label: 'Message', type: 'textarea', required: false, options: [] }] };
      cleanForm(f, b); db.forms.push(f); return f;
    });
    on('PUT', '/forms/:id', (u, p, b) => { const f = db.forms.find(x => x.id === p.id); need(f, 404, 'Form not found'); manage(u, f.businessId); return cleanForm(f, b); });
    on('DELETE', '/forms/:id', (u, p) => { const f = db.forms.find(x => x.id === p.id); need(f, 404, 'Form not found'); manage(u, f.businessId); db.forms = db.forms.filter(x => x.id !== p.id); return { ok: true }; });

    // WhatsApp contacts -> master sheet (a "WhatsApp" sheet), matched by phone
    // one WhatsApp sheet per month (India time): "WhatsApp Leads – January 2027". A new month copies the first WhatsApp sheet:
    // same columns, widths, access, auto-assign and the same master-sheet connection, so it needs no setting up.
    const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const waMonthKey = t => { const d = new Date((t || now()) + 330 * 60000); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0'); };
    // name of a month's WhatsApp sheet from the business's pattern: {Month} January · {Mon} Jan · {MM} 01 · {Year} 2027 · {YY} 27
    const WA_NAME = 'WhatsApp Leads – {Month} {Year}';
    const waNameFrom = (pat, k) => { const [y, m] = k.split('-'); return String(pat || WA_NAME).replace(/\{Month\}/gi, MONTHS[+m - 1]).replace(/\{Mon\}/gi, MONTHS[+m - 1].slice(0, 3)).replace(/\{MM\}/g, m).replace(/\{Year\}/gi, y).replace(/\{YY\}/g, y.slice(2)).trim().slice(0, 120) || 'WhatsApp'; };
    const waMonthName = (k, b) => waNameFrom(b && b.waName, k);
    function waSheet(b) {
      const all = db.sheets.filter(s => s.businessId === b.id && s.source === 'whatsapp' && !s.deleted), key = waMonthKey();
      if (!all.length) { const sh = { master: { on: true, raw: false, map: {} }, id: uid(), businessId: b.id, name: b.waMonthly === false ? 'WhatsApp' : waMonthName(key, b), category: 'WhatsApp', columns: [], labels: {}, hidden: [], widths: {}, order: [], bin: [], access: { view: [], edit: [] }, source: 'whatsapp', waMonth: key, createdAt: now(), updated: now() }; db.sheets.push(sh); return sh; }
      const first = all.slice().sort((x, y) => (x.createdAt || 0) - (y.createdAt || 0))[0];
      for (const s of all) if (!s.waMonth) s.waMonth = waMonthKey(s.createdAt);   // sheets from before: the month they were made in
      const cur = all.find(s => s.waMonth === key); if (cur) return cur;
      if (b.waMonthly === false) return all.slice().sort((x, y) => String(y.waMonth).localeCompare(String(x.waMonth)))[0];   // one sheet: keep using the newest
      // new month: copy the newest WhatsApp sheet's set-up (it carries any changes made since the first one)
      const tpl = all.slice().sort((x, y) => String(y.waMonth).localeCompare(String(x.waMonth)) || (y.createdAt || 0) - (x.createdAt || 0))[0] || first, cp = x => JSON.parse(JSON.stringify(x ?? null));
      const sh = { ...cp(tpl), id: uid(), name: waMonthName(key, b), waMonth: key, createdAt: now(), updated: now(), bin: [], live: undefined, gsrc: undefined, waFrom: tpl.id };
      delete sh.live; delete sh.gsrc; if (sh.master) sh.master.conf = { ...(sh.master.conf || {}), at: now(), by: 'WhatsApp sync (copied from ' + tpl.name + ')' };
      db.sheets.push(sh); return sh;
    }
    // the admin sets the name pattern of future monthly WhatsApp sheets (renaming one sheet is separate: Rename on its tab)
    on('PUT', '/businesses/:id/wa-name', (u, p, b) => { const x = manage(u, p.id); const pat = String(b.pattern || '').trim().slice(0, 100); need(pat, 400, 'Type a name format');
      x.waName = pat; let renamed = null;
      if (b.renameCurrent) { const cur = db.sheets.find(s => s.businessId === x.id && s.source === 'whatsapp' && s.waMonth === waMonthKey()); if (cur) { cur.name = waNameFrom(pat, cur.waMonth); cur.updated = now(); renamed = cur; } }
      return { business: pubBiz(x), sheet: renamed, next: waNameFrom(pat, waMonthKey(now() + 32 * 864e5)) }; });
    // a repeat lead takes what was already set on the first lead with that number (only fields it has empty)
    // everything written about a lead: Notes and the comment columns of its sheet that are not connected to the master
    function commentsOf(o) {
      const sh = sheet(o.sheetId), map = (sh && sh.master && sh.master.map) || {}, out = [];
      for (const t of [o.notes, ...((sh && sh.columns) || []).filter(c => IS_NOTE(c.name) && map[c.id] !== 'notes').map(c => (o.data || {})[c.id])]) { const x = String(t ?? '').trim(); if (x && !out.some(y => y.includes(x))) out.push(x); }
      return out.join('\n');
    }
    function copyFromOrig(r, o) { const k = []; if ((biz(r.businessId) || {}).repCopy === false) return k;   // Settings → Admin options
      { const t = commentsOf(o), at = (sheet(o.sheetId) || {}).name || 'the first lead', own = String(r.notes || '').trim(); if (t && !own.includes(t)) { r.notes = ((own ? own + '\n' : '') + `From the first lead (${at}): ${t}`).slice(0, 5000); k.push('notes'); } }
      if (o.owner && r.owner && r.owner !== o.owner && r.asg && ['Round-robin', 'From Google Sheet', 'Whole sheet', 'Automation'].includes(r.asg.how)) r.owner = '';   // a repeat goes to the person who has the first lead
      for (const f of ['owner', 'email', 'priority', 'color', 'budget', 'price', 'followUp']) if (o[f] && (!r[f] || (f === 'priority' && r[f] === 'Warm' && o[f] !== 'Warm'))) { r[f] = o[f]; k.push(f); if (f === 'owner') r.asg = { by: '', at: now(), how: 'Repeat of an earlier lead' }; }
      if (o.m) { r.m = r.m || {}; for (const c in o.m) if (o.m[c] != null && o.m[c] !== '' && (r.m[c] == null || r.m[c] === '')) { r.m[c] = o.m[c]; if (!k.includes('m')) k.push('m'); } }
      return k; }
    // What Rarevo knows about the person: the ad they came from and their category. Only empty fields, and values this
    // sync (or auto-detect) set itself, are filled. Anything a person chose by hand stays.
    function waInfo(b, r, c) {
      let ch = false;
      if (c.ad) {
        if (r.source === 'WhatsApp' && String(r.ref || '').startsWith('wa:') && !r.waSrc) { r.source = 'Meta Ads'; r.waSrc = 1; ch = true; }
        const line = 'From Meta ad: ' + [c.ad.name, c.ad.campaign, c.ad.text].filter(Boolean).join(' – ');
        if (!r.waAd) { r.waAd = c.ad.id || '1'; if (!String(r.notes || '').includes('From Meta ad:')) { r.notes = (r.notes ? r.notes + '\n' : '') + line; ch = true; } }
      }
      const ct = (b.masterCols || []).find(x => x.fx === 'category' && x.type === 'select');
      if (c.category && ct) {
        r.m = r.m || {};
        const cur = String(r.m[ct.id] || '').trim(), mine = !cur || cur === r.waCat || !!(r.mAuto && r.mAuto[ct.id]);
        if (mine) {
          let o = matchOpt(c.category, ct.options, ct.kw);
          if (!o) { const t = c.category; o = t === t.toUpperCase() ? t.charAt(0) + t.slice(1).toLowerCase() : t; ct.options = ct.options || []; ct.options.push(o); ct.kw = ct.kw || {}; if (ct.kw[o] == null) ct.kw[o] = ''; }
          if (r.mAuto) delete r.mAuto[ct.id];
          r.waCat = o;
          if (o !== cur) { r.m[ct.id] = o; ch = true; const sh = sheet(r.sheetId); if (sh && sh.master && sh.master.map) try { masterBack(sh, r, ['m'], { [ct.id]: cur }); } catch (e) {} }
        }
      }
      return ch;
    }
    function waAuto(b, list) {
      const sh = waSheet(b);
      // rows already in this month's WhatsApp sheet win, so a contact gets at most one row here
      const byPhone = new Map(); db.rows.forEach(r => { if (r.sheetId === sh.id || (r.businessId === b.id && String(r.ref || '').startsWith('wa:'))) { const d = ph10(r.phone); if (d && (!byPhone.has(d) || (r.sheetId === sh.id && byPhone.get(d).sheetId !== sh.id))) byPhone.set(d, r); } });
      const nm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      let added = 0, updated = 0; const failed = [];
      const dm = dupeConf(b);
      for (const c of list) {
        try {
          const d = ph10(c.number); if (!d) { failed.push({ c, err: 'No phone number' }); continue; }
          let ex = byPhone.get(d); if (!ex && b.waGone && b.waGone[d] && (c.lastAt || 0) <= b.waGone[d]) continue;   // deleted by the admin
          if (!ex && dm.match.includes('phone')) ex = db.rows.find(r => r.businessId === b.id && !r.deleted && inMasterR(r) && ph10(r.phone) === d) || db.rows.find(r => r.businessId === b.id && ph10(r.phone) === d) || null;
          const wa = { msg: c.lastMessage || '', at: c.lastAt || null, auto: c.automation || c.flow || c.automationName || '' };
          // same phone number already saved in another sheet of the master (an earlier month, the master, an upload): add it here marked Duplicate
          // … but only once they chat in this month: someone who last wrote in an earlier month stays in that month's sheet
          const thisMonth = b.repMark !== false && (!c.lastAt || waMonthKey(c.lastAt) >= sh.waMonth);
          if (ex && thisMonth && ex.sheetId !== sh.id && !ex.deleted && inMasterR(ex) && !(sheet(ex.sheetId) || {}).deleted) {
            const os = sheet(ex.sheetId);
            const r = makeRow(sh, { name: c.name || ex.name || '', phone: c.number, source: 'WhatsApp', status: 'Repeated', added: c.lastAt || c.firstAt || null, ref: 'wa:' + d, wa, notes: `Repeat contact — already in “${os ? os.name : 'another sheet'}” (status ${ex.status || 'New'})` }, WEB_SYS);
            r.dupOf = ex.id; r.repNew = 1; { const ck = copyFromOrig(r, ex); if (ck.length) syncBack(r, ck); } waInfo(b, r, c); waDate(b, r, c.lastAt || c.firstAt); db.rows.push(r); byPhone.set(d, r); added++;
            continue;
          }
          if (ex && dm.mode !== 'new') { if (waDate(b, ex, c.firstAt || c.lastAt)) ex.updated = now(); if (!ex.deleted && waInfo(b, ex, c)) { ex.updated = now(); updated++; }
            if (!ex.wa || ex.wa.at !== wa.at || ex.wa.msg !== wa.msg || (!ex.name && c.name)) {
              if (ex.wa && ex.wa.msg && ex.wa.at !== wa.at) log(ex, WEB_SYS, 'Earlier WhatsApp message: ' + String(ex.wa.msg).slice(0, 200));
              ex.wa = wa; if ((!ex.name || ex.name === ex.phone) && c.name) ex.name = c.name; ex.updated = now(); updated++;
            }
            continue;
          }
          const r = makeRow(sh, { name: c.name || '', phone: c.number, source: 'WhatsApp', added: c.firstAt || c.lastAt || null, ref: 'wa:' + d, wa }, WEB_SYS);
          waInfo(b, r, c); waDate(b, r, c.firstAt || c.lastAt); db.rows.push(r); byPhone.set(d, r); added++;
        } catch (e) { failed.push({ c, err: e.message }); }
      }
      b.waFailed = failed.slice(0, 500).map(f => ({ number: f.c.number || '', name: f.c.name || '', lastMessage: f.c.lastMessage || '', lastAt: f.c.lastAt || null, err: f.err, at: now() }));
      sh.updated = now();
      return { added, updated, failed: failed.length };
    }
    const WEB_SYS = { id: 'system', name: 'WhatsApp sync', role: 'super', businessId: '' };
    function fixDates(r) {
      let n = 0; const b = biz(r.businessId), sh = sheet(r.sheetId);
      if (b && r.m) for (const c of b.masterCols || []) if (c.type === 'date' && r.m[c.id]) { const x = normDate(r.m[c.id]); if (x !== r.m[c.id]) { r.m[c.id] = x; n++; } }
        else if (c.type === 'select' && r.m[c.id] && (c.options || []).length && !(c.options || []).includes(r.m[c.id])) { const x = matchOpt(r.m[c.id], c.options, c.kw);
          if (x) { if (x !== r.m[c.id]) { r.m[c.id] = x; n++; } }
          // text that is not one of the options (e.g. "busy", "didnt pick" in a Category column) moves to Notes; the dropdown stays empty
          else { const t = String(r.m[c.id]).trim(), line = `${c.name}: ${t}`; if (!String(r.notes || '').includes(line)) r.notes = (r.notes ? r.notes + '\n' : '') + line; r.m[c.id] = ''; n++; } }
      if (sh && r.data && !(sh.live && sh.live.url)) for (const c of sh.columns || []) if (c.type === 'select' && typeof r.data[c.id] === 'string' && r.data[c.id] && !(c.options || []).includes(r.data[c.id])) { const x = matchOpt(r.data[c.id], c.options); if (x) { r.data[c.id] = x; n++; } }
      if (sh && r.data && !(sh.live && sh.live.url)) for (const c of sh.columns || []) if (dateLike(c) && typeof r.data[c.id] === 'string' && r.data[c.id]) { const x = normDate(r.data[c.id]); if (x !== r.data[c.id]) { r.data[c.id] = x; n++; } }
      return n;
    }
    function webUpgrade() {
      if (db.kwMig >= 3) return; db.kwMig = 3; let n = 0;
      for (const bb of db.businesses) { const ct = (bb.masterCols || []).find(c => c.fx === 'category'); if (ct && ct.kw && ct.kw.Website != null) { const ws = String(ct.kw.Website).split(',').map(x => x.trim()).filter(Boolean); for (const w of ['web', 'webpage', 'web page']) if (!ws.includes(w)) ws.push(w); ct.kw.Website = ws.join(','); try { n += detectAll(bb) || 0; } catch (e) {} } }
      for (const sh of db.sheets) { const bb = biz(sh.businessId), dc = bb && (bb.masterCols || []).find(c => c.fx === 'date'); if (!dc || !sh.master || !sh.master.map || sh.master.on === false) continue;
        const map = sh.master.map; if (Object.values(map).includes('m:' + dc.id)) continue; const col = (sh.columns || []).find(c => /^\s*(date|lead date|enquiry date|date of enquiry)\s*$/i.test(c.name) && !map[c.id]); if (!col) continue;
        map[col.id] = 'm:' + dc.id; sh.master.raw = true; for (const r of db.rows) if (r.sheetId === sh.id) { r.m = r.m || {}; const v = (r.data || {})[col.id]; if (v && !r.m[dc.id]) { r.m[dc.id] = normDate(v); r.updated = now(); } } }
      try { save(); } catch (e) {}
    }
    function autoMarkUpgrade() {
      if (db.autoMig >= 1) return; db.autoMig = 1;
      for (const r of db.rows) { const b = biz(r.businessId); if (!b || !b.masterCols || !r.m) continue; let text = null;
        for (const c of b.masterCols) { if (c.type !== 'select' || c.fx === 'temp' || !r.m[c.id]) continue; if (text == null) text = rowText(r, b); if (bestOpt(c, text) === r.m[c.id]) (r.mAuto = r.mAuto || {})[c.id] = 1; } }
      try { save(); } catch (e) {}
    }
    // leads assigned before "Assigned by" existed: take it from the row's history (newest "Assigned to …" entry)
    function asgUpgrade() {
      if (db.asgMig >= 1) return; db.asgMig = 1;
      for (const r of db.rows) { if (!r.owner || r.asg) continue; const e = (r.log || []).find(x => /^Assigned to /.test(x.text || ''));
        if (e) { const by = e.by && e.by !== 'System' ? (db.users.find(x => x.name === e.by) || {}).id || '' : ''; r.asg = { by, at: e.t, how: by ? 'By hand' : 'Automation' }; } }
      try { save(); } catch (e) {}
    }
    // once: past repeat contacts — same phone number as an earlier lead in the master — get status Duplicate.
    // The earliest row is kept as it is; a repeat that someone already worked on (status other than New / Junk) is left alone.
    function dupUpgrade() {
      if (db.dupMig >= 3) return; let n = 0;
      const nm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const live = new Set(db.sheets.filter(s => !s.deleted).map(s => s.id)), groups = new Map();
      for (const r of db.rows) { const d = ph10(r.phone); if (d.length < 7 || !live.has(r.sheetId) || r.deleted || !inMasterR(r)) continue; const k = r.businessId + '|' + d; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
      for (const g of groups.values()) { if (g.length < 2) continue;
        g.sort((a, b) => (a.added || 0) - (b.added || 0));
        for (let i = 1; i < g.length; i++) { const r = g[i]; if (r.status && r.status !== 'New' && r.status !== 'Junk') continue;
          const orig = g[0];
          const os = sheet(orig.sheetId); log(r, null, `Status ${r.status || 'New'} → Repeated (repeat of “${orig.name || orig.phone}” in ${os ? os.name : 'another sheet'})`);
          r.status = 'Repeated'; r.dupOf = orig.id; const ck = copyFromOrig(r, orig); r.updated = now(); n++; syncBack(r, ['status', ...ck]); } }
      db.dupMig = 3; if (n) console.log('marked ' + n + ' past repeat contacts as Repeated'); try { save(); } catch (e) {}
    }
    // once: undo Duplicate marks whose original is not a real, visible lead (deleted, in a deleted sheet, or in a sheet kept out of the master)
    // once: the status was first called Duplicate — rename it to Repeated everywhere
    function dupRename() {
      if (db.dupRen) return; db.dupRen = 1; let n = 0;
      for (const r of db.rows) if (r.status === 'Duplicate') { r.status = 'Repeated'; r.updated = now(); n++; syncBack(r, ['status']); }
      const fix = c => { if (c && Array.isArray(c.status)) c.status = [...new Set(c.status.map(x => x === 'Duplicate' ? 'Repeated' : x))]; };
      fix(db.cfg); (db.businesses || []).forEach(b => fix(b.cfg));
      if (n) console.log('renamed ' + n + ' Duplicate rows to Repeated'); try { save(); } catch (e) {}
    }
    // every new lead, from any source (WhatsApp, upload, Google Sheet, website, Meta, typed by hand): if an earlier
    // visible lead of the business has the same number, the new one becomes Repeated. r.rc = the number last checked,
    // so a number typed in later is checked too. Leads someone already moved past New / Junk are never changed.
    // the day a lead came in: its Date in the master sheet, else when it was added (an upload adds old leads today)
    const leadDay = r => { const c = mcols(r.businessId).find(x => x.fx === 'date'), v = c && String((r.m || {})[c.id] || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return v ? Date.UTC(+v[1], v[2] - 1, +v[3]) : r.added ? Math.floor((r.added + 198e5) / 864e5) * 864e5 : 9e15; };
    const earlier = (a, b) => leadDay(a) - leadDay(b) || (a.added || 0) - (b.added || 0);
    const inMst = r => !r.deleted && inMasterR(r) && !(sheet(r.sheetId) || {}).deleted;
    const oldStatus = r => { const m = (r.log || []).map(e => String(e.text || '').match(/^Status (.+?) → (?:Duplicate|Repeated)/)).find(Boolean); return m && normStatus(m[1]) && m[1] !== 'Repeated' ? normStatus(m[1]) : 'New'; };
    // Repeated is only for a number that is in the master sheet twice or more: when the other lead is deleted, gets another
    // number or leaves the master, the mark goes away by itself (only marks the CRM set; a status chosen by hand stays)
    function unmarkRepeats() {
      const reps = db.rows.filter(r => r.status === 'Repeated' && r.dupOf); if (!reps.length) return 0;
      const keys = new Map(reps.map(r => [r.businessId + '|' + ph10(r.phone), []])); let n = 0;
      for (const r of db.rows) { const g = keys.get(r.businessId + '|' + ph10(r.phone)); if (g && inMst(r)) g.push(r); }
      for (const r of reps.sort(earlier)) { const g = ph10(r.phone).length < 7 ? [] : keys.get(r.businessId + '|' + ph10(r.phone)), f = g.filter(x => x !== r && x.status !== 'Repeated').sort(earlier)[0];
        if (f && inMst(r)) { if (!g.some(x => x.id === r.dupOf && x !== r)) r.dupOf = f.id; continue; }
        r.status = oldStatus(r); delete r.dupOf; delete r.repNew; r.updated = now(); n++; log(r, null, `Status Repeated → ${r.status} (this number is no longer twice in the master sheet)`); syncBack(r, ['status']); }
      return n;
    }
    // once: earlier marks compared upload times, so sometimes the older lead was marked. Where the newer lead is still New the
    // mark moves to it; where someone already works on the newer lead nothing changes.
    function repSwap() {
      if (db.repSwap) return; db.repSwap = 1; let n = 0;
      for (const r of db.rows) { if (r.status !== 'Repeated' || !r.dupOf) continue; const o = row(r.dupOf); if (!o || !inMst(o) || !inMst(r) || o.status !== 'New' || o.dupOf || ph10(o.phone) !== ph10(r.phone) || leadDay(r) >= leadDay(o)) continue;
        r.status = oldStatus(r); delete r.dupOf; o.status = 'Repeated'; o.dupOf = r.id; r.updated = o.updated = now(); n++;
        log(r, null, `Status Repeated → ${r.status} (this is the first lead with this number)`); log(o, null, `Status New → Repeated (same number as “${r.name || r.phone}” in ${(sheet(r.sheetId) || {}).name || 'another sheet'})`); syncBack(r, ['status']); syncBack(o, ['status']); }
      if (n) console.log('moved ' + n + ' Repeated marks to the newer lead'); try { save(); } catch (e) {}
    }
    const SAME_NO = { id: 'system', name: 'Same number (automatic)', role: 'super', businessId: '' };
    function markRepeats() {
      unmarkRepeats();
      if (!db.rcMig) { db.rcMig = 1; for (const r of db.rows) r.rc = ph10(r.phone); return 0; }
      const todo = db.rows.filter(r => r.rc !== ph10(r.phone)); if (!todo.length) return 0;
      const ok = r => !r.deleted && inMasterR(r) && !(sheet(r.sheetId) || {}).deleted;
      const first = new Map(); for (const r of db.rows) { if (r.rc !== ph10(r.phone) || !ok(r)) continue; const d = r.rc; if (d.length < 7) continue; const k = r.businessId + '|' + d, o = first.get(k); if (!o || (o.status === 'Repeated') > (r.status === 'Repeated') || ((o.status === 'Repeated') === (r.status === 'Repeated') && earlier(r, o) < 0)) first.set(k, r); }
      let n = 0;
      todo.sort(earlier);
      for (const r of todo) { const d = ph10(r.phone); r.rc = d; if (d.length < 7 || !ok(r)) continue;
        const k = r.businessId + '|' + d, o = first.get(k);
        if (!o || o.id === r.id) { if (!o) first.set(k, r); continue; }
        if ((biz(r.businessId) || {}).repMark === false) continue;   // switched off in Settings
        // an older lead that came in later (an upload of last month): it is the first one, the newer lead becomes Repeated if nobody works on it yet
        if (leadDay(r) < leadDay(o) && o.status === 'New' && r.status !== 'Repeated') { first.set(k, r); log(o, null, `Status New → Repeated (same number as “${r.name || r.phone}” in ${(sheet(r.sheetId) || {}).name || 'another sheet'})`); const w0 = [o.status, o.notes, o.owner]; o.status = 'Repeated'; o.dupOf = r.id; if (!o.touch) o.repNew = 1; const ck = copyFromOrig(o, r); recTouch(SAME_NO, o, [['status', w0[0], o.status], ['notes', w0[1], o.notes], ['owner', w0[2], o.owner]]); n++; syncBack(o, ['status', ...ck]); continue; }
        if (r.status && r.status !== 'New' && r.status !== 'Junk') continue;
        const os = sheet(o.sheetId); log(r, null, `Status ${r.status || 'New'} → Repeated (same number as “${o.name || o.phone}” in ${os ? os.name : 'another sheet'})`);
        const w1 = [r.status, r.notes, r.owner]; r.status = 'Repeated'; r.dupOf = o.id; r.repNew = 1; const ck = copyFromOrig(r, o); recTouch(SAME_NO, r, [['status', w1[0], r.status], ['notes', w1[1], r.notes], ['owner', w1[2], r.owner]]); n++; syncBack(r, ['status', ...ck]); }
      return n;
    }
    // once (asked for by the admin, 29 Dec 2026): repeats found earlier whose status was set back to New are marked Repeated again.
    // Only rows still New, and only while the first lead is there; nothing else on the row changes.
    function repBack() {
      if (db.repBack) return; db.repBack = 1; let n = 0;
      for (const r of db.rows) { if (!r.dupOf || r.status !== 'New' || r.deleted) continue; const o = row(r.dupOf), os = o && sheet(o.sheetId);
        if (!o || o.deleted || !os || os.deleted || ph10(o.phone) !== ph10(r.phone)) continue;
        r.status = 'Repeated'; r.updated = now(); n++; log(r, null, `Status New → Repeated (same number as “${o.name || o.phone}” in ${os.name})`); syncBack(r, ['status']); }
      if (n) console.log('marked ' + n + ' earlier repeats as Repeated again'); try { save(); } catch (e) {}
    }
    function dupFix() {
      if (db.dupFixed) return; db.dupFixed = 1; let n = 0;
      for (const r of db.rows) { if ((r.status !== 'Duplicate' && r.status !== 'Repeated') || !r.dupOf) continue;
        const o = db.rows.find(x => x.id === r.dupOf), os = o && sheet(o.sheetId);
        if (o && !o.deleted && os && !os.deleted && inMasterR(o)) continue;
        const m = (r.log || []).map(e => String(e.text || e.msg || e.t || '')).map(t => t.match(/^Status (.+?) → (?:Duplicate|Repeated)/)).find(Boolean);
        r.status = m ? m[1] : 'New'; delete r.dupOf; r.updated = now(); n++; log(r, null, 'Duplicate mark removed — no other visible lead with this number'); syncBack(r, ['status']); }
      if (n) console.log('removed ' + n + ' wrong Duplicate marks'); try { save(); } catch (e) {}
    }
    // once: leads that were assigned automatically (round-robin, whole sheet, automation) go back to unassigned;
    // leads a person assigned by hand keep their owner. The sheets (master / live sync) get the empty owner too.
    function unasgUpgrade() {
      if (db.unasgMig >= 1) return; db.unasgMig = 1; let n = 0;
      for (const r of db.rows) { if (!r.owner || !r.asg || r.asg.how === 'By hand') continue;
        const was = r.asg.how; r.owner = ''; delete r.asg; r.updated = now(); n++;
        log(r, null, 'Unassigned (was auto-assigned · ' + was + ')'); syncBack(r, ['owner']); }
      for (const sh of db.sheets) if (sh.assignTo) { sh.assignTo = ''; delete sh.assignBy; }
      if (n) console.log('unassigned ' + n + ' auto-assigned leads'); try { save(); } catch (e) {}
    }
    function phoneUpgrade() {
      if (db.phoneMig >= 1) return; db.phoneMig = 1; let n = 0;
      const isPh = name => /phone|mobile|whats ?app|contact (no|number)|^number$|^tel|cell/i.test(String(name || ''));
      for (const r of db.rows) { let ch = false; const f = fixPhone(r.phone); if (f !== r.phone && r.phone != null) { r.phone = f; ch = true; }
        const sh = sheet(r.sheetId); if (sh && r.data) for (const c of sh.columns || []) if (isPh(c.name) && r.data[c.id] != null) { const v = fixPhone(r.data[c.id]); if (v !== r.data[c.id]) { r.data[c.id] = v; ch = true; } }
        if (ch) { n++; try { syncBack(r, ['phone', 'm']); } catch (e) {} } }
      if (n) console.log('phone numbers cleaned: ' + n); try { save(); } catch (e) {}
    }
    function selUpgrade() { if (db.selMig >= 1) return; db.selMig = 1; let n = 0; for (const r of db.rows) { const k = fixDates(r); if (k) { n += k; const sh = sheet(r.sheetId); if (sh && sh.master && sh.master.map) try { masterBack(sh, r, ['m']); } catch (e) {} } } if (n) try { save(); } catch (e) {} }
    function noteUpgrade() { if (db.noteMig >= 1) return; db.noteMig = 1; let n = 0; for (const r of db.rows) { const k = fixDates(r); if (k) { n += k; const sh = sheet(r.sheetId); if (sh && sh.master && sh.master.map) try { masterBack(sh, r, ['m', 'notes']); } catch (e) {} } } if (n) try { save(); } catch (e) {} }
    function dateUpgrade() { if (db.dateMig >= 1) return; db.dateMig = 1; let n = 0; for (const r of db.rows) n += fixDates(r); if (n) try { save(); } catch (e) {} }
    // the day the contact first wrote on WhatsApp goes into the master Date column (India time, like every other date there); a date already typed in is kept
    function waDate(b, r, t) { const dc = (b.masterCols || []).find(c => c.fx === 'date'); if (!dc || !t || isNaN(+new Date(t))) return false; r.m = r.m || {}; if (r.m[dc.id]) return false; r.m[dc.id] = new Date(+new Date(t) + 330 * 60000).toISOString().slice(0, 10); return true; }
    on('POST', '/businesses/:id/rarevo/retry', (u, p) => {
      const x = manage(u, p.id); const list = (x.waFailed || []).map(f => ({ number: f.number, name: f.name, lastMessage: f.lastMessage, lastAt: f.lastAt }));
      need(list.length, 400, 'No failed records to retry');
      const r = waAuto(x, list); syncLog(x, 'WhatsApp retry', !r.failed, `${r.added} added · ${r.updated} updated · ${r.failed} still failing`);
      return { ...r, business: pubBiz(x) };
    });
    // sign the whole team of a business out on every device (the admin who does it stays signed in)
    on('POST', '/businesses/:id/signout', (u, p) => { const x = manage(u, p.id); let people = 0; db.users.forEach(t => { if (t.businessId === x.id && t.id !== u.id && revokeSessions(t.id)) people++; }); return { ok: true, people }; });
    on('PUT', '/businesses/:id/wa-auto', (u, p, b) => { const x = manage(u, p.id); x.waAuto = !!b.on; return pubBiz(x); });

    // categories
    on('POST', '/businesses/:id/sheet-order', (u, p, b) => {
      const x = work(u, p.id); const ids = Array.isArray(b.ids) ? b.ids.map(String) : [];
      db.sheets.filter(s => s.businessId === x.id).forEach(s => { const i = ids.indexOf(s.id); s.tab = i < 0 ? 9999 : i; });
      return { sheets: db.sheets.filter(s => s.businessId === x.id) };
    });
    on('POST', '/businesses/:id/categories', (u, p, b) => {
      const x = work(u, p.id); const from = String(b.from || '').trim(), to = String(b.to || '').trim() || 'General';
      need(from, 400, 'Choose a category');
      const list = db.sheets.filter(s => s.businessId === x.id && s.category === from);
      list.forEach(s => { s.category = to; s.updated = now(); });
      return { sheets: db.sheets.filter(s => s.businessId === x.id), moved: list.length };
    });

    // column tools: clear / delete (to bin) / restore
    const CLEARABLE = ['name', 'phone', 'email', 'notes', 'price', 'followUp', 'closed'];
    on('POST', '/sheets/:id/column', (u, p, b) => {
      const sh = sheet(p.id); need(sh, 404, 'Sheet not found'); work(u, sh.businessId);
      { const cp = (sh.colPerm || {})[String(b.key || '')]; if (cp && cp.lock) need(canManage(u, sh.businessId), 403, 'This column is locked by the business admin'); }
      const rows = db.rows.filter(r => r.sheetId === sh.id), key = String(b.key || '');
      const custom = key.startsWith('d:') ? sh.columns.find(c => c.id === key.slice(2)) : null;
      const label = custom ? custom.name : ((sh.labels || {})[key] || key);
      sh.bin = sh.bin || [];
      if (b.action === 'clear' || b.action === 'delete') need(canManage(u, sh.businessId), 403, 'Only the business admin can clear or delete a column');
      if (b.action === 'clear') {
        need(custom || CLEARABLE.includes(key), 400, 'This column cannot be cleared');
        const values = {};
        rows.forEach(r => { const v = custom ? r.data[custom.id] : r[key]; if (v != null && v !== '') { values[r.id] = v; if (custom) delete r.data[custom.id]; else r[key] = key === 'name' || key === 'phone' || key === 'email' || key === 'notes' ? '' : null; r.updated = now(); } });
        sh.bin.unshift({ id: uid(), type: 'clear', key, label, at: now(), by: u.name, values, count: Object.keys(values).length });
      } else if (b.action === 'delete') {
        if (custom) {
          const values = {}; rows.forEach(r => { if (r.data[custom.id] != null && r.data[custom.id] !== '') values[r.id] = r.data[custom.id]; delete r.data[custom.id]; });
          sh.columns = sh.columns.filter(c => c.id !== custom.id); sh.order = (sh.order || []).filter(k => k !== key);
          sh.bin.unshift({ id: uid(), type: 'column', key, label, col: custom, at: now(), by: u.name, values, count: Object.keys(values).length });
        } else {
          need(key !== 'name' && BUILTIN.includes(key), 400, 'This column cannot be deleted');
          sh.hidden = [...new Set([...(sh.hidden || []), key])];
          sh.bin.unshift({ id: uid(), type: 'hide', key, label, at: now(), by: u.name, count: 0 });
        }
      } else if (b.action === 'restore') {
        const e = sh.bin.find(x => x.id === b.binId); need(e, 404, 'Nothing to restore');
        if (e.type === 'column') { if (!sh.columns.some(c => c.id === e.col.id)) sh.columns.push(e.col); }
        if (e.type === 'hide') sh.hidden = (sh.hidden || []).filter(k => k !== e.key);
        if (e.type === 'clear' || e.type === 'column') {
          const cid = e.type === 'column' ? e.col.id : (e.key.startsWith('d:') ? e.key.slice(2) : null);
          for (const id in e.values || {}) { const r = db.rows.find(x => x.id === id); if (!r) continue; if (cid) r.data[cid] = e.values[id]; else r[e.key] = e.values[id]; r.updated = now(); }
        }
        sh.bin = sh.bin.filter(x => x.id !== e.id);
      } else throw E(400, 'Unknown action');
      sh.bin = sh.bin.slice(0, 30); sh.updated = now();
      return { sheet: sh, rows };
    });

    // many cell edits at once (paste, fill down, clear range, undo/redo)
    on('POST', '/rows/cells', (u, p, b) => {
      const out = [];
      deniedCount = 0; let blocked = 0; const m = new Map();
      for (const ch of (b.changes || []).slice(0, 20000)) { const r = row(ch.id); if (!r) continue; if (!canRow(u, r) || !can(u, r.businessId, 'lead.edit') || (b.via === 'master' && !canWork(u, r.businessId) && !masterEdit(u, r.businessId) && !(ownOnly(u, r.businessId) && r.owner === u.id && masterLevel(biz(r.businessId), u) === 'edit'))) { blocked++; continue; } patchRow(r, ch.patch || {}, u); if (!m.has(r.sheetId)) m.set(r.sheetId, colMask(u, sheet(r.sheetId)).hide); out.push(maskRow(r, m.get(r.sheetId))); }
      return { rows: out, denied: deniedCount + blocked };
    });


    // ---------- live sheets: Google Sheets / any CSV link (pull) + Apps Script / Excel script (push) ----------
    const HEAD_RE = /name|phone|mobile|whats|email|e-mail|status|source|date|city|contact|number|lead|customer|client|remark|follow|price|amount|stage|poc|owner/i;
    const JUNK_RE2 = /^(total|grand total|sub ?total|auto-?calculated|summary|numbers reached|note[:\s]|remarks?:)/i;
    const GUESS = [['name', /first.?name/i], ['name2', /last.?name|surname/i], ['name', /^(name|full.?name|customer|client|lead.?name|contact.?name|customer.?name|client.?name)$/i], ['phone', /phone|mobile|whats|contact.?(no|num)|^number$|cell/i], ['email', /e-?mail/i], ['source', /source|platform|channel/i], ['status', /status|stage/i], ['priority', /priority/i], ['owner', /assign|poc|owner|agent|executive|sales.?person/i], ['followUp', /follow/i], ['closed', /clos/i], ['added', /^date$|created|added|enquiry.?date|lead.?date|timestamp|submitted/i], ['price', /price|amount|value|deal|revenue|sale/i], ['notes', /note|remark|comment|message|requirement/i], ['name', /name/i]];
    function parseCsvText(text) {
      const first = text.split(/\r?\n/)[0] || '';
      const d = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
      const out = []; let row = [], f = '', q = false;
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (q) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
        else if (ch === '"') q = true; else if (ch === d) { row.push(f); f = ''; }
        else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(f); out.push(row); row = []; f = ''; }
        else f += ch;
      }
      if (f || row.length) { row.push(f); out.push(row); }
      return out;
    }
    function liveUrl(url) {
      url = String(url || '').trim(); need(/^https:\/\//i.test(url), 400, 'Paste a link that starts with https://');
      let m;
      if ((m = url.match(/docs\.google\.com\/spreadsheets\/d\/e\/([\w-]+)/))) { const g = (url.match(/[#&?]gid=(\d+)/) || [])[1]; return `https://docs.google.com/spreadsheets/d/e/${m[1]}/pub?output=csv${g ? '&gid=' + g : ''}`; }
      if ((m = url.match(/docs\.google\.com\/spreadsheets\/d\/([\w-]+)/))) { const g = (url.match(/[#&?]gid=(\d+)/) || [])[1]; return `https://docs.google.com/spreadsheets/d/${m[1]}/export?format=csv${g ? '&gid=' + g : ''}`; }
      return url;
    }
    // matrix = rows of cell text (first rows may be titles); bg = same-shaped matrix of '#rrggbb' (optional)
    function liveIngest(u, sh, matrix, bg, guardFn) {
      const keepIdx = []; matrix.forEach((r, i) => { if (Array.isArray(r) && r.some(x => String(x ?? '').trim())) keepIdx.push(i); });
      const raw = keepIdx.map(i => matrix[i].map(x => String(x ?? ''))), bgs = keepIdx.map(i => (Array.isArray(bg) && Array.isArray(bg[i])) ? bg[i] : []);
      need(raw.length >= 2, 400, 'The sheet is empty or has only a heading row');
      let hrow = 0, bs = -1;
      raw.slice(0, 15).forEach((r, i) => { const cells = r.map(x => x.trim()).filter(Boolean); if (!cells.length) return; const txt = cells.filter(x => !/^[\d\s.,:/+-]+$/.test(x)).length, kw = cells.filter(x => HEAD_RE.test(x) && x.length < 40).length; const sc = kw * 3 + txt - (cells.length === 1 ? 5 : 0); if (sc > bs) { bs = sc; hrow = i; } });
      const w = Math.max(...raw.slice(hrow, hrow + 50).map(r => r.length));
      const headers = [...Array(w)].map((_, i) => String(raw[hrow][i] ?? '').trim() || 'Column ' + (i + 1));
      const body = [], bodyBg = [];
      raw.slice(hrow + 1).forEach((r, i) => {
        const cells = r.map(x => x.trim()), first = cells.find(Boolean) || '';
        const contact = cells.some(x => { const n = x.replace(/\D/g, '').length; return n >= 7 && n <= 15 && /^[\d\s+()-]+$/.test(x); }) || cells.some(x => /@.+\./.test(x));
        if (!contact && (JUNK_RE2.test(first) || cells.every((x, j) => !x || x.toLowerCase() === String(headers[j] || '').toLowerCase()) || (cells.filter(Boolean).length === 1 && first.length > 25))) return;
        body.push(cells); bodyBg.push(bgs[hrow + 1 + i] || []);
      });
      const keep = headers.map((h, i) => body.some(r => r[i]) || !/^Column \d+$/.test(h));
      const map = (sh.live && sh.live.map) || {}, used = new Set();
      const target = headers.map(h => { if (map[h]) return map[h]; for (const [t, re] of GUESS) if (re.test(h) && !used.has(t)) { used.add(t); return t; } return 'column'; });
      const heads = headers.map((h, j) => ({ name: h, target: keep[j] ? target[j] : 'skip' }));
      const rows = body.map((r, i) => {
        const o = { source: 'Live sheet', cols: {}, fmt: {} };
        headers.forEach((h, j) => { const t = heads[j].target, x = r[j] || ''; if (t === 'skip') return; const key = t === 'column' ? 'col:' + h : t === 'name2' ? 'name' : t; const c = String(bodyBg[i][j] || ''); if (/^#[0-9a-f]{6}$/i.test(c) && !/^#ffffff$/i.test(c)) o.fmt[key] = { bg: c }; if (x === '') return; if (t === 'column') o.cols[h] = x; else if (t === 'name2') o.name = ((o.name || '') + ' ' + x).trim(); else if (t === 'notes') o.notes = o.notes ? o.notes + ' · ' + x : x; else o[t] = x; });
        return o;
      }).filter(o => o.name || o.phone || o.email || Object.keys(o.cols).length);
      if (guardFn) rows.forEach(guardFn);
      const sig = JSON.stringify([heads, rows]); let hsh = 0; for (let i = 0; i < sig.length; i++) hsh = (hsh * 31 + sig.charCodeAt(i)) | 0;
      sh.live = sh.live || {};
      if (sh.live.hash === hsh && db.rows.some(r => r.sheetId === sh.id)) { sh.live.lastAt = now(); sh.live.status = 'ok'; sh.live.msg = 'No changes'; return { unchanged: true, sheet: sh }; }
      const out = syncSheet(u, sh, { mode: sh.live.mode || 'replace', heads, rows, file: 'Live sheet' });
      sh.live.hash = hsh; sh.live.lastAt = now(); sh.live.status = 'ok'; sh.live.msg = `${out.summary.added} added · ${out.summary.updated} updated · ${out.summary.remove} removed`;
      { const bb = biz(sh.businessId); if (bb) syncLog(bb, 'Live sheet · ' + sh.name, true, sh.live.msg, { added: out.summary.added }); }
      return out;
    }
    async function livePull(u, sh) {
      need(sh.live && sh.live.url, 400, 'No live sheet link saved yet');
      try {
        const res = await fetch(liveUrl(sh.live.url), { redirect: 'follow', headers: { 'User-Agent': 'RAREVO-CRM' } });
        if (!res.ok) throw E(400, res.status === 401 || res.status === 403 || res.status === 404 ? 'Could not open the sheet. In Google Sheets: Share → General access → "Anyone with the link" → Viewer.' : 'The sheet link answered ' + res.status);
        const buf = await res.arrayBuffer(), u8 = new Uint8Array(buf);
        if (u8[0] === 0x50 && u8[1] === 0x4b) throw E(400, 'This link downloads an Excel file. For Excel, use the "Excel (Office Script)" push option below, or open the file in Google Sheets and use that link.');
        const text = new TextDecoder('utf-8').decode(buf);
        if (/^\s*<(!doctype|html)/i.test(text)) throw E(400, 'The link opened a web page, not the sheet data. Make the sheet viewable by "Anyone with the link".');
        return liveIngest(u, sh, parseCsvText(text));
      } catch (e) { if (!e.status) e = E(400, 'Could not reach the sheet link (' + e.message + '). Check the link and that it is shared as "Anyone with the link".'); sh.live.status = 'error'; sh.live.msg = e.message; sh.live.lastAt = now(); { const bb = biz(sh.businessId); if (bb) syncLog(bb, 'Live sheet · ' + sh.name, false, e.message); } throw e; }
    }
    on('PUT', '/sheets/:id/live', (u, p, b) => {
      const sh = sheet(p.id); need(sh, 404, 'Sheet not found'); manage(u, sh.businessId);
      sh.live = sh.live || {};
      if (b.url !== undefined) { const url = String(b.url || '').trim(); if (url) liveUrl(url); sh.live.url = url; sh.live.hash = 0; }
      if (b.mode !== undefined) sh.live.mode = ['replace', 'update', 'add'].includes(b.mode) ? b.mode : 'replace';
      if (b.on !== undefined) sh.live.on = !!b.on;
      if (b.map && typeof b.map === 'object') { sh.live.map = {}; for (const k in b.map) sh.live.map[String(k)] = String(b.map[k]); }
      if (!sh.live.token || b.newToken) sh.live.token = uid() + uid() + uid();
      if (!sh.live.mode) sh.live.mode = 'replace';
      return sh;
    });
    on('POST', '/sheets/:id/live/sync', async (u, p) => {
      const sh = sheet(p.id); need(sh, 404, 'Sheet not found'); manage(u, sh.businessId);
      const out = await livePull(u, sh); return { ...out, sheet: sh, rows: db.rows.filter(r => r.sheetId === sh.id) };
    });
    const LIVE_USER = { id: 'system', name: 'Live sheet', role: 'super', businessId: '' };
    async function liveHook(token, body) {
      const sh = db.sheets.find(s => s.live && s.live.token && s.live.token === token); need(sh, 404, 'Unknown live sheet link');
      let out;
      if (body && Array.isArray(body.rows)) {
        need(body.rows.length <= 50001, 400, 'Too many rows');
        try { out = liveIngest(LIVE_USER, sh, body.rows, body.bg); } catch (e) { sh.live.status = 'error'; sh.live.msg = e.message; sh.live.lastAt = now(); save(); throw e; }
      } else out = await livePull(LIVE_USER, sh);
      sh.live.pushAt = now(); save();
      return { ok: true, unchanged: !!out.unchanged, summary: out.summary || null };
    }

    // ---------- Microsoft Excel (OneDrive / SharePoint) two-way sync via Microsoft Graph ----------
    const MS = opt.ms || {}, GRAPH = 'https://graph.microsoft.com/v1.0';
    const CRM_COLS = [['status', 'Status'], ['priority', 'Priority'], ['owner', 'POC'], ['followUp', 'Next follow-up'], ['notes', 'Notes']];
    const msReady = () => !!(MS.id && MS.secret);
    async function msToken(sh) {
      const m = sh.ms; need(m && m.refresh, 400, 'Connect your Microsoft account first');
      if (m.access && m.exp > now() + 60000) return m.access;
      const r = await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: MS.id, client_secret: MS.secret, grant_type: 'refresh_token', refresh_token: m.refresh, scope: 'offline_access Files.ReadWrite.All User.Read' }) });
      const j = await r.json(); if (!r.ok) { m.status = 'error'; m.msg = 'Microsoft login expired — connect again'; throw E(400, m.msg + ' (' + (j.error_description || j.error || r.status) + ')'); }
      m.access = j.access_token; m.exp = now() + (j.expires_in || 3600) * 1000; if (j.refresh_token) m.refresh = j.refresh_token; return m.access;
    }
    async function graph(sh, path, init) {
      const t = await msToken(sh), r = await fetch(path.startsWith('http') ? path : GRAPH + path, { ...(init || {}), headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json', ...((init || {}).headers || {}) } });
      const txt = await r.text(); let j = {}; try { j = txt ? JSON.parse(txt) : {}; } catch (e) {}
      if (!r.ok) throw E(400, 'Excel: ' + ((j.error && j.error.message) || r.status));
      return j;
    }
    const b64u = s2 => { const bytes = new TextEncoder().encode(s2); let bin = ''; bytes.forEach(x => { bin += String.fromCharCode(x); }); return btoa(bin).replace(/=+$/, '').replace(/\//g, '_').replace(/\+/g, '-'); };
    const colName = n => { let s2 = ''; n++; while (n > 0) { const m = (n - 1) % 26; s2 = String.fromCharCode(65 + m) + s2; n = Math.floor((n - 1) / 26); } return s2; };
    const colNum = a => [...a].reduce((x, ch) => x * 26 + ch.charCodeAt(0) - 64, 0) - 1;
    const fmtVal = (k, r) => k === 'owner' ? (r.owner ? uname(r.owner) : '') : k === 'followUp' ? (r.followUp ? new Date(r.followUp + 5.5 * 36e5).toISOString().slice(0, 16).replace('T', ' ') : '') : String(r[k] ?? '');
    const keyOf = o => digits(o.phone) || String(o.email || '').toLowerCase() || String(o.name || '').trim().toLowerCase();
    on('GET', '/sheets/:id/ms/start', (u, p, b, q) => {
      const sh = sheet(p.id); need(sh, 404, 'Sheet not found'); manage(u, sh.businessId);
      need(msReady(), 400, 'Microsoft sign-in is not set up yet. Add MS_CLIENT_ID and MS_CLIENT_SECRET to the worker (see README → Excel sync).');
      const origin = String((q && q.get('origin')) || '').replace(/\/$/, ''); need(/^https?:\/\//.test(origin), 400, 'Missing origin');
      const state = uid() + uid() + uid(); db.msStates = (db.msStates || []).filter(x => x.exp > now()); db.msStates.push({ state, sheetId: sh.id, uid: u.id, origin, exp: now() + 15 * 60000 });
      const url = 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize?' + new URLSearchParams({ client_id: MS.id, response_type: 'code', redirect_uri: origin + '/api/ms/callback', response_mode: 'query', scope: 'offline_access Files.ReadWrite.All User.Read', state, prompt: 'select_account' });
      return { url };
    });
    async function msCallback(code, state) {
      const st = (db.msStates || []).find(x => x.state === state && x.exp > now()); need(st, 400, 'This sign-in link expired. Try again.');
      db.msStates = db.msStates.filter(x => x !== st); const sh = sheet(st.sheetId); need(sh, 404, 'Sheet not found');
      const r = await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: MS.id, client_secret: MS.secret, grant_type: 'authorization_code', code, redirect_uri: st.origin + '/api/ms/callback', scope: 'offline_access Files.ReadWrite.All User.Read' }) });
      const j = await r.json(); need(r.ok, 400, 'Microsoft sign-in failed: ' + (j.error_description || j.error || r.status));
      sh.ms = { ...(sh.ms || {}), refresh: j.refresh_token, access: j.access_token, exp: now() + (j.expires_in || 3600) * 1000, status: 'connected', msg: 'Microsoft account connected — now paste the workbook link' };
      try { const me = await graph(sh, '/me'); sh.ms.account = me.userPrincipalName || me.mail || me.displayName || ''; } catch (e) {}
      save(); return { redirect: st.origin + '/#/b/' + sh.businessId + '/live' };
    }
    on('PUT', '/sheets/:id/ms', async (u, p, b) => {
      const sh = sheet(p.id); need(sh, 404, 'Sheet not found'); manage(u, sh.businessId); need(sh.ms && sh.ms.refresh, 400, 'Connect your Microsoft account first');
      if (b.disconnect) { delete sh.ms; return sh; }
      if (b.link) {
        const item = await graph(sh, '/shares/u!' + b64u(String(b.link).trim()) + '/driveItem');
        need(/\.xlsx$/i.test(item.name || ''), 400, 'That link is not an .xlsx workbook');
        sh.ms.drive = item.parentReference && item.parentReference.driveId; sh.ms.item = item.id; sh.ms.file = item.name; sh.ms.link = String(b.link).trim();
        const ws = await graph(sh, `/drives/${sh.ms.drive}/items/${sh.ms.item}/workbook/worksheets?$select=name`);
        sh.ms.sheets = (ws.value || []).map(x => x.name); sh.ms.ws = sh.ms.ws && sh.ms.sheets.includes(sh.ms.ws) ? sh.ms.ws : sh.ms.sheets[0] || '';
      }
      if (b.ws !== undefined) { need(!sh.ms.sheets || sh.ms.sheets.includes(b.ws), 400, 'Worksheet not found'); sh.ms.ws = b.ws; sh.ms.pushed = {}; }
      if (b.push !== undefined) sh.ms.pushBack = !!b.push;
      if (b.auto !== undefined) sh.ms.auto = !!b.auto;
      if (b.mode !== undefined) { sh.live = sh.live || {}; sh.live.mode = ['replace', 'update', 'add'].includes(b.mode) ? b.mode : 'update'; }
      return sh;
    });
    async function msSync(u, sh) {
      const m = sh.ms; need(m && m.item && m.ws, 400, 'Choose the workbook and worksheet first');
      const bb = biz(sh.businessId);
      try {
        const base = `/drives/${m.drive}/items/${m.item}/workbook/worksheets/${encodeURIComponent(m.ws)}`;
        const ur = await graph(sh, base + '/usedRange(valuesOnly=true)?$select=address,text');
        const text = ur.text || [], addr = String(ur.address || '').split('!').pop(), start = addr.match(/^([A-Z]+)(\d+)/) || ['', 'A', '1'];
        const c0 = colNum(start[1]), r0 = +start[2];
        // 1) Excel → CRM. A CRM column is only taken from Excel if someone changed it in Excel since we last wrote it (no loops, CRM edits win otherwise)
        m.pushed = m.pushed || {};
        const guard = o => { const k = keyOf(o), last = m.pushed[k]; if (!last) return; for (const [f] of CRM_COLS) { const xv = f === 'owner' ? o.owner : f === 'followUp' ? o.followUp : o[f]; if (xv !== undefined && String(xv) === String(last[f] ?? '')) delete o[f]; } };
        let out = { summary: { added: 0, updated: 0, remove: 0 } };
        sh.live = sh.live || {}; if (!sh.live.mode) sh.live.mode = 'update';
        if (text.length >= 2) out = liveIngest(u, sh, text, null, guard);
        // 2) CRM → Excel: write Status / Priority / POC / Follow-up / Notes back next to the sheet's own columns
        let wrote = 0;
        if (m.pushBack !== false && text.length) {
          let hrow = 0, bs = -1;
          text.slice(0, 15).forEach((r, i) => { const cells = r.map(x => String(x).trim()).filter(Boolean); const sc = cells.filter(x => HEAD_RE.test(x)).length * 3 + cells.length; if (sc > bs) { bs = sc; hrow = i; } });
          const heads = text[hrow].map(x => String(x).trim()), lower = heads.map(h => h.toLowerCase());
          const cols = CRM_COLS.map(([f, label]) => { let i = lower.indexOf(label.toLowerCase()); if (f === 'owner' && i < 0) i = lower.findIndex(h => /^(poc|owner|assigned( to)?)$/.test(h)); return [f, label, i]; });
          let next = heads.length; cols.forEach(c => { if (c[2] < 0) { c[2] = next++; } });
          const pi = lower.findIndex(h => /phone|mobile|whats|contact.?(no|num)|^number$/.test(h)), ei = lower.findIndex(h => /e-?mail/.test(h)), ni = lower.findIndex(h => /name/.test(h));
          const mine = db.rows.filter(r => r.sheetId === sh.id), byK = new Map(); mine.forEach(r => { const k = keyOf(r); if (k && !byK.has(k)) byK.set(k, r); });
          const lastRow = text.length - 1, firstCol = Math.min(...cols.map(c => c[2])), lastCol = Math.max(...cols.map(c => c[2]));
          const block = []; const pushed = {};
          for (let i = hrow; i <= lastRow; i++) {
            const line = [];
            for (let ci = firstCol; ci <= lastCol; ci++) {
              const c = cols.find(x => x[2] === ci);
              if (i === hrow) { line.push(c ? c[1] : (heads[ci] ?? '')); continue; }
              const src = text[i], k = keyOf({ phone: pi >= 0 ? src[pi] : '', email: ei >= 0 ? src[ei] : '', name: ni >= 0 ? src[ni] : '' }), r = k && byK.get(k);
              if (!c) { line.push(null); continue; }
              const val = r ? fmtVal(c[0], r) : (src[ci] ?? '');
              line.push(val); if (r) (pushed[k] = pushed[k] || {})[c[0]] = val;
            }
            block.push(line);
          }
          const values = block.map(l => l.map(x => x == null ? null : x));
          // skip the PATCH when nothing changed (no endless re-writes)
          const sig = JSON.stringify(values); let h2 = 0; for (let i = 0; i < sig.length; i++) h2 = (h2 * 31 + sig.charCodeAt(i)) | 0;
          if (m.pushHash !== h2) {
            const vals = values.map(l => l.map(x => x == null ? '' : x));
            // null cells must not overwrite other columns: write only CRM columns, one column at a time
            for (const c of cols) { const a = colName(c0 + c[2]) + (r0 + hrow) + ':' + colName(c0 + c[2]) + (r0 + lastRow); await graph(sh, base + `/range(address='${a}')`, { method: 'PATCH', body: JSON.stringify({ values: vals.map(l => [l[c[2] - firstCol]]) }) }); wrote++; }
            m.pushHash = h2;
          }
          Object.assign(m.pushed, pushed);
        }
        m.lastAt = now(); m.status = 'ok'; m.msg = `${out.summary.added || 0} added · ${out.summary.updated || 0} updated from Excel${wrote ? ' · CRM columns written back' : ''}`;
        if (bb) syncLog(bb, 'Excel · ' + (m.file || sh.name), true, m.msg);
        return { ...out, sheet: sh, rows: db.rows.filter(r => r.sheetId === sh.id) };
      } catch (e) { m.status = 'error'; m.msg = e.message; m.lastAt = now(); if (bb) syncLog(bb, 'Excel · ' + (m.file || sh.name), false, e.message); throw e; }
    }
    on('POST', '/sheets/:id/ms/sync', async (u, p) => { const sh = sheet(p.id); need(sh, 404, 'Sheet not found'); manage(u, sh.businessId); return msSync(u, sh); });

    // Excel sync: add / update / replace, with preview and one-step undo
    const JUNK = /^(total|grand total|sub ?total|auto-?calculated|summary|numbers reached|note[:\s])/i;
    const isJunk = r => !(digits(r.phone).length >= 7) && !/@/.test(r.email || '') && (JUNK.test(String(r.name || '').trim()) || (!!r.name && r.name === r.phone));
    function snapshot(sh, label) { db.snaps = db.snaps || {}; db.snaps[sh.id] = { at: now(), label, sheet: clone(sh), rows: clone(db.rows.filter(r => r.sheetId === sh.id)) }; sh.undo = { at: now(), label }; }
    on('POST', '/sheets/:id/sync', (u, p, b) => { const sh = sheet(p.id); need(sh, 404, 'Sheet not found'); if (!(['staff', 'manager'].includes(u.role) && can(u, sh.businessId, 'lead.import') && sheetPerm(u, sh) === 'edit')) { work(u, sh.businessId); need(can(u, sh.businessId, 'lead.import'), 403, 'You do not have permission to import data for this business'); } return syncSheet(u, sh, b); });
    function syncSheet(u, sh, b) {
      const mode = ['add', 'update', 'replace'].includes(b.mode) ? b.mode : 'add';
      need(mode === 'add' || !ownOnly(u, sh.businessId), 403, 'Only an admin or manager can update or replace a whole sheet');
      const heads = Array.isArray(b.heads) ? b.heads : [];   // [{name, target}] in Excel order
      const items = Array.isArray(b.rows) ? b.rows.slice(0, 50000) : [];
      const existing = db.rows.filter(r => r.sheetId === sh.id);
      const byP = new Map(), byE = new Map(), byN = new Map();
      existing.forEach(r => { const d = digits(r.phone); if (d && !byP.has(d)) byP.set(d, r); const e = String(r.email || '').toLowerCase(); if (e && !byE.has(e)) byE.set(e, r); const n = String(r.name || '').trim().toLowerCase(); if (n && !byN.has(n)) byN.set(n, r); });
      const used = new Set(); const plan = [];
      for (const it of items) {
        const d = digits(it.phone), e = String(it.email || '').toLowerCase(), n = String(it.name || '').trim().toLowerCase();
        let m = (d && byP.get(d)) || (e && byE.get(e)) || (!d && !e && n && byN.get(n)) || null;
        if (m && used.has(m.id)) m = null;
        if (m) used.add(m.id);
        plan.push([it, m]);
      }
      const toAdd = plan.filter(([, m]) => !m).length, toUpd = mode === 'add' ? 0 : plan.filter(([, m]) => m).length;
      const toRemove = mode === 'replace' ? existing.filter(r => !used.has(r.id)) : [];
      const summary = { add: toAdd, update: toUpd, remove: toRemove.length, skip: mode === 'add' ? plan.length - toAdd : 0, total: items.length };
      if (b.preview) return { summary };
      need(!(sh.source === 'whatsapp' && toRemove.length) || u.id === 'system' || canManage(u, sh.businessId), 403, 'WhatsApp leads stay until the business admin deletes them');
      snapshot(sh, (b.file ? b.file + ' · ' : '') + mode);
      // columns in Excel order
      const colNames = heads.filter(h => h.target === 'column').map(h => h.name);
      const map = addColumns(sh, colNames);
      if (mode === 'replace') {
        const keep = new Set(Object.values(map));
        const gone = sh.columns.filter(c => !keep.has(c.id));
        gone.forEach(c => { const values = {}; existing.forEach(r => { if (r.data[c.id] != null && r.data[c.id] !== '') values[r.id] = r.data[c.id]; }); sh.bin.unshift({ id: uid(), type: 'column', key: 'd:' + c.id, label: c.name, col: c, at: now(), by: u.name, values, count: Object.keys(values).length }); });
        sh.columns = sh.columns.filter(c => keep.has(c.id));
        const mapped = new Set(heads.map(h => h.target).filter(t => BUILTIN.includes(t)));
        const crm = ['status', 'priority', 'owner', 'followUp', 'added'];
        sh.hidden = BUILTIN.filter(k => k !== 'name' && !mapped.has(k) && !crm.includes(k));
        const ord = []; heads.forEach(h => { const k = h.target === 'column' ? 'd:' + map[h.name] : h.target; if (k && k !== 'skip' && k !== 'name2' && !ord.includes(k)) ord.push(k); });
        crm.forEach(k => { if (!ord.includes(k)) ord.push(k); });
        sh.order = ord;
        heads.forEach(h => { if (BUILTIN.includes(h.target) && h.target !== 'owner') sh.labels[h.target] = String(h.name).trim(); });
      }
      const toData = it => { const o = {}; for (const k in it.cols || {}) if (map[k]) o[map[k]] = it.cols[k]; return o; };
      const toFmt = it => { if (!it.fmt || typeof it.fmt !== 'object') return null; const o = {}; for (const k in it.fmt) { const key = k.startsWith('col:') ? (map[k.slice(4)] ? 'd:' + map[k.slice(4)] : '') : (BUILTIN.includes(k) ? k : ''); if (key) o[key] = it.fmt[k]; } return o; };
      let pos = 0, added = 0, updated = 0, maxPos = existing.reduce((mx, x) => x.pos > mx ? x.pos : mx, 0);
      for (const [it, m] of plan) {
        pos++;
        if (m) {
          if (mode === 'add') continue;
          const patch = {}; ['name', 'phone', 'email', 'source', 'status', 'priority', 'followUp', 'closed', 'price', 'notes', 'added'].forEach(k => { if (it[k] != null && String(it[k]).trim() !== '') patch[k] = it[k]; });
          if (it.owner && canManage(u, sh.businessId)) { const o = ownerFrom(it.owner, sh.businessId); if (o) patch.owner = o; }
          patch.data = toData(it); if (mode === 'replace') patch.pos = pos;
          { const f = toFmt(it); if (f) { m.fmt = {}; patch.fmt = f; } }
          if (patch.added) { m.added = parseTime(patch.added) || m.added; delete patch.added; }
          patchRow(m, patch, u, { hist: false }); updated++;
        } else {
          const r = makeRow(sh, { ...it, data: toData(it), fmt: toFmt(it) }, u, { pos: mode === 'replace' ? pos : ++maxPos }); db.rows.push(r); added++;
        }
      }
      if (toRemove.length) { if (u.id === 'system') { const rm = new Set(toRemove.map(r => r.id)); db.rows = db.rows.filter(r => !rm.has(r.id)); } else trashRows(toRemove, u); }   // by a person: they go to Deleted rows
      sh.updated = now(); sh.lastImport = { at: now(), mode, added, updated, removed: toRemove.length, file: b.file || '' };
      return { summary: { ...summary, added, updated }, sheet: sh, rows: db.rows.filter(r => r.sheetId === sh.id) };
    }
    on('POST', '/sheets/:id/undo-import', (u, p) => {
      const sh = sheet(p.id); need(sh, 404, 'Sheet not found'); work(u, sh.businessId); const snap = (db.snaps || {})[sh.id]; need(snap, 400, 'Nothing to undo');
      const back = new Set(snap.rows.map(r => r.id)), now2 = db.rows.filter(r => r.sheetId === sh.id && !back.has(r.id)), stay = now2.filter(r => String(r.ref || '').startsWith('wa:')), out = now2.filter(r => !stay.includes(r));
      if (out.length) trashRows(out, u);   // rows that came in by that import; WhatsApp leads that arrived meanwhile stay
      db.trash = (db.trash || []).filter(t => !back.has(t.rid)); db.rows = db.rows.filter(r => r.sheetId !== sh.id && !back.has(r.id)).concat(snap.rows, stay);
      Object.assign(sh, snap.sheet); delete sh.undo; delete db.snaps[sh.id]; sh.updated = now();
      return { sheet: sh, rows: db.rows.filter(r => r.sheetId === sh.id) };
    });
    on('POST', '/sheets/:id/junk', (u, p, b) => {
      const sh = sheet(p.id); need(sh, 404, 'Sheet not found'); work(u, sh.businessId);
      const junk = db.rows.filter(r => r.sheetId === sh.id && isJunk(r));
      if (b.preview) return { count: junk.length, sample: junk.slice(0, 8).map(r => r.name) };
      need(sh.source !== 'whatsapp' || !junk.length || canManage(u, sh.businessId), 403, 'WhatsApp leads stay until the business admin deletes them');
      if (junk.length) { snapshot(sh, 'remove junk rows'); trashRows(junk, u); }
      return { removed: junk.length, sheet: sh };
    });

    // rows
    on('POST', '/rows', (u, p, b) => { const sh = sheet(b.sheetId); need(sh, 404, 'Sheet not found'); see(u, sh.businessId); need(!isViewer(u), 403, 'Viewers cannot add rows'); need(sheetPerm(u, sh) === 'edit', 403, 'You can only view this sheet — ask your admin for edit access to add rows'); need(can(u, sh.businessId, 'lead.add'), 403, 'You do not have permission to add leads'); if (!can(u, sh.businessId, 'fin.editDeal')) b = { ...b, price: null }; const r = makeRow(sh, b, u); try { const bz = biz(sh.businessId); if (bz) { waDate(bz, r, now()); if (sh.master && sh.master.map) masterBack(sh, r, ['m']); } } catch (e) {} db.rows.push(r); sh.updated = now(); return r; });
    on('POST', '/rows/bulk', (u, p, b) => { const sh = sheet(b.sheetId); need(sh, 404, 'Sheet not found'); see(u, sh.businessId); need(sheetPerm(u, sh) === 'edit', 403, 'You need edit access to this sheet to add rows'); need(can(u, sh.businessId, 'lead.add') && (b.source !== 'import' || can(u, sh.businessId, 'lead.import')), 403, 'You do not have permission to add rows'); need(Array.isArray(b.rows), 400, 'rows must be a list'); const noDeal = b.source !== 'import' && !can(u, sh.businessId, 'fin.editDeal'); return bulkInsert(sh, b.rows.slice(0, 50000).map(x => noDeal && x ? { ...x, price: null } : x), u, b.dedupe !== false, b.blank === true && b.rows.length <= 1000); });
    on('PUT', '/rows/:id', (u, p, b) => { const r = row(p.id); need(r, 404, 'Record not found'); need(canRow(u, r), 403, isViewer(u) ? 'Your account is read-only' : 'This record is assigned to someone else'); need(can(u, r.businessId, 'lead.edit') || Object.keys(b || {}).every(k => ['followUp', 'fuDone', 'budget'].includes(k)), 403, 'You do not have permission to edit leads'); patchRow(r, b || {}, u, { strict: true }); return maskRow(r, colMask(u, sheet(r.sheetId)).hide); });
    on('GET', '/rows/:id', (u, p) => { const r = row(p.id); need(r, 404, 'Record not found'); need(canSeeRow(u, r), 403, 'You cannot see this record'); const m = colMask(u, sheet(r.sheetId)); const o = maskRow(r, m.hide); if (m.hide.length) { const drop = [m.hide.includes('price') && /^Sale price/, m.hide.includes('status') && /^Status:/, m.hide.includes('owner') && /^Assigned/].filter(Boolean); o.log = (r.log || []).filter(l => !drop.some(re => re.test(l.text))); }
      o.v8 = { appts: db.appts.filter(a => a.rid === r.id), convs: db.convs.filter(c => c.rid === r.id).map(c => maskConv(u, c)), comms: db.comms.filter(c => c.rid === r.id).map(c => maskComm(u, c)).filter(Boolean), fus: db.fus.filter(f => f.rid === r.id).slice(-40) };
      return o; });
    // cell history for one record, or a whole sheet (optionally one column)
    const histOut = (u, list) => { const cache = new Map(); return list.filter(h => { const sh = sheet(h.sid); if (!cache.has(h.sid)) cache.set(h.sid, colMask(u, sh).hide); const mask = cache.get(h.sid); return !mask.includes(h.k) && !(h.k.startsWith('v:') && (mask.includes('price') || !can(u, h.bid, 'fin.viewDeal'))) && !(h.k.startsWith('c:') && !can(u, h.bid, 'comm.viewAll')); }); };
    on('GET', '/rows/:id/history', (u, p) => { const r = row(p.id); need(r, 404, 'Record not found'); need(canSeeRow(u, r), 403, 'You cannot see this record'); return { items: histOut(u, (db.hist || []).filter(h => h.rid === r.id)).reverse().slice(0, 300) }; });
    on('GET', '/sheets/:id/history', (u, p, b, q) => {
      const sh = sheet(p.id); need(sh, 404, 'Sheet not found'); work(u, sh.businessId); const k = (q && q.get('k')) || '';
      return { items: histOut(u, (db.hist || []).filter(h => h.sid === sh.id && (!k || h.k === k))).reverse().slice(0, 1000) };
    });
    function trashRows(list, u) {
      db.trash = db.trash || []; const at = now(), del = new Set(list.map(r => r.id));
      list.forEach(r => { const c = clone(r); db.trash.unshift({ id: uid(), rid: r.id, businessId: r.businessId, sheetId: r.sheetId, row: c, at, by: u.name, byId: u.id }); });
      db.rows = db.rows.filter(r => !del.has(r.id));
      // a WhatsApp lead the admin deleted stays deleted: the sync adds this number again only when the person writes again
      list.forEach(r => { const x = biz(r.businessId); if (x && String(r.ref || '').startsWith('wa:')) (x.waGone = x.waGone || {})[r.ref.slice(3)] = at; });
      // deleted rows are kept until an admin presses “Delete forever”: no time limit, no number limit
    }
    const canDel = (u, r) => canManage(u, r.businessId);   // only the business admin (or RAREVO admin) deletes records
    on('DELETE', '/rows/:id', (u, p) => { const r = row(p.id); need(r, 404, 'Record not found'); need(canDel(u, r), 403, 'You do not have permission to delete rows'); trashRows([r], u); return { ok: true }; });
    on('POST', '/rows/:id/duplicate', (u, p) => {
      const r = row(p.id); need(r, 404, 'Record not found'); const sh = sheet(r.sheetId); need(sh && canRow(u, r), 403, 'You can only copy leads you can edit');
      const c = clone(r); c.id = uid(); c.log = []; c.updated = now(); c.added = now(); c.pos = (r.pos || 0) + 0.5; c.ref = '';
      db.rows.push(c); return c;
    });
    on('GET', '/businesses/:id/trash', (u, p, b, q) => { manage(u, p.id); const g = k => String((q && q.get(k)) || '').trim(), s = g('q').toLowerCase(), all = (db.trash || []).filter(t => t.businessId === p.id), n = Math.min(2000, Math.max(1, +g('n') || 2000)), off = Math.max(0, +g('off') || 0);
      const day = t => new Date(t.at + 198e5).toISOString().slice(0, 10), shOf = t => sheet(t.sheetId) ? t.sheetId : '-', F = { sheet: shOf, by: t => t.by || '', day };
      const live = g('only') === 'new' ? new Set(db.rows.filter(r => r.businessId === p.id).map(r => ph10(r.phone)).filter(Boolean)) : null, seen = new Set();
      const base = all.filter(t => { if (s && ![t.row.name, t.row.phone, t.row.email].join(' ').toLowerCase().includes(s) && !(/^[+\d\s().-]+$/.test(s) && digits(s).length >= 4 && String(t.row.phone || '').replace(/\D/g, '').includes(digits(s)))) return false; return true; });
      // "numbers not in the CRM now": each number once, its newest deleted row
      const pass = (t, skip) => Object.keys(F).every(k => k === skip || !g(k) || F[k](t) === g(k)), fresh = L => !live ? L : L.filter(t => { const d = ph10(t.row.phone); if (d.length < 7 || live.has(d) || seen.has(d)) return false; seen.add(d); return true; });
      const facet = k => { const m = {}; base.forEach(t => { if (pass(t, k)) { const v = F[k](t); m[v] = (m[v] || 0) + 1; } }); return Object.entries(m).sort((a, c) => k === 'day' ? (a[0] < c[0] ? 1 : -1) : c[1] - a[1]).slice(0, 200); };
      const L = fresh(base.filter(t => pass(t))); return { total: all.length, found: L.length, facets: { sheet: facet('sheet'), by: facet('by'), day: facet('day') }, items: L.slice(off, off + n).map(t => ({ id: t.id, at: t.at, by: t.by, sheetId: t.sheetId, name: t.row.name, phone: t.row.phone, email: t.row.email, status: t.row.status })) }; });
    on('POST', '/trash/restore', (u, p, b) => {
      // business admins restore anything; the person who deleted rows can undo their own deletion for 24 hours (sheet Undo)
      const ids = new Set(b.ids || []), rids = new Set(b.rowIds || []), list = (db.trash || []).filter(t => ids.has(t.id) || (t.rid && rids.has(t.rid)));
      list.forEach(t => { if (!(t.byId === u.id && t.at > now() - DAY && canSeeBiz(u, t.businessId))) manage(u, t.businessId); });
      list.forEach(t => ids.add(t.id));
      const out = [];
      for (const t of list) { const r = t.row; if (!sheet(r.sheetId)) { const first = db.sheets.find(s => s.businessId === r.businessId); if (!first) continue; r.sheetId = first.id; } if (!row(r.id)) { log(r, u, 'Restored from deleted rows'); db.rows.push(r); out.push(r); { const x = biz(r.businessId); if (x && x.waGone && String(r.ref || '').startsWith('wa:')) delete x.waGone[r.ref.slice(3)]; } } }
      db.trash = db.trash.filter(t => !ids.has(t.id)); return { rows: out };
    });
    on('POST', '/trash/purge', (u, p, b) => { need(!isViewer(u) && (isSuper(u) || u.role === 'owner'), 403, 'Only an admin can permanently remove deleted rows'); const ids = new Set(b.ids || []); need(ids.size, 400, 'Choose the rows to remove'); need((db.trash || []).some(t => ids.has(t.id)), 404, 'Rows not found'); (db.trash || []).filter(t => ids.has(t.id)).forEach(t => manage(u, t.businessId)); db.trash = (db.trash || []).filter(t => !ids.has(t.id)); return { ok: true }; });

    /* ---------- dropdown library (per business): reusable option lists with stable option ids + colours ---------- */
    const DD_COLORS = ['gray', 'blue', 'green', 'yellow', 'red', 'purple', 'teal', 'orange', 'pink'];
    function cleanDropdowns(list, prev) {
      const prevMap = new Map((prev || []).map(d => [d.id, d]));
      return (Array.isArray(list) ? list : []).slice(0, 200).map(d => {
        const id = String(d.id || 'dd' + uid()).slice(0, 40);
        const options = (Array.isArray(d.options) ? d.options : []).slice(0, 300).map(o => ({ id: String(o.id || 'o' + uid()).slice(0, 40), label: String(o.label ?? '').trim().slice(0, 120), color: DD_COLORS.includes(o.color) ? o.color : 'gray', off: !!o.off })).filter(o => o.label);
        const labels = new Set(); const uniq = options.filter(o => { const k = o.label.toLowerCase(); if (labels.has(k)) return false; labels.add(k); return true; });
        const def = uniq.find(o => o.id === d.def) ? d.def : '';
        return { id, name: String(d.name || 'Dropdown').trim().slice(0, 80) || 'Dropdown', desc: String(d.desc || '').slice(0, 300), multi: !!d.multi, required: !!d.required, custom: !!d.custom, search: d.search !== false, def, options: uniq, updated: prevMap.has(id) ? now() : now() };
      });
    }
    // after a library change: refresh linked columns' options and rename stored cell values (old label -> new label, matched by option id)
    function syncDropdown(bid, dd, old) {
      const renames = new Map(); if (old) for (const o of old.options || []) { const n = dd.options.find(x => x.id === o.id); if (n && n.label !== o.label) renames.set(o.label, n.label); }
      let cols = 0, cells = 0;
      for (const sh of db.sheets) {
        if (sh.businessId !== bid) continue;
        for (const c of sh.columns) {
          if (c.dd !== dd.id) continue; cols++;
          c.type = dd.multi ? 'multi' : 'select'; c.options = dd.options.filter(o => !o.off).map(o => o.label);
          if (!renames.size) continue;
          for (const r of db.rows) {
            if (r.sheetId !== sh.id || r.data[c.id] == null || r.data[c.id] === '') continue;
            const v = r.data[c.id];
            if (Array.isArray(v)) { const nv = v.map(x => renames.get(x) ?? x); if (nv.some((x, i) => x !== v[i])) { r.data[c.id] = nv; cells++; r.updated = now(); } }
            else if (typeof v === 'string' && v.includes(', ') && dd.multi) { const parts = v.split(', '), nv = parts.map(x => renames.get(x) ?? x); if (nv.some((x, i) => x !== parts[i])) { r.data[c.id] = nv.join(', '); cells++; r.updated = now(); } }
            else if (renames.has(v)) { r.data[c.id] = renames.get(v); cells++; r.updated = now(); }
          }
        }
      }
      return { cols, cells };
    }
    on('GET', '/businesses/:id/dropdowns', (u, p) => { const x = see(u, p.id); return { dropdowns: x.dropdowns || [] }; });
    on('PUT', '/businesses/:id/dropdowns', (u, p, b) => {
      const x = work(u, p.id), prev = x.dropdowns || [];
      const next = cleanDropdowns(b.dropdowns, prev); let cols = 0, cells = 0;
      for (const d of next) { const r2 = syncDropdown(x.id, d, prev.find(o => o.id === d.id)); cols += r2.cols; cells += r2.cells; }
      const gone = prev.filter(d => !next.some(n => n.id === d.id)).map(d => d.id);
      if (gone.length) db.sheets.forEach(sh => { if (sh.businessId === x.id) sh.columns.forEach(c => { if (gone.includes(c.dd)) delete c.dd; }); });
      x.dropdowns = next;
      return { dropdowns: next, updatedColumns: cols, renamedCells: cells, sheets: db.sheets.filter(s => s.businessId === x.id) };
    });
    // link a library dropdown to a column (custom column 'd:id'), or unlink it
    on('POST', '/sheets/:id/apply-dropdown', (u, p, b) => {
      const sh = sheet(p.id); need(sh, 404, 'Sheet not found'); const x = work(u, sh.businessId);
      const keys = (Array.isArray(b.keys) ? b.keys : [b.key]).map(String).filter(k => k.startsWith('d:'));
      need(keys.length, 400, 'Choose a custom column (built-in columns like Status have their own lists)');
      const dd = b.ddId ? (x.dropdowns || []).find(d => d.id === b.ddId) : null; need(!b.ddId || dd, 404, 'Dropdown not found');
      for (const k of keys) {
        const c = sh.columns.find(q => q.id === k.slice(2)); if (!c) continue;
        const cp = (sh.colPerm || {})[k]; if (cp && cp.lock) need(canManage(u, sh.businessId), 403, 'This column is locked by the business admin');
        if (dd) { c.dd = dd.id; c.type = dd.multi ? 'multi' : 'select'; c.options = dd.options.filter(o => !o.off).map(o => o.label); }
        else { delete c.dd; }
        if (b.dep !== undefined) { if (b.dep && b.dep.col && sh.columns.some(q => q.id === b.dep.col)) c.dep = cleanCols([{ ...c, dep: b.dep }])[0].dep; else delete c.dep; }
      }
      if (dd && dd.def) { const lab = (dd.options.find(o => o.id === dd.def) || {}).label; if (lab && b.fillEmpty) for (const r of db.rows) if (r.sheetId === sh.id) for (const k of keys) { const cid = k.slice(2); if (r.data[cid] == null || r.data[cid] === '') r.data[cid] = dd.multi ? lab : lab; } }
      sh.updated = now(); return { sheet: sh };
    });

    /* ---------- column permissions (business admin) ---------- */
    on('PUT', '/sheets/:id/colperm', (u, p, b) => {
      const sh = sheet(p.id); need(sh, 404, 'Sheet not found'); manage(u, sh.businessId);
      const ok = ['edit', 'view', 'hide'], out = {};
      const validKey = k => FIELD_KEYS.includes(k) || (k.startsWith('d:') && sh.columns.some(c => c.id === k.slice(2)));
      for (const k in (b.colPerm || {})) {
        if (!validKey(k)) continue; const x = b.colPerm[k] || {}, o = {};
        if (x.lock) o.lock = true; if (x.req) o.req = true;
        if (x.role) { o.role = {}; for (const r of ['manager', 'staff', 'viewer']) if (ok.includes(x.role[r]) && x.role[r] !== 'edit') o.role[r] = x.role[r]; if (!Object.keys(o.role).length) delete o.role; }
        if (x.user) { o.user = {}; for (const id in x.user) if (ok.includes(x.user[id]) && bizMember(sh.businessId, id)) o.user[id] = x.user[id]; if (!Object.keys(o.user).length) delete o.user; }
        if (k === 'name' && o.role) for (const r in o.role) if (o.role[r] === 'hide') o.role[r] = 'view';
        if (Object.keys(o).length) out[k] = o;
      }
      sh.colPerm = out; sh.updated = now(); return { sheet: sh };
    });

    /* ---------- branding: app logo / name (system admin) and per-business logo ---------- */
    const LOGO_RE = /^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/;
    const cleanLogo = v => { if (v === '' || v === null) return ''; const s = String(v || ''); need(LOGO_RE.test(s), 400, 'Logo must be a PNG, JPG, WebP or SVG image'); need(s.length <= 120000, 400, 'Logo is too large (max about 90 KB) — use a smaller image'); return s; };
    const pubBrand = () => ({ logo: (db.brand || {}).logo || '', name: (db.brand || {}).name || 'RAREVO', sub: (db.brand || {}).sub || 'CRM workspace' });
    on('PUT', '/brand', (u, p, b) => {
      superOnly(u); db.brand = db.brand || {};
      if (b.logo !== undefined) db.brand.logo = cleanLogo(b.logo);
      if (b.name !== undefined) db.brand.name = String(b.name).trim().slice(0, 30) || 'RAREVO';
      if (b.sub !== undefined) db.brand.sub = String(b.sub).trim().slice(0, 40);
      return pubBrand();
    });
    on('PUT', '/businesses/:id/logo', (u, p, b) => { const x = manage(u, p.id); x.logo = cleanLogo(b.logo); return pubBiz(x); });

    /* ---------- system admin: global stats + business credentials ---------- */
    on('GET', '/stats', u => {
      need(isSuper(u), 403, 'Only RAREVO admins can see this');
      const bz = db.businesses.filter(b => superIn(u, b.id)), ids = new Set(bz.map(b => b.id)), t0 = now();
      const per = {}; bz.forEach(b => { per[b.id] = { rows: 0, sheets: 0, fu: 0, over: 0, admins: 0, members: 0, last: b.createdAt || 0 }; });
      for (const r of db.rows) { const x = per[r.businessId]; if (!x) continue; x.rows++; if (r.followUp && !r.fuDone) { x.fu++; if (r.followUp < t0) x.over++; } if (r.updated > x.last) x.last = r.updated; }
      for (const s of db.sheets) if (per[s.businessId]) per[s.businessId].sheets++;
      for (const x of db.users) if (per[x.businessId]) { if (x.role === 'owner') per[x.businessId].admins++; else per[x.businessId].members++; }
      for (const a of db.audit || []) { const x = per[a.bid]; if (x && a.at > x.last) x.last = a.at; }
      const st = s => bz.filter(b => (b.status || 'active') === s).length;
      return {
        businesses: bz.length, active: st('active'), onboarding: st('onboarding'), paused: st('paused'), revoked: st('revoked'),
        admins: db.users.filter(x => x.role === 'owner' && ids.has(x.businessId)).length,
        members: db.users.filter(x => ['manager', 'staff', 'viewer'].includes(x.role) && ids.has(x.businessId)).length,
        leads: Object.values(per).reduce((a, x) => a + x.rows, 0), sheets: db.sheets.filter(s => ids.has(s.businessId)).length,
        followUps: Object.values(per).reduce((a, x) => a + x.fu, 0), overdue: Object.values(per).reduce((a, x) => a + x.over, 0),
        wa: bz.filter(b => b.rarevo && b.rarevo.key).length, meta: bz.filter(b => b.meta && b.meta.token).length, web: bz.filter(b => b.web && b.web.count).length,
        per, recent: (db.audit || []).filter(a => !a.bid || ids.has(a.bid)).slice(0, 12)
      };
    });
    // reset password (returned ONCE, never stored in plain text) / force change / sign out everywhere
    function tempPassword() {
      const A = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789', n = 12; let out = '';
      const buf = opt.randBytes ? opt.randBytes(n) : (globalThis.crypto && globalThis.crypto.getRandomValues ? globalThis.crypto.getRandomValues(new Uint8Array(n)) : Array.from({ length: n }, () => Math.floor(Math.random() * 256)));
      for (let i = 0; i < n; i++) out += A[buf[i] % A.length];
      return out.slice(0, 4) + '-' + out.slice(4, 8) + '-' + out.slice(8);
    }
    on('POST', '/users/:id/credentials', async (u, p, b) => {
      const t = userById(p.id); need(t, 404, 'User not found'); need(t.id !== u.id || b.action === 'revoke', 400, 'Use Change password for your own login');
      need(canEditUser(u, t), 403, 'You cannot change this login');
      if (b.action === 'reset') {
        const pw = tempPassword(); need(hash, 400, 'Passwords are not used in this mode');
        t.password = await hash(pw); t.mustChange = true; t.pwAt = now(); const n = revokeSessions(t.id);
        return { password: pw, username: t.username, revoked: n, user: pubUser(t) };
      }
      if (b.action === 'force') { t.mustChange = true; return { user: pubUser(t) }; }
      if (b.action === 'revoke') { const n = revokeSessions(t.id, t.id === u.id ? b.keepSid : undefined); return { revoked: n, user: pubUser(t) }; }
      throw E(400, 'Unknown action');
    });
    // signed-in devices: every active session of a login (public id = end of the stored hash, never the token itself)
    const devId = k => String(k).slice(-16);
    const devOf = (k, s) => ({ id: devId(k), at: s.at || null, seen: s.seen || s.at || null, exp: s.exp, ip: s.ip || '', ua: s.ua || '', by: s.by || '' });
    const devList = uidv => Object.entries(db.sessions || {}).filter(([, s]) => s.uid === uidv && s.exp > now()).map(([k, s]) => devOf(k, s)).sort((a, c) => (c.seen || 0) - (a.seen || 0));
    // assign a whole sheet to one person (or share it out round-robin); optionally new rows in the sheet go to them too
    on('POST', '/sheets/:id/assign', (u, p, b) => {
      const sh = sheet(p.id); need(sh, 404, 'Sheet not found'); work(u, sh.businessId); need(can(u, sh.businessId, 'lead.assign'), 403, 'You do not have permission to assign leads');
      const owner = String(b.owner || ''), bz = biz(sh.businessId); need(owner === 'round' || owner === 'none' || canAssignTo(sh.businessId, owner), 400, 'That person is not part of this business');
      const only = b.only === 'unassigned', out = [];
      for (const r of db.rows) { if (r.sheetId !== sh.id || (only && r.owner)) continue; const o = owner === 'round' ? (autoOwner(bz, true) || '') : owner === 'none' ? '' : owner; if (r.owner === o) continue; patchRow(r, { owner: o }, u, { how: owner === 'round' ? 'Round-robin' : owner === 'none' ? 'Unassigned' : 'Whole sheet' }); out.push(r); }
      if (owner !== 'none') { sh.assignBy = u.id; sh.assignAt = now(); } const prev = sh.assignTo; if (owner === 'none') { sh.assignTo = ''; delete sh.assignBy; } else if (b.newRows !== undefined) sh.assignTo = b.newRows ? owner : '';
      // unassign: the person the sheet was given to loses the sheet access that came with it (when the box is ticked)
      let removed = false; if (owner === 'none' && b.access && prev && prev !== 'round' && canManage(u, sh.businessId) && sh.access) { const t = db.users.find(x => x.id === prev); if (t && ['staff', 'viewer'].includes(t.role)) { sh.access.view = (sh.access.view || []).filter(i => i !== t.id); sh.access.edit = (sh.access.edit || []).filter(i => i !== t.id); removed = true; } }
      // the person the sheet is given to can also open and edit it (team members and viewers only need sheet access)
      let granted = false; if (b.access && owner !== 'round') { const t = db.users.find(x => x.id === owner); if (t && ['staff', 'viewer'].includes(t.role) && canManage(u, sh.businessId)) { sh.access = sh.access || { view: [], edit: [] }; const lvl = t.role === 'viewer' ? 'view' : 'edit'; if (!(sh.access[lvl] || []).includes(t.id)) { sh.access.view = (sh.access.view || []).filter(i => i !== t.id); sh.access.edit = (sh.access.edit || []).filter(i => i !== t.id); sh.access[lvl].push(t.id); granted = true; } } }
      sh.updated = now(); return { sheet: sh, rows: out, changed: out.length, granted, removed };
    });
    on('GET', '/users/:id/sessions', (u, p) => {
      const t = userById(p.id); need(t, 404, 'User not found'); need(canEditUser(u, t) || t.id === u.id, 403, 'Not allowed');
      return { sessions: devList(t.id), logins: (t.logins || []).slice(0, 30) };
    });
    // sign one device out
    on('POST', '/users/:id/sessions/:sid/revoke', (u, p) => {
      const t = userById(p.id); need(t, 404, 'User not found'); need(canEditUser(u, t) || t.id === u.id, 403, 'Not allowed');
      const k = Object.keys(db.sessions || {}).find(k => db.sessions[k].uid === t.id && devId(k) === p.sid); need(k, 404, 'That device is already signed out');
      delete db.sessions[k];
      return { ok: true, sessions: devList(t.id) };
    });
    // all logins with how many devices each is signed in on (system admin: everyone; business admin: own team)
    on('GET', '/devices', u => {
      const list = db.users.filter(t => t.id === u.id || canEditUser(u, t)).map(t => { const d = devList(t.id); return { uid: t.id, name: t.name, username: t.username || '', role: t.role, businessId: t.businessId || '', business: (biz(t.businessId) || {}).name || '', disabled: !!t.disabled, lastLogin: t.lastLogin || null, count: d.length, devices: d }; });
      return { users: list.sort((a, c) => c.count - a.count || a.name.localeCompare(c.name)), total: list.reduce((n, x) => n + x.count, 0) };
    });

    /* =====================================================================================
       v8 — permissions builder, business configuration, appointments, conversions,
       commission (snapshots, approval, payments), follow-up records, saved views, performance.
       Everything is stored in this same database and checked here on the server.
       ===================================================================================== */
    // action permissions: [key, label, group, default for manager, team member, viewer]
    const ACTIONS = [
      ['lead.add', 'Add leads', 'Leads', 1, 1, 0], ['lead.edit', 'Edit leads', 'Leads', 1, 1, 0], ['lead.who', 'Change filled name, phone, email and date', 'Leads', 1, 1, 0], ['lead.clear', 'Clear filled cells', 'Leads', 1, 0, 0], ['lead.bulk', 'Bulk update', 'Leads', 1, 0, 0],
      ['lead.assign', 'Assign / reassign leads', 'Leads', 1, 0, 0], ['lead.import', 'Import Excel / CSV', 'Leads', 1, 0, 0], ['lead.export', 'Export', 'Leads', 1, 1, 0],
      ['appt.create', 'Arrange appointments', 'Appointments', 1, 1, 0], ['appt.edit', 'Edit appointments & outcomes', 'Appointments', 1, 1, 0], ['appt.changeBy', 'Change “Appointed by”', 'Appointments', 1, 0, 0],
      ['conv.create', 'Mark converted', 'Conversions', 1, 1, 0], ['conv.changeBy', 'Change “Converted by”', 'Conversions', 1, 0, 0], ['conv.reverse', 'Reverse a conversion', 'Conversions', 0, 0, 0],
      ['fin.viewBudget', 'View client budget', 'Finance', 1, 1, 0], ['fin.editBudget', 'Edit client budget', 'Finance', 1, 1, 0], ['fin.viewDeal', 'View final deal value', 'Finance', 1, 0, 0], ['fin.editDeal', 'Edit final deal value', 'Finance', 0, 0, 0],
      ['comm.viewOwn', 'View own commission', 'Commission', 1, 1, 0], ['comm.viewAll', 'View everyone’s commission', 'Commission', 0, 0, 0], ['comm.approve', 'Approve / reject commission', 'Commission', 0, 0, 0], ['comm.pay', 'Record commission payments', 'Commission', 0, 0, 0], ['comm.export', 'Export commission report', 'Commission', 0, 0, 0],
      ['fu.edit', 'Schedule / reschedule follow-ups', 'Follow-ups', 1, 1, 0], ['fu.delete', 'Cancel follow-ups', 'Follow-ups', 1, 0, 0],
      ['lists.edit', 'Add / change Status & Priority options', 'Leads', 0, 0, 0],
      ['reports.view', 'View reports', 'Reports', 1, 1, 1], ['reports.export', 'Export reports', 'Reports', 1, 0, 0], ['perf.viewOwn', 'View own performance', 'Reports', 1, 1, 0], ['perf.viewAll', 'View all POC performance', 'Reports', 1, 0, 0],
    ];
    const ACT_KEYS = ACTIONS.map(a => a[0]);
    const WRITE_ACT = k => !/^(fin\.view|comm\.view|reports\.view|perf\.view|lead\.export|reports\.export|comm\.export)/.test(k);   // viewers never get these
    const LEGACY = { 'lead.add': 'add', 'lead.import': 'upload', 'lead.export': 'export', 'reports.view': 'reports' };
    function can(u, bid, key) {
      if (!u) return false; if (u.id === 'system') return true;
      if (superIn(u, bid)) return true;
      const b = biz(bid); if (!b || u.businessId !== bid) return false;
      if (u.role === 'owner') { const oc = (b.ownerCan || {}); if (key === 'comm.approve' || key === 'comm.pay') return oc.approve !== false; return true; }
      if (key === 'lead.delete') return false;   // only the business admin deletes leads: there is no switch for it
      if (isViewer(u) && WRITE_ACT(key)) return false;
      const P = b.perms || {}, uo = ((P.user || {})[u.id] || {})[key];
      if (uo === true || uo === false) return uo;
      if (LEGACY[key] && u.perms && typeof u.perms === 'object' && !Array.isArray(u.perms) && LEGACY[key] in u.perms) return !!u.perms[LEGACY[key]];
      const rd = ((P.role || {})[u.role] || {})[key]; if (rd === true || rd === false) return rd;
      // not set for this person or role: Settings → Admin options → Team members can (not set = edit without clearing, false = update only, true = everything)
      if (u.role === 'staff' && key === 'lead.who') return b.staffFull !== false;
      if (u.role === 'staff' && key === 'lead.clear') return b.staffFull === true;
      const a = ACTIONS.find(x => x[0] === key); if (!a) return false;
      return !!a[{ manager: 3, staff: 4, viewer: 5 }[u.role]];
    }
    const canMap = (u, bid) => { const o = {}; ACT_KEYS.concat('lead.delete').forEach(k => { o[k] = can(u, bid, k); }); return o; };
    const needCan = (u, bid, key) => need(can(u, bid, key), 403, 'You do not have permission: ' + ((ACTIONS.find(a => a[0] === key) || [])[1] || key));
    // business configuration (lists + commission policy); global defaults overridable per business
    const CFG_DEFAULT = {
      apptStatus: ['Not started', 'Scheduled', 'Confirmed', 'Completed', 'Cancelled', 'Rescheduled', 'No show'],
      apptOutcome: ['Interested', 'Not interested', 'Follow-up required', 'Converted', 'Reschedule required', 'Pending decision'],
      meetType: ['In person', 'Phone call', 'Video call', 'Site visit'],
      convType: ['New client', 'Repeat client', 'Upsell', 'Renewal'],
      lostReason: ['Budget too low', 'Chose a competitor', 'No response', 'Not interested', 'Timing', 'Other'],
      status: STATUSES.slice(), prio: PRIOS.slice(),
      fuType: ['First call', 'Second call', 'WhatsApp', 'Email', 'Client meeting', 'Appointment reminder', 'Proposal follow-up', 'Payment follow-up', 'General follow-up'],
      commission: { rate: 10, apptShare: 10, fallback: 'conv', approval: true },
      notify: { fu: true, appt: true, overdue: true, conv: true, commApproval: true, payment: true },
    };
    const LIST_KEYS = ['status', 'prio', 'apptStatus', 'apptOutcome', 'meetType', 'convType', 'lostReason', 'fuType'];
    const cfgOf = bid => { const g = db.cfg || {}, b = biz(bid) || {}, bc = b.cfg || {}; const o = {}; for (const k of LIST_KEYS) o[k] = (bc[k] && bc[k].length ? bc[k] : g[k] && g[k].length ? g[k] : CFG_DEFAULT[k]).slice(); o.status = o.status.map(x => x === 'Duplicate' ? 'Repeated' : x); if (!o.status.includes('Repeated')) o.status.push('Repeated');   // WhatsApp sync marks repeat contacts with it
      o.commission = { ...CFG_DEFAULT.commission, ...(g.commission || {}), ...(bc.commission || {}) }; o.notify = { ...CFG_DEFAULT.notify, ...(g.notify || {}), ...(bc.notify || {}) }; o.commSource = bc.commission ? 'business' : g.commission ? 'global' : 'default'; return o; };
    function cleanCfg(x, prev) {
      const o = { ...(prev || {}) };
      for (const k of LIST_KEYS) if (Array.isArray(x[k])) { const L = [...new Set(x[k].map(s => String(s).trim()).filter(Boolean))].slice(0, 60); need(L.length, 400, 'Each list needs at least one option'); o[k] = L; }
      if (x.commission) { const c = x.commission, rate = +c.rate, a = +c.apptShare; need(isFinite(rate) && rate >= 0 && rate <= 100, 400, 'Commission rate must be between 0 and 100%'); need(isFinite(a) && a >= 0 && a <= 100, 400, 'Appointment share must be between 0 and 100% (conversion share = 100 − appointment share)'); o.commission = { rate: Math.round(rate * 100) / 100, apptShare: Math.round(a * 100) / 100, fallback: c.fallback === 'keep' ? 'keep' : 'conv', approval: c.approval !== false }; }
      if (x.notify && typeof x.notify === 'object') { o.notify = {}; for (const k in CFG_DEFAULT.notify) o.notify[k] = x.notify[k] !== false; }
      return o;
    }
    const r2 = n => Math.round((+n || 0) * 100) / 100;
    const DAYms = 864e5;
    ['appts', 'convs', 'comms', 'fus'].forEach(k => { if (!Array.isArray(db[k])) db[k] = []; });
    const hpush = (o, u, action, extra) => { o.hist = o.hist || []; o.hist.push({ at: now(), by: u ? u.name : 'System', uid: u ? u.id : '', action, ...(extra || {}) }); if (o.hist.length > 80) o.hist.splice(0, o.hist.length - 80); };
    const audit8 = (u, bid, what, rid, extra) => { if (!u || u.id === 'system') return; db.audit = db.audit || []; db.audit.unshift({ at: now(), uid: u.id, name: u.name, role: u.role, bid: bid || '', what: String(what).slice(0, 300), rid: rid || '', ...(extra || {}) }); if (db.audit.length > 20000) db.audit.length = 20000; };
    const memberOf = (bid, id) => { const t = userById(id); return !!t && (t.businessId === bid || t.role === 'super'); };
    // ---------- follow-up records (kept in step with the row's "Next follow-up") ----------
    function fuSync(r, u, kind) {
      const active = db.fus.find(f => f.rid === r.id && f.status === 'pending');
      if (kind === 'done') { if (active) { active.status = 'done'; active.doneAt = now(); active.doneBy = u ? u.name : ''; active.updated = now(); hpush(active, u, 'completed'); } return; }
      if (!r.followUp) { if (active) { active.status = 'cancelled'; active.updated = now(); hpush(active, u, 'cancelled (follow-up cleared on the lead)'); } return; }
      if (active) { if (active.at !== r.followUp) { hpush(active, u, 'rescheduled', { from: active.at, to: r.followUp }); active.at = r.followUp; active.updated = now(); active.owner = r.owner || active.owner; } return; }
      db.fus.push({ id: 'fu' + uid(), bid: r.businessId, sid: r.sheetId, rid: r.id, owner: r.owner || '', by: u ? u.name : 'System', byId: u ? u.id : '', at: r.followUp, type: (cfgOf(r.businessId).fuType[0]) || 'General follow-up', status: 'pending', notes: '', createdAt: now(), updated: now(), hist: [] });
      if (db.fus.length > 60000) { const keep = db.fus.filter(f => f.status === 'pending'), old = db.fus.filter(f => f.status !== 'pending').slice(-40000); db.fus = old.concat(keep); }
    }
    // ---------- commission ----------
    function commCalc(b, conv, pol) {
      const c = pol || cfgOf(b.id).commission, value = +conv.value || 0, total = r2(value * c.rate / 100);
      const aShare = r2(c.apptShare), cShare = r2(100 - c.apptShare);
      let apptAmt = r2(total * aShare / 100), convAmt = r2(total - apptAmt);
      const lines = [];
      if (conv.apptBy && conv.apptBy === conv.by) lines.push({ uid: conv.by, role: 'both', amount: total });
      else {
        if (conv.apptBy) lines.push({ uid: conv.apptBy, role: 'appointment', amount: apptAmt });
        else if (c.fallback === 'conv') { convAmt = total; apptAmt = 0; }
        else apptAmt = 0;   // 'keep': the appointment share is not paid to anyone
        lines.push({ uid: conv.by, role: 'conversion', amount: convAmt });
      }
      return { value, rate: c.rate, apptShare: aShare, convShare: cShare, fallback: c.fallback, total: r2(lines.reduce((s, l) => s + l.amount, 0)), pool: total, apptAmt, convAmt, lines };
    }
    const paidOf = cm => r2((cm.payments || []).reduce((s, p) => s + (+p.amount || 0), 0));
    function makeComm(b, conv, u) {
      const pol = cfgOf(b.id).commission, calc = commCalc(b, conv, pol);
      const cm = { id: 'cm' + uid(), bid: b.id, rid: conv.rid, convId: conv.id, ...calc, snapshot: { rate: pol.rate, apptShare: pol.apptShare, fallback: pol.fallback, source: cfgOf(b.id).commSource, at: now() }, status: pol.approval ? 'Pending approval' : 'Approved', payments: [], createdAt: now(), hist: [] };
      hpush(cm, u, 'calculated', { total: cm.total }); db.comms.push(cm); return cm;
    }
    // ---------- what each person may see of appointments / conversions / commission ----------
    function maskConv(u, c) { const o = { ...c }; if (!can(u, c.bid, 'fin.viewDeal') && c.by !== u.id) { o.value = null; o.payInit = null; o.payRem = null; o.monthly = null; } return o; }
    function maskComm(u, c) {
      if (can(u, c.bid, 'comm.viewAll')) return { ...c };
      if (!can(u, c.bid, 'comm.viewOwn') || !c.lines.some(l => l.uid === u.id)) return null;
      const mine = c.lines.filter(l => l.uid === u.id);
      return { id: c.id, bid: c.bid, rid: c.rid, convId: c.convId, status: c.status, rate: c.rate, lines: mine, total: r2(mine.reduce((s, l) => s + l.amount, 0)), own: true, createdAt: c.createdAt, paidShare: null };
    }
    function rowsVisible(u, bid) { return db.rows.filter(r => r.businessId === bid && canSeeRow(u, r)); }
    function v8Boot(u, ids, rowIds) {
      const has = x => rowIds.has(x.rid);
      return {
        appts: db.appts.filter(a => ids.has(a.bid) && has(a)),
        convs: db.convs.filter(c => ids.has(c.bid) && has(c)).map(c => maskConv(u, c)),
        comms: db.comms.filter(c => ids.has(c.bid) && has(c)).map(c => maskComm(u, c)).filter(Boolean),
        fus: db.fus.filter(f => ids.has(f.bid) && has(f) && (f.status === 'pending' || f.updated > now() - 30 * DAYms)),
        can: Object.fromEntries([...ids].map(bid => [bid, canMap(u, bid)])),
        cfg: Object.fromEntries([...ids].map(bid => [bid, cfgOf(bid)])),
        actions: ACTIONS.map(a => ({ key: a[0], label: a[1], group: a[2], def: { manager: !!a[3], staff: !!a[4], viewer: !!a[5] } }))
      };
    }
    // ---------- routes: configuration + permissions ----------
    on('GET', '/cfg', u => { superOnly(u); return { cfg: { ...CFG_DEFAULT, ...(db.cfg || {}), commission: { ...CFG_DEFAULT.commission, ...((db.cfg || {}).commission || {}) } } }; });
    on('PUT', '/cfg', (u, p, b) => { superOnly(u); db.cfg = cleanCfg(b, db.cfg); audit8(u, '', 'Changed global CRM defaults' + (b.commission ? ` (commission ${b.commission.rate}% · appointment ${b.commission.apptShare}% / conversion ${100 - b.commission.apptShare}%)` : '')); return { ok: true }; });
    on('PUT', '/businesses/:id/cfg', (u, p, b) => {
      if (!canManage(u, p.id) && biz(p.id) && can(u, p.id, 'lists.edit')) {
        const x = biz(p.id), only = {}; for (const k of ['status', 'prio']) if (Array.isArray(b[k])) only[k] = b[k];
        x.cfg = cleanCfg(only, x.cfg); audit8(u, x.id, 'Changed Status / Priority options'); return { cfg: cfgOf(x.id), business: pubBiz(x) };
      }
      const x = manage(u, p.id);
      if (!isSuper(u)) { const oc = x.ownerCan || {}; if (b.commission) need(oc.commission === true, 403, 'Commission settings for this business are managed by RAREVO'); }
      if (b.reset) { delete x.cfg; } else x.cfg = cleanCfg(b, x.cfg);
      if (isSuper(u) && b.ownerCan) x.ownerCan = { commission: !!b.ownerCan.commission, approve: b.ownerCan.approve !== false };
      const c = cfgOf(x.id); audit8(u, x.id, b.reset ? 'Reset business configuration to defaults' : 'Changed business configuration' + (b.commission ? ` (commission ${c.commission.rate}% · split ${c.commission.apptShare}/${100 - c.commission.apptShare})` : ''));
      return { cfg: c, business: pubBiz(x) };
    });
    on('PUT', '/businesses/:id/perms', (u, p, b) => {
      const x = manage(u, p.id), P = { role: {}, user: {} };
      for (const role of ['manager', 'staff', 'viewer']) { P.role[role] = {}; const src = (b.role || {})[role] || {}; for (const k of ACT_KEYS) if (src[k] === true || src[k] === false) P.role[role][k] = role === 'viewer' && WRITE_ACT(k) ? false : src[k]; }
      for (const id in (b.user || {})) { if (!bizMember(x.id, id)) continue; const t = userById(id), src = b.user[id] || {}, o = {}; for (const k of ACT_KEYS) if (src[k] === true || src[k] === false) o[k] = t.role === 'viewer' && WRITE_ACT(k) ? false : src[k]; if (Object.keys(o).length) P.user[id] = o; }
      const before = JSON.stringify(x.perms || {}); x.perms = P;
      audit8(u, x.id, 'Changed permissions (roles / individual overrides)', '', { o: before.slice(0, 400), n: JSON.stringify(P).slice(0, 400) });
      return { business: pubBiz(x) };
    });
    // one screen for one employee: action permissions + sheet access + column access (hidden / view / edit)
    on('PUT', '/businesses/:id/employee-access', (u, p, b) => {
      const x = manage(u, p.id), t = userById(b.uid); need(t && t.businessId === x.id && ['manager', 'staff', 'viewer'].includes(t.role), 400, 'Choose a team member of this business');
      const ro = t.role === 'viewer', ch = []; if (b.master !== undefined && setMaster(x, t, b.master)) ch.push('master sheet → ' + b.master);
      if (b.perms && typeof b.perms === 'object') {
        x.perms = x.perms || { role: {}, user: {} }; x.perms.user = x.perms.user || {}; const o = {};
        for (const k of ACT_KEYS) { const v = b.perms[k]; if (v === true || v === false) o[k] = ro && WRITE_ACT(k) ? false : v; }
        if (Object.keys(o).length) x.perms.user[t.id] = o; else delete x.perms.user[t.id]; ch.push('actions');
      }
      for (const sid in (b.sheets || {})) {
        const sh = sheet(sid); if (!sh || sh.businessId !== x.id) continue; const lvl = b.sheets[sid];
        const a = sh.access = { view: (sh.access || {}).view || [], edit: (sh.access || {}).edit || [] };
        a.view = a.view.filter(id => id !== t.id); a.edit = a.edit.filter(id => id !== t.id);
        if (lvl === 'edit' && !ro) a.edit.push(t.id); else if (lvl === 'view' || (lvl === 'edit' && ro)) a.view.push(t.id);
        ch.push('sheet ' + sh.name + ' → ' + (lvl || 'none'));
      }
      for (const sid in (b.cols || {})) {
        const sh = sheet(sid); if (!sh || sh.businessId !== x.id) continue; sh.colPerm = sh.colPerm || {};
        for (const k in b.cols[sid]) {
          if (!(FIELD_KEYS.includes(k) || (k.startsWith('d:') && sh.columns.some(c => c.id === k.slice(2))))) continue;
          let v = b.cols[sid][k]; if (k === 'name' && v === 'hide') v = 'view';
          const cp = sh.colPerm[k] = sh.colPerm[k] || {}; cp.user = cp.user || {};
          if (['hide', 'view', 'edit'].includes(v)) cp.user[t.id] = v; else delete cp.user[t.id];
          if (!Object.keys(cp.user).length) delete cp.user; if (!Object.keys(cp).length) delete sh.colPerm[k];
        }
        sh.updated = now(); ch.push('columns in ' + sh.name);
      }
      audit8(u, x.id, `Changed access for ${t.name}: ${ch.join(', ')}`);
      return { business: pubBiz(x), sheets: db.sheets.filter(s => s.businessId === x.id) };
    });
    // ---------- appointments ----------
    const apptRow = (u, rid) => { const r = row(rid); need(r, 404, 'Lead not found'); need(canSeeRow(u, r), 403, 'You cannot see this lead'); return r; };
    const AP_F = [['at', 'x:Appointment'], ['status', 'x:Appointment status'], ['outcome', 'x:Appointment outcome'], ['by', 'x:Appointment by'], ['type', 'x:Appointment type'], ['location', 'x:Appointment place'], ['notes', 'x:Appointment note']];
    const apSnap = a => AP_F.map(([k]) => k === 'by' ? (a.by ? uname(a.by) : null) : a[k] ?? null), apDiff = (o, a) => { const n = apSnap(a); return AP_F.map(([, l], i) => [l, o[i], n[i]]); };
    on('POST', '/appts', (u, p, b) => {
      const r = apptRow(u, b.rid); needCan(u, r.businessId, 'appt.create'); need(canRow(u, r) || canWork(u, r.businessId), 403, 'This lead is assigned to someone else');
      const at = parseTime(b.at); need(at, 400, 'Choose the appointment date and time');
      let by = u.id; if (b.by && b.by !== u.id) { needCan(u, r.businessId, 'appt.changeBy'); need(memberOf(r.businessId, b.by), 400, 'That person is not part of this business'); by = b.by; }
      const C = cfgOf(r.businessId);
      const a = { id: 'ap' + uid(), bid: r.businessId, sid: r.sheetId, rid: r.id, at, by, status: C.apptStatus.includes(b.status) ? b.status : 'Scheduled', outcome: '', type: C.meetType.includes(b.type) ? b.type : C.meetType[0], location: String(b.location || '').slice(0, 300), notes: String(b.notes || '').slice(0, 2000), createdBy: u.name, createdById: u.id, createdAt: now(), updated: now(), hist: [] };
      hpush(a, u, 'created', { to: at }); db.appts.push(a); log(r, u, `Appointment arranged for ${new Date(at).toLocaleString('en-IN')} by ${uname(by)}`); recTouch(u, r, apDiff(AP_F.map(() => null), a));
      audit8(u, r.businessId, `Appointment created for ${r.name || 'a lead'} (appointed by ${uname(by)})`, r.id); return a;
    });
    on('PUT', '/appts/:id', (u, p, b) => {
      const a = db.appts.find(x => x.id === p.id); need(a, 404, 'Appointment not found'); const r = apptRow(u, a.rid); needCan(u, a.bid, 'appt.edit'); need(canRow(u, r) || canWork(u, a.bid) || a.by === u.id, 403, 'You cannot change this appointment');
      const C = cfgOf(a.bid), ch = [], was = apSnap(a);
      if (b.at !== undefined) { const at = parseTime(b.at); need(at, 400, 'Invalid date'); if (at !== a.at) { hpush(a, u, 'rescheduled', { from: a.at, to: at, reason: String(b.reason || '') }); a.at = at; if (!b.status) a.status = 'Rescheduled'; ch.push('rescheduled'); } }
      if (b.status !== undefined && b.status !== a.status) { need(C.apptStatus.includes(b.status), 400, 'Unknown appointment status'); hpush(a, u, 'status', { from: a.status, to: b.status }); a.status = b.status; ch.push('status ' + b.status); }
      if (b.outcome !== undefined && b.outcome !== a.outcome) { need(!b.outcome || C.apptOutcome.includes(b.outcome), 400, 'Unknown outcome'); hpush(a, u, 'outcome', { from: a.outcome, to: b.outcome }); a.outcome = b.outcome; ch.push('outcome ' + b.outcome); }
      if (b.by !== undefined && b.by !== a.by) { needCan(u, a.bid, 'appt.changeBy'); need(memberOf(a.bid, b.by), 400, 'That person is not part of this business'); need(String(b.reason || '').trim(), 400, 'Give a reason for changing “Appointed by”'); hpush(a, u, 'appointed by changed', { from: uname(a.by), to: uname(b.by), reason: String(b.reason) }); audit8(u, a.bid, `Appointed by changed: ${uname(a.by)} → ${uname(b.by)} — ${b.reason}`, a.rid); a.by = b.by; ch.push('appointed by'); }
      for (const k of ['type', 'location', 'notes']) if (b[k] !== undefined) a[k] = String(b[k]).slice(0, k === 'notes' ? 2000 : 300);
      a.updated = now(); recTouch(u, r, apDiff(was, a)); if (ch.length) { log(r, u, 'Appointment ' + ch.join(', ')); audit8(u, a.bid, `Appointment ${ch.join(', ')} — ${r.name || ''}`, a.rid); }
      return a;
    });
    on('DELETE', '/appts/:id', (u, p) => {
      const a = db.appts.find(x => x.id === p.id); need(a, 404, 'Appointment not found'); const r = apptRow(u, a.rid); needCan(u, a.bid, 'appt.edit'); need(canWork(u, a.bid) || a.by === u.id, 403, 'You cannot delete this appointment');
      db.appts = db.appts.filter(x => x.id !== a.id); recTouch(u, r, [['x:Appointment', a.at, 'Deleted']]); log(r, u, `Appointment on ${new Date(a.at).toLocaleString('en-IN')} deleted`); audit8(u, a.bid, `Appointment deleted — ${r.name || ''}`, a.rid); return { ok: true };
    });
    // ---------- conversions + commission ----------
    function apptFor(rid) { const L = db.appts.filter(a => a.rid === rid && !['Cancelled', 'No show', 'Not started'].includes(a.status)); return L.filter(a => a.status === 'Completed').sort((x, y) => y.at - x.at)[0] || L.sort((x, y) => y.at - x.at)[0] || null; }
    // payment plan of a conversion: deadline, initial payment and the remaining payment (remaining = deal value − initial unless typed)
    function payFields(b, value) {
      const o = {}, t = x => x ? parseTime(x) || null : null, n2 = x => { const v = num(x); return v != null && v >= 0 ? v : null; };
      if ('deadline' in b) o.deadline = t(b.deadline);
      if ('payInit' in b) o.payInit = n2(b.payInit); if ('payInitAt' in b) o.payInitAt = t(b.payInitAt);
      if ('payRem' in b || 'payInit' in b) { const r0 = n2(b.payRem); o.payRem = r0 != null ? r0 : (value != null && o.payInit != null ? Math.max(0, value - o.payInit) : null); }
      if ('payRemAt' in b) o.payRemAt = t(b.payRemAt);
      // monthly charge: amount every month from a start date, for N months (null = no end), and the months received ('2027-01')
      if ('monthly' in b) o.monthly = n2(b.monthly) || null;
      if ('monthlyFrom' in b) o.monthlyFrom = t(b.monthlyFrom);
      if ('monthlyMonths' in b) { const m = num(b.monthlyMonths); o.monthlyMonths = m && m > 0 ? Math.round(m) : null; }
      if ('monthlyPaid' in b) o.monthlyPaid = Array.isArray(b.monthlyPaid) ? [...new Set(b.monthlyPaid.filter(k => /^\d{4}-\d{2}$/.test(String(k))).map(String))].sort() : [];
      if ('monthlyPaid' in b) { o.monthlyPaidAt = {}; o.monthlyPaid.forEach(k => { const x = num((b.monthlyPaidAt || {})[k]); o.monthlyPaidAt[k] = x || now(); }); }
      if ('proj' in b) o.proj = ['Not started', 'In progress', 'On hold', 'Delivered'].includes(b.proj) ? b.proj : 'Not started';
      if ('proj' in b) o.doneAt = o.proj === 'Delivered' ? (t(b.doneAt) || now()) : null;
      else if ('doneAt' in b) o.doneAt = t(b.doneAt);
      if ('proj' in b && o.proj === 'In progress' && !b.startAt) o.startAt = o.startAt || null;
      if ('paidFull' in b) o.paidFull = b.paidFull ? now() : null;
      return o;
    }
    const CV_F = [['value', 'v:Deal value'], ['payInit', 'v:Initial payment'], ['payInitAt', 'x:Initial payment date'], ['payRem', 'v:Remaining payment'], ['payRemAt', 'x:Remaining payment date'], ['paidFull', 'x:Fully paid on'], ['monthly', 'v:Monthly charge'], ['monthlyFrom', 'x:Monthly from'], ['monthlyMonths', 'x:Number of months'], ['monthlyPaid', 'x:Months received'], ['deadline', 'x:Deadline'], ['proj', 'x:Project status'], ['doneAt', 'x:Completed on'], ['by', 'x:Converted by'], ['apptBy', 'x:Appointment by'], ['type', 'x:Deal type'], ['notes', 'x:Deal note']];
    const cvSnap = c => CV_F.map(([k]) => k === 'by' || k === 'apptBy' ? (c[k] ? uname(c[k]) : null) : Array.isArray(c[k]) ? c[k].join(', ') : c[k] ?? null);
    const cvDiff = (a, c) => { const n = cvSnap(c); return CV_F.map(([, l], i) => [l, a[i], n[i]]); };
    on('POST', '/convs', (u, p, b) => {
      const r = apptRow(u, b.rid), x = biz(r.businessId); needCan(u, r.businessId, 'conv.create'); need(canRow(u, r) || canWork(u, r.businessId), 403, 'This lead is assigned to someone else');
      need(!db.convs.some(c => c.rid === r.id && c.status === 'active'), 409, 'This lead is already converted — reverse the existing conversion first');
      const value = num(b.value); need(value != null && value > 0, 400, 'Enter the final deal value');
      let by = b.by || u.id; if (by !== u.id) needCan(u, r.businessId, 'conv.changeBy'); need(by && memberOf(r.businessId, by), 400, 'Choose who converted this client (conversion POC)');
      const ap = b.apptId ? db.appts.find(a => a.id === b.apptId && a.rid === r.id) : apptFor(r.id);
      if (b.apptBy) need(memberOf(r.businessId, b.apptBy), 400, 'The appointment booker is not part of this business');
      const C = cfgOf(r.businessId);
      const c = { id: 'cv' + uid(), bid: r.businessId, sid: r.sheetId, rid: r.id, by, apptBy: b.apptBy ? b.apptBy : ap ? ap.by : '', apptId: ap ? ap.id : '', ...payFields(b, value), at: parseTime(b.at) || now(), value, type: C.convType.includes(b.type) ? b.type : C.convType[0], notes: String(b.notes || '').slice(0, 2000), status: 'active', createdBy: u.name, createdById: u.id, createdAt: now(), hist: [] };
      hpush(c, u, 'converted', { value }); db.convs.push(c);
      const cm = makeComm(x, c, u);
      patchRow(r, { status: 'Won' }, u, { hist: true }); r.price = value;
      if (r.status !== 'Won') { r.status = 'Won'; if (!r.closed) r.closed = c.at; }
      syncBack(r, ['price', 'status', 'closed', 'followUp']); recTouch(u, r, cvDiff(CV_F.map(() => null), c), true); r.updated = now();
      log(r, u, `Converted by ${uname(by)} · deal ${value}${c.apptBy ? ' · appointment by ' + uname(c.apptBy) : ''}`);
      audit8(u, r.businessId, `Conversion: ${r.name || 'lead'} by ${uname(by)}, deal value ${value}, commission ${cm.total} (${cm.status})`, r.id);
      return { conv: maskConv(u, c), comm: maskComm(u, cm), row: r };
    });
    on('PUT', '/convs/:id/plan', (u, p, b) => {
      const c = db.convs.find(x => x.id === p.id); need(c, 404, 'Conversion not found'); const r = apptRow(u, c.rid); need(canRow(u, r) || canWork(u, c.bid), 403, 'This lead is assigned to someone else');
      const was = cvSnap(c), keepDone = c.doneAt; Object.assign(c, payFields(b, c.value)); if (b.proj === 'Delivered' && keepDone && !b.doneAt) c.doneAt = keepDone; if (b.proj && b.proj !== c.projPrev) { (c.projLog = c.projLog || []).push({ at: now(), to: b.proj, by: u.name }); c.projPrev = b.proj; } hpush(c, u, 'payment plan updated', {}); recTouch(u, r, cvDiff(was, c)); return { conv: maskConv(u, c) };
    });
    on('PUT', '/convs/:id', (u, p, b) => {
      const c = db.convs.find(x => x.id === p.id); need(c, 404, 'Conversion not found'); need(c.status === 'active', 400, 'This conversion was reversed'); const r = apptRow(u, c.rid), was = cvSnap(c), wasV = c.value;
      const reason = String(b.reason || '').trim(); need(reason, 400, 'Give a reason for the correction');
      const cm = db.comms.find(x => x.convId === c.id && x.status !== 'Reversed');
      const locked = cm && ['Approved', 'Partially paid', 'Paid'].includes(cm.status);
      if (locked) needCan(u, c.bid, 'comm.approve');
      const ch = [];
      if (b.value !== undefined) { needCan(u, c.bid, 'fin.editDeal'); const v = num(b.value); need(v != null && v > 0, 400, 'Enter a valid deal value'); if (v !== c.value) { hpush(c, u, 'deal value changed', { from: c.value, to: v, reason }); ch.push(`deal value ${c.value} → ${v}`); c.value = v; } }
      if (b.by !== undefined && b.by !== c.by) { needCan(u, c.bid, 'conv.changeBy'); need(memberOf(c.bid, b.by), 400, 'That person is not part of this business'); hpush(c, u, 'converted by changed', { from: uname(c.by), to: uname(b.by), reason }); ch.push(`converted by ${uname(c.by)} → ${uname(b.by)}`); c.by = b.by; }
      if (b.apptBy !== undefined && b.apptBy !== c.apptBy) { needCan(u, c.bid, 'appt.changeBy'); need(!b.apptBy || memberOf(c.bid, b.apptBy), 400, 'That person is not part of this business'); hpush(c, u, 'appointment attribution changed', { from: uname(c.apptBy), to: uname(b.apptBy), reason }); ch.push(`appointment POC ${uname(c.apptBy) || 'none'} → ${uname(b.apptBy) || 'none'}`); c.apptBy = b.apptBy || ''; }
      if (b.notes !== undefined) c.notes = String(b.notes).slice(0, 2000);
      Object.assign(c, payFields(b, b.value !== undefined ? num(b.value) : c.value));
      if (ch.length && cm) {   // recalculate with the ORIGINAL rate snapshot; keep the old figures in history
        const old = { total: cm.total, lines: cm.lines }, calc = commCalc(biz(c.bid), c, { ...cfgOf(c.bid).commission, rate: cm.snapshot.rate, apptShare: cm.snapshot.apptShare, fallback: cm.snapshot.fallback });
        Object.assign(cm, calc); hpush(cm, u, 'recalculated', { from: old.total, to: cm.total, reason, oldLines: old.lines });
        if (locked && paidOf(cm) < cm.total) cm.status = paidOf(cm) > 0 ? 'Partially paid' : 'Approved';
      }
      // the lead's own deal value follows the correction, so the sheet and the reports show the same amount
      if (c.value !== wasV && r.price === wasV) { r.price = c.value; syncBack(r, ['price']); }
      recTouch(u, r, cvDiff(was, c)); if (ch.length) log(r, u, 'Deal corrected: ' + ch.filter(x => !x.startsWith('deal value')).concat(c.value !== wasV ? ['deal value'] : []).join(', '));
      if (ch.length) audit8(u, c.bid, 'Conversion corrected: ' + ch.join('; ') + ' — ' + reason, c.rid);
      return { conv: maskConv(u, c), comm: cm ? maskComm(u, cm) : null };
    });
    on('POST', '/convs/:id/reverse', (u, p, b) => {
      const c = db.convs.find(x => x.id === p.id); need(c, 404, 'Conversion not found'); need(c.status === 'active', 400, 'Already reversed'); apptRow(u, c.rid); needCan(u, c.bid, 'conv.reverse');
      const reason = String(b.reason || '').trim(); need(reason, 400, 'Give a reason for the reversal');
      c.status = 'reversed'; c.reversedAt = now(); hpush(c, u, 'reversed', { reason });
      db.comms.filter(x => x.convId === c.id && x.status !== 'Reversed').forEach(cm => { hpush(cm, u, 'reversed', { reason, from: cm.status }); cm.status = 'Reversed'; });
      const r = row(c.rid); if (r) { log(r, u, 'Conversion reversed: ' + reason); recTouch(u, r, [['x:Conversion', 'Converted', 'Reversed: ' + reason]]); }
      audit8(u, c.bid, 'Conversion reversed — ' + reason, c.rid); return { conv: maskConv(u, c) };
    });
    const commOf = (u, id) => { const cm = db.comms.find(x => x.id === id); need(cm, 404, 'Commission not found'); need(canSeeBiz(u, cm.bid), 403, 'Not allowed'); return cm; };
    // delete commission entries (business admin or RAREVO admin only). They move to "Deleted commissions" and stay there until
    // they are restored or deleted forever. The lead, the conversion and the client's payments are never touched.
    const cmTrash = () => (db.commTrash = db.commTrash || []);
    on('POST', '/comms/delete', (u, p, b) => {
      const ids = Array.isArray(b.ids) ? b.ids.map(String).slice(0, 500) : [], list = db.comms.filter(x => ids.includes(x.id)); need(list.length, 400, 'Choose the commission to delete');
      list.forEach(cm => need(canManage(u, cm.bid), 403, 'Only the business admin can delete commission'));
      const gone = new Set(list.map(x => x.id));
      list.forEach(cm => { const r = row(cm.rid); cmTrash().unshift({ id: uid(), bid: cm.bid, at: now(), by: u.name, name: (r && (r.name || r.phone)) || '', comm: clone(cm) }); recTouch(u, r, [['c:Commission', cm.status + ' · ' + cm.total, 'Deleted']]); audit8(u, cm.bid, `Commission deleted: ${(r && r.name) || 'lead'} · ${cm.total} (${cm.status})`, cm.rid); });
      db.comms = db.comms.filter(x => !gone.has(x.id)); return { ok: true, deleted: [...gone] };
    });
    on('GET', '/businesses/:id/commtrash', (u, p) => { manage(u, p.id); return { items: cmTrash().filter(t => t.bid === p.id) }; });
    const cmPick = (u, b) => { const ids = new Set(Array.isArray(b.ids) ? b.ids : []), L = cmTrash().filter(t => ids.has(t.id)); need(L.length, 400, 'Choose the commission first'); L.forEach(t => manage(u, t.bid)); return L; };
    on('POST', '/commtrash/restore', (u, p, b) => {
      const L = cmPick(u, b), out = [];
      for (const t of L) { const cm = t.comm; need(!db.comms.some(x => x.id === cm.id || (x.convId === cm.convId && x.status !== 'Reversed' && cm.status !== 'Reversed')), 409, `${t.name || 'This lead'} already has a commission`); }
      for (const t of L) { const cm = t.comm, cv = db.convs.find(c => c.id === cm.convId); hpush(cm, u, 'restored', {});
        if (cm.status !== 'Reversed' && cv && cv.status === 'reversed') { hpush(cm, u, 'reversed', { reason: 'the conversion was reversed', from: cm.status }); cm.status = 'Reversed'; }
        db.comms.push(cm); out.push(maskComm(u, cm)); recTouch(u, row(cm.rid), [['c:Commission', 'Deleted', cm.status + ' · ' + cm.total]]); audit8(u, cm.bid, `Commission restored: ${t.name} · ${cm.total}`, cm.rid); }
      const s = new Set(L.map(t => t.id)); db.commTrash = cmTrash().filter(t => !s.has(t.id)); return { ok: true, comms: out };
    });
    on('POST', '/commtrash/purge', (u, p, b) => { const L = cmPick(u, b), s = new Set(L.map(t => t.id)); L.forEach(t => audit8(u, t.bid, `Commission deleted forever: ${t.name} · ${t.comm.total}`, t.comm.rid)); db.commTrash = cmTrash().filter(t => !s.has(t.id)); return { ok: true, n: L.length }; });
    on('POST', '/comms/:id/approve', (u, p) => { const cm = commOf(u, p.id); needCan(u, cm.bid, 'comm.approve'); need(['Draft', 'Pending approval', 'Rejected'].includes(cm.status), 400, 'Only pending commission can be approved'); hpush(cm, u, 'approved', { from: cm.status }); recTouch(u, row(cm.rid), [['c:Commission', cm.status, 'Approved']]); cm.status = 'Approved'; cm.approvedAt = now(); cm.approvedBy = u.name; audit8(u, cm.bid, `Commission approved (${cm.total})`, cm.rid); return maskComm(u, cm); });
    on('POST', '/comms/:id/reject', (u, p, b) => { const cm = commOf(u, p.id); needCan(u, cm.bid, 'comm.approve'); need(['Draft', 'Pending approval', 'Approved'].includes(cm.status) && !paidOf(cm), 400, 'Paid or reversed commission cannot be rejected'); const reason = String(b.reason || '').trim(); need(reason, 400, 'Give a reason'); hpush(cm, u, 'rejected', { from: cm.status, reason }); recTouch(u, row(cm.rid), [['c:Commission', '', 'Rejected: ' + reason]]); cm.status = 'Rejected'; audit8(u, cm.bid, `Commission rejected — ${reason}`, cm.rid); return maskComm(u, cm); });
    on('POST', '/comms/:id/pay', (u, p, b) => {
      const cm = commOf(u, p.id); needCan(u, cm.bid, 'comm.pay'); need(['Approved', 'Partially paid'].includes(cm.status), 400, 'Approve the commission before recording payments');
      const amt = num(b.amount), due = r2(cm.total - paidOf(cm)); need(amt != null && amt > 0, 400, 'Enter the amount paid'); need(amt <= due + 0.001, 400, `Only ${due} is still due`);
      const pay = { id: 'py' + uid(), amount: r2(amt), at: parseTime(b.at) || now(), ref: String(b.ref || '').slice(0, 120), uid: String(b.uid || ''), by: u.name, recordedAt: now() };
      cm.payments.push(pay); cm.status = paidOf(cm) >= cm.total - 0.001 ? 'Paid' : 'Partially paid'; hpush(cm, u, 'payment', { amount: pay.amount, ref: pay.ref }); recTouch(u, row(cm.rid), [['c:Commission paid', null, pay.amount]]);
      audit8(u, cm.bid, `Commission payment recorded: ${pay.amount}${pay.ref ? ' (ref ' + pay.ref + ')' : ''} — now ${cm.status}`, cm.rid); return maskComm(u, cm);
    });
    // ---------- follow-ups ----------
    const fuOf = (u, id) => { const f = db.fus.find(x => x.id === id); need(f, 404, 'Follow-up not found'); const r = apptRow(u, f.rid); return [f, r]; };
    on('POST', '/fus', (u, p, b) => { const r = apptRow(u, b.rid); needCan(u, r.businessId, 'fu.edit'); need(canRow(u, r), 403, 'You cannot change this lead'); const at = parseTime(b.at); need(at, 400, 'Choose the date and time'); patchRow(r, { followUp: at }, u); const f = db.fus.find(x => x.rid === r.id && x.status === 'pending'); if (f) { if (b.type) f.type = String(b.type).slice(0, 60); if (b.notes) { recTouch(u, r, [['x:Follow-up note', f.notes, String(b.notes).slice(0, 1000)]], true); f.notes = String(b.notes).slice(0, 1000); } } audit8(u, r.businessId, 'Follow-up scheduled — ' + (r.name || ''), r.id); return { fu: f, row: r }; });
    on('PUT', '/fus/:id', (u, p, b) => { const [f, r] = fuOf(u, p.id); needCan(u, f.bid, 'fu.edit'); need(f.status === 'pending', 400, 'Only pending follow-ups can be changed'); if (b.at !== undefined) { const at = parseTime(b.at); need(at, 400, 'Invalid date'); patchRow(r, { followUp: at }, u); } if (b.type !== undefined) f.type = String(b.type).slice(0, 60); if (b.notes !== undefined) { const o = f.notes; f.notes = String(b.notes).slice(0, 1000); hpush(f, u, 'note'); recTouch(u, r, [['x:Follow-up note', o, f.notes]]); } f.updated = now(); return { fu: f, row: r }; });
    // ---------- daily work: what each person did per day (counted as it happens), pending work, end-of-day snapshot ----------
    // days follow India time (IST); a day record is never recalculated once the day is over
    const dayKey = t => new Date(t + 330 * 60000).toISOString().slice(0, 10);
    const dayStart = d => Date.parse(d + 'T00:00:00+05:30');
    const workCfg = x => { const w = (x && x.work) || {}; return { newH: w.newH > 0 ? +w.newH : 1, idleH: w.idleH > 0 ? +w.idleH : 2, targetAll: w.targetAll >= 0 ? +w.targetAll : 30, fuTarget: w.fuTarget >= 0 ? +w.fuTarget : 0 }; };
    // a lead nobody has worked on yet: status still New and no person has updated it since it came in
    const untouched = r => !r.touch && (!r.status || r.status === 'New') && !hasComment(r, sheet(r.sheetId));
    const workable = r => !['Won', 'Lost', 'Junk', 'Repeated'].includes(r.status);   // still a lead to work on
    function pendOf(rows, cfg, at) {
      const open = rows.filter(workable), un = rows.filter(untouched), eod = dayStart(dayKey(at)) + 864e5;
      return { open: open.length, untouched: un.length, late: un.filter(r => at - ((r.asg && r.asg.at) || r.added || at) > cfg.newH * 3600e3).length,
        overdue: rows.filter(r => r.followUp && !r.fuDone && r.followUp < at).length, dueToday: rows.filter(r => r.followUp && !r.fuDone && r.followUp >= at && r.followUp < eod).length };
    }
    const workMembers = bid => db.users.filter(t => t.businessId === bid && ['owner', 'manager', 'staff'].includes(t.role) && !t.disabled);
    function snapDay(bid, d) {
      const x = biz(bid); if (!x) return; db.work = db.work || {}; const B = db.work[bid] = db.work[bid] || {}, D = B[d] = B[d] || {}; if (D._snap) return;
      const cfg = workCfg(x), at = dayStart(d) + 864e5 - 1, rows = db.rows.filter(r => r.businessId === bid), per = {};
      for (const t of workMembers(bid)) per[t.id] = pendOf(rows.filter(r => r.owner === t.id), cfg, at);
      D._snap = { at: now(), per, unassigned: rows.filter(r => !r.owner && workable(r)).length };
    }
    // first activity of a new day closes the day before: its pending work is saved and never changes again
    function rollover() { const today = dayKey(now()); if (db.workDay && db.workDay !== today) { for (const x of db.businesses) { try { snapDay(x.id, db.workDay); } catch (e) {} } for (const bid in db.work || {}) { const ks = Object.keys(db.work[bid]).sort(); while (ks.length > 400) delete db.work[bid][ks.shift()]; } } db.workDay = today; }
    function workRec(bid, id, t) { db.work = db.work || {}; const B = db.work[bid] = db.work[bid] || {}, D = B[dayKey(t)] = B[dayKey(t)] || {}; return D[id] = D[id] || { first: t, last: t, upd: 0, leads: [], contacted: 0, fuDone: 0, won: 0, lost: 0, notes: 0 }; }
    function workHit(u, r, p, st0) {
      if (!u || u.id === 'system' || !r || !r.businessId || !biz(r.businessId)) return; rollover();
      const t = now(), w = workRec(r.businessId, u.id, t); w.last = t; w.upd++; if (!w.leads.includes(r.id) && w.leads.length < 3000) w.leads.push(r.id);
      if (!r.touch && (!r.owner || r.owner === u.id) && !(Object.keys(p || {}).length === 1 && p.owner !== undefined)) { r.touch = { at: t, by: u.id }; w.contacted++; (w.cIds = w.cIds || []).push(r.id); }
      if (p && p.fuDone) { w.fuDone++; (w.fIds = w.fIds || []).push(r.id); } if (p && p.note) w.notes++;
      if (r.status !== st0) { if (r.status === 'Won') { w.won++; (w.wIds = w.wIds || []).push(r.id); } else if (r.status === 'Lost') { w.lost++; (w.lIds = w.lIds || []).push(r.id); } }
    }
    on('GET', '/businesses/:id/work', (u, p, b, q) => {
      see(u, p.id); rollover(); const x = biz(p.id), cfg = workCfg(x), td = dayKey(now());
      let d = String((q && q.get('date')) || td); if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d > td) d = td;
      const all = canManage(u, p.id) || can(u, p.id, 'perf.viewAll'), W = ((db.work || {})[p.id] || {})[d] || {}, today = d === td, ds = dayStart(d), de = ds + 864e5;
      const rows = db.rows.filter(r => r.businessId === p.id);
      const people = workMembers(p.id).filter(t => all || t.id === u.id).map(t => { const w = W[t.id] || {}, mine = rows.filter(r => r.owner === t.id);
        return { id: t.id, name: t.name, role: t.role, first: w.first || null, last: w.last || null, upd: w.upd || 0, worked: (w.leads || []).length, contacted: w.contacted || 0, fuDone: w.fuDone || 0, won: w.won || 0, lost: w.lost || 0, notes: w.notes || 0,
          assigned: mine.filter(r => { const a = (r.asg && r.asg.at) || r.added || 0; return a >= ds && a < de; }).length,
          ids: { assigned: mine.filter(r => { const a = (r.asg && r.asg.at) || r.added || 0; return a >= ds && a < de; }).map(r => r.id), worked: (w.leads || []).slice(0, 3000),
            contacted: [...new Set([...(w.cIds || []), ...rows.filter(r => r.touch && r.touch.by === t.id && r.touch.at >= ds && r.touch.at < de).map(r => r.id)])], fuDone: [...new Set([...(w.fIds || []), ...rows.filter(r => r.fuDone >= ds && r.fuDone < de && r.fuDoneBy === t.name).map(r => r.id)])],
            won: w.won ? [...new Set([...(w.wIds || []), ...rows.filter(r => r.status === 'Won' && r.closed >= ds && r.closed < de && (r.owner === t.id || r.eBy === t.name)).map(r => r.id)])] : [], lost: w.lost ? [...new Set([...(w.lIds || []), ...rows.filter(r => r.status === 'Lost' && r.closed >= ds && r.closed < de && (r.owner === t.id || r.eBy === t.name)).map(r => r.id)])] : [] },
          pend: today ? pendOf(mine, cfg, now()) : (W._snap && W._snap.per[t.id]) || null };
      });
      return { date: d, today, all, cfg, people, unassigned: today ? rows.filter(r => !r.owner && workable(r)).length : (W._snap ? W._snap.unassigned : null), snap: !!W._snap,
        days: Object.keys((db.work || {})[p.id] || {}).sort().slice(-60) };
    });
    on('POST', '/fus/:id/complete', (u, p, b) => { const [f, r] = fuOf(u, p.id); needCan(u, f.bid, 'fu.edit'); need(f.status === 'pending', 400, 'Already closed'); if (b.notes) f.notes = (f.notes ? f.notes + ' · ' : '') + String(b.notes).slice(0, 1000); f.status = 'done'; f.doneAt = now(); f.doneBy = u.name; f.updated = now(); hpush(f, u, 'completed'); r.fuDone = now(); r.fuDoneBy = u.name; recTouch(u, r, [['fuDone', null, r.fuDone], ['followUp', r.followUp, null], ['x:Follow-up note', null, String(b.notes || '').slice(0, 1000)]], true); r.followUp = null; syncBack(r, ['followUp']); r.updated = now(); log(r, u, 'Follow-up completed'); try { workHit(u, r, { fuDone: 1 }, r.status); } catch (e) {} audit8(u, f.bid, 'Follow-up completed — ' + (r.name || ''), r.id); if (b.next) { const at = parseTime(b.next); if (at) { patchRow(r, { followUp: at }, u); delete r.fuDone; } } return { fu: f, row: r }; });
    on('POST', '/fus/:id/cancel', (u, p, b) => { const [f, r] = fuOf(u, p.id); needCan(u, f.bid, 'fu.delete'); need(f.status === 'pending', 400, 'Already closed'); recTouch(u, r, [['followUp', r.followUp, null]]); r.followUp = null; syncBack(r, ['followUp']); r.updated = now(); f.status = 'cancelled'; f.updated = now(); hpush(f, u, 'cancelled', { reason: String(b.reason || '') }); log(r, u, 'Follow-up cancelled'); return { fu: f, row: r }; });
    on('GET', '/businesses/:id/fus', (u, p, b, q) => { see(u, p.id); const st = (q && q.get('status')) || ''; return { fus: db.fus.filter(f => f.bid === p.id && (!st || f.status === st) && canSeeRow(u, row(f.rid) || {})).slice(-2000) }; });
    // ---------- saved views ----------
    on('PUT', '/businesses/:id/views', (u, p, b) => {
      const x = see(u, p.id); const mine = (Array.isArray(b.views) ? b.views : []).slice(0, 60).map(v => ({ id: String(v.id || 'vw' + uid()).slice(0, 40), name: String(v.name || 'View').trim().slice(0, 60) || 'View', f: v.f && typeof v.f === 'object' ? JSON.parse(JSON.stringify(v.f)) : {}, roles: (v.roles || []).filter(r => ['manager', 'staff', 'viewer'].includes(r)), owner: u.id, ownerName: u.name }));
      if (!canWork(u, x.id)) mine.forEach(v => { v.roles = []; });   // only admins / managers share views
      x.views = (x.views || []).filter(v => v.owner !== u.id).concat(mine); return { views: x.views };
    });
    // ---------- performance + finance (computed on the server from structured records) ----------
    function perfOf(u, bid, from, to) {
      const inR = t => t && t >= from && t <= to, all = can(u, bid, 'perf.viewAll'), own = can(u, bid, 'perf.viewOwn'); need(all || own, 403, 'You cannot see performance');
      const rows = db.rows.filter(r => r.businessId === bid), owners = new Set(rows.map(r => r.owner).filter(Boolean)), people = db.users.filter(x => (x.businessId === bid && ['manager', 'staff'].includes(x.role)) || owners.has(x.id) || db.appts.some(a => a.bid === bid && a.by === x.id) || db.convs.some(c => c.bid === bid && c.by === x.id)).filter(x => all || x.id === u.id);
      const appts = db.appts.filter(a => a.bid === bid && inR(a.at)), convs = db.convs.filter(c => c.bid === bid && c.status === 'active' && inR(c.at)), comms = db.comms.filter(c => c.bid === bid && c.status !== 'Reversed' && c.status !== 'Rejected' && convs.some(v => v.id === c.convId));
      const fus = db.fus.filter(f => f.bid === bid && f.at <= Math.min(to, now()) && f.at >= from && f.status !== 'cancelled');
      const seeAllMoney = can(u, bid, 'comm.viewAll'), seeOwnMoney = can(u, bid, 'comm.viewOwn'), seeDeal = can(u, bid, 'fin.viewDeal');
      const out = people.map(x => {
        const mine = rows.filter(r => r.owner === x.id), ap = appts.filter(a => a.by === x.id), done = ap.filter(a => a.status === 'Completed').length, canc = ap.filter(a => a.status === 'Cancelled').length, ns = ap.filter(a => a.status === 'No show').length;
        const fromAppts = convs.filter(c => c.apptBy === x.id).length, cv = convs.filter(c => c.by === x.id), lost = mine.filter(r => r.status === 'Lost' && inR(r.closed)).length;
        const myF = fus.filter(f => f.owner === x.id), fDone = myF.filter(f => f.status === 'done').length;
        const money = seeAllMoney || (seeOwnMoney && x.id === u.id);
        const earned = (role) => r2(comms.reduce((s, c) => s + c.lines.filter(l => l.uid === x.id && (role === 'any' || l.role === role)).reduce((a, l) => a + l.amount, 0), 0));
        return { uid: x.id, name: x.name, role: x.role, assigned: mine.length, contacted: mine.filter(r => !untouched(r)).length, active: mine.filter(workable).length, convAssigned: convs.filter(c => (row(c.rid) || {}).owner === x.id).length,
          appts: ap.length, apptDone: done, apptCancelled: canc, apptNoShow: ns, attendance: done + canc + ns ? [done, done + canc + ns] : null, convFromAppts: fromAppts, apptToConv: done ? [convs.filter(c => c.apptBy === x.id && db.appts.some(a => a.id === c.apptId && a.status === 'Completed')).length, done] : null,
          converted: cv.length, convRate: cv.length + lost ? [cv.length, cv.length + lost] : null, dealValue: seeDeal || x.id === u.id ? r2(cv.reduce((s, c) => s + c.value, 0)) : null,
          fuDue: myF.length, fuDone: fDone, fuRate: myF.length ? [fDone, myF.length] : null,
          commAppt: money ? earned('appointment') : null, commConv: money ? earned('conversion') : null, commBoth: money ? earned('both') : null, commTotal: money ? earned('any') : null };
      });
      return out;
    }
    // who is looking at a sheet right now (kept in memory only, never saved): the page calls this every ~25s
    const PRES = new Map();
    on('GET', '/presence', (u, p, b, q) => {
      const where = String((q && q.get('where')) || '').slice(0, 80), t = now();
      { const wb = where.split(':')[0]; if (wb && wb !== 'x' && !canSeeBiz(u, wb)) return { rev: db.rev || 0, here: [] }; }   // only inside the own business
      const g = k => String((q && q.get(k)) || '').slice(0, 90), rr = g('rid') && row(g('rid')), cell = rr && canSeeRow(u, rr) ? { rid: rr.id, k: g('k'), ed: g('ed') === '1' } : null;
      // an admin looking at the CRM as somebody else (as=1) is not that person
      if (where && g('as') !== '1') PRES.set(u.id, { where, at: t, name: u.name, role: u.role, bid: u.businessId || '', cell });
      for (const [k, v] of PRES) if (t - v.at > 70000) PRES.delete(k);
      const bid = where.split(':')[0];
      // the cell somebody is in is told only to people who may see that lead; the last change only to admins and managers
      const boss = bid && biz(bid) && canWork(u, bid), last = id => { const H = db.hist || []; for (let i = H.length - 1, n = 0; i >= 0 && n < 6000; i--, n++) if (H[i].uid === id && H[i].bid === bid && H[i].rid && row(H[i].rid)) return { rid: H[i].rid, k: H[i].k, at: H[i].at }; return null; };
      return { rev: db.rev || 0, here: [...PRES.entries()].filter(([k, v]) => k !== u.id && v.where.split(':')[0] === bid).map(([k, v]) => { const c = v.cell && row(v.cell.rid); return { id: k, name: v.name, role: v.role, where: v.where, at: v.at, cell: c && canSeeRow(u, c) ? v.cell : null, last: boss ? last(k) : null }; }) };
    });
    on('GET', '/businesses/:id/perf', (u, p, b, q) => { see(u, p.id); const from = +(q && q.get('from')) || 0, to = +(q && q.get('to')) || now(); return { people: perfOf(u, p.id, from, to), from, to }; });
    on('GET', '/businesses/:id/finance', (u, p, b, q) => {
      see(u, p.id); const bid = p.id, from = +(q && q.get('from')) || 0, to = +(q && q.get('to')) || now(), inR = t => t && t >= from && t <= to;
      const viewDeal = can(u, bid, 'fin.viewDeal'), viewAll = can(u, bid, 'comm.viewAll'), viewBudget = can(u, bid, 'fin.viewBudget'); need(viewDeal || viewAll || viewBudget, 403, 'You cannot see financial figures');
      const rows = db.rows.filter(r => r.businessId === bid && canSeeRow(u, r)), rid = new Set(rows.map(r => r.id)), convs = db.convs.filter(c => c.bid === bid && c.status === 'active' && inR(c.at) && rid.has(c.rid)), ids = new Set(convs.map(c => c.id));
      const comms = db.comms.filter(c => c.bid === bid && ids.has(c.convId)), appts = db.appts.filter(a => a.bid === bid && inR(a.at) && rid.has(a.rid)), sum2 = (L, f) => r2(L.reduce((s, x) => s + (+f(x) || 0), 0));
      const live = comms.filter(c => !['Rejected', 'Reversed'].includes(c.status));
      return {
        from, to, budget: viewBudget ? sum2(rows.filter(r => inR(r.added)), r => r.budget) : null, leads: rows.filter(r => inR(r.added)).length,
        appts: { total: appts.length, done: appts.filter(a => a.status === 'Completed').length, cancelled: appts.filter(a => a.status === 'Cancelled').length, noShow: appts.filter(a => a.status === 'No show').length },
        conversions: convs.length, lost: rows.filter(r => r.status === 'Lost' && inR(r.closed)).length, deal: viewDeal ? sum2(convs, c => c.value) : null,
        comm: viewAll ? { total: sum2(live, c => c.total), appt: sum2(live, c => c.lines.filter(l => l.role === 'appointment').reduce((s, l) => s + l.amount, 0)), conv: sum2(live, c => c.lines.filter(l => l.role !== 'appointment').reduce((s, l) => s + l.amount, 0)),
          pending: sum2(live.filter(c => ['Draft', 'Pending approval'].includes(c.status)), c => c.total), approved: sum2(live.filter(c => c.status === 'Approved'), c => c.total), partial: sum2(live.filter(c => c.status === 'Partially paid'), c => c.total), paid: sum2(live, paidOf), outstanding: sum2(live.filter(c => ['Approved', 'Partially paid'].includes(c.status)), c => c.total - paidOf(c)), rejected: sum2(comms.filter(c => c.status === 'Rejected'), c => c.total), reversed: sum2(comms.filter(c => c.status === 'Reversed'), c => c.total) } : null
      };
    });
    // ---------- one-time, repeatable migration: follow-up records for existing next follow-ups ----------
    (function migrate8() {
      const has = new Set(db.fus.filter(f => f.status === 'pending').map(f => f.rid));
      for (const r of db.rows) if (r.followUp && !r.fuDone && !has.has(r.id)) db.fus.push({ id: 'fu' + uid(), bid: r.businessId, sid: r.sheetId, rid: r.id, owner: r.owner || '', by: 'Migration', byId: '', at: r.followUp, type: 'General follow-up', status: 'pending', notes: '', createdAt: now(), updated: now(), hist: [{ at: now(), by: 'System', action: 'created from the existing next follow-up' }] });
      // a follow-up record left open although the lead has no follow-up any more (its status was closed): it must not count as due
      const byId = new Map(db.rows.map(r => [r.id, r]));
      for (const f of db.fus) if (f.status === 'pending') { const r = byId.get(f.rid); if (r && (!r.followUp || r.fuDone)) { f.status = r.fuDone ? 'done' : 'cancelled'; f.updated = now(); hpush(f, null, 'closed: the lead has no open follow-up'); } }
      db.ver = Math.max(db.ver || 0, 8);
    })();

    // activity log + backup
    on('GET', '/audit', (u, p, b, q) => {
      const bid = (q && q.get('bid')) || ''; if (bid) manage(u, bid); else superPerm(u, 'audit');
      return { items: (db.audit || []).filter(a => !bid || a.bid === bid).slice(0, 1500) };
    });
    on('GET', '/backup', u => { superPerm(u, 'backup'); const o = clone(db); delete o.sessions; delete o.snaps; o.backupAt = now(); return o; });
    // the backup files on the server: list, what is inside one, delete (main system admin only; the newest ones are protected)
    const bkOpt = u => { superOnly(u); need(opt.backups, 400, 'Backup files are shown when the CRM runs on your server'); return opt.backups; };
    on('GET', '/backup/files', async u => bkOpt(u).list());
    on('GET', '/backup/files/info', async (u, p, b, q) => bkOpt(u).info(String((q && q.get('f')) || '')));
    on('POST', '/backup/files/delete', async (u, p, b) => { const o = bkOpt(u), names = Array.isArray(b.files) ? b.files.map(String).slice(0, 500) : []; need(names.length, 400, 'Choose the files first'); const r = await o.del(names); audit8(u, '', `Backup files deleted (${r.deleted.length}): ${r.deleted.join(', ')}`); return r; });
    on('POST', '/restore', (u, p, b) => {
      superOnly(u); const d = b.data; need(d && Array.isArray(d.users) && Array.isArray(d.businesses) && Array.isArray(d.rows), 400, 'This is not a RAREVO CRM backup file');
      need(d.users.some(x => x.role === 'super'), 400, 'The backup has no system admin login');
      const keepSessions = db.sessions; for (const k of Object.keys(db)) if (k !== 'sessions') delete db[k];
      Object.assign(db, clone(d)); db.sessions = keepSessions; delete db.backupAt;
      ['users', 'businesses', 'sheets', 'rows', 'spend', 'emails', 'appts', 'convs', 'comms', 'fus'].forEach(k => { if (!Array.isArray(db[k])) db[k] = []; });
      return { ok: true, businesses: db.businesses.length, rows: db.rows.length };
    });
    on('POST', '/rows/batch', (u, p, b) => {
      const ids = new Set(b.ids || []); const list = db.rows.filter(r => ids.has(r.id) && canRow(u, r));
      need(!isViewer(u), 403, 'Viewers can only view'); need(!ids.size || list.length, 403, 'You cannot change these rows');
      if (b.action === 'assign') list.forEach(r => need(can(u, r.businessId, 'lead.assign'), 403, 'You do not have permission to assign leads'));
      // follow-up only changes (done / snooze / reschedule / remove) need the follow-up right, not bulk-edit
      const fuOnly = b.action === 'update' && b.patch && Object.keys(b.patch).length && Object.keys(b.patch).every(k => ['followUp', 'fuDone'].includes(k));
      if (fuOnly) list.forEach(r => need(can(u, r.businessId, 'fu.edit'), 403, 'You do not have permission to change follow-ups'));
      else {
      if (b.action !== 'delete' && b.action !== 'assign' && list.length > 1) list.forEach(r => need(can(u, r.businessId, 'lead.bulk'), 403, 'You do not have permission for bulk updates'));
      if (b.action !== 'delete') list.forEach(r => need(can(u, r.businessId, 'lead.edit'), 403, 'You do not have permission to edit leads'));
      }
      if (b.action === 'delete') list.forEach(r => need(canDel(u, r), 403, 'You do not have permission to delete rows'));
      if (b.action === 'delete') { trashRows(list, u); return { ok: true, deleted: list.length }; }
      deniedCount = 0; list.forEach(r => patchRow(r, b.patch || {}, u)); const m = new Map(); return { rows: list.map(r => { if (!m.has(r.sheetId)) m.set(r.sheetId, colMask(u, sheet(r.sheetId)).hide); return maskRow(r, m.get(r.sheetId)); }), denied: deniedCount };
    });

    /* ---------- public intake: website collector + forms (no login) ---------- */
    const WEB_USER = { id: 'system', name: 'Website', role: 'super', businessId: '' };
    function mapIncoming(sh, fields) {
      const o = { data: {} }, extra = {};
      for (const [k0, val] of Object.entries(fields || {})) {
        const k = String(k0).trim().slice(0, 80), v = (Array.isArray(val) ? val.join(', ') : String(val ?? '')).trim().slice(0, 5000);
        if (!k || !v) continue;
        const kl = k.toLowerCase().replace(/[_\-\[\]]+/g, ' ').replace(/\s+/g, ' ').trim();
        if (/pass(word)?|token|nonce|captcha|honeypot|^_|card ?num|cvv|g recaptcha/.test(kl)) continue;
        if (!o.name && /^(name|full ?name|your name|your full name|contact name|customer name|client name|first name|fname|billing first name)$/.test(kl)) { o.name = v; continue; }
        if (/^(last name|surname|lname|billing last name)$/.test(kl)) { o.last = v; continue; }
        if (!o.email && /e ?mail/.test(kl)) { o.email = v; continue; }
        if (!o.phone && /phone|mobile|whats ?app|contact (no|number)|^tel|cell/.test(kl)) { o.phone = v; continue; }
        if (/^(message|your message|comments?|enquiry|inquiry|requirement|requirements|notes?|query|details)$/.test(kl)) { o.notes = (o.notes ? o.notes + ' · ' : '') + v; continue; }
        extra[k] = v;
      }
      if (o.last) { o.name = ((o.name || '') + ' ' + o.last).trim(); delete o.last; }
      const map = addColumns(sh, Object.keys(extra).slice(0, 30));
      for (const k in extra) if (map[k]) o.data[map[k]] = extra[k];
      return o;
    }
    function dupeConf(b) { const d = b.dupe || {}; return { match: Array.isArray(d.match) && d.match.length ? d.match : ['phone', 'email', 'ref'], mode: ['update', 'new', 'skip'].includes(d.mode) ? d.mode : 'update', scope: d.scope === 'sheet' ? 'sheet' : 'business' }; }
    function findDupe(b, sh, o) {
      const dm = dupeConf(b), d = digits(o.phone), em = String(o.email || '').toLowerCase().trim();
      return db.rows.find(r => r.businessId === b.id && (dm.scope !== 'sheet' || r.sheetId === sh.id) && ((dm.match.includes('ref') && o.ref && r.ref === o.ref) || (dm.match.includes('email') && em && String(r.email || '').toLowerCase().trim() === em) || (dm.match.includes('phone') && d && digits(r.phone) === d)));
    }
    on('PUT', '/businesses/:id/dupe', (u, p, b) => { const x = manage(u, p.id); x.dupe = { match: (b.match || []).filter(k => ['phone', 'email', 'ref'].includes(k)), mode: b.mode, scope: b.scope }; x.dupe = dupeConf(x); return pubBiz(x); });
    on('GET', '/businesses/:id/duplicates', (u, p) => {
      const x = manage(u, p.id), groups = new Map();
      db.rows.filter(r => r.businessId === x.id).forEach(r => { const keys = [digits(r.phone) && 'p' + digits(r.phone), r.email && 'e' + String(r.email).toLowerCase().trim()].filter(Boolean); for (const k of keys) { if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r.id); } });
      const seen = new Set(), out = [];
      for (const [k, ids] of groups) { if (ids.length < 2) continue; const key = [...ids].sort().join(','); if (seen.has(key)) continue; seen.add(key); out.push({ key: k.slice(1), by: k[0] === 'p' ? 'phone' : 'email', ids }); }
      return { groups: out.slice(0, 500) };
    });
    on('POST', '/businesses/:id/merge', (u, p, b) => {
      const x = manage(u, p.id), keep = row(b.keep); need(keep && keep.businessId === x.id, 404, 'Record not found');
      const others = (b.ids || []).map(row).filter(r => r && r.id !== keep.id && r.businessId === x.id);
      for (const o of others) {
        for (const k of ['name', 'phone', 'email', 'owner']) if (!keep[k] && o[k]) keep[k] = o[k];
        if (o.notes && !String(keep.notes || '').includes(o.notes)) keep.notes = keep.notes ? keep.notes + ' · ' + o.notes : o.notes;
        for (const c in o.data || {}) if (keep.data[c] == null || keep.data[c] === '') keep.data[c] = o.data[c];
        if (o.followUp && (!keep.followUp || o.followUp < keep.followUp)) keep.followUp = o.followUp;
        keep.added = Math.min(keep.added || now(), o.added || now());
        keep.log = [...(keep.log || []), ...(o.log || []).map(l => ({ ...l, text: '[merged from ' + ((sheet(o.sheetId) || {}).name || 'sheet') + '] ' + l.text }))].sort((a, c) => c.t - a.t).slice(0, 120);
      }
      log(keep, u, `Merged ${others.length} duplicate record${others.length === 1 ? '' : 's'}`);
      trashRows(others, u); keep.updated = now();
      return { row: keep, removed: others.map(r => r.id) };
    });
    function intake(b, sh, item, label) {
      const o = mapIncoming(sh, item.fields);
      o.source = item.source || 'Website'; o.ref = item.ref ? String(item.ref).slice(0, 80) : '';
      const where = [item.form, item.page].filter(Boolean).join(' · ');
      if (where) o.notes = (o.notes ? o.notes + '\n' : '') + label + ': ' + where;
      if (!o.name && !o.phone && !o.email && !Object.keys(o.data).length) return 'skipped';
      const dm = dupeConf(b), ex = dm.mode === 'new' ? null : findDupe(b, sh, o);
      if (ex && dm.mode === 'skip') return 'skipped';
      if (ex) {
        for (const k of ['name', 'phone', 'email']) if (o[k] && !ex[k]) ex[k] = o[k];
        if (!ex.ref && o.ref) ex.ref = o.ref;
        const s2 = sheet(ex.sheetId); if (s2 && s2.id === sh.id) Object.assign(ex.data, o.data);
        if (o.notes) log(ex, WEB_USER, 'New ' + label.toLowerCase() + (where ? ' (' + where + ')' : '') + (o.notes ? ': ' + o.notes.split('\n')[0].slice(0, 200) : ''));
        ex.updated = now(); return 'updated';
      }
      if (item.added) o.added = item.added;
      db.rows.push(makeRow(sh, o, WEB_USER)); return 'created';
    }
    function collect(key, payload) {
      const b = db.businesses.find(x => x.web && x.web.key === key);
      if (!b) throw E(404, 'Unknown website key');
      if (!b.web.enabled) throw E(403, 'Website collection is switched off for this business');
      const sh = sheet(b.web.sheetId) || leadSheet(b.id);
      const items = Array.isArray(payload.items) ? payload.items.slice(0, 2000) : [payload];
      const res = { created: 0, updated: 0, skipped: 0 };
      for (const it of items) res[intake(b, sh, it || {}, it && it.kind === 'user' ? 'Website sign-up' : 'Website form')]++;
      b.web.count = (b.web.count || 0) + res.created + res.updated; b.web.lastAt = now(); sh.updated = now(); save();
      return { ok: true, ...res };
    }
    function publicForm(id) {
      const f = db.forms.find(x => x.id === id); if (!f) throw E(404, 'Form not found');
      const b = biz(f.businessId) || {};
      return { id: f.id, title: f.title, intro: f.intro, thanks: f.thanks, button: f.button || 'Submit', color: f.color, active: f.active, fields: f.fields, business: { name: b.name, color: b.color } };
    }
    function publicSubmit(id, values, meta) {
      const f = db.forms.find(x => x.id === id); if (!f) throw E(404, 'Form not found'); need(f.active, 403, 'This form is closed');
      const b = biz(f.businessId), sh = sheet(f.sheetId) || leadSheet(b.id);
      const fields = {};
      for (const q of f.fields) {
        const val = values ? values[q.id] : '';
        const sv = q.type === 'check' ? (val ? 'Yes' : '') : String(val ?? '').trim();
        need(!q.required || sv, 400, '“' + q.label + '” is required');
        if (sv && q.type === 'email') need(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sv), 400, 'Please enter a valid email');
        if (sv && q.type === 'phone') need(String(sv).replace(/\D/g, '').length >= 7, 400, 'Please enter a valid phone number');
        if (sv) fields[q.label] = sv;
      }
      const r = intake(b, sh, { fields, form: f.name, page: meta && meta.page, source: 'Website' }, 'Form');
      f.submissions = (f.submissions || 0) + 1; f.lastAt = now(); save();
      return { ok: true, result: r, thanks: f.thanks };
    }

    function auditBiz(path, b) {
      let m;
      if ((m = path.match(/^\/businesses\/([^/]+)/))) return m[1];
      if ((m = path.match(/^\/sheets\/([^/]+)/))) return (sheet(m[1]) || {}).businessId || '';
      if ((m = path.match(/^\/sources\/([^/]+)/))) return ((db.sources || []).find(x => x.id === m[1]) || {}).bid || '';
      if ((m = path.match(/^\/imports\/([^/]+)/))) return ((db.imports || []).find(x => x.id === m[1]) || {}).bid || '';
      if ((m = path.match(/^\/rows\/([^/]+)/)) && m[1] !== 'batch' && m[1] !== 'cells' && m[1] !== 'bulk') return (row(m[1]) || {}).businessId || '';
      if ((m = path.match(/^\/users\/([^/]+)/))) return (userById(m[1]) || {}).businessId || '';
      if (b.businessId) return b.businessId;
      if (b.sheetId) return (sheet(b.sheetId) || {}).businessId || '';
      if (Array.isArray(b.ids) && b.ids[0]) return (row(b.ids[0]) || (db.trash || []).find(t => t.id === b.ids[0]) || {}).businessId || '';
      if (Array.isArray(b.changes) && b.changes[0]) return (row(b.changes[0].id) || {}).businessId || '';
      return '';
    }
    const ACT = [[/^POST \/rows$/, 'Added a row'], [/^PUT \/rows\//, 'Edited a record'], [/^DELETE \/rows\//, 'Deleted a row'], [/^POST \/rows\/batch/, b => b.action === 'delete' ? `Deleted ${(b.ids || []).length} rows` : b.action === 'assign' ? `Assigned ${(b.ids || []).length} rows` : `Updated ${(b.ids || []).length} rows`], [/^POST \/rows\/cells/, b => `Edited ${(b.changes || []).length} cells`], [/^POST \/rows\/bulk/, 'Added rows'], [/duplicate$/, 'Duplicated a row'],
      [/^POST \/sheets$/, b => 'Created sheet “' + (b.name || '') + '”'], [/^PUT \/sheets\/[^/]+$/, 'Changed sheet settings'], [/^DELETE \/sheets\//, 'Deleted a sheet'], [/\/sync$/, b => 'Uploaded a sheet (' + (b.mode || '') + ')'], [/\/live/, 'Live sheet sync'], [/\/access$/, 'Changed sheet access'], [/\/column$/, 'Changed a column'], [/undo-import/, 'Undid an upload'],
      [/^POST \/users$/, b => 'Added user ' + (b.name || '')], [/^PUT \/users\//, 'Changed a user'], [/^DELETE \/users\//, 'Removed a user'], [/^POST \/businesses$/, b => 'Created business ' + (b.name || '')], [/^PUT \/businesses\/[^/]+$/, 'Changed business settings'],
      [/^POST \/login$/, 'Signed in'], [/^PUT \/me\/password$/, 'Changed own password'], [/^POST \/impersonate$/, b => `Opened the CRM as ${b.name || 'a user'} (${b.role || ''}) — audited admin access`],
      [/sessions\/[^/]+\/revoke$/, 'Signed a user out of one device'],[/\/sheets\/[^/]+\/assign$/, 'Assigned a whole sheet'], [/\/autodetect$/, () => 'Auto-detected categories and products'], [/\/mopt$/, b => 'Added dropdown option: ' + (b.name || '')], [/\/category$/, b => 'Set the business category: ' + (b.main || '') + (b.sub ? ' · ' + b.sub : '')], [/credentials$/, b => b.action === 'reset' ? 'Reset a password (temporary password issued)' : b.action === 'revoke' ? 'Signed a user out of all devices' : 'Forced a password change'], [/\/dropdowns$/, 'Changed the dropdown library'], [/apply-dropdown$/, 'Applied a dropdown to a column'], [/\/colperm$/, 'Changed column permissions'], [/^PUT \/brand$/, 'Changed the CRM logo / name'], [/\/logo$/, 'Changed the business logo'],
      [/trash\/restore/, b => `Restored ${(b.ids || []).length} deleted rows`], [/trash\/purge/, 'Permanently removed deleted rows'], [/^POST \/restore$/, 'Restored a full backup'], [/rarevo|meta|wa-/, 'Changed WhatsApp / Meta connection'], [/\/web$|\/forms/, 'Changed website / forms']];
    function audit(u, method, path, b, bid) {
      if (!u || u.id === 'system' || /^\/(requests|me)/.test(path) && method === 'GET') return;
      const key = method + ' ' + path; let what = '';
      for (const [re, t] of ACT) if (re.test(key)) { what = typeof t === 'function' ? t(b) : t; break; }
      if (!what) what = key;
      db.audit = db.audit || []; db.audit.unshift({ at: now(), uid: u.id, name: u.name, role: u.role, bid: bid || '', what, path: key.slice(0, 120) });
      if (db.audit.length > 20000) db.audit.length = 20000;
    }
    // never send Microsoft tokens to the browser
    function scrub(o, d) { if (!o || typeof o !== 'object' || (d || 0) > 6) return o; if (Array.isArray(o)) { o.forEach(x => scrub(x, (d || 0) + 1)); return o; } if (o.ms && typeof o.ms === 'object') { o.ms.connected = !!o.ms.refresh; delete o.ms.refresh; delete o.ms.access; delete o.ms.pushed; } for (const k in o) if (o[k] && typeof o[k] === 'object') scrub(o[k], (d || 0) + 1); return o; }

    // ---------- v9: source sheets (staging) → master sheet column mapping, import wizard, record matching, rollback ----------
    // A source = one uploaded worksheet (Excel / CSV) or one connected Google Sheet tab. Its raw headers and rows are kept as they are
    // (staging layer) and never become CRM leads until someone maps the columns and confirms an import.
    if (!Array.isArray(db.sources)) db.sources = [];
    if (!Array.isArray(db.imports)) db.imports = [];
    if (!db.mapTpl || typeof db.mapTpl !== 'object') db.mapTpl = {};
    const SRC_MAX_ROWS = 20000, SRC_MAX_COLS = 200, SRC_MAX_CELL = 4000;
    // fixed master sheet structure (internal ids never change; labels follow the sheet's own header names)
    const MASTER_FIELDS = [['name', 'Name', 'text'], ['phone', 'Phone', 'phone'], ['email', 'Email', 'email'], ['source', 'Source', 'text'], ['status', 'Status', 'status'], ['priority', 'Priority', 'priority'], ['owner', 'POC', 'user'], ['added', 'Date added', 'date'], ['followUp', 'Next follow-up', 'date'], ['closed', 'Closing date', 'date'], ['price', 'Final deal value', 'number'], ['budget', 'Client budget', 'number'], ['notes', 'Notes', 'text'], ['color', 'Colour label', 'color'], ['crmId', 'CRM record ID (match only)', 'id']];
    const MF = Object.fromEntries(MASTER_FIELDS.map(f => [f[0], f]));
    const MERGEABLE = ['name', 'notes'];   // only these may take more than one source column, and only with an explicit merge rule
    const ALIAS = { name: /^(name|full ?name|customer( ?name)?|client( ?name)?|lead( ?name)?|contact( ?name)?|person|first ?name)$/i, phone: /(phone|mobile|whats ?app|contact ?(no|num)|^number$|cell|^tel)/i, email: /e-?mail/i, source: /^(lead ?)?source$|platform|channel|utm.?source/i, status: /status|stage/i, priority: /priority/i, owner: /^(poc|owner|assigned( ?to)?|sales ?(person|rep)|agent)$/i, added: /^(created|date( ?added)?|added|created ?(at|on|date)|timestamp|lead ?date)$/i, followUp: /follow/i, closed: /clos(ing|ed|ure) ?date/i, price: /deal ?value|sale ?price|^price$|^amount$|revenue/i, budget: /budget/i, notes: /notes?|remarks?|comments?|message/i, crmId: /^(crm ?(record ?)?id|record ?id)$/i };
    const nh = h => String(h || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const src = id => db.sources.find(s => s.id === id);
    const canImportBiz = (u, bid) => canManage(u, bid) || (['staff', 'manager'].includes(u.role) && u.businessId === bid && can(u, bid, 'lead.import'));
    const srcSee = (u, s) => { need(s, 404, 'Source sheet not found'); see(u, s.bid); need(canImportBiz(u, s.bid), 403, 'You do not have permission to import data for this business'); return s; };
    const cellStr = v => { let s = v == null ? '' : String(v); if (s.length > SRC_MAX_CELL) s = s.slice(0, SRC_MAX_CELL); return s; };
    const hashStr = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
    // stable source record id: the chosen ID column, else phone/email, else a content hash (never the row number)
    const CRMID = 'CRM ID';
    function srcRid(s, v, rid) {
      if (rid) return 'g:' + rid;
      if (s.idCol >= 0 && String(v[s.idCol] || '').trim()) return 'id:' + String(v[s.idCol]).trim();
      const ph = s.heads.findIndex((h, i) => s.map && s.map[h] === 'phone' && digits(v[i]));
      if (ph >= 0) return 'p:' + digits(v[ph]);
      const em = s.heads.findIndex((h, i) => s.map && s.map[h] === 'email' && String(v[i] || '').includes('@'));
      if (em >= 0) return 'e:' + String(v[em]).trim().toLowerCase();
      return 'h:' + hashStr(v.join('\u0001'));
    }
    function stage(s, heads, rows) {
      heads = (heads || []).slice(0, SRC_MAX_COLS).map((h, i) => cellStr(h).trim() || 'Column ' + (i + 1));
      // duplicate header names stay visible but get a suffix so each can be mapped on its own
      const seen = {}; heads = heads.map(h => { const k = h.toLowerCase(); seen[k] = (seen[k] || 0) + 1; return seen[k] > 1 ? `${h} (${seen[k]})` : h; });
      const hl = heads.map(h => h.toLowerCase());
      const out = [];
      for (const r of (rows || [])) {
        if (!Array.isArray(r)) continue;
        const v = heads.map((_, i) => cellStr(r[i]).trim());
        if (!v.some(Boolean)) continue;                                                   // empty row
        if (v.every((x, i) => !x || x.toLowerCase() === hl[i].replace(/ \(\d+\)$/, ''))) continue;   // repeated header row
        out.push(v); if (out.length >= SRC_MAX_ROWS) break;
      }
      // the "CRM ID" column added by the RAREVO Apps Script is the row's permanent id, not data
      const idc = heads.findIndex(h => h.trim().toLowerCase() === CRMID.toLowerCase());
      if (idc >= 0) { heads = heads.filter((_, i) => i !== idc); s.rows = out.map(v => { const rid = v[idc]; const v2 = v.filter((_, i) => i !== idc); return { v: v2, h: hashStr(v2.join('\u0001')), ...(rid ? { rid } : {}) }; }); s.hasIds = true; }
      else s.rows = out.map(v => ({ v, h: hashStr(v.join('\u0001')) }));
      s.heads = heads; s.rowsAt = now();
      s.truncated = (rows || []).length > SRC_MAX_ROWS;
      return s;
    }
    const pubSrc = (s, withRows) => {
      const o = { id: s.id, bid: s.bid, name: s.name, ws: s.ws, type: s.type, url: s.url ? s.url.replace(/([?&](key|token)=)[^&]+/g, '$1…') : '', status: s.status, created: s.created, by: s.by, rowsAt: s.rowsAt, lastSync: s.lastSync || null, every: s.every ?? null, nextSync: s.type === 'gsheet' && s.status === 'connected' && s.every !== 0 && s.lastSync ? s.lastSync + (s.every || opt.syncMin || 30) * 60000 : null, syncMsg: s.syncMsg || '', auto: !!s.auto, autoMode: s.autoMode || 'update', sheetId: s.sheetId || '', idCol: s.idCol ?? -1, map: s.map || {}, extra: s.extra || {}, merge: s.merge || [], heads: s.heads, total: s.rows.length, cols: s.heads.length, truncated: !!s.truncated, mapState: mapState(s).state, lastImport: s.lastImport || null, deleted: s.deleted || 0, hist: (s.hist || []).slice(0, 40), fails: (s.fails || []).slice(0, 200), pending: s.pending || { added: [], removed: [], renames: [] }, lost: s.lost || {}, health: s.health || '', confirmed: isConfirmed(s) ? s.conf : null, wasConfirmed: !!s.conf && !isConfirmed(s), undecided: undecided(s), copied: (s.copied || []).filter(h => s.heads.includes(h)), queue: s.queue || 0, pushAt: s.pushAt || null, hasIds: !!s.hasIds, gone: db.rows.reduce((n, r) => n + (r.src && r.src.c === s.id && r.src.gone ? 1 : 0), 0), ssId: s.ssId || '', gid: s.gid ?? '', tab: s.tab || '' };
      if (withRows) o.rows = s.rows.map(r => r.v);
      return o;
    };
    // suggest a master column for each source header: saved business aliases first, then name rules; never two headers on one field
    function suggest(bid, heads, sh, rows) {
      const fits = (h, t) => { if (!rows || !MF[t]) return true; const i = heads.indexOf(h), sam = rows.slice(0, 40).map(r => r.v[i]).filter(Boolean); return !sam.length || sam.filter(x => checkVal(MF[t][2], x).ok).length / sam.length >= 0.6; };
      const tpl = db.mapTpl[bid] || {}, used = new Set(), out = {};
      const custom = sh ? sh.columns.map(c => ['d:' + c.id, c.name]) : [];
      heads.forEach(h => { const t = tpl[nh(h)]; if (t && validTarget(t, sh) && !used.has(t)) { out[h] = t; used.add(t); } });
      heads.forEach(h => { if (out[h]) return; const n = nh(h).replace(/ \(\d+\)$/, '');
        const lab = sh && Object.entries(sh.labels || {}).find(([, l]) => nh(l) === n); if (lab && MF[lab[0]] && !used.has(lab[0])) { out[h] = lab[0]; used.add(lab[0]); return; }
        const cc = custom.find(([, l]) => nh(l) === n); if (cc && !used.has(cc[0])) { out[h] = cc[0]; used.add(cc[0]); return; }
        for (const [k, re] of Object.entries(ALIAS)) if (re.test(n) && !used.has(k) && fits(h, k)) { out[h] = k; used.add(k); return; }
      });
      return out;
    }
    const mcols = bid => ((biz(bid) || {}).masterCols || []);
    const validTarget = (t, sh) => !!MF[t] || (!!sh && t.startsWith('d:') && sh.columns.some(c => c.id === t.slice(2))) || (!!sh && t.startsWith('m:') && mcols(sh.businessId).some(c => c.id === t.slice(2)));
    const targetLabel = (t, sh) => t.startsWith('m:') && sh ? ((mcols(sh.businessId).find(c => c.id === t.slice(2)) || {}).name || t) : MF[t] ? ((sh && sh.labels && sh.labels[t]) || MF[t][1]) : t.startsWith('d:') && sh ? ((sh.columns.find(c => c.id === t.slice(2)) || {}).name || t) : t;
    // mapping health: duplicates, incompatible samples, missing master fields, unmapped source columns
    const confSig = s => JSON.stringify([s.heads, s.map || {}, s.extra || {}, s.sheetId || '', s.idCol ?? -1, s.merge || []]);
    const undecided = s => s.heads.filter(h => !(s.map || {})[h] && !(s.extra || {})[h]);
    const isConfirmed = s => !!(s.conf && s.conf.sig === confSig(s));
    function markGone(s, rids, u) {
      if (!rids.length) return; const set = new Set(rids), t = now();
      db.rows.forEach(r => { if (r.businessId === s.bid && r.src && r.src.c === s.id && set.has(r.src.rid) && !r.src.gone) { r.src.gone = t; log(r, u, `Row deleted in source sheet “${s.name}” — lead kept`); } });
    }
    function mapState(s) {
      const sh = sheet(s.sheetId), map = s.map || {}, by = {}, issues = [];
      for (const h of s.heads) { const t = map[h]; if (t && t !== 'skip') (by[t] = by[t] || []).push(h); }
      const dup = Object.entries(by).filter(([t, hs]) => hs.length > 1 && !(MERGEABLE.includes(t) && (s.merge || []).includes(t)));
      dup.forEach(([t, hs]) => issues.push({ kind: 'duplicate', target: t, heads: hs, msg: `${hs.join(' + ')} all point to ${targetLabel(t, sh)}` + (MERGEABLE.includes(t) ? ' — turn on “merge” for this field or pick one column' : ' — pick one column') }));
      const bad = [];
      s.heads.forEach((h, i) => { const t = map[h]; if (!t || t === 'skip' || !MF[t]) return; const ty = MF[t][2], sam = s.rows.slice(0, 40).map(r => r.v[i]).filter(Boolean); if (!sam.length) return;
        const okN = sam.filter(x => checkVal(ty, x).ok).length; if (okN / sam.length < 0.6) { bad.push(h); issues.push({ kind: 'type', target: t, heads: [h], msg: `Most sample values in “${h}” do not look like ${MF[t][1].toLowerCase()} values` }); } });
      const missing = MASTER_FIELDS.filter(f => f[0] !== 'crmId' && !by[f[0]]).map(f => f[0]);
      const unmapped = s.heads.filter(h => !map[h]);
      if (sh === undefined && s.sheetId) issues.push({ kind: 'sheet', msg: 'The destination sheet no longer exists — choose another' });
      if (!s.sheetId) issues.push({ kind: 'sheet', msg: 'Choose the destination sheet' });
      if (!by.name && !by.phone && !by.email) issues.push({ kind: 'required', msg: 'Map at least one of Name, Phone or Email' });
      const blocking = issues.filter(x => x.kind !== 'type');
      const state = !Object.keys(map).some(h => map[h] && map[h] !== 'skip') ? 'Not mapped' : blocking.length ? 'Needs attention' : 'Mapped';
      return { state, issues, missing, unmapped, dupTargets: dup.map(d => d[0]), badHeads: bad };
    }
    // value checks used both for mapping hints and for the import validation report
    function checkVal(ty, x, bid) {
      x = String(x ?? '').trim(); if (!x) return { ok: true, v: '' };
      if (ty === 'phone') {
        if (/^\d(\.\d+)?e\+?\d+$/i.test(x)) return { ok: false, err: 'Phone is in scientific notation (' + x + ') — format the column as text in Excel and upload again' };
        const d = x.replace(/[^\d]/g, ''); if (d.length < 7 || d.length > 15) return { ok: false, err: 'Phone should have 7–15 digits' };
        return { ok: true, v: x };   // kept as text: leading zeros and country codes stay
      }
      if (ty === 'email') return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x) ? { ok: true, v: x.toLowerCase() } : { ok: false, err: 'Not a valid email' };
      if (ty === 'date') { const dm = x.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/) || x.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (dm) { const iso = dm[1].length === 4, dd = +(iso ? dm[3] : dm[1]), mm = +dm[2], yy = +(iso ? dm[1] : dm[3]) + (!iso && dm[3].length === 2 ? 2000 : 0); if (mm < 1 || mm > 12 || dd < 1 || dd > new Date(yy, mm, 0).getDate()) return { ok: false, err: `“${x}” is not a real date (day/month/year)` }; }
        const t = parseTime(x); if (t == null) return { ok: false, err: `Cannot read “${x}” as a date` }; const y = new Date(t).getFullYear(); if (y < 1990 || y > 2100) return { ok: false, err: `Date “${x}” is out of range` }; return { ok: true, v: t }; }
      if (ty === 'number') { const n = num(x); return n == null ? { ok: false, err: `“${x}” is not a number` } : { ok: true, v: n }; }
      if (ty === 'status') { const s = normStatus(x); return s ? { ok: true, v: s } : { ok: false, warn: true, err: `Status “${x}” is not one of ${STATUSES.join(', ')} — left blank` }; }
      if (ty === 'priority') { const s = normPrio(x); return s ? { ok: true, v: s } : { ok: false, warn: true, err: `Priority “${x}” is not High, Medium or Low — left blank` }; }
      if (ty === 'user') { const o = bid ? ownerFrom(x, bid) : 'x'; return o ? { ok: true, v: o } : { ok: false, warn: true, err: `POC “${x}” is not a team member — left unassigned` }; }
      if (ty === 'color') { const lb = bid && biz(bid) && biz(bid).labels || {}; const k = COLORS.find(c => c === x.toLowerCase() || String(lb[c] || '').toLowerCase() === x.toLowerCase()); return k ? { ok: true, v: k } : { ok: false, warn: true, err: `Colour label “${x}” is unknown — left blank` }; }
      return { ok: true, v: x };
    }
    // turn one staged row into master values + validation messages
    function transform(s, sh, v, u) {
      const map = s.map || {}, vals = {}, data = {}, errs = [], warns = [];
      s.heads.forEach((h, i) => {
        const t = map[h], x = v[i]; if (!t || t === 'skip' || x === '' || x == null) return;
        if (t.startsWith('m:')) { vals[t] = x; return; }
        if (t.startsWith('d:')) { const c = sh.columns.find(q => q.id === t.slice(2)); if (!c) return; if (c.type === 'number') { const n = num(x); if (n == null) errs.push(`${h}: “${x}” is not a number`); else data[c.id] = n; } else if (c.type === 'date') { const cd = checkVal('date', x); if (!cd.ok) errs.push(`${h}: ${cd.err}`); else data[c.id] = cd.v; } else data[c.id] = x; return; }
        const r = checkVal(MF[t][2], x, s.bid);
        if (!r.ok) { (r.warn ? warns : errs).push(`${h}: ${r.err}`); return; }
        if (t === 'crmId') { vals.crmId = String(x).trim(); return; }
        if (vals[t] != null && MERGEABLE.includes(t)) vals[t] = String(vals[t]) + (t === 'name' ? ' ' : '\n') + r.v; else vals[t] = r.v;
      });
      if (!vals.name && !vals.phone && !vals.email) errs.push('Empty record: no name, phone or email');
      return { vals, data, errs, warns };
    }
    // record matching: 1 source record id, 2 CRM record id, 3 normalised phone in the same business (ambiguity → review). Never by name alone.
    function matchIndex(bid) {
      const bySrc = new Map(), byPh = new Map();
      for (const r of db.rows) { if (r.businessId !== bid) continue; if (r.src && r.src.c) bySrc.set(r.src.c + '|' + r.src.rid, r); const d = digits(r.phone); if (d.length >= 7) { const l = byPh.get(d); if (l) l.push(r); else byPh.set(d, [r]); } }
      return { bySrc, byPh };
    }
    function findMatch(s, ix, rid, vals) {
      const a = ix.bySrc.get(s.id + '|' + rid); if (a) return { row: a, by: 'source record id' };
      if (vals.crmId) { const r = row(vals.crmId); if (r && r.businessId === s.bid) return { row: r, by: 'CRM record id' }; }
      const d = digits(vals.phone); if (d.length >= 7) { const l = ix.byPh.get(d) || []; if (l.length === 1) return { row: l[0], by: 'phone', soft: true }; if (l.length > 1) return { many: l, by: 'phone' }; }
      return null;
    }
    const FIELDS_CMP = ['name', 'phone', 'email', 'source', 'status', 'priority', 'owner', 'added', 'followUp', 'closed', 'price', 'budget', 'notes', 'color'];
    // build the full import plan (used for the preview and, unchanged, for the commit)
    function planImport(u, s, b) {
      const sh = sheet(s.sheetId); need(sh && sh.businessId === s.bid, 400, 'Choose the destination sheet in the mapping step');
      const ms = mapState(s); need(ms.state === 'Mapped', 400, 'Fix the column connections first: ' + ms.issues.filter(x => x.kind !== 'type').map(x => x.msg).join('; '));
      need(isConfirmed(s), 400, 'Confirm the column connections of this tab first (Connect columns → Confirm connections)');
      const mode = ['append', 'update', 'skip', 'review'].includes(b.mode) ? b.mode : 'append';
      const pick = Array.isArray(b.only) && b.only.length ? new Set(b.only.map(Number)) : null;
      const dec = b.decisions && typeof b.decisions === 'object' ? b.decisions : {}, res = b.resolve && typeof b.resolve === 'object' ? b.resolve : {};
      const mask = colMask(u, sh), hide = new Set(mask.hide), ro = new Set(mask.view);
      const ix = matchIndex(s.bid), seenRid = new Set(), seenPh = new Map(), plan = [];
      s.rows.forEach((sr, i) => {
        if (pick && !pick.has(i)) return;
        const rid = srcRid(s, sr.v, sr.rid), t = transform(s, sh, sr.v, u), p = { i, rid, vals: t.vals, data: t.data, errs: t.errs, warns: t.warns, act: 'add' };
        for (const k of Object.keys(t.vals).concat(Object.keys(t.data).map(x => 'd:' + x))) if (k !== 'crmId' && (hide.has(k) || ro.has(k) || ro.has('*'))) { p.errs.push(`You cannot write to ${targetLabel(k, sh)} (column permission)`); break; }
        if (seenRid.has(rid)) { p.act = 'skip'; p.why = 'Same source record appears twice in this file'; plan.push(p); return; }
        seenRid.add(rid);
        const d = digits(t.vals.phone); if (d.length >= 7) { if (seenPh.has(d)) { p.act = 'skip'; p.why = `Duplicate phone inside this file (row ${seenPh.get(d) + 2})`; plan.push(p); return; } seenPh.set(d, i); }
        if (p.errs.length) { p.act = 'error'; plan.push(p); return; }
        const m = findMatch(s, ix, rid, t.vals), dk = dec[i];
        if (m && m.many) {
          if (dk === 'new') p.act = 'add'; else if (dk === 'skip') { p.act = 'skip'; p.why = 'Skipped by you'; } else if (dk && String(dk).startsWith('merge:') && m.many.some(r => r.id === String(dk).slice(6))) { p.match = String(dk).slice(6); p.act = 'update'; p.by = 'chosen by you'; }
          else { p.act = 'review'; p.cands = m.many.slice(0, 5).map(r => ({ id: r.id, name: r.name, phone: r.phone, sheet: (sheet(r.sheetId) || {}).name })); p.why = 'Several existing records share this phone'; }
        } else if (m) {
          p.match = m.row.id; p.by = m.by;
          const linked = m.row.src && m.row.src.c === s.id;
          if (mode === 'review' && m.soft && !dk) { p.act = 'review'; p.cands = [{ id: m.row.id, name: m.row.name, phone: m.row.phone, sheet: (sheet(m.row.sheetId) || {}).name }]; p.why = 'Possible match by phone'; }
          else if (dk === 'new') { p.act = 'add'; delete p.match; } else if (dk === 'skip') { p.act = 'skip'; p.why = 'Skipped by you'; }
          else if (mode === 'update' || (mode === 'review' && dk && String(dk).startsWith('merge:'))) p.act = 'update';
          else if (mode === 'skip') { p.act = linked ? 'skip' : 'link'; p.why = linked ? 'Already imported from this source' : 'Existing record — linked to this source, values unchanged'; }
          else { p.act = 'skip'; p.why = linked ? 'Already imported from this source' : `Already in the CRM (matched by ${m.by})`; }
        }
        if (p.act === 'update') {
          const r = row(p.match); if (!canRow(u, r)) { p.act = 'error'; p.errs.push('You cannot edit the matching record'); plan.push(p); return; }
          need(can(u, s.bid, 'lead.edit'), 403, 'You do not have permission to update existing records');
          const last = (r.src && r.src.c === s.id && r.src.v) || {}, ch = {}, conf = [];
          for (const k of FIELDS_CMP) { if (!(k in t.vals)) continue; const nv = t.vals[k], cv = k === 'owner' ? r.owner : r[k];
            if (String(nv ?? '') === String(cv ?? '')) continue;
            const crmEdited = k in last && String(last[k] ?? '') !== String(cv ?? '') && cv != null && cv !== '';
            const srcChanged = !(k in last) || String(last[k] ?? '') !== String(nv ?? '');
            if (crmEdited && srcChanged) { const rk = res[i + ':' + k]; if (rk === 'source') ch[k] = nv; else if (rk !== 'crm') conf.push({ f: k, crm: cv, src: nv, was: last[k] ?? null }); }
            else if (srcChanged || !(cv != null && cv !== '')) ch[k] = nv; }
          for (const k in t.data) if (String((r.data || {})[k] ?? '') !== String(t.data[k])) (ch.data = ch.data || {})[k] = t.data[k];
          for (const k in t.vals) if (k.startsWith('m:') && String((r.m || {})[k.slice(2)] ?? '') !== String(t.vals[k])) (ch.m = ch.m || {})[k.slice(2)] = t.vals[k];
          p.changes = ch; p.conflicts = conf;
          if (!Object.keys(ch).length && !conf.length) { p.act = 'skip'; p.why = 'No changes'; }
        }
        plan.push(p);
      });
      const cnt = { add: 0, update: 0, skip: 0, link: 0, review: 0, error: 0, conflicts: 0, warnings: 0 };
      plan.forEach(p => { cnt[p.act]++; if (p.conflicts) cnt.conflicts += p.conflicts.length; if (p.warns.length) cnt.warnings++; });
      return { sh, mode, plan, cnt, ms };
    }
    const outVal = (k, v) => v == null || v === '' ? '' : ['added', 'followUp', 'closed'].includes(k) ? new Date(v).toISOString().slice(0, 16).replace('T', ' ') : k === 'owner' ? uname(v) : v;
    function previewOut(s, P, lim) {
      const sh = P.sh, order = MASTER_FIELDS.filter(f => f[0] !== 'crmId').map(f => f[0]).filter(k => !(sh.hidden || []).includes(k) || (s.map && Object.values(s.map).includes(k)));
      const cols = [...order.map(k => ({ k, l: targetLabel(k, sh) })), ...sh.columns.map(c => ({ k: 'd:' + c.id, l: c.name }))];
      const show = P.plan.filter(p => p.act !== 'skip' || P.plan.length <= lim).slice(0, lim);
      return { cols, counts: P.cnt, mode: P.mode, total: P.plan.length, ms: P.ms,
        rows: show.map(p => ({ i: p.i, act: p.act, why: p.why || '', by: p.by || '', match: p.match || '', cands: p.cands || null, errs: p.errs, warns: p.warns, conflicts: (p.conflicts || []).map(c => ({ ...c, crm: outVal(c.f, c.crm), src: outVal(c.f, c.src), label: targetLabel(c.f, sh) })),
          vals: Object.fromEntries(cols.map(c => [c.k, c.k.startsWith('d:') ? (p.data[c.k.slice(2)] ?? '') : outVal(c.k, p.vals[c.k])])) })),
        errors: P.plan.filter(p => p.errs.length || p.warns.length).slice(0, 5000).map(p => ({ i: p.i, row: p.i + 2, act: p.act, msg: p.errs.concat(p.warns).join(' | ') })) };
    }
    function commitImport(u, s, P, b) {
      const sh = P.sh, created = [], updated = [], linked = [], fails = [];
      const lastV = p => { const o = {}; for (const k of FIELDS_CMP) if (k in p.vals) o[k] = p.vals[k]; return o; };
      // new authorised custom fields for unmapped source columns (business admin only)
      const nf = Object.entries(s.extra || {}).filter(([h, x]) => x === 'field' && !(s.map || {})[h]).map(([h]) => h);
      let fieldMap = {};
      if (nf.length) { need(canManage(u, s.bid), 403, 'Only the business admin can add new CRM fields'); fieldMap = addColumns(sh, nf); }
      const extraData = sr => { const o = {}; nf.forEach(h => { const i = s.heads.indexOf(h), x = sr.v[i]; if (x !== '' && x != null && fieldMap[h]) o[fieldMap[h]] = x; }); return o; };
      let maxPos = db.rows.reduce((m, x) => x.sheetId === sh.id && x.pos > m ? x.pos : m, 0);
      for (const p of P.plan) {
        try {
          const sr = s.rows[p.i];
          if (p.act === 'add') {
            need(can(u, s.bid, 'lead.add'), 403, 'You do not have permission to add leads');
            const d = { ...p.vals, data: { ...p.data, ...extraData(sr) }, source: p.vals.source || (s.type === 'gsheet' ? 'Google Sheet' : 'Excel / Sheets') };
            if (d.owner === undefined) d.owner = ''; delete d.crmId;
            for (const k in d) if (k.startsWith('m:')) delete d[k];
            const r = makeRow(sh, d, u, { pos: ++maxPos }); if (p.vals.color) r.color = p.vals.color;
            for (const k in p.vals) if (k.startsWith('m:')) { r.m = r.m || {}; r.m[k.slice(2)] = p.vals[k]; } try { fixDates(r); } catch (e) {}
            r.src = { c: s.id, rid: p.rid, at: now(), h: sr.h, v: lastV(p) }; db.rows.push(r); created.push(r.id);
          } else if (p.act === 'update') {
            const r = row(p.match), before = clone(r); const ch = { ...p.changes };
            const ex = extraData(sr); if (Object.keys(ex).length) ch.data = { ...(ch.data || {}), ...ex };
            if (ch.owner !== undefined && !canWork(u, s.bid)) delete ch.owner;
            const tmAdded = ch.added; delete ch.added;
            if (ch.color !== undefined) { r.color = ch.color; delete ch.color; }
            if (Object.keys(ch).length) patchRow(r, ch, u, { hist: true });
            if (tmAdded) r.added = tmAdded;
            r.src = { c: s.id, rid: p.rid, at: now(), h: sr.h, v: (() => { const nv = { ...((r.src && r.src.c === s.id && r.src.v) || {}), ...lastV(p) }; (p.conflicts || []).forEach(c => { if (r.src && r.src.c === s.id && r.src.v && c.f in r.src.v) nv[c.f] = r.src.v[c.f]; else delete nv[c.f]; }); return nv; })() };
            log(r, u, `Updated from source sheet “${s.name}”`);
            updated.push({ id: r.id, before });
          } else if (p.act === 'link') { const r = row(p.match); const before = clone(r); r.src = { c: s.id, rid: p.rid, at: now(), h: sr.h, v: lastV(p) }; linked.push({ id: r.id, before }); }
          else if (p.act === 'error' || p.act === 'review') fails.push({ i: p.i, row: p.i + 2, msg: p.act === 'review' ? 'Needs review: ' + p.why : p.errs.join(' | ') });
        } catch (e) { fails.push({ i: p.i, row: p.i + 2, msg: e.message }); }
      }
      if (b.saveMap !== false) { const t = db.mapTpl[s.bid] = db.mapTpl[s.bid] || {}; for (const h of s.heads) { const x = (s.map || {})[h]; if (x && x !== 'skip') t[nh(h)] = x; } }
      const tx = { id: 'tx' + uid(), bid: s.bid, srcId: s.id, srcName: s.name, sheetId: sh.id, at: now(), by: u.name, uid: u.id, mode: P.mode, created, updated: updated.concat(linked), counts: { added: created.length, updated: updated.length, linked: linked.length, skipped: P.cnt.skip, failed: fails.length } };
      db.imports.unshift(tx);
      { const mine = db.imports.filter(x => x.bid === s.bid); if (mine.length > 25) { const drop = new Set(mine.slice(25).map(x => x.id)); db.imports = db.imports.filter(x => !drop.has(x.id)); } }
      s.lastImport = { at: tx.at, tx: tx.id, ...tx.counts }; s.fails = fails; sh.updated = now(); if (!b.only) s.queue = 0;
      srcHist(s, u, 'import', `${created.length} added · ${updated.length} updated · ${linked.length} linked · ${P.cnt.skip} skipped · ${fails.length} failed`, { tx: tx.id });
      return { tx: { id: tx.id, at: tx.at, counts: tx.counts }, fails, sheet: sh, rows: db.rows.filter(r => r.sheetId === sh.id && (created.includes(r.id) || updated.some(x => x.id === r.id))), fieldMap };
    }
    function srcHist(s, u, kind, msg, extra) { s.hist = s.hist || []; s.hist.unshift({ at: now(), by: u ? u.name : 'System', kind, msg: String(msg).slice(0, 300), ...(extra || {}) }); s.hist = s.hist.slice(0, 100); const bb = biz(s.bid); if (bb) syncLog(bb, 'Source · ' + s.name, kind !== 'error', msg); }
    // file and tab names of a shared Google Sheet (best effort: the public "htmlview" page lists every tab with its gid)
    async function gsNames(url) {
      const id = (String(url).match(/docs\.google\.com\/spreadsheets\/d\/([\w-]+)/) || [])[1]; if (!id || id === 'e') return null;
      const gid = (String(url).match(/[#&?]gid=(\d+)/) || [])[1] || null;
      try {
        const res = await fetch(`https://docs.google.com/spreadsheets/d/${id}/htmlview`, { redirect: 'follow', headers: { 'User-Agent': 'RAREVO-CRM' } }); if (!res.ok) return null;
        const h = await res.text(), un = x => String(x).replace(/\\x([0-9a-f]{2})/gi, (_, c) => String.fromCharCode(parseInt(c, 16))).replace(/\\u([0-9a-f]{4})/gi, (_, c) => String.fromCharCode(parseInt(c, 16))).replace(/\\(.)/g, '$1').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim();
        const file = un(((h.match(/<title>([^<]*)<\/title>/) || [])[1] || '').replace(/\s+-\s+Google (Drive|Sheets)\s*$/i, ''));
        const tabs = [...h.matchAll(/items\.push\(\{name: "((?:[^"\\]|\\.)*)",[^}]*?gid: "(-?\d+)"/g)].map(m => ({ name: un(m[1]), gid: m[2] }));
        const t = (gid != null && tabs.find(x => x.gid === gid)) || tabs[0];
        return { file: file.slice(0, 120), tab: t ? t.name.slice(0, 120) : '', gid: t ? t.gid : null, tabs };
      } catch (e) { return null; }
    }
    async function pullGsheet(s) {
      const res = await fetch(liveUrl(s.url), { redirect: 'follow', headers: { 'User-Agent': 'RAREVO-CRM' } });
      if (!res.ok) throw E(400, res.status === 401 || res.status === 403 || res.status === 404 ? 'Could not open the Google Sheet. Share it as “Anyone with the link → Viewer”, or publish the tab.' : 'Google answered ' + res.status);
      const text = await res.text();
      if (/^\s*<(!doctype|html)/i.test(text)) throw E(400, 'The link opened a web page instead of sheet data. Share the sheet as “Anyone with the link → Viewer”.');
      const m = parseCsvText(text).filter(r => r.some(x => String(x).trim()));
      need(m.length, 400, 'The worksheet is empty');
      return m;
    }
    // re-read a source (Google sync or "upload new version"): keep the mapping, detect new / removed / renamed columns
    function restage(s, heads, rows, u) {
      const oldHeads = (s.heads || []).slice(), oldRows = s.rows || [], oldRid = new Map(oldRows.map(r => [srcRid(s, r.v, r.rid), r.v]));
      stage(s, heads, rows);
      const newRids = new Set(s.rows.map(r => srcRid(s, r.v, r.rid)));
      markGone(s, [...oldRid.keys()].filter(x => !newRids.has(x)), u);
      s.deleted = [...oldRid.keys()].filter(x => !newRids.has(x)).length;   // rows removed at the source — reported, CRM records are kept
      const added = s.heads.filter(h => !oldHeads.includes(h)), removed = oldHeads.filter(h => !s.heads.includes(h));
      const P = s.pending = s.pending || { added: [], removed: [], renames: [] };
      // a removed column keeps its old connection on record (shown greyed out) but no longer imports
      s.lost = s.lost || {};
      removed.forEach(h => { if (s.map && s.map[h]) { s.lost[h] = s.map[h]; delete s.map[h]; } });
      if (s.idCol >= 0 && s.idCol < oldHeads.length) { const idh = oldHeads[s.idCol], ni = s.heads.indexOf(idh); s.idCol = ni; }
      // rename guess: a removed and an added column whose values match on the same records (or the same row positions)
      const renames = [];
      for (const r of removed) { const oi = oldHeads.indexOf(r); let best = null;
        for (const n of added) { const ni = s.heads.indexOf(n); let same = 0, tot = 0;
          s.rows.slice(0, 200).forEach((nr, k) => { const ov = oldRid.get(srcRid(s, nr.v, nr.rid)) || (oldRows[k] && oldRows[k].v); if (!ov) return; const a1 = String(ov[oi] || ''), b1 = String(nr.v[ni] || ''); if (!a1 && !b1) return; tot++; if (a1 === b1) same++; });
          const sc = tot ? same / tot : 0; if (sc >= 0.8 && (!best || sc > best.score)) best = { from: r, to: n, score: Math.round(sc * 100), target: s.lost[r] || '' }; }
        if (best) renames.push(best); }
      const renTo = new Set(renames.map(x => x.to)), renFrom = new Set(renames.map(x => x.from));
      P.renames = P.renames.filter(x => s.heads.includes(x.to)).concat(renames.filter(x => !P.renames.some(y => y.to === x.to)));
      P.added = [...new Set(P.added.concat(added.filter(h => !renTo.has(h))))].filter(h => s.heads.includes(h) && !(s.map || {})[h] && !(s.extra || {})[h]);
      P.removed = [...new Set(P.removed.concat(removed.filter(h => !renFrom.has(h))))].filter(h => !s.heads.includes(h));
      P.at = now();
      const parts = [];
      if (added.length) parts.push(`new column${added.length > 1 ? 's' : ''}: ${added.join(', ')}`);
      if (removed.length) parts.push(`removed: ${removed.join(', ')}`);
      if (renames.length) parts.push(`possible rename: ${renames.map(x => x.from + ' → ' + x.to).join(', ')}`);
      if (parts.length) srcHist(s, u, 'columns', 'Columns changed — ' + parts.join(' · '));
      return { added, removed, renames, msg: parts.length ? ' · ' + parts.join(' · ') : '' };
    }
    function srcAlerts(u) {
      return db.sources.filter(s => s.pending && (s.pending.added.length || s.pending.removed.length || s.pending.renames.length) && canSeeBiz(u, s.bid) && canWork(u, s.bid))
        .map(s => ({ id: s.id, bid: s.bid, name: s.name, ws: s.ws, added: s.pending.added, removed: s.pending.removed, renames: s.pending.renames.map(x => x.from + ' → ' + x.to), at: s.pending.at }));
    }

    // Google Sheets tabs are mirrored into their own sheet tab (original columns). The master sheet only gets them after
    // that sheet is connected on "Connect to master" — the one gate for every source.
    function mirrorToSheet(s, u, onlyRids, full) {
      let sh = s.tab && sheet(s.tab);
      if (!sh) {
        let name = (s.tabName || `${s.name}${s.ws ? ' – ' + s.ws : ''}`).slice(0, 80), n = 2; const base = name; while (db.sheets.some(x => x.businessId === s.bid && x.name.toLowerCase() === name.toLowerCase())) name = `${base} (${n++})`;
        sh = { id: uid(), businessId: s.bid, name, category: 'Google Sheets', columns: [], labels: {}, hidden: BUILTIN.slice(), widths: {}, order: [], bin: [], access: { view: [], edit: [] }, created: now(), updated: now(), source: 'gsheet', gsrc: s.id, master: { on: false, raw: true, map: {} }, createdBy: s.by || (u && u.id) || '', createdByName: s.byName || (u && u.name) || '' };
        db.sheets.push(sh); s.tab = sh.id;
      }
      const colOf = h => { let c = sh.columns.find(c => c.name === h); if (!c) { c = { id: 'c' + uid(), name: h, type: 'text' }; sh.columns.push(c); sh.order.push('d:' + c.id); } return c; };
      const cols = s.heads.map(colOf);
      const mine = db.rows.filter(r => r.sheetId === sh.id && r.src && r.src.c === s.id), byRid = new Map(mine.map(r => [r.src.rid, r]));
      let pos = db.rows.reduce((m, x) => x.sheetId === sh.id && x.pos > m ? x.pos : m, 0), added = 0, changed = 0; const seen = new Set();
      s.rows.forEach((sr, i) => {
        const rid = sr.rid ? 'g:' + sr.rid : 'n:' + i; seen.add(rid); if (onlyRids && !onlyRids.has(rid)) return;
        const data = {}; cols.forEach((c, j) => { data[c.id] = sr.v[j] || ''; });
        let r = byRid.get(rid);
        if (!r) { r = makeRow(sh, { data, source: 'Google Sheet', owner: sh.master && sh.master.on ? undefined : '' }, u, { pos: ++pos }); if (!(sh.master && sh.master.on)) r.owner = ''; r.src = { c: s.id, rid, h: sr.h }; db.rows.push(r); added++; }
        else if (r.src.h !== sr.h || r.src.gone) { patchRow(r, { data }, u, { hist: false }); r.src = { c: s.id, rid, h: sr.h }; changed++; }
      });
      if (full) mine.forEach(r => { if (!seen.has(r.src.rid) && !r.src.gone) { r.src.gone = now(); log(r, u, `Row deleted in Google Sheet “${s.name}” — kept here`); } });
      sh.updated = now(); return { sheet: sh, added, changed };
    }
    // how often a Google Sheet link is checked (minutes; 0 = only by hand). Not set = the server default (SYNC_MINUTES).
    const SYNC_EVERY = [0, 5, 10, 15, 30, 60, 180, 360, 1440];
    const everyLabel = m => m >= 1440 ? 'day' : m >= 60 ? (m / 60) + ' hour' + (m > 60 ? 's' : '') : m + ' min';
    async function syncSource(u, s, b) {
      need(s.type === 'gsheet' && s.url, 400, 'Only connected Google Sheets can be synced — upload the file again for Excel / CSV');
      need(s.status !== 'disconnected', 400, 'This connection is disconnected — reconnect it first');
      let m;
      try { m = await pullGsheet(s); } catch (e) { s.syncMsg = e.message; s.health = 'error'; s.lastSync = now(); srcHist(s, u, 'error', e.message); throw e.status ? e : E(400, 'Could not reach Google Sheets: ' + e.message); }
      // header row = first row unless the saved header text is found further down (title rows above the table)
      let hr = 0; if (s.heads && s.heads.length) { const want = s.heads.map(h => h.toLowerCase().replace(/ \(\d+\)$/, '')); const f = m.slice(0, 15).findIndex(r => want.filter(w => r.some(x => String(x).trim().toLowerCase() === w)).length >= Math.min(2, want.length)); if (f >= 0) hr = f; }
      if (s.autoName || s.autoWs) { const nm = await gsNames(s.url); if (nm) { const old = `${s.name}${s.ws ? ' – ' + s.ws : ''}`.slice(0, 80); if (s.autoName && nm.file) s.name = nm.file; if (s.autoWs && nm.tab) s.ws = nm.tab; const nu = `${s.name}${s.ws ? ' – ' + s.ws : ''}`.slice(0, 80), t = s.tab && sheet(s.tab);
        if (nu !== old && t && t.name === old && !db.sheets.some(x => x !== t && x.businessId === s.bid && x.name.toLowerCase() === nu.toLowerCase())) { t.name = nu; srcHist(s, u, 'status', `Renamed in Google Sheets — tab is now “${nu}”`); } } }
      if (!db.sources.includes(s)) return { skipped: true, removed: true };   // deleted while Google was being read: do not rebuild its tab
      const ch = restage(s, m[hr], m.slice(hr + 1), u);
      s.lastSync = now(); s.health = 'ok';
      let msg = `${s.rows.length} rows read` + (s.deleted ? ` · ${s.deleted} rows no longer in Google Sheets (CRM records kept)` : '') + ch.msg;
      let imp = null;
      if (s.type === 'gsheet') { const mr = mirrorToSheet(s, u, null, true); msg += ` · sheet tab: ${mr.added} new, ${mr.changed} changed`; s.syncMsg = msg; srcHist(s, u, 'sync', msg); return { source: pubSrc(s), import: null }; }
      if ((b && b.import) || (s.auto && s.status === 'connected' && isConfirmed(s))) {
        const P = planImport(u, s, { mode: (b && b.mode) || s.autoMode || 'update' });
        imp = commitImport(u, s, P, { saveMap: false }); msg += ` · imported: ${imp.tx.counts.added} added, ${imp.tx.counts.updated} updated, ${P.cnt.conflicts} conflicts held for review`;
      }
      s.syncMsg = msg; srcHist(s, u, 'sync', msg);
      return { source: pubSrc(s), import: imp ? { tx: imp.tx, fails: imp.fails.length } : null };
    }

    on('GET', '/businesses/:id/sources', (u, p) => { see(u, p.id); need(canImportBiz(u, p.id), 403, 'You do not have permission to import data for this business');
      return { sources: db.sources.filter(s => s.bid === p.id).map(s => pubSrc(s)), imports: db.imports.filter(x => x.bid === p.id).map(x => ({ id: x.id, srcId: x.srcId, srcName: x.srcName, sheetId: x.sheetId, at: x.at, by: x.by, mode: x.mode, counts: x.counts, rolledBack: x.rolledBack || null })), fields: MASTER_FIELDS.map(f => ({ k: f[0], l: f[1], t: f[2] })) }; });
    // one Google Sheets link → every tab of the file is connected, each as its own source and its own CRM sheet tab
    on('POST', '/businesses/:id/sources', async (u, p, b) => {
      if (b.type !== 'gsheet' || !b.allTabs || b.into) return addSource(u, p, b);
      see(u, p.id); need(canManage(u, p.id), 403, 'Only the business admin can connect Google Sheets');
      const url = String(b.url || '').trim(), id = (url.match(/docs\.google\.com\/spreadsheets\/d\/([\w-]+)/) || [])[1], nm = await gsNames(url);
      if (!id || id === 'e' || !nm || !(nm.tabs || []).length) return { ...(await addSource(u, p, b)), tabs: 1 };
      let first = null;
      const base = `https://docs.google.com/spreadsheets/d/${id}/edit`, gidOf = x => (String(x.url || '').match(/[#&?]gid=(-?\d+)/) || [])[1] || null;
      const have = new Set(db.sources.filter(x => x.bid === p.id && x.type === 'gsheet' && String(x.url || '').includes(id) && x.status !== 'disconnected').map(x => gidOf(x) || (nm.tabs[0] || {}).gid));
      const added = [], failed = [];
      for (const t of nm.tabs) { if (have.has(t.gid)) continue; have.add(t.gid);
        try { const r = await addSource(u, p, { type: 'gsheet', url: base + '#gid=' + t.gid, name: '', ws: t.name, every: b.every }); if (!first) first = r; added.push(r.source); } catch (e) { failed.push({ tab: t.name, error: e.message }); } }
      need(first || !failed.length, 400, failed.length ? 'Could not read the Google Sheet: ' + failed[0].error : 'Every tab of this Google Sheet is already connected');
      need(first, 400, 'Every tab of this Google Sheet is already connected');
      return { ...first, tabs: added.length, added, failed };
    });
    async function addSource(u, p, b) {
      see(u, p.id); need(canImportBiz(u, p.id), 403, 'You do not have permission to import data for this business');
      const type = ['excel', 'csv', 'gsheet'].includes(b.type) ? b.type : 'csv';
      if (type === 'gsheet') need(canManage(u, p.id), 403, 'Only the business admin can connect Google Sheets');
      const s = { id: 'src' + uid(), bid: p.id, name: String(b.name || 'Uploaded sheet').trim().slice(0, 120), ws: String(b.ws || '').trim().slice(0, 120), type, url: '', status: 'connected', created: now(), by: u.name, byId: u.id, idCol: -1, map: {}, extra: {}, merge: [], hist: [], rows: [], heads: [] };
      if (type === 'gsheet') { s.url = String(b.url || '').trim(); liveUrl(s.url);
        // remember which Google file + tab this is, so the extension and a second add reuse it instead of making a copy
        s.ssId = ssOf(s); s.gid = gidOf(s) || '0';
        const dup = s.ssId && db.sources.find(x => x.bid === p.id && x.type === 'gsheet' && x.status !== 'disconnected' && ssOf(x) === s.ssId && (gidOf(x) || '0') === s.gid);
        need(!dup, 409, 'This Google Sheet tab is already connected' + (dup ? ` (“${dup.name}${dup.ws ? ' – ' + dup.ws : ''}”)` : '') + ' — use Sync on it instead of adding it again'); const m = await pullGsheet(s); stage(s, m[0], m.slice(1)); s.lastSync = now(); s.health = 'ok'; const nm = await gsNames(s.url); if (!String(b.name || '').trim()) { s.name = (nm && nm.file) || 'Google Sheet'; s.autoName = true; } else if (!b.into && !String(b.ws || '').trim()) s.tabName = s.name; if (!b.ws) { s.ws = (nm && nm.tab) || ((s.url.match(/gid=(\d+)/) || [])[1] ? 'Tab gid ' + s.url.match(/gid=(\d+)/)[1] : 'First tab'); s.autoWs = true; }
        if (b.every !== undefined && b.every !== '' && b.every !== null) { const ev = +b.every; need(SYNC_EVERY.includes(ev), 400, 'Choose how often to check'); s.every = ev; } }
      else { need(Array.isArray(b.heads) && b.heads.length, 400, 'The file has no column headings'); stage(s, b.heads, b.rows); }
      const sh0 = db.sheets.find(x => x.id === b.sheetId && x.businessId === p.id) || db.sheets.find(x => x.businessId === p.id && sheetPerm(u, x) === 'edit');
      if (sh0) s.sheetId = sh0.id;
      s.map = {};   // every column is connected by hand and confirmed (no guessing)
      if (s.type === 'gsheet' && b.into) { const t = sheet(b.into); need(t && t.businessId === p.id, 400, 'Choose a tab of this business'); need(sheetPerm(u, t) === 'edit', 403, 'You need edit access to that tab'); s.tab = t.id; t.gsrc = t.gsrc || s.id; }
      if (s.type === 'gsheet') { mirrorToSheet(s, u, null, true); const bb = biz(p.id), ss = ssOf(s); if (bb && bb.gone && ss) bb.gone = bb.gone.filter(k => !k.startsWith(ss + ':')); }
      db.sources.unshift(s); srcHist(s, u, 'upload', `${s.rows.length} rows · ${s.heads.length} columns` + (s.truncated ? ` (only the first ${SRC_MAX_ROWS} rows were kept)` : ''));
      return { source: pubSrc(s) };
    }
    on('GET', '/sources/:id', (u, p, b, q) => { const s = srcSee(u, src(p.id)); const o = pubSrc(s); const off = Math.max(0, +q.get('off') || 0), lim = Math.min(1000, +q.get('lim') || 200), term = String(q.get('q') || '').toLowerCase().trim();
      let idx = s.rows.map((_, i) => i); if (term) idx = idx.filter(i => s.rows[i].v.some(x => String(x).toLowerCase().includes(term)));
      o.match = idx.length; o.page = idx.slice(off, off + lim).map(i => ({ i, v: s.rows[i].v })); o.state = mapState(s); return o; });
    on('PUT', '/sources/:id', (u, p, b) => {
      const s = srcSee(u, src(p.id));
      if (b.name !== undefined) s.name = String(b.name || s.name).trim().slice(0, 120);
      if (b.sheetId !== undefined) { const sh = sheet(b.sheetId); need(sh && sh.businessId === s.bid, 400, 'Choose a sheet of this business'); need(sheetPerm(u, sh) === 'edit', 403, 'You need edit access to that sheet'); s.sheetId = sh.id; }
      if (b.idCol !== undefined) { const n = Number(b.idCol); s.idCol = Number.isInteger(n) && n >= 0 && n < s.heads.length ? n : -1; }
      const sh = sheet(s.sheetId);
      if (b.map && typeof b.map === 'object') { const m = {}, mask = sh ? colMask(u, sh) : { hide: [], view: [] };
        for (const h of s.heads) { const t = b.map[h]; if (!t) continue; if (t === 'skip') { m[h] = 'skip'; continue; } need(validTarget(t, sh), 400, `“${t}” is not a master sheet column`); need(t === 'crmId' || !mask.hide.includes(t), 403, `You cannot map into ${targetLabel(t, sh)} — that column is hidden for you`); m[h] = t; }
        s.map = m; }
      if (b.extra && typeof b.extra === 'object') { const x = {}; for (const h of s.heads) if (['ignore', 'keep', 'field'].includes(b.extra[h])) x[h] = b.extra[h]; if (Object.values(x).includes('field')) need(canManage(u, s.bid), 403, 'Only the business admin can add new CRM fields'); s.extra = x; }
      if (Array.isArray(b.merge)) s.merge = b.merge.filter(t => MERGEABLE.includes(t));
      if (b.auto !== undefined) { need(canManage(u, s.bid), 403, 'Only the business admin can change sync settings'); s.auto = !!b.auto; }
      if (b.every !== undefined) { need(canManage(u, s.bid), 403, 'Only the business admin can change sync settings'); const ev = +b.every; need(SYNC_EVERY.includes(ev), 400, 'Choose how often to check'); s.every = ev; srcHist(s, u, 'status', ev ? 'Auto-update every ' + everyLabel(ev) : 'Auto-update turned off'); }
      if (b.autoMode !== undefined) { need(canManage(u, s.bid), 403, 'Only the business admin can change sync settings'); s.autoMode = ['append', 'update', 'skip'].includes(b.autoMode) ? b.autoMode : 'update'; }
      if (b.status !== undefined) { need(canManage(u, s.bid), 403, 'Only the business admin can pause, resume or disconnect'); need(['connected', 'paused', 'disconnected'].includes(b.status), 400, 'Unknown status'); s.status = b.status; srcHist(s, u, 'status', 'Connection ' + b.status); }
      if (b.url !== undefined && s.type === 'gsheet') { need(canManage(u, s.bid), 403, 'Only the business admin can change the link'); liveUrl(b.url); s.url = String(b.url).trim(); }
      if (b.copyFrom) { const o = src(b.copyFrom); need(o && o.bid === s.bid && o.id !== s.id, 400, 'Choose another tab of this business'); const m2 = { ...(s.map || {}) }, x2 = { ...(s.extra || {}) }, cp = [];
        for (const h of s.heads) { if (!o.heads.includes(h)) continue; const t = (o.map || {})[h]; if (t && (t === 'skip' || validTarget(t, sh)) && !(t !== 'skip' && Object.entries(m2).some(([k, v]) => k !== h && v === t))) { m2[h] = t; delete x2[h]; cp.push(h); } else if ((o.extra || {})[h] && !(o.extra[h] === 'field' && !canManage(u, s.bid))) { x2[h] = o.extra[h]; delete m2[h]; cp.push(h); } }
        s.map = m2; s.extra = x2; s.copied = cp; }
      else if (b.map || b.extra) { const ch = new Set(Object.keys(b.map || {}).concat(Object.keys(b.extra || {}))); s.copied = (s.copied || []).filter(h => !ch.has(h) || ((b.map || {})[h] === (s.map || {})[h])); }
      if (b.suggest) { const keep = s.map || {}; s.map = suggest(s.bid, s.heads, sh, s.rows); for (const h in keep) if (!s.map[h] && keep[h] === 'skip') s.map[h] = 'skip'; }
      if (s.pending) { s.pending.added = s.pending.added.filter(h => !(s.map || {})[h] && !(s.extra || {})[h]); if (b.dismissRemoved) s.pending.removed = []; }
      return { source: pubSrc(s), state: mapState(s) };
    });
    on('POST', '/sources/:id/version', (u, p, b) => {
      const s = srcSee(u, src(p.id)); need(s.type !== 'gsheet', 400, 'Google Sheets update themselves — use Sync now');
      need(Array.isArray(b.heads) && b.heads.length, 400, 'The file has no column headings');
      const ch = restage(s, b.heads, b.rows, u); if (b.name) s.name = String(b.name).slice(0, 120);
      srcHist(s, u, 'upload', `New version uploaded: ${s.rows.length} rows · ${s.heads.length} columns` + ch.msg);
      return { source: pubSrc(s), state: mapState(s), changes: ch };
    });
    on('POST', '/sources/:id/renames', (u, p, b) => {
      const s = srcSee(u, src(p.id)); const P = s.pending || { added: [], removed: [], renames: [] };
      for (const x of (b.accept || [])) { const r = P.renames.find(y => y.from === x.from && y.to === x.to); if (!r || !s.heads.includes(r.to)) continue;
        const t = (s.lost || {})[r.from]; if (t) { const sh = sheet(s.sheetId); if (validTarget(t, sh) && !Object.values(s.map).includes(t)) s.map[r.to] = t; delete s.lost[r.from]; }
        P.renames = P.renames.filter(y => y !== r); P.added = P.added.filter(h => h !== r.to); P.removed = P.removed.filter(h => h !== r.from); srcHist(s, u, 'columns', `Rename confirmed: ${r.from} → ${r.to}`); }
      for (const x of (b.reject || [])) { const r = P.renames.find(y => y.from === x.from && y.to === x.to); if (!r) continue; P.renames = P.renames.filter(y => y !== r); if (!P.added.includes(r.to) && !s.map[r.to]) P.added.push(r.to); if (!P.removed.includes(r.from)) P.removed.push(r.from); }
      s.pending = P; return { source: pubSrc(s), state: mapState(s) };
    });
    on('POST', '/sources/:id/confirm', (u, p) => {
      const s = srcSee(u, src(p.id)); need(canWork(u, s.bid), 403, 'Only the business admin or a manager can confirm column connections');
      const ms = mapState(s); need(ms.state === 'Mapped', 400, 'Fix first: ' + ms.issues.filter(x => x.kind !== 'type').map(x => x.msg).join('; '));
      const und = undecided(s); need(!und.length, 400, `Decide every column first (connect, keep in source, ignore or new field): ${und.join(', ')}`);
      need(!((s.pending || {}).renames || []).length, 400, 'Answer the rename question first');
      s.conf = { at: now(), by: u.name, uid: u.id, sig: confSig(s) }; s.copied = []; if (s.pending) { s.pending.added = []; s.pending.removed = []; }
      srcHist(s, u, 'confirm', 'Column connections confirmed'); return { source: pubSrc(s), state: mapState(s) };
    });
    on('POST', '/sources/:id/unconfirm', (u, p) => { const s = srcSee(u, src(p.id)); need(canWork(u, s.bid), 403, 'Not allowed'); s.conf = null; srcHist(s, u, 'confirm', 'Confirmation removed'); return { source: pubSrc(s), state: mapState(s) }; });
    // Google Sheets extension (Apps Script): one key per business; each tab becomes its own source
    on('POST', '/businesses/:id/pushkey', (u, p, b) => { const bb = manage(u, p.id); if (!bb.pushKey || b.renew) bb.pushKey = 'pk_' + uid() + uid() + uid(); return { key: bb.pushKey, last: bb.pushAt || null }; });
    on('GET', '/businesses/:id/pushkey', (u, p) => { const bb = manage(u, p.id); return { key: bb.pushKey || '', last: bb.pushAt || null }; });
    on('POST', '/sources/:id/preview', (u, p, b) => { const s = srcSee(u, src(p.id)); const P = planImport(u, s, b); return previewOut(s, P, Math.min(500, +b.limit || 200)); });
    on('POST', '/sources/:id/import', (u, p, b) => {
      const s = srcSee(u, src(p.id)); need(b.confirm === true, 400, 'Confirm the import first');
      need(s.status !== 'disconnected', 400, 'This source is disconnected');
      const P = planImport(u, s, b); need(P.cnt.add + P.cnt.update + P.cnt.link > 0, 400, 'Nothing to import — every row is skipped, failed or waiting for review');
      return commitImport(u, s, P, b);
    });
    on('POST', '/sources/:id/sync', async (u, p, b) => { const s = src(p.id); need(s, 404, 'Source sheet not found'); if (u.id !== 'system') { srcSee(u, s); need(canManage(u, s.bid), 403, 'Only the business admin can sync connected sheets'); } else if (s.status !== 'connected') return { skipped: true }; return syncSource(u, s, b || {}); });
    // Delete a connected sheet for good: the source, its own tab and every row that came from it.
    // It is remembered as removed so auto-sync / the Google Sheets extension cannot bring it back
    // (it only comes back if an admin connects the same sheet again).
    function killSource(s, dropTab) {
      const bb = biz(s.bid), ss = ssOf(s);
      if (bb && ss) { bb.gone = (bb.gone || []).filter(k => k !== ss + ':' + gidOf(s)); bb.gone.push(ss + ':' + gidOf(s)); if (bb.gone.length > 500) bb.gone = bb.gone.slice(-500); }
      const tab = dropTab && s.tab && sheet(s.tab), tabId = tab && tab.source === 'gsheet' && tab.gsrc === s.id ? tab.id : '';
      const before = db.rows.length;
      db.rows = db.rows.filter(r => !(r.src && r.src.c === s.id) && !(tabId && r.sheetId === tabId));
      if (tabId) { db.sheets = db.sheets.filter(x => x.id !== tabId); if (db.snaps) delete db.snaps[tabId]; if (bb && bb.web && bb.web.sheetId === tabId) bb.web.sheetId = ''; }
      db.sheets.forEach(x => { if (x.gsrc === s.id) delete x.gsrc; });
      db.sources = db.sources.filter(x => x.id !== s.id);
      return { removedRows: before - db.rows.length, removedTab: tabId || null };
    }
    const isGone = (bid, ss, gid) => { const bb = biz(bid); return !!(bb && bb.gone && (bb.gone.includes(ss + ':' + gid) || bb.gone.includes(ss + ':'))); };
    on('DELETE', '/sources/:id', (u, p) => { const s = srcSee(u, src(p.id)); need(canManage(u, s.bid), 403, 'Only the business admin can remove a source sheet');
      return { ok: true, ...killSource(s, true) }; });
    on('POST', '/imports/:id/rollback', (u, p) => {
      const tx = db.imports.find(x => x.id === p.id); need(tx, 404, 'Import not found'); see(u, tx.bid); need(canWork(u, tx.bid), 403, 'Only the business admin or a manager can roll back an import');
      need(!tx.rolledBack, 400, 'This import was already rolled back');
      const later = db.imports.find(x => x.srcId === tx.srcId && x.at > tx.at && !x.rolledBack); need(!later, 400, 'Roll back the newer import from this source first');
      const rm = new Set(tx.created), gone = db.rows.filter(r => rm.has(r.id)), removed = gone.length; if (removed) trashRows(gone, u);
      let restored = 0; for (const x of tx.updated) { const r = row(x.id); if (!r) continue; const keepLog = r.log; Object.keys(r).forEach(k => delete r[k]); Object.assign(r, x.before); r.log = keepLog; log(r, u, 'Import rolled back'); r.updated = now(); restored++; }
      tx.rolledBack = { at: now(), by: u.name, removed, restored }; tx.updated = []; tx.created = [];
      const s = src(tx.srcId); if (s) srcHist(s, u, 'rollback', `Rolled back import: ${removed} removed, ${restored} restored`);
      const sh = sheet(tx.sheetId); if (sh) sh.updated = now();
      return { ok: true, removed, restored, rows: db.rows.filter(r => r.businessId === tx.bid && (r.sheetId === tx.sheetId)) };
    });
    on('GET', '/businesses/:id/maptpl', (u, p) => { see(u, p.id); need(canImportBiz(u, p.id), 403, 'No access'); return { tpl: db.mapTpl[p.id] || {} }; });
    on('PUT', '/businesses/:id/maptpl', (u, p, b) => { manage(u, p.id); const t = {}; for (const k in (b.tpl || {})) { const x = String(b.tpl[k]); if (MF[x] || x.startsWith('d:')) t[nh(k)] = x; } db.mapTpl[p.id] = t; return { tpl: t }; });
    ACT.unshift([/^POST \/businesses\/[^/]+\/sources$/, b => 'Added source sheet ' + (b.name || b.url || '')], [/^POST \/sources\/[^/]+\/import$/, b => 'Imported a source sheet into the master sheet (' + (b.mode || 'append') + ')'], [/^POST \/sources\/[^/]+\/sync$/, 'Synced a connected Google Sheet'], [/^POST \/sources\/[^/]+\/preview$/, 'Previewed an import'], [/^PUT \/sources\//, 'Changed source sheet mapping / settings'], [/^DELETE \/sources\//, 'Removed a source sheet'], [/^POST \/imports\/[^/]+\/rollback$/, 'Rolled back an import']);

    // ---------- v10: every sheet tab connects to the master sheet by its own column connections ----------
    // sh.master = { on: bool, raw: bool, map: { colId: masterField }, conf: { at, by, uid } }. No sh.master = an older sheet: in the master sheet as before.
    const inMaster = sh => !sh || !sh.master || sh.master.on !== false;
    // once a sheet is connected, it shows the master working columns (POC, Status, Source, Priority, Next follow-up) next to its own,
    // unless its own columns already feed them. Done once per sheet, so a column hidden later stays hidden.
    function showMasterCols(sh) {
      if (!sh || !sh.master || !sh.master.on || !sh.master.raw || sh.mShown) return;
      const fed = new Set(Object.values(sh.master.map || {})), add = ['owner', 'status', 'source', 'priority', 'followUp'].filter(k => !fed.has(k));
      sh.hidden = (sh.hidden || []).filter(k => !add.includes(k));
      if (Array.isArray(sh.order) && sh.order.length) sh.order = [...sh.order.filter(k => !add.includes(k)), ...add];
      sh.mShown = true;
    }
    db.sheets.forEach(showMasterCols);   // sheets that were connected before this update
    // rows from before the Edited column: take first / last person from the row's activity log
    db.rows.forEach(r => { if (r.cBy || !Array.isArray(r.log) || !r.log.length) return; const pp = r.log.filter(x => x.by && x.by !== 'System' && x.by !== 'Automation' && x.by !== 'Auto-sync'); const f = r.log[r.log.length - 1], l = pp[0]; r.cBy = f.by || ''; r.cAt = f.t || r.added || null; if (l) { r.eBy = l.by; r.eAt = l.t; } });
    const SET_FIELD = (r, f, v, u, bid) => {
      // a repeat that went to the first lead's person is not taken away again by the name in its Google Sheet; a person can still change it
      if (f === 'owner' && u && u.id === 'system' && r.owner && r.status === 'Repeated' && r.asg && r.asg.how === 'Repeat of an earlier lead') return;
      if (f === 'owner') { const o = v ? (ownerFrom(v, bid) || '') : ''; if (o !== r.owner) { r.owner = o; r.asg = { by: '', at: now(), how: o ? 'From Google Sheet' : 'Unassigned' }; } return; }
      if (['added', 'followUp', 'closed'].includes(f)) { const t = v == null || v === '' ? null : typeof v === 'number' ? v : parseTime(v); if (f === 'added') { if (t) r.added = t; } else r[f] = t; return; }
      if (f === 'price' || f === 'budget') { r[f] = num(v); return; }
      if (f === 'status') { const x = normStatus(v); r.status = x || r.status || 'New'; return; }
      if (f === 'priority') { const x = normPrio(v); r.priority = x || r.priority || 'Warm'; return; }
      if (f === 'color') { const lb = (biz(bid) || {}).labels || {}; const k = COLORS.find(c => c === String(v || '').toLowerCase() || String(lb[c] || '').toLowerCase() === String(v || '').toLowerCase()); r.color = k || ''; return; }
      if (['name', 'phone', 'email', 'source', 'notes'].includes(f)) r[f] = String(v ?? '');
    };
    // copy connected sheet columns into the master fields of one row; returns problems found
    // `only` = the sheet columns that changed; the other connected columns keep their master values
    function masterApply(sh, r, u, only) {
      const m = sh.master; if (!m || !m.raw || !m.map) return 0; let bad = 0;
      for (const cid in m.map) { if (only && !only.includes(cid)) continue; const f = m.map[cid]; if (f && f.startsWith('m:')) { r.m = r.m || {}; r.m[f.slice(2)] = (r.data || {})[cid] ?? ''; continue; } if (!MF[f] || f === 'crmId') continue; const x = (r.data || {})[cid];
        if (x == null || x === '') { if (['name', 'phone', 'email', 'notes'].includes(f)) r[f] = ''; continue; }
        const ck = checkVal(MF[f][2], x, r.businessId); if (!ck.ok) { bad++; if (['name', 'notes', 'source'].includes(f)) SET_FIELD(r, f, x, u, r.businessId); continue; }
        SET_FIELD(r, f, ck.v, u, r.businessId); }
      if (['Won', 'Lost'].includes(r.status) && !r.closed) r.closed = now();
      try { fixDates(r); } catch (e) {}
      return bad;
    }
    // a master field edited (in the master sheet or record panel) is written back into its sheet column
    // `chg` = the master columns that changed: { id: old value } for automatic changes, { id: true } when a person set or cleared it.
    // Text typed in the sheet is only replaced by a value a person chose, or when the cell still holds the old automatic value; it is never emptied by itself.
    function masterBack(sh, r, keys, chg) {
      const m = sh && sh.master; if (!m || !m.raw || !m.map) return; r.data = r.data || {};
      for (const cid in m.map) { const f = m.map[cid]; if (f && f.startsWith('m:')) { if (keys.includes('m')) { const id = f.slice(2), nv = (r.m || {})[id] ?? '', cv = r.data[cid], c = chg && Object.prototype.hasOwnProperty.call(chg, id) ? chg[id] : null; if (c === true || (!emptyV(nv) && (emptyV(cv) || (c != null && String(cv) === String(c))))) r.data[cid] = nv; } continue; } if (!keys.includes(f)) continue; const v = r[f];
        r.data[cid] = v == null ? '' : f === 'owner' ? uname(v) : ['added', 'followUp', 'closed'].includes(f) ? (v ? new Date(v).toISOString().slice(0, 16).replace('T', ' ') : '') : v; }
    }
    // master columns: extra columns of the master sheet, shared by every sheet's connections (business admin)
    on('PUT', '/businesses/:id/master-cols', (u, p, b) => {
      const bb = manage(u, p.id), prev = bb.masterCols || [], out = [], seen = new Set();
      for (const c of (Array.isArray(b.cols) ? b.cols : []).slice(0, 100)) { const name = String(c.name || '').trim().slice(0, 60); if (!name) continue;
        need(!MASTER_FIELDS.some(f => f[1].toLowerCase() === name.toLowerCase()) && !seen.has(name.toLowerCase()), 400, `“${name}” is already a master column`); seen.add(name.toLowerCase());
        const old = c.id && prev.find(x => x.id === c.id); const o = { id: old ? old.id : 'mc' + uid(), name, type: ['text', 'number', 'price', 'date', 'select'].includes(c.type) ? c.type : 'text' }; if (old && old.fx) o.fx = old.fx;
        if (o.type === 'select') { const ops = (Array.isArray(c.options) ? c.options : String(c.options || '').split(',')).map(x => String(x).trim().slice(0, 60)).filter(Boolean); o.options = [...new Set(ops)].slice(0, 100); need(o.options.length || (old && old.fx), 400, `Add at least one option for the dropdown “${name}”`);
          const kw = c.kw && typeof c.kw === 'object' ? c.kw : old && old.kw; if (kw) { o.kw = {}; for (const op of o.options) if (kw[op] != null) o.kw[op] = String(Array.isArray(kw[op]) ? kw[op].join(',') : kw[op]).slice(0, 1000) || op.toLowerCase(); }
          o.auto = c.auto !== undefined ? !!c.auto : old ? old.auto !== false : true; } out.push(o); }
      for (const x of prev) if (x.fx && !out.some(y => y.id === x.id)) out.push(x); // fixed columns cannot be deleted
      const gone = prev.filter(x => !out.some(y => y.id === x.id)).map(x => 'm:' + x.id);
      if (gone.length) db.sheets.forEach(sh => { if (sh.businessId === bb.id && sh.master && sh.master.map) for (const c in sh.master.map) if (gone.includes(sh.master.map[c])) delete sh.master.map[c]; });
      bb.masterCols = out; return { masterCols: out };
    });
    // import a file worksheet as its own sheet tab, with the original column names, not yet in the master sheet
    // add file rows (arrays in the sheet's column order) to an imported sheet tab
    function appendRaw(u, sh, rows, fromFile) {
      const cols = sh.columns, hl = cols.map(c => c.name.toLowerCase().replace(/ \(\d+\)$/, '')); let pos = db.rows.reduce((m, r) => r.sheetId === sh.id && r.pos > m ? r.pos : m, 0), added = 0;
      for (const row of (Array.isArray(rows) ? rows : []).slice(0, 50000)) {
        if (!Array.isArray(row)) continue; const v = cols.map((_, i) => String(row[i] ?? '').trim()); if (!v.some(Boolean)) continue;
        if (v.every((x, i) => !x || x.toLowerCase() === hl[i])) continue;   // repeated header row
        const data = {}; cols.forEach((c, i) => { if (v[i]) data[c.id] = v[i]; });
        const r = { id: uid(), sheetId: sh.id, businessId: sh.businessId, name: '', phone: '', email: '', source: fromFile ? 'Excel / Sheets' : 'Import', status: 'New', priority: 'Warm', color: '', owner: canWork(u, sh.businessId) ? '' : u.id, added: now(), followUp: null, closed: null, price: null, budget: null, notes: '', data, ref: '', log: [], updated: now(), pos: ++pos };
        if (u && u.name) { r.cBy = r.eBy = u.name; r.cAt = r.eAt = now(); } log(r, u, `Imported into “${sh.name}” (not in the master sheet until the sheet is connected)`); db.rows.push(r); added++;
      }
      sh.updated = now(); return added;
    }
    on('POST', '/sheets/:id/append-raw', (u, p, b) => {
      const sh = sheet(p.id); need(sh, 404, 'Sheet not found'); see(u, sh.businessId); need(canImportBiz(u, sh.businessId), 403, 'You do not have permission to import data for this business'); need(sh.source === 'import', 400, 'Only imported sheets');
      const key = String(b.key || '').slice(0, 80); sh.impParts = sh.impParts || []; if (key && sh.impParts.includes(key)) return { rows: [], added: 0, dup: true };
      const before = new Set(db.rows.filter(r => r.sheetId === sh.id).map(r => r.id)), added = appendRaw(u, sh, b.rows, true); if (key) { sh.impParts.push(key); if (sh.impParts.length > 400) sh.impParts = sh.impParts.slice(-400); }
      return { rows: db.rows.filter(r => r.sheetId === sh.id && !before.has(r.id)), added };
    });
    function rawSheet(u, bid, b) {
      const p = { id: bid };
      // the same import sent twice (double click, slow network retry) creates only one sheet
      const key = b.key ? String(b.key).slice(0, 80) : '';
      if (key) { const old = db.sheets.find(x => x.businessId === bid && x.impKey === key); if (old) return { sheet: old, rows: [], added: 0, dup: true }; }
      const heads0 = (Array.isArray(b.heads) ? b.heads : []).slice(0, 200).map((h, i) => String(h ?? '').trim() || 'Column ' + (i + 1)); need(heads0.length, 400, 'The file has no column headings');
      const seen = {}, heads = heads0.map(h => { const k = h.toLowerCase(); seen[k] = (seen[k] || 0) + 1; return seen[k] > 1 ? `${h} (${seen[k]})` : h; });
      let name = String(b.name || 'Imported sheet').trim().slice(0, 80) || 'Imported sheet', n = 2; const base = name; while (db.sheets.some(x => x.businessId === p.id && x.name.toLowerCase() === name.toLowerCase())) name = `${base} (${n++})`;
      const cols = heads.map(h => ({ id: 'c' + uid(), name: h, type: 'text' }));
      const sh = { id: uid(), businessId: p.id, name, category: String(b.category || 'Imported').trim() || 'Imported', columns: cols, labels: {}, hidden: BUILTIN.slice(), widths: {}, order: cols.map(c => 'd:' + c.id), bin: [], access: { view: [], edit: [] }, created: now(), updated: now(), source: 'import', file: String(b.file || '').slice(0, 120), ws: String(b.ws || '').slice(0, 120),
        master: { on: false, raw: true, map: {} } };
      if (!canWork(u, p.id)) sh.access.edit = [u.id];
      if (key) sh.impKey = key;
      sh.createdBy = u.id; sh.createdByName = u.name;
      db.sheets.push(sh);
      const added = appendRaw(u, sh, b.rows, !!b.file);
      return { sheet: sh, rows: db.rows.filter(r => r.sheetId === sh.id), added };
    }
    on('POST', '/businesses/:id/import-sheet', (u, p, b) => { see(u, p.id); need(canImportBiz(u, p.id), 403, 'You do not have permission to import data for this business'); return rawSheet(u, p.id, b); });
    // turn an older staged upload into its own sheet tab (not connected to the master sheet), then remove the staged copy
    on('POST', '/sources/:id/to-sheet', (u, p) => {
      const s = srcSee(u, src(p.id)); need(s.type !== 'gsheet', 400, 'Google Sheets already have their own sheet tab');
      const out = rawSheet(u, s.bid, { name: s.name.replace(/\.[^.]+$/, '') + (s.ws ? ' – ' + s.ws : ''), file: s.name, ws: s.ws, category: 'Imported', heads: s.heads, rows: s.rows.map(r => r.v) });
      db.sources = db.sources.filter(x => x.id !== s.id);
      return out;
    });
    // save / confirm / change / disconnect a sheet's master connection
    on('PUT', '/sheets/:id/master', (u, p, b) => {
      const sh = sheet(p.id); need(sh, 404, 'Sheet not found'); work(u, sh.businessId);
      const m = sh.master = sh.master || { on: true, raw: false, map: {} };
      if (b.on === false) { m.on = false; m.off = { at: now(), by: u.name }; return { sheet: sh, rows: [] }; }
      if (!m.raw) { m.on = true; m.conf = { at: now(), by: u.name, uid: u.id }; return { sheet: sh, rows: [] }; }   // sheet already uses the master columns
      const map = {}, used = {};
      for (const cid in (b.map || {})) { const f = b.map[cid]; if (!f) continue; need(sh.columns.some(c => c.id === cid), 400, 'Unknown sheet column'); need((MF[f] && f !== 'crmId') || (f.startsWith('m:') && mcols(sh.businessId).some(c => c.id === f.slice(2))), 400, `“${f}” is not a master column`);
        need(!used[f], 400, `Two columns point to ${MF[f] ? MF[f][1] : targetLabel(f, sh)} — choose one`); used[f] = 1; map[cid] = f; }
      if (b.confirm) {
        need(used.name || used.phone || used.email, 400, 'Connect at least one of Name, Phone or Email');
        m.map = map; m.on = true; m.conf = { at: now(), by: u.name, uid: u.id }; showMasterCols(sh);
        let bad = 0, n = 0; const rs = db.rows.filter(r => r.sheetId === sh.id);
        for (const r of rs) { bad += masterApply(sh, r, u); r.updated = now(); n++; }
        sh.updated = now(); return { sheet: sh, rows: rs, report: { rows: n, problems: bad } };
      }
      m.map = map; m.draft = true; return { sheet: sh, rows: [] };
    });
    function leadSheet(bid) { let sh = db.sheets.find(s => s.businessId === bid && s.source !== 'whatsapp') || db.sheets.find(s => s.businessId === bid);
      if (!sh) { sh = { id: uid(), businessId: bid, name: 'Leads', category: 'General', columns: [], labels: {}, hidden: [], widths: {}, order: [], bin: [], access: { view: [], edit: [] }, created: now(), updated: now() }; db.sheets.push(sh); } return sh; }
    const PUSH_USER = { id: 'system', name: 'Google Sheets extension', role: 'super', businessId: '' };
    // body: { ssId, ssName, url, tabs: [{ gid, name, heads:[…], rows:[[…]], full:bool, deleted:[crmId…] }] }
    function pushHook(key, body) { db.rev = (db.rev || 0) + 1; db.wAt = now();
      const bb = db.businesses.find(x => x.pushKey && x.pushKey === key); need(bb, 401, 'Unknown or old CRM key — copy the script again from Data sources');
      need(bb.status !== 'revoked' && bb.status !== 'paused', 403, 'This business is paused');
      const tabs = Array.isArray(body && body.tabs) ? body.tabs.slice(0, 30) : []; need(tabs.length, 400, 'No tabs sent');
      const ssId = String(body.ssId || '').slice(0, 80); need(ssId, 400, 'Missing spreadsheet id');
      const out = []; bb.pushAt = now();
      for (const t of tabs) {
        const gid = String(t.gid ?? ''), name = String(t.name || 'Sheet').slice(0, 120);
        const same = x => x.bid === bb.id && x.type === 'gsheet' && ssOf(x) === ssId && (gidOf(x) || '0') === (gid || '0');
        let s = db.sources.find(x => same(x) && x.status !== 'disconnected') || db.sources.find(same);
        if (!s && isGone(bb.id, ssId, gid)) { out.push({ gid, removed: true, msg: 'This sheet was deleted in the CRM — connect it again there to sync it' }); continue; }
        if (!s) {
          const sh0 = db.sheets.find(x => x.businessId === bb.id && x.source !== 'whatsapp');
          s = { id: 'src' + uid(), bid: bb.id, name: String(body.ssName || 'Google Sheet').slice(0, 120), ws: name, type: 'gsheet', url: String(body.url || '').slice(0, 400) + (gid ? '#gid=' + gid : ''), ssId, gid, status: 'connected', created: now(), by: 'Google Sheets extension', idCol: -1, map: {}, extra: {}, merge: [], hist: [], rows: [], heads: [], sheetId: sh0 ? sh0.id : '' };
          db.sources.unshift(s);
        }
        s.ws = name; s.pushAt = now();
        if (s.status !== 'connected') { out.push({ gid, source: s.id, paused: true }); continue; }
        const heads = Array.isArray(t.heads) ? t.heads.map(x => String(x ?? '')) : [];
        const rows = Array.isArray(t.rows) ? t.rows.slice(0, SRC_MAX_ROWS) : [];
        const sameHeads = s.heads.length && JSON.stringify(heads.filter(h => h.trim().toLowerCase() !== CRMID.toLowerCase()).map((h, i) => h.trim() || 'Column ' + (i + 1))) === JSON.stringify(s.heads.map(h => h.replace(/ \(\d+\)$/, '')));
        let changedRids = [];
        if (t.full || !sameHeads) {
          if (!t.full) { out.push({ gid, source: s.id, needFull: true }); continue; }
          const before = new Map(s.rows.map(r => [srcRid(s, r.v, r.rid), r.h]));
          restage(s, heads, rows, PUSH_USER);
          changedRids = s.rows.filter(r => before.get(srcRid(s, r.v, r.rid)) !== r.h).map(r => srcRid(s, r.v, r.rid));
        } else {
          // partial: upsert changed rows by CRM ID, drop deleted ones
          const tmp = { heads: [], rows: [] }; stage(tmp, heads, rows);
          const byRid = new Map(s.rows.map((r, i) => [r.rid, i]));
          for (const r of tmp.rows) { if (!r.rid) continue; const i = byRid.get(r.rid); if (i == null) { s.rows.push(r); byRid.set(r.rid, s.rows.length - 1); } else if (s.rows[i].h !== r.h) s.rows[i] = r; else continue; changedRids.push('g:' + r.rid); }
          const del = new Set((t.deleted || []).map(String)); if (del.size) { s.rows = s.rows.filter(r => !del.has(String(r.rid))); markGone(s, [...del].map(x => 'g:' + x), PUSH_USER); s.deleted = (s.deleted || 0) + del.size; const tab = s.tab && sheet(s.tab); if (tab) db.rows.forEach(r => { if (r.sheetId === tab.id && r.src && del.has(String(r.src.rid).replace(/^g:/, '')) && !r.src.gone) { r.src.gone = now(); log(r, PUSH_USER, 'Row deleted in Google Sheet — kept here'); } }); }
          s.hasIds = true; s.rowsAt = now();
        }
        s.lastSync = now(); s.health = 'ok';
        const mr = mirrorToSheet(s, PUSH_USER, t.full || !sameHeads ? null : new Set(changedRids), !!(t.full || !sameHeads));
        if (!t.full && sameHeads && (t.deleted || []).length) mirrorToSheet(s, PUSH_USER, new Set(), false);
        const shx = sheet(s.tab), live = !!(shx && shx.master && shx.master.on);
        const res = { gid, source: s.id, sheet: s.tab, changed: changedRids.length, added: mr.added, updated: mr.changed, waiting: live ? 0 : mr.added + mr.changed, msg: live ? '' : 'Saved in its sheet tab — connect the sheet to the master sheet in the CRM (Connect to master)' };
        out.push(res);
      }
      save(); return { ok: true, tabs: out };
    }
    // fixed master columns every business has (can be renamed and moved, not deleted)
    const FIXED_MC = [['date', 'Date', 'date'], ['business', 'Business', 'select', IND_OPTS, IND_KW], ['category', 'Category', 'select', []], ['product', 'Product / service', 'select', []], ['temp', 'Lead temperature', 'select', TEMP_OPTS]];
    function ensureFixed() {
      for (const bb of db.businesses) {
        const L = bb.masterCols = bb.masterCols || [];
        for (const [fx, name, type, ops, kw] of FIXED_MC) {
          const ex = L.find(c => c.fx === fx);
          if (ex) { if (ops && ex.type !== 'select') { ex.type = 'select'; ex.options = ops.slice(); if (kw) ex.kw = { ...kw }; } continue; }
          const same = L.find(c => !c.fx && String(c.name).trim().toLowerCase() === name.toLowerCase());
          if (same) { same.fx = fx; if (ops && same.type !== 'select') { same.type = 'select'; same.options = ops.slice(); } } else L.push({ id: 'fx_' + fx, name, type, fx, ...(ops ? { options: ops.slice() } : {}), ...(kw ? { kw: { ...kw } } : {}) });
        }
      }
    }
    function kwUpgrade() {
      if (db.kwMig >= 1) return; db.kwMig = 1;
      const known = new Set([...IND_OPTS, ...BIZ_CATS.flatMap(c => [...Object.keys(c.cats || {}), ...(c.prods || [])])]);
      for (const bb of db.businesses) { for (const c of bb.masterCols || []) { if (c.type !== 'select' || c.fx === 'temp') continue; c.kw = c.kw || {}; for (const o of c.options || []) if (known.has(o) && !(o in c.kw)) c.kw[o] = o.toLowerCase(); } try { detectAll(bb); } catch (e) {} }
      try { save(); } catch (e) {}
    }
    // upgrade 2: careful industry keywords; category template options get the tested keywords; same option in other casing ("website") is merged into the template one ("Website")
    // upgrade 3: WhatsApp contacts already in the CRM get their Date from when they first wrote
    function waDateUpgrade() {
      if (db.waDateMig >= 1) return; db.waDateMig = 1;
      for (const r of db.rows) { const sh = sheet(r.sheetId), b = biz(r.businessId); if (!b || !(String(r.ref || '').startsWith('wa:') || (sh && sh.source === 'whatsapp'))) continue; if (waDate(b, r, r.added || (r.wa && r.wa.at))) { if (sh && sh.master && sh.master.map) masterBack(sh, r, ['m']); } }
      try { save(); } catch (e) {}
    }
    function kwUpgrade2() {
      if (db.kwMig >= 2) return; kwUpgrade(); db.kwMig = 2;
      for (const bb of db.businesses) {
        const L = bb.masterCols || [], bz = L.find(c => c.fx === 'business'), ct = L.find(c => c.fx === 'category'), cat = BIZ_CATS.find(c => c.k === bb.mainCat);
        if (bz && bz.type === 'select') { if (!(bz.options || []).length) bz.options = IND_OPTS.slice(); bz.kw = bz.kw || {}; for (const o of bz.options) if (IND_KW[o]) bz.kw[o] = IND_KW[o]; }
        if (ct && ct.type === 'select' && cat && cat.cats) {
          const tpl = Object.keys(cat.cats), opts = ct.options || [], ren = {};
          for (const o of opts) { const t = tpl.find(x => x.toLowerCase() === String(o).toLowerCase() && x !== o); if (t) ren[o] = t; }
          ct.options = [...new Set([...opts.map(o => ren[o] || o), ...tpl])]; ct.kw = ct.kw || {}; for (const o in ren) delete ct.kw[o];
          for (const t of tpl) ct.kw[t] = cat.cats[t]; if (ct.auto === undefined) ct.auto = true;
          if (Object.keys(ren).length) for (const r of db.rows) if (r.businessId === bb.id && r.m && ren[r.m[ct.id]]) { r.m[ct.id] = ren[r.m[ct.id]]; const sh = sheet(r.sheetId); if (sh && sh.master && sh.master.map) masterBack(sh, r, ['m']); r.updated = now(); }
        }
        try { detectAll(bb); } catch (e) {}
      }
      try { save(); } catch (e) {}
    }
    async function handle(method, path, body, u) {
      try {
        ensureFixed(); kwUpgrade2(); waDateUpgrade(); dateUpgrade(); webUpgrade(); selUpgrade(); noteUpgrade(); asgUpgrade(); unasgUpgrade(); if (db.rcMig) { repBack(); repSwap(); repOwnUpgrade(); } if (!db.asnMig) { db.asnMig = 1; db.businesses.forEach(b => { if (b.assign && b.assign.mode === 'round') b.assign.mode = 'manual'; }); } dupFix(); dupUpgrade(); dupRename(); if (!db.rcMig) markRepeats(); phoneUpgrade(); autoMarkUpgrade();
        need(u, 401, 'Please sign in');
        const clean = path.split('?')[0].replace(/\/+$/, '') || '/';
        for (const [m, re, f] of R) {
          if (m !== method) continue; const mt = clean.match(re); if (!mt) continue;
          const bid = method !== 'GET' ? auditBiz(clean, body || {}) : '';
          const out = await f(u, mt.groups || {}, body || {}, new URLSearchParams(path.split('?')[1] || ''));
          if (method !== 'GET') { try { markRepeats(); } catch (e) {} audit(u, method, clean, body || {}, bid || auditBiz(clean, body || {})); db.rev = (db.rev || 0) + 1; db.wAt = now(); }
          if (method !== 'GET' || /meta|contacts/.test(clean)) save();
          return { status: 200, body: scrub(clone(out)) };
        }
        return { status: 404, body: { error: 'Not found: ' + method + ' ' + clean } };
      } catch (e) {
        return { status: e.status || 500, body: { error: e.message || 'Server error' } };
      }
    }
    /* ---------------- authentication (used by the Node server) ----------------
       ctx = { method, path, body, sid (raw cookie value), ip, ua, secure, origin, host }
       opt.check(pw, stored) / opt.hash(pw) / opt.sidKey(raw) may be async; opt.newSid() returns a random token. */
    const FAILS = new Map();
    const lockedFor = k => { const f = FAILS.get(k); return f && f.until > now() ? Math.ceil((f.until - now()) / 60000) : 0; };
    const failed = k => { const f = FAILS.get(k) || { n: 0, until: 0 }; f.n++; if (f.n >= 5) { f.until = now() + 15 * 60000; f.n = 0; } FAILS.set(k, f); if (FAILS.size > 5000) FAILS.clear(); };
    const sidKey = async raw => opt.sidKey ? 'h:' + await opt.sidKey(raw) : raw;
    const cookie = (v, maxAge, secure) => `sid=${v}; HttpOnly; SameSite=Lax; Path=/${maxAge != null ? '; Max-Age=' + maxAge : ''}${secure ? '; Secure' : ''}`;
    const bizBlocked = x => { if (!x || x.role === 'super') return ''; const b0 = biz(x.businessId); if (!x.businessId && x.role !== 'staff') return 'This login is not linked to a business'; if (x.businessId && !b0) return 'This business no longer exists'; if (b0 && b0.status === 'revoked') return 'Access for ' + b0.name + ' has been revoked. Contact RAREVO MEDIA.'; return ''; };
    async function sessionOf(ctx) {
      if (!ctx.sid) return null;
      db.sessions = db.sessions || {};
      const key = await sidKey(ctx.sid); let s = db.sessions[key], k = key;
      if (!s && db.sessions[ctx.sid]) { s = db.sessions[ctx.sid]; k = ctx.sid; }   // sessions made before tokens were hashed
      if (!s || s.exp < now()) return null;
      const x = userById(s.uid); if (!x || x.disabled || bizBlocked(x)) return null;
      if (!s.seen || now() - s.seen > 60000) s.seen = now();   // "last active" on the devices list
      return { u: x, s, key: k };
    }
    async function newSession(x, ctx, extra, hours) {
      const raw = opt.newSid ? opt.newSid() : uid() + uid() + uid();
      db.sessions = db.sessions || {};
      db.sessions[await sidKey(raw)] = { uid: x.id, at: now(), exp: now() + hours * 36e5, ip: String(ctx.ip || '').slice(0, 60), ua: String(ctx.ua || '').slice(0, 120), ...(extra || {}) };
      for (const k in db.sessions) if (db.sessions[k].exp < now()) delete db.sessions[k];
      return raw;
    }
    const csrfOk = ctx => { if (['GET', 'HEAD', 'OPTIONS'].includes(ctx.method) || !ctx.origin || !ctx.host) return true; try { return new URL(ctx.origin).host === ctx.host; } catch (e) { return false; } };
    const MUST_OK = /^\/(bootstrap|me|me\/password|logout|impersonate\/back)$/;
    // returns { status, body, cookie } for auth routes, { me, session } for a signed-in request, or { status: 401 }
    async function auth(ctx) {
      const { method, path } = ctx, body = ctx.body || {};
      if (!csrfOk(ctx)) return { status: 403, body: { error: 'Blocked: request came from another website' } };
      if (path === '/gates' && method === 'GET') {
        if (opt.listGates === false) return { status: 200, body: { gates: [], brand: pubBrand() } };
        return { status: 200, body: { brand: pubBrand(), gates: db.businesses.filter(b => b.status !== 'revoked').map(b => ({ name: b.name, slug: b.slug, color: b.color, industry: b.industry || '' })).sort((a, c) => a.name.localeCompare(c.name)) } };
      }
      if (path === '/login' && method === 'POST') {
        const login = String(body.login || body.email || '').trim().toLowerCase();
        const lk = login + '|' + String(ctx.ip || '').split(',')[0].trim(), lm = lockedFor(lk) || lockedFor(login + '|*');
        if (lm) return { status: 429, body: { error: `Too many wrong tries. Try again in ${lm} min.` } };
        const x = db.users.find(q => (q.username && q.username === login) || (q.email && q.email.toLowerCase() === login));
        const okPw = x && await (opt.check ? opt.check(String(body.password || ''), x.password) : false);
        if (!okPw) { failed(lk); failed(login + '|*'); return { status: 401, body: { error: 'Wrong login ID or password' } }; }
        if (body.gate) { const g = db.businesses.find(q => q.slug === body.gate); if (g && x.role !== 'super' && x.businessId !== g.id) { failed(lk); return { status: 401, body: { error: 'This login does not belong to ' + g.name } }; } }
        if (x.disabled) return { status: 403, body: { error: 'This login is blocked. Contact your business admin or RAREVO MEDIA.' } };
        const bb = bizBlocked(x); if (bb) return { status: 403, body: { error: bb } };
        FAILS.delete(lk);
        const remember = body.remember !== false && body.remember !== 'false';
        const raw = await newSession(x, ctx, null, remember ? 24 * 30 : 12);
        x.lastLogin = now(); x.logins = [{ at: now(), ip: String(ctx.ip || '').split(',')[0].trim().slice(0, 45), ua: String(ctx.ua || '').slice(0, 80) }, ...(x.logins || [])].slice(0, 20);
        audit(x, 'POST', '/login', {}, x.businessId || '');
        const note = body.category && body.category !== x.role ? 'Signed in as ' + x.role : '';
        save();
        return { status: 200, body: { me: pubUser(x), note }, cookie: cookie(raw, remember ? 30 * 86400 : null, ctx.secure) };
      }
      const ses = await sessionOf(ctx);
      if (!ses) return { status: 401, body: { error: 'Please sign in' } };
      const me = ses.u;
      if (path === '/logout' && method === 'POST') { delete db.sessions[ses.key]; save(); return { status: 200, body: { ok: true }, cookie: cookie('', 0, ctx.secure) }; }
      if (path === '/me' && method === 'GET') return { status: 200, body: { me: pubUser(me) } };
      if (path === '/me/sessions' && method === 'GET') return { status: 200, body: { current: String(ses.key).slice(-16), sessions: Object.entries(db.sessions).filter(([, s]) => s.uid === me.id && s.exp > now()).map(([k, s]) => ({ id: String(k).slice(-16), at: s.at || null, seen: s.seen || s.at || null, exp: s.exp, ip: s.ip || '', ua: s.ua || '', by: s.by || '' })).sort((a, c) => (c.seen || 0) - (a.seen || 0)) } };
      if (path === '/me/password' && method === 'PUT') {
        if (!(await opt.check(String(body.current || ''), me.password))) return { status: 400, body: { error: 'Current password is wrong' } };
        const pw = String(body.password || '');
        if (pw.length < 8) return { status: 400, body: { error: 'Use at least 8 characters' } };
        if (pw === String(body.current || '')) return { status: 400, body: { error: 'Choose a new password, not the one you were given' } };
        me.password = await opt.hash(pw); me.mustChange = false; me.pwAt = now();
        revokeSessions(me.id, ses.key); audit(me, 'PUT', '/me/password', {}, me.businessId || ''); save();
        return { status: 200, body: { ok: true } };
      }
      if (path === '/impersonate' && method === 'POST') {
        if (me.role !== 'super' || me.limited) return { status: 403, body: { error: 'Only the main system admin can do this' } };
        const t = userById(body.userId); if (!t) return { status: 404, body: { error: 'User not found' } };
        if (t.disabled) return { status: 400, body: { error: 'This login is blocked — unblock it first' } };
        const raw = await newSession(t, ctx, { back: ctx.sid, by: me.name, byId: me.id }, 8);
        ses.s.exp = Math.max(ses.s.exp, now() + 8 * 36e5);
        audit(me, 'POST', '/impersonate', { name: t.name, role: t.role }, t.businessId || '');
        save();
        return { status: 200, body: { ok: true }, cookie: cookie(raw, 8 * 3600, ctx.secure) };
      }
      if (path === '/impersonate/back' && method === 'POST') {
        const back = ses.s.back;
        if (!back) return { status: 400, body: { error: 'Not viewing as someone else' } };
        delete db.sessions[ses.key];
        const prev = await sessionOf({ sid: back }); save();
        if (!prev) return { status: 401, body: { error: 'Your admin session ended — please sign in again' }, cookie: cookie('', 0, ctx.secure) };
        return { status: 200, body: { ok: true }, cookie: cookie(back, Math.max(60, Math.round((prev.s.exp - now()) / 1000)), ctx.secure) };
      }
      if (me.mustChange && !ses.s.back && !MUST_OK.test(path)) return { status: 403, body: { error: 'Please set your own password first', mustChange: true } };
      return { me, session: ses.s, viewingAs: ses.s.back ? { by: ses.s.by || 'System admin' } : null };
    }

    // request counter: per day total and per route (ids folded to :id) — kept 14 days, shown on the system admin dashboard
    function countReq(method, path, m) {
      m = m || {}; const d = new Date(now() + 330 * 60000).toISOString().slice(0, 10), S2 = db.reqStats = db.reqStats || {}; const day = S2[d] = S2[d] || { n: 0, r: {} };
      day.n++; day.in = (day.in || 0) + (m.inB || 0); day.out = (day.out || 0) + (m.outB || 0);
      const k = method + ' ' + String(path).split('?')[0].replace(/\/(?=[^/]*\d)[A-Za-z0-9_-]{6,}/g, '/:id').slice(0, 60); day.r[k] = (day.r[k] || 0) + 1;
      const bk = m.bid || (m.uid ? 'system' : 'public'); day.b = day.b || {}; const bb = day.b[bk] = day.b[bk] || { n: 0, in: 0, out: 0 }; bb.n++; bb.in += m.inB || 0; bb.out += m.outB || 0;
      if (m.uid) { day.u = day.u || {}; const uu = day.u[m.uid] = day.u[m.uid] || { n: 0, out: 0 }; uu.n++; uu.out += m.outB || 0; }
      const ks = Object.keys(S2); if (ks.length > 90) ks.sort().slice(0, ks.length - 90).forEach(x => delete S2[x]);
      if (Object.keys(day.r).length > 300) { const top = Object.entries(day.r).sort((a, b) => b[1] - a[1]).slice(0, 150); day.r = Object.fromEntries(top); }
    }
    on('GET', '/system/stats', (u, p, b, q) => { need(isSuper(u), 403, 'Only system admins');
      const RS = db.reqStats || {}, keys = Object.keys(RS).sort(), dk = t => new Date(t + 330 * 60000).toISOString().slice(0, 10), tdk = dk(now());
      const rg = String((q && q.get('range')) || 'today'); let pick;
      if (rg === 'today') pick = [tdk]; else if (rg === 'yesterday') pick = [dk(now() - DAY)]; else { const n = Math.max(1, Math.min(90, +rg || 7)); pick = Array.from({ length: n }, (_, i) => dk(now() - i * DAY)); }
      const L = pick.map(k => RS[k]).filter(Boolean);
      const days = keys.map(d => ({ d, n: RS[d].n, in: RS[d].in || 0, out: RS[d].out || 0 }));
      const tot = L.reduce((o, d) => ({ n: o.n + d.n, in: o.in + (d.in || 0), out: o.out + (d.out || 0) }), { n: 0, in: 0, out: 0 });
      const B2 = {}, U2 = {}, R2 = {};
      L.forEach(d => { Object.entries(d.b || {}).forEach(([k, v]) => { const x = B2[k] = B2[k] || { n: 0, in: 0, out: 0 }; x.n += v.n; x.in += v.in; x.out += v.out; });
        Object.entries(d.u || {}).forEach(([k, v]) => { const x = U2[k] = U2[k] || { n: 0, out: 0 }; x.n += v.n; x.out += v.out; }); Object.entries(d.r || {}).forEach(([k, v]) => { R2[k] = (R2[k] || 0) + v; }); });
      const bName = k => k === 'system' ? 'System admins' : k === 'public' ? 'Public (forms, website, pushes)' : ((biz(k) || {}).name || 'Deleted business');
      const per = Object.entries(B2).map(([k, v]) => ({ id: k, name: bName(k), ...v, rows: db.rows.filter(r => r.businessId === k).length })).sort((a, c) => c.n - a.n);
      const users = Object.entries(U2).map(([id, v]) => { const x = userById(id); return { id, name: x ? x.name : 'Removed user', role: x ? x.role : '', biz: x && x.businessId ? (biz(x.businessId) || {}).name || '' : '', n: v.n, out: v.out }; }).sort((a, c) => c.n - a.n).slice(0, 25);
      return { range: rg, daysIn: pick.length, tot, host: opt.host || 'server', sys: opt.sysInfo ? opt.sysInfo() : null, containers: opt.containers ? opt.containers() : null, days, top: Object.entries(R2).sort((a, c) => c[1] - a[1]).slice(0, 15), per, users, counts: { rows: db.rows.length, trash: (db.trash || []).length, sheets: db.sheets.length, businesses: db.businesses.length, users: db.users.length } };
    });
    // one-time: leads whose POC came from a connected Google Sheet still said "Round-robin"
    if (!db.asgFix1 && Array.isArray(db.rows)) {
      db.rows.forEach(r => { if (!r.asg || r.asg.how !== 'Round-robin' || !r.owner || !r.src) return; const first = ((r.log || [])[0] || {}).text || '', m = first.match(/→ (.+)$/), was = m && (db.users.find(x => x.name === m[1].trim()) || {}).id;
        if (was && was !== r.owner) r.asg = { by: '', at: r.updated || r.asg.at, how: 'From Google Sheet' }; });
      db.asgFix1 = 1; if (opt && opt.save) try { opt.save(); } catch (e) {}
    }
    if (!db.asgFix2 && Array.isArray(db.rows)) { db.rows.forEach(r => { if (r.asg && r.asg.how === 'Round-robin' && !r.owner) r.asg = { by: '', at: r.asg.at, how: 'Unassigned' }; }); db.asgFix2 = 1; if (opt && opt.save) try { opt.save(); } catch (e) {} }
    // one-time: priority High / Medium / Low → Hot / Warm / Cold (rows, automation rules)
    if (!db.prioHWC && Array.isArray(db.rows)) {
      const m = x => PRIO_OLD[String(x || '').toLowerCase()] || x;
      db.rows.forEach(r => { if (r.priority) r.priority = m(r.priority); });
      (db.businesses || []).forEach(b => (b.rules || []).forEach(q => { if (q && q.act && q.act.priority) q.act.priority = m(q.act.priority); }));
      db.prioHWC = 1; if (opt && opt.save) try { opt.save(); } catch (e) {}
    }
    // leads that come in by themselves (website, forms, live links) are checked for the same number at once
    const marked = f => (...a) => { const done = x => { try { if (markRepeats()) save(); } catch (e) {} return x; }, x = f(...a); return x && typeof x.then === 'function' ? x.then(done) : done(x); };
    return { handle, db, collect: marked(collect), publicForm, publicSubmit: marked(publicSubmit), liveHook: marked(liveHook), pushHook: marked(pushHook), msCallback, auth, countReq };
  }

  const api = { slugify, normDate, createCore, IS_NOTE, hasComment, STATUSES, PRIOS, COLORS, ROLES, BUILTIN, uid, digits };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
