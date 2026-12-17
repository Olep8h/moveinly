import { ADDRESS, CONTACT_EMAIL, ICO, OPERATOR } from '../placeholders'
import type { LegalDocument } from '../legalDocument'

// Every statement here is meant to hold for the code as it is (B9, 2026-12-01; the owner's answers
// of 2026-12-03 and the first-users milestone: feedback, Web Analytics, steps of use, Workers Logs).
// When the app changes what it stores or sends, this text and `privacy.cs.ts` change in the same commit.
export const privacyEn: LegalDocument = {
  title: 'Privacy policy',
  updated: {
    label: 'Last updated:',
    date: '17 December 2026',
    iso: '2026-12-17',
  },
  intro: [
    'This policy explains what personal data moveinly keeps, why, where and for how long, and what you can do about it. moveinly is a web app for planning how a new home will be furnished.',
  ],
  sections: [
    {
      id: 'who',
      heading: 'Who we are',
      blocks: [
        `moveinly is run by ${OPERATOR}, IČO ${ICO}, with the place of business at ${ADDRESS} (“we”). We decide how your data is used: in the words of the GDPR, we are the controller.`,
        `Write to ${CONTACT_EMAIL} about anything in this policy. We answer within one month.`,
      ],
    },
    {
      id: 'summary',
      heading: 'In short',
      blocks: [
        {
          list: [
            'You can take the style quiz without an account. Its answers stay in your browser tab until you sign in from its result.',
            'Your projects live in your account, stored in the EU (Frankfurt, Germany).',
            'We use only the cookies that keep you signed in. No tracking, analytics or advertising cookies.',
            'We count visits without cookies: without an account only as totals, with one we note a few steps of your use of the app (never what your plans contain), to see where it is hard to use.',
            'If you send us feedback, only we read it, and it is deleted automatically.',
            'If you use “Plan from a picture”, the picture goes to our AI provider, Anthropic, in the United States; the draft it returns is deleted after 30 days.',
            'We do not sell your data and do not show ads.',
            'Some links to shops are partner links: if you buy, the shop may pay us a commission. You pay the same.',
            'You can download all your projects and delete your account on the account page at any time.',
          ],
        },
      ],
    },
    {
      id: 'data',
      heading: 'What we keep and why',
      blocks: [
        'We keep only what the app needs to work. For each kind of data: what it is, why we keep it, and the legal basis under the GDPR.',
        {
          list: [
            'Your account: your e-mail address, the name you give (if any), your password and whether your address is confirmed. The password is kept only as a hash by our sign-in service; we never see it. If you sign in with Google, Google tells us your name, your e-mail address and the address of your Google profile picture; the sign-in service keeps the picture’s address and the tokens Google issues for the sign-in. We do not use the picture or the tokens. Why: to give you an account. Basis: our contract with you (Art. 6(1)(b) GDPR).',
            'Sign-in sessions: when you sign in, the sign-in service receives your IP address and your browser’s identification (user agent) and keeps them with your session, to keep you signed in and to limit repeated attempts to guess a password. Basis: the contract, and our legitimate interest in keeping accounts safe (Art. 6(1)(f) GDPR).',
            'Your projects: plans, rooms, furniture, the products you add (name, link, shop, price, sizes, notes, whether bought), project names, and the plan images you upload. A plan image may show an address or other details: it is kept for you only. Basis: the contract.',
            'Your taste profile: see the section on it below. Taking the quiz is optional. Basis: the contract.',
            'Account settings: the catalogue country you chose (Czechia or Slovakia), and whether you hid the “Getting started” list, have chosen a product from the catalogue or have seen the editor’s tour. Basis: the contract.',
            'E-mails: we send only the e-mails you need: a code to confirm your address and a code to reset your password. They are sent by the e-mail service of our sign-in provider, Neon. No newsletters, no marketing.',
            'Feedback you send us, the visits we count and the steps of use we note: see the sections on them below. Basis: our legitimate interest (Art. 6(1)(f) GDPR).',
            'Protection against abuse: Cloudflare Turnstile checks on the sign-in forms, and on the feedback form when you are not signed in, that a person, not a bot, is there; we confirm its answer with Cloudflare together with your IP address. We limit how often one IP address can have a shop’s page read and how often one account can search the catalogue. Basis: our legitimate interest in a safe, working service (Art. 6(1)(f) GDPR).',
            'Server logs: Cloudflare Workers Logs keep a record of the requests to our server and of the errors it meets (the time, the address asked for, the answer, the error message, and technical details of the connection, which may include your IP address). We use them only to find faults and abuse. Basis: our legitimate interest in a safe, working service (Art. 6(1)(f) GDPR).',
            'Your country: when you have not chosen a catalogue country, we use the country Cloudflare reports for your connection to pick Czech or Slovak shops. It is not stored.',
            'Shop pages you link to: when you paste a link to a product, our server reads that page to fill in the name, price and sizes. The shop sees a request from our server, not from you; nothing about you is sent with it.',
          ],
        },
        'To create an account you must give an e-mail address; without one you can only take the style quiz. Nothing else is required.',
      ],
    },
    {
      id: 'taste',
      heading: 'Your taste profile',
      blocks: [
        'The style quiz shows nine rounds of room photos, sometimes two photos side by side, then colours and materials, and you pick what you like. You can correct the result. From your picks and corrections our server works out a taste profile: how much each style, colour palette and material appeals to you.',
        'Without an account the quiz runs only in your browser. The answers are kept in that browser tab (session storage) and sent nowhere. They reach an account only if you sign in or create one from the buttons of the quiz result; otherwise they are gone when you close the tab.',
        'In your account we keep your answers, your corrections and the profile worked out from them. We use them only to show you your style and to order the catalogue for you, so that products whose colours and materials suit you come first. We do not use them for advertising and do not share them.',
        'Working out your taste profile and ordering the catalogue by it is profiling under the GDPR. It has no legal or similarly significant effect: you can pick another sort at any time or delete the profile.',
        `Taking the quiz again replaces your answers. The profile is deleted with your account. To delete only the profile, ask at ${CONTACT_EMAIL}.`,
      ],
    },
    {
      id: 'feedback',
      heading: 'Feedback you send us',
      blocks: [
        'With the feedback form you can tell us what is missing or what went wrong. With a message we receive:',
        {
          list: [
            'what you fill in: the topic, the text, your country (and shops, if you name them), an e-mail address to answer to, and a screenshot if you add one;',
            'what the app adds, shown in the form under “What will be sent with it”: the page you were on, the language, the size of your screen and the version of the app;',
            'if you are signed in, the id of your account. If you are not, the form asks for an e-mail address (required) and Cloudflare Turnstile checks that a person, not a bot, sends it.',
          ],
        },
        'Only we read the messages. We use them to answer you and to improve moveinly. Basis: our legitimate interest in answering you and improving the service (Art. 6(1)(f) GDPR).',
        'When a message arrives, we get a short e-mail about it (the topic, the country, the page and language it was sent from, and the first lines of the message; never your address to answer to, the shops you named, your account or the screenshot), sent through Resend. The message itself stays in our database.',
        'A message is kept until we mark it done, and then for one more year. A screenshot is kept for 90 days; before it is stored, its metadata (such as EXIF data: the camera, the time, a location) is removed. Both are deleted automatically, by a job that runs every night.',
      ],
    },
    {
      id: 'usage',
      heading: 'How we see whether moveinly works',
      blocks: [
        'Visits: we count visits to our pages with Cloudflare Web Analytics. It uses no cookies and no other storage in your browser, does not tell people apart by their IP address or browser, and builds no profile of a person. We see only totals: how many visits a page had, from which countries and websites, and how fast the pages load.',
        'Steps of a visit without an account: when nobody is signed in, the page notes which steps of the way in were taken: the home page and its demo seen, the style quiz begun, each of its screens and its end, a page that needs an account, a button that leads to a project, the sign-in and sign-up forms seen, a sign-up sent. As you leave, it sends those names to our server, with the language of the page, in one request. The server adds them to totals for the day, divided only by language and by “a phone or not”, which it works out from what every browser says of itself with a request. We keep only those totals: no cookie, no identifier, no IP address and no name of your browser, so we cannot tell one visitor from another or know that you came back. Your IP address is used for a moment to stop abuse, and the browser’s name to leave out robots. The only thing the page looks up in your browser for this is whether an account is remembered there (“moveinly:account”), so as not to count people who have one.',
        'Steps of use: when you are signed in, we note the first time you take a step on the way through moveinly: signing up, confirming your e-mail address, finishing the style quiz, choosing how to start a project (from a template, from a picture or from scratch), asking for “Plan from a picture”, making a flat from a template, creating a project, drawing a room, adding a piece of furniture, adding a product, choosing one from the catalogue, setting a budget, applying a set of products within it, opening the shopping list or the 3D view, exporting a project, making a PDF of the plan, sending feedback, following a “Shop” link (a partner link), and coming back on another day. For each step we keep the id of your account, the step and the time. Nothing from your plans: no names, sizes, products or images.',
        'We use both to see where people get stuck, so that we can fix it. Basis: our legitimate interest in improving the service (Art. 6(1)(f) GDPR). You can object at any time (see “Your rights”).',
        'Signing up is noted when the account is made, before its address is confirmed; if the address is never confirmed, that step is deleted after 30 days. The steps are kept for 13 months. Weekly totals made from them, without account ids, are kept longer: they are no longer about any person.',
      ],
    },
    {
      id: 'plan-from-picture',
      heading: 'Plan from a picture (beta)',
      blocks: [
        'You can ask for early access to “Plan from a picture”: our AI provider reads a floor plan you upload (a picture or a page of a PDF) and returns a draft of the rooms, doors and windows, which you then check and correct in the editor.',
        {
          list: [
            'Your request for access: the e-mail address of your account (taken from your sign-in, so that we know who asks), the note you add, if any, the time, and our decision with the number of attempts. Why: to give the beta to people one by one and to answer you. Basis: our contract with you (Art. 6(1)(b) GDPR).',
            'Each attempt: when it ran, whether it finished, the model used, how many tokens it took and what it cost us, and for a finished draft how many rooms and openings it found and the codes of its warnings (for example “no scale”, never a room’s name or the AI’s own words). Why: to count your attempts, to keep within our monthly budget and to see where the reading goes wrong. Basis: the contract.',
            'What is sent to our AI provider, Anthropic: only the picture of the plan, prepared in your browser (the whole sheet and four enlarged quarters), with our instructions to read it. Nothing else about you or your account is sent. A plan may show an address or a name: crop it out before sending if you prefer.',
            'The draft that comes back: kept on our server for 30 days, so that you can come back to it if you close the page, then deleted automatically. A draft you use becomes part of your project.',
          ],
        },
        'Our server keeps no copy of the picture you send for reading (your browser keeps it until the draft is used, as “Cookies and storage in your browser” says); the plan image of your project is kept as described under “Your projects and where they are kept”. Anthropic does not use what we send to train its models, and deletes it within 30 days, unless its systems flag a request as breaking its usage policy (then it may keep it up to 2 years) or the law requires otherwise.',
        'No decision about you is made by this reading: it only proposes a draft that you check.',
      ],
    },
    {
      id: 'projects',
      heading: 'Your projects and where they are kept',
      blocks: [
        'Projects are kept in your account, in a database run by Neon in its EU region in Frankfurt, Germany. Plan images are kept in Neon’s file storage in the same region. Every request for them is checked against your account: only you can reach them.',
        'So that the app is fast and works offline, the browser you sign in on keeps copies of your account’s projects and plan images (in its IndexedDB storage) and sends your changes to your account.',
        'Projects made in a browser before you had an account stay only in that browser until you move them into your account.',
      ],
    },
    {
      id: 'signing-out',
      heading: 'Signing out',
      blocks: [
        'When you sign out, the copies of your account’s projects are removed from this browser. Their plan images are removed a little later, by a clean-up the app runs on its own.',
        'If a project has changes your account does not have yet (say you worked offline), we tell you before you sign out. If you sign out anyway, those changes stay in this browser, hidden, and come back only when the same account signs in here again. moveinly does not show them to anyone else.',
        'The same happens when your session ends some other way, for example when you sign out on another device: the next time this browser checks, it removes the copies.',
      ],
    },
    {
      id: 'deleting',
      heading: 'Deleting projects and your account',
      blocks: [
        'A project you delete disappears on each device at its next sync. It stays in our database, hidden, until you delete your account.',
        [
          'You can delete your account on the ',
          { text: 'account page', to: '/account' },
          ' (“Delete my account”). Deleting first brings everything your account has into this browser and checks that nothing exists only here. If a project has changes your account does not have yet, nothing is deleted: we name the project, so that you can download a copy, send it to your account or delete it, and try again.',
        ],
        'Then we delete, in this order: your taste profile, your steps of use, your feedback messages and their screenshots, your request for “Plan from a picture” and its drafts (the attempts stay only as numbers without your account: see “How long we keep data”), your account settings, all your projects (deleted ones included) and plan images, your account at the sign-in service, and the copies in this browser. If a step fails, the rest waits, and you can try again.',
        'Copies kept for recovering from failures may still hold deleted data until they expire: those of our database provider for a short time, our own encrypted weekly backups for at most 57 days.',
      ],
    },
    {
      id: 'export',
      heading: 'A copy of your data',
      blocks: [
        [
          'On the ',
          { text: 'account page', to: '/account' },
          ', “Download all my projects” gives you one file (JSON) with your account’s e-mail and name, all your projects, your taste profile, your account settings, and your request for “Plan from a picture” with its attempts (without pictures or drafts). It leaves out projects you deleted that are still stored, and plan images: each project can be exported on its own, with its plan image, from the projects page; an image larger than 5 MB is left out of that file too.',
        ],
      ],
    },
    {
      id: 'cookies',
      heading: 'Cookies and storage in your browser',
      blocks: [
        'We use only cookies that are strictly necessary: the session cookies of our sign-in service (their names start with “neon-auth”). They are bound to moveinly’s domain, are not sent with requests that other websites start, and keep you signed in. Because they are necessary for a service you ask for, we do not ask for consent to them.',
        'We use no analytics, tracking or advertising cookies, and no tracking pixels. Cloudflare Web Analytics, with which we count visits, works without cookies and without storage in your browser.',
        'The app also keeps data in your browser’s own storage. It stays on your device, apart from what is sent to your account as described above:',
        {
          list: [
            'IndexedDB, database “moveinly”: copies of your account’s projects and plan images, and what has been sent to your account; and a plan picture you sent to be read, with a note of the doors you turned in its draft, until the draft is used, you sign out or close the account, or 30 days pass.',
            'Local storage, “moveinly:account”: the id, e-mail and name of the account last signed in here, so that you can keep working offline. Removed when you sign out.',
            'Local storage, “moveinly:pending:…”: the last unsaved state of a project when the page closes, so that nothing is lost. Removed once it is saved.',
            'Local storage, “moveinly:getting-started:…”: whether you hid the “Getting started” list, so that it stays hidden offline.',
            'Local storage, “moveinly:home-one-button”: that the home page has no “Continue” button for you, so that it keeps no empty place for one.',
            'Session storage (this tab only, gone when it closes): “moveinly:pending-taste” (a quiz result taken without an account), “moveinly:move-asked” (that we asked about moving projects into your account), “moveinly:divide” (that you are dividing your flat’s outline into rooms, and its layout), “moveinly:place-product” (a catalogue product on its way to a plan, for ten minutes at most), “moveinly:place-draft” (a plan read from a picture on its way to the editor, for ten minutes at most), “moveinly:google-sign-in” (a one-time mark that this tab started a sign-in with Google, so that nobody else’s sign-in link works here; ten minutes at most), “moveinly:editor:…” (how you left the editor’s panels, and which of its hints you have read), “moveinly:catalog-open-groups” (which groups of the catalogue’s list you opened), “moveinly:home-reveal” (that the plan on the home page has already drawn itself in this tab, so that it does so once), “moveinly:returned” (the accounts this tab has already counted a visit of, so that a visit is noted once) and “moveinly:stale-reload” (when this tab last reloaded by itself because moveinly had just been updated, so that it does not reload over and over).',
          ],
        },
        'Others may store data in your browser on their own: Cloudflare Turnstile on the sign-in forms and the feedback form (in its own frame), and the partner network and the shop when you follow a partner link (on their own websites). Their privacy policies apply.',
      ],
    },
    {
      id: 'partner-links',
      heading: 'Partner links and shops',
      blocks: [
        'Some links to shops are partner links, marked “Partner link”. They lead through the affiliate network eHUB (ehub.cz) to the shop. If you buy, the shop pays us a commission through eHUB. You pay the same price.',
        'When you follow a partner link, eHUB and the shop learn that you came from moveinly and may set their own cookies to count the sale. We send them nothing about you: not your name, not your e-mail, nothing from your projects. Their websites are governed by their own privacy policies.',
        'We load the catalogue’s product pictures ourselves: our server fetches them from the shop and passes them on to your browser. The shop does not see you until you follow a “Shop” link. Two exceptions load from the shop’s own website, so the shop sees your IP address and browser (we send it no page address, nothing about you and nothing from your projects): pictures of Kondela’s products, whose server does not answer ours, and pictures of products you added yourself by a link.',
        'That you followed a “Shop” link is one of the steps of use we note (see “How we see whether moveinly works”).',
        'The price comparison link opens a search for the product’s name on Heureka or Google Shopping. Nothing is sent unless you follow it.',
      ],
    },
    {
      id: 'processors',
      heading: 'Who helps us run moveinly',
      blocks: [
        'These companies process data for us (as our processors), only to provide their service to us. Their data processing terms apply as part of our contract with each of them:',
        {
          list: [
            [
              'Cloudflare, Inc.: hosts the app (Cloudflare Workers), keeps the server logs (Workers Logs), counts visits (Web Analytics), protects our forms with Turnstile, limits requests, and keeps our weekly backups: once a week the operator’s own computer copies our database and the plan images, encrypts the copy, deletes the unencrypted files, and stores the encrypted copy in Cloudflare R2 in the EU, where Cloudflare cannot read it. Its terms: ',
              {
                text: 'Cloudflare Data Processing Addendum',
                href: 'https://www.cloudflare.com/cloudflare-customer-dpa/',
              },
              '.',
            ],
            [
              'Neon, a service of Databricks, Inc. and its affiliate Neon, LLC: the database with your projects, taste profile, settings, feedback and steps of use; the file storage for plan images and screenshots; the sign-in service with your account and sessions, whose e-mail service also sends the e-mails with codes. All of it runs in Neon’s EU region on Amazon Web Services, eu-central-1 (Frankfurt, Germany). Its terms: ',
              {
                text: 'Neon’s data processing addendum',
                href: 'https://neon.com/dpa',
              },
              '.',
            ],
            [
              'Resend (Plus Five Five, Inc.): delivers the e-mails that tell us about new feedback, and nothing else. Its terms: ',
              { text: 'Resend’s DPA', href: 'https://resend.com/legal/dpa' },
              '.',
            ],
            [
              'Anthropic (Anthropic Ireland, Limited, with Anthropic, PBC in the United States): reads the plans you send with “Plan from a picture” and returns drafts. It does not train its models on them. Its terms: ',
              {
                text: 'Anthropic’s Data Processing Addendum',
                href: 'https://www.anthropic.com/legal/data-processing-addendum',
              },
              '.',
            ],
          ],
        },
        [
          'Cloudflare Turnstile has two roles. Checking our forms for bots, Cloudflare processes data for us. Using what it learns there to improve its bot detection, Cloudflare decides for itself and is an independent controller; the ',
          {
            text: 'Turnstile Privacy Addendum',
            href: 'https://www.cloudflare.com/turnstile-privacy-policy/',
          },
          ' describes it.',
        ],
        'These receive data only when you choose so, and are responsible for it themselves:',
        {
          list: [
            'Google, if you choose “Continue with Google”: it confirms who you are and gives us your name and e-mail address.',
            'eHUB and the shops, when you follow a link to a shop; Kondela and the shops of products you added by a link also when your browser loads their product pictures (see “Partner links and shops”).',
          ],
        },
        'We do not sell personal data and share it with no one else, unless the law requires us to.',
      ],
    },
    {
      id: 'transfers',
      heading: 'Data outside the EU',
      blocks: [
        'Your account, projects, taste profile and feedback are stored in the EU, and so are our backups of them. Cloudflare, Neon and Resend are based in the United States and may process data there, for example when Cloudflare’s network answers a request or when Resend delivers an e-mail to us.',
        [
          'Such transfers rely on the EU–U.S. Data Privacy Framework, which the European Commission found to give adequate protection (Commission Implementing Decision (EU) 2023/1795). Each provider is certified under it, as the ',
          {
            text: 'Data Privacy Framework List',
            href: 'https://www.dataprivacyframework.gov/list',
          },
          ' shows (checked on 3 December 2026):',
        ],
        {
          list: [
            'Cloudflare: “Cloudflare, Inc.”, active. Cloudflare’s Data Processing Addendum also contains the European Commission’s standard contractual clauses, which apply if the certification ever lapses.',
            'Neon: covered by the certification of “Databricks, Inc.”, which names “Neon, LLC”, active.',
            'Resend: listed as “PLUS FIVE FIVE” (Resend), active, its re-certification under review.',
          ],
        },
        'Anthropic stores what we send in the United States and may process it in other countries where it runs its service. These transfers rely on the European Commission’s standard contractual clauses (Commission Implementing Decision (EU) 2021/914), which are part of Anthropic’s Data Processing Addendum.',
      ],
    },
    {
      id: 'retention',
      heading: 'How long we keep data',
      blocks: [
        {
          list: [
            'Account, projects, taste profile and settings: while you have the account. They are deleted when you delete it.',
            'Deleted projects: hidden, kept in our database until you delete the account.',
            'A quiz taken without an account: only in your browser tab, until it closes.',
            'Server logs (Cloudflare Workers Logs): 7 days.',
            'Our encrypted backups of the database and the plan images: 57 days, then deleted automatically. The keys of signed-in sessions, codes sent by e-mail and the sign-in service’s own keys are left out of them.',
            '“Plan from a picture”: drafts on our server 30 days; what Anthropic receives, at most 30 days (up to 2 years if flagged as breaking its usage policy); your request and the record of attempts, while you have the account; when you delete it, the record of attempts stays only as numbers for our accounting (when, which model, tokens and cost, how many rooms and openings were found and the warning codes), with nothing that links it to you.',
            'Feedback: until we mark the message done, and one more year. Screenshots: 90 days. The e-mail telling us about a message is not kept longer than the message. Deleted automatically every night.',
            'Totals of visits without an account: without an end, as they are about no one.',
            'Steps of use: 13 months; signing up with an address never confirmed: 30 days. Weekly totals without account ids: longer, as they are about no one.',
            'Visits counted by Cloudflare Web Analytics: only totals, about no one.',
            'Copies in your browser: until you sign out or delete the account, or clear your browser’s data.',
          ],
        },
      ],
    },
    {
      id: 'rights',
      heading: 'Your rights',
      blocks: [
        [
          'Under the GDPR you have the right to access your data, to have it corrected or deleted, to restrict its processing, to object to processing based on our legitimate interest, and to receive your data in a portable form. Much of this you can do yourself on the ',
          { text: 'account page', to: '/account' },
          `: download your data or delete your account. For anything else, write to ${CONTACT_EMAIL}. We answer within one month (Art. 12(3) GDPR).`,
        ],
        'Where we rely on our legitimate interest (feedback, steps of use, server logs, protection against abuse), you may object to it at any time. For the steps of use we then stop noting yours and delete the ones kept.',
        'If you think we handle your data unlawfully, you can complain to the Czech data protection authority, Úřad pro ochranu osobních údajů (www.uoou.cz), or to the authority of the EU country where you live.',
        'We make no decisions about you by automated means that have legal or similarly significant effects. Ordering the catalogue by your taste is not such a decision.',
      ],
    },
    {
      id: 'children',
      heading: 'Children',
      blocks: [
        'moveinly is not meant for children. Do not create an account if you are under 15.',
      ],
    },
    {
      id: 'changes',
      heading: 'Changes to this policy',
      blocks: [
        'We update this policy when the app changes how it handles data; the date at the top says when it last changed. We tell you about an important change in the app or by e-mail at least 14 days before it takes effect.',
        {
          list: [
            '17 December 2026: we described the daily totals of visits without an account, the new style quiz and its corrections, the editor’s tour, and every step we note for an account.',
          ],
        },
      ],
    },
  ],
}
