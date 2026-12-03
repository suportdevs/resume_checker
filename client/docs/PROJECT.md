# ResuScan প্রজেক্ট ডকুমেন্টেশন

ResuScan দিয়ে চাকরির আবেদন করার আগে নিজের CV পরীক্ষা, সংশোধন ও তৈরি করা যায়। **ATS (Applicant Tracking System)** হলো চাকরির আবেদন সংগ্রহ ও পর্যালোচনায় ব্যবহৃত সফটওয়্যার। এই প্রজেক্টে CV থেকে লেখা বের করে দেখা হয় সেটি কতটা পাঠযোগ্য, পরিচিত section আছে কি না এবং নির্দিষ্ট চাকরির বিবরণের সঙ্গে কী কী keyword মেলে।

## ১. কী, কেন এবং কখন ব্যবহার করবেন

| ফিচার | কখন ব্যবহার করবেন | কী সুবিধা পাবেন |
| --- | --- | --- |
| ATS Checker | CV তৈরি আছে এবং আবেদন করার আগে পরীক্ষা করতে চান | ০–১০০ স্কোর, সমস্যা অনুযায়ী করণীয় এবং parser যে লেখা পড়েছে তার preview |
| Job Description মিল | নির্দিষ্ট একটি চাকরিতে আবেদন করবেন | কোন keyword আছে ও কোনটি অনুপস্থিত, তা দেখে প্রাসঙ্গিক অভিজ্ঞতা তুলে ধরতে পারবেন |
| Resume Builder | নতুন CV তৈরি বা পুরোনো CV সম্পাদনা করবেন | Form, live A4 preview, Modern/Classic/Minimal template, accent color, autosave ও PDF/DOCX/TXT export |
| History | আগের scan আবার দেখতে চান | লগইন করে চালানো scan-এর রিপোর্ট আবার খোলা বা মুছে ফেলা যায় |
| Admin Panel | অ্যাপের ব্যবহার ও রেকর্ড পরিচালনা করতে হবে | ব্যবহারকারী ও scan-এর পরিসংখ্যান, role পরিবর্তন এবং রেকর্ড পরিচালনা |

স্কোরটি ResuScan-এর নিজস্ব নিয়ম অনুসারে দেয়া হয়। নিয়োগদাতার ATS-এর ফলাফল ব্যবহৃত সিস্টেম ও কনফিগারেশনের ওপর নির্ভর করে। নিয়মগুলো কোডে থাকায় ওজন ও শর্ত বোঝা এবং পরিবর্তন করা যায়। স্ক্যানের জন্য কোনো বাহ্যিক AI API বা API key লাগে না।

## ২. প্রজেক্ট ডায়াগ্রাম

```mermaid
flowchart LR
    U["ব্যবহারকারী"] --> C["Next.js ও React<br/>Checker, Builder, Report, Admin"]
    C -->|"HTTP ও Bearer JWT"| S["Express API"]
    S --> P["parse.js<br/>ফাইল থেকে লেখা"]
    P --> A["analyze.js<br/>স্কোর ও পরামর্শ"]
    S -->|"পেস্ট করা লেখা বা Builder-এর লেখা"| A
    A -->|"রিপোর্ট"| S
    S --> E["export.js<br/>PDF ও DOCX"]
    S <-->|"pg ও SQL"| D[("PostgreSQL<br/>users, resumes, analyses")]
    S -->|"JSON বা ফাইল"| C
```

Next.js App Router URL অনুযায়ী পেজ দেখায়। React form ও preview-এর state সামলায়, আর Tailwind CSS ভিজ্যুয়াল স্টাইল দেয়। Express ইনপুট গ্রহণ, লগইন যাচাই, বিশ্লেষণ এবং ডেটাবেসে লেখা নিয়ন্ত্রণ করে। আলাদা API থাকায় আপলোড করা ফাইল ও ডেটাবেস সংযোগ সার্ভারেই সামলানো যায়। PostgreSQL foreign key দিয়ে মালিকানা ধরে রাখে এবং JSONB-তে পরিবর্তনশীল CV ও রিপোর্ট রাখা যায়।

## ৩. ফোল্ডার ও গুরুত্বপূর্ণ ফাইল

```text
resume_ats_checker/
├── client/
│   ├── app/                 # URL অনুযায়ী পেজ, layout ও global CSS
│   ├── components/
│   │   ├── Analyzer.tsx     # ফাইল বা লেখা জমা দেওয়ার form
│   │   ├── Report.tsx       # স্কোর, keyword ও করণীয় দেখায়
│   │   └── builder/         # Editor, preview ও download menu
│   ├── docs/PROJECT.md       # Docs মেনুতে দেখানো Markdown
│   └── lib/
│       ├── api.ts           # API request, token ও report cache
│       ├── auth.tsx         # Frontend login state
│       └── resume.ts        # ResumeData type, default ও sample data
├── server/
│   ├── src/
│   │   ├── index.js         # Express, CORS, upload, health ও report routes
│   │   ├── parse.js         # PDF, DOCX ও TXT থেকে লেখা বের করে
│   │   ├── analyze.js       # নিয়ম, ওজন, স্কোর, সমস্যা ও পরামর্শ
│   │   ├── auth.js          # Registration, login ও permission middleware
│   │   ├── resumes.js       # Resume CRUD, duplicate, scan ও download
│   │   ├── export.js        # PDF ও DOCX তৈরি
│   │   ├── admin.js         # Admin queries ও routes
│   │   └── db.js            # সংযোগ, SQL schema এবং report queries
│   └── test/                # Analyzer, builder text ও export tests
├── docker-compose.yml       # Web, API ও PostgreSQL services
└── package.json             # Install, dev, test ও build commands
```

| ব্রাউজার পেজ | কাজ |
| --- | --- |
| `/` | CV ফাইল বা লেখা এবং ঐচ্ছিক job description দিয়ে scan |
| `/report/[id]` | একটি report দেখা ও Print থেকে PDF হিসেবে রাখা |
| `/register`, `/login`, `/account` | অ্যাকাউন্ট তৈরি, লগইন এবং নাম বা পাসওয়ার্ড পরিবর্তন |
| `/dashboard`, `/builder/[id]` | নিজের CV তালিকা, তৈরি ও সম্পাদনা |
| `/history` | নিজের সংরক্ষিত scan তালিকা |
| `/admin` | অ্যাডমিনের পরিসংখ্যান ও রেকর্ড পরিচালনা |
| `/docs` | বাংলা প্রজেক্ট ডকুমেন্টেশন |

## ৪. CV scan ধাপে ধাপে

1. Checker থেকে `POST /api/analyze`-এ multipart form যায়। ইনপুট `resume` ফাইল অথবা `resumeText`। সঙ্গে `jobDescription` ও `jobTitle` দেয়া যায়। উভয় CV ইনপুট থাকলে ফাইলটি ব্যবহৃত হয়।
2. Multer সর্বোচ্চ ৫ MiB-এর ফাইল memory-তে নেয়। `unpdf` PDF-এর text layer পড়ে, `mammoth` DOCX থেকে raw text বের করে এবং TXT UTF-8 হিসেবে পড়া হয়। মূল আপলোড ফাইল ডেটাবেসে রাখা হয় না। পেস্ট করা CV, job description ও job title যথাক্রমে ৫০,০০০, ২০,০০০ ও ১২০ অক্ষরে সীমিত।
3. `analyzeResume` লেখা line অনুযায়ী সাজায়। এরপর contact, section heading, skill, action verb, সংখ্যায় প্রকাশ করা ফলাফল এবং job description-এর keyword খোঁজে।
4. Analyzer ছয়টি বিভাগে স্কোর দেয়। রিপোর্টে score breakdown, শক্তি, গুরুত্ব অনুযায়ী সমস্যা ও সমাধান, rewrite উদাহরণ, keyword match এবং সর্বোচ্চ ৬,০০০ অক্ষরের extracted text থাকে। Image-only PDF-এর জন্য প্রকল্পে OCR নেই। লেখা অপাঠ্য হিসেবে ধরা পড়লে স্কোর সর্বোচ্চ ১৫।
5. PostgreSQL প্রস্তুত থাকলে `analyses`-এ রিপোর্ট সংরক্ষিত হয়। অতিথির রিপোর্টেও UUID থাকে, তবে তার `user_id` খালি থাকে। ডেটাবেস প্রস্তুত না থাকলে API `saved: false` ও `id: null` সহ ফলাফল পাঠায়। তখন ব্রাউজারের `sessionStorage` থেকে ওই সেশনে রিপোর্ট খোলা যায়।

### স্কোরের হিসাব

চারপাশের ফাঁকা জায়গা বাদ দিয়ে job description অন্তত ৫০ অক্ষর হলে Job Match-এর ওজন ব্যবহার হয়। প্রস্তুত CV text ৩০০ অক্ষরের কম হলে analyzer সেটিকে অপাঠ্য হিসেবে ধরে।

| বিভাগ | চাকরির বিবরণ থাকলে | চাকরির বিবরণ ছাড়া | কী পরীক্ষা হয় |
| --- | ---: | ---: | --- |
| Job Match / Skills Coverage | ৩০% | ১৫% | বিবরণের সঙ্গে keyword-এর মিল অথবা CV-তে চেনা skill |
| Impact & Content | ২৫% | ৩০% | Action verb, measurable result ও দুর্বল বাক্য |
| Structure | ১৫% | ২০% | Experience, Education, Skills-এর মতো পরিচিত heading |
| ATS Parseability | ১৫% | ১৫% | বের করা লেখার পাঠযোগ্যতা ও layout-এর ইঙ্গিত |
| Length & Brevity | ১০% | ১০% | লেখার দৈর্ঘ্য ও bullet কতটা সংক্ষিপ্ত |
| Contact Info | ৫% | ১০% | Email, phone, LinkedIn, location-এর মতো তথ্য |

প্রতি বিভাগের স্কোরকে তার ওজন দিয়ে গুণ করে যোগ করা হয় এবং নিকটতম পূর্ণসংখ্যায় round করা হয়। যেমন job match-এ ৮০ পেলে, চাকরির বিবরণসহ মোট স্কোরে ওই বিভাগের অবদান `80 × 0.30 = 24`। Grade হলো ৮৫–১০০ Excellent, ৭০–৮৪ Good, ৫০–৬৯ Fair এবং ০–৪৯ Needs Work। Keyword ও heading-এর অনেক নিয়ম ইংরেজিকেন্দ্রিক। বাংলা বা অন্য ভাষার CV দেওয়া গেলে ফল ব্যাখ্যা করার সময় এই সীমা মাথায় রাখতে হবে।

## ৫. Resume Builder ধাপে ধাপে

1. লগইনের পর Dashboard থেকে **New resume** তৈরি করলে API `resumes`-এ মালিকের UUID সহ একটি রেকর্ড তৈরি করে।
2. Builder-এ ব্যক্তিগত তথ্য, summary, experience, education, skills, projects ও certifications সম্পাদনা করা যায়। Preview সঙ্গে সঙ্গে বদলায়। সম্পাদনা থামার প্রায় এক সেকেন্ড পর autosave চলে।
3. **ATS Check** চালালে সংরক্ষিত `ResumeData` থেকে standard heading ও bullet সহ plain text বানানো হয়। একই analyzer সেটি পরীক্ষা করে, রিপোর্ট history-তে রাখে এবং CV-এর `last_score` আপডেট করে।
4. PDF ও DOCX ডাউনলোডের জন্য সার্ভার যথাক্রমে PDFKit ও `docx` ব্যবহার করে। TXT-এর জন্য plain text পাঠায়। Duplicate করলে একই বিষয়বস্তু ও template নিয়ে নতুন CV তৈরি হয় এবং নতুন রেকর্ডের `last_score` খালি থাকে।

## ৬. ডেটাবেস ডিজাইন ও relational mapping

সার্ভার চালুর সময় `server/src/db.js` ডেটাবেসে সংযোগ করে এবং প্রয়োজনীয় টেবিল ও index তৈরি করে। লক্ষ্য ডেটাবেসটি অনুপস্থিত থাকলে সঠিক অনুমতি থাকা সংযোগ দিয়ে সেটি তৈরির চেষ্টা করে।

```mermaid
erDiagram
    USERS ||--o{ RESUMES : owns
    USERS |o--o{ ANALYSES : owns
    USERS {
        uuid id PK
        text name
        text email UK
        text password_hash
        text role
        timestamptz created_at
    }
    RESUMES {
        uuid id PK
        uuid user_id FK
        text title
        text template
        text accent
        jsonb data
        int last_score
        timestamptz created_at
        timestamptz updated_at
    }
    ANALYSES {
        uuid id PK
        uuid user_id FK
        text file_name
        text job_title
        int score
        jsonb result
        timestamptz created_at
    }
```

**PK** একটি রেকর্ডকে আলাদা করে চেনে। **FK** অন্য টেবিলের রেকর্ডের সঙ্গে যোগসূত্র তৈরি করে। **UK** একই মান দুবার ঢোকা ঠেকায়।

| টেবিল | কী রাখা হয় | ডিজাইনের কারণ |
| --- | --- | --- |
| `users` | নাম, unique email, bcrypt password hash, role এবং তৈরির সময় | অ্যাকাউন্ট শনাক্ত করা যায়। DB constraint role-কে `user` ও `admin`-এ সীমিত রাখে |
| `resumes` | মালিক, title, template, accent, CV-এর বিষয়বস্তু এবং সর্বশেষ স্কোর | CV-এর পুনরাবৃত্ত section যেমন experience বা project একসঙ্গে JSONB-তে রাখা যায়। তালিকায় title ও score আলাদাভাবে পড়া যায় |
| `analyses` | ঐচ্ছিক মালিক, file name, ঐচ্ছিক job title, score ও সম্পূর্ণ রিপোর্ট | score ও তারিখ দিয়ে তালিকা ও পরিসংখ্যান তৈরি করা যায়। পূর্ণ রিপোর্ট JSONB-তে snapshot হিসেবে থাকে |

- **User → Resumes**। একজন ব্যবহারকারীর শূন্য বা একাধিক CV থাকতে পারে। প্রতিটি CV-এর ঠিক একজন মালিক থাকে। `resumes.user_id` আবশ্যিক।
- **User → Analyses**। একজন ব্যবহারকারীর শূন্য বা একাধিক scan থাকতে পারে। একটি scan একজন ব্যবহারকারীর হতে পারে অথবা guest scan হলে `analyses.user_id = NULL` থাকে।
- দুই foreign key-তেই `ON DELETE CASCADE` আছে। কোনো ব্যবহারকারীকে মুছে ফেললে তার CV ও scan মুছে যায়। Guest scan-এর সঙ্গে ব্যবহারকারী যুক্ত থাকে না, তাই user delete সেটিকে প্রভাবিত করে না।
- Builder scan রিপোর্টের সঙ্গে `resume_id` রাখা হয় না। API রিপোর্ট ও CV দুটিকেই একই ব্যবহারকারীর সঙ্গে যুক্ত করে এবং CV-তে `last_score` আপডেট করে। শুধু CV মুছলে তার আগে তৈরি scan history-তে থাকতে পারে।
- History-এর জন্য `analyses(user_id, created_at DESC)`, সাম্প্রতিক scan-এর জন্য `analyses(created_at DESC)` এবং Dashboard-এর জন্য `resumes(user_id, updated_at DESC)` index রয়েছে। এতে মালিক ও সময় অনুযায়ী রেকর্ড খোঁজা এবং সাজানো সহজ হয়।

## ৭. লগইন, অনুমতি ও অ্যাডমিন

1. Registration-এ সার্ভার email ছোট হাতের অক্ষরে সংরক্ষণ করে এবং অন্তত ৮ অক্ষরের password-এর bcrypt hash রাখে। প্রথম নিবন্ধিত অ্যাকাউন্ট কিংবা `ADMIN_EMAIL`-এর সঙ্গে মেলা email শুরুতে admin role পায়।
2. Registration বা login সফল হলে API সাত দিনের JWT দেয়। Browser সেটি `localStorage`-এ রাখে এবং পরের request-এ `Authorization: Bearer <token>` header দিয়ে পাঠায়।
3. সার্ভার token যাচাই করে তখনকার user ও role ডেটাবেস থেকে পড়ে। Dashboard, History এবং Account-এর জন্য লগইন লাগে। Admin API-তে server-side role যাচাই হয়। সাধারণ ব্যবহারকারী কেবল নিজের CV পড়তে বা বদলাতে এবং নিজের scan মুছতে পারে।
4. সংরক্ষিত রিপোর্টের UUID দিয়ে লগইন ছাড়াই পূর্ণ রিপোর্ট খোলা যায়। রিপোর্টে contact ও extracted text থাকতে পারে, তাই URL শেয়ার করলে ওই তথ্যও দেখা যায়।

## ৮. API রেফারেন্স

| Method ও path | কী করে | অনুমতি |
| --- | --- | --- |
| `GET /api/health` | API ও ডেটাবেসের readiness | সবার জন্য |
| `POST /api/analyze` | ফাইল বা লেখা scan | লগইন ঐচ্ছিক |
| `GET /api/analyses` | বর্তমান ব্যবহারকারীর সর্বশেষ ২০০ রিপোর্ট পর্যন্ত | লগইন |
| `GET /api/analyses/:id` | UUID দিয়ে সম্পূর্ণ রিপোর্ট | রিপোর্টের UUID |
| `DELETE /api/analyses/:id` | রিপোর্ট মুছে ফেলে | মালিক বা admin |
| `POST /api/auth/register`, `POST /api/auth/login` | অ্যাকাউন্ট বা session শুরু | সবার জন্য |
| `GET /api/auth/me`, `PATCH /api/auth/me` | বর্তমান user, নাম ও password update | লগইন |
| `GET /api/resumes`, `POST /api/resumes` | নিজের CV তালিকা ও নতুন CV | লগইন |
| `GET /api/resumes/:id`, `PUT /api/resumes/:id`, `DELETE /api/resumes/:id` | একটি CV পড়া, বদলানো বা মোছা | মালিক |
| `POST /api/resumes/:id/duplicate`, `POST /api/resumes/:id/analyze` | CV কপি বা scan | মালিক |
| `GET /api/resumes/:id/download` | `format` query-তে `pdf`, `docx` বা `txt` দিয়ে ফাইল নেওয়া | মালিক |
| `GET /api/admin/stats`, `GET /api/admin/users`, `GET /api/admin/resumes`, `GET /api/admin/analyses` | পরিসংখ্যান ও ব্যবস্থাপনার তালিকা | admin |
| `PATCH /api/admin/users/:id`, `DELETE /api/admin/users/:id`, `DELETE /api/admin/resumes/:id` | role পরিবর্তন, user বা CV মোছা | admin |

সাধারণত সফল JSON response `200`, নতুন user বা CV `201` এবং সফল delete `204` দেয়। ভুল ইনপুটে `400`, লগইন প্রয়োজন হলে `401`, admin role প্রয়োজন হলে `403`, রেকর্ড না পেলে `404` এবং ডেটাবেস-নির্ভর কিছু route-এ DB প্রস্তুত না থাকলে `503` পাওয়া যায়।

## ৯. চালানো ও যাচাই

### Docker দিয়ে

1. Docker Desktop চালু করে repo root থেকে `docker compose up -d --build` চালান।
2. Web খুলুন `http://localhost:3000`-এ। API ও DB readiness দেখুন `http://localhost:5000/api/health`-এ। Compose-এর PostgreSQL host port ৫৪৩৩, আর container network-এ API `db:5432` ব্যবহার করে।
3. PostgreSQL-এর তথ্য `pgdata` volume-এ থাকে। `docker compose down` দিয়ে বন্ধ করে আবার চালালেও volume থেকে তথ্য ফিরে আসে। `docker compose logs -f server` দিয়ে API log দেখা যায়।

### লোকাল PostgreSQL দিয়ে

PowerShell থেকে repo root-এ চালান।

```powershell
npm.cmd run install:all
Copy-Item server/.env.example server/.env
```

`server/.env`-এ চলমান PostgreSQL-এর `DATABASE_URL` ও নিজের `JWT_SECRET` বসান। `client/.env.local`-এ `NEXT_PUBLIC_API_URL=http://localhost:5000` দিন। তারপর PowerShell-এ `npm.cmd run dev` চালান। Compose-এর ক্ষেত্রে root `.env.example` কপি করে root `.env`-এ override রাখা যায়।

| সেটিং | কখন দরকার |
| --- | --- |
| `DATABASE_URL` | সার্ভারকে সঠিক PostgreSQL instance-এ যুক্ত করতে |
| `JWT_SECRET` | API restart-এর পরেও একই signing key রাখতে। লোকাল সার্ভারে এটি খালি হলে process-প্রতি নতুন key তৈরি হয় |
| `ADMIN_EMAIL` | নির্দিষ্ট email নিবন্ধনের সময় admin role দিতে |
| `CLIENT_ORIGIN` | Express CORS-এ frontend-এর origin অনুমোদন করতে |
| `NEXT_PUBLIC_API_URL` / Compose-এর `PUBLIC_API_URL` | Browser কোন API URL-এ request করবে তা সেট করতে। Compose deploy-এ বদলালে web image rebuild করতে হয় |

### নিজে পরীক্ষা করুন

1. PowerShell-এ `npm.cmd test` চালিয়ে scoring, resume-to-text এবং export-এর test suite দেখুন।
2. Checker-এ একটি PDF বা CV text দিয়ে scan করুন। একই CV-তে job description যোগ করে keyword match ও category weight দেখুন।
3. লগইন করে Dashboard থেকে CV বানান। autosave-এর পর পেজ reload করে পরিবর্তন দেখুন। এরপর ATS Check দিয়ে History-তে রিপোর্ট এবং Dashboard-এ সর্বশেষ স্কোর দেখুন।
4. PDF, DOCX ও TXT ডাউনলোড করে ফাইল খুলুন। PDF-এ লেখা নির্বাচন করা যায় কি না দেখুন। Admin account দিয়ে `/admin`-এ মোট ব্যবহারকারী, scan এবং grade breakdown যাচাই করুন।
